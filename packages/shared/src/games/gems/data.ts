import type { CardTier, GemCard, GemColor, GemCounts, GemPatron, TokenColor } from './types.js';

/** Fixed order used everywhere (UI columns, rotations for card patterns). */
export const GEM_COLORS: GemColor[] = ['ruby', 'amber', 'jade', 'sapphire', 'amethyst'];
export const TOKEN_COLORS: TokenColor[] = [...GEM_COLORS, 'gold'];

/**
 * Six clearly separated colors, the classic gem-game set: red, white, green, blue, black + gold.
 * (Internal keys stay as they were: `amber` is the white gem, `amethyst` the black one.)
 * `ink` is the text color used on top of `hex`.
 */
export const GEM_META: Record<
  TokenColor,
  { name: string; hex: string; light: string; dark: string; ink: string }
> = {
  ruby: { name: '红玉', hex: '#D7263D', light: '#FBE0E3', dark: '#7E1220', ink: '#FFFFFF' },
  amber: { name: '水晶', hex: '#F7F5F0', light: '#F1EFEA', dark: '#615B50', ink: '#3A352D' },
  jade: { name: '翡翠', hex: '#169B54', light: '#D7F1E2', dark: '#0A5A30', ink: '#FFFFFF' },
  sapphire: { name: '海蓝', hex: '#1C64D8', light: '#DBE7FB', dark: '#0C3A86', ink: '#FFFFFF' },
  amethyst: { name: '黑曜', hex: '#2A2A2E', light: '#E2E2E5', dark: '#000000', ink: '#FFFFFF' },
  gold: { name: '金箔', hex: '#F2C12E', light: '#FBF0C9', dark: '#8A6A06', ink: '#4A3700' },
};

/**
 * Every card has its own painting. Per color there is one scene per cost pattern
 * (7 one-star close-ups, 5 two-star places, 3 three-star vistas); the art is dominated by the
 * card's own color. `image` is the file name under /assets/gems/scenes-v2/.
 */
