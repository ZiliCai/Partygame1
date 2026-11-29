import type { BotLevel } from '../../types/common.js';
import type { CitCharId, CitColor, CitConfig, CitDistrictDef } from './types.js';

export const CIT_MIN_PLAYERS = 2;
export const CIT_MAX_PLAYERS = 7;
export const CIT_START_GOLD = 2;
export const CIT_START_HAND = 4;
export const CIT_MAX_EVENTS = 60;
export const CIT_MAX_LOG = 50;
export const CIT_ROUND_LIMIT = 40;

export const CIT_COLORS: CitColor[] = ['noble', 'religious', 'trade', 'military', 'unique'];

export const CIT_COLOR_META: Record<
  CitColor,
  { name: string; hex: string; soft: string; border: string; art: string }
> = {
  noble: {
    name: '贵族',
    hex: '#C48A1A',
    soft: '#FDF5DF',
    border: '#E5C375',
    art: '/assets/citadels/dist-noble.webp',
  },
  religious: {
    name: '宗教',
    hex: '#2B5B9E',
    soft: '#EAF2FC',
    border: '#9BB9E2',
    art: '/assets/citadels/dist-religious.webp',
  },
  trade: {
    name: '商业',
    hex: '#257A52',
    soft: '#E9F7EF',
    border: '#93CEAE',
    art: '/assets/citadels/dist-trade.webp',
  },
  military: {
    name: '军事',
    hex: '#B0302E',
    soft: '#FCECEC',
    border: '#E3A1A0',
    art: '/assets/citadels/dist-military.webp',
  },
  unique: {
    name: '特殊',
    hex: '#6D3E99',
    soft: '#F4ECFC',
    border: '#C4A5E0',
    art: '/assets/citadels/dist-unique.webp',
  },
};

export interface CitCharMeta {
  id: CitCharId;
  name: string;
  taxColor: CitColor | null;
  shortDesc: string;
  art: string;
}

export const CIT_CHARACTERS: Record<CitCharId, CitCharMeta> = {
  1: {
    id: 1,
    name: '刺客',
    taxColor: null,
    shortDesc: '指定 2–8 号中一个角色，对方本轮跳过回合。',
    art: '/assets/citadels/char-1.webp',
  },
  2: {
    id: 2,
    name: '盗贼',
    taxColor: null,
    shortDesc: '指定 3–8 号中未被刺杀的角色，对方行动时交出全部金币。',
    art: '/assets/citadels/char-2.webp',
  },
  3: {
    id: 3,
    name: '魔术师',
    taxColor: null,
    shortDesc: '与任意一位玩家交换全部手牌，或弃掉任意手牌重摸等量牌。',
    art: '/assets/citadels/char-3.webp',
  },
  4: {
    id: 4,
    name: '国王',
    taxColor: 'noble',
    shortDesc: '获得皇冠（下轮先选），每座贵族（黄）建筑 +1 金。',
    art: '/assets/citadels/char-4.webp',
  },
  5: {
    id: 5,
    name: '主教',
    taxColor: 'religious',
    shortDesc: '城市免疫军阀摧毁，每座宗教（蓝）建筑 +1 金。',
    art: '/assets/citadels/char-5.webp',
  },
  6: {
    id: 6,
    name: '商人',
    taxColor: 'trade',
    shortDesc: '额外获得 1 枚金币，每座商业（绿）建筑 +1 金。',
    art: '/assets/citadels/char-6.webp',
  },
  7: {
    id: 7,
    name: '建筑师',
    taxColor: null,
    shortDesc: '额外摸 2 张地区牌，本回合最多可建造 3 座建筑。',
    art: '/assets/citadels/char-7.webp',
  },
  8: {
    id: 8,
    name: '军阀',
    taxColor: 'military',
    shortDesc: '每座军事（红）建筑 +1 金；可花「造价 − 1」金摧毁一座建筑。',
    art: '/assets/citadels/char-8.webp',
  },
};

export const CIT_CHAR_IDS: CitCharId[] = [1, 2, 3, 4, 5, 6, 7, 8];

