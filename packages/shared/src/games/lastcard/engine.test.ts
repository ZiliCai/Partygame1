import { describe, it, expect } from 'vitest';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import { LC_DECK, LC_DECK_SIZE, lcHandPoints, lcMatches } from './data.js';
import { applyLastcard, createLastcard, lastcardEngine, lcActiveSeats, projectLastcard } from './engine.js';
import type { LcConfig, LcState } from './types.js';

function seats(n: number): RoomSeat[] {
  return Array.from({ length: n }, (_, seatIndex) => ({
    seatIndex,
    userId: String(seatIndex),
    nickname: '测试' + seatIndex,
    avatarId: 'a01',
    isBot: true,
    isHost: seatIndex === 0,
    ready: true,
    connected: true,
  }));
}
function random(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const total = (s: LcState) => s.deck.length + s.discard.length + s.players.reduce((n, p) => n + p.hand.length, 0);
const find = (pred: (c: (typeof LC_DECK)[number]) => boolean, skip = 0) => LC_DECK.filter(pred)[skip].id;

function play(n: number, seed: number, levels: BotLevel[], config?: LcConfig) {
  const rng = random(seed);
  let s = createLastcard(seats(n), config, rng);
  let steps = 0;
  while (s.phase !== 'finished') {
    const seat = lcActiveSeats(s)[0];
    const action = lastcardEngine.chooseBotAction(s, seat, rng, levels[seat % levels.length]);
    expect(action).not.toBeNull();
    s = applyLastcard(s, seat, action!, rng);
    expect(total(s)).toBe(LC_DECK_SIZE);
    if (++steps > 5000) throw new Error('stuck');
  }
  return s;
}

/** A fixed table: seat i holds hands[i], the pile shows `top`. */
function fixed(hands: number[][], top: number, config?: Partial<LcConfig>): LcState {
  const s = createLastcard(seats(hands.length), { stack: true, callRule: true, ...config }, random(3));
  const used = new Set([...hands.flat(), top]);
  s.deck = Array.from({ length: LC_DECK_SIZE }, (_, i) => i).filter((i) => !used.has(i));
  s.players.forEach((p, i) => (p.hand = [...hands[i]]));
  s.discard = [top];
  s.color = LC_DECK[top].color!;
  s.turn = 0;
  s.dir = 1;
  return s;
}

const R = (v: number, k = 0) => find((c) => c.color === 'red' && c.kind === 'num' && c.value === v, k);
const B = (v: number, k = 0) => find((c) => c.color === 'blue' && c.kind === 'num' && c.value === v, k);
const G = (v: number, k = 0) => find((c) => c.color === 'green' && c.kind === 'num' && c.value === v, k);
const act = (color: string, kind: string, k = 0) => find((c) => c.color === color && c.kind === kind, k);
const wild = (k = 0) => find((c) => c.kind === 'wild', k);
const wild4 = (k = 0) => find((c) => c.kind === 'wild4', k);

describe('喊一张', () => {
  it('has the classic 108-card deck', () => {
    expect(LC_DECK.length).toBe(108);
    expect(LC_DECK.filter((c) => c.kind === 'num').length).toBe(76);
    expect(LC_DECK.filter((c) => c.kind === 'wild' || c.kind === 'wild4').length).toBe(8);
    expect(LC_DECK.filter((c) => c.color === 'red' && c.kind === 'num' && c.value === 0).length).toBe(1);
    expect(LC_DECK.filter((c) => c.color === 'red' && c.kind === 'skip').length).toBe(2);
  });

  it('deals 7 each, opens on a number card, keeps all 108 cards', () => {
    for (let seed = 1; seed < 30; seed++) {
      const s = createLastcard(seats(10), undefined, random(seed));
      expect(s.players.every((p) => p.hand.length === 7)).toBe(true);
      expect(LC_DECK[s.discard[0]].kind).toBe('num');
      expect(total(s)).toBe(108);
      expect(new Set([...s.deck, ...s.discard, ...s.players.flatMap((p) => p.hand)]).size).toBe(108);
    }
    expect(() => createLastcard(seats(11))).toThrow();
  });

  it('matches by colour, number or symbol', () => {
    expect(lcMatches(R(5), B(5), 'blue')).toBe(true);
    expect(lcMatches(R(5), B(6), 'blue')).toBe(false);
    expect(lcMatches(act('red', 'skip'), act('blue', 'skip'), 'blue')).toBe(true);
    expect(lcMatches(wild(), B(6), 'blue')).toBe(true);
    const s = fixed([[R(5), R(6)], [G(1), G(2)]], B(3));
    expect(() => applyLastcard(s, 0, { type: 'play', card: R(5) })).toThrow('同色');
    expect(() => applyLastcard(s, 1, { type: 'draw' })).toThrow('还没轮到你');
  });

  it('skip, reverse and wild colour', () => {
    let s = fixed([[R(5), R(6), act('red', 'skip')], [G(1), G(2)], [B(1), B(2)]], R(3));
    s = applyLastcard(s, 0, { type: 'play', card: act('red', 'skip') });
    expect(s.turn).toBe(2);
    s = fixed([[R(5), R(6), act('red', 'reverse')], [G(1), G(2)], [B(1), B(2)]], R(3));
    s = applyLastcard(s, 0, { type: 'play', card: act('red', 'reverse') });
    expect(s.dir).toBe(-1);
    expect(s.turn).toBe(2);
    // Two players: reverse hands the turn back.
    s = fixed([[R(5), R(6), act('red', 'reverse')], [G(1), G(2)]], R(3));
    s = applyLastcard(s, 0, { type: 'play', card: act('red', 'reverse') });
    expect(s.turn).toBe(0);
    s = fixed([[R(5), R(6), wild()], [G(1), G(2)]], B(3));
    expect(() => applyLastcard(s, 0, { type: 'play', card: wild() })).toThrow('颜色');
    s = applyLastcard(s, 0, { type: 'play', card: wild(), color: 'green' });
    expect(s.color).toBe('green');
  });

  it('stacks +2 and +4, then the last one takes everything', () => {
    let s = fixed([[R(5), R(6), act('red', 'draw2')], [G(1), G(2), act('blue', 'draw2')], [B(1), B(2), wild4()]], R(3));
    s = applyLastcard(s, 0, { type: 'play', card: act('red', 'draw2') });
    expect(s.pending).toBe(2);
    expect(() => applyLastcard(s, 1, { type: 'play', card: G(1) })).toThrow('叠');
    s = applyLastcard(s, 1, { type: 'play', card: act('blue', 'draw2') });
    s = applyLastcard(s, 2, { type: 'play', card: wild4(), color: 'red' });
    expect(s.pending).toBe(8);
    expect(s.turn).toBe(0);
    s = applyLastcard(s, 0, { type: 'draw' });
    expect(s.players[0].hand.length).toBe(10);
    expect(s.pending).toBe(0);
    expect(s.turn).toBe(1);
  });

  it('wild +4: an honest one survives a challenge, the challenger draws 6 and loses the turn', () => {
    let s = fixed([[G(5), G(6), wild4()], [R(1), R(2)], [B(1), B(2)]], R(3));
    s = applyLastcard(s, 0, { type: 'play', card: wild4(), color: 'green' });
    expect(s.challenge).toEqual({ offender: 0, color: 'red', guilty: false });
    const watch = projectLastcard(s, 2);
    expect(watch.challenge).toEqual({ offender: 0, color: 'red' });
    expect(JSON.stringify(watch)).not.toContain('guilty');
    expect(lastcardEngine.getLegalActions(s, 1)).toContainEqual({ type: 'challenge' });
    s = applyLastcard(s, 1, { type: 'challenge' });
    expect(s.players[1].hand.length).toBe(8);
    expect(s.players[0].hand.length).toBe(2);
    expect(s.turn).toBe(2);
    expect(s.pending).toBe(0);
    const e = s.events.at(-1)!;
    expect(e.kind === 'challenge' && e.guilty).toBe(false);
    // Only the two people involved see the accused's hand.
    const seen = (v: number | null) => projectLastcard(s, v).events.find((x) => x.kind === 'challenge');
    expect(seen(1)).toMatchObject({ hand: [G(5), G(6)] });
    expect(seen(0)).toMatchObject({ hand: [G(5), G(6)] });
    expect(seen(2) && 'hand' in seen(2)! ? (seen(2) as { hand?: number[] }).hand : undefined).toBeUndefined();
    expect(seen(null) && (seen(null) as { hand?: number[] }).hand).toBeUndefined();
  });

  it('wild +4: a bluff caught by a challenge sends the 4 cards back, and the challenger still plays', () => {
    let s = fixed([[R(5), G(6), wild4()], [R(1), R(2)], [B(1), B(2)]], R(3));
    s = applyLastcard(s, 0, { type: 'play', card: wild4(), color: 'blue' });
    expect(s.challenge?.guilty).toBe(true);
    s = applyLastcard(s, 1, { type: 'challenge' });
    expect(s.players[0].hand.length).toBe(6);
    expect(s.players[1].hand.length).toBe(2);
    expect(s.turn).toBe(1);
    expect(s.color).toBe('blue');
    expect(() => applyLastcard(s, 1, { type: 'challenge' })).toThrow('没有能质疑');
  });

  it('wild +4: no challenge once a penalty is already running, or after accepting', () => {
    let s = fixed([[R(5), act('red', 'draw2')], [R(1), wild4()], [B(1), B(2)]], R(3));
    s = applyLastcard(s, 0, { type: 'play', card: act('red', 'draw2') });
    s = applyLastcard(s, 1, { type: 'play', card: wild4(), color: 'blue' });
    expect(s.challenge).toBeNull();
    expect(() => applyLastcard(s, 2, { type: 'challenge' })).toThrow();
    s = fixed([[G(5), G(6), wild4()], [R(1), R(2)]], R(3));
    s = applyLastcard(s, 0, { type: 'play', card: wild4(), color: 'green' });
    s = applyLastcard(s, 1, { type: 'draw' });
    expect(s.challenge).toBeNull();
    expect(s.players[1].hand.length).toBe(6);
  });

  it('wild +4 without stacking waits for the answer instead of hitting at once', () => {
    let s = fixed([[G(5), G(6), wild4()], [R(1), wild4(1)]], R(3), { stack: false });
    s = applyLastcard(s, 0, { type: 'play', card: wild4(), color: 'green' });
    expect(s.turn).toBe(1);
    expect(s.pending).toBe(4);
    expect(() => applyLastcard(s, 1, { type: 'play', card: wild4(1), color: 'red' })).toThrow('没开叠加');
    expect(lastcardEngine.getLegalActions(s, 1)).toEqual([{ type: 'challenge' }, { type: 'draw' }]);
    s = applyLastcard(s, 1, { type: 'draw' });
    expect(s.players[1].hand.length).toBe(6);
    expect(s.turn).toBe(0);
  });

  it('without stacking the next player draws at once and is skipped', () => {
    let s = fixed([[R(5), R(6), act('red', 'draw2')], [G(1), G(2), act('blue', 'draw2')], [B(1), B(2)]], R(3), { stack: false });
    s = applyLastcard(s, 0, { type: 'play', card: act('red', 'draw2') });
    expect(s.players[1].hand.length).toBe(5);
    expect(s.turn).toBe(2);
  });

  it('drawing: a playable card may be played or kept; otherwise the turn ends', () => {
    let s = fixed([[G(5), G(6)], [G(1), G(2)]], R(3));
    s.deck.push(R(9));
    s = applyLastcard(s, 0, { type: 'draw' });
    expect(s.phase).toBe('drawn');
    expect(() => applyLastcard(s, 0, { type: 'play', card: G(5) })).toThrow('刚摸到');
    expect(s.players[0].missed).toEqual(['red']);
    const kept = applyLastcard(s, 0, { type: 'pass' });
    expect(kept.turn).toBe(1);
    s = applyLastcard(s, 0, { type: 'play', card: R(9) });
    expect(s.turn).toBe(1);
    s = fixed([[G(5), G(6)], [G(1), G(2)]], R(3));
    s.deck.push(B(9));
    s = applyLastcard(s, 0, { type: 'draw' });
    expect(s.turn).toBe(1);
  });

  it('forgetting to call costs two cards; calling is safe', () => {
    let s = fixed([[R(5), R(6)], [G(1), G(2)]], R(3));
    const forgot = applyLastcard(s, 0, { type: 'play', card: R(5) });
    expect(forgot.players[0].hand.length).toBe(3);
    s = applyLastcard(s, 0, { type: 'play', card: R(5), call: true });
    expect(s.players[0].hand.length).toBe(1);
    expect(s.players[0].called).toBe(true);
    const off = applyLastcard(fixed([[R(5), R(6)], [G(1), G(2)]], R(3), { callRule: false }), 0, { type: 'play', card: R(5) });
    expect(off.players[0].hand.length).toBe(1);
  });

  it('reshuffles the discard pile when the deck runs out', () => {
    let s = fixed([[G(5), G(6)], [G(1), G(2)]], R(3));
    s.discard = [B(4), B(5), R(3)];
    s.deck = [];
    s = applyLastcard(s, 0, { type: 'draw' });
    expect(s.discard).toEqual([R(3)]);
    expect(s.players[0].hand.length).toBe(3);
    expect(s.events.some((e) => e.kind === 'shuffle')).toBe(true);
  });

  it('hides other hands and drawn cards', () => {
    let s = fixed([[G(5), G(6)], [G(1), G(2)]], R(3));
    s = applyLastcard(s, 0, { type: 'draw' });
    const mine = projectLastcard(s, 0);
    const theirs = projectLastcard(s, 1);
    const watch = projectLastcard(s, null);
    expect(mine.hand?.length).toBe(3);
    expect(theirs.hand).toEqual([G(1), G(2)]);
    expect(watch.hand).toBeNull();
    for (const v of [theirs, watch]) {
      expect(v.players.every((p) => p.hand === null)).toBe(true);
      const d = v.events.find((e) => e.kind === 'draw');
      expect(d && 'cards' in d ? d.cards : undefined).toBeUndefined();
      expect(JSON.stringify(v)).not.toContain('"deck"');
    }
    const d = mine.events.find((e) => e.kind === 'draw');
    expect(d && d.kind === 'draw' ? d.cards?.length : 0).toBe(1);
  });

  it('winning: empty hand ends the game and scores leftovers', () => {
    let s = fixed([[R(5)], [G(1), wild()]], R(3));
    s.players[0].called = true;
    s = applyLastcard(s, 0, { type: 'play', card: R(5) });
    expect(s.phase).toBe('finished');
    expect(s.winner).toBe(0);
    const r = lastcardEngine.extractMatchResult(s);
    expect(r.winnerSeatIndex).toBe(0);
    expect(r.participants[0].score).toBe(51);
    expect(r.participants[1].stats.left).toBe(lcHandPoints([G(1), wild()]));
  });

  it('bots of every level finish games without illegal moves', () => {
    const levels: BotLevel[][] = [['easy'], ['normal'], ['hard'], ['easy', 'normal', 'hard']];
    for (let seed = 1; seed <= 60; seed++) {
      const n = 2 + (seed % 9);
      const s = play(n, seed, levels[seed % levels.length], { stack: seed % 2 === 0, callRule: seed % 3 !== 0 });
      expect(s.winner).not.toBeNull();
    }
  }, 60_000);

  function versus(lead: BotLevel, rest: BotLevel, games: number) {
    let won = 0;
    for (let g = 0; g < games; g++) {
      const lv: BotLevel[] = [rest, rest, rest];
      lv[g % 3] = lead;
      if (play(3, 4000 + g, lv).winner === g % 3) won++;
    }
    return won / games;
  }

  it('strength: hard beats normal, normal beats easy', () => {
    // 3 seats, so an even match is 33%.
    expect(versus('hard', 'normal', 300)).toBeGreaterThan(0.36);
    expect(versus('normal', 'easy', 600)).toBeGreaterThan(0.42);
  }, 180_000);
});
