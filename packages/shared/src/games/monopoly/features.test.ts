import { describe, expect, it } from 'vitest';
import type { RoomSeat } from '../../types/common.js';
import { applyMonopoly, createMonopoly, monoLegalActions, projectMonopoly } from './engine.js';
import { monoBot } from './bot.js';
import { monoCongestionFee, monoFestivalMultiplier, monoPortCharge, monoRollFeatures, monoRollRoutes } from './features.js';
import { monoGetMap } from './maps/index.js';
import { monoCalcRent } from './rules.js';
import type { MonoState } from './types.js';

const nanjing = monoGetMap('nanjing');
const greece = monoGetMap('greece');

function seats(n: number): RoomSeat[] {
  return Array.from({ length: n }, (_, i) => ({
    seatIndex: i, userId: `u${i}`, nickname: `玩家${i}`, avatarId: 'a01',
    isBot: false, isHost: i === 0, ready: true, connected: true,
  }));
}

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function game(mapId: string): MonoState {
  return createMonopoly(seats(2), { mapId }, seeded(7));
}

/** Rolls fixed dice for the current player. */
function roll(s: MonoState, d1: number, d2: number): MonoState {
  const dice = [d1, d2];
  return applyMonopoly(s, s.currentSeat, { type: 'roll' }, () => ((dice.shift() ?? 1) - 0.5) / 6);
}

describe('南京 · 城门开合', () => {
  it('opens the shortcut on odd rounds and closes it on even rounds', () => {
    const s = game('nanjing');
    const open = monoRollRoutes(nanjing, s.feat, 1, 11, 1).map(r => r.to);
    const closed = monoRollRoutes(nanjing, s.feat, 2, 11, 1).map(r => r.to);
    expect(open.sort()).toEqual([12, 30]);
    expect(closed).toEqual([12]);
  });

  it('walks straight on without asking when the gate leaves one route', () => {
    let s = game('nanjing');
    s.round = 2;
    s.players[0].pos = 10;
    s = roll(s, 1, 1);
    expect(s.phase).not.toBe('route');
    // 12 is a chance tile, so check the roll itself rather than where a card sent the pawn.
    expect(s.events.find(e => e.kind === 'roll')).toMatchObject({ from: 10, to: 12, path: [11, 12] });
  });
});

describe('南京 · 金陵灯会', () => {
  it('picks a group on the first round and rotates to a different one', () => {
    const first = monoRollFeatures(nanjing, undefined, 1, seeded(3)).feat;
    expect(first.festival?.until).toBe(6);
    const same = monoRollFeatures(nanjing, first, 5, seeded(4)).feat;
    expect(same.festival?.group).toBe(first.festival?.group);
    for (let seed = 0; seed < 30; seed++) {
      const next = monoRollFeatures(nanjing, { ...first, round: 5 }, 6, seeded(seed)).feat;
      expect(next.festival?.group).not.toBe(first.festival?.group);
      expect(next.festival?.until).toBe(11);
    }
  });

  it('charges 1.5× rent on the festival group', () => {
    let s = game('nanjing');
    const group = s.feat!.festival!.group;
    const tile = nanjing.nodes.find(n => n.group === group)!.index;
    s.tiles[tile].owner = 1;
    // Find a start that reaches the tile with a plain 1+1 roll.
    const start = nanjing.nodes.find(n => monoRollRoutes(nanjing, s.feat, s.round, n.index, 2).some(r => r.to === tile))!.index;
    s.players[0].pos = start;
    const base = monoCalcRent(nanjing, s.tiles, tile, 2);
    s = roll(s, 1, 1);
    if (s.phase === 'route') s = applyMonopoly(s, 0, { type: 'choose_route', to: tile });
    expect(monoFestivalMultiplier(nanjing, s.feat, tile)).toBe(1.5);
    expect(s.players[1].cash).toBe(1500 + Math.round(base * 1.5));
  });
});

