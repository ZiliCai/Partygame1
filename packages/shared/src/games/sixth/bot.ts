import type { BotLevel } from '../../types/common.js';
import { SIX_CARDS, SIX_ROW_MAX, sixSum } from './data.js';
import type { SixAction, SixView } from './types.js';

function target(rows: number[][], card: number) {
  let best = -1;
  for (let i = 0; i < rows.length; i++) {
    const end = rows[i][rows[i].length - 1];
    if (end < card && (best < 0 || end > rows[best][rows[best].length - 1])) best = i;
  }
  return best;
}

/** Cheapest row to collect; ties go to the longer row (clears more of the table). */
function cheapestRow(rows: number[][]) {
  let best = 0;
  for (let i = 1; i < rows.length; i++) {
    const d = sixSum(rows[i]) - sixSum(rows[best]);
    if (d < 0 || (d === 0 && rows[i].length > rows[best].length)) best = i;
  }
  return best;
}

/** Binomial probability mass P(X = k), X ~ B(n, q). */
function pmf(n: number, k: number, q: number) {
  if (k < 0 || k > n) return 0;
  let c = 1;
  for (let i = 1; i <= k; i++) c = (c * (n - k + i)) / i;
  return c * q ** k * (1 - q) ** (n - k);
}

/**
 * Expected penalty for playing `card` now. `between(lo, hi)` counts cards opponents might hold
 * strictly between lo and hi, out of `pool` such cards in total.
 */
function risk(rows: number[][], card: number, others: number, between: (lo: number, hi: number) => number, pool: number) {
  const r = target(rows, card);
  if (r < 0) return Math.min(...rows.map(sixSum)) * 0.95;
  const row = rows[r];
  const slots = SIX_ROW_MAX - row.length;
  const q = pool > 0 ? Math.min(1, between(row[row.length - 1], card) / pool) : 0;
  // With k opponent cards landing in front of ours, ours is a sixth card when k ≡ slots (mod 5).
  let p = 0;
  for (let k = slots; k <= others; k += SIX_ROW_MAX) p += pmf(others, k, q);
  return p * (sixSum(row) + slots * 1.6);
}

function unseenCards(view: SixView) {
  const known = new Set([...(view.hand ?? []), ...view.seen, ...view.rows.flat()]);
  const out: number[] = [];
  for (let c = 1; c <= SIX_CARDS; c++) if (!known.has(c)) out.push(c);
  return out;
}

/** Normal level: risk from plain number gaps, no memory of what was played. */
function normalCosts(view: SixView, hand: number[]) {
  const pool = SIX_CARDS - hand.length - view.rows.flat().length;
  return hand.map((c) => risk(view.rows, c, view.players.length - 1, (lo, hi) => hi - lo - 1, pool));
}

/** Place one turn's plays; returns penalty per player index. */
function resolveTurn(rows: number[][], plays: { who: number; card: number }[], gained: number[]) {
  plays.sort((a, b) => a.card - b.card);
  for (const { who, card } of plays) {
    let r = target(rows, card);
    if (r < 0) {
      r = cheapestRow(rows);
      gained[who] += sixSum(rows[r]);
      rows[r] = [card];
    } else if (rows[r].length >= SIX_ROW_MAX) {
      gained[who] += sixSum(rows[r]);
      rows[r] = [card];
    } else rows[r].push(card);
  }
}

/**
 * Hard level: for each card, deal the unseen cards to opponents at random and play out the rest
 * of the round (everyone using the normal-level rule afterwards); average our penalty.
 */
function rolloutCosts(view: SixView, hand: number[], rng: () => number) {
  const me = view.viewer!;
  const unseen = unseenCards(view);
  const opp = view.players.filter((p) => p.seatIndex !== me);
  const n = view.players.length;
  const budget = 260_000;
  const work = Math.max(1, hand.length * hand.length * n * hand.length);
  const samples = Math.max(24, Math.min(200, Math.round(budget / work)));
  const totals = hand.map(() => 0);
  const pool = [...unseen];
  for (let k = 0; k < samples; k++) {
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const oppHands: number[][] = [];
    let at = 0;
    for (const p of opp) {
      oppHands.push(pool.slice(at, at + p.handCount));
      at += p.handCount;
    }
    hand.forEach((first, h) => {
      const rows = view.rows.map((r) => [...r]);
      const hands = [hand.filter((c) => c !== first), ...oppHands.map((x) => [...x])];
      const gained = new Array(hands.length).fill(0);
      // Cards nobody at this table can hold (undealt, from this sample's point of view).
      let plays = [{ who: 0, card: first }];
      for (;;) {
        for (let o = 1; o < hands.length; o++) {
          const oh = hands[o];
          if (!oh.length) continue;
          let best = 0;
          let bestCost = Infinity;
          for (let i = 0; i < oh.length; i++) {
            const c = risk(rows, oh[i], n - 1, (lo, hi) => hi - lo - 1, SIX_CARDS) + rng() * 0.3;
            if (c < bestCost) [best, bestCost] = [i, c];
          }
          plays.push({ who: o, card: oh.splice(best, 1)[0] });
        }
        resolveTurn(rows, plays, gained);
        const mine = hands[0];
        if (!mine.length) break;
        let best = 0;
        let bestCost = Infinity;
        for (let i = 0; i < mine.length; i++) {
          const c = risk(rows, mine[i], n - 1, (lo, hi) => hi - lo - 1, SIX_CARDS) + rng() * 0.3;
          if (c < bestCost) [best, bestCost] = [i, c];
        }
        plays = [{ who: 0, card: mine.splice(best, 1)[0] }];
      }
      totals[h] += gained[0];
    });
  }
  return totals.map((t) => t / samples);
}

export function sixBot(view: SixView, level: BotLevel, rng: () => number = Math.random): SixAction | null {
  if (view.phase === 'pick') {
    if (view.pickSeat !== view.viewer) return null;
    if (level === 'easy' && rng() < 0.3) return { type: 'row', row: Math.floor(rng() * view.rows.length) };
    return { type: 'row', row: cheapestRow(view.rows) };
  }
  const hand = view.hand;
  if (view.phase !== 'select' || !hand?.length) return null;
  if (level === 'easy') {
    const safe = hand.filter((c) => {
      const r = target(view.rows, c);
      return r < 0 || view.rows[r].length < SIX_ROW_MAX;
    });
    const options = safe.length ? safe : hand;
    return { type: 'play', card: options[Math.floor(rng() * options.length)] };
  }
  const costs = level === 'hard' && hand.length > 1 ? rolloutCosts(view, hand, rng) : normalCosts(view, hand);
  let best = 0;
  let bestCost = Infinity;
  for (let i = 0; i < hand.length; i++) {
    const c = costs[i] + rng() * 0.3;
    if (c < bestCost) [best, bestCost] = [i, c];
  }
  return { type: 'play', card: hand[best] };
}
