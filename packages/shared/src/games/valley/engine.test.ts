import { describe, expect, it } from 'vitest';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import { BUILDINGS, LANDMARKS } from './data.js';
import { rollGainPreview, valleyEngine } from './engine.js';
import type { ValleyState } from './types.js';

function seats(n: number): RoomSeat[] {
  return Array.from({ length: n }, (_, i) => ({
    seatIndex: i,
    userId: `u${i}`,
    nickname: `玩家${i + 1}`,
    avatarId: 'fox',
    isBot: true,
    isHost: i === 0,
    ready: true,
    connected: true,
  }));
}

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

/** Seat 0 moves first, about to roll. */
function start(n = 2): ValleyState {
  return valleyEngine.createInitialState(seats(n), {}, () => 0);
}

/** Force the dice by feeding the rng the faces we want. */
function fixedDice(...faces: number[]) {
  let i = 0;
  return () => (faces[i++ % faces.length] - 1) / 6 + 0.01;
}

const act = (s: ValleyState, seat: number, a: Parameters<typeof valleyEngine.applyAction>[2], rng?: () => number) =>
  valleyEngine.applyAction(s, seat, a, rng).state;

function playOut(n: number, seed: number, levels: BotLevel[]): ValleyState {
  const rng = seeded(seed);
  let state = valleyEngine.createInitialState(seats(n), {}, rng);
  for (let step = 0; step < 6000 && state.phase !== 'finished'; step++) {
    const seat = valleyEngine.getCurrentTurnSeat(state)!;
    const action = valleyEngine.chooseBotAction(state, seat, rng, levels[seat]);
    expect(action).not.toBeNull();
    state = valleyEngine.applyAction(state, seat, action!, rng).state;
  }
  return state;
}

describe('山谷集市 v1.0 data', () => {
  it('has 17 buildings and 4 private landmarks', () => {
    expect(BUILDINGS).toHaveLength(17);
    expect(LANDMARKS.map((l) => l.id)).toEqual(['windmill', 'arch', 'observatory', 'bell']);
  });
});

describe('山谷集市 v1.0 rules', () => {
  it('gives every seat the same 3 coins whoever goes first', () => {
    for (const purses of [[3, 3], [3, 3, 3], [3, 3, 3, 3]]) {
      const n = purses.length;
      for (let first = 0; first < n; first++) {
        const s = valleyEngine.createInitialState(seats(n), {}, () => (first + 0.5) / n);
        expect(s.startTurnIdx).toBe(first);
        for (const p of s.players) {
          expect(p.coins).toBe(purses[(p.seatIndex - first + n) % n]);
          expect(p.buildings.rice).toBe(1);
          expect(p.buildings.bakery).toBe(1);
          expect(p.landmarks).toEqual([]);
        }
        expect(s.market).toHaveLength(17);
      }
    }
  });

  it('pays fields to everyone and shops only to the roller', () => {
    let s = start(2);
    s = act(s, 0, { type: 'roll', dice: 1 }, fixedDice(1));
    expect(s.players[0].coins).toBe(4);
    expect(s.players[1].coins).toBe(4);
    s = act(s, 0, { type: 'pass' });
    s = act(s, 1, { type: 'roll', dice: 1 }, fixedDice(2));
    expect(s.players[1].coins).toBe(5);
    expect(s.players[0].coins).toBe(4);
  });

  it('eateries charge the roller, limited by their purse', () => {
    let s = start(2);
    s.players[1].buildings.teastall = 2;
    s.players[0].coins = 1;
    s = act(s, 0, { type: 'roll', dice: 1 }, fixedDice(3));
    // Pays 1 to the first tea stall, then the bakery pays 1.
    expect(s.players[1].coins).toBe(4);
    expect(s.players[0].coins).toBe(1);
  });

  it('factories pay per linked building; 灯会牌坊 only boosts plain shops and eateries', () => {
    let s = start(2);
    s.players[0].landmarks = ['windmill', 'arch'];
    s.players[0].buildings.weaver = 1;
    s.players[0].buildings.ranch = 2;
    s = act(s, 0, { type: 'roll', dice: 2 }, fixedDice(3, 4));
    // 织坊 is a factory, so 灯会牌坊 doesn't boost it: 2 ranches × 3 = 6.
    expect(s.players[0].coins).toBe(9);
  });

  it('needs the windmill to roll two dice', () => {
    expect(() => act(start(2), 0, { type: 'roll', dice: 2 })).toThrow();
  });

  it('庙会 takes 2 from every other player', () => {
    let s = start(3);
    s.players[0].buildings.fair = 1;
    s = act(s, 0, { type: 'roll', dice: 1 }, fixedDice(6));
    expect(s.players[0].coins).toBe(7);
    expect(s.players[1].coins).toBe(1);
    expect(s.players[2].coins).toBe(1);
  });

  it('钱庄 asks for a target and takes up to 5 from them', () => {
    let s = start(3);
    s.players[0].buildings.pawn = 1;
    s.players[2].coins = 9;
    s = act(s, 0, { type: 'roll', dice: 1 }, fixedDice(6));
    expect(s.phase).toBe('steal');
    expect(() => act(s, 0, { type: 'steal', target: 0 })).toThrow();
    s = act(s, 0, { type: 'steal', target: 2 });
    expect(s.players[2].coins).toBe(4);
    expect(s.players[0].coins).toBe(8);
    expect(s.phase).toBe('build');
  });

  it('换铺 trades one non-estate building with any player, or can be skipped', () => {
    let s = start(2);
    s.players[0].buildings.exchange = 1;
    s.players[1].buildings.mine = 1;
    s = act(s, 0, { type: 'roll', dice: 1 }, fixedDice(6));
    expect(s.phase).toBe('swap');
    const legal = valleyEngine.getLegalActions(s, 0);
    expect(legal.some((a) => a.type === 'swap' && (a.give === 'exchange' || a.take === 'exchange'))).toBe(false);
    s = act(s, 0, { type: 'swap', target: 1, give: 'rice', take: 'mine' });
    expect(s.players[0].buildings.mine).toBe(1);
    expect(s.players[0].buildings.rice).toBe(0);
    expect(s.players[1].buildings.rice).toBe(2);
    expect(s.phase).toBe('build');
  });

  it('hands 1 coin to a player who reaches the build step broke', () => {
    let s = start(2);
    s.players[0].coins = 0;
    s = act(s, 0, { type: 'roll', dice: 1 }, fixedDice(5));
    expect(s.phase).toBe('build');
    expect(s.players[0].coins).toBe(1);
  });

  it('钟楼 offers a reroll before settling', () => {
    let s = start(2);
    s.players[0].landmarks = ['bell'];
    s = act(s, 0, { type: 'roll', dice: 1 }, fixedDice(5));
    expect(s.phase).toBe('adjust');
    s = act(s, 0, { type: 'reroll' }, fixedDice(1));
    expect(s.dice).toEqual([1]);
    expect(s.players[0].coins).toBe(4);
  });

  it('观星台 gives another turn on doubles', () => {
    let s = start(2);
    s.players[0].landmarks = ['windmill', 'observatory'];
    s = act(s, 0, { type: 'roll', dice: 2 }, fixedDice(3, 3));
    s = act(s, 0, { type: 'pass' });
    expect(s.currentTurnIdx).toBe(0);
    expect(s.phase).toBe('roll');
  });

  it('wins the moment the fourth landmark is built', () => {
    const s = start(2);
    s.phase = 'build';
    s.players[0].landmarks = ['windmill', 'arch', 'observatory'];
    s.players[0].coins = 30;
    const out = valleyEngine.applyAction(s, 0, { type: 'landmark', id: 'bell' });
    expect(out.finished).toBe(true);
    expect(out.state.winnerSeatIndex).toBe(0);
  });

  it('previews a roll with payments capped by the purse', () => {
    const s = start(2);
    s.players[0].coins = 1;
    s.players[1].buildings.teastall = 3;
    expect(rollGainPreview(s, 0, 3)).toBe(0); // pays 1, bakery +1
  });
});

