import type { BotLevel } from '../../types/common.js';
import { LC_COLORS, LC_DECK, LC_DECK_SIZE, lcMatches, lcPlayable, lcPoints } from './data.js';
import type { LcAction, LcColor, LcView } from './types.js';

function nextOf(v: LcView, from: number, steps = 1) {
  const n = v.players.length;
  const i = v.players.findIndex((p) => p.seatIndex === from);
  return v.players[(((i + v.dir * steps) % n) + n) % n];
}

/** Colour held most often (ties broken by points, so heavy cards get a colour to go on). */
function bestColor(hand: number[], avoid = -1): LcColor {
  let best: LcColor = LC_COLORS[0];
  let bestScore = -Infinity;
  for (const c of LC_COLORS) {
    let score = 0;
    for (const id of hand) {
      if (id === avoid) continue;
      if (LC_DECK[id].color === c) score += 1 + lcPoints(id) / 100;
    }
    if (score > bestScore) {
      best = c;
      bestScore = score;
    }
  }
  return best;
}

/** 普通: keep the hand followable, hold wilds back, hit the next player when they are about to go out. */
function heuristic(v: LcView, hand: number[], options: number[], call: boolean): LcAction {
  const next = nextOf(v, v.viewer!);
  const danger = next.handCount <= 2;
  let best: { id: number; color: LcColor; score: number } | null = null;
  for (const id of options) {
    const card = LC_DECK[id];
    const color = card.color ?? bestColor(hand, id);
    const rest = hand.filter((x) => x !== id);
    let score = lcPoints(id) * 0.04;
    score += rest.filter((x) => LC_DECK[x].color === color || !LC_DECK[x].color).length * 0.7;
    if (card.kind === 'num') score += rest.filter((x) => LC_DECK[x].kind === 'num' && LC_DECK[x].value === card.value).length * 0.3;
    if (danger && (card.kind === 'skip' || card.kind === 'draw2' || card.kind === 'wild4')) score += 6;
    if (!card.color) score -= card.kind === 'wild4' ? (danger ? 0 : 6) : 4;
    if (v.pending > 0 && card.kind === 'draw2') score += 1;
    if (!best || score > best.score) best = { id, color, score };
  }
  return { type: 'play', card: best!.id, color: LC_DECK[best!.id].color ? undefined : best!.color, call };
}

/* ---------- 高手: guess the hidden cards, play quick games out, keep the move that wins most ---------- */

interface Sim {
  hands: number[][];
  deck: number[];
  /** Cards out of play that come back when the deck runs dry. */
  used: number[];
  top: number;
  color: LcColor;
  pending: number;
  dir: 1 | -1;
  turn: number;
  stack: boolean;
  winner: number;
}

function shuffleIn(a: number[], rng: () => number) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
}

const step = (s: Sim, k = 1) => {
  const n = s.hands.length;
  s.turn = (((s.turn + s.dir * k) % n) + n) % n;
};

function simDraw(s: Sim, i: number, count: number, rng: () => number) {
  const got: number[] = [];
  for (let k = 0; k < count; k++) {
    if (!s.deck.length) {
      if (!s.used.length) break;
      s.deck = s.used;
      s.used = [];
      shuffleIn(s.deck, rng);
    }
    got.push(s.deck.pop()!);
  }
  s.hands[i].push(...got);
  return got;
}

function simPlay(s: Sim, i: number, id: number, color: LcColor, rng: () => number) {
  const h = s.hands[i];
  h.splice(h.indexOf(id), 1);
  s.used.push(s.top);
  s.top = id;
  s.color = color;
  if (!h.length) {
    s.winner = i;
    return;
  }
  const kind = LC_DECK[id].kind;
  if (kind === 'skip') step(s, 2);
  else if (kind === 'reverse') {
    s.dir = s.dir === 1 ? -1 : 1;
    step(s, s.hands.length === 2 ? 2 : 1);
  } else if (kind === 'draw2' || kind === 'wild4') {
    s.pending += kind === 'draw2' ? 2 : 4;
    step(s);
    if (!s.stack) {
      simDraw(s, s.turn, s.pending, rng);
      s.pending = 0;
      step(s);
    }
  } else step(s);
}

