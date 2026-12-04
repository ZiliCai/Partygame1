import type { BotLevel } from '../../types/common.js';
import { evaluateBestHand } from './evaluator.js';
import { getHoldemActionBounds, getPlayer, seatsLeftOfDealer } from './rules.js';
import {
  cardRank,
  cardSuit,
  type HoldemAction,
  type HoldemCard,
  type HoldemState,
} from './types.js';

/**
 * Chen-inspired preflop hand strength in [0, 1].
 */
export function preflopStrength(hole: readonly [HoldemCard, HoldemCard]): number {
  const r1 = cardRank(hole[0]);
  const r2 = cardRank(hole[1]);
  const hi = Math.max(r1, r2);
  const lo = Math.min(r1, r2);
  const suited = cardSuit(hole[0]) === cardSuit(hole[1]);

  let score: number;
  if (hi === 14) score = 10;
  else if (hi === 13) score = 8;
  else if (hi === 12) score = 7;
  else if (hi === 11) score = 6;
  else score = hi / 2;

  if (hi === lo) {
    score = Math.max(5, score * 2);
    if (hi === 5) score += 0.5;
  } else {
    if (suited) score += 2;
    const gap = hi - lo - 1;
    if (gap === 0) score += 0;
    else if (gap === 1) score -= 1;
    else if (gap === 2) score -= 2;
    else if (gap === 3) score -= 4;
    else score -= 5;

    if (gap <= 1 && hi < 12) score += 1;
    // Wheel ace-low suited bonus (A2s-A5s)
    if (hi === 14 && lo <= 5 && suited) score += 2.2;
  }

  // Normalize roughly from [-2, 20] into [0.05, 0.99]
  return Math.max(0.05, Math.min(0.99, (score + 2) / 22));
}

function detectDrawBonus(hole: readonly [HoldemCard, HoldemCard], community: readonly HoldemCard[]): number {
  if (community.length >= 5) return 0;
  const all = [...hole, ...community];
  const isTurn = community.length === 4;
  let bonus = 0;

  // Flush draw: 4 cards of a suit with at least 1 in hole
  for (let suit = 0; suit < 4; suit++) {
    const inAll = all.filter((c) => cardSuit(c) === suit).length;
    const inHole = hole.filter((c) => cardSuit(c) === suit).length;
    if (inAll === 4 && inHole >= 1) {
      bonus += isTurn ? 0.09 : 0.16;
      break;
    }
  }

  // Straight draw: count distinct ranks needed to make a 5-card straight
  const rankSet = new Set(all.map(cardRank));
  if (rankSet.has(14)) rankSet.add(1);
  let openEnded = false;
  let gutshot = false;
  for (let start = 1; start <= 10; start++) {
    let hit = 0;
    let holeUsed = false;
    for (let r = start; r < start + 5; r++) {
      if (rankSet.has(r)) {
        hit++;
        if (hole.some((c) => cardRank(c) === r || (r === 1 && cardRank(c) === 14))) {
          holeUsed = true;
        }
      }
    }
    if (hit === 4 && holeUsed) {
      // If missing one of the two ends (and not A-high/A-low one-sided), count as OESD
      const missLow = !rankSet.has(start);
      const missHigh = !rankSet.has(start + 4);
      if ((missLow && start > 1) || (missHigh && start < 10)) {
        openEnded = true;
      } else {
        gutshot = true;
      }
    }
  }
  if (openEnded) bonus += isTurn ? 0.07 : 0.12;
  else if (gutshot) bonus += isTurn ? 0.03 : 0.05;

  return Math.min(0.24, bonus);
}

/**
 * Postflop heuristic hand strength in [0, 1], factoring board-only pairs and draws.
 */
