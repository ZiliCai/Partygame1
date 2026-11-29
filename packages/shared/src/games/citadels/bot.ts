import type { BotLevel } from '../../types/common.js';
import { CIT_CHARACTERS, citDistrict } from './data.js';
import {
  citAssassinTargets,
  citBuildableCards,
  citCityColors,
  citHasDistrict,
  citLivePoints,
  citTaxGold,
  citThiefTargets,
  citWarlordTargets,
} from './rules.js';
import type { CitAction, CitCharId, CitPublicPlayer, CitView } from './types.js';

/** Heuristic value of owning a district card for this player. */
function cardValue(
  cardId: string,
  me: CitPublicPlayer,
  hand: string[],
  view: CitView,
): number {
  const def = citDistrict(cardId);
  if (citHasDistrict(me, cardId)) return -5; // duplicate cannot be built
  const { colors } = citCityColors(me.city, view.finalRound);
  const missingColor = !colors.has(def.color) ? 2.4 : 0;
  const pts = def.cost + (def.bonusPoints ?? 0);
  const alreadyInHand = hand.filter((h) => h === cardId).length > 1 ? -1.2 : 0;
  let purple = 0;
  if (cardId === 'library' || cardId === 'observatory') purple = 2.2;
  else if (cardId === 'laboratory' || cardId === 'smithy') purple = 2.0;
  else if (cardId === 'school_of_magic' || cardId === 'haunted_city') purple = 1.8;
  else if (cardId === 'keep' || cardId === 'great_wall') purple = 1.3;
  else if (cardId === 'graveyard') purple = 1.2;

  const needToFinish = view.config.targetDistricts - me.city.length;
  // When close to finishing, cheaper buildable cards gain huge tempo value!
  const tempo =
    needToFinish <= 2 && def.cost <= me.gold + 2
      ? 2.8 - def.cost * 0.25
      : def.cost <= me.gold + 2
        ? 0.9
        : -0.4;

  return pts * 1.15 + missingColor + purple + tempo + alreadyInHand;
}

/** Pick the best subset of up to `maxBuilds` distinct buildable cards from `hand` within `gold`. */
function bestBuildPlan(
  me: CitPublicPlayer,
  hand: string[],
  gold: number,
  maxBuilds: number,
  view: CitView,
  taxColor: string | null,
): string[] {
  const buildable = citBuildableCards({ gold, city: me.city }, hand, maxBuilds);
  if (buildable.length === 0) return [];
  if (maxBuilds === 1) {
    let best = buildable[0];
    let bestVal = -Infinity;
    for (const id of buildable) {
      const def = citDistrict(id);
      const taxBonus =
        taxColor && (def.color === taxColor || id === 'school_of_magic') ? 1.3 : 0;
      const finishBonus =
        me.city.length + 1 >= view.config.targetDistricts && view.firstFinisher === null ? 5.5 : 0;
      const v = cardValue(id, me, hand, view) + taxBonus + finishBonus;
      if (v > bestVal) {
        bestVal = v;
        best = id;
      }
    }
    return [best];
  }

  // Up to 3 cards for Architect
  const candidates = buildable.slice(0, 10);
  let bestPlan: string[] = [];
  let bestScore = -Infinity;
  const cur: string[] = [];

  const dfs = (idx: number, remGold: number) => {
    if (cur.length > 0) {
      let score = 0;
      const simColors = new Set(citCityColors(me.city, view.finalRound).colors);
      for (const id of cur) {
        const def = citDistrict(id);
        score += def.cost * 1.2 + (def.bonusPoints ?? 0) * 1.3;
        if (!simColors.has(def.color)) {
          simColors.add(def.color);
          score += 2.2;
        }
      }
      if (me.city.length + cur.length >= view.config.targetDistricts) {
        score += view.firstFinisher === null ? 6.5 : 3.0;
      }
      if (score > bestScore) {
        bestScore = score;
        bestPlan = [...cur];
      }
    }
    if (cur.length >= maxBuilds) return;
    for (let i = idx; i < candidates.length; i += 1) {
      const id = candidates[i];
      const cost = citDistrict(id).cost;
      if (cost <= remGold) {
        cur.push(id);
        dfs(i + 1, remGold - cost);
        cur.pop();
      }
    }
  };
  dfs(0, gold);
  return bestPlan;
}

