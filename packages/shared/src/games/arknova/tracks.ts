import type {
  ArkActionId,
  ArkAnimalCategory,
  ArkBonusTileId,
  ArkContinent,
  ArkMapId,
  ArkMapPreset,
  ArkUniversityId,
} from './types.js';

export const ARK_ACTIONS: ArkActionId[] = ['animals', 'build', 'cards', 'association', 'sponsors'];

export const ARK_ACTION_NAMES: Record<ArkActionId, string> = {
  cards: '抽牌',
  build: '建造',
  animals: '动物',
  association: '协会',
  sponsors: '赞助',
};

export const ARK_CONTINENTS: ArkContinent[] = ['africa', 'americas', 'asia', 'australia', 'europe'];

export const ARK_CONTINENT_NAMES: Record<ArkContinent, string> = {
  africa: '非洲',
  americas: '美洲',
  asia: '亚洲',
  australia: '澳洲',
  europe: '欧洲',
};

export const ARK_ANIMAL_CATEGORIES: ArkAnimalCategory[] = [
  'bird',
  'herbivore',
  'predator',
  'primate',
  'reptile',
  'bear',
  'pet',
];

export const ARK_CATEGORY_NAMES: Record<ArkAnimalCategory, string> = {
  bird: '鸟类',
  herbivore: '草食',
  predator: '食肉',
  primate: '灵长',
  reptile: '爬行',
  bear: '熊类',
  pet: '宠物',
};

export const ARK_ICON_NAMES: Record<string, string> = {
  ...ARK_CONTINENT_NAMES,
  ...ARK_CATEGORY_NAMES,
  science: '科研',
  rock: '岩石',
  water: '水域',
};

export const ARK_UNIVERSITIES: ArkUniversityId[] = ['hand', 'science2', 'science_rep'];

export const ARK_UNIVERSITY_INFO: Record<ArkUniversityId, { name: string; desc: string }> = {
  hand: { name: '手牌上限 + 声望大学', desc: '手牌上限由 3 提升至 5，并立即获得 1 点声望。' },
  science2: { name: '双科研大学', desc: '提供 2 个科研图标。' },
  science_rep: { name: '科研 + 声望大学', desc: '提供 1 个科研图标，并立即获得 2 点声望。' },
};

export const ARK_BONUS_TILE_INFO: Record<ArkBonusTileId, { name: string; desc: string }> = {
  money10: { name: '10 金币', desc: '立即获得 10 金。' },
  xtoken3: { name: '3 枚 X 标记', desc: '立即获得 3 枚 X 标记（上限 5）。' },
  reputation2: { name: '2 点声望', desc: '立即获得 2 点声望。' },
  university: { name: '合作大学', desc: '免费获得 1 所可用合作大学及对应槽位奖励。' },
  partner_zoo: { name: '友好动物园', desc: '免费获得 1 座可用友好动物园及对应槽位奖励（3/4 格仍需协会 II）。' },
  enclosure3: { name: '免费 3 格围栏', desc: '立即免费放置 1 个 3 格标准饲养区。' },
  cards3: { name: '拿取 3 张牌', desc: '依次从牌库或声望范围内拿取 3 张牌。' },
  multiplier: { name: '倍增标记 ×2', desc: '将 1 枚倍增标记放到任意 1 张行动牌上。' },
  sponsor: { name: '付费打赞助商', desc: '从手牌打出 1 张赞助商牌，改为支付等同其等级的金币（仍需满足条件）。' },
};

export const ARK_START_MONEY = 25;
export const ARK_MAX_XTOKENS = 5;
export const ARK_HAND_LIMIT = 3;
export const ARK_HAND_LIMIT_UNIVERSITY = 5;
export const ARK_BUILD_COST_PER_SPACE = 2;
export const ARK_PARTNER_ZOO_DISCOUNT = 3;
export const ARK_FULL_COVER_APPEAL = 7;
export const ARK_DISPLAY_SIZE = 6;
export const ARK_MAX_WORKERS = 4;
export const ARK_MAX_PARTNER_ZOOS = 4;
export const ARK_MAX_APPEAL = 113;
export const ARK_MAX_CP = 41;

export const ARK_BREAK_TRACK: Record<number, number> = {
  1: 999, // solo uses round clock instead of break track steps
  2: 9,
  3: 12,
  4: 15,
};

export const ARK_SOLO_ROUNDS = [7, 6, 5, 4, 3, 2] as const;

export const ARK_PROJECTS_ABOVE_BOARD: Record<number, number> = {
  1: 2,
  2: 2,
  3: 3,
  4: 4,
};

export const ARK_BASE_PROJECTS_COUNT: Record<number, number> = {
  1: 3,
  2: 3,
  3: 3,
  4: 4,
};