export function postflopStrength(hole: readonly [HoldemCard, HoldemCard], community: readonly HoldemCard[]): number {
  const ev = evaluateBestHand([...hole, ...community]);
  const boardRanks = community.map(cardRank);
  const boardMax = Math.max(...boardRanks);
  const holeRanks = [cardRank(hole[0]), cardRank(hole[1])];
  const boardCounts = new Map<number, number>();
  for (const r of boardRanks) boardCounts.set(r, (boardCounts.get(r) ?? 0) + 1);
  const boardHasPair = [...boardCounts.values()].some((v) => v >= 2);
  const holeMatchesBoard = holeRanks.some((r) => boardCounts.has(r));
  const isPocketPair = holeRanks[0] === holeRanks[1];

  let base: number;
  switch (ev.category) {
    case 0: {
      const hi = Math.max(holeRanks[0], holeRanks[1]);
      base = 0.1 + ((hi - 2) / 12) * 0.17;
      break;
    }
    case 1: {
      if (boardHasPair && !isPocketPair && !holeMatchesBoard) {
        // Playing the board pair only
        const hi = Math.max(holeRanks[0], holeRanks[1]);
        base = 0.22 + ((hi - 2) / 12) * 0.12;
      } else if (isPocketPair && holeRanks[0] > boardMax) {
        // Overpair
        base = 0.64 + ((holeRanks[0] - 8) / 12) * 0.08;
      } else if (holeMatchesBoard && Math.max(...holeRanks.filter((r) => boardCounts.has(r))) === boardMax) {
        // Top pair
        const kicker = holeRanks.find((r) => r !== boardMax) ?? boardMax;
        base = 0.52 + ((kicker - 2) / 12) * 0.14;
      } else {
        // Middle/bottom pair
        const pairRank = isPocketPair ? holeRanks[0] : Math.max(...holeRanks.filter((r) => boardCounts.has(r)));
        base = 0.36 + ((pairRank - 2) / 12) * 0.14;
      }
      break;
    }
    case 2: {
      // Two pair (discount if board already has a pair and player only pairs once)
      const boardPairs = [...boardCounts.values()].filter((v) => v >= 2).length;
      if (boardPairs >= 2 && !holeMatchesBoard && !isPocketPair) {
        base = 0.42;
      } else if (boardPairs === 1) {
        base = 0.65;
      } else {
        base = 0.78;
      }
      break;
    }
    case 3:
      base = 0.85;
      break;
    case 4:
      base = 0.91;
      break;
    case 5:
      base = 0.94;
      break;
    case 6:
      base = 0.97;
      break;
    default:
      base = 0.99;
      break;
  }

  const draw = ev.category <= 2 ? detectDrawBonus(hole, community) : 0;
  return Math.max(0.05, Math.min(0.99, base + draw));
}

function clampRaise(target: number, min: number, max: number, step: number): number {
  const snapped = Math.round(target / step) * step;
  return Math.max(min, Math.min(max, snapped));
}

