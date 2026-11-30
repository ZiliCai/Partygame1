import { describe, expect, it } from 'vitest';
import type { RoomSeat } from '../../types/common.js';
import { quick28 as map } from './maps/quick28.js';
import { MONO_MAPS, monoGetMap, monoReach, validateMonoMap } from './maps/index.js';
import {
  applyMonopoly,
  createMonopoly,
  monoActiveSeats,
  monopolyEngine,
  normalizeMonoConfig,
  projectMonopoly,
} from './engine.js';
import { monoBot } from './bot.js';
import { monoCalcRent, monoCanBuild, monoCanMortgage, monoNetWorth } from './rules.js';
import type { MonoState } from './types.js';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeSeats(n: number): RoomSeat[] {
  return Array.from({ length: n }, (_, i) => ({
    seatIndex: i,
    userId: `u${i}`,
    nickname: `玩家${i}`,
    avatarId: `a0${(i % 9) + 1}`,
    isBot: i > 0,
    isHost: i === 0,
    ready: true,
    connected: true,
  }));
}

describe('monopoly (地产强手) engine', () => {
  it('validates 28-tile board, cards, and 2–4p initialization', () => {
    expect(map.nodes).toHaveLength(28);
    expect(map.chance.length).toBeGreaterThanOrEqual(10);
    expect(map.fate.length).toBeGreaterThanOrEqual(10);
    expect(() => createMonopoly(makeSeats(1))).toThrow('2–4');
    expect(() => createMonopoly(makeSeats(5))).toThrow('2–4');

    expect(normalizeMonoConfig(null)).toEqual({ freeParkingPot: false, fastRounds: 35, mapId: 'nanjing', mode: 'fast30', startingCash: 1500 });
    expect(normalizeMonoConfig({ mode: 'classic', startingCash: 2000 })).toEqual({
      freeParkingPot: false, fastRounds: 35, mapId: 'nanjing', mode: 'classic',
      startingCash: 2000,
    });

    const s = createMonopoly(makeSeats(4), { mapId: 'quick28', mode: 'fast30', startingCash: 1500 }, mulberry32(1));
    expect(s.players.every((p) => p.cash === 1500 && p.pos === 0)).toBe(true);
    expect(monoActiveSeats(s)).toEqual([0]);
  });

  it('handles buying, monopoly 2x rent, station rent scaling, even building, and mortgaging', () => {
    const s = createMonopoly(makeSeats(2), { mapId: 'quick28', mode: 'fast30', startingCash: 1500 }, mulberry32(2));
    // Give seat 0 brown group (1 & 2) + 2 stations (3 & 10)
    s.tiles[1].owner = 0;
    s.tiles[2].owner = 0;
    s.tiles[3].owner = 0;
    s.tiles[10].owner = 0;

    expect(monoCalcRent(map, s.tiles, 1)).toBe(8); // brown[0]=4 doubled for monopoly
    expect(monoCalcRent(map, s.tiles, 3)).toBe(50); // 2 stations => 50

    // Even-building: cannot build on tile 2 twice before tile 1 has 1 house
    s.phase = 'manage';
    let next = applyMonopoly(s, 0, { type: 'build', tile: 1 });
    expect(next.tiles[1].houses).toBe(1);
    expect(monoCanBuild(map, next.tiles, next.players[0].cash, 0, 1, next.bank)).toContain('均匀');
    expect(monoCanMortgage(map, next.tiles, 0, 2)).toContain('拆光');

    next = applyMonopoly(next, 0, { type: 'build', tile: 2 });
    expect(next.tiles[2].houses).toBe(1);
    expect(monoCalcRent(map, next.tiles, 1)).toBe(20);
  });

  it('enforces debt liquidation, bankruptcy transfer, and hidden deck projection', () => {
    let s: MonoState = createMonopoly(makeSeats(2), { mapId: 'quick28', mode: 'classic', startingCash: 1500 }, mulberry32(3));
    s.players[0].cash = 10;
    s.tiles[1].owner = 0;
    s.tiles[27].owner = 1;
    s.tiles[25].owner = 1;
    s.phase = 'debt';
    s.debt = { debtor: 0, creditor: 1, amount: 200, reason: '地租（天际峰顶）' };

    const view = projectMonopoly(s, 0);
    expect('chanceDeck' in view).toBe(false);
    expect('fateDeck' in view).toBe(false);
    expect(view.chanceDeckCount).toBe(map.chance.length);

    expect(() => applyMonopoly(s, 0, { type: 'pay_debt' })).toThrow('抵押');
    // Liquidation capacity of cash $10 + mortgage(30) = $40 < $200 => bankrupt!
    s = applyMonopoly(s, 0, { type: 'bankrupt' });
    expect(s.phase).toBe('finished');
    expect(s.players[0].bankrupt).toBe(true);
    expect(s.tiles[1].owner).toBe(1);
    expect(s.winners).toEqual([1]);
  });

  it('completes 2p/3p/4p bot matches in both fast30 and classic modes without stalling', () => {
    for (const count of [2, 3, 4]) {
      const mode = count === 2 ? 'classic' : 'fast30';
      const rng = mulberry32(900 + count);
      let s = createMonopoly(makeSeats(count), { mapId: 'quick28', mode, startingCash: 1500 }, rng);
      let guards = 0;
      while (s.phase !== 'finished') {
        const active = monoActiveSeats(s);
        expect(active).toHaveLength(1);
        const seat = active[0];
        const lvl = seat % 3 === 0 ? 'hard' : seat % 3 === 1 ? 'normal' : 'easy';
        const act = monopolyEngine.chooseBotAction(s, seat, rng, lvl);
        expect(act).not.toBeNull();
        s = monopolyEngine.applyAction(s, seat, act!, rng).state;
        guards += 1;
        expect(guards).toBeLessThan(2500);
      }
      const result = monopolyEngine.extractMatchResult(s);
      expect(result.participants).toHaveLength(count);
      expect(monoNetWorth(map, s.players[0], s.tiles)).toBeGreaterThanOrEqual(0);
    }
  });

  it('shows clear 3-tier AI strength ordering: hard > normal > easy', () => {
    const rng = mulberry32(2026);
    const levels = ['easy', 'normal', 'hard'] as const;
    const wins = { easy: 0, normal: 0, hard: 0 };
    const worthSum = { easy: 0, normal: 0, hard: 0 };

    for (let m = 0; m < 120; m++) {
      let s = createMonopoly(makeSeats(3), { mapId: 'quick28', mode: 'fast30', startingCash: 1500 }, rng);
      while (s.phase !== 'finished') {
        const seat = monoActiveSeats(s)[0];
        const lvl = levels[(seat + m) % 3];
        const act = monoBot(projectMonopoly(s, seat), lvl, rng)!;
        s = applyMonopoly(s, seat, act, rng);
      }
      for (const p of s.players) {
        const lvl = levels[(p.seatIndex + m) % 3];
        worthSum[lvl] += monoNetWorth(map, p, s.tiles);
        if (s.winners.includes(p.seatIndex)) wins[lvl] += 1 / s.winners.length;
      }
    }

    expect(wins.hard).toBeGreaterThan(wins.normal);
    expect(wins.normal).toBeGreaterThan(wins.easy);
    expect(worthSum.hard).toBeGreaterThan(worthSum.normal);
    expect(worthSum.normal).toBeGreaterThan(worthSum.easy);
  }, 60_000);
});