/** Fast greedy policy used inside playouts. */
function simChoose(s: Sim, i: number): { id: number; color: LcColor } | null {
  const h = s.hands[i];
  const n = s.hands.length;
  const danger = s.hands[(((i + s.dir) % n) + n) % n].length <= 2;
  let best = -1;
  let pickColor: LcColor = s.color;
  let bestScore = -Infinity;
  // Playouts follow the honest +4 rule, like the real bots do.
  const holdsColor = !s.pending && h.some((x) => LC_DECK[x].color === s.color);
  for (const id of h) {
    if (!lcPlayable(id, s.top, s.color, s.pending)) continue;
    const c = LC_DECK[id];
    if (c.kind === 'wild4' && holdsColor) continue;
    const color = c.color ?? bestColor(h, id);
    let score = 0;
    for (const x of h) if (x !== id && (LC_DECK[x].color === color || !LC_DECK[x].color)) score += 1;
    if (!c.color) score -= c.kind === 'wild4' && !danger ? 5 : 3;
    if (danger && (c.kind === 'skip' || c.kind === 'draw2' || c.kind === 'wild4')) score += 5;
    if (score > bestScore) {
      best = id;
      bestScore = score;
      pickColor = color;
    }
  }
  return best < 0 ? null : { id: best, color: pickColor };
}

/** Draw (or take the penalty); a playable card drawn is played at once. */
function simDrawTurn(s: Sim, i: number, rng: () => number) {
  if (s.pending) {
    simDraw(s, i, s.pending, rng);
    s.pending = 0;
    return step(s);
  }
  const [got] = simDraw(s, i, 1, rng);
  if (got !== undefined && lcMatches(got, s.top, s.color)) return simPlay(s, i, got, LC_DECK[got].color ?? bestColor(s.hands[i], got), rng);
  step(s);
}

/** One guess at the hidden cards that fits what is public. */
function sample(v: LcView, me: number, rng: () => number): Sim {
  const known = new Set([...v.hand!, ...v.discard]);
  const unknown: number[] = [];
  for (let id = 0; id < LC_DECK_SIZE; id++) if (!known.has(id)) unknown.push(id);
  shuffleIn(unknown, rng);
  const hands = v.players.map((p, i) => {
    if (i === me) return [...v.hand!];
    const out: number[] = [];
    // Someone who drew on a colour probably holds little of it.
    for (let k = unknown.length - 1; k >= 0 && out.length < p.handCount; k--) {
      const c = LC_DECK[unknown[k]].color;
      if (c && p.missed.includes(c) && rng() < 0.75) continue;
      out.push(unknown.splice(k, 1)[0]);
    }
    while (out.length < p.handCount && unknown.length) out.push(unknown.pop()!);
    return out;
  });
  return {
    hands,
    deck: unknown.slice(0, v.deckCount),
    used: unknown.slice(v.deckCount),
    top: v.discard[v.discard.length - 1],
    color: v.color,
    pending: v.pending,
    dir: v.dir,
    turn: me,
    stack: v.config.stack,
    winner: -1,
  };
}

function playout(s: Sim, me: number, rng: () => number) {
  for (let ply = 0; ply < 150 && s.winner < 0; ply++) {
    const pick = simChoose(s, s.turn);
    if (pick) simPlay(s, s.turn, pick.id, pick.color, rng);
    else simDrawTurn(s, s.turn, rng);
  }
  if (s.winner >= 0) return s.winner === me ? 1 : 0;
  const mine = s.hands[me].length;
  const rival = Math.min(...s.hands.filter((_, i) => i !== me).map((h) => h.length));
  return (0.8 * rival) / (mine + rival);
}

