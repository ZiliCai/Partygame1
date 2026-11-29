import { describe, expect, it } from 'vitest';
import type { RoomSeat } from '../../types/common.js';
import { CN_BOARD_SIZE, cnClueWordAffinity, cnValidateClueWord } from './rules.js';
import { CN_CONCEPT_BY_ID, CN_CONCEPTS, CN_WORDS } from './words.js';
import {
  applyCodenames,
  cnActiveSeats,
  codenamesEngine,
  createCodenames,
  normalizeCnConfig,
  projectCodenames,
} from './engine.js';
import { cnBot } from './bot.js';
import type { CnState } from './types.js';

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
    nickname: `特工${i}`,
    avatarId: `a0${(i % 9) + 1}`,
    isBot: i > 0,
    isHost: i === 0,
    ready: true,
    connected: true,
  }));
}

describe('codenames (暗语行动) engine & word bank', () => {
  it('has a valid, deduplicated Chinese word bank covering all concepts', () => {
    expect(CN_WORDS.length).toBeGreaterThanOrEqual(240);
    expect(CN_CONCEPTS.length).toBeGreaterThanOrEqual(75);

    const uniqueWords = new Set(CN_WORDS.map((w) => w.word));
    expect(uniqueWords.size).toBe(CN_WORDS.length);

    const tagCounts = new Map<string, number>();
    for (const w of CN_WORDS) {
      expect(w.word).not.toMatch(/他|她/);
      expect(w.tags.length).toBeGreaterThanOrEqual(2);
      for (const tag of w.tags) {
        expect(CN_CONCEPT_BY_ID.has(tag), `unknown tag ${tag} on ${w.word}`).toBe(true);
        tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
      }
    }

    for (const concept of CN_CONCEPTS) {
      expect(tagCounts.get(concept.id) ?? 0, `low coverage for ${concept.id}`).toBeGreaterThanOrEqual(3);
    }

    expect(cnClueWordAffinity('海洋', '潜艇')).toBeGreaterThan(2.5);
  });

  it('initializes 4–10p boards with 25 distinct words and exact 9/8/7/1 distribution', () => {
    expect(() => createCodenames(makeSeats(3))).toThrow('4–10');
    expect(() => createCodenames(makeSeats(11))).toThrow('4–10');
    expect(normalizeCnConfig({ hostRole: 'spymaster' })).toEqual({ hostRole: 'spymaster' });
    expect(normalizeCnConfig(null)).toEqual({ hostRole: 'operative' });

    for (const n of [4, 5, 6, 10]) {
      const s = createCodenames(makeSeats(n), { hostRole: n === 4 ? 'operative' : 'spymaster' }, mulberry32(n * 7));
      expect(s.cards).toHaveLength(CN_BOARD_SIZE);
      expect(new Set(s.cards.map((c) => c.word)).size).toBe(CN_BOARD_SIZE);
      const counts = { red: 0, blue: 0, neutral: 0, assassin: 0 };
      for (const c of s.cards) counts[c.role] += 1;
      expect(counts[s.firstTeam]).toBe(9);
      expect(counts[s.firstTeam === 'red' ? 'blue' : 'red']).toBe(8);
      expect(counts.neutral).toBe(7);
      expect(counts.assassin).toBe(1);
    }
  });

  it('validates clue legality against unrevealed board words', () => {
    const cards = [
      { word: '潜艇', revealed: false },
      { word: '火箭', revealed: true },
    ];
    expect(cnValidateClueWord('', cards)).not.toBeNull();
    expect(cnValidateClueWord('海洋 世界', cards)).not.toBeNull();
    expect(cnValidateClueWord('潜艇', cards)).not.toBeNull();
    expect(cnValidateClueWord('核潜艇', cards)).not.toBeNull();
    expect(cnValidateClueWord('火箭', cards)).toBeNull(); // revealed card allowed!
    expect(cnValidateClueWord('深海', cards)).toBeNull();
  });

  it('handles clue, mark, guess outcomes (+1 cap, neutral, enemy, assassin), pass, and turn rotation', () => {
    let s: CnState = createCodenames(makeSeats(4), { hostRole: 'spymaster' }, mulberry32(11));
    s.firstTeam = 'red';
    s.turnTeam = 'red';
    // Deterministic custom roles
    s.cards.forEach((c, idx) => {
      c.revealed = false;
      if (idx < 9) c.role = 'red';
      else if (idx < 17) c.role = 'blue';
      else if (idx < 24) c.role = 'neutral';
      else c.role = 'assassin';
    });
    s.remaining = { red: 9, blue: 8 };

    // Seat 0 is Red Spymaster (hostRole: 'spymaster'), Seat 2 is Red Operative
    expect(cnActiveSeats(s)).toEqual([0]);
    expect(() => applyCodenames(s, 2, { type: 'clue', word: '深海', count: 1 })).toThrow('情报官');

    s = applyCodenames(s, 0, { type: 'clue', word: '加密测试', count: 1 });
    expect(s.phase).toBe('guess');
    expect(s.currentClue?.guessesRemaining).toBe(2);

    // Cannot pass before making at least 1 guess
    expect(() => applyCodenames(s, 2, { type: 'pass' })).toThrow('至少');

    // Toggle candidate mark cleanly
    s = applyCodenames(s, 2, { type: 'mark', index: 0 });
    expect(s.cards[0].markedBy).toEqual([2]);
    s = applyCodenames(s, 2, { type: 'mark', index: 0 });
    expect(s.cards[0].markedBy).toEqual([]);

    // 1st guess hits red -> stays on red turn with 1 bonus guess left
    s = applyCodenames(s, 2, { type: 'guess', index: 0 });
    expect(s.remaining.red).toBe(8);
    expect(s.turnTeam).toBe('red');
    expect(s.currentClue?.guessesRemaining).toBe(1);

    // 2nd guess hits red -> count+1 cap reached -> rotates to blue clue
    s = applyCodenames(s, 2, { type: 'guess', index: 1 });
    expect(s.remaining.red).toBe(7);
    expect(s.turnTeam).toBe('blue');
    expect(s.phase).toBe('clue');

    // Seat 1 is Blue Spymaster, Seat 3 is Blue Operative
    s = applyCodenames(s, 1, { type: 'clue', word: '蓝方暗语', count: 2 });
    // Guessing neutral ends turn immediately
    s = applyCodenames(s, 3, { type: 'guess', index: 17 });
    expect(s.turnTeam).toBe('red');
    expect(s.phase).toBe('clue');

    // Red hits assassin -> Blue wins immediately!
    s = applyCodenames(s, 0, { type: 'clue', word: '再猜一次', count: 1 });
    s = applyCodenames(s, 2, { type: 'guess', index: 24 });
    expect(s.phase).toBe('finished');
    expect(s.winnerTeam).toBe('blue');
    expect(s.winReason).toBe('assassin');
    expect(s.winners).toEqual([1, 3]);
  });

  it('strictly hides unrevealed key roles from operatives and spectators until finished', () => {
    let s = createCodenames(makeSeats(4), { hostRole: 'operative' }, mulberry32(23));
    // Seat 0 = Red Operative, Seat 2 = Red Spymaster, Seat 1 = Blue Spymaster
    const opView = projectCodenames(s, 0);
    expect(opView.myRole).toBe('operative');
    expect(opView.cards.every((c) => c.role === null)).toBe(true);

    const spyView = projectCodenames(s, 2);
    expect(spyView.myRole).toBe('spymaster');
    expect(spyView.cards.every((c) => c.role !== null)).toBe(true);

    const specView = projectCodenames(s, null);
    expect(specView.myRole).toBeNull();
    expect(specView.cards.every((c) => c.role === null)).toBe(true);

    // Reveal one card
    const clue = cnBot(projectCodenames(s, cnActiveSeats(s)[0]), 'normal', mulberry32(1))!;
    s = applyCodenames(s, cnActiveSeats(s)[0], clue);
    s = applyCodenames(s, cnActiveSeats(s)[0], { type: 'guess', index: 0 });
    expect(projectCodenames(s, null).cards[0].role).not.toBeNull();
    expect(projectCodenames(s, null).cards.slice(1).every((c) => c.role === null)).toBe(true);
  });

  it('completes full 4p/6p/10p bot matches cleanly without stalling', () => {
    for (const count of [4, 6, 10]) {
      const rng = mulberry32(500 + count);
      let s = createCodenames(makeSeats(count), { hostRole: 'operative' }, rng);
      let guards = 0;
      while (s.phase !== 'finished') {
        const active = cnActiveSeats(s);
        expect(active).toHaveLength(1);
        const seat = active[0];
        const level = seat % 3 === 0 ? 'hard' : seat % 3 === 1 ? 'normal' : 'easy';
        const act = codenamesEngine.chooseBotAction(s, seat, rng, level);
        expect(act).not.toBeNull();
        s = codenamesEngine.applyAction(s, seat, act!, rng).state;
        guards += 1;
        expect(guards).toBeLessThan(180);
      }
      const result = codenamesEngine.extractMatchResult(s);
      expect(result.participants).toHaveLength(count);
      expect(s.winnerTeam === 'red' || s.winnerTeam === 'blue').toBe(true);
    }
  });

  it('shows clear 3-tier AI ordering: hard team > normal team > easy team', () => {
    const playSeries = (teamA: 'hard' | 'normal' | 'easy', teamB: 'hard' | 'normal' | 'easy', matches: number, seedBase: number) => {
      const rng = mulberry32(seedBase);
      let winsA = 0;
      for (let m = 0; m < matches; m++) {
        let s = createCodenames(makeSeats(4), { hostRole: 'operative' }, rng);
        const teamALabel = m % 2 === 0 ? 'red' : 'blue';
        while (s.phase !== 'finished') {
          const seat = cnActiveSeats(s)[0];
          const p = s.players.find((x) => x.seatIndex === seat)!;
          const lvl = p.team === teamALabel ? teamA : teamB;
          const act = cnBot(projectCodenames(s, seat), lvl, rng)!;
          s = applyCodenames(s, seat, act);
        }
        if (s.winnerTeam === teamALabel) winsA += 1;
      }
      return winsA / matches;
    };

    const hardVsNormal = playSeries('hard', 'normal', 100, 1111);
    const normalVsEasy = playSeries('normal', 'easy', 100, 2222);
    expect(hardVsNormal).toBeGreaterThan(0.55);
    expect(normalVsEasy).toBeGreaterThan(0.55);
  }, 60_000);
});