it.each([...MONO_MAPS, map])('validates $id', map => expect(() => validateMonoMap(map)).not.toThrow());

it('continues a snapshot from before map selection and movement trails', () => {
  let state = createMonopoly(makeSeats(2), { mapId: 'quick28' });
  Reflect.deleteProperty(state, 'mapId');
  Reflect.deleteProperty(state.config, 'mapId');
  for (const key of ['fastRounds', 'freeParkingPot']) Reflect.deleteProperty(state.config, key);
  for (const key of ['bank', 'auction', 'pot']) Reflect.deleteProperty(state, key);
  for (const p of state.players) Reflect.deleteProperty(p, 'trail');
  expect(projectMonopoly(state, 0).mapId).toBe('quick28');
  state = applyMonopoly(state, 0, { type: 'roll' }, () => 0);
  expect(state.players[0].trail).toEqual([0, 1]);
  expect(state.events[0]).toMatchObject({ kind: 'roll', path: [1, 2] });
  state = applyMonopoly(state, 0, { type: 'buy' });
  state = applyMonopoly(state, 0, { type: 'end_turn' });
  expect(state.mapId).toBe('quick28');
  expect(state.players[0].cash).toBe(1420);
});

function classic(pot = false) {
  return createMonopoly(makeSeats(3), { mapId: 'classic40', freeParkingPot: pot }, mulberry32(41));
}

