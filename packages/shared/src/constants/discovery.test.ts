import { describe, it, expect } from 'vitest';
import { GAME_CATALOG } from './catalog.js';
import { GUIDES, MOODS, canPractice, recommendations, type Mood } from './discovery.js';
import { awardsFor, emptyReport, PARTY_CAPACITY, type PartyPlayer } from '../types/party.js';

describe('lobby filters and guides', () => {
  it('has a playable recommendation for each table size', () => {
    for (let count = 1; count <= PARTY_CAPACITY; count++) {
      const list = recommendations({ count });
      expect(list.length).toBeGreaterThan(0);
      expect(list.every((g) => g.minPlayers <= count && g.maxPlayers >= count)).toBe(true);
    }
    expect(canPractice('draw')).toBe(false);
  });
  it('keeps intros complete and recommended sizes in bounds', () => {
    for (const game of GAME_CATALOG) {
      const guide = GUIDES[game.id];
      expect(guide.steps).toHaveLength(3);
      expect([...guide.steps, guide.hint].every((s) => s.trim().length > 0)).toBe(true);
      expect(
        guide.best
          .split('–')
          .map(Number)
          .every((n) => game.minPlayers <= n && n <= game.maxPlayers),
      ).toBe(true);
    }
  });
  it('uses the displayed star rating and respects seat limits for every exact difficulty', () => {
    for (const difficulty of [1, 2, 3, 4, 5] as const) {
      const titles = recommendations({ difficulty });
      expect(titles.length).toBeGreaterThan(0);
      expect(titles.every((g) => GUIDES[g.id].difficulty === difficulty)).toBe(true);
      const atTable = recommendations({ difficulty, count: 3 });
      expect(new Set(atTable)).toEqual(new Set(titles.filter((g) => g.minPlayers <= 3 && g.maxPlayers >= 3)));
    }
  });
  it('only offers open games matching all active filters, without sorting the catalog in place', () => {
    const initial = GAME_CATALOG.map((g) => g.id);
    for (const mood of Object.keys(MOODS) as Mood[]) {
      const list = recommendations({ mood });
      expect(list.length).toBeGreaterThan(0);
      expect(list.every((g) => GUIDES[g.id].moods.includes(mood))).toBe(true);
    }
    const list = recommendations({ count: 4, beginner: true, minutes: 30, disabled: ['gems'] });
    expect(list.length).toBeGreaterThan(0);
    expect(
      list.every((g) => GUIDES[g.id].difficulty <= 2 && parseInt(g.estimatedMinutes) <= 30 && g.id !== 'gems'),
    ).toBe(true);
    expect(GAME_CATALOG.map((g) => g.id)).toEqual(initial);
    expect(recommendations({ count: 11, minutes: 1 })).toEqual([]);
  });
});

describe('party awards', () => {
  const player = (id: string, patch: Partial<PartyPlayer> = {}): PartyPlayer => ({
    id,
    avatarId: 'a01',
    nickname: id,
    games: 4,
    seconds: 480,
    wins: 2,
    secondPlaces: 0,
    strategyWins: 0,
    luckWins: 0,
    secretWins: 0,
    cheers: 0,
    actions: 0,
    thoughtfulSec: 0,
    ...patch,
  });
  it('preserves shared firsts and excludes opt-outs and zero-event prizes', () => {
    const list = awardsFor({
      ...emptyReport(0),
      players: [player('a'), player('b'), player('c', { wins: 4, hideAwards: true })],
    });
    expect(list.map((p) => [p.title, p.player.id])).toEqual([
      ['桌游之王', 'a'],
      ['桌游之王', 'b'],
    ]);
  });
  it('requires actual activity for all seven kinds of prize', () => {
    const list = awardsFor({
      ...emptyReport(0),
      players: [
        player('a', {
          wins: 3,
          secondPlaces: 2,
          strategyWins: 1,
          luckWins: 1,
          secretWins: 1,
          cheers: 2,
          actions: 5,
          thoughtfulSec: 40,
        }),
      ],
    });
    expect(new Set(list.map((p) => p.title)).size).toBe(7);
    expect(list.find((p) => p.title === '深思熟虑')?.why).toContain('8 秒');
  });
});
