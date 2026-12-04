import { describe, expect, it } from 'vitest';
import type { RoomSeat } from '../../types/common.js';
import { applyDraw, createDraw, drawEngine, projectDraw } from './engine.js';
import {
  DRAW_CHOOSE_MS,
  DRAW_MAX_INK,
  DRAW_REVEAL_MS,
  drawApplyStroke,
  drawGuessPoints,
  drawJudge,
  drawNextDeadline,
  normalizeDrawConfig,
} from './rules.js';
import type { DrawState } from './types.js';
import { DRAW_WORD_BANK, DRAW_WORDS } from './words.js';

function seats(n: number): RoomSeat[] {
  return Array.from({ length: n }, (_, i) => ({
    seatIndex: i, userId: `u${i}`, nickname: `玩家${i}`, avatarId: 'a01', isBot: false, isHost: i === 0, ready: true, connected: true,
  }));
}

let seed = 1;
const rng = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const T0 = 1_000_000;

/** A game where seat 0 has picked a word, at time T0. */
function drawing(n = 4, config = { rounds: 1, drawSeconds: 80 }): DrawState {
  const s = createDraw(seats(n), config, rng, T0);
  return applyDraw(s, 0, { type: 'choose', index: 0 }, rng, T0);
}

describe('word bank', () => {
  it('has at least 300 different words in categories, none repeated', () => {
    const words = DRAW_WORDS.map((x) => x.w);
    expect(words.length).toBeGreaterThanOrEqual(300);
    expect(new Set(words).size).toBe(words.length);
    expect(Object.keys(DRAW_WORD_BANK).length).toBeGreaterThanOrEqual(10);
    for (const w of words) expect(w.trim()).toBe(w);
  });
});

describe('judging guesses', () => {
  it('accepts the word with spaces, punctuation and filler words', () => {
    expect(drawJudge('熊猫', '熊猫')).toBe('correct');
    expect(drawJudge(' 熊 猫！', '熊猫')).toBe('correct');
    expect(drawJudge('是熊猫吗？', '熊猫')).toBe('correct');
    expect(drawJudge('ＡＢ', 'ab')).toBe('correct');
  });

  it('a guess holding the word with other words is kept from the table', () => {
    expect(drawJudge('熊猫眼', '熊猫')).toBe('hidden');
  });

  it('one wrong character is close; far guesses are wrong', () => {
    expect(drawJudge('小猫', '熊猫')).toBe('close');
    expect(drawJudge('猫头', '猫头鹰')).toBe('close');
    expect(drawJudge('老虎', '熊猫')).toBe('wrong');
    expect(drawJudge('狗', '猫')).toBe('wrong');
    expect(drawJudge('', '猫')).toBe('wrong');
  });
});