function land(s: MonoState, tile: number, d1 = 1, d2 = 2) {
  s.players[0].pos = (tile - d1 - d2 + s.tiles.length) % s.tiles.length;
  s.phase = 'roll';
  const dice = [d1, d2];
  return applyMonopoly(s, 0, { type: 'roll' }, () => ((dice.shift() ?? 1) - 0.5) / 6);
}

it('uses the map default for new games and rejects unknown map IDs', () => {
  for (const id of [undefined, 'missing', '__proto__']) {
    expect(normalizeMonoConfig({ mapId: id })).toMatchObject({ mapId: 'nanjing', fastRounds: 35, freeParkingPot: false });
  }
  expect(createMonopoly(makeSeats(2), { mapId: 'quick28' }).maxRounds).toBe(30);
  expect(createMonopoly(makeSeats(2), { fastRounds: 47 }).maxRounds).toBe(47);
});

it('charges utility rent using the actual dice and excludes mortgaged landings', () => {
  let s = classic();
  s.tiles[12].owner = 1;
  s = land(s, 12, 2, 3);
  expect(s.players.map(p => p.cash)).toEqual([1480, 1520, 1500]);
  s.tiles[28].owner = 1;
  s = land(s, 28, 4, 5);
  expect(s.players.map(p => p.cash)).toEqual([1390, 1610, 1500]);
  s.currentSeat = 1;
  s = applyMonopoly(s, 1, { type: 'mortgage', tile: 28 });
  s.currentSeat = 0;
  s = land(s, 28, 4, 5);
  expect(s.players[0].cash).toBe(1390);
});

it('requires three deeds in a classic sky monopoly and even construction', () => {
  let s = classic();
  s.tiles[6].owner = s.tiles[8].owner = 0;
  expect(() => applyMonopoly(s, 0, { type: 'build', tile: 6 })).toThrow('凑齐');
  s.tiles[9].owner = 0;
  const rent = applyMonopoly({ ...s, currentSeat: 1, players: s.players.map(p => ({ ...p, pos: 4 })) }, 1, { type: 'roll' }, () => 0);
  expect(rent.players[0].cash).toBe(1512);
  s = applyMonopoly(s, 0, { type: 'build', tile: 6 });
  expect(() => applyMonopoly(s, 0, { type: 'build', tile: 6 })).toThrow('均匀');
  expect(s.bank).toEqual({ houses: 31, hotels: 12 });
});

it.each([0, 2, 4])('returns available houses and refunds missing levels when breaking a hotel (%i houses)', houses => {
  let s = classic();
  for (const i of [1, 3]) s.tiles[i] = { owner: 0, houses: 4, mortgaged: false };
  s.bank!.houses = 24;
  s = applyMonopoly(s, 0, { type: 'build', tile: 1 });
  expect(s.bank).toEqual({ houses: 28, hotels: 11 });
  s.bank!.houses = houses;
  s = applyMonopoly(s, 0, { type: 'sell_house', tile: 1 });
  expect(s.tiles[1].houses).toBe(houses);
  expect(s.players[0].cash).toBe(1450 + (5 - houses) * 25);
  expect(s.bank).toEqual({ houses: 0, hotels: 12 });
  s.tiles[3].houses = houses;
  if (houses < 4) expect(() => applyMonopoly(s, 0, { type: 'build', tile: 1 })).toThrow('银行没有小屋');
  else {
    s.bank!.hotels = 0;
    expect(() => applyMonopoly(s, 0, { type: 'build', tile: 1 })).toThrow('银行没有酒店');
  }
});