/** Score how attractive a character is for `player` (used both for own drafting & opponent modeling). */
function scoreCharacterFor(
  charId: CitCharId,
  player: CitPublicPlayer,
  hand: string[] | null,
  view: CitView,
  hard: boolean,
): number {
  const tax = citTaxGold(player, charId);
  const need = view.config.targetDistricts - player.city.length;
  const maxOtherCity = Math.max(
    0,
    ...view.players.filter((p) => p.seatIndex !== player.seatIndex).map((p) => p.city.length),
  );
  const richestOther = Math.max(
    0,
    ...view.players.filter((p) => p.seatIndex !== player.seatIndex).map((p) => p.gold),
  );
  const maxOtherHand = Math.max(
    0,
    ...view.players.filter((p) => p.seatIndex !== player.seatIndex).map((p) => p.handCount),
  );

  let s = 0;
  switch (charId) {
    case 1: // Assassin
      s = 3.2 + (maxOtherCity >= view.config.targetDistricts - 2 ? 3.2 : 0);
      if (hard && need <= 1) s += 2.5; // kill Warlord or rival finisher
      break;
    case 2: // Thief
      s = 2.6 + Math.min(5, richestOther * 0.72);
      if (hard && player.gold <= 1) s += 1.4;
      break;
    case 3: // Magician
      if (player.handCount <= 1 && maxOtherHand >= 3) s = 3.6 + maxOtherHand * 0.85;
      else if (hand && hand.filter((c) => citHasDistrict(player, c)).length >= 2) s = 4.2;
      else s = 1.8 + Math.max(0, maxOtherHand - player.handCount) * 0.5;
      break;
    case 4: // King
      s = 3.4 + tax * 1.45 + (view.crownSeat !== player.seatIndex ? 1.1 : 0.2);
      if (hard && need <= 1) s += 2.0; // acts before Bishop/Merchant/Architect/Warlord
      break;
    case 5: // Bishop
      s = 2.5 + tax * 1.45 + (player.city.length >= 4 ? 1.5 : 0);
      if (hard && need <= 2 && player.city.length >= maxOtherCity) s += 2.4;
      break;
    case 6: // Merchant
      s = 4.0 + tax * 1.45 + (player.gold <= 2 ? 1.2 : 0);
      break;
    case 7: { // Architect
      const canBurst =
        hand !== null
          ? bestBuildPlan(player, hand, player.gold + 2, 3, view, null).length
          : player.gold >= 4 && player.handCount >= 2
            ? 2
            : 1;
      s = 3.0 + canBurst * 1.7 + (player.handCount <= 1 ? 1.4 : 0);
      if (hard && need <= 3 && canBurst >= need) s += 4.5; // instant win-race burst!
      break;
    }
    case 8: // Warlord
      s = 2.4 + tax * 1.45;
      if (maxOtherCity >= view.config.targetDistricts - 2) s += 2.4;
      if (hard) {
        const targets = citWarlordTargets(view, player.seatIndex, player.gold + 2 + tax);
        if (targets.some((t) => t.cost <= 2)) s += 1.6;
      }
      break;
  }

  // Hard bots avoid obvious Assassin/Thief magnets when leading if Assassin/Thief are still out there
  if (hard && hand !== null && view.draft) {
    const pool = view.draft.myPool ?? [];
    const faceUp = view.draft.faceUpDiscards;
    const assassinMissing = !pool.includes(1) && !faceUp.includes(1) && !(view.myCharacters ?? []).includes(1);
    const thiefMissing = !pool.includes(2) && !faceUp.includes(2) && !(view.myCharacters ?? []).includes(2);
    if (assassinMissing && player.city.length >= maxOtherCity && (charId === 7 || charId === 6)) {
      s -= 1.6;
    }
    if (thiefMissing && player.gold >= 4 && (charId === 7 || charId === 6 || charId === 4)) {
      s -= 1.2;
    }
  }

  return s;
}