describe('山谷集市 v1.0 bots', () => {
  it('builds the windmill and uses an existing supply of ranches on normal', () => {
    const s = start();
    s.phase = 'build';
    s.players[0].buildings.ranch = 2;
    s.players[0].coins = 9;
    // rng 0.95 skips the 高手-style branch, so this checks 普通's own preferences.
    const choose = () => valleyEngine.chooseBotAction(s, 0, () => 0.95, 'normal');
    expect(choose()).toEqual({ type: 'landmark', id: 'windmill' });
    s.players[0].landmarks.push('windmill');
    expect(choose()).toEqual({ type: 'buy', kind: 'weaver' });
  });

  it('targets the closer rival with the bank and breaks their identical factory first on hard', () => {
    const s = start(3);
    s.players[0].landmarks = ['windmill'];
    s.players[0].buildings.ranch = 2;
    for (const rival of s.players.slice(1)) {
      rival.coins = 6;
      rival.landmarks = ['windmill'];
      rival.buildings.weaver = 1;
      rival.buildings.ranch = 2;
    }
    s.players[2].landmarks.push('arch', 'observatory');
    s.phase = 'steal';
    expect(valleyEngine.chooseBotAction(s, 0, seeded(7), 'hard')).toEqual({ type: 'steal', target: 2 });
    s.phase = 'swap';
    expect(valleyEngine.chooseBotAction(s, 0, seeded(7), 'hard')).toMatchObject({ type: 'swap', target: 2, take: 'weaver' });
  });

  it('keeps a winning payout even when a reroll could yield more money', () => {
    const s = start();
    s.phase = 'adjust';
    s.dice = [1];
    s.players[0].landmarks = ['arch', 'windmill', 'bell'];
    s.players[0].coins = 19;
    s.players[0].buildings.grocery = 4;
    expect(valleyEngine.chooseBotAction(s, 0, seeded(9), 'hard')).toEqual({ type: 'keep' });
  });

  it('finish games at every table size and level', () => {
    for (const n of [2, 3, 4]) {
      for (const level of ['easy', 'normal', 'hard'] as BotLevel[]) {
        for (let g = 0; g < 4; g++) {
          const s = playOut(n, 100 + g * 7919 + n, Array(n).fill(level));
          expect(s.phase).toBe('finished');
          expect(s.winnerSeatIndex).not.toBeNull();
        }
      }
    }
  });
});