type CardCase = [id: string, pos: number, cash: number, opponentCash?: number];
const chanceCases: CardCase[] = [
  ['chance1', 39, 1500], ['chance2', 0, 1700], ['chance3', 24, 1500], ['chance4', 11, 1500],
  ['chance5', 15, 1450, 1550], ['chance6', 15, 1450, 1550], ['chance7', 12, 1470, 1530],
  ['chance8', 7, 1550], ['chance9', 7, 1500], ['chance10', 4, 1300], ['chance11', 10, 1500],
  ['chance12', 7, 1350], ['chance13', 7, 1485], ['chance14', 5, 1700],
  ['chance15', 7, 1400, 1550], ['chance16', 7, 1650],
];
const fateCases: CardCase[] = [
  ['fate1', 0, 1700], ['fate2', 17, 1700], ['fate3', 17, 1450], ['fate4', 17, 1550],
  ['fate5', 17, 1500], ['fate6', 10, 1500], ['fate7', 17, 1600], ['fate8', 17, 1520],
  ['fate9', 17, 1520, 1490], ['fate10', 17, 1600], ['fate11', 17, 1400], ['fate12', 17, 1450],
  ['fate13', 17, 1525], ['fate14', 17, 1305], ['fate15', 17, 1510], ['fate16', 17, 1600],
];

it.each([...chanceCases, ...fateCases])('resolves classic card %s through a dice landing', (id, pos, cash, opponentCash) => {
  let s = classic();
  const chance = id.startsWith('chance');
  expect(s.chanceDeck).toHaveLength(16);
  expect(s.fateDeck).toHaveLength(16);
  s[chance ? 'chanceDeck' : 'fateDeck'] = [id];
  s.tiles[12].owner = s.tiles[15].owner = 1;
  s.tiles[31] = { owner: 0, houses: 2, mortgaged: false };
  s.tiles[37] = { owner: 0, houses: 5, mortgaged: false };
  s = land(s, chance ? 7 : 17);
  expect(s.lastCard?.id).toBe(id);
  expect(s.players[0]).toMatchObject({ pos, cash, bailCards: ['chance9','fate5'].includes(id) ? 1 : 0,
    inJail: ['chance11', 'fate6'].includes(id) });
  expect(s.players[1].cash).toBe(opponentCash ?? 1500);
  if (id === 'chance15' || id === 'fate9') expect(s.players[2].cash).toBe(opponentCash);
});

it('settles a card payment deferred halfway around the table exactly once', () => {
  let s = classic(true);
  s.players[0].cash = 60;
  s.tiles[5].owner = 0;
  s.chanceDeck = ['chance15'];
  s = land(s, 7);
  expect(s.debt).toMatchObject({ creditor: 2, amount: 50 });
  s = applyMonopoly(s, 0, { type: 'mortgage', tile: 5 });
  s = applyMonopoly(s, 0, { type: 'pay_debt' });
  expect(s.players.map(p => p.cash)).toEqual([60, 1550, 1550]);
  expect(s.pot).toBe(0);
  expect(s.phase).toBe('manage');
});