describe('南京 · 地铁换乘', () => {
  function atStation(): MonoState {
    let s = game('nanjing');
    s.round = 1;
    s.players[0].pos = 6; // 老门东 → 中华门 → 南京南站
    s = roll(s, 1, 1);
    expect(s.players[0].pos).toBe(8);
    return s;
  }

  it('offers a ride when landing on a station', () => {
    const s = atStation();
    expect(s.phase).toBe('metro');
    expect(monoLegalActions(s, 0)).toEqual([
      { type: 'skip_metro' }, { type: 'ride_metro', to: 21 }, { type: 'ride_metro', to: 27 }, { type: 'ride_metro', to: 34 },
    ]);
  });

  it('staying settles the original station', () => {
    const s = applyMonopoly(atStation(), 0, { type: 'skip_metro' });
    expect(s.players[0].pos).toBe(8);
    expect(s.phase).toBe('buy');
  });

  it('riding pays the fare, skips salary and settles the destination once', () => {
    let s = atStation();
    s.tiles[27].owner = 1;
    const rent = monoCalcRent(nanjing, s.tiles, 27, 2);
    s = applyMonopoly(s, 0, { type: 'ride_metro', to: 27 });
    expect(s.players[0].pos).toBe(27);
    expect(s.players[0].cash).toBe(1500 - 50 - rent);
    expect(s.players[1].cash).toBe(1500 + rent);
    expect(s.phase).toBe('manage');
    expect(s.events.at(-2)).toMatchObject({ kind: 'metro', from: 8, to: 27, fare: 50 });
  });

  it('skips the offer without cash for a ticket', () => {
    let s = game('nanjing');
    s.players[0].pos = 6;
    s.players[0].cash = 40;
    s = roll(s, 1, 1);
    expect(s.phase).toBe('buy');
  });

  it('rejects riding to the same or a non-station tile', () => {
    const s = atStation();
    expect(() => applyMonopoly(s, 0, { type: 'ride_metro', to: 8 })).toThrow();
    expect(() => applyMonopoly(s, 0, { type: 'ride_metro', to: 9 })).toThrow();
  });

  it('bots always answer the metro offer with a legal action', () => {
    const s = atStation();
    for (const level of ['easy', 'normal', 'hard'] as const) {
      const action = monoBot(projectMonopoly(s, 0), level, seeded(1));
      expect(monoLegalActions(s, 0)).toContainEqual(action);
    }
  });
});

describe('希腊 · 海风', () => {
  const at = (wind: 'calm' | 'breeze' | 'gale') => ({ round: 1, festival: null, wind, metro: null });

  it('closes the island route in a gale', () => {
    expect(monoRollRoutes(greece, at('calm'), 1, 3, 1).map(r => r.to).sort()).toEqual([30, 4]);
    expect(monoRollRoutes(greece, at('gale'), 1, 3, 1).map(r => r.to)).toEqual([4]);
  });

  it('adds one step to routes that use the sea in a breeze', () => {
    // From Piraeus with 2: mainland 3→4→5, sea 3→30→31 becomes 3 steps → 32.
    const routes = monoRollRoutes(greece, at('breeze'), 1, 3, 2);
    expect(routes.find(r => r.to === 5)?.breeze).toBeUndefined();
    expect(routes.find(r => r.to === 32)?.breeze).toBe(true);
    expect(routes.some(r => r.to === 31)).toBe(false);
  });

  it('rolls calm, breeze and gale over many rounds', () => {
    const seen = new Set<string>();
    let feat = monoRollFeatures(greece, undefined, 1, seeded(1)).feat;
    for (let round = 2; round < 60; round++) {
      feat = monoRollFeatures(greece, feat, round, seeded(round)).feat;
      seen.add(feat.wind!);
    }
    expect([...seen].sort()).toEqual(['breeze', 'calm', 'gale']);
  });
});

