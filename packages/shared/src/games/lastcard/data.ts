import type { BotLevel } from '../../types/common.js';
import type { LcCard, LcColor, LcConfig, LcKind } from './types.js';

export const LC_COLORS: LcColor[] = ['red', 'yellow', 'green', 'blue'];
export const LC_COLOR_NAMES: Record<LcColor, string> = { red: '红', yellow: '黄', green: '绿', blue: '蓝' };
export const LC_KIND_NAMES: Record<Exclude<LcKind, 'num'>, string> = {
  skip: '跳过',
  reverse: '反转',
  draw2: '加二',
  wild: '变色',
  wild4: '变色加四',
};
export const LC_HAND = 7;
export const LC_DECK_SIZE = 108;
export const LC_EVENTS = 40;
/** Safety valve: a game this long ends with the fewest points left winning. */
export const LC_TURN_LIMIT = 600;

/** 4 colours × (one 0, two each of 1–9, skip, reverse, +2) + 4 wild + 4 wild +4. */
export const LC_DECK: LcCard[] = (() => {
  const cards: LcCard[] = [];
  const add = (color: LcColor | null, kind: LcKind, value = -1) => cards.push({ id: cards.length, color, kind, value });
  for (const c of LC_COLORS) {
    add(c, 'num', 0);
    for (let v = 1; v <= 9; v++) {
      add(c, 'num', v);
      add(c, 'num', v);
    }
    for (const k of ['skip', 'reverse', 'draw2'] as const) {
      add(c, k);
      add(c, k);
    }
  }
  for (let i = 0; i < 4; i++) add(null, 'wild');
  for (let i = 0; i < 4; i++) add(null, 'wild4');
  return cards;
})();

export const lcCard = (id: number): LcCard => LC_DECK[id];

/** Points left in hand at the end: face value, 20 for colour actions, 50 for wilds. */
export function lcPoints(id: number) {
  const c = LC_DECK[id];
  if (c.kind === 'num') return c.value;
  return c.color ? 20 : 50;
}

export const lcHandPoints = (hand: number[]) => hand.reduce((n, id) => n + lcPoints(id), 0);

export function lcCardName(id: number) {
  const c = LC_DECK[id];
  if (!c.color) return LC_KIND_NAMES[c.kind as 'wild' | 'wild4'];
  return LC_COLOR_NAMES[c.color] + (c.kind === 'num' ? String(c.value) : LC_KIND_NAMES[c.kind]);
}

/** Can `id` go on the pile? (Ignores a pending penalty; see lcPlayable.) */
export function lcMatches(id: number, top: number, color: LcColor) {
  const c = LC_DECK[id];
  if (!c.color) return true;
  if (c.color === color) return true;
  const t = LC_DECK[top];
  if (c.kind === 'num') return t.kind === 'num' && t.value === c.value;
  return t.kind === c.kind;
}

/** While a penalty is pending only a stacking card may be played: +2 on +2, +4 on either. */
export function lcStacks(id: number, top: number) {
  const k = LC_DECK[id].kind;
  if (k === 'wild4') return true;
  return k === 'draw2' && LC_DECK[top].kind === 'draw2';
}

export function lcPlayable(id: number, top: number, color: LcColor, pending: number) {
  return pending > 0 ? lcStacks(id, top) : lcMatches(id, top, color);
}

export const getDefaultLcConfig = (): LcConfig => ({ stack: true, callRule: true });

export function normalizeLcConfig(raw: unknown): LcConfig {
  const def = getDefaultLcConfig();
  if (!raw || typeof raw !== 'object') return def;
  const o = raw as Record<string, unknown>;
  return {
    stack: typeof o.stack === 'boolean' ? o.stack : def.stack,
    callRule: typeof o.callRule === 'boolean' ? o.callRule : def.callRule,
  };
}

export const LC_BOT_DESCRIPTIONS: Record<BotLevel, string> = {
  easy: '能出就随手出一张，会硬出变色加四，偶尔忘了喊「喊一张」。',
  normal: '先出让手牌好接的牌，变色选自己最多的颜色，下家快出完时用功能牌拦。',
  hard: '每一步把几种出法各模拟打几十局，挑赢面最大的；会掂量对方是不是在虚张声势。',
};
