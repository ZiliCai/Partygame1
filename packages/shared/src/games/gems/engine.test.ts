import { describe, expect, it } from 'vitest';
import normalGames from './__fixtures__/normal-games.json' with { type: 'json' };
import type { RoomSeat } from '../../types/common.js';
import { ALL_CARDS, ALL_PATRONS, CARD_BY_ID, GEM_COLORS, sceneOf } from './data.js';
import { bonusesOf, gemsEngine, isHiddenCard, tokenTotal, turnsToAfford } from './engine.js';
import type { GemCard, GemsState } from './types.js';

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

/** A game where seat 0 moves first (the real first player is random). */
function start(n = 2): GemsState {
  const s = gemsEngine.createInitialState(seats(n), { targetScore: 15 }, seeded(7));
  return { ...s, currentTurnIdx: 0, startTurnIdx: 0 };
}

describe('宝石工坊 data', () => {
  it('has an original 35/25/15 deck with balanced colors and 8 patrons', () => {
    expect(ALL_CARDS[1]).toHaveLength(35);
    expect(ALL_CARDS[2]).toHaveLength(25);
    expect(ALL_CARDS[3]).toHaveLength(15);
    for (const tier of [1, 2, 3] as const) {
      for (const c of GEM_COLORS) {
        expect(ALL_CARDS[tier].filter((card) => card.bonus === c)).toHaveLength(ALL_CARDS[tier].length / 5);
      }
    }
    expect(ALL_PATRONS).toHaveLength(8);
    // Two-color patrons ask 4+3, three-color ones 3+3+3
    for (const p of ALL_PATRONS) {
      const req = Object.values(p.requires).sort();
      expect(req).toEqual(req.length === 2 ? [3, 4] : [3, 3, 3]);
    }
    expect(new Set(Object.keys(CARD_BY_ID)).size).toBe(75);
    // Every card has its own painting and name
    const all = Object.values(CARD_BY_ID);
    expect(new Set(all.map((c) => sceneOf(c).image)).size).toBe(75);
    expect(new Set(all.map((c) => sceneOf(c).name)).size).toBe(75);
  });

  it('sets up bank, market and patrons by player count', () => {
    const s2 = start(2);
    expect(s2.bank.ruby).toBe(4);
    expect(s2.bank.gold).toBe(5);
    expect(s2.patrons).toHaveLength(3);
    expect(s2.market[1]).toHaveLength(4);
    expect(s2.deckCounts[1]).toBe(31);
    const s4 = start(4);
    expect(s4.bank.jade).toBe(7);
    expect(s4.patrons).toHaveLength(5);
  });
});

