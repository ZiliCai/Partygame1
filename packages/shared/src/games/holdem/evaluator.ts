import {
  HOLDEM_HAND_NAMES,
  cardRank,
  cardSuit,
  rankText,
  type HoldemCard,
  type HoldemHandEval,
  type HoldemPlayer,
  type HoldemPot,
} from './types.js';

const BASE = 15;
const P4 = BASE ** 4;
const P3 = BASE ** 3;
const P2 = BASE ** 2;
const P5 = BASE ** 5;

function packScore(category: number, t0: number, t1 = 0, t2 = 0, t3 = 0, t4 = 0): number {
  return category * P5 + t0 * P4 + t1 * P3 + t2 * P2 + t3 * BASE + t4;
}

/**
 * Evaluates an exact 5-card Texas Hold'em hand.
 */
export function evaluateFive(cards: readonly HoldemCard[]): HoldemHandEval {
  // Sort cards descending by rank (tie-break by suit for determinism).
  const sorted = [...cards].sort((a, b) => cardRank(b) - cardRank(a) || cardSuit(a) - cardSuit(b));
  const ranks = sorted.map(cardRank);
  const suits = sorted.map(cardSuit);

  const isFlush = suits[0] === suits[1] && suits[1] === suits[2] && suits[2] === suits[3] && suits[3] === suits[4];

  // Count occurrences per rank
  const groups = new Map<number, HoldemCard[]>();
  for (const c of sorted) {
    const r = cardRank(c);
    const list = groups.get(r);
    if (list) list.push(c);
    else groups.set(r, [c]);
  }
  const byCount = [...groups.entries()].sort((a, b) => b[1].length - a[1].length || b[0] - a[0]);

  // Straight check (only possible when all 5 ranks are distinct)
  let straightHigh = 0;
  let straightCards: HoldemCard[] = sorted;
  if (byCount.length === 5) {
    if (ranks[0] - ranks[4] === 4) {
      straightHigh = ranks[0];
    } else if (ranks[0] === 14 && ranks[1] === 5 && ranks[2] === 4 && ranks[3] === 3 && ranks[4] === 2) {
      // Wheel straight: 5-4-3-2-A
      straightHigh = 5;
      straightCards = [sorted[1], sorted[2], sorted[3], sorted[4], sorted[0]];
    }
  }

  // 9: Royal Flush / 8: Straight Flush
  if (isFlush && straightHigh > 0) {
    const cat = straightHigh === 14 ? 9 : 8;
    return {
      category: cat,
      name: HOLDEM_HAND_NAMES[cat],
      score: packScore(cat, straightHigh),
      bestFive: straightCards,
    };
  }

  // 7: Four of a Kind
  if (byCount[0][1].length === 4) {
    const quadRank = byCount[0][0];
    const kickerRank = byCount[1][0];
    return {
      category: 7,
      name: HOLDEM_HAND_NAMES[7],
      score: packScore(7, quadRank, kickerRank),
      bestFive: [...byCount[0][1], ...byCount[1][1]],
    };
  }

  // 6: Full House
  if (byCount[0][1].length === 3 && byCount[1][1].length === 2) {
    return {
      category: 6,
      name: HOLDEM_HAND_NAMES[6],
      score: packScore(6, byCount[0][0], byCount[1][0]),
      bestFive: [...byCount[0][1], ...byCount[1][1]],
    };
  }

  // 5: Flush
  if (isFlush) {
    return {
      category: 5,
      name: HOLDEM_HAND_NAMES[5],
      score: packScore(5, ranks[0], ranks[1], ranks[2], ranks[3], ranks[4]),
      bestFive: sorted,
    };
  }

  // 4: Straight
  if (straightHigh > 0) {
    return {
      category: 4,
      name: HOLDEM_HAND_NAMES[4],
      score: packScore(4, straightHigh),
      bestFive: straightCards,
    };
  }

  // 3: Three of a Kind
  if (byCount[0][1].length === 3) {
    return {
      category: 3,
      name: HOLDEM_HAND_NAMES[3],
      score: packScore(3, byCount[0][0], byCount[1][0], byCount[2][0]),
      bestFive: [...byCount[0][1], ...byCount[1][1], ...byCount[2][1]],
    };
  }

  // 2: Two Pair
  if (byCount[0][1].length === 2 && byCount[1][1].length === 2) {
    return {
      category: 2,
      name: HOLDEM_HAND_NAMES[2],
      score: packScore(2, byCount[0][0], byCount[1][0], byCount[2][0]),
      bestFive: [...byCount[0][1], ...byCount[1][1], ...byCount[2][1]],
    };
  }

  // 1: One Pair
  if (byCount[0][1].length === 2) {
    return {
      category: 1,
      name: HOLDEM_HAND_NAMES[1],
      score: packScore(1, byCount[0][0], byCount[1][0], byCount[2][0], byCount[3][0]),
      bestFive: [...byCount[0][1], ...byCount[1][1], ...byCount[2][1], ...byCount[3][1]],
    };
  }

  // 0: High Card
  return {
    category: 0,
    name: HOLDEM_HAND_NAMES[0],
    score: packScore(0, ranks[0], ranks[1], ranks[2], ranks[3], ranks[4]),
    bestFive: sorted,
  };
}

