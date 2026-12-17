import { findLegalPlays, isBombKind, resolveCombos } from './combos.js';
import {
  sortDengyanHand,
  type DengyanAction,
  type DengyanCard,
  type DengyanConfig,
  type DengyanPlayer,
  type DengyanRoundRow,
  type DengyanState,
} from './types.js';

const LOG_MAX = 80;

export function normalizeDengyanConfig(raw: unknown): DengyanConfig {
  const cfg = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Partial<DengyanConfig>) : {};
  const totalRounds = cfg.totalRounds === 1 || cfg.totalRounds === 3 || cfg.totalRounds === 5 ? cfg.totalRounds : 3;
  const maxMultiplier =
    cfg.maxMultiplier === 8 || cfg.maxMultiplier === 16 || cfg.maxMultiplier === 32 ? cfg.maxMultiplier : 16;
  return { totalRounds, maxMultiplier };
}

export function pushDengyanLog(s: DengyanState, line: string): void {
  s.log.push(line);
  if (s.log.length > LOG_MAX) s.log.splice(0, s.log.length - LOG_MAX);
}

export function createShuffled54(rng: () => number): DengyanCard[] {
  const deck: DengyanCard[] = Array.from({ length: 54 }, (_, i) => i);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = deck[i];
    deck[i] = deck[j];
    deck[j] = t;
  }
  return deck;
}

export function getDengyanPlayer(s: DengyanState, seatIndex: number): DengyanPlayer | undefined {
  return s.players.find((p) => p.seatIndex === seatIndex);
}

export function nextDengyanSeat(s: DengyanState, fromSeat: number): number {
  const ordered = [...s.players].sort((a, b) => a.seatIndex - b.seatIndex);
  const idx = ordered.findIndex((p) => p.seatIndex === fromSeat);
  return ordered[(idx + 1) % ordered.length].seatIndex;
}

export function startDengyanRound(s: DengyanState, dealerSeat: number, rng: () => number): void {
  s.roundNumber += 1;
  s.phase = 'playing';
  s.dealerSeat = dealerSeat;
  s.currentSeat = dealerSeat;
  s.drawPile = createShuffled54(rng);
  s.trick = null;
  s.multiplier = 1;
  s.bombsThisRound = 0;
  s.lastDraw = null;
  s.lastPlay = null;
  s.discards = [];
  s.lastRoundWinner = null;
  s.lastRoundRows = [];
  s.readyNext = [];

  for (const p of s.players) {
    p.hand = [];
    p.lastRoundDelta = 0;
    p.playsThisRound = 0;
    p.passedThisTrick = false;
    p.lastAction = null;
  }

  // Deal clockwise from dealer: 5 cards each, then 1 extra card to dealer (6 cards total)
  const ordered = [...s.players].sort((a, b) => a.seatIndex - b.seatIndex);
  const startIdx = Math.max(0, ordered.findIndex((p) => p.seatIndex === dealerSeat));
  for (let round = 0; round < 5; round++) {
    for (let step = 0; step < ordered.length; step++) {
      ordered[(startIdx + step) % ordered.length].hand.push(s.drawPile.pop()!);
    }
  }
  const dealer = getDengyanPlayer(s, dealerSeat)!;
  dealer.hand.push(s.drawPile.pop()!);

  for (const p of s.players) {
    p.hand = sortDengyanHand(p.hand);
  }

  pushDengyanLog(
    s,
    `—— 第 ${s.roundNumber}/${s.config.totalRounds} 局开始 · ${dealer.nickname} 坐庄（6 张起手）`,
  );
}