/** (draw, discard, maySnap) for Cards strength 1..5 */
export const ARK_CARDS_TABLE: Record<'I' | 'II', ReadonlyArray<readonly [number, number, boolean]>> = {
  I: [
    [1, 1, false],
    [1, 0, false],
    [2, 1, false],
    [2, 0, false],
    [3, 1, true],
  ],
  II: [
    [1, 0, false],
    [2, 1, false],
    [2, 0, true],
    [3, 1, true],
    [4, 1, true],
  ],
};

export const ARK_ANIMALS_TABLE: Record<'I' | 'II', readonly number[]> = {
  I: [0, 1, 1, 1, 2],
  II: [1, 1, 2, 2, 2],
};

export const ARK_TASK_VALUES = {
  reputation: 2,
  partner_zoo: 3,
  university: 4,
  project: 5,
} as const;

export const ARK_DONATION_COSTS: Record<number, readonly number[]> = {
  1: [2, 5, 5, 7, 7, 10, 10],
  2: [2, 5, 7, 10],
  3: [2, 5, 5, 7, 7, 10, 10],
  4: [2, 5, 5, 7, 7, 10, 10],
};
export const ARK_DONATION_FINAL_COST = 12;

/** First Appeal value that grants each Break income tier (index 0 => 5 money, ..., index 32 => 37 money). */
export const ARK_INCOME_STARTS = [
  0, 1, 2, 3, 4, 5, 7, 9, 11, 13, 15,
  17, 20, 23, 26, 29, 32, 36, 40, 44, 48, 52,
  56, 61, 66, 71, 76, 81, 86, 91, 96, 102, 108,
] as const;

export function arkAppealIncome(appeal: number): number {
  const clamped = Math.max(0, Math.min(ARK_MAX_APPEAL, appeal));
  let tier = 0;
  for (const start of ARK_INCOME_STARTS) {
    if (clamped >= start) tier += 1;
    else break;
  }
  return 4 + tier;
}

/** Lowest Appeal value corresponding to Conservation space `cp` (0 -> 114, 10 -> 94, 41 -> 1). */
export function arkTargetAppeal(cp: number): number {
  const c = Math.max(0, cp);
  return c <= 10 ? 114 - 2 * c : 124 - 3 * c;
}

/** Revised official Ark Nova score (crossover = 100 points). */
export function arkFinalScore(appeal: number, cp: number): number {
  return 100 + appeal - arkTargetAppeal(cp);
}

/** Original track difference (>= 0 means Appeal & Conservation markers have met or crossed). */
export function arkNetCrossover(appeal: number, cp: number): number {
  return appeal - arkTargetAppeal(cp);
}

export const ARK_REPUTATION_MAX = 15;
export const ARK_REPUTATION_CAP_I = 9;

export const ARK_REPUTATION_BONUS: Partial<Record<number, 'upgrade' | 'worker' | 'card' | 'conservation' | 'xtoken'>> = {
  5: 'upgrade',
  8: 'worker',
  10: 'card',
  11: 'conservation',
  12: 'xtoken',
  13: 'card',
  14: 'conservation',
  15: 'xtoken',
};

export function arkReputationMaxFolder(rep: number): number {
  const tops = [1, 3, 6, 9, 12, 15];
  for (let i = 0; i < tops.length; i++) {
    if (rep <= tops[i]) return i + 1;
  }
  return 6;
}

export function arkFolderMinReputation(folderOneBased: number): number {
  if (folderOneBased <= 1) return 1;
  return [1, 3, 6, 9, 12][Math.min(4, folderOneBased - 2)] + 1;
}

export const ARK_PLACEMENT_BONUSES: Record<string, Array<[string, number]>> = {
  money2: [['money', 2]],
  money5: [['money', 5]],
  money10: [['money', 10]],
  xtoken: [['xtoken', 1]],
  rep1: [['reputation', 1]],
  rep2: [['reputation', 2]],
  card: [['card', 1]],
  clever: [['clever', 1]],
  kiosk: [['kiosk', 1]],
  worker1: [['worker', 1]],
  partner_zoo: [['partner_zoo', 1]],
  university: [['university', 1]],
  multiplier: [['multiplier', 1]],
  sponsor_for_money: [['sponsor_for_money', 1]],
};

export const ARK_ALL_ADVANCED_MAPS: ArkMapId[] = [
  'plan1',
  'plan2',
  'plan3',
  'plan4',
  'plan5',
  'plan6',
  'plan7',
  'plan8',
];

export const ARK_MAP_PRESET_NAMES: Record<ArkMapPreset, string> = {
  map0: '地图 0（标准对称）',
  mapA: '地图 A（新手引导）',
  same_random: '进阶同图（1–8 随机同图）',
  asymmetric: '进阶异构（各抽 1–8 地图）',
};