/** Predict which opponent-held character is the highest-value target for Assassin or Thief. */
function chooseTargetChar(
  view: CitView,
  me: CitPublicPlayer,
  targets: CitCharId[],
  mode: 'assassinate' | 'steal',
  level: BotLevel,
  rng: () => number,
): CitCharId {
  const myChars = new Set(view.myCharacters ?? []);
  const faceUp = new Set(view.roundFaceUp ?? []);
  const revealed = new Set(view.players.flatMap((p) => p.revealedChars));

  if (level === 'easy') {
    const pool = targets.filter((c) => !myChars.has(c));
    const src = pool.length ? pool : targets;
    return src[Math.floor(rng() * src.length)];
  }

  // Filter out characters that cannot possibly be held by an opponent
  const viable = targets.filter((c) => !myChars.has(c) && !faceUp.has(c) && !revealed.has(c));
  const candidates = viable.length ? viable : targets;

  const opponents = view.players.filter((p) => p.seatIndex !== me.seatIndex);
  let best = candidates[0];
  let bestScore = -Infinity;

  for (const c of candidates) {
    let score = level === 'normal' ? (rng() - 0.5) * 2.4 : (rng() - 0.5) * 0.4;
    for (const opp of opponents) {
      const desirability = scoreCharacterFor(c, opp, null, view, level === 'hard');
      const threat =
        mode === 'assassinate'
          ? 1 + opp.city.length * 0.55 + citLivePoints(opp, view.config.targetDistricts, view.firstFinisher, view.finalRound) * 0.08
          : 0.6 + opp.gold * 0.75;
      score += desirability * threat * 0.25;
    }
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

/** Main entry for Citadels bots. Strictly reads ONLY the projected `CitView`. */
export function citBot(
  view: CitView,
  level: BotLevel = 'normal',
  rng: () => number = Math.random,
): CitAction | null {
  if (view.phase === 'finished' || view.viewer === null) return null;
  const mySeat = view.viewer;
  const me = view.players.find((p) => p.seatIndex === mySeat);
  if (!me) return null;
  const hand = view.myHand ?? [];

  /* ---------- DRAFT ---------- */
  if (view.phase === 'draft' && view.draft && view.draft.currentSeat === mySeat) {
    const pool = view.draft.myPool ?? [];
    if (pool.length === 0) return null;

    if (view.draft.step === 'discard') {
      if (level === 'easy' || (level === 'normal' && rng() < 0.45)) {
        return { type: 'draft_discard', charId: pool[Math.floor(rng() * pool.length)] };
      }
      // Discard the character most dangerous in the opponent's hands
      const opp = view.players.find((p) => p.seatIndex !== mySeat)!;
      let worst = pool[0];
      let highestOppVal = -Infinity;
      for (const c of pool) {
        const v = scoreCharacterFor(c, opp, null, view, level === 'hard') + (rng() - 0.5) * (level === 'normal' ? 3.5 : 0.25);
        if (v > highestOppVal) {
          highestOppVal = v;
          worst = c;
        }
      }
      return { type: 'draft_discard', charId: worst };
    }

    if (level === 'easy') {
      return { type: 'draft_pick', charId: pool[Math.floor(rng() * pool.length)] };
    }

    let best = pool[0];
    let bestScore = -Infinity;
    for (const c of pool) {
      const noise = level === 'normal' ? (rng() - 0.5) * 4.5 : (rng() - 0.5) * 0.25;
      const s = scoreCharacterFor(c, me, hand, view, level === 'hard') + noise;
      if (s > bestScore) {
        bestScore = s;
        best = c;
      }
    }
    return { type: 'draft_pick', charId: best };
  }

  /* ---------- GRAVEYARD ---------- */
  if (view.phase === 'graveyard' && view.graveyard?.seat === mySeat) {
    if (level === 'easy') return { type: 'graveyard_buy', buy: rng() < 0.5 };
    const cardId = view.graveyard.cardId;
    const def = citDistrict(cardId);
    const dup = citHasDistrict(me, cardId) || hand.includes(cardId);
    const buy = !dup && (def.cost >= 3 || !citCityColors(me.city, view.finalRound).colors.has(def.color));
    return { type: 'graveyard_buy', buy };
  }

  /* ---------- CHOOSE DRAW ---------- */
  if (view.phase === 'choose_draw' && view.turn?.seat === mySeat) {
    const offer = view.turn.drawOffer ?? [];
    if (offer.length === 0) return null;
    if (level === 'easy') {
      return { type: 'keep_card', cardId: offer[Math.floor(rng() * offer.length)] };
    }
    let best = offer[0];
    let bestVal = -Infinity;
    for (const id of offer) {
      const v = cardValue(id, me, hand, view) + (level === 'normal' ? (rng() - 0.5) * 2.0 : 0);
      if (v > bestVal) {
        bestVal = v;
        best = id;
      }
    }
    return { type: 'keep_card', cardId: best };
  }

  /* ---------- ACTIVE TURN ---------- */
  if (view.phase !== 'turn' || !view.turn || view.turn.seat !== mySeat) return null;
  const t = view.turn;

  // 1. Assassin & Thief declare immediately
  if (!t.abilityUsed && t.charId === 1) {
    return {
      type: 'assassinate',
      targetChar: chooseTargetChar(view, me, citAssassinTargets(), 'assassinate', level, rng),
    };
  }
  if (!t.abilityUsed && t.charId === 2) {
    return {
      type: 'steal',
      targetChar: chooseTargetChar(view, me, citThiefTargets(view.killedChar), 'steal', level, rng),
    };
  }

  // 2. Magician: swap BEFORE income if hand is tiny and an opponent has lots of cards
  if (!t.abilityUsed && t.charId === 3 && level !== 'easy') {
    const opponents = view.players.filter((p) => p.seatIndex !== mySeat);
    opponents.sort((a, b) => b.handCount - a.handCount);
    const topOpp = opponents[0];
    const unbuildableCount = hand.filter((c) => citHasDistrict(me, c)).length;
    if (topOpp && topOpp.handCount >= Math.max(3, hand.length + 2)) {
      return { type: 'magician_swap', targetSeat: topOpp.seatIndex };
    }
    if (unbuildableCount >= 2 && view.deckCount >= unbuildableCount) {
      return {
        type: 'magician_redraw',
        cardIds: hand.filter((c) => citHasDistrict(me, c)),
      };
    }
  }

  // 3. Income (2 gold vs draw cards)
  if (!t.incomeDone) {
    if (view.deckCount === 0) return { type: 'income_gold' };
    if (level === 'easy') {
      if (hand.length === 0) return { type: 'income_cards' };
      return rng() < 0.55 ? { type: 'income_gold' } : { type: 'income_cards' };
    }
    const playable = hand.filter((c) => !citHasDistrict(me, c));
    const affordableAfterGold = citBuildableCards(
      { gold: me.gold + 2 + citTaxGold(me, t.charId), city: me.city },
      hand,
      t.buildsLeft,
    );
    const hasLibOrObs = citHasDistrict(me, 'library') || citHasDistrict(me, 'observatory');
    if (playable.length === 0) return { type: 'income_cards' };
    if (hasLibOrObs && me.gold >= 4 && playable.length <= 2) return { type: 'income_cards' };
    if (affordableAfterGold.length > 0) return { type: 'income_gold' };
    if (playable.length <= 1 && me.gold >= 3) return { type: 'income_cards' };
    return { type: 'income_gold' };
  }

  // 4. Easy Magician after income
  if (!t.abilityUsed && t.charId === 3 && level === 'easy') {
    const opponents = view.players.filter((p) => p.seatIndex !== mySeat);
    if (opponents.length && rng() < 0.5) {
      return {
        type: 'magician_swap',
        targetSeat: opponents[Math.floor(rng() * opponents.length)].seatIndex,
      };
    }
    if (hand.length > 0 && view.deckCount > 0) {
      return { type: 'magician_redraw', cardIds: [hand[0]] };
    }
  }

  // 5. Purple district engines (Smithy & Laboratory)
  if (!t.smithyUsed && citHasDistrict(me, 'smithy') && me.gold >= 2 && view.deckCount >= 2) {
    if (level === 'hard' && hand.length <= 2 && me.gold >= 4) {
      return { type: 'use_smithy' };
    }
    if (level === 'normal' && hand.length <= 1 && me.gold >= 3) {
      return { type: 'use_smithy' };
    }
  }

  if (!t.labUsed && citHasDistrict(me, 'laboratory') && hand.length > 0) {
    const dup = hand.find((c) => citHasDistrict(me, c));
    if (dup) return { type: 'use_lab', cardId: dup };
    if (level === 'hard' && hand.length >= 4) {
      const sorted = [...hand].sort((a, b) => cardValue(a, me, hand, view) - cardValue(b, me, hand, view));
      if (cardValue(sorted[0], me, hand, view) < 2.2) {
        return { type: 'use_lab', cardId: sorted[0] };
      }
    }
  }

  // 6. Pro move for hard bots: if we can build a tax-color district BEFORE collecting tax, do it first!
  const taxColor = CIT_CHARACTERS[t.charId].taxColor;
  const taxNow = !t.taxCollected ? citTaxGold(me, t.charId) : 0;

  if (level === 'hard' && taxColor && !t.taxCollected && t.buildsLeft > 0) {
    const matchingBuildable = citBuildableCards(me, hand, t.buildsLeft).filter(
      (id) => citDistrict(id).color === taxColor || id === 'school_of_magic',
    );
    if (matchingBuildable.length > 0) {
      matchingBuildable.sort((a, b) => cardValue(b, me, hand, view) - cardValue(a, me, hand, view));
      return { type: 'build', cardId: matchingBuildable[0] };
    }
  }

  // Collect tax before building other cards (so we have maximum gold to afford expensive districts!)
  if (taxNow > 0) {
    return { type: 'collect_tax' };
  }

  // 7. Build districts
  if (t.buildsLeft > 0) {
    const buildable = citBuildableCards(me, hand, t.buildsLeft);
    if (buildable.length > 0) {
      if (level === 'easy') {
        if (rng() < 0.85) {
          return { type: 'build', cardId: buildable[Math.floor(rng() * buildable.length)] };
        }
      } else if (level === 'normal') {
        // Normal uses greedy single-card cost heuristic without full Architect knapsack
        const sorted = [...buildable].sort((a, b) => citDistrict(b).cost - citDistrict(a).cost);
        const pick = sorted.length > 1 && rng() < 0.35 ? sorted[1] : sorted[0];
        return { type: 'build', cardId: pick };
      } else {
        const plan = bestBuildPlan(me, hand, me.gold, t.buildsLeft, view, null);
        if (plan.length > 0) return { type: 'build', cardId: plan[0] };
      }
    }
  }

  // 8. Warlord destroy
  if (!t.abilityUsed && t.charId === 8) {
    const targets = citWarlordTargets(view, mySeat, me.gold);
    if (targets.length > 0) {
      if (level === 'easy') {
        const cheap = targets.filter((x) => x.cost <= 1);
        if (cheap.length && rng() < 0.5) {
          const pick = cheap[Math.floor(rng() * cheap.length)];
          return { type: 'warlord_destroy', targetSeat: pick.targetSeat, cardId: pick.cardId };
        }
      } else {
        let bestTarget: (typeof targets)[0] | null = null;
        let bestGain = level === 'hard' ? 1.8 : 2.5;
        for (const tg of targets) {
          const victim = view.players.find((p) => p.seatIndex === tg.targetSeat)!;
          const def = citDistrict(tg.cardId);
          const ptsRemoved = def.cost + (def.bonusPoints ?? 0);
          const nearFinish = victim.city.length >= view.config.targetDistricts - 1 ? 4.5 : 0;
          const isLeader =
            citLivePoints(victim, view.config.targetDistricts, view.firstFinisher, view.finalRound) >=
            citLivePoints(me, view.config.targetDistricts, view.firstFinisher, view.finalRound)
              ? 1.5
              : 0;
          const gain = ptsRemoved * 1.1 + nearFinish + isLeader - tg.cost * 1.35;
          if (gain > bestGain) {
            bestGain = gain;
            bestTarget = tg;
          }
        }
        if (bestTarget) {
          return {
            type: 'warlord_destroy',
            targetSeat: bestTarget.targetSeat,
            cardId: bestTarget.cardId,
          };
        }
      }
    }
  }

  return { type: 'end_turn' };
}
