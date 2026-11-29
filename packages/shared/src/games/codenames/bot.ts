import type { BotLevel } from '../../types/common.js';
import { cnClueWordAffinity, cnValidateClueWord } from './rules.js';
import { CN_CONCEPTS, CN_WORDS } from './words.js';
import type { CnAction, CnCardView, CnTeam, CnView } from './types.js';

function opposite(team: CnTeam): CnTeam {
  return team === 'red' ? 'blue' : 'red';
}

function chooseSpymasterClue(
  view: CnView,
  myTeam: CnTeam,
  level: BotLevel,
  rng: () => number,
): CnAction {
  const other = opposite(myTeam);
  const usedWords = new Set(view.clueHistory.map((c) => c.word));
  const unrevealed = view.cards.filter((c) => !c.revealed);

  interface ScoredCandidate {
    word: string;
    count: number;
    score: number;
  }

  let best: ScoredCandidate | null = null;
  const fallbacks: string[] = [];

  const candidateWords: string[] = CN_CONCEPTS.map((c) => c.word);
  if (level === 'hard') {
    for (const w of CN_WORDS) {
      candidateWords.push(w.word);
    }
  }

  for (const clueWord of candidateWords) {
    if (usedWords.has(clueWord)) continue;
    if (cnValidateClueWord(clueWord, view.cards) !== null) continue;
    fallbacks.push(clueWord);

    const ranked = unrevealed
      .map((card) => ({
        card,
        aff: cnClueWordAffinity(clueWord, card.word),
      }))
      .sort((a, b) => b.aff - a.aff);

    const maxAssassinAff = ranked
      .filter((x) => x.card.role === 'assassin')
      .reduce((m, x) => Math.max(m, x.aff), 0);

    if (level === 'easy') {
      // Easy spymaster links at most 1 word with weak filtering and noisy scoring.
      const ownTop = ranked.filter((x) => x.card.role === myTeam && x.aff >= 1.2);
      const count = 1;
      const hitScore = ownTop.length > 0 ? ownTop[0].aff : 0.2;
      const oppPenalty = ranked.filter((x) => x.card.role === other && x.aff >= 2.0).length * 0.7;
      const assassinPenalty = maxAssassinAff * 1.1;
      const noise = rng() * 1.4;
      const score = hitScore - oppPenalty - assassinPenalty + noise;
      if (!best || score > best.score) best = { word: clueWord, count, score };
      continue;
    }

    if (level === 'normal') {
      // Normal spymaster avoids obvious assassin overlap and counts strong direct links (1–2 words),
      // without simulating full operative rank margins or multi-word tiebreaks.
      if (maxAssassinAff >= 2.0) continue;
      const ownStrong = ranked.filter((x) => x.card.role === myTeam && x.aff >= 2.1);
      const count = ownStrong.length >= 2 ? 2 : 1;
      const ownScore = ownStrong.slice(0, 2).reduce((sum, x) => sum + x.aff, 0);
      const oppRisk = ranked.filter((x) => x.card.role === other && x.aff >= 2.0).length;
      const neutralRisk = ranked.filter((x) => x.card.role === 'neutral' && x.aff >= 2.2).length;
      const score =
        count * 1.5 +
        ownScore * 0.5 -
        oppRisk * 1.6 -
        neutralRisk * 0.9 -
        maxAssassinAff * 3.5 +
        rng() * 0.45;
      if (!best || score > best.score) best = { word: clueWord, count, score };
      continue;
    }

    // Hard spymaster: simulates exact operative ranking and strictly avoids assassin & enemy hints.
    if (maxAssassinAff >= 0.5) continue;
    const assassinRank = ranked.findIndex((x) => x.card.role === 'assassin');

    let cleanRun = 0;
    let sumAff = 0;
    for (const item of ranked) {
      if (item.card.role === myTeam && item.aff >= 1.7) {
        cleanRun += 1;
        sumAff += item.aff;
      } else {
        break;
      }
    }

    const firstNonOwn = ranked.find((x) => x.card.role !== myTeam);
    const maxNonOwnAff = firstNonOwn?.aff ?? 0;

    const maxBundle = view.remaining[other] <= 2 ? 4 : 3;
    // Shrink bundle size until the weakest included own card beats top non-own cleanly.
    let targetCount = Math.min(maxBundle, cleanRun);
    while (targetCount > 1 && ranked[targetCount - 1].aff - maxNonOwnAff < 0.45) {
      targetCount -= 1;
    }
    targetCount = Math.max(1, targetCount);

    const margin =
      cleanRun > 0
        ? ranked[targetCount - 1].aff - maxNonOwnAff
        : (ranked.find((x) => x.card.role === myTeam)?.aff ?? 0) - maxNonOwnAff;

    // Reject clues where the assassin sits anywhere close to the target bundle.
    if (assassinRank >= 0 && assassinRank <= targetCount + 2) continue;

    const nonOwnBonusPenalty =
      firstNonOwn?.card.role === other ? 2.2 : firstNonOwn?.card.role === 'neutral' ? 1.0 : 0;
    const enemyLeakPenalty =
      ranked.filter((x) => x.card.role === other && x.aff >= 1.5).length * 1.6;
    const finishNowBonus = cleanRun >= view.remaining[myTeam] && margin >= 0.4 ? 10.0 : 0;

    const score =
      (cleanRun > 0 ? targetCount * 3.4 + sumAff * 0.4 : -3.0) +
      margin * 1.9 -
      nonOwnBonusPenalty -
      enemyLeakPenalty -
      maxAssassinAff * 14 +
      finishNowBonus;

    if (!best || score > best.score) {
      best = { word: clueWord, count: targetCount, score };
    }
  }

  if (best) {
    return { type: 'clue', word: best.word, count: best.count };
  }

  // Fallback if all safe concepts failed strict hard thresholds.
  if (fallbacks.length > 0) {
    const scoredFallback = fallbacks
      .map((w) => {
        const ownBest = unrevealed
          .filter((c) => c.role === myTeam)
          .reduce((m, c) => Math.max(m, cnClueWordAffinity(w, c.word)), 0);
        const assassinMax = unrevealed
          .filter((c) => c.role === 'assassin')
          .reduce((m, c) => Math.max(m, cnClueWordAffinity(w, c.word)), 0);
        return { word: w, s: ownBest - assassinMax * 20 };
      })
      .sort((a, b) => b.s - a.s)[0];
    return { type: 'clue', word: scoredFallback.word, count: 1 };
  }

  for (let i = 1; i <= 50; i++) {
    const w = `密电${i}号`;
    if (!usedWords.has(w) && cnValidateClueWord(w, view.cards) === null) {
      return { type: 'clue', word: w, count: 1 };
    }
  }
  return { type: 'clue', word: '加密指令', count: 1 };
}