function settleRound(s: DengyanState, winnerSeat: number): void {
  const winner = getDengyanPlayer(s, winnerSeat)!;
  winner.roundsWon += 1;
  s.lastRoundWinner = winnerSeat;

  let winnerGain = 0;
  const rows: DengyanRoundRow[] = [];

  for (const p of s.players) {
    if (p.seatIndex === winnerSeat) continue;
    const cardsLeft = p.hand.length;
    const shutout = p.playsThisRound === 0;
    const loss = cardsLeft * s.multiplier * (shutout ? 2 : 1);
    p.lastRoundDelta = -loss;
    p.totalScore -= loss;
    winnerGain += loss;
    if (shutout) {
      p.shutoutsTaken += 1;
      winner.shutoutsGiven += 1;
    }
    rows.push({
      seatIndex: p.seatIndex,
      cardsLeft,
      shutout,
      roundDelta: -loss,
      totalScore: p.totalScore,
    });
  }

  winner.lastRoundDelta = winnerGain;
  winner.totalScore += winnerGain;
  rows.unshift({
    seatIndex: winner.seatIndex,
    cardsLeft: 0,
    shutout: false,
    roundDelta: winnerGain,
    totalScore: winner.totalScore,
  });

  s.lastRoundRows = rows;
  s.readyNext = [];

  const shutoutNames = rows
    .filter((r) => r.shutout)
    .map((r) => getDengyanPlayer(s, r.seatIndex)!.nickname);
  const extra = shutoutNames.length > 0 ? `（${shutoutNames.join('、')} 被干瞪眼关门 ×2）` : '';
  pushDengyanLog(
    s,
    `${winner.nickname} 率先出完手牌，本局赢得 +${winnerGain} 分（×${s.multiplier}）${extra}`,
  );

  if (s.roundNumber >= s.config.totalRounds) {
    finalizeDengyanMatch(s);
  } else {
    s.phase = 'round_over';
  }
}

export function finalizeDengyanMatch(s: DengyanState): void {
  s.phase = 'finished';
  const sorted = [...s.players].sort(
    (a, b) => b.totalScore - a.totalScore || b.roundsWon - a.roundsWon || a.seatIndex - b.seatIndex,
  );
  const topScore = sorted[0]?.totalScore ?? 0;
  s.winners = sorted.filter((p) => p.totalScore === topScore).map((p) => p.seatIndex);
  const names = s.winners.map((seat) => getDengyanPlayer(s, seat)!.nickname).join('、');
  pushDengyanLog(s, `全部对局结束，${names} 以 ${topScore >= 0 ? `+${topScore}` : topScore} 分夺冠！`);
}

export function dengyanLegalActions(s: DengyanState, seatIndex: number): DengyanAction[] {
  if (s.phase === 'round_over') {
    return s.readyNext.includes(seatIndex) ? [] : [{ type: 'next_round' }];
  }
  if (s.phase !== 'playing' || s.currentSeat !== seatIndex) return [];
  const p = getDengyanPlayer(s, seatIndex);
  if (!p) return [];
  const plays = findLegalPlays(p.hand, s.trick?.combo ?? null);
  const out: DengyanAction[] = plays.map((pl) => ({
    type: 'play',
    cards: pl.cards,
    rank: pl.combo.rank,
  }));
  if (s.trick !== null) {
    out.push({ type: 'pass' });
  }
  return out;
}

