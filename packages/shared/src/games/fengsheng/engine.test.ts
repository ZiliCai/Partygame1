import { describe, expect, it } from 'vitest';
import type { RoomSeat } from '../../types/common.js';
import { fsBeliefs } from './bot.js';
import { FS_ACTIVE_ROLES, FS_CARDS, fsCard } from './data.js';
import { fengshengEngine as E, fsCount } from './engine.js';
import type { FsAction, FsColor, FsFaction, FsFunc, FsMode, FsRoleId, FsState } from './types.js';

function mulberry(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const seats = (n: number): RoomSeat[] =>
  Array.from({ length: n }, (_, i) => ({ seatIndex: i, userId: `u${i}`, nickname: `P${i}`, avatarId: 'a', isBot: false, isHost: i === 0, ready: true, connected: true }));

const find = (func: FsFunc, color?: FsColor, mode?: FsMode, skip: number[] = []) =>
  FS_CARDS.find((c) => c.func === func && (!color || c.color === color) && (!mode || c.mode === mode) && !skip.includes(c.id))!.id;

/** A table where P0 is about to act, with chosen factions and hands. */
function table(factions: FsFaction[], hands: number[][]): FsState {
  const s = E.createInitialState(seats(factions.length), { simple: false }, mulberry(7));
  const used = new Set(hands.flat());
  s.players.forEach((p, i) => {
    p.faction = factions[i];
    p.role = 'chuzhang';
    p.roleFaceUp = true;
    p.hand = [...hands[i]];
    p.handCount = p.hand.length;
    p.intel = [];
  });
  s.deck = FS_CARDS.map((c) => c.id).filter((id) => !used.has(id));
  s.discard = [];
  s.turnIdx = 0;
  s.prompt = { kind: 'main', idx: 0 };
  s.transit = null;
  s.window = null;
  s.turnLocks = [];
  return s;
}

const act = (s: FsState, seat: number, a: FsAction) => E.applyAction(s, seat, a, mulberry(3)).state;
/** Everyone passes until the prompt is not a response window. */
function passAll(s: FsState): FsState {
  let guard = 0;
  while (s.prompt.kind === 'respond' && guard++ < 50) s = act(s, s.prompt.idx, { type: 'pass' });
  return s;
}

describe('风声 deck', () => {
  it('has the 81 standard cards', () => {
    expect(FS_CARDS).toHaveLength(81);
    const count = (f: (c: (typeof FS_CARDS)[number]) => boolean) => FS_CARDS.filter(f).length;
    expect(count((c) => c.color === 'red')).toBe(25);
    expect(count((c) => c.color === 'blue')).toBe(25);
    expect(count((c) => c.color === 'black')).toBe(31);
    expect(count((c) => c.mode === 'secret')).toBe(32);
    expect(count((c) => c.mode === 'direct')).toBe(32);
    expect(count((c) => c.mode === 'text')).toBe(17);
    expect(count((c) => c.func === 'probe')).toBe(18);
    expect(count((c) => c.func === 'counter')).toBe(14);
    // Each identity is bet on by 6 probes, one 抽二/弃一 per colour.
    for (const bet of ['red', 'blue', 'grey'] as FsFaction[]) {
      expect(count((c) => c.probe?.bet === bet)).toBe(6);
      expect(count((c) => c.probe?.bet === bet && c.probe.effect === 'draw2')).toBe(3);
    }
  });
});

describe('风声 setup', () => {
  it('deals identities by player count, 3 cards each plus the first draw', () => {
    for (const [n, want] of [
      [3, [1, 1, 1]],
      [5, [2, 2, 1]],
      [7, [3, 3, 1]],
      [9, [3, 3, 3]],
    ] as const) {
      const s = E.createInitialState(seats(n), { simple: false }, mulberry(n));
      const got = (['red', 'blue', 'grey'] as FsFaction[]).map((f) => s.players.filter((p) => p.faction === f).length);
      expect(got).toEqual(want);
      const total = s.players.reduce((sum, p) => sum + p.hand.length, 0);
      expect(total).toBe(n * 3 + 2);
      expect(s.prompt.kind).toBe('main');
    }
    const simple = E.createInitialState(seats(6), { simple: true }, mulberry(1));
    expect(simple.players.filter((p) => p.faction === 'grey')).toHaveLength(0);
  });

  it('hides hands, identities and face-down intel from other players', () => {
    const red = find('lock', 'red', 'direct');
    const s0 = table(['red', 'blue', 'grey', 'blue'], [[red], [find('counter', 'blue')], [], []]);
    const s = act(s0, 0, { type: 'send', cardId: red, target: 2 });
    const view = E.projectStateForViewer(s, 1);
    expect(view.players[0].hand).toEqual([]);
    expect(view.players[0].faction).toBeNull();
    expect(view.players[1].faction).toBe('blue');
    expect(view.deck).toEqual([]);
    expect(view.transit!.cardId).toBe(-1);
    expect(E.projectStateForViewer(s, 0).transit!.cardId).toBe(red);
  });
});

describe('风声 passing intel', () => {
  it('密电 goes round; if nobody takes it the sender must', () => {
    const card = find('intercept', 'black', 'secret');
    let s = table(['red', 'blue', 'grey'], [[card], [], []]);
    s = passAll(act(s, 0, { type: 'send', cardId: card }));
    expect(s.prompt).toEqual({ kind: 'decide', idx: 1 });
    s = passAll(act(s, 1, { type: 'decline' }));
    expect(s.prompt).toEqual({ kind: 'decide', idx: 2 });
    s = passAll(act(s, 2, { type: 'decline' }));
    expect(s.players[0].intel).toEqual([card]);
    expect(s.prompt.kind).toBe('post');
  });

  it('直达 refused goes back to the sender', () => {
    const card = find('burn', 'red', 'direct');
    let s = table(['red', 'blue', 'grey'], [[card], [], []]);
    s = passAll(act(s, 0, { type: 'send', cardId: card, target: 2 }));
    expect(s.prompt).toEqual({ kind: 'decide', idx: 2 });
    s = act(s, 2, { type: 'decline' });
    expect(s.players[0].intel).toEqual([card]);
  });

  it('锁定 forces the target to take it', () => {
    const card = find('counter', 'black', 'direct');
    const lock = find('lock', 'black');
    let s = table(['red', 'blue', 'grey'], [[card, lock], [], []]);
    s = act(s, 0, { type: 'send', cardId: card, target: 1 });
    expect(s.prompt).toEqual({ kind: 'respond', idx: 0 });
    s = act(s, 0, { type: 'play', cardId: lock, target: 1 });
    s = passAll(s);
    expect(s.players[1].intel).toEqual([card]);
  });

  it('识破 cancels, and a second 识破 restores it (后发先至)', () => {
    const card = find('counter', 'black', 'direct', []);
    const lock = find('lock', 'black');
    const c1 = find('counter', 'blue', undefined, [card]);
    const c2 = find('counter', 'red', undefined, [card, c1]);
    // P1 cancels the lock on himself; P2 cancels that.
    let s = table(['red', 'blue', 'grey'], [[card, lock], [c1], [c2]]);
    s = act(s, 0, { type: 'send', cardId: card, target: 1 });
    s = act(s, 0, { type: 'play', cardId: lock, target: 1 });
    expect(s.prompt).toEqual({ kind: 'respond', idx: 1 });
    s = act(s, 1, { type: 'play', cardId: c1 });
    expect(s.prompt).toEqual({ kind: 'respond', idx: 2 });
    s = act(s, 2, { type: 'play', cardId: c2 });
    s = passAll(s);
    expect(s.players[1].intel).toEqual([card]); // the lock stood

    // Without P2's counter the lock is cancelled and P1 may refuse.
    let t = table(['red', 'blue', 'grey'], [[card, lock], [c1], []]);
    t = act(t, 0, { type: 'send', cardId: card, target: 1 });
    t = act(t, 0, { type: 'play', cardId: lock, target: 1 });
    t = passAll(act(t, 1, { type: 'play', cardId: c1 }));
    expect(t.prompt).toEqual({ kind: 'decide', idx: 1 });
  });

  it('截获 takes the intel straight away', () => {
    const card = find('return', 'red', 'text');
    const grab = find('intercept');
    let s = table(['red', 'blue', 'grey'], [[card], [], [grab]]);
    s = act(s, 0, { type: 'send', cardId: card });
    expect(s.prompt).toEqual({ kind: 'respond', idx: 2 });
    s = passAll(act(s, 2, { type: 'play', cardId: grab }));
    expect(s.players[2].intel).toEqual([card]);
    expect(s.prompt.kind).toBe('post');
  });

  it('退回 sends 密电 the other way; 破译 lets the holder peek', () => {
    const card = find('probe', 'black');
    const peek = find('decode');
    const back = find('return');
    let s = table(['red', 'blue', 'grey', 'red'], [[card], [peek, back], [], []]);
    s = act(s, 0, { type: 'send', cardId: card });
    expect(s.transit!.step).toBe('arrive'); // nobody can act in the 传递 step
    expect(s.prompt).toEqual({ kind: 'respond', idx: 1 });
    s = act(s, 1, { type: 'play', cardId: peek });
    expect(E.projectStateForViewer(s, 1).transit!.cardId).toBe(card);
    expect(s.prompt).toEqual({ kind: 'respond', idx: 1 });
    s = passAll(act(s, 1, { type: 'play', cardId: back }));
    // Reversed: the next stop is the sender, who must take it.
    expect(s.players[0].intel).toEqual([card]);
  });
});

describe('风声 winning and dying', () => {
  it('three black intel kill; three of your colour wins for the side', () => {
    const blacks = FS_CARDS.filter((c) => c.color === 'black').slice(0, 3).map((c) => c.id);
    const card = find('burn', 'black', 'direct', blacks);
    const lock = find('lock', 'red');
    let s = table(['red', 'blue', 'grey', 'blue'], [[card, lock], [], [], []]);
    s.players[1].intel = blacks.slice(0, 2);
    s = act(s, 0, { type: 'send', cardId: card, target: 1 });
    s = passAll(act(s, 0, { type: 'play', cardId: lock, target: 1 }));
    expect(s.players[1].alive).toBe(false);
    expect(s.players[1].out).toBe('dead');
    expect(E.projectStateForViewer(s, 0).players[1].faction).toBe('blue');

    const reds = FS_CARDS.filter((c) => c.color === 'red' && c.func === 'probe').slice(0, 2).map((c) => c.id);
    const win = find('counter', 'red', 'direct');
    let w = table(['red', 'blue', 'red'], [[win], [], []]);
    w.players[2].intel = reds;
    w = passAll(act(w, 0, { type: 'send', cardId: win, target: 2 }));
    w = act(w, 2, { type: 'accept' });
    expect(w.phase).toBe('finished');
    expect(w.winnerSeatIndices.sort()).toEqual([0, 2]);
  });

  it('烧毁 removes a black intel', () => {
    const burn = find('burn');
    const black = find('intercept', 'black', undefined);
    let s = table(['red', 'blue', 'grey'], [[burn, find('counter')], [], []]);
    s.players[0].intel = [black];
    s = passAll(act(s, 0, { type: 'play', cardId: burn, target: 0, targetCard: black }));
    expect(s.players[0].intel).toEqual([]);
    expect(s.prompt.kind).toBe('main');
  });

  it('试探 makes the target answer by identity, seen only by the prober', () => {
    const probe = FS_CARDS.find((c) => c.probe?.bet === 'blue' && c.probe.effect === 'draw2')!.id;
    let s = table(['red', 'blue', 'grey'], [[probe, find('counter')], [], []]);
    s = passAll(act(s, 0, { type: 'play', cardId: probe, target: 1 }));
    expect(s.players[1].hand).toHaveLength(2);
    expect(E.projectStateForViewer(s, 0).probeNotes).toEqual([{ proberIdx: 0, targetIdx: 1, bet: 'blue', matched: true }]);
    expect(E.projectStateForViewer(s, 2).probeNotes).toEqual([]);

    const good = FS_CARDS.find((c) => c.probe?.bet === 'grey' && c.probe.effect === 'discard1')!.id;
    let t = table(['red', 'blue', 'grey'], [[good, find('counter')], [], [find('decode')]]);
    t = passAll(act(t, 0, { type: 'play', cardId: good, target: 2 }));
    expect(t.prompt).toEqual({ kind: 'probeDiscard', idx: 2 });
    t = act(t, 2, { type: 'discard', cardId: t.players[2].hand[0] });
    expect(t.players[2].hand).toHaveLength(0);
    expect(t.prompt.kind).toBe('main');
  });
});

describe('风声 bots', () => {
  it('finish games at every table size without peeking', () => {
    for (const n of [3, 4, 5, 6, 7, 8, 9]) {
      for (let g = 0; g < 6; g += 1) {
        const rng = mulberry(n * 100 + g);
        let s = E.createInitialState(seats(n), { simple: false }, rng);
        let k = 0;
        while (s.phase !== 'finished') {
          const seat = E.getCurrentTurnSeat(s)!;
          const level = (['easy', 'normal', 'hard'] as const)[seat % 3];
          const a = E.chooseBotAction(s, seat, rng, level)!;
          expect(E.getLegalActions(s, seat)).toContainEqual(a);
          s = E.applyAction(s, seat, a, rng).state;
          expect(++k).toBeLessThan(20000);
        }
        expect(s.winReason).toBeTruthy();
        for (const p of s.players) if (p.alive) expect(fsCount(p, 'black')).toBeLessThan(3);
      }
    }
  });

  it('uses a second exclusion to identify a seat and removes that faction from the other seats', () => {
    const s = table(['red', 'grey', 'red', 'blue', 'blue'], [[], [], [], [], []]);
    s.probeNotes = [
      { proberIdx: 0, targetIdx: 1, bet: 'red', matched: false },
      { proberIdx: 0, targetIdx: 1, bet: 'blue', matched: false },
    ];
    const beliefs = (seat: number) => fsBeliefs(E.projectStateForViewer(s, seat), seat, 'easy');
    expect(beliefs(0)[1].grey).toBe(1);
    expect(beliefs(0)[2].grey).toBe(0);
    expect(beliefs(2)[1].grey).toBeGreaterThan(0);
    expect(beliefs(2)[1].grey).toBeLessThan(1);
    s.probeNotes = [{ proberIdx: 0, targetIdx: 1, bet: 'grey', matched: true }];
    expect(beliefs(0)[2].grey).toBe(0);
  });

  it('weighs the direct sender’s winning bounce against taking a lethal black', () => {
    const red = find('counter', 'red');
    const s = passAll(act(table(['red', 'blue', 'grey'], [[red], [], []]), 0, { type: 'send', cardId: red, target: 1 }));
    s.probeNotes.push({ proberIdx: 1, targetIdx: 0, bet: 'red', matched: true });
    s.players[1].intel = [find('lock', 'black'), find('counter', 'black')];
    const decide = () => E.chooseBotAction(s, 1, () => 0.5, 'hard');
    expect(decide()).toEqual({ type: 'decline' });
    s.players[0].intel = [find('lock', 'red'), find('burn', 'red')];
    expect(decide()).toEqual({ type: 'accept' }); // blind: refusing could end the game
    s.transit!.seenBy.push(1);
    s.transit!.cardId = find('burn', 'black');
    expect(decide()).toEqual({ type: 'decline' }); // decoded: refusing cannot give them a third red
  });

  it('saves the return card when declining a decoded direct card has the same effect', () => {
    const black = find('lock', 'black');
    const s = act(table(['red', 'blue', 'grey'], [[black], [find('return')], []]), 0,
      { type: 'send', cardId: black, target: 1 });
    s.transit!.seenBy.push(1);
    s.probeNotes.push({ proberIdx: 1, targetIdx: 0, bet: 'red', matched: true });
    expect(s.window?.timing).toBe('arrive');
    expect(E.chooseBotAction(s, 1, () => 0, 'hard')).toEqual({ type: 'pass' });
    expect(E.chooseBotAction(passAll(s), 1, () => 0, 'hard')).toEqual({ type: 'decline' });
  });

  it('uses a new probe bet on the same target after the send, preserving the last card before it', () => {
    const probe = FS_CARDS.find((c) => c.probe?.bet === 'blue' && c.probe.effect === 'discard1')!.id;
    const s = table(['red', 'blue', 'grey', 'red', 'blue'], [[probe], [find('lock')], [], [], []]);
    s.probeNotes = [{ proberIdx: 0, targetIdx: 1, bet: 'red', matched: false }];
    const decide = () => E.chooseBotAction(s, 0, () => 0, 'hard');
    expect(decide()).toEqual({ type: 'send', cardId: probe });
    s.prompt = { kind: 'post', idx: 0 };
    expect(decide()).toEqual({ type: 'play', cardId: probe, target: 1 });
  });

  it.each(['aashi', 'laojin'] as const)('keeps a mission card in post for %s', (role) => {
    const probe = find('probe', 'red');
    const s = table(['grey', 'red', 'blue'], [[probe], [], []]);
    s.players[0].role = role;
    s.prompt = { kind: 'post', idx: 0 };
    expect(E.chooseBotAction(s, 0, () => 0, 'hard')).toEqual({ type: 'pass' });
  });

  it('evaluates post chaos with the hand left after paying the card', () => {
    const red = find('chaos', 'red'), blue = find('chaos', 'blue');
    const others = FS_CARDS.filter((c) => c.color === 'red' && c.func === 'counter').slice(0, 3).map((c) => c.id);
    const s = table(['grey', 'red', 'blue'], [[red, blue, ...others], [], []]);
    s.players[0].role = 'laogui';
    s.players[0].intel = [find('lock', 'black'), find('counter', 'black')];
    s.prompt = { kind: 'post', idx: 0 };
    expect(E.chooseBotAction(s, 0, () => 0.5, 'hard')).toEqual({ type: 'play', cardId: blue });
    s.players[0].hand = [red, ...others];
    s.players[0].handCount = s.players[0].hand.length;
    expect(E.chooseBotAction(s, 0, () => 0.5, 'hard')).toEqual({ type: 'pass' });
  });

  it.each(['xiaobai', 'laogui'] as const)('only forgoes self-burn while the death mission is active for %s', (role) => {
    const reds = FS_CARDS.filter((c) => c.func === 'counter' && c.color === 'red').slice(0, 4).map((c) => c.id);
    const burn = find('burn', 'blue');
    const s = table(['grey', 'red', 'blue'], [[burn, ...reds], [], []]);
    s.players[0].role = role;
    s.players[0].intel = [find('lock', 'black'), find('counter', 'black')];
    s.prompt = { kind: 'post', idx: 0 };
    const decide = () => E.chooseBotAction(s, 0, () => 0.5, 'hard');
    expect(decide()).toEqual({ type: 'pass' });
    if (role === 'xiaobai') s.deaths = 1;
    else {
      s.players[0].hand.pop();
      s.players[0].handCount--;
    }
    expect(decide()).toMatchObject({ type: 'play', cardId: burn, target: 0 });
  });

  it('counts only a retained lock or an existing lock when sending black to a two-black opponent', () => {
    const lock = find('lock', 'black');
    const safe = find('divert', 'red');
    const s = table(['red', 'blue', 'grey'], [[lock, safe], [], []]);
    s.probeNotes = [{ proberIdx: 0, targetIdx: 1, bet: 'blue', matched: true }];
    s.players[1].intel = [find('burn', 'black'), find('counter', 'black')];
    const decide = () => E.chooseBotAction(s, 0, () => 0.5, 'hard');
    expect(decide()).toEqual({ type: 'send', cardId: safe });
    s.turnLocks = [1];
    expect(decide()).toEqual({ type: 'send', cardId: lock, target: 1 });
    s.turnLocks = [];
    s.players[0].hand.push(find('lock', 'blue'));
    s.players[0].handCount++;
    expect(decide()).toEqual({ type: 'send', cardId: lock, target: 1 });
  });

  it('decide from the same view whatever the hidden cards are', () => {
    const card = find('intercept', 'black', 'secret');
    const other = find('intercept', 'red', 'secret');
    const mk = (c: number) => passAll(act(table(['red', 'blue', 'grey'], [[c], [], []]), 0, { type: 'send', cardId: c }));
    const a = mk(card);
    const b = mk(other);
    expect(a.prompt).toEqual({ kind: 'decide', idx: 1 });
    const pickA = E.chooseBotAction(a, 1, mulberry(5), 'hard');
    const pickB = E.chooseBotAction(b, 1, mulberry(5), 'hard');
    expect(pickA).toEqual(pickB);
    expect(fsCard(card).color).toBe('black');
  });
});

describe('风声试玩回归', () => {
  const factions: FsFaction[] = ['red', 'blue', 'grey', 'red'];
  const probe = (effect: 'draw2' | 'discard1') =>
    FS_CARDS.find((c) => c.probe?.bet === 'blue' && c.probe.effect === effect)!.id;

  it.each(['draw2', 'discard1'] as const)('试探 %s：牌面和猜中与否只给双方，照牌做的动作所有人可见', (effect) => {
    const id = probe(effect);
    const hand = find('decode');
    let s = table(factions, [[id, find('burn')], [hand], [find('counter')], []]);
    s.players[0].role = 'laogui';
    s.players[0].roleFaceUp = false;
    s = act(s, 0, { type: 'play', cardId: id, target: 1 });
    for (const v of [0, 1, 2, 3, 99, null]) {
      expect(E.projectStateForViewer(s, v).window?.stack[0].cardId).toBe(v === 0 || v === 1 ? id : -1);
    }
    s = passAll(s);
    if (effect === 'discard1') {
      expect(E.projectStateForViewer(s, null).prompt.kind).toBe('probeDiscard');
      s = act(s, 1, { type: 'discard', cardId: hand });
    }
    for (const phase of ['playing', 'finished'] as const) {
      for (const v of [0, 1, 2, 3, 99, null]) {
        const view = E.projectStateForViewer({ ...s, phase }, v);
        const party = v === 0 || v === 1;
        expect(view.aside).toEqual([]);
        expect(view.deck).toEqual([]);
        expect(view.probeNotes.length).toBe(Number(party));
        expect(view.history.some((e) => e.t === 'probeResult')).toBe(true);
        expect(view.logs.some((l) => l.text.includes('猜中'))).toBe(party);
        expect(view.logs.some((l) => l.text.includes('赌军情处'))).toBe(party);
        if (effect === 'discard1') expect(view.logs.some((l) => l.text.includes('弃了一张牌'))).toBe(true);
        else expect(view.logs.some((l) => l.text.includes('抽了 2 张牌'))).toBe(true);
        for (const [i, p] of view.players.entries()) {
          if (i === v) continue;
          expect(p.hand).toEqual([]);
          expect(p.faction).toBeNull();
          if (!p.roleFaceUp) expect(p.role).toBeNull();
        }
      }
    }
  });

  it('密电和直达只让发送者与成功破译者看，旁观和无效席号也一样', () => {
    for (const id of [find('probe'), find('lock')]) {
      const peek = find('decode');
      let s = table(factions, [[id], [peek], [], []]);
      s = act(s, 0, { type: 'send', cardId: id, target: 1 });
      expect(E.projectStateForViewer(s, 1).transit?.cardId).toBe(-1);
      s = act(s, 1, { type: 'play', cardId: peek });
      for (const v of [0, 1, 2, 3, null, 99]) {
        const view = E.projectStateForViewer(s, v);
        expect(view.transit?.cardId).toBe(v === 0 || v === 1 ? id : -1);
        expect(view.history.find((e) => e.t === 'send')?.faceUpCard).toBeNull();
        expect(view.logs.some((l) => l.text.includes('红色'))).toBe(false);
      }
    }
  });

  it('用作功能的试探即使被识破也单放；牌库只洗弃牌堆', () => {
    const id = probe('draw2'), counter = find('counter');
    let s = table(factions, [[id, find('burn')], [], [counter], []]);
    s = act(s, 0, { type: 'play', cardId: id, target: 1 });
    s = act(s, 2, { type: 'play', cardId: counter });
    expect(s.probeNotes).toEqual([]);
    expect(s.aside).toEqual([id]);
    expect(E.projectStateForViewer(s, null).discard).toEqual([counter]);
    s.deck = [];
    s.prompt = { kind: 'post', idx: 0 };
    s = act(s, 0, { type: 'pass' });
    expect(s.players[1].hand).toEqual([counter]);
    expect(s.aside).toEqual([id]);
  });

  it('文本到达也可破译，退回按反方向经过上一站', () => {
    const id = find('chaos', 'red'), peek = find('decode'), back = find('return');
    let s = table(factions, [[id], [], [peek, back], []]);
    s = act(s, 0, { type: 'send', cardId: id });
    s = act(s, 1, { type: 'decline' });
    s = act(s, 2, { type: 'play', cardId: peek });
    s = act(s, 2, { type: 'play', cardId: back });
    expect(s.transit?.dir).toBe(-1);
    expect(s.prompt).toEqual({ kind: 'decide', idx: 1 });
  });

  it.each(['decline', 'return'] as const)('直达折返（%s）也可在回程截获，回到传出者先到达再强收', (method) => {
    const id = find('lock', 'black'), grab = find('intercept'), peek = find('decode');
    let s = table(factions, [[id, peek], method === 'return' ? [find('return')] : [], [grab], []]);
    s = act(s, 0, { type: 'send', cardId: id, target: 1 });
    s = act(s, 2, { type: 'pass' });
    s = method === 'return' ? act(s, 1, { type: 'play', cardId: find('return') }) : act(s, 1, { type: 'decline' });
    expect(s.prompt).toEqual({ kind: 'respond', idx: 2 });
    expect(act(s, 2, { type: 'play', cardId: grab }).players[2].intel).toEqual([id]);
    s = act(s, 2, { type: 'pass' });
    expect(s.transit?.step).toBe('arrive');
    expect(s.prompt.idx).toBe(0);
    expect(passAll(s).players[0].intel).toEqual([id]);
  });

  it('牌栈未空时也能烧毁，进入决定后不能补烧', () => {
    const burn = find('burn'), black = find('intercept', 'black');
    const id = probe('draw2');
    let s = table(factions, [[id, find('lock')], [burn], [], []]);
    s.players[1].intel = [black];
    s = act(s, 0, { type: 'play', cardId: id, target: 1 });
    s = act(s, 1, { type: 'play', cardId: burn, target: 1, targetCard: black });
    expect(s.players[1].intel).toEqual([]);
    expect(s.probeNotes).toHaveLength(1);
    const other = table(factions, [[find('lock')], [burn], [], []]);
    other.players[1].intel = [black];
    const decided = passAll(act(other, 0, { type: 'send', cardId: find('lock'), target: 1 }));
    expect(E.getLegalActions(decided, 1)).toEqual([{ type: 'accept' }, { type: 'decline' }]);
    expect(() => act(decided, 1, { type: 'play', cardId: burn, target: 1, targetCard: black })).toThrow();
  });

  it('后截获先获得；即使当场获胜，较早宣言的截获也有去处', () => {
    const id = find('return', 'red'), grab1 = find('intercept'), grab2 = find('intercept', 'black');
    let s = table(factions, [[id], [grab1], [], [grab2]]);
    s.players[3].intel = [probe('draw2'), probe('discard1')];
    s = act(s, 0, { type: 'send', cardId: id });
    s = act(s, 1, { type: 'play', cardId: grab1 });
    s = act(s, 3, { type: 'play', cardId: grab2 });
    expect(s.phase).toBe('finished');
    expect(s.players[1].intel).toEqual([]);
    expect(s.players[3].intel).toContain(id);
    expect(s.discard).toEqual([grab2, grab1]);
  });

  it('真伪莫辨从自己起算，即时胜利后未选的盖牌保持隐藏', () => {
    const chaos = find('chaos'), reds = FS_CARDS.filter((c) => c.color === 'red' && c.func !== 'chaos').slice(0, 6).map((c) => c.id);
    let s = table(factions, [[chaos], [], [], []]);
    s.players[0].intel = reds.splice(0, 2);
    s.deck = [...reds];
    s = act(s, 0, { type: 'play', cardId: chaos });
    expect(s.phase).toBe('finished');
    expect(s.players[0].intel.length).toBe(3);
    expect(s.players.slice(1).every((p) => p.intel.length === 0)).toBe(true);
    expect(s.deck.length).toBe(3);
    expect(E.projectStateForViewer(s, null).deck).toEqual([]);
  });

  it('无法传情报只公开身份，不翻潜伏角色，不增加死亡数', () => {
    const id = probe('draw2');
    let s = table(factions, [[id], [], [], []]);
    s.players[0].role = 'laogui';
    s.players[0].roleFaceUp = false;
    s = act(s, 0, { type: 'play', cardId: id, target: 1 });
    const view = E.projectStateForViewer(s, null);
    expect(view.players[0]).toMatchObject({ out: 'lost', faction: 'red', role: null, roleFaceUp: false });
    expect(s.deaths).toBe(0);
  });
});

describe('风声规则边界', () => {
  const factions: FsFaction[] = ['red', 'blue', 'grey', 'red'];

  it('锁定能指定任一存活者，后出牌阶段也可使用，到下个回合清空', () => {
    const id = find('counter'), lock = find('lock');
    let s = table(factions, [[id, lock], [], [], []]);
    const legalLocks = (v: FsState) => E.getLegalActions(v, 0).filter((a) => a.type === 'play' && a.cardId === lock);
    expect(legalLocks(s)).toHaveLength(4);
    s = act(s, 0, { type: 'send', cardId: id, target: 1 });
    expect(legalLocks(s)).toHaveLength(4);
    s = passAll(s);
    s = act(s, 1, { type: 'accept' });
    expect(legalLocks(s)).toHaveLength(4);
    s = act(s, 0, { type: 'play', cardId: lock, target: 0 });
    expect(s.turnLocks).toEqual([0]);
    expect(act(s, 0, { type: 'pass' }).turnLocks).toEqual([]);
  });

  it('先调离自己再被锁定，锁定取消跳过并优先强收', () => {
    const id = find('counter'), lock = find('lock'), divert = find('divert'), back = find('return');
    let s = table(factions, [[id, lock], [divert, back], [], []]);
    s = act(s, 0, { type: 'send', cardId: id, target: 1 });
    s = act(s, 0, { type: 'pass' });
    expect(E.getLegalActions(s, 1)).not.toContainEqual({ type: 'play', cardId: divert, target: 0 });
    s = act(s, 1, { type: 'play', cardId: divert, target: 1 });
    expect(s.transit?.skipped).toEqual([1]);
    s = act(s, 0, { type: 'play', cardId: lock, target: 1 });
    expect(s.players[1].intel).toEqual([id]);
    expect(s.players[1].hand).toContain(back);
  });

  it('传递窗口从回合玩家起，已死与无可用牌座位跳过，跨过末座再到首座', () => {
    const id = find('return'), grab = find('intercept'), divert = find('divert');
    let s = table(factions, [[grab], [], [id, divert], []]);
    s.players[3].alive = false;
    s.turnIdx = 2;
    s.prompt = { kind: 'main', idx: 2 };
    s = act(s, 2, { type: 'send', cardId: id });
    expect(s.prompt.idx).toBe(2);
    s = act(s, 2, { type: 'pass' });
    expect(s.prompt).toEqual({ kind: 'respond', idx: 0 });
  });

  it('18 种试探在各身份和颜色下的面值唯一，未猜中执行对应宣称，匹配但空手只宣告', () => {
    for (const bet of ['red', 'blue', 'grey'] as const)
      for (const color of ['red', 'blue', 'black'] as const)
        for (const effect of ['draw2', 'discard1'] as const) {
          const cards = FS_CARDS.filter((c) => c.color === color && c.probe?.bet === bet && c.probe.effect === effect);
          expect(cards).toHaveLength(1);
          expect(cards[0].mode).toBe('secret');
          let s = table(factions, [[cards[0].id, find('burn')], [], [], []]);
          s = act(s, 0, { type: 'play', cardId: cards[0].id, target: 1 });
          const party = E.projectStateForViewer(s, 1);
          const outcome = bet === 'blue' ? effect : effect === 'draw2' ? 'spy' : 'good';
          expect(party.history).toContainEqual({ t: 'probeResult', by: 0, target: 1, shown: outcome });
          expect(party.players[1].hand.length).toBe(outcome === 'draw2' ? 2 : 0);
          if (outcome === 'spy' || outcome === 'good') {
            const word = outcome === 'spy' ? '其实我是卧底' : '我是一个好人';
            expect(party.logs.some((l) => l.text.includes(word))).toBe(true);
            // The declaration is spoken aloud: everyone hears it.
            expect(E.projectStateForViewer(s, 2).logs.some((l) => l.text.includes(word))).toBe(true);
          }
          expect(s.prompt.kind).toBe('main');
        }
  });

  it('真伪莫辨被识破，整张无效', () => {
    const chaos = find('chaos'), counter = find('counter');
    let s = table(factions, [[chaos, find('burn')], [counter], [], []]);
    const deck = [...s.deck];
    s = act(s, 0, { type: 'play', cardId: chaos });
    s = act(s, 1, { type: 'play', cardId: counter });
    expect(s.deck).toEqual(deck);
    expect(s.players.every((p) => p.intel.length === 0)).toBe(true);
  });

  it('只剩一人由此人单独获胜，单阵营无人存活时其他阵营仍继续', () => {
    const card = find('probe', 'black'), lock = find('lock');
    const s = table(factions, [[card, lock], [], [], []]);
    s.players[1].intel = FS_CARDS.filter((c) => c.color === 'black' && c.id !== card).slice(0, 2).map((c) => c.id);
    const kill = (v: FsState) => {
      let r = act(v, 0, { type: 'send', cardId: card });
      r = act(r, 0, { type: 'play', cardId: lock, target: 1 });
      return passAll(r);
    };
    expect(kill(s).phase).toBe('playing');
    s.players[2].alive = s.players[3].alive = false;
    const last = kill(s);
    expect(last.winnerSeatIndices).toEqual([0]);
    expect(last.winReason).toContain('只剩');
  });
});

describe('风声任务与配件核对', () => {
  const colorIds = (color: FsColor, n: number) => FS_CARDS.filter((c) => c.color === color).slice(0, n).map((c) => c.id);
  it('功能×颜色×传法与配件表一致，角色池排除两张性别任务', () => {
    const spec: [FsFunc, FsMode, number, number, number][] = [
      ['intercept','secret',1,1,6], ['return','text',3,3,2], ['counter','direct',5,5,4],
      ['probe','secret',6,6,6], ['decode','secret',2,2,2], ['burn','direct',2,2,2],
      ['chaos','text',1,1,1], ['lock','direct',3,3,6], ['divert','text',2,2,2],
    ];
    for (const [func, mode, ...counts] of spec) {
      for (const [i, color] of (['red', 'blue', 'black'] as const).entries())
        expect(FS_CARDS.filter((c) => c.func === func && c.mode === mode && c.color === color)).toHaveLength(counts[i]);
    }
    expect(FS_ACTIVE_ROLES).toHaveLength(16);
    expect(FS_ACTIVE_ROLES).not.toContain('mengmian');
    expect(FS_ACTIVE_ROLES).not.toContain('dameinv');
  });

  it('常规 3–9 人及两种简易配置', () => {
    const standard = [[1,1,1],[1,1,2],[2,2,1],[2,2,2],[3,3,1],[3,3,2],[3,3,3]];
    for (const [offset, want] of standard.entries()) {
      for (const simple of [false, true]) {
        const n = offset + 3, s = E.createInitialState(seats(n), { simple }, mulberry(n));
        expect((['red','blue','grey'] as const).map((f) => s.players.filter((p) => p.faction === f).length))
          .toEqual(simple && (n === 4 || n === 6) ? [n / 2, n / 2, 0] : want);
      }
    }
  });

  it.each([
    ['yidianyuan', 'blue', 3], ['emeifeng', 'blue', 3], ['laoqiang', 'red', 3], ['chuzhang', 'red', 3],
    ['qibai', 'red', 5], ['liujie', 'blue', 6],
  ] as const)('%s 收到阈值那一张才获胜', (role, color, target) => {
    const cards = colorIds(color, target), id = cards.pop()!;
    let s = table(['red', 'grey', 'blue'], [[id], [], []]);
    s.players[1].role = role;
    s.players[1].intel = cards;
    s = passAll(act(s, 0, { type: 'send', cardId: id, target: 1 }));
    expect(s.phase).toBe('playing');
    expect(act(s, 1, { type: 'accept' }).winnerSeatIndices).toEqual([1]);
  });

  it.each(['laojin', 'aashi'] as const)('%s 抽牌后立即满足手牌任务', (role) => {
    const red = colorIds('red', 8), blue = colorIds('blue', 4);
    const hand = role === 'laojin' ? [...red.slice(0, 3), blue[0]] : red;
    let s = table(['red', 'grey', 'blue'], [[], hand, []]);
    s.players[1].role = role;
    s.deck = blue.slice(1, 3);
    s.prompt = { kind: 'post', idx: 0 };
    s = act(s, 0, { type: 'pass' });
    expect(s.winnerSeatIndices).toEqual([1]);
  });

  it.each([
    ['shanling', 'red'], ['daofeng', 'red'], ['heimeigui', 'blue'], ['xiaomage', 'blue'], ['xiaobai', 'red'],
  ] as const)('%s 在指定阵营最后一人死亡时获胜', (role, victim) => {
    const id = find('lock', 'black');
    let s = table([victim === 'red' ? 'blue' : 'red', victim, 'grey'], [[id], [], []]);
    s.players[2].role = role;
    s.players[1].intel = colorIds('black', 2);
    s = act(s, 0, { type: 'send', cardId: id, target: 1 });
    expect(act(s, 1, { type: 'accept' }).winnerSeatIndices).toEqual([2]);
  });

  it('贝雷帽在恰剩二人时获胜', () => {
    const id = find('lock', 'black');
    let s = table(['red', 'blue', 'grey'], [[id], [], []]);
    s.players[2].role = 'beileimao';
    s.players[1].intel = colorIds('black', 2);
    s = act(s, 0, { type: 'send', cardId: id, target: 1 });
    expect(act(s, 1, { type: 'accept' }).winnerSeatIndices).toEqual([2]);
  });

  it('老鬼死亡看弃牌前的四红，小白只在首死触发', () => {
    const id = find('lock', 'black');
    function die(role: FsRoleId, reds: number, deaths: number) {
      let s = table(['red', 'grey', 'blue', 'red'], [[id], colorIds('red', reds), [], []]);
      s.players[1].role = role;
      s.players[1].intel = colorIds('black', 2);
      s.deaths = deaths;
      s = passAll(act(s, 0, { type: 'send', cardId: id, target: 1 }));
      return act(s, 1, { type: 'accept' });
    }
    expect(die('laogui', 4, 0).winnerSeatIndices).toEqual([1]);
    expect(die('laogui', 3, 0).phase).toBe('playing');
    expect(die('xiaobai', 0, 0).winnerSeatIndices).toEqual([1]);
    expect(die('xiaobai', 0, 1).phase).toBe('playing');
  });

  it('职业杀手须造成第二次或以后的他人死亡，自杀不算', () => {
    const id = find('lock', 'black');
    function kill(prior: boolean, suicide: boolean) {
      let s = table(['grey', 'red', 'blue', 'red'], [[id], [], [], []]);
      s.players[0].role = 'shashou';
      if (prior) {
        s.deaths = 1;
        Object.assign(s.players[3], { alive: false, out: 'dead', deathOrder: 1 });
      }
      s.players[suicide ? 0 : 1].intel = colorIds('black', 2);
      s = act(s, 0, { type: 'send', cardId: id, target: 1 });
      return act(s, 1, { type: suicide ? 'decline' : 'accept' });
    }
    expect(kill(true, false).winnerSeatIndices).toEqual([0]);
    expect(kill(false, false).phase).toBe('playing');
    expect(kill(true, true).phase).toBe('playing');
  });
});

describe('风声传递路线的边界', () => {
  it('多人锁定按到达顺序强收；被调离的人仍可抢在锁定者前截获', () => {
    const id = find('return', 'red'), grab = find('intercept'), divert = find('divert');
    let s = table(['red', 'blue', 'grey', 'red'], [[id], [divert], [], [grab]]);
    s.turnLocks = [2, 1];
    s = act(s, 0, { type: 'send', cardId: id });
    expect(E.getLegalActions(s, 1)).not.toContainEqual({ type: 'play', cardId: divert, target: 2 });
    s = act(s, 1, { type: 'play', cardId: divert, target: 3 });
    s = act(s, 3, { type: 'pass' }); // let the diversion resolve first
    expect(s.transit?.skipped).toEqual([3]);
    expect(passAll(s).players[1].intel).toEqual([id]);
    expect(act(s, 3, { type: 'play', cardId: grab }).players[3].intel).toEqual([id]);
  });

  it('途中传出者已死且无人接收，弃情报并进入下一名存活者的回合', () => {
    const id = find('decode', 'black');
    let s = table(['red', 'blue', 'grey', 'red'], [[id], [], [], []]);
    s = act(s, 0, { type: 'send', cardId: id });
    // v0 has no character skill that kills the sender in transit. Exercise the return boundary directly.
    Object.assign(s.players[0], { alive: false, out: 'dead', deathOrder: 1 });
    s.deaths = 1;
    for (const i of [1, 2, 3]) s = act(s, i, { type: 'decline' });
    expect(s.discard).toContain(id);
    expect(s.transit).toBeNull();
    expect(s.prompt).toEqual({ kind: 'main', idx: 1 });
  });
});