/**
 * Finds the strongest 5-card Hold'em hand among 5, 6, or 7 cards.
 */
export function evaluateBestHand(cards: readonly HoldemCard[]): HoldemHandEval {
  const n = cards.length;
  if (n < 5) {
    throw new Error(`Need at least 5 cards to evaluate a Hold'em hand (got ${n})`);
  }
  if (n === 5) return evaluateFive(cards);

  let best: HoldemHandEval | null = null;
  const pick: HoldemCard[] = [0, 0, 0, 0, 0];

  for (let a = 0; a < n - 4; a++) {
    pick[0] = cards[a];
    for (let b = a + 1; b < n - 3; b++) {
      pick[1] = cards[b];
      for (let c = b + 1; c < n - 2; c++) {
        pick[2] = cards[c];
        for (let d = c + 1; d < n - 1; d++) {
          pick[3] = cards[d];
          for (let e = d + 1; e < n; e++) {
            pick[4] = cards[e];
            const res = evaluateFive(pick);
            if (!best || res.score > best.score) best = res;
          }
        }
      }
    }
  }
  return best!;
}

/**
 * Friendly label for the player's current hand at any street (including preflop 2-card preview).
 */
export function describeCurrentHand(hole: readonly HoldemCard[], community: readonly HoldemCard[]): { label: string; bestFive: HoldemCard[] } {
  if (hole.length + community.length >= 5) {
    const res = evaluateBestHand([...hole, ...community]);
    return { label: res.name, bestFive: res.bestFive };
  }
  if (hole.length === 2) {
    const r1 = cardRank(hole[0]);
    const r2 = cardRank(hole[1]);
    const hi = Math.max(r1, r2);
    const lo = Math.min(r1, r2);
    const suited = cardSuit(hole[0]) === cardSuit(hole[1]);
    if (r1 === r2) {
      return { label: `口袋对 ${rankText(r1)}`, bestFive: [...hole] };
    }
    if (suited && (hi - lo === 1 || (hi === 14 && lo === 2))) {
      return { label: `同花连张 ${rankText(hi)}${rankText(lo)}`, bestFive: [...hole] };
    }
    if (suited) {
      return { label: `同花 ${rankText(hi)}${rankText(lo)}`, bestFive: [...hole] };
    }
    return { label: `高牌 ${rankText(hi)}${rankText(lo)}`, bestFive: [...hole] };
  }
  return { label: '', bestFive: [] };
}

/**
 * Splits total hand bets into Main Pot and Side Pots cleanly.
 * Guarantees sum(pot.amount) === sum(player.handBet), and merges adjacent levels with identical eligible winners.
 */
export function computePots(players: readonly Pick<HoldemPlayer, 'seatIndex' | 'handBet' | 'folded'>[]): HoldemPot[] {
  const contributors = players.filter((p) => p.handBet > 0);
  if (contributors.length === 0) return [];

  const levels = [...new Set(contributors.map((p) => p.handBet))].sort((a, b) => a - b);
  const pots: HoldemPot[] = [];
  let prev = 0;

  for (const level of levels) {
    const slice = level - prev;
    if (slice <= 0) continue;
    const inLayer = contributors.filter((p) => p.handBet >= level);
    const amount = slice * inLayer.length;
    const eligibleSeats = inLayer
      .filter((p) => !p.folded)
      .map((p) => p.seatIndex)
      .sort((a, b) => a - b);

    const last = pots[pots.length - 1];
    const sameEligible =
      last &&
      last.eligibleSeats.length === eligibleSeats.length &&
      last.eligibleSeats.every((s, idx) => s === eligibleSeats[idx]);

    if (sameEligible) {
      last.amount += amount;
    } else if (eligibleSeats.length === 0 && last) {
      // Dead money from folded players above the highest remaining live bet merges into the last live pot.
      last.amount += amount;
    } else {
      pots.push({ amount, eligibleSeats });
    }
    prev = level;
  }

  return pots;
}