describe('turns', () => {
  it('starts with the first seat choosing among 3 words only it can see', () => {
    const s = createDraw(seats(3), normalizeDrawConfig({}), rng, T0);
    expect(s.phase).toBe('choose');
    expect(s.drawerSeat).toBe(0);
    expect(s.choices).toHaveLength(3);
    expect(new Set(s.choices.map((c) => c.w)).size).toBe(3);
    expect(projectDraw(s, 0).choices).toHaveLength(3);
    expect(projectDraw(s, 1).choices).toHaveLength(0);
    expect(projectDraw(s, null).choices).toHaveLength(0);
    expect(drawNextDeadline(s)).toBe(T0 + DRAW_CHOOSE_MS);
  });

  it('only the drawer chooses, and the word stays hidden from guessers', () => {
    const s0 = createDraw(seats(4), { rounds: 1, drawSeconds: 80 }, rng, T0);
    expect(() => applyDraw(s0, 1, { type: 'choose', index: 0 }, rng, T0)).toThrow();
    expect(() => applyDraw(s0, 0, { type: 'choose', index: 3 }, rng, T0)).toThrow();
    const s = applyDraw(s0, 0, { type: 'choose', index: 1 }, rng, T0);
    expect(s.word).toEqual(s0.choices[1]);
    expect(s.phaseEndsAt).toBe(T0 + 80_000);
    expect(s.hintAt).toBe(T0 + 40_000);
    expect(projectDraw(s, 0).word).toEqual(s.word);
    for (const viewer of [1, 2, 3, null]) {
      const v = projectDraw(s, viewer);
      expect(v.word).toBeNull();
      expect(v.hint).toBeNull();
      expect(JSON.stringify(v)).not.toContain(s.word!.w);
    }
  });

  it('scores guessers by order and the drawer per correct guess; hides correct guesses', () => {
    let s = drawing(4);
    const word = s.word!.w;
    s = applyDraw(s, 1, { type: 'guess', text: '不知道' }, rng, T0 + 1000);
    s = applyDraw(s, 2, { type: 'guess', text: word }, rng, T0 + 2000);
    s = applyDraw(s, 1, { type: 'guess', text: word }, rng, T0 + 3000);
    const score = (seat: number) => s.players.find((p) => p.seatIndex === seat)!.score;
    expect([score(2), score(1), score(0), score(3)]).toEqual([drawGuessPoints(0), drawGuessPoints(1), 6, 0]);
    expect(s.phase).toBe('draw');

    // Seat 3 has not guessed: sees the wrong guess, but not the words of the right ones.
    const v3 = projectDraw(s, 3);
    expect(v3.messages.find((m) => m.seat === 1 && m.kind === 'guess')?.text).toBe('不知道');
    expect(v3.messages.filter((m) => m.kind === 'correct').map((m) => m.text)).toEqual(['', '']);
    expect(JSON.stringify(v3)).not.toContain(word);
    // A right guesser sees the word and its own line.
    expect(projectDraw(s, 2).word?.w).toBe(word);
    expect(projectDraw(s, 2).messages.find((m) => m.kind === 'correct' && m.seat === 2)?.text).toBe(word);

    // The last guesser ends the turn; everybody sees the answer.
    s = applyDraw(s, 3, { type: 'guess', text: word }, rng, T0 + 4000);
    expect(s.phase).toBe('reveal');
    expect(s.lastTurn?.gains.map((g) => g.seat)).toEqual([2, 1, 3, 0]);
    expect(projectDraw(s, null).word?.w).toBe(word);
    expect(s.phaseEndsAt).toBe(T0 + 4000 + DRAW_REVEAL_MS);
  });

  it('the drawer cannot guess; right guessers talk only among those who know', () => {
    let s = drawing(3);
    const word = s.word!.w;
    expect(() => applyDraw(s, 0, { type: 'guess', text: '提示一下' }, rng, T0)).toThrow();
    s = applyDraw(s, 1, { type: 'guess', text: word }, rng, T0 + 1);
    s = applyDraw(s, 1, { type: 'guess', text: '太简单了' }, rng, T0 + 2);
    expect(projectDraw(s, 2).messages.some((m) => m.text === '太简单了')).toBe(false);
    expect(projectDraw(s, 0).messages.some((m) => m.text === '太简单了')).toBe(true);
  });

  it('close guesses tell only the guesser; ones holding the answer are hidden from others', () => {
    let s = createDraw(seats(3), { rounds: 1, drawSeconds: 80 }, rng, T0);
    s = { ...s, choices: [{ w: '熊猫', c: '动物' }, ...s.choices.slice(1)] };
    s = applyDraw(s, 0, { type: 'choose', index: 0 }, rng, T0);
    s = applyDraw(s, 1, { type: 'guess', text: '小猫' }, rng, T0 + 1);
    s = applyDraw(s, 1, { type: 'guess', text: '熊猫眼' }, rng, T0 + 2);
    const own = projectDraw(s, 1).messages.filter((m) => m.seat === 1);
    expect(own.map((m) => [m.kind, m.text])).toEqual([['close', '小猫'], ['close', '熊猫眼']]);
    const other = projectDraw(s, 2).messages.filter((m) => m.seat === 1);
    expect(other.map((m) => [m.kind, m.text])).toEqual([['guess', '小猫']]);
    expect(JSON.stringify(projectDraw(s, 2))).not.toContain('熊猫');
  });

  it('the clock gives the hint at half time, ends the turn, then moves to the next drawer', () => {
    let s = drawing(3);
    const tick = (at: number) => (s = applyDraw(s, -1, { type: 'tick' }, rng, at));
    expect(() => applyDraw(s, -1, { type: 'tick' }, rng, T0 + 1000)).toThrow();
    expect(drawNextDeadline(s)).toBe(T0 + 40_000);
    tick(T0 + 40_000);
    expect(s.hinted).toBe(true);
    expect(projectDraw(s, 1).hint).toEqual({ length: [...s.word!.w].length, category: s.word!.c });
    expect(projectDraw(s, 1).word).toBeNull();
    expect(drawNextDeadline(s)).toBe(T0 + 80_000);
    tick(T0 + 80_000);
    expect(s.phase).toBe('reveal');
    tick(s.phaseEndsAt);
    expect([s.phase, s.drawerSeat, s.turnNo, s.strokes.length]).toEqual(['choose', 1, 1, 0]);
  });

  it('picks a word for a drawer who does not choose, and skips one who is away', () => {
    let s = createDraw(seats(3), { rounds: 1, drawSeconds: 60 }, rng, T0);
    s = applyDraw(s, -1, { type: 'tick' }, rng, T0 + DRAW_CHOOSE_MS);
    expect(s.phase).toBe('draw');
    expect(s.word).not.toBeNull();
    s = applyDraw(s, 0, { type: 'end' }, rng, T0 + 20_000);
    s = applyDraw(s, -1, { type: 'tick' }, rng, s.phaseEndsAt);
    expect(s.drawerSeat).toBe(1);
    s = applyDraw(s, -1, { type: 'tick', away: [1] }, rng, s.phaseEndsAt);
    expect([s.phase, s.drawerSeat]).toEqual(['choose', 2]);
    expect(s.lastTurn?.skipped).toBe(true);
  });

  it('finishes after every player drew in every round, ranking by score with shared ranks', () => {
    let s = createDraw(seats(3), { rounds: 2, drawSeconds: 60 }, rng, T0);
    let now = T0;
    let turns = 0;
    while (s.phase !== 'finished') {
      now = drawNextDeadline(s)!;
      s = applyDraw(s, -1, { type: 'tick' }, rng, now);
      if (s.phase === 'choose') turns += 1;
      if (turns > 20) throw new Error('never ends');
    }
    expect(turns).toBe(5);
    const r = drawEngine.extractMatchResult(s);
    expect(r.participants.map((p) => p.rank)).toEqual([1, 1, 1]);
  });

  it('a spectator cannot act and sees no answer', () => {
    const s = drawing(3);
    expect(() => applyDraw(s, 7, { type: 'guess', text: 'x' }, rng, T0)).toThrow();
    expect(projectDraw(s, null).word).toBeNull();
  });
});