describe('宝石工坊 rules', () => {
  it('takes 3 different or 2 of the same (only when 4+ are left)', () => {
    let s = start(2);
    s = gemsEngine.applyAction(s, 0, { type: 'take', colors: ['ruby', 'amber', 'jade'] }).state;
    expect(s.players[0].tokens.ruby).toBe(1);
    expect(s.bank.ruby).toBe(3);
    expect(s.currentTurnIdx).toBe(1);

    // Ruby now has 3 left: taking 2 rubies is not allowed
    expect(() => gemsEngine.applyAction(s, 1, { type: 'take', colors: ['ruby', 'ruby'] })).toThrow();
    s = gemsEngine.applyAction(s, 1, { type: 'take', colors: ['sapphire', 'sapphire'] }).state;
    expect(s.players[1].tokens.sapphire).toBe(2);

    // Two different only is not allowed while 3+ colors are available
    expect(() => gemsEngine.applyAction(s, 0, { type: 'take', colors: ['ruby', 'amber'] })).toThrow();
  });

  it('builds with workshop discounts and gold as a wildcard', () => {
    let s = start(2);
    const card: GemCard = { id: 'test', tier: 1, bonus: 'ruby', points: 1, cost: { jade: 3, amethyst: 1 } };
    s.market[1][0] = card;
    const p = s.players[0];
    p.built = [{ id: 'b1', tier: 1, bonus: 'jade', points: 0, cost: {} }];
    p.tokens.jade = 1;
    p.tokens.gold = 2;
    s = gemsEngine.applyAction(s, 0, { type: 'build', cardId: 'test' }).state;
    const after = s.players[0];
    expect(after.built.map((c) => c.id)).toContain('test');
    expect(after.tokens.jade).toBe(0);
    expect(after.tokens.gold).toBe(0); // 1 jade missing + 1 amethyst missing -> 2 gold
    expect(after.points).toBe(1);
    expect(s.market[1][0]?.id).not.toBe('test'); // refilled from the deck
  });

  it('reserves (max 3) for a gold, and hides blind reserves from others', () => {
    let s = start(2);
    s = gemsEngine.applyAction(s, 0, { type: 'reserveDeck', tier: 2 }).state;
    expect(s.players[0].reserved).toHaveLength(1);
    expect(s.players[0].tokens.gold).toBe(1);
    expect(s.deckCounts[2]).toBe(20);

    const forOpponent = gemsEngine.projectStateForViewer(s, 1);
    const hidden = forOpponent.players[0].reserved[0];
    expect(isHiddenCard(hidden)).toBe(true);
    expect(hidden.id.startsWith('hidden-')).toBe(true);
    expect(CARD_BY_ID[hidden.id]).toBeUndefined();
    expect(forOpponent.lastMove?.cardId).toBeUndefined();
    expect(forOpponent.decks[1]).toHaveLength(0);
    const forSelf = gemsEngine.projectStateForViewer(s, 0);
    expect(isHiddenCard(forSelf.players[0].reserved[0])).toBe(false);

    s.players[0].reserved.push(s.market[1][0]!, s.market[1][1]!);
    s.currentTurnIdx = 0;
    expect(gemsEngine.getLegalActions(s, 0).some((a) => a.type === 'reserve')).toBe(false);
  });

  it('makes the player return tokens above 10 before the turn ends', () => {
    let s = start(2);
    s.players[0].tokens = { ruby: 3, amber: 3, jade: 3, sapphire: 0, amethyst: 0, gold: 0 };
    s = gemsEngine.applyAction(s, 0, { type: 'take', colors: ['jade', 'sapphire', 'amethyst'] }).state;
    expect(s.phase).toBe('discard');
    expect(s.currentTurnIdx).toBe(0);
    expect(() => gemsEngine.applyAction(s, 0, { type: 'take', colors: ['ruby', 'amber', 'jade'] })).toThrow();
    s = gemsEngine.applyAction(s, 0, { type: 'discard', color: 'ruby' }).state;
    expect(s.phase).toBe('discard');
    s = gemsEngine.applyAction(s, 0, { type: 'discard', color: 'ruby' }).state;
    expect(tokenTotal(s.players[0].tokens)).toBe(10);
    expect(s.phase).toBe('action');
    expect(s.currentTurnIdx).toBe(1);
  });

  it('a patron visits once workshops cover the requirement', () => {
    let s = start(2);
    const patron = ALL_PATRONS[0]; // ruby 3 + amber 4
    s.patrons = [patron];
    const filler = (bonus: 'ruby' | 'amber', i: number): GemCard => ({ id: `${bonus}${i}`, tier: 1, bonus, points: 0, cost: {} });
    s.players[0].built = [0, 1, 2, 3].map((i) => filler('ruby', i)).concat([0, 1, 2].map((i) => filler('amber', i)));
    s.market[1][0] = { id: 'last', tier: 1, bonus: 'amber', points: 0, cost: {} };
    s = gemsEngine.applyAction(s, 0, { type: 'build', cardId: 'last' }).state;
    expect(bonusesOf(s.players[0]).amber).toBe(4);
    expect(s.players[0].patrons.map((p) => p.id)).toEqual([patron.id]);
    expect(s.players[0].points).toBe(3);
    expect(s.patrons).toHaveLength(0);
  });

  it('finishes the round after someone reaches the target', () => {
    let s = gemsEngine.createInitialState(seats(3), { targetScore: 12 }, seeded(3));
    s.startTurnIdx = 0;
    s.currentTurnIdx = 1;
    s.players[1].built = [{ id: 'big', tier: 3, bonus: 'ruby', points: 11, cost: {} }];
    s.players[1].points = 11;
    s.market[1][0] = { id: 'one', tier: 1, bonus: 'ruby', points: 1, cost: {} };
    s = gemsEngine.applyAction(s, 1, { type: 'build', cardId: 'one' }).state;
    expect(s.finalRound).toBe(true);
    expect(s.phase).toBe('action');
    expect(s.currentTurnIdx).toBe(2);
    const out = gemsEngine.applyAction(s, 2, { type: 'take', colors: ['ruby', 'amber', 'jade'] });
    expect(out.finished).toBe(true);
    expect(out.state.winnerSeatIndex).toBe(1);
  });

  it('estimates turns with the real take rules', () => {
    const s = start(4); // 7 of each color in the bank
    const me = s.players[0];
    const single: GemCard = { id: 'x', tier: 3, bonus: 'ruby', points: 4, cost: { amethyst: 6 } };
    expect(turnsToAfford(s, me, single)).toBe(3); // 2 a turn while the bank has 4+
    s.bank.amethyst = 3;
    expect(turnsToAfford(s, me, single)).toBeGreaterThan(6); // 1 a turn, and the bank is short
    const spread: GemCard = { id: 'y', tier: 1, bonus: 'ruby', points: 0, cost: { ruby: 1, amber: 1, jade: 1 } };
    expect(turnsToAfford(s, me, spread)).toBe(1);
    const tooBig: GemCard = { id: 'z', tier: 3, bonus: 'ruby', points: 3, cost: { ruby: 3, amber: 3, jade: 5, sapphire: 3 } };
    expect(turnsToAfford(s, me, tooBig)).toBe(Infinity); // 14 tokens can't be held at once
  });

  it('bots open with a random take', () => {
    const firsts = new Set<string>();
    for (let g = 0; g < 20; g++) {
      const s = start(4);
      const a = gemsEngine.chooseBotAction(s, 0, seeded(500 + g * 1_000_003));
      expect(a?.type).toBe('take');
      firsts.add(JSON.stringify(a));
    }
    expect(firsts.size).toBeGreaterThan(3);
  });

  it('records the last build and makes bots buy on a stalled table', () => {
    let s = start(2);
    s.market[1][0] = { id: 'free', tier: 1, bonus: 'ruby', points: 0, cost: {} };
    s = gemsEngine.applyAction(s, 0, { type: 'build', cardId: 'free' }).state;
    expect(s.lastBuildTurn).toBe(1);

    // Six turns without a purchase: a bot with an affordable card buys it
    s.turnCount = 8;
    s.players[1].tokens.ruby = 1;
    s.players[1].tokens.amber = 1;
    s.players[1].built = [0, 1, 2, 3].map((i) => ({ id: `f${i}`, tier: 1 as const, bonus: 'jade' as const, points: 0, cost: {} }));
    s.market[1][1] = { id: 'cheap', tier: 1, bonus: 'jade', points: 0, cost: { ruby: 1 } };
    const a = gemsEngine.chooseBotAction(s, 1, seeded(1));
    expect(a?.type).toBe('build');
  });

  it('picks a random first player and gives everyone the same number of turns', () => {
    const starters = new Set<number>();
    for (let g = 0; g < 40; g++) {
      const s = gemsEngine.createInitialState(seats(4), { targetScore: 15 }, seeded(g * 1_000_003 + 11));
      expect(s.startTurnIdx).toBe(s.currentTurnIdx);
      expect(s.logs[0].text).toContain(s.players[s.currentTurnIdx].nickname);
      starters.add(s.currentTurnIdx);
    }
    expect(starters.size).toBe(4);

    // Seat 2 started; seat 3 reaches the target, so seats 0 and 1 still play, then it ends
    let s = gemsEngine.createInitialState(seats(4), { targetScore: 12 }, seeded(5));
    s.startTurnIdx = 2;
    s.currentTurnIdx = 3;
    s.players[3].built = [{ id: 'big', tier: 3, bonus: 'ruby', points: 11, cost: {} }];
    s.players[3].points = 11;
    s.market[1][0] = { id: 'one', tier: 1, bonus: 'ruby', points: 1, cost: {} };
    s = gemsEngine.applyAction(s, 3, { type: 'build', cardId: 'one' }).state;
    expect(s.finalRound).toBe(true);
    expect(s.currentTurnIdx).toBe(0);
    s = gemsEngine.applyAction(s, 0, { type: 'take', colors: ['ruby', 'amber', 'jade'] }).state;
    expect(s.phase).toBe('action');
    const out = gemsEngine.applyAction(s, 1, { type: 'take', colors: ['ruby', 'amber', 'jade'] });
    expect(out.finished).toBe(true);
    expect(out.state.winnerSeatIndex).toBe(3);
  });

  it.each([2, 3, 4])('bots finish full %i-player games', (n) => {
    for (let g = 0; g < 6; g++) {
      const rng = seeded(100 + g * 31 + n);
      let s = gemsEngine.createInitialState(seats(n), { targetScore: 15 }, rng);
      let steps = 0;
      while (s.phase !== 'finished' && steps < 3000) {
        const seat = gemsEngine.getCurrentTurnSeat(s)!;
        const action = gemsEngine.chooseBotAction(s, seat, rng);
        expect(action).not.toBeNull();
        s = gemsEngine.applyAction(s, seat, action!, rng).state;
        steps++;
        // Token conservation
        for (const c of [...GEM_COLORS, 'gold'] as const) {
          const total = s.bank[c] + s.players.reduce((sum, p) => sum + p.tokens[c], 0);
          expect(total).toBe(c === 'gold' ? 5 : n === 2 ? 4 : n === 3 ? 5 : 7);
        }
      }
      expect(s.phase).toBe('finished');
      const result = gemsEngine.extractMatchResult(s);
      expect(result.participants[0].score).toBeGreaterThanOrEqual(15);
    }
  });
});

