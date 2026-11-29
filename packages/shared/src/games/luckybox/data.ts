import type { BotLevel } from '../../types/common.js';
import type { LbBonus, LbBoxCard } from './types.js';

export const LB_ROUNDS = 4;
export const LB_TURNS = 9;
/** Points per filled box, by round [S2]. */
export const LB_BOX_POINTS = [15, 12, 10, 8];
/** Star points for 0/1/2/3 stars in a round [S1]. */
export const LB_STAR_POINTS = [0, 1, 4, 9];
export const LB_START_BOLTS = 4;
export const LB_MOON_POINTS = 6;
/** Solo moon table: 0..6+ moons [S1]. */
export const LB_SOLO_MOONS = [-6, -2, 0, 1, 3, 6, 10];
/** 18 number cards: 1-9 twice. */
export const LB_NUMBER_CARDS: readonly number[] = Array.from({ length: 18 }, (_, i) => (i % 9) + 1);

/** Squares in each line: rows 0-2, columns 3-5. */
export const LB_LINES: readonly number[][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
];

/** Circular distance between two numbers on 1..9 (9 and 1 are neighbours). */
export const lbDistance = (a: number, b: number) => {
  const d = Math.abs(a - b);
  return Math.min(d, 9 - d);
};

/* ------------------------------------------------------------------ */
/* Box cards                                                           */
/* ------------------------------------------------------------------ */
// The real 60 card faces aren't published anywhere we could find. These are generated
// once from a fixed seed (see docs/luckybox/RULES.md) and are identical on every machine.

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWith<T>(items: T[], rng: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Bonus mix over all 360 line slots. */
const BONUS_MIX: Array<[LbBonus['kind'] | 'bolt1' | 'bolt2', number]> = [
  ['star', 96],
  ['num', 90],
  ['wild', 54],
  ['moon', 60],
  ['bolt1', 36],
  ['bolt2', 24],
];

function buildBoxCards(): LbBoxCard[] {
  const rng = mulberry32(20211);
  const cards: LbBoxCard[] = [];
  // Grids: 45 with 1-9 once each, 15 with one pair (one number missing).
  for (let i = 0; i < 60; i += 1) {
    let nums = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    if (i % 4 === 3) {
      const missing = 1 + Math.floor(rng() * 9);
      let dup = 1 + Math.floor(rng() * 9);
      while (dup === missing) dup = 1 + Math.floor(rng() * 9);
      nums = nums.map((n) => (n === missing ? dup : n));
    }
    cards.push({ id: i, grid: shuffleWith(nums, rng), lines: [] });
  }
  // Bonuses: deal the fixed mix, at most 2 stars and 2 of any other kind per card.
  const pool: string[] = [];
  for (const [k, c] of BONUS_MIX) for (let j = 0; j < c; j += 1) pool.push(k);
  let deck = shuffleWith(pool, rng);
  for (const card of cards) {
    const kinds: string[] = [];
    for (let slot = 0; slot < 6; slot += 1) {
      let pick = deck.findIndex((k) => kinds.filter((x) => x === k).length < 2);
      if (pick < 0) pick = 0;
      kinds.push(deck[pick]);
      deck = [...deck.slice(0, pick), ...deck.slice(pick + 1)];
    }
    card.lines = shuffleWith(kinds, rng).map((k, line): LbBonus => {
      if (k === 'bolt1') return { kind: 'bolt', n: 1 };
      if (k === 'bolt2') return { kind: 'bolt', n: 2 };
      if (k === 'num') {
        // A number not already finishing this line, so the bonus can usually land elsewhere.
        const own = LB_LINES[line].map((c) => card.grid[c]);
        let n = 1 + Math.floor(rng() * 9);
        while (own.includes(n)) n = 1 + Math.floor(rng() * 9);
        return { kind: 'num', n };
      }
      return { kind: k as 'star' | 'wild' | 'moon' };
    });
  }
  return cards;
}

export const LB_BOX_CARDS: readonly LbBoxCard[] = buildBoxCards();
/** Card ids are 0-59 for set one, 60-119 for set two (same faces). */
export const lbCard = (id: number): LbBoxCard => LB_BOX_CARDS[id % 60];
/** Number printed in the corner (1-60). */
export const lbCardNo = (id: number) => (id % 60) + 1;

export const LB_BONUS_NAMES: Record<LbBonus['kind'], string> = {
  num: '数字',
  wild: '问号',
  star: '星星',
  bolt: '闪电',
  moon: '月亮',
};

export const lbBonusLabel = (b: LbBonus) =>
  b.kind === 'num' ? `数字 ${b.n}` : b.kind === 'bolt' ? `闪电 ×${b.n}` : LB_BONUS_NAMES[b.kind];

export const LB_BOT_LEVEL_DESCRIPTIONS: Record<BotLevel, string> = {
  easy: '看到能划就划，不太会算。',
  normal: '优先凑满行列、拿奖励，会用闪电。',
  hard: '会算剩下的数字还可能出几次，挑最容易划满的盒子。',
};
