import type { BotLevel } from '../../types/common.js';
import type { MosaicColor, MosaicWallPreset } from './types.js';

export const MOSAIC_COLORS: readonly MosaicColor[] = [
  'cobalt',
  'amber',
  'crimson',
  'jade',
  'ink',
] as const;

export const MOSAIC_TILES_PER_COLOR = 20;

export const MOSAIC_FLOOR_PENALTIES = [-1, -1, -2, -2, -2, -3, -3] as const;

export const MOSAIC_FACTORY_COUNT: Record<number, number> = {
  2: 5,
  3: 7,
  4: 9,
};

export const MOSAIC_COLOR_META: Record<
  MosaicColor,
  { name: string; color: string; light: string; dark: string; accent: string; bg: string }
> = {
  cobalt: {
    name: '青花',
    color: '#0284C7',
    light: '#7DD3FC',
    dark: '#075985',
    accent: '#E0F2FE',
    bg: '#E0F2FE',
  },
  amber: {
    name: '琥珀',
    color: '#D97706',
    light: '#FDE68A',
    dark: '#92400E',
    accent: '#FEF3C7',
    bg: '#FEF3C7',
  },
  crimson: {
    name: '朱砂',
    color: '#DC2626',
    light: '#FCA5A5',
    dark: '#991B1B',
    accent: '#FEE2E2',
    bg: '#FEE2E2',
  },
  jade: {
    name: '翠釉',
    color: '#059669',
    light: '#6EE7B7',
    dark: '#065F46',
    accent: '#D1FAE5',
    bg: '#D1FAE5',
  },
  ink: {
    name: '墨晶',
    color: '#4338CA',
    light: '#C7D2FE',
    dark: '#1E1B4B',
    accent: '#EEF2FF',
    bg: '#E0E7FF',
  },
};

/** Standard 5x5 cyclic diagonal Latin square wall layout. */
export const MOSAIC_CLASSIC_WALL: readonly (readonly MosaicColor[])[] = [0, 1, 2, 3, 4].map((row) =>
  [0, 1, 2, 3, 4].map((col) => MOSAIC_COLORS[(col - row + 5) % 5]),
);

function shuffleIndices(rng: () => number): number[] {
  const arr = [0, 1, 2, 3, 4];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Build either the classic diagonal wall or a shuffled valid 5x5 Latin square. */
export function buildWallPattern(preset: MosaicWallPreset, rng: () => number): MosaicColor[][] {
  if (preset === 'classic') {
    return MOSAIC_CLASSIC_WALL.map((row) => [...row]);
  }
  const rowPerm = shuffleIndices(rng);
  const colPerm = shuffleIndices(rng);
  return rowPerm.map((rIdx) => colPerm.map((cIdx) => MOSAIC_CLASSIC_WALL[rIdx][cIdx]));
}

export const MOSAIC_BOT_DESCRIPTIONS: Record<BotLevel, string> = {
  easy: '看到数量多的瓷砖就随手拿走，不太看重花墙邻接连携与扣分格风险。',
  normal: '权衡本轮花墙邻接加分与余料跌落，稳步推进整行与整列奖励。',
  hard: '结合剩余瓷砖供需与终局行/列/五色大赏精确估值，主动抢断或逼迫对手踩雷负分。',
};