describe('希腊 · 港口船费', () => {
  function tiles(owner: Record<number, number>, mortgaged: number[] = []) {
    return greece.nodes.map(n => ({ owner: owner[n.index] ?? null, houses: 0, mortgaged: mortgaged.includes(n.index) }));
  }

  it('charges 20, or 40 when the owner holds two ports, once per move', () => {
    expect(monoPortCharge(greece, tiles({ 3: 1 }), 0, 3, [30, 31])).toEqual({ tile: 3, owner: 1, amount: 20 });
    expect(monoPortCharge(greece, tiles({ 3: 1, 39: 1 }), 0, 37, [38, 39, 22])).toEqual({ tile: 39, owner: 1, amount: 40 });
  });

  it('skips land moves, own ports and mortgaged ports', () => {
    expect(monoPortCharge(greece, tiles({ 3: 1 }), 0, 2, [3, 4])).toBeNull();
    expect(monoPortCharge(greece, tiles({ 3: 0 }), 0, 3, [30])).toBeNull();
    expect(monoPortCharge(greece, tiles({ 3: 1 }, [3]), 0, 3, [30])).toBeNull();
  });

  it('collects the fare during a real roll', () => {
    let s = game('greece');
    s.feat = { round: 1, festival: null, wind: 'calm', metro: null };
    s.tiles[3].owner = 1;
    s.players[0].pos = 3;
    s = roll(s, 1, 1);
    s = applyMonopoly(s, 0, { type: 'choose_route', to: 31 });
    expect(s.players[1].cash).toBe(1520);
    expect(s.events.some(e => e.kind === 'port_fee' && e.amount === 20)).toBe(true);
  });
});

describe('旧对局兼容', () => {
  it('fills in feature state for a game saved before features existed', () => {
    const s = game('nanjing');
    delete s.feat;
    const next = applyMonopoly(s, 0, { type: 'roll' }, seeded(9));
    expect(next.feat?.festival).not.toBeNull();
    expect(projectMonopoly(next, 0).feat?.round).toBe(next.round);
  });

  it('leaves the classic map without features', () => {
    const s = game('classic40');
    expect(s.feat).toBeUndefined();
    expect(projectMonopoly(s, 0).feat).toBeNull();
  });
});

describe('伦敦 · 雾与拥堵费', () => {
  const london = monoGetMap('london');

  it('fog takes the fork choice away and picks a road', () => {
    let s = game('london');
    s.feat = { round: s.round, festival: null, wind: null, metro: null, fog: true };
    s.players[0].pos = 1; // 白金汉宫 → 斯隆广场 fork → 维多利亚站 or 威斯敏斯特桥机会
    s = roll(s, 1, 1);
    expect(s.phase).not.toBe('route');
    const moved = s.events.find(e => e.kind === 'roll' && e.seat === 0);
    expect(moved?.kind === 'roll' && [3, 24].includes(moved.to)).toBe(true);
  });

  it('clear weather still lets the player choose', () => {
    let s = game('london');
    s.feat = { round: s.round, festival: null, wind: null, metro: null, fog: false };
    s.players[0].pos = 1;
    s = roll(s, 1, 1);
    expect(s.phase).toBe('route');
  });

  it('charges the congestion fee once when a move enters the zone', () => {
    expect(monoCongestionFee(london, 18, [19, 20, 21])).toBe(25);
    expect(monoCongestionFee(london, 47, [21, 22])).toBe(25);
    expect(monoCongestionFee(london, 20, [21, 22, 23])).toBe(0);
    expect(monoCongestionFee(london, 9, [10, 11])).toBe(0);
  });

  it('collects the congestion fee during a real roll', () => {
    let s = game('london');
    s.feat = { round: s.round, festival: null, wind: null, metro: null, fog: false };
    s.players[0].pos = 17; // 肖迪奇 → 巡警亭 → 伦敦塔 (sight, +50)
    s = roll(s, 1, 1);
    expect(s.players[0].pos).toBe(19);
    expect(s.players[0].cash).toBe(1500 - 25 + 50);
  });
});