export function chooseHoldemBotAction(
  s: HoldemState,
  seatIndex: number,
  level: BotLevel,
  rng: () => number,
): HoldemAction | null {
  if (s.phase === 'hand_over') {
    const p = getPlayer(s, seatIndex);
    if (p && !p.eliminated && !s.readyNext.includes(seatIndex)) {
      return { type: 'next_hand' };
    }
    return null;
  }

  if (s.phase !== 'playing' || s.currentSeat !== seatIndex) return null;
  const p = getPlayer(s, seatIndex);
  if (!p || !p.hole) return null;

  const b = getHoldemActionBounds(s, seatIndex);
  const totalPot = s.players.reduce((sum, pl) => sum + pl.handBet, 0);
  const toCall = b.callAmount;
  const potOdds = toCall > 0 ? toCall / Math.max(1, totalPot + toCall) : 0;
  const bb = Math.max(1, s.bigBlind);
  const stackInBB = (p.chips + p.streetBet) / bb;
  const activeOpponents = s.players.filter((o) => !o.eliminated && !o.folded && o.seatIndex !== seatIndex).length;

  // Position bonus: later seats act with more information (0 = early, 1 = button)
  const order = seatsLeftOfDealer(s).filter((seat) => {
    const pl = getPlayer(s, seat);
    return pl && !pl.eliminated && !pl.folded;
  });
  const posIdx = Math.max(0, order.indexOf(seatIndex));
  const positionRatio = order.length > 1 ? posIdx / (order.length - 1) : 1;

  const rawStrength =
    s.community.length === 0 ? preflopStrength(p.hole) : postflopStrength(p.hole, s.community);
  // Multiway discount: single pair loses value against 3+ opponents
  const multiwayAdj = activeOpponents > 1 ? Math.min(0.1, (activeOpponents - 1) * 0.025) : 0;

  if (level === 'easy') {
    // Loose-passive calling station: over-calls weak hands, rarely raises properly, occasional random min-bet.
    const noisy = Math.max(0.05, Math.min(0.99, rawStrength + (rng() - 0.45) * 0.28));
    if (b.canCheck) {
      if (b.canRaise && noisy > 0.72 && rng() < 0.45) {
        return { type: 'raise', to: clampRaise(b.minRaiseTo, b.minRaiseTo, b.maxRaiseTo, Math.max(5, s.smallBlind)) };
      }
      return { type: 'check' };
    }
    // Facing a bet: easy bot calls way too often even with poor odds
    const bigBetRatio = toCall / Math.max(1, p.chips);
    if (noisy > 0.28 || (bigBetRatio < 0.25 && rng() < 0.65)) {
      if (b.canRaise && noisy > 0.86 && rng() < 0.3) {
        return { type: 'raise', to: b.minRaiseTo };
      }
      return { type: 'call' };
    }
    return { type: 'fold' };
  }

  if (level === 'normal') {
    const strength = Math.max(0.05, Math.min(0.99, rawStrength - multiwayAdj + positionRatio * 0.04 + (rng() - 0.5) * 0.08));

    // Short stack push/fold preflop
    if (s.community.length === 0 && stackInBB <= 7 && strength >= 0.62 && b.canRaise) {
      return { type: 'raise', to: b.maxRaiseTo };
    }

    if (b.canCheck) {
      if (b.canRaise && strength >= 0.64) {
        const size = s.community.length === 0 ? Math.round(bb * 2.5) : Math.round(totalPot * 0.55);
        return { type: 'raise', to: clampRaise(Math.max(b.minRaiseTo, size), b.minRaiseTo, b.maxRaiseTo, s.smallBlind) };
      }
      if (b.canRaise && strength >= 0.52 && positionRatio > 0.6 && rng() < 0.35) {
        const size = Math.max(b.minRaiseTo, Math.round(totalPot * 0.45));
        return { type: 'raise', to: clampRaise(size, b.minRaiseTo, b.maxRaiseTo, s.smallBlind) };
      }
      return { type: 'check' };
    }

    // Facing a bet
    const required = Math.min(0.78, potOdds + 0.14);
    if (b.canRaise && strength >= 0.8 && rng() < 0.65) {
      const target = s.currentBet + Math.max(s.minRaiseDelta, Math.round(totalPot * 0.6));
      return { type: 'raise', to: clampRaise(target, b.minRaiseTo, b.maxRaiseTo, s.smallBlind) };
    }
    if (strength >= required || (toCall <= bb && strength >= 0.34)) {
      return { type: 'call' };
    }
    return { type: 'fold' };
  }

  // HARD: position-aware, pot-odds disciplined, semi-bluffing & value-sizing shark
  const drawBonus = s.community.length >= 3 && s.community.length < 5 ? detectDrawBonus(p.hole, s.community) : 0;
  const posEdge = (positionRatio - 0.45) * 0.08;
  const strength = Math.max(0.04, Math.min(0.99, rawStrength - multiwayAdj + posEdge));

  // Push/fold when short-stacked (< 9 BB)
  if (s.community.length === 0 && stackInBB <= 9) {
    const pushThresh = activeOpponents === 1 ? 0.54 : 0.64 - positionRatio * 0.08;
    if (strength >= pushThresh) {
      if (b.canRaise) return { type: 'raise', to: b.maxRaiseTo };
      if (b.canCall) return { type: 'call' };
    }
    return b.canCheck ? { type: 'check' } : { type: 'fold' };
  }

  if (b.canCheck) {
    // Occasional slow-play with monsters on flop/turn to trap calling stations
    if (s.community.length >= 3 && s.community.length <= 4 && rawStrength >= 0.93 && rng() < 0.22) {
      return { type: 'check' };
    }
    // Value bet strong hands with crisp 55%-75% pot sizing
    if (b.canRaise && strength >= 0.62) {
      const potFrac = strength >= 0.82 ? 0.72 : 0.55;
      const target = s.community.length === 0 ? Math.round(bb * (2.5 + activeOpponents * 0.3)) : Math.round(totalPot * potFrac);
      return { type: 'raise', to: clampRaise(Math.max(b.minRaiseTo, target), b.minRaiseTo, b.maxRaiseTo, s.smallBlind) };
    }
    // Semi-bluff strong draws or late-position stab
    if (b.canRaise && ((drawBonus >= 0.11 && rng() < 0.55) || (positionRatio >= 0.75 && activeOpponents <= 2 && rng() < 0.16))) {
      const target = Math.max(b.minRaiseTo, Math.round(totalPot * 0.52));
      return { type: 'raise', to: clampRaise(target, b.minRaiseTo, b.maxRaiseTo, s.smallBlind) };
    }
    return { type: 'check' };
  }

  // Facing a bet or raise
  const callFracOfStack = toCall / Math.max(1, p.chips);
  const priceAdjustedNeed = Math.min(0.84, potOdds + 0.12 + (callFracOfStack > 0.45 ? 0.12 : 0));

  // Re-raise for value with top hands
  if (b.canRaise && strength >= 0.82) {
    const raiseSize =
      strength >= 0.92 && (callFracOfStack > 0.3 || totalPot > p.chips * 0.6)
        ? b.maxRaiseTo
        : s.currentBet + Math.max(s.minRaiseDelta, Math.round(totalPot * 0.75));
    return { type: 'raise', to: clampRaise(raiseSize, b.minRaiseTo, b.maxRaiseTo, s.smallBlind) };
  }

  // Aggressive semi-bluff raise on flop with big draws facing small bet
  if (b.canRaise && s.community.length === 3 && drawBonus >= 0.15 && callFracOfStack < 0.25 && rng() < 0.35) {
    const target = s.currentBet + Math.max(s.minRaiseDelta, Math.round(totalPot * 0.6));
    return { type: 'raise', to: clampRaise(target, b.minRaiseTo, b.maxRaiseTo, s.smallBlind) };
  }

  // Disciplined call if equity beats pot odds (or cheap preflop call with playable hand)
  if (strength >= priceAdjustedNeed) {
    return { type: 'call' };
  }
  if (s.community.length === 0 && toCall <= bb && strength >= 0.42 + (activeOpponents > 2 ? 0.04 : 0)) {
    return { type: 'call' };
  }
  return { type: 'fold' };
}