it.each(['classic40', 'quick28'])('%s handles outbids, automatic passes and a returning original bidder', mapId => {
  let s = createMonopoly(makeSeats(4), { mapId });
  s.players[0].pos = 1;
  s.players[2].cash = 9;
  s.players[3].cash = 10;
  s.phase = 'buy';
  s = applyMonopoly(s, 0, { type: 'decline_buy' });
  expect(monopolyEngine.getCurrentTurnSeat(s)).toBe(1);
  expect(() => applyMonopoly(s, 2, { type: 'bid', amount: 10 })).toThrow('轮到你');
  expect(() => applyMonopoly(s, 1, { type: 'bid', amount: 12 })).toThrow('加价');
  s = applyMonopoly(s, 1, { type: 'bid', amount: 10 });
  expect(monopolyEngine.getCurrentTurnSeat(s)).toBe(0);
  expect(monopolyEngine.chooseBotAction(s, 0, () => 0.2, 'hard')).not.toBeNull();
  s = applyMonopoly(s, 0, { type: 'bid', amount: 60 });
  s = applyMonopoly(s, 1, { type: 'pass_bid' });
  expect(s).toMatchObject({ phase: 'manage', currentSeat: 0, auction: null });
  expect(s.players.map(p => p.cash)).toEqual([1440, 1500, 9, 10]);
  expect(s.tiles[1].owner).toBe(0);
  expect(s.log.at(-1)).toContain('以 $60 拍下「老街胡同」');
});

it('leaves the deed at the bank after all players pass and rejects unaffordable raises', () => {
  let s = classic();
  s.phase = 'buy';
  s.players[0].pos = 1;
  s.players[1].cash = 10;
  s = applyMonopoly(s, 0, { type: 'decline_buy' });
  expect(() => applyMonopoly(s, 1, { type: 'bid', amount: 50 })).toThrow('现金不够');
  for (const seat of [1, 2, 0]) s = applyMonopoly(s, seat, { type: 'pass_bid' });
  expect(s).toMatchObject({ phase: 'manage', currentSeat: 0, auction: null });
  expect(s.tiles[1].owner).toBeNull();
  expect(s.log.at(-1)).toContain('流拍');
});

it.each([true, false])('accounts for tax, card bills and garden payout with pot=%s', enabled => {
  let s = land(classic(enabled), 4);
  s.chanceDeck = ['chance13'];
  s = land(s, 7);
  expect(s.pot).toBe(enabled ? 215 : 0);
  expect(s.players[0].cash).toBe(1285);
  s = land(s, 20);
  expect(s.players[0].cash).toBe(enabled ? 1500 : 1285);
  expect(s.pot).toBe(0);
});

it('credits the pool only when a deferred tax is paid and excludes bail', () => {
  let s = classic(true);
  s.players[0].cash = 120;
  s.tiles[5].owner = 0;
  s = land(s, 4);
  expect(s.pot).toBe(0);
  s = applyMonopoly(s, 0, { type: 'mortgage', tile: 5 });
  s = applyMonopoly(s, 0, { type: 'pay_debt' });
  expect(s.pot).toBe(200);
  s.players[0].cash = 50;
  s.players[0].inJail = true;
  s.phase = 'roll';
  s = applyMonopoly(s, 0, { type: 'pay_bail' });
  expect(s.pot).toBe(200);
});

it('applies the current map bounds even when the wire format accepts the number', () => {
  const s = classic();
  expect(() => applyMonopoly(s, 0, { type: 'build', tile: 99 })).toThrow('编号');
  expect(land(s, 30).players[0]).toMatchObject({ pos: 10, inJail: true });
});

it('returns a concrete path for each distinct reachable node on a fork', () => {
  const fork = structuredClone(map);
  fork.nodes[0].next = [1, 3];
  expect(monoReach(fork, 0, 2)).toEqual([{ to: 2, path: [1, 2] }, { to: 4, path: [3, 4] }]);
  expect(() => validateMonoMap(fork)).toThrow('倒退路线不唯一');
  fork.nodes[2].next = [1, 3];
  expect(() => validateMonoMap(fork)).toThrow();
});

it('rejects a cycle without a bank even when every node is reachable', () => {
  const fork = structuredClone(map);
  fork.nodes[1].next.push(1);
  fork.chance = fork.chance.filter(c => c.effect.type !== 'move_rel');
  expect(() => validateMonoMap(fork)).toThrow('不经过银行');
});