/** Small seeded generator: every candidate move is tried against the same guesses and the same luck. */
function seeded(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function search(v: LcView, options: number[], call: boolean, rng: () => number): LcAction {
  const me = v.players.findIndex((p) => p.seatIndex === v.viewer);
  const hand = v.hand!;
  const moves: LcAction[] = [];
  const seen = new Set<string>();
  for (const id of options) {
    const c = LC_DECK[id];
    const held = LC_COLORS.filter((col) => hand.some((x) => x !== id && LC_DECK[x].color === col));
    for (const color of c.color ? [c.color] : held.length ? held : [bestColor(hand, id)]) {
      // Identical cards lead to identical games.
      const key = c.kind + c.value + (c.color ?? '') + color;
      if (seen.has(key)) continue;
      seen.add(key);
      moves.push({ type: 'play', card: id, color: c.color ? undefined : color, call });
    }
  }
  // Drawing with a playable colour card in hand is only worth weighing when the alternatives are wilds or a pass.
  if (v.phase === 'drawn' || v.pending > 0 || !options.some((id) => LC_DECK[id].color)) {
    moves.push(v.phase === 'drawn' ? { type: 'pass' } : { type: 'draw' });
  }
  if (moves.length === 1) return moves[0];
  const rounds = Math.max(40, Math.min(240, Math.floor(1200 / moves.length)));
  const seeds = Array.from({ length: rounds }, () => Math.floor(rng() * 2 ** 32));
  let best = moves[0];
  let bestValue = -Infinity;
  for (const move of moves) {
    let total = 0;
    for (const seed of seeds) {
      const r = seeded(seed);
      const s = sample(v, me, r);
      if (move.type === 'play') simPlay(s, me, move.card, move.color ?? LC_DECK[move.card].color!, r);
      else if (move.type === 'pass') step(s);
      else simDrawTurn(s, me, r);
      total += playout(s, me, r);
    }
    if (total > bestValue) {
      bestValue = total;
      best = move;
    }
  }
  return best;
}

/**
 * Was the +4 a bluff? With n cards the chance of holding none of a colour is roughly 0.77^n,
 * less if they were seen drawing on it. A failed challenge costs 2 extra cards, a good one saves 4 and costs them 4.
 */
function shouldChallenge(v: LcView, level: BotLevel, rng: () => number) {
  const c = v.challenge!;
  const target = v.players.find((p) => p.seatIndex === c.offender);
  if (!target) return false;
  if (level === 'easy') return rng() < 0.2;
  // handCount is after playing the +4; they held one more when they chose it.
  let clean = 0.77 ** target.handCount;
  if (target.missed.includes(c.color)) clean = Math.min(1, clean * 3);
  // Other bots don't bluff (beginners aside), so only people are worth suspecting much.
  const bluffy = target.isBot ? 0.25 : 0.6;
  const guilty = (1 - clean) * bluffy;
  const need = level === 'hard' ? 0.34 : 0.45;
  return guilty > need;
}

export function lcBot(v: LcView, level: BotLevel, rng: () => number): LcAction | null {
  const seat = v.viewer;
  const hand = v.hand;
  if (seat === null || !hand || v.phase === 'finished' || v.turn !== seat) return null;
  const top = v.discard[v.discard.length - 1];
  const pool = v.phase === 'drawn' && v.drawn !== null ? [v.drawn] : v.pending > 0 && !v.config.stack ? [] : hand;
  // Only the beginner bluffs a wild +4 while holding the colour in play.
  const honest = (id: number) =>
    level === 'easy' || LC_DECK[id].kind !== 'wild4' || v.pending > 0 || !hand.some((x) => x !== id && LC_DECK[x].color === v.color);
  const options = pool.filter((id) => lcPlayable(id, top, v.color, v.pending) && honest(id));
  const fallback: LcAction = v.phase === 'drawn' ? { type: 'pass' } : { type: 'draw' };
  // Forgetting to call is part of the beginner's charm.
  const call = hand.length === 2 && (level === 'easy' ? rng() < 0.75 : true);
  if (v.challenge && v.pending > 0 && shouldChallenge(v, level, rng)) return { type: 'challenge' };
  if (!options.length) return fallback;

  if (level === 'easy') {
    if (v.phase === 'drawn' && rng() < 0.3) return fallback;
    if (v.pending > 0 && rng() < 0.4) return fallback;
    const id = options[Math.floor(rng() * options.length)];
    const color = LC_DECK[id].color ? undefined : rng() < 0.5 ? bestColor(hand, id) : LC_COLORS[Math.floor(rng() * 4)];
    return { type: 'play', card: id, color, call };
  }
  if (level === 'hard') return search(v, options, call, rng);
  return heuristic(v, hand, options, call);
}