export function applyDengyanAction(
  prev: DengyanState,
  seatIndex: number,
  action: DengyanAction,
  rng: () => number = Math.random,
): DengyanState {
  if (prev.phase === 'finished') throw new Error('牌局已经结束');
  if (!getDengyanPlayer(prev, seatIndex)) throw new Error('你不在这桌牌局里');

  const s: DengyanState = structuredClone(prev);
  const actor = getDengyanPlayer(s, seatIndex)!;

  if (s.phase === 'round_over') {
    if (action.type !== 'next_round') throw new Error('本局已结算，请点击下一局继续');
    if (!s.readyNext.includes(seatIndex)) {
      s.readyNext.push(seatIndex);
    }
    s.seq += 1;

    const humans = s.players.filter((p) => !p.isBot);
    const allHumansReady = humans.length > 0 && humans.every((p) => s.readyNext.includes(p.seatIndex));
    const allReady = s.players.every((p) => s.readyNext.includes(p.seatIndex));
    if (allHumansReady || allReady) {
      const nextDealer = s.lastRoundWinner ?? nextDengyanSeat(s, s.dealerSeat);
      startDengyanRound(s, nextDealer, rng);
    }
    return s;
  }

  // Playing phase
  if (s.currentSeat !== seatIndex) throw new Error('还没轮到你出牌');

  if (action.type === 'pass') {
    if (!s.trick) throw new Error('你是本轮先手，必须出牌不能过');
    actor.passedThisTrick = true;
    actor.lastAction = '不要';
    s.seq += 1;
    pushDengyanLog(s, `${actor.nickname} 不要`);

    const nextSeat = nextDengyanSeat(s, seatIndex);
    if (nextSeat === s.trick.seatIndex) {
      // Everyone else passed -> trick winner draws 1 card (if deck remains) and leads fresh trick
      const winner = getDengyanPlayer(s, nextSeat)!;
      s.trick = null;
      for (const p of s.players) {
        p.passedThisTrick = false;
        p.lastAction = null;
      }
      if (s.drawPile.length > 0) {
        const drawn = s.drawPile.pop()!;
        winner.hand = sortDengyanHand([...winner.hand, drawn]);
        s.lastDraw = { seatIndex: winner.seatIndex, seq: s.seq };
        winner.lastAction = '摸1张';
        pushDengyanLog(s, `${winner.nickname} 赢下本轮并摸牌 1 张（余 ${s.drawPile.length} 张）`);
      } else {
        pushDengyanLog(s, `${winner.nickname} 赢下本轮，获得先手出牌权`);
      }
      s.currentSeat = winner.seatIndex;
    } else {
      s.currentSeat = nextSeat;
    }
    return s;
  }

  if (action.type === 'play') {
    const cards = action.cards;
    if (!Array.isArray(cards) || cards.length === 0) throw new Error('请选择要打出的牌');
    const handSet = new Set(actor.hand);
    if (new Set(cards).size !== cards.length || cards.some((c) => !handSet.has(c))) {
      throw new Error('你手里没有这些牌');
    }

    const allowSoloJoker = actor.hand.length === 1;
    const candidates = resolveCombos(cards, s.trick?.combo ?? null, allowSoloJoker);
    if (candidates.length === 0) {
      throw new Error(s.trick ? '所选牌型无法压过桌面牌' : '所选牌不能组成合法牌型');
    }
    const chosen =
      action.rank !== undefined
        ? candidates.find((c) => c.rank === action.rank) ?? candidates[0]
        : candidates[0];

    // Remove played cards from hand
    const playedSet = new Set(cards);
    actor.hand = actor.hand.filter((c) => !playedSet.has(c));
    actor.playsThisRound += 1;
    actor.cardsPlayed += cards.length;
    actor.passedThisTrick = false;
    actor.lastAction = chosen.label;
    for (const p of s.players) {
      if (p.seatIndex !== seatIndex) p.passedThisTrick = false;
    }

    s.seq += 1;
    const orderedPlayed = sortDengyanHand(cards);
    s.trick = { seatIndex, cards: orderedPlayed, combo: chosen };
    s.lastPlay = { seatIndex, cards: orderedPlayed, combo: chosen, seq: s.seq };
    (s.discards ??= []).push({ seatIndex, cards: orderedPlayed, seq: s.seq });

    if (isBombKind(chosen.kind)) {
      actor.bombsPlayed += 1;
      s.bombsThisRound += 1;
      s.multiplier = Math.min(s.config.maxMultiplier, s.multiplier * 2);
      pushDengyanLog(s, `${actor.nickname} 炸出【${chosen.label}】！本局倍率升至 ×${s.multiplier}`);
    } else {
      pushDengyanLog(s, `${actor.nickname} 打出「${chosen.label}」`);
    }

    if (actor.hand.length === 0) {
      settleRound(s, seatIndex);
      return s;
    }

    s.currentSeat = nextDengyanSeat(s, seatIndex);
    return s;
  }

  throw new Error('未知操作');
}
