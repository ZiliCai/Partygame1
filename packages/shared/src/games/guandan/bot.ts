import type { BotLevel } from '../../types/common.js';
import { gdFindPlays, gdIsBomb, gdIsWild, gdTier, gdValue, type GdPlay } from './combos.js';
import { gdCanGiveBack, gdNextActive, gdPartner, gdPlayer } from './rules.js';
import type { GdAction, GdCard, GdState } from './types.js';

/** Rough number of plays to empty a hand: bombs and big groups count once, leftovers one each. */
export function gdHandTurns(hand: readonly GdCard[], level: number): number {
  const counts = new Map<number, number>();
  let wild = 0;
  for (const c of hand) {
    if (gdIsWild(c, level)) wild++;
    else counts.set(gdValue(c, level), (counts.get(gdValue(c, level)) ?? 0) + 1);
  }
  let turns = 0;
  let triples = 0;
  let pairs = 0;
  let singles = 0;
  for (const [, n] of counts) {
    if (n >= 4) turns += 1;
    else if (n === 3) triples++;
    else if (n === 2) pairs++;
    else singles++;
  }
  // Triples carry a pair (三带二); wilds patch a single into a pair.
  const carried = Math.min(triples, pairs);
  pairs -= carried;
  const patched = Math.min(wild, singles);
  singles -= patched;
  pairs += patched;
  return turns + triples + pairs + singles;
}

function rest(hand: readonly GdCard[], play: GdPlay): GdCard[] {
  const out = new Set(play.cards);
  return hand.filter((c) => !out.has(c));
}

function cost(hand: readonly GdCard[], play: GdPlay, level: number): number {
  const left = rest(hand, play);
  if (left.length === 0) return -1000;
  let c = gdHandTurns(left, level) * 10 + play.combo.rank;
  if (gdIsBomb(play.combo.kind)) c += 30 + gdTier(play.combo) * 4;
  // Spending a wild is a real loss.
  c += play.cards.filter((x) => gdIsWild(x, level)).length * 12;
  return c;
}

export function chooseGdBotAction(s: GdState, seat: number, level: BotLevel, rng: () => number): GdAction | null {
  if (s.phase === 'hand_over') return s.readyNext.includes(seat) ? null : { type: 'next_hand' };
  if (s.currentSeat !== seat) return null;
  const me = gdPlayer(s, seat);
  if (!me) return null;

  if (s.phase === 'tribute') {
    // Give back the smallest card allowed.
    const ok = [...me.hand].filter((c) => gdCanGiveBack(me.hand, c, s.level)).sort((a, b) => gdValue(a, s.level) - gdValue(b, s.level));
    return { type: 'give_back', card: ok[0] };
  }
  if (s.phase !== 'playing') return null;

  const lv = s.level;
  const leading = !s.trick || s.trick.seatIndex === seat;
  const plays = gdFindPlays(me.hand, leading ? null : s.trick!.combo, lv);
  const finisher = plays.find((p) => p.cards.length === me.hand.length);
  if (finisher) return { type: 'play', cards: finisher.cards };

  const opponents = s.players.filter((p) => p.team !== me.team && p.place === null);
  const minOpp = opponents.length ? Math.min(...opponents.map((p) => p.hand.length)) : 99;
  const partner = gdPartner(s, seat);

  if (leading) {
    let pool = plays.filter((p) => !gdIsBomb(p.combo.kind));
    if (pool.length === 0) pool = plays;
    const next = gdPlayer(s, gdNextActive(s, seat))!;
    if (level !== 'easy' && next.team !== me.team && next.hand.length <= 2) {
      // Don't feed a short-handed opponent the shape they can finish on.
      const wide = pool.filter((p) => p.cards.length > next.hand.length);
      if (wide.length) pool = wide;
    }
    if (level === 'easy' && rng() < 0.35) return { type: 'play', cards: pool[Math.floor(rng() * pool.length)].cards };
    pool.sort((a, b) => cost(me.hand, a, lv) - cost(me.hand, b, lv));
    return { type: 'play', cards: pool[0].cards };
  }

  if (plays.length === 0) return { type: 'pass' };
  const owner = gdPlayer(s, s.trick!.seatIndex)!;
  // The partner's play stands, unless an opponent is about to go out and the partner is weak.
  if (owner.team === me.team) return { type: 'pass' };

  const normal = plays.filter((p) => !gdIsBomb(p.combo.kind));
  const bombs = plays.filter((p) => gdIsBomb(p.combo.kind)).sort((a, b) => gdTier(a.combo) - gdTier(b.combo) || a.combo.rank - b.combo.rank);
  if (level === 'easy') {
    if (normal.length && rng() < 0.85) return { type: 'play', cards: normal.sort((a, b) => a.combo.rank - b.combo.rank)[0].cards };
    return bombs.length && rng() < 0.25 ? { type: 'play', cards: bombs[0].cards } : { type: 'pass' };
  }
  if (normal.length) {
    if (level === 'hard' && minOpp <= 3) return { type: 'play', cards: normal.sort((a, b) => b.combo.rank - a.combo.rank)[0].cards };
    const pick = normal.sort((a, b) => cost(me.hand, a, lv) - cost(me.hand, b, lv))[0];
    // Early on, don't throw a level card or a joker at a small card when the partner can still answer.
    if (pick.combo.rank >= 13 && s.trick!.combo.rank < 8 && me.hand.length > 12 && partner.place === null && minOpp > 8) {
      return { type: 'pass' };
    }
    return { type: 'play', cards: pick.cards };
  }
  if (bombs.length) {
    const after = gdHandTurns(rest(me.hand, bombs[0]), lv);
    if (minOpp <= 6 || after <= 2 || (level === 'hard' && owner.hand.length <= 8)) return { type: 'play', cards: bombs[0].cards };
  }
  return { type: 'pass' };
}