it('pays salary on a route ending at the bank', () => {
  const s = classic();
  s.players[0].pos = 38;
  const next = applyMonopoly(s, 0, { type: 'roll' }, () => 0);
  expect(next.events[0]).toMatchObject({ path: [39, 0], passedGo: true });
  expect(next.players[0].cash).toBe(1700);
});

it('conserves player cash across a trade and two player-to-player transfers', () => {
  let s = classic(true);
  s.phase = 'manage';
  s.tiles[12].owner = 1;
  const total = (state: MonoState) => state.pot + state.players.reduce((sum, p) => sum + p.cash, 0);
  const start = total(s);
  s = applyMonopoly(s, 0, { type: 'offer_trade', toSeat: 1, wantTiles: [12], giveTiles: [], giveCash: 125, wantCash: 0 });
  s = applyMonopoly(s, 1, { type: 'accept_trade' });
  expect(total(s)).toBe(start);
  s.chanceDeck = ['chance15'];
  s = land(s, 7);
  expect(total(s)).toBe(start);
  s = land(s, 4);
  expect(total(s)).toBe(start);
  s = land(s, 20);
  expect(total(s)).toBe(start);
});

it('resolves a chained backtrack and counts mortgaged sister stations on classic', () => {
  let s = classic();
  s.chanceDeck = ['chance10'];
  s.fateDeck = ['fate13'];
  s = land(s, 36);
  expect(s.players[0]).toMatchObject({ pos: 33, cash: 1525 });
  expect(s.events.filter(e => e.kind === 'card')).toHaveLength(2);
  s.tiles[5].owner = s.tiles[15].owner = 1;
  s.tiles[5].mortgaged = true;
  s = land(s, 15);
  expect(s.players[1].cash).toBe(1550);
});

it('lets a short-of-cash card payer mortgage out of turn, then resumes the drawer', () => {
  let s = classic();
  s.players[1].cash = 3;
  s.tiles[5].owner = 1;
  s.fateDeck = ['fate9'];
  s = land(s, 17);
  expect(s.debt).toMatchObject({ debtor: 1, creditor: 0, amount: 10 });
  expect(monoActiveSeats(s)).toEqual([1]);
  const move = monopolyEngine.chooseBotAction(s, 1, () => 0.5, 'normal')!;
  expect(move).toEqual({ type: 'mortgage', tile: 5 });
  s = applyMonopoly(s, 1, move);
  s = applyMonopoly(s, 1, { type: 'pay_debt' });
  expect(s.players.map(p => p.cash)).toEqual([1520, 93, 1490]);
  expect(s).toMatchObject({ currentSeat: 0, phase: 'manage', debt: null });
});

