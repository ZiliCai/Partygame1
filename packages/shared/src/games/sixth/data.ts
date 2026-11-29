import type { BotLevel } from '../../types/common.js';

export const SIX_CARDS = 104;
export const SIX_ROWS = 4;
export const SIX_HAND = 10;
export const SIX_ROW_MAX = 5;
export const SIX_TARGET = 66;
/** How many recent takes / round ends the feed keeps. */
export const SIX_EVENTS = 24;

/** Penalty points on a card: 55 → 7, multiples of 11 → 5, of 10 → 3, of 5 → 2, else 1. */
export function sixPenalty(card: number) {
  if (card === 55) return 7;
  if (card % 11 === 0) return 5;
  if (card % 10 === 0) return 3;
  if (card % 5 === 0) return 2;
  return 1;
}

export const sixSum = (cards: number[]) => cards.reduce((n, c) => n + sixPenalty(c), 0);

export const SIX_BOT_DESCRIPTIONS: Record<BotLevel, string> = {
  easy: '随手出牌，只会躲开眼前就要满的那一列。',
  normal: '会看每列还剩几个空位、离列尾差多少，挑风险小的牌。',
  hard: '记住这一轮出过的牌，推算对手可能出什么，再算每张牌的期望罚点。',
};
