import type { BotLevel } from '../../types/common.js';
import { dyCardOrder as orderOf } from '../dengyan/types.js';
import { ddzFindPlays, ddzIsBomb, type DdzPlay } from './combos.js';
import { ddzNextSeat, ddzPlayer } from './rules.js';
import type { DdzAction, DdzCard, DdzState } from './types.js';

/** How strong a hand is for calling the landlord. */
export function ddzHandPower(hand: readonly DdzCard[]): number {
  const counts = new Map<number, number>();
  for (const c of hand) counts.set(orderOf(c), (counts.get(orderOf(c)) ?? 0) + 1);
  let p = 0;
  if (counts.get(14)) p += 4;
  if (counts.get(13)) p += 3;
  if (counts.get(13) && counts.get(14)) p += 2;
  p += (counts.get(12) ?? 0) * 2;
  p += (counts.get(11) ?? 0) * 0.6;
  for (const [r, n] of counts) if (n === 4 && r < 13) p += 5;
  return p;
}

/**
 * Rough number of plays needed to empty a hand: bombs, then long sequences, then triples taking a
 * single or pair along, then what is left. Fewer is better.
 */
export function ddzHandTurns(hand: readonly DdzCard[]): number {
  const counts = new Map<number, number>();
  for (const c of hand) counts.set(orderOf(c), (counts.get(orderOf(c)) ?? 0) + 1);
  let turns = 0;
  if (counts.get(13) && counts.get(14)) {
    turns += 1;
    counts.delete(13);
    counts.delete(14);
  }
  for (const [r, n] of [...counts]) if (n === 4) {
    turns += 1;
    counts.delete(r);
  }
  // Straights of 5+, greedily from the low end.
  for (let start = 0; start <= 7; start++) {
    let len = 0;
    while (start + len <= 11 && (counts.get(start + len) ?? 0) >= 1) len++;
    if (len >= 5) {
      for (let r = start; r < start + len; r++) {
        const n = counts.get(r)! - 1;
        if (n === 0) counts.delete(r);
        else counts.set(r, n);
      }
      turns += 1;
    }
  }
  const triples = [...counts.values()].filter((n) => n === 3).length;
  const pairs = [...counts.values()].filter((n) => n === 2).length;
  const singles = [...counts.values()].filter((n) => n === 1).length;
  // Each triple carries one single or pair.
  let carry = triples;
  const s = Math.max(0, singles - carry);
  carry = Math.max(0, carry - singles);
  const pr = Math.max(0, pairs - carry);
  return turns + triples + s + pr;
}

function remaining(hand: readonly DdzCard[], play: DdzPlay): DdzCard[] {
  const out = new Set(play.cards);
  return hand.filter((c) => !out.has(c));
}

/** Lower is better: plays left afterwards, how high the cards spent are, and wasted bombs. */
function cost(hand: readonly DdzCard[], play: DdzPlay): number {
  const rest = remaining(hand, play);
  if (rest.length === 0) return -1000;
  let c = ddzHandTurns(rest) * 10 + play.combo.rank;
  if (ddzIsBomb(play.combo.kind)) c += 40;
  return c;
}

export function chooseDdzBotAction(s: DdzState, seat: number, level: BotLevel, rng: () => number): DdzAction | null {
  if (s.phase === 'round_over') return s.readyNext.includes(seat) ? null : { type: 'next_round' };
  if (s.currentSeat !== seat) return null;
  const me = ddzPlayer(s, seat);
  if (!me) return null;

  if (s.phase === 'bidding') {
    const power = ddzHandPower(me.hand) + (level === 'easy' ? rng() * 3 - 1 : 0);
    const grabbing = s.bidding?.stage === 'grab';
    return { type: 'bid', take: power >= (grabbing ? 9 : 7) };
  }
  if (s.phase !== 'playing') return null;

  const lord = s.landlord!;
  const iAmLord = seat === lord;
  const opponents = s.players.filter((p) => (iAmLord ? p.seatIndex !== seat : p.seatIndex === lord));
  const minOpp = Math.min(...opponents.map((p) => p.hand.length));
  const nextSeat = ddzNextSeat(s, seat);
  const nextIsOpp = iAmLord || nextSeat === lord;
  const nextCards = ddzPlayer(s, nextSeat)!.hand.length;

  const leading = !s.trick || s.trick.seatIndex === seat;
  const plays = ddzFindPlays(me.hand, leading ? null : s.trick!.combo);
  const finisher = plays.find((p) => p.cards.length === me.hand.length);
  if (finisher) return { type: 'play', cards: finisher.cards };

  if (leading) {
    let best = plays.filter((p) => !ddzIsBomb(p.combo.kind));
    if (best.length === 0) best = plays;
    // The next opponent is down to one card: don't hand them a single to finish on.
    if (nextIsOpp && nextCards === 1 && level !== 'easy') {
      const nonSingle = best.filter((p) => p.combo.kind !== 'single');
      if (nonSingle.length) best = nonSingle;
      else best = [best.sort((a, b) => b.combo.rank - a.combo.rank)[0]];
    }
    if (level === 'easy' && rng() < 0.35) return { type: 'play', cards: best[Math.floor(rng() * best.length)].cards };
    best.sort((a, b) => cost(me.hand, a) - cost(me.hand, b));
    return { type: 'play', cards: best[0].cards };
  }

  // Following.
  const owner = s.trick!.seatIndex;
  const teammate = !iAmLord && owner !== lord;
  if (plays.length === 0) return { type: 'pass' };
  if (teammate) {
    // Let the partner run, unless they are big and we can't help anyway.
    return { type: 'pass' };
  }
  const normal = plays.filter((p) => !ddzIsBomb(p.combo.kind));
  const bombs = plays.filter((p) => ddzIsBomb(p.combo.kind));
  if (level === 'easy') {
    if (normal.length && rng() < 0.8) return { type: 'play', cards: normal.sort((a, b) => a.combo.rank - b.combo.rank)[0].cards };
    return rng() < 0.3 && bombs.length ? { type: 'play', cards: bombs[0].cards } : { type: 'pass' };
  }
  if (normal.length) {
    // An opponent close to going out: beat with the biggest we have so they can't come back over it.
    if (minOpp <= 2 && level === 'hard') return { type: 'play', cards: normal.sort((a, b) => b.combo.rank - a.combo.rank)[0].cards };
    const sorted = normal.sort((a, b) => cost(me.hand, a) - cost(me.hand, b));
    const pick = sorted[0];
    // Farmers don't waste a 2 or a joker on a small card from the landlord early on.
    if (!iAmLord && pick.combo.rank >= 12 && me.hand.length > 8 && s.trick!.combo.rank < 8 && minOpp > 6) return { type: 'pass' };
    return { type: 'play', cards: pick.cards };
  }
  if (bombs.length) {
    const after = ddzHandTurns(remaining(me.hand, bombs[0]));
    if (minOpp <= 4 || after <= 2) return { type: 'play', cards: bombs.sort((a, b) => a.combo.rank - b.combo.rank)[0].cards };
  }
  return { type: 'pass' };
}