/** Classic 66-card base district deck (Bruno Faidutti's Citadels). */
export const CIT_DISTRICTS: CitDistrictDef[] = [
  // Noble (Yellow) — 12 cards
  { id: 'manor', name: '庄园', color: 'noble', cost: 3, copies: 5 },
  { id: 'castle', name: '城堡', color: 'noble', cost: 4, copies: 4 },
  { id: 'palace', name: '宫殿', color: 'noble', cost: 5, copies: 3 },
  // Religious (Blue) — 11 cards
  { id: 'temple', name: '神庙', color: 'religious', cost: 1, copies: 3 },
  { id: 'church', name: '教堂', color: 'religious', cost: 2, copies: 3 },
  { id: 'monastery', name: '修道院', color: 'religious', cost: 3, copies: 3 },
  { id: 'cathedral', name: '大教堂', color: 'religious', cost: 5, copies: 2 },
  // Trade (Green) — 20 cards
  { id: 'tavern', name: '酒馆', color: 'trade', cost: 1, copies: 5 },
  { id: 'market', name: '市场', color: 'trade', cost: 2, copies: 4 },
  { id: 'trading_post', name: '交易站', color: 'trade', cost: 2, copies: 3 },
  { id: 'docks', name: '码头', color: 'trade', cost: 3, copies: 3 },
  { id: 'harbor', name: '港口', color: 'trade', cost: 4, copies: 3 },
  { id: 'town_hall', name: '市政厅', color: 'trade', cost: 5, copies: 2 },
  // Military (Red) — 11 cards
  { id: 'watchtower', name: '瞭望塔', color: 'military', cost: 1, copies: 3 },
  { id: 'prison', name: '监狱', color: 'military', cost: 2, copies: 3 },
  { id: 'battlefield', name: '战场', color: 'military', cost: 3, copies: 3 },
  { id: 'fortress', name: '要塞', color: 'military', cost: 5, copies: 2 },
  // Unique (Purple) — 12 cards (11 kinds; Keep ×2)
  {
    id: 'haunted_city',
    name: '幽灵城',
    color: 'unique',
    cost: 2,
    copies: 1,
    ability: '计分时可视为任意一种颜色（最后一轮建成的除外）。',
  },
  {
    id: 'keep',
    name: '堡垒',
    color: 'unique',
    cost: 3,
    copies: 2,
    ability: '免疫军阀摧毁。',
  },
  {
    id: 'laboratory',
    name: '实验室',
    color: 'unique',
    cost: 5,
    copies: 1,
    ability: '每回合一次，弃 1 张手牌换 1 枚金币。',
  },
  {
    id: 'smithy',
    name: '铁匠铺',
    color: 'unique',
    cost: 5,
    copies: 1,
    ability: '每回合一次，花 2 枚金币摸 3 张地区牌。',
  },
  {
    id: 'observatory',
    name: '天文台',
    color: 'unique',
    cost: 5,
    copies: 1,
    ability: '回合摸牌改为摸 3 张选 1 张。',
  },
  {
    id: 'graveyard',
    name: '墓地',
    color: 'unique',
    cost: 5,
    copies: 1,
    ability: '军阀摧毁建筑时，可花 1 枚金币将该牌收入手牌（本人为军阀时不可用）。',
  },
  {
    id: 'school_of_magic',
    name: '魔法学院',
    color: 'unique',
    cost: 6,
    copies: 1,
    ability: '按颜色收税时，视为对应的任意颜色。',
  },
  {
    id: 'library',
    name: '图书馆',
    color: 'unique',
    cost: 6,
    copies: 1,
    ability: '回合摸牌时，抽到的牌全部保留。',
  },
  {
    id: 'great_wall',
    name: '长城',
    color: 'unique',
    cost: 6,
    copies: 1,
    ability: '军阀摧毁你城中其他建筑时，费用额外 +1 金。',
  },
  {
    id: 'university',
    name: '大学',
    color: 'unique',
    cost: 6,
    bonusPoints: 2,
    copies: 1,
    ability: '造价 6 金，终局计 8 分（额外 +2 分）。',
  },
  {
    id: 'dragon_gate',
    name: '龙门',
    color: 'unique',
    cost: 6,
    bonusPoints: 2,
    copies: 1,
    ability: '造价 6 金，终局计 8 分（额外 +2 分）。',
  },
];

const DISTRICT_MAP = new Map<string, CitDistrictDef>(CIT_DISTRICTS.map((d) => [d.id, d]));

export function citDistrict(cardId: string): CitDistrictDef {
  const def = DISTRICT_MAP.get(cardId);
  if (!def) throw new Error(`未知地区牌：${cardId}`);
  return def;
}

export function buildCitDeck(): string[] {
  const deck: string[] = [];
  for (const d of CIT_DISTRICTS) {
    for (let i = 0; i < d.copies; i += 1) deck.push(d.id);
  }
  return deck;
}

export const CIT_BOT_DESCRIPTIONS: Record<BotLevel, string> = {
  easy: '按手头能建的牌随便选角色和建筑，不太防刺杀和军阀。',
  normal: '会结合城市颜色拿税收角色、挑性价比高的建筑，并针对领先者出刺客或军阀。',
  hard: '会根据暗抽剩余池推算对手身份、抢先收尾与五色奖励，精准刺杀、偷窃并避开针对。',
};

export function getDefaultCitConfig(): CitConfig {
  return { targetDistricts: 8 };
}

export function normalizeCitConfig(raw: unknown): CitConfig {
  if (!raw || typeof raw !== 'object') return getDefaultCitConfig();
  const o = raw as Record<string, unknown>;
  return {
    targetDistricts: o.targetDistricts === 7 ? 7 : 8,
  };
}
