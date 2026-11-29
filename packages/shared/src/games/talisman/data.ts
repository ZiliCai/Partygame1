import type { BotLevel } from '../../types/common.js';
import type { SpellDef, SpellId } from './types.js';

export const SPELL_IDS: SpellId[] = [1, 2, 3, 4, 5, 6, 7, 8];

export const SPELLS: Record<SpellId, SpellDef> = {
  1: { id: 1, name: '雷霆符', desc: '掷 1–3，其他每人扣这么多元气', failLoss: 2 },
  2: { id: 2, name: '借气符', desc: '其他每人扣 1 元气，你回 1', failLoss: 1 },
  3: { id: 3, name: '回春符', desc: '你回 2 元气', failLoss: 1 },
  4: { id: 4, name: '照架符', desc: '偷看自己架上一张没看过的符', failLoss: 1 },
  5: { id: 5, name: '穿堂符', desc: '上家、下家各扣 1 元气', failLoss: 1 },
  6: { id: 6, name: '寒冰符', desc: '上家扣 1 元气', failLoss: 1 },
  7: { id: 7, name: '烈火符', desc: '下家扣 1 元气', failLoss: 1 },
  8: { id: 8, name: '清心符', desc: '你回 1 元气', failLoss: 1 },
};

/** Copies of each talisman = its number (36 in all). */
export const spellCopies = (id: SpellId): number => id;
export const TOTAL_SPELLS = 36;

export const MAX_HP = 6;
export const RACK_SIZE = 5;
export const SECRET_COUNT = 4;
export const TARGET_SCORE = 8;
export const FINISH_POINTS = 3;
export const SURVIVE_POINTS = 1;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;

/** Talismans removed face up at the start of each round, by player count. */
export function removedCount(playerCount: number): number {
  return playerCount <= 2 ? 12 : playerCount === 3 ? 6 : 0;
}

export const TALISMAN_BOT_LEVEL_DESCRIPTIONS: Record<BotLevel, string> = {
  easy: '头铁小道童：看个大概就念，爱连念，常把自己糊一脸。',
  normal: '稳健老道长：算清楚有几成把握才念，血少就收手。',
  hard: '精算大真人：把每张符的去向算到底，专挑收官的时机。',
};
