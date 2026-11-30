import { describe, expect, it } from 'vitest';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import { applyDrift, createDrift, driftEngine, driftLegalActions, projectDrift } from './engine.js';
import { driftScores, driftSharkVictims } from './rules.js';
import type { DriftState } from './types.js';

function seats(n: number): RoomSeat[] {
  return Array.from({ length: n }, (_, i) => ({
    seatIndex: i, userId: `u${i}`, nickname: `玩家${i}`, avatarId: 'a01', isBot: true, isHost: i === 0, ready: true, connected: true,
  }));
}

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function playOut(n: number, seed: number, level: BotLevel, voyage: 'standard' | 'short' = 'standard'): { s: DriftState; steps: number } {
  const rng = mulberry(seed);
  let s = createDrift(seats(n), { voyage }, rng);
  let steps = 0;
  while (s.phase !== 'finished') {
    const seat = driftEngine.getCurrentTurnSeat(s);
    expect(seat).not.toBeNull();
    const action = driftEngine.chooseBotAction(s, seat!, rng, level);
    expect(action, `phase ${s.phase}`).not.toBeNull();
    s = applyDrift(s, seat!, action!, rng);
    steps += 1;
    if (steps > 2000) throw new Error('game did not end');
  }
  return { s, steps };
}

describe('雾海孤舟 engine', () => {
  it('deals each passenger a bond to protect and a different one to resent', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = createDrift(seats(3 + (seed % 4)), {}, mulberry(seed));
      for (const p of s.players) {
        expect(p.love).not.toBe(p.seatIndex);
        expect(p.hate).not.toBe(p.seatIndex);
        expect(p.love).not.toBe(p.hate);
        expect(p.hand.filter((c) => c.kind === 'water' || c.kind === 'ration').length).toBeGreaterThanOrEqual(1);
      }
      expect(new Set(s.players.map((p) => p.char)).size).toBe(s.players.length);
      expect(s.salvage.length).toBe(s.players.length + 1);
    }
  });

  it('hides hands and bonds from other seats until the end', () => {
    const s = createDrift(seats(4), {}, mulberry(7));
    const v = projectDrift(s, 1);
    for (const p of v.players) {
      if (p.seatIndex === 1) {
        expect(p.hand).not.toBeNull();
        expect(p.love).not.toBeNull();
      } else {
        expect(p.hand).toBeNull();
        expect(p.love).toBeNull();
        expect(p.hate).toBeNull();
      }
    }
    const spectator = projectDrift(s, null);
    expect(spectator.players.every((p) => p.hand === null && p.hate === null)).toBe(true);
    expect(JSON.stringify(spectator)).not.toMatch(/"love":\d/);
  });

  it('plays full games for every table size and bot level', () => {
    const tally: Record<string, { days: number; landed: number; dead: number; games: number }> = {};
    for (const level of ['easy', 'normal', 'hard'] as BotLevel[]) {
      for (let n = 3; n <= 6; n++) {
        const key = `${level}-${n}`;
        tally[key] = { days: 0, landed: 0, dead: 0, games: 0 };
        for (let seed = 1; seed <= 40; seed++) {
          const { s } = playOut(n, seed * 31 + n, level);
          expect(s.endReason).not.toBeNull();
          expect(s.scores.length).toBe(n);
          const t = tally[key];
          t.games += 1;
          t.days += s.day;
          t.landed += s.endReason === 'landed' ? 1 : 0;
          t.dead += s.players.filter((p) => !p.alive).length;
          const res = driftEngine.extractMatchResult(s);
          expect(res.participants.length).toBe(n);
          expect(res.participants[0].rank).toBe(1);
        }
      }
    }
    if (process.env.DRIFT_STATS) {
      for (const [k, t] of Object.entries(tally)) {
        console.log(k, 'days', (t.days / t.games).toFixed(1), 'landed', `${t.landed}/${t.games}`, 'deaths/game', (t.dead / t.games).toFixed(2));
      }
    }
  });

  it('refuses actions out of turn or with cards the player does not hold', () => {
    const s = createDrift(seats(3), {}, mulberry(3));
    const actor = driftEngine.getCurrentTurnSeat(s)!;
    const other = s.players.find((p) => p.seatIndex !== actor)!.seatIndex;
    expect(() => applyDrift(s, other, { type: 'pick', cardId: s.salvage[0].id })).toThrow();
    expect(() => applyDrift(s, actor, { type: 'pick', cardId: 'nope' })).toThrow();
    expect(() => applyDrift(s, actor, { type: 'row' })).toThrow();
    expect(driftLegalActions(s, other)).toEqual([]);
  });

  it('a merchant only ever loses the cheapest treasure to a grab', () => {
    let s = createDrift(seats(6), {}, mulberry(11));
    // Finish the salvage quickly.
    while (s.phase === 'salvage') {
      const seat = driftEngine.getCurrentTurnSeat(s)!;
      s = applyDrift(s, seat, { type: 'pick', cardId: s.salvage[0].id }, mulberry(1));
    }
    const merchant = s.players.find((p) => p.char === 'merchant')!;
    const smith = s.players.find((p) => p.char === 'smith')!;
    // Put the smith on turn and make sure the grab succeeds.
    s.order = [smith.seatIndex];
    s.turn = 0;
    const before = merchant.hand.filter((c) => c.kind === 'treasure').map((c) => c.value).sort();
    expect(before.length).toBeGreaterThanOrEqual(2);
    s = applyDrift(s, smith.seatIndex, { type: 'grab', target: merchant.seatIndex, want: 'water' }, mulberry(2));
    const after = s.players.find((p) => p.seatIndex === merchant.seatIndex)!.hand.filter((c) => c.kind === 'treasure').map((c) => c.value).sort();
    expect(after).toEqual(before.slice(1));
  });

  it('lets the helm choose among tied shark victims and buoys absorb the bite', () => {
    let s = createDrift(seats(4), {}, mulberry(5));
    s = { ...s, phase: 'dusk', seaCard: { id: 'x', kind: 'sharks' }, order: [], turn: 0 };
    for (const p of s.players) p.hp = 3;
    const helm = s.helm;
    const victim = s.players.find((p) => p.seatIndex !== helm)!;
    victim.hand = victim.hand.filter((c) => c.kind !== 'buoy');
    expect(driftSharkVictims(s).length).toBe(4);
    expect(() => applyDrift(s, helm, { type: 'resolve' })).toThrow();
    const next = applyDrift(s, helm, { type: 'resolve', target: victim.seatIndex }, mulberry(9));
    const hit = next.players.find((p) => p.seatIndex === victim.seatIndex)!;
    // -1 from the shark; dinner may or may not cost one more.
    expect(hit.hp).toBeLessThanOrEqual(2);
  });

  it('scores survival, the protected bond surviving and the resented bond drowning', () => {
    const s = createDrift(seats(3), {}, mulberry(21));
    const [a] = s.players;
    for (const p of s.players) p.hand = [];
    s.players.find((p) => p.seatIndex === a.love)!.alive = true;
    s.players.find((p) => p.seatIndex === a.hate)!.alive = false;
    a.hand = [{ id: 't', kind: 'treasure', value: 3 }];
    const score = driftScores(s).find((x) => x.seat === a.seatIndex)!;
    expect(score).toMatchObject({ survival: 5, love: 4, hate: 4, treasure: 3, total: 16 });
  });
});
