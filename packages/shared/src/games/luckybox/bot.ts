import type { BotLevel } from '../../types/common.js';
import { LB_BOX_POINTS, LB_LINES, LB_MOON_POINTS, LB_ROUNDS, LB_SOLO_MOONS, LB_STAR_POINTS, LB_TURNS, lbCard, lbDistance } from './data.js';
import { lbBonusTargets, lbCross, lbCurrent, lbLegalActions, lbScore, lbSettle } from './engine.js';
import type { LbAction, LbBonus, LbPlayer, LbState } from './types.js';

/**
 * All levels receive the acting seat’s projection. Candidate moves use the engine’s cross
 * and settle rules, including forced bonus marks.
 */

// Copy the fields cross/settle mutate. Other sheet data is read-only during look-ahead.
function copySheet(p: LbPlayer): LbPlayer {
  return {
    ...p,
    boxes: p.boxes.map(b => ({ ...b, marks: [...b.marks], claimed: [...b.claimed] })),
    stars: [...p.stars],
    stats: { ...p.stats },
    pending: [...p.pending],
    lastMarks: [...p.lastMarks],
  };
}

/** How many of each number may still come up this round. */
function remainingCounts(s: LbState): number[] {
  const left = Array(10).fill(2);
  left[0] = 0;
  for (const n of s.revealed) left[n] -= 1;
  return left;
}

/** Chance that number `n` shows up at least once in the remaining draws of this round. */
function hitChance(s: LbState, left: number[], n: number): number {
  const pool = 18 - s.revealed.length;
  const draws = LB_TURNS - s.revealed.length;
  if (draws <= 0 || left[n] <= 0) return 0;
  // 1 - C(pool - k, draws) / C(pool, draws)
  let miss = 1;
  for (let i = 0; i < draws; i += 1) miss *= (pool - left[n] - i) / (pool - i);
  return 1 - Math.max(0, miss);
}

function bonusValue(b: LbBonus, p: LbPlayer, round: number): number {
  switch (b.kind) {
    case 'star': {
      const k = p.stars[round - 1];
      return k >= 3 ? 0 : LB_STAR_POINTS[k + 1] - LB_STAR_POINTS[k];
    }
    case 'moon':
      return 2.4;
    case 'bolt':
      return 1.1 * b.n;
    case 'num':
      return 1.6;
    case 'wild':
      return 2.3;
  }
}

/** Score candidates against the same public draw history and opponents' moon counts. */
function sheetEvaluator(s: LbState, self: LbPlayer, hard: boolean) {
  const round = s.round;
  const drawsLeft = LB_TURNS - s.revealed.length;
  const future = drawsLeft + (LB_ROUNDS - round) * LB_TURNS;
  const left = remainingCounts(s);
  const chances = hard ? left.map((_, n) => hitChance(s, left, n)) : [];
  const opponents = s.players.filter(p => p.seatIndex !== self.seatIndex).map(p => p.moons);
  const high = Math.max(...opponents);
  const low = Math.min(...opponents);
  // Smooth the majority threshold while opponents still have several turns to gain moons.
  const width = Math.min(3, future / 6);
  const majority = (lead: number) => Math.max(0, Math.min(1, (lead + 1 + width) / (1 + 2 * width)));

  return (p: LbPlayer) => {
    const pending = p.pending.reduce((sum, pd) => sum + (pd.kind === 'wild' ? 2.3 : 1.6), 0);
    if (hard && !future) {
      // Replace our entry so the candidate's own moons participate in the final ranking.
      const players = s.players.map(other => other.seatIndex === p.seatIndex ? p : other);
      return lbScore({ players }, p).total + pending;
    }
    const stars = Math.min(3, p.stars[round - 1]);
    let value = LB_STAR_POINTS[stars] + pending + p.bolts * 1.1 * Math.min(1, future / 8);
    if (hard) {
      // Early stars are also progress toward the 9-point triple. Keep a short bolt reserve.
      value += (3 * stars - LB_STAR_POINTS[stars]) * Math.min(1, drawsLeft / 3);
      value += 2 * Math.min(4, p.bolts) * Math.min(1, future / 3);
      if (!opponents.length) value += LB_SOLO_MOONS[Math.min(6, p.moons)];
      else {
        value += LB_MOON_POINTS * majority(p.moons - high);
        if (opponents.length > 1) value -= LB_MOON_POINTS * majority(low - p.moons);
      }
    } else {
      value += p.moons * 2.4;
    }
    for (const box of p.boxes) {
      const card = lbCard(box.cardId);
      const marked = box.marks.filter(Boolean).length;
      if (hard) {
        // Concentrating marks unlocks multiple line rewards and earlier full-box payouts.
        value += 12 * (marked / 9) ** 2;
        for (let c = 0; c < 9; c++) {
          if (!box.marks[c]) value -= 0.4 * (1 - chances[card.grid[c]]);
        }
      }
      if (box.doneRound !== null || marked === 9) {
        value += LB_BOX_POINTS[round - 1];
        continue;
      }
      const reach = 9 - marked <= drawsLeft ? 0.5 : 0;
      const later = round < LB_ROUNDS ? LB_BOX_POINTS[round] * 0.8 : 0;
      const prize = LB_BOX_POINTS[round - 1] * reach + later * (1 - reach);
      value += prize * (marked / 9) ** 2.2 + marked * 0.5 * (round === LB_ROUNDS ? 1 : 0.3);
      LB_LINES.forEach((line, li) => {
        if (box.claimed[li]) return;
        const k = line.filter((c) => box.marks[c]).length;
        value += bonusValue(card.lines[li], p, round) * [0, 0.12, 0.4][k];
      });
    }
    return value;
  };
}