describe('strokes', () => {
  it('only the drawer draws, strokes must join up, and undo/clear work', () => {
    const s = drawing(3);
    const base = { turn: s.turnNo, id: 0, from: 0, pts: [10, 10, 20, 20], c: 0, w: 9 };
    expect(() => drawApplyStroke(s, 1, base)).toThrow();
    expect(() => drawApplyStroke(s, 0, { ...base, turn: 5 })).toThrow();
    expect(() => drawApplyStroke(s, 0, { ...base, id: 1 })).toThrow();
    expect(() => drawApplyStroke(s, 0, { ...base, c: 99 })).toThrow();
    expect(() => drawApplyStroke(s, 0, { ...base, w: 7 })).toThrow();
    expect(() => drawApplyStroke(s, 0, { ...base, pts: [1, 2, 3] })).toThrow();
    expect(() => drawApplyStroke(s, 0, { ...base, pts: [1001, 2] })).toThrow();
    expect(() => drawApplyStroke(s, 0, { ...base, pts: [1.5, 2] })).toThrow();
    expect(() => drawApplyStroke(s, 0, null)).toThrow();
    const sent = drawApplyStroke(s, 0, { ...base, e: true, extra: 'x' });
    expect(sent).toEqual({ turn: 0, id: 0, from: 0, pts: [10, 10, 20, 20], c: 0, w: 9, e: true });
    expect(() => drawApplyStroke(s, 0, { turn: 0, id: 0, from: 1, pts: [1, 1] })).toThrow();
    drawApplyStroke(s, 0, { turn: 0, id: 0, from: 2, pts: [30, 30] });
    expect(s.strokes[0].p).toEqual([10, 10, 20, 20, 30, 30]);
    drawApplyStroke(s, 0, { ...base, id: 1, e: false });
    expect(s.inkPoints).toBe(5);
    const undone = applyDraw(s, 0, { type: 'undo' }, rng, T0);
    expect([undone.strokes.length, undone.inkPoints]).toEqual([1, 3]);
    expect(() => applyDraw(s, 1, { type: 'undo' }, rng, T0)).toThrow();
    const cleared = applyDraw(s, 0, { type: 'clear' }, rng, T0);
    expect([cleared.strokes.length, cleared.inkPoints]).toEqual([0, 0]);
    // Everyone sees the canvas.
    expect(projectDraw(s, 2).strokes).toHaveLength(2);
  });

  it('caps the ink per drawing', () => {
    const s = drawing(3);
    s.inkPoints = DRAW_MAX_INK - 1;
    expect(() => drawApplyStroke(s, 0, { turn: 0, id: 0, from: 0, pts: [1, 1, 2, 2], c: 0, w: 4 })).toThrow();
  });

  it('refuses strokes outside the drawing phase', () => {
    const s = createDraw(seats(3), { rounds: 1, drawSeconds: 60 }, rng, T0);
    expect(() => drawApplyStroke(s, 0, { turn: 0, id: 0, from: 0, pts: [1, 1], c: 0, w: 4 })).toThrow();
  });
});

describe('config', () => {
  it('normalizes junk to defaults', () => {
    expect(normalizeDrawConfig(null)).toEqual({ rounds: 2, drawSeconds: 80 });
    expect(normalizeDrawConfig({ rounds: 99, drawSeconds: 7 })).toEqual({ rounds: 2, drawSeconds: 80 });
    expect(normalizeDrawConfig({ rounds: 3, drawSeconds: 120 })).toEqual({ rounds: 3, drawSeconds: 120 });
  });
});