export const CARD_SCENES: Record<GemColor, Record<CardTier, Array<{ name: string; image: string }>>> = {
  ruby: {
    1: [
      { name: '酒盏', image: 'ruby-1' },
      { name: '莓果', image: 'ruby-1-1' },
      { name: '石榴', image: 'ruby-1-2' },
      { name: '苹果', image: 'ruby-1-3' },
      { name: '玫瑰', image: 'ruby-1-4' },
      { name: '柿子', image: 'ruby-1-5' },
      { name: '灯笼', image: 'ruby-1-6' },
    ],
    2: [
      { name: '枫林', image: 'ruby-2' },
      { name: '花圃', image: 'ruby-2-1' },
      { name: '果园', image: 'ruby-2-2' },
      { name: '红桥', image: 'ruby-2-3' },
      { name: '灯会', image: 'ruby-2-4' },
    ],
    3: [
      { name: '霞岭', image: 'ruby-3' },
      { name: '赤崖', image: 'ruby-3-1' },
      { name: '枫谷', image: 'ruby-3-2' },
    ],
  },
  amber: {
    1: [
      { name: '瓷盏', image: 'pearl-1' },
      { name: '珍珠', image: 'pearl-1-1' },
      { name: '百合', image: 'pearl-1-2' },
      { name: '棉铃', image: 'pearl-1-3' },
      { name: '团子', image: 'pearl-1-4' },
      { name: '雪兔', image: 'pearl-1-5' },
      { name: '白梅', image: 'pearl-1-6' },
    ],
    2: [
      { name: '雪村', image: 'pearl-2' },
      { name: '盐田', image: 'pearl-2-1' },
      { name: '梨园', image: 'pearl-2-2' },
      { name: '灯塔', image: 'pearl-2-3' },
      { name: '雾湖', image: 'pearl-2-4' },
    ],
    3: [
      { name: '雪峰', image: 'pearl-3' },
      { name: '云海', image: 'pearl-3-1' },
      { name: '冰原', image: 'pearl-3-2' },
    ],
  },
  jade: {
    1: [
      { name: '青苔', image: 'jade-1' },
      { name: '新芽', image: 'jade-1-1' },
      { name: '荷叶', image: 'jade-1-2' },
      { name: '新茶', image: 'jade-1-3' },
      { name: '青梅', image: 'jade-1-4' },
      { name: '苔瓶', image: 'jade-1-5' },
      { name: '青藤', image: 'jade-1-6' },
    ],
    2: [
      { name: '竹林', image: 'jade-2' },
      { name: '茶园', image: 'jade-2-1' },
      { name: '稻田', image: 'jade-2-2' },
      { name: '林屋', image: 'jade-2-3' },
      { name: '温室', image: 'jade-2-4' },
    ],
    3: [
      { name: '群山', image: 'jade-3' },
      { name: '雨林', image: 'jade-3-1' },
      { name: '草原', image: 'jade-3-2' },
    ],
  },
  sapphire: {
    1: [
      { name: '浅滩', image: 'sapphire-1' },
      { name: '青花', image: 'sapphire-1-1' },
      { name: '蓝莓', image: 'sapphire-1-2' },
      { name: '绣球', image: 'sapphire-1-3' },
      { name: '蓝瓶', image: 'sapphire-1-4' },
      { name: '风铃', image: 'sapphire-1-5' },
      { name: '雨窗', image: 'sapphire-1-6' },
    ],
    2: [
      { name: '港湾', image: 'sapphire-2' },
      { name: '湖畔', image: 'sapphire-2-1' },
      { name: '蓝屋', image: 'sapphire-2-2' },
      { name: '飞瀑', image: 'sapphire-2-3' },
      { name: '渔村', image: 'sapphire-2-4' },
    ],
    3: [
      { name: '远洋', image: 'sapphire-3' },
      { name: '冰洞', image: 'sapphire-3-1' },
      { name: '晴空', image: 'sapphire-3-2' },
    ],
  },
  amethyst: {
    1: [
      { name: '墨砚', image: 'onyx-1' },
      { name: '铁壶', image: 'onyx-1-1' },
      { name: '油灯', image: 'onyx-1-2' },
      { name: '黑盏', image: 'onyx-1-3' },
      { name: '炭炉', image: 'onyx-1-4' },
      { name: '夜雨', image: 'onyx-1-5' },
      { name: '烛书', image: 'onyx-1-6' },
    ],
    2: [
      { name: '夜巷', image: 'onyx-2' },
      { name: '夜渡', image: 'onyx-2-1' },
      { name: '夜宅', image: 'onyx-2-2' },
      { name: '矿洞', image: 'onyx-2-3' },
      { name: '夜站', image: 'onyx-2-4' },
    ],
    3: [
      { name: '星夜', image: 'onyx-3' },
      { name: '月海', image: 'onyx-3-1' },
      { name: '银河', image: 'onyx-3-2' },
    ],
  },
};

/** The scene of one card (its pattern index is the last part of the id, e.g. `t1-ruby-3`). */
export function sceneOf(card: Pick<GemCard, 'id' | 'tier' | 'bonus'>): { name: string; image: string } {
  const list = CARD_SCENES[card.bonus][card.tier];
  const idx = Number(card.id.split('-').pop());
  return list[Number.isInteger(idx) && idx >= 0 && idx < list.length ? idx : 0];
}

/**
 * Gems inside log text are written as `[gem:<color>]` and drawn as icons by the client,
 * so players see the gem itself instead of having to learn its name.
 */
export function gemToken(color: TokenColor): string {
  return `[gem:${color}]`;
}
export const GEM_TOKEN_RE = /\[gem:(ruby|amber|jade|sapphire|amethyst|gold)\]/g;

/** Card tiers are shown as stars only. */
export const TIER_NAMES: Record<CardTier, string> = { 1: '★', 2: '★★', 3: '★★★' };

export const TOKEN_LIMIT = 10;
export const MAX_RESERVED = 3;
export const GOLD_SUPPLY = 5;
export const MARKET_SIZE = 4;

export function gemSupplyFor(playerCount: number): number {
  if (playerCount <= 2) return 4;
  if (playerCount === 3) return 5;
  return 7;
}

/**
 * Cost patterns, written relative to a card's own color: offset 0 = the card's own color,
 * 1..4 = the following colors in GEM_COLORS order (wrapping). Every pattern is applied to
 * all five colors, so each color has the same mix of cards.
 *   Tier 1: 7 × 5 = 35 cards, Tier 2: 5 × 5 = 25 cards, Tier 3: 3 × 5 = 15 cards.
 */