/** The sheet after an action, with chained bonuses left as pending value. */
function after(s: LbState, p: LbPlayer, a: LbAction): LbPlayer {
  const q = copySheet(p);
  const n = lbCurrent(s);
  if (a.type === 'mark' && n !== null) {
    q.bolts -= lbDistance(lbCard(q.boxes[a.box].cardId).grid[a.cell], n);
    lbCross(q, a.box, a.cell, s.round);
  } else if (a.type === 'bonus') {
    q.pending.splice(a.pending, 1);
    lbCross(q, a.box, a.cell, s.round);
  }
  q.status = 'bonus';
  lbSettle(q, s.round);
  return q;
}

/** A fresh box card's worth when drafting. */
function cardValue(id: number, p: LbPlayer, round: number): number {
  const c = lbCard(id);
  const distinct = new Set(c.grid).size;
  return c.lines.reduce((t, b) => t + bonusValue(b, p, round), 0) + (distinct === 9 ? 2 : 0);
}

/** A star helps build a three-star round. A wild or a number printed on the
 * same box can also finish it without spending another main mark. */
function hardDraftValue(id: number): number {
  const card = lbCard(id);
  let value = new Set(card.grid).size * 0.5;
  for (const b of card.lines) {
    if (b.kind === 'star') value += 4.5;
    if (b.kind === 'wild') value += 4;
    if (b.kind === 'num') value += card.grid.includes(b.n) ? 3 : 2;
    if (b.kind === 'moon') value += 2;
    if (b.kind === 'bolt') value += 1.5 * b.n;
  }
  return value;
}

export function chooseLbBotAction(s: LbState, idx: number, rng: () => number, level: BotLevel): LbAction | null {
  const p = s.players[idx];
  const legal = lbLegalActions(s, idx);
  if (!legal.length) return null;
  if (p.status === 'draft') {
    if (level === 'easy') return legal[Math.floor(rng() * legal.length)];
    const value = level === 'hard' ? hardDraftValue : (id: number) => cardValue(id, p, s.round);
    const ranked = [...p.offer].sort((a, b) => value(b) - value(a));
    return { type: 'draft', keep: ranked.slice(0, p.keep) };
  }
  const n = lbCurrent(s);
  if (level === 'easy') {
    const free = legal.filter((a) => a.type !== 'mark' || lbCard(p.boxes[a.box].cardId).grid[a.cell] === n);
    const pool = free.length ? free : legal;
    return pool[Math.floor(rng() * pool.length)];
  }
  const hard = level === 'hard';
  const evaluate = sheetEvaluator(s, p, hard);
  let best: LbAction = legal[0];
  let bestV = -Infinity;
  for (const a of legal) {
    if (!hard && a.type === 'mark' && n !== null) {
      const cost = lbDistance(lbCard(p.boxes[a.box].cardId).grid[a.cell], n);
      if (cost > 1) continue;
    }
    const v = evaluate(a.type === 'skip' ? p : after(s, p, a));
    const jitter = rng() * 0.05;
    if (v + jitter > bestV) {
      bestV = v + jitter;
      best = a;
    }
  }
  return best;
}

/** Exposed for tests. */
export const lbBotInternals = {
  sheetValue: (s: LbState, p: LbPlayer, hard: boolean) => sheetEvaluator(s, p, hard)(p),
  hitChance,
  remainingCounts,
  lbBonusTargets,
};