function chooseOperativeGuess(
  view: CnView,
  myTeam: CnTeam,
  level: BotLevel,
  rng: () => number,
): CnAction {
  const clue = view.currentClue!;
  const other = opposite(myTeam);
  const unrevealed = view.cards.filter((c) => !c.revealed);
  if (unrevealed.length === 0) return { type: 'pass' };

  if (level === 'easy') {
    const scored = unrevealed
      .map((card) => ({
        card,
        score: cnClueWordAffinity(clue.word, card.word) * 0.7 + (rng() - 0.5) * 2.4,
      }))
      .sort((a, b) => b.score - a.score);

    // Easy operative guesses noisily and sometimes stops early or pushes recklessly.
    if (clue.guessesMade >= 1) {
      if (clue.count > 0 && clue.guessesMade >= clue.count) {
        if (rng() > 0.3) return { type: 'pass' };
      } else if (rng() < 0.25) {
        return { type: 'pass' };
      }
    }
    return { type: 'guess', index: scored[0].card.index };
  }

  if (level === 'normal') {
    const scored = unrevealed
      .map((card) => ({
        card,
        score: cnClueWordAffinity(clue.word, card.word) + (rng() - 0.5) * 0.55,
      }))
      .sort((a, b) => b.score - a.score);

    if (clue.guessesMade >= 1) {
      if (clue.count > 0 && clue.guessesMade >= clue.count) {
        return { type: 'pass' };
      }
      if (scored[0].score < 1.1) {
        return { type: 'pass' };
      }
    }
    return { type: 'guess', index: scored[0].card.index };
  }

  // Hard operative: pairs current clue affinity with multi-turn clue history & enemy clue avoidance.
  const unresolvedOwnClues = view.clueHistory.filter((rec, idx) => {
    if (idx === view.clueHistory.length - 1) return false;
    if (rec.team !== myTeam || rec.count <= 0) return false;
    const hits = rec.guesses.filter((g) => g.role === myTeam).length;
    return hits < rec.count;
  });

  const enemyClues = view.clueHistory.filter((rec) => rec.team === other);

  const scoreCard = (card: CnCardView) => {
    const curAff = cnClueWordAffinity(clue.word, card.word);
    let oldOwnBonus = 0;
    for (const prev of unresolvedOwnClues) {
      oldOwnBonus = Math.max(oldOwnBonus, cnClueWordAffinity(prev.word, card.word) * 0.85);
    }
    let enemyAvoid = 0;
    for (const ec of enemyClues) {
      const eAff = cnClueWordAffinity(ec.word, card.word);
      if (eAff >= 2.0) enemyAvoid = Math.max(enemyAvoid, eAff * 0.45);
    }
    return {
      card,
      curAff,
      oldOwnBonus,
      total: curAff + oldOwnBonus * 0.35 - enemyAvoid,
    };
  };

  const scored = unrevealed.map(scoreCard).sort((a, b) => b.total - a.total);
  const top = scored[0];

  if (clue.guessesMade >= 1) {
    // In the +1 bonus guess slot (or unlimited 0/-1), only push if a strong earlier clue or high current match exists.
    if (clue.count > 0 && clue.guessesMade >= clue.count) {
      const bonusReady =
        (top.oldOwnBonus >= 1.8 && top.total >= 1.7) ||
        (view.remaining[other] <= 1 && top.total >= 1.3);
      if (!bonusReady) return { type: 'pass' };
    } else if (clue.count <= 0) {
      if (top.total < 1.65) return { type: 'pass' };
    } else if (top.curAff < 0.85 && top.oldOwnBonus < 1.55) {
      return { type: 'pass' };
    }
  }

  return { type: 'guess', index: top.card.index };
}

export function cnBot(
  view: CnView,
  level: BotLevel,
  rng: () => number = Math.random,
): CnAction | null {
  if (view.phase === 'finished' || view.viewer === null) return null;
  const me = view.players.find((p) => p.seatIndex === view.viewer);
  if (!me || me.team !== view.turnTeam) return null;

  if (view.phase === 'clue') {
    if (me.role !== 'spymaster') return null;
    return chooseSpymasterClue(view, me.team, level, rng);
  }

  if (me.role !== 'operative' || view.leadOperative[me.team] !== view.viewer) return null;
  return chooseOperativeGuess(view, me.team, level, rng);
}