interface Pattern {
  points: number;
  cost: Array<[offset: number, amount: number]>;
}

const PATTERNS: Record<CardTier, Pattern[]> = {
  1: [
    { points: 0, cost: [[1, 1], [2, 1], [3, 1], [4, 1]] },
    { points: 0, cost: [[1, 2], [3, 1]] },
    { points: 0, cost: [[2, 2], [4, 1]] },
    { points: 0, cost: [[3, 3]] },
    { points: 0, cost: [[0, 1], [1, 1], [4, 2]] },
    { points: 0, cost: [[1, 2], [2, 2]] },
    { points: 1, cost: [[4, 4]] },
  ],
  2: [
    { points: 1, cost: [[1, 2], [2, 2], [3, 2]] },
    { points: 1, cost: [[0, 2], [3, 3], [4, 2]] },
    { points: 2, cost: [[2, 5]] },
    { points: 2, cost: [[1, 4], [2, 2], [4, 1]] },
    { points: 3, cost: [[0, 6]] },
  ],
  3: [
    { points: 3, cost: [[1, 3], [2, 3], [3, 5], [4, 3]] },
    { points: 4, cost: [[4, 7]] },
    { points: 5, cost: [[0, 3], [4, 7]] },
  ],
};

function buildDeck(tier: CardTier): GemCard[] {
  const cards: GemCard[] = [];
  PATTERNS[tier].forEach((pattern, p) => {
    GEM_COLORS.forEach((bonus, colorIdx) => {
      const cost: Partial<GemCounts> = {};
      for (const [offset, amount] of pattern.cost) {
        const color = GEM_COLORS[(colorIdx + offset) % GEM_COLORS.length];
        cost[color] = (cost[color] ?? 0) + amount;
      }
      cards.push({ id: `t${tier}-${bonus}-${p}`, tier, bonus, points: pattern.points, cost });
    });
  });
  return cards;
}

export const ALL_CARDS: Record<CardTier, GemCard[]> = {
  1: buildDeck(1),
  2: buildDeck(2),
  3: buildDeck(3),
};

export const CARD_BY_ID: Record<string, GemCard> = Object.fromEntries(
  ([1, 2, 3] as CardTier[]).flatMap((t) => ALL_CARDS[t].map((c) => [c.id, c])),
);

/**
 * Eight original patrons; each visits once your cards cover the listed bonuses.
 * Two-color patrons ask 4+3 (not 4+4): in simulated 4-player games 4+4 visited only ~16% of the
 * time vs ~62% for the 3+3+3 ones; 4+3 brings them to ~42%.
 */
export const ALL_PATRONS: GemPatron[] = [
  { id: 'p1', portrait: 1, name: '绸缎庄少东家', quote: '要配得上新到的云锦', points: 3, requires: { ruby: 3, amber: 4 } },
  { id: 'p2', portrait: 2, name: '远洋船长', quote: '给我压舱的好宝贝', points: 3, requires: { jade: 3, sapphire: 4 } },
  { id: 'p3', portrait: 3, name: '戏班名角', quote: '台上一亮相，满堂彩', points: 3, requires: { amethyst: 3, ruby: 4 } },
  { id: 'p4', portrait: 4, name: '告老翰林', quote: '一方好砚，一枚好章', points: 3, requires: { amber: 3, jade: 3, sapphire: 3 } },
  { id: 'p5', portrait: 5, name: '茶庄女掌柜', quote: '茶要好，簪子也要好', points: 3, requires: { sapphire: 3, amethyst: 3, ruby: 3 } },
  { id: 'p6', portrait: 6, name: '宫廷画师', quote: '颜色要正，光要透', points: 3, requires: { ruby: 3, jade: 3, amethyst: 3 } },
  { id: 'p7', portrait: 7, name: '新嫁娘', quote: '一辈子就戴这一回', points: 3, requires: { amber: 3, sapphire: 3, amethyst: 3 } },
  { id: 'p8', portrait: 8, name: '古董收藏家', quote: '老手艺，我认得出', points: 3, requires: { ruby: 3, amber: 3, jade: 3 } },
];