describe('themed maps', () => {
  function game(mapId = 'nanjing') {
    return createMonopoly(makeSeats(3), { mapId, freeParkingPot: true }, mulberry32(52));
  }

  function roll(s: MonoState, d1: number, d2: number) {
    const dice = [d1, d2];
    return applyMonopoly(s, s.currentSeat, { type: 'roll' }, () => ((dice.shift() ?? 1) - 0.5) / 6);
  }

  it('offers the three themed maps and still restores the retired dollar maps', () => {
    expect(MONO_MAPS.map(m => m.id)).toEqual(['nanjing', 'greece', 'london']);
    expect(MONO_MAPS.map(m => m.currency)).toEqual(['¥', '€', '£']);
    expect(monoGetMap('classic40').id).toBe('classic40');
    expect(monoGetMap('quick28').id).toBe('quick28');
    for (const m of MONO_MAPS) {
      expect(m.banks).toHaveLength(2);
      expect(m.nodes.every(n => n.side)).toBe(true);
      expect(m.regions).toHaveLength(8);
      expect(m.houseSupply).toEqual({ houses: 32, hotels: 12 });
      for (const deck of ['chance', 'fate'] as const) {
        const effects = (id: string) => monoGetMap(id)[deck].map(c => c.effect.type).sort();
        expect(effects(m.id)).toEqual(effects('classic40'));
        expect(m[deck].map(c => c.text).join('')).not.toContain('$');
      }
    }
  });

  it('accepts exactly the five numeric starting cash tiers', () => {
    for (const startingCash of [1000, 1500, 2000, 2500, 3000]) {
      const s = createMonopoly(makeSeats(2), { startingCash });
      expect(s.players.map(p => p.cash)).toEqual([startingCash, startingCash]);
      expect(s.log[0]).toContain('¥' + startingCash);
    }
    for (const startingCash of [undefined, null, '2000', 2501, 0, NaN]) {
      expect(normalizeMonoConfig({ startingCash }).startingCash).toBe(1500);
    }
  });

  it('waits for a legal destination, supports human stand-in and preserves doubles', () => {
    let s = game();
    s.players[0].pos = 11;
    s = roll(s, 1, 1);
    expect(s).toMatchObject({ phase: 'route', doublesStreak: 1, extraRollPending: true });
    expect(s.players[0]).toMatchObject({ pos: 11, trail: [], cash: 1500, isBot: false });
    expect(monopolyEngine.getCurrentTurnSeat(s)).toBe(0);
    const legal = monopolyEngine.getLegalActions(s, 0);
    expect(legal).toEqual([{ type: 'choose_route', to: 13 }, { type: 'choose_route', to: 31 }]);
    for (const level of ['easy', 'normal', 'hard'] as const) {
      const restored = JSON.parse(JSON.stringify(s)) as MonoState;
      expect(legal).toContainEqual(monopolyEngine.chooseBotAction(restored, 0, mulberry32(4), level));
    }
    expect(monopolyEngine.getLegalActions(s, 1)).toEqual([]);
    expect(() => applyMonopoly(s, 1, legal[0])).toThrow('轮到');
    expect(() => applyMonopoly(s, 0, { type: 'roll' })).toThrow();
    for (const to of [-1, 0, 11, 99, 13.5]) {
      expect(() => applyMonopoly(s, 0, { type: 'choose_route', to })).toThrow('落点');
    }
    s = applyMonopoly(s, 0, legal[0]);
    expect(s.events.at(-1)).toMatchObject({ kind: 'roll', from: 11, path: [12, 13], to: 13 });
    expect(() => applyMonopoly(s, 0, legal[0])).toThrow();
    s = applyMonopoly(s, 0, { type: 'end_turn' });
    expect(s).toMatchObject({ phase: 'roll', currentSeat: 0 });
    s.doublesStreak = 2;
    s = roll(s, 3, 3);
    expect(s.players[0]).toMatchObject({ inJail: true, pos: 13 });
    expect(s.phase).toBe('manage');
    s = roll({ ...s, phase: 'roll' }, 2, 2);
    expect(s).toMatchObject({ phase: 'route', extraRollPending: false });
    expect(s.players[0].inJail).toBe(false);
  });

  it.each([0, 1500])('can choose a route after paying mandatory bail with initial cash %i', cash => {
    let s = game();
    Object.assign(s.players[0], { pos: 13, cash, inJail: true, jailTries: 2 });
    s.tiles[8].owner = 0;
    s = roll(s, 1, 2);
    if (cash === 0) {
      expect(s.phase).toBe('debt');
      s = applyMonopoly(s, 0, { type: 'mortgage', tile: 8 });
      s = applyMonopoly(s, 0, { type: 'pay_debt' });
    }
    expect(s.phase).toBe('route');
    const before = s.players[0].cash;
    s = applyMonopoly(s, 0, { type: 'choose_route', to: 34 });
    expect(s.players[0]).toMatchObject({ cash: before, inJail: false, pos: 34 });
  });

  it('pays once for a twelve-step route crossing both Greek banks', () => {
    let s = game('greece');
    s.players[0].pos = 27;
    s = roll(s, 6, 6);
    expect(s.players[0].cash).toBe(1500);
    s = applyMonopoly(s, 0, { type: 'choose_route', to: 35 });
    expect(s.events.at(-1)).toMatchObject({ passedGo: true, path: [28, 29, 0, 1, 2, 3, 30, 31, 32, 33, 34, 35] });
    expect(s.players[0].cash).toBe(1700);
    expect(s.log.at(-1)).toContain('€200');
  });

  it('backtracks from a mainland merge along the selected island approach', () => {
    let s = game('greece');
    s.players[0].pos = 3;
    s.chanceDeck = ['chance10'];
    s = roll(s, 5, 6);
    s = applyMonopoly(s, 0, { type: 'choose_route', to: 22 });
    expect(s.players[0]).toMatchObject({ pos: 37, cash: 1700, trail: [3, 30, 31, 32, 33, 34, 35, 36] });
  });

  it('makes sightseeing public and pays the subsidy only on landing', () => {
    let s = game();
    s.players[0].pos = 2;
    expect(roll(s, 1, 2).players[0].cash).toBe(1500);
    s = roll(s, 1, 1);
    expect(s.players[0]).toMatchObject({ pos: 4, cash: 1550 });
    expect(s.phase).toBe('manage');
    expect(s.log.at(-1)).toContain('游览补贴 ¥50');
    expect(() => applyMonopoly(s, 0, { type: 'buy' })).toThrow();
    expect(() => applyMonopoly(s, 0, { type: 'build', tile: 4 })).toThrow();
    expect(() => applyMonopoly(s, 0, { type: 'offer_trade', toSeat: 1, giveTiles: [4], wantTiles: [], giveCash: 0, wantCash: 0 })).toThrow();
    for (const invalid of [{ price: 0 }, { group: 'green' }]) {
      const malformed = structuredClone(monoGetMap('nanjing'));
      Object.assign(malformed.nodes[4], invalid);
      expect(() => validateMonoMap(malformed)).toThrow('游览格');
    }
  });

  it.each(['nanjing', 'greece'])('conserves cash on chosen rents and inventory through construction on %s', id => {
    const m = monoGetMap(id);
    const fork = m.nodes.find(n => n.next.length > 1)!;
    let s = game(id);
    s.players[0].pos = fork.index;
    const { to } = monoReach(m, fork.index, 2).find(r => m.nodes[r.to].kind === 'property')!;
    const group = m.nodes.filter(n => n.group === m.nodes[to].group);
    group.forEach(n => { s.tiles[n.index].owner = 1; });
    const rent = monoCalcRent(m, s.tiles, to, 2);
    s = applyMonopoly(roll(s, 1, 1), 0, { type: 'choose_route', to });
    expect(s.players.map(p => p.cash)).toEqual([1500 - rent, 1500 + rent, 1500]);
    s.currentSeat = 1;
    s = applyMonopoly(s, 1, { type: 'build', tile: to });
    expect(s.bank!.houses + s.tiles[to].houses).toBe(32);
    expect(s.bank!.hotels).toBe(12);
    s = applyMonopoly(s, 1, { type: 'sell_house', tile: to });
    expect(s.bank).toEqual({ houses: 32, hotels: 12 });
  });
});

it.each([2, 3])('charges the bridge toll once when stopping or crossing, roll of %i', steps => {
  const start = createMonopoly(makeSeats(2), { mapId: 'nanjing', freeParkingPot: true });
  start.players[0].pos = 15;
  const dice = [0, (steps - 2) / 6 + 0.001];
  let s = applyMonopoly(start, 0, { type: 'roll' }, () => dice.shift()!);
  s = applyMonopoly(s, 0, { type: 'choose_route', to: steps === 2 ? 35 : 36 });
  expect(s.pot).toBe(100);
  expect(s.players[0].cash).toBe(steps === 2 ? 1400 : 1600);
  expect(s.phase).toBe('manage');
});