describe('宝石工坊 bot levels', () => {
  it.each(normalGames)('replays every normal action ($players players, seed $seed)', (game) => {
    for (const level of ['normal', undefined] as const) {
      const rng = seeded(game.seed);
      let state = gemsEngine.createInitialState(seats(game.players), { targetScore: 15 }, rng);
      for (const expected of game.actions) {
        const seat = gemsEngine.getCurrentTurnSeat(state)!;
        const action = gemsEngine.chooseBotAction(state, seat, rng, level);
        expect(action).toEqual(expected);
        state = gemsEngine.applyAction(state, seat, action!, rng).state;
      }
      expect(state.phase).toBe('finished');
      expect(state.winnerSeatIndex).toBe(game.winner);
    }
  });

  it.each(['easy', 'normal', 'hard'] as const)('%s ignores deck order and opposing blind cards independently', (level) => {
    let state = start(3);
    state = gemsEngine.applyAction(state, 0, { type: 'reserveDeck', tier: 2 }).state;
    state.players[1].tokens.jade = 2;
    const reversed = structuredClone(state);
    for (const deck of Object.values(reversed.decks)) deck.reverse();
    const replaced = structuredClone(state);
    const substitute = replaced.decks[2][0];
    replaced.players[0].reserved[0] = { ...substitute, blind: true };
    replaced.lastMove!.cardId = substitute.id;
    for (const phase of ['action', 'discard'] as const) {
      for (const variant of [state, reversed, replaced]) {
        variant.phase = phase;
        if (phase === 'discard') variant.players[1].tokens = { ruby: 3, amber: 2, jade: 3, sapphire: 1, amethyst: 1, gold: 1 };
      }
      for (const seed of [17, 871, 19123]) {
        const decide = (s: GemsState) => gemsEngine.chooseBotAction(s, 1, seeded(seed), level);
        const action = decide(state);
        expect(gemsEngine.getLegalActions(state, 1)).toContainEqual(action);
        expect(decide(reversed)).toEqual(action);
        expect(decide(replaced)).toEqual(action);
      }
    }
  });

  it('takes a winning patron over a higher face value and denies an imminent opposing win', () => {
    const s = start(2);
    const p = s.players[0];
    p.points = 12;
    p.built = Array.from({ length: 6 }, (_, i) => ({
      id: String(i), bonus: i < 3 ? 'ruby' : 'amber', points: 2, tier: 2,
      cost: {},
    }));
    s.patrons = [ALL_PATRONS[0]];
    const patronCard: GemCard = { id: 'patron', bonus: 'amber', tier: 1, points: 0, cost: {} };
    const two: GemCard = { id: 'two', bonus: 'jade', tier: 2, points: 2, cost: {} };
    s.market = { 1: [patronCard], 2: [two], 3: [] };
    expect(gemsEngine.chooseBotAction(s, 0, seeded(1), 'hard')).toEqual({ type: 'build', cardId: 'patron' });

    const block = start(2);
    const rival = block.players[1];
    rival.tokens.jade = 3;
    rival.points = 12;
    const threat: GemCard = { id: 'threat', bonus: 'jade', tier: 3, points: 3, cost: { jade: 3 } };
    block.market = { 1: [], 2: [], 3: [threat] };
    expect(gemsEngine.chooseBotAction(block, 0, seeded(1), 'hard')).toEqual({ type: 'reserve', cardId: 'threat' });
  });
});

it('preserves the fewest-cards tiebreak on the last move when a purchase scores nothing', () => {
  const s = start(2);
  s.startTurnIdx = 1;
  s.finalRound = true;
  s.patrons = [];
  s.players.forEach((player, i) => {
    player.built = Array.from({ length: 3 }, (_, j) => ({
      id: `score-${i}-${j}`, bonus: 'jade', tier: 3, points: 5, cost: {},
    }));
    player.points = 15;
  });
  s.market = { 1: [{ id: 'free', bonus: 'ruby', tier: 1, points: 0, cost: {} }], 2: [], 3: [] };
  const action = gemsEngine.chooseBotAction(s, 0, seeded(7), 'hard')!;
  const end = gemsEngine.applyAction(s, 0, action);
  expect(end.finished).toBe(true);
  expect(end.state.winnerSeatIndex).toBe(0);
});
