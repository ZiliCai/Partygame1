import { rules } from '../variants.js';
import type { BuildingCounts, BuildingDef, BuildingKind, LandmarkDef, LandmarkId, ValleyCategory } from './types.js';

export const START_COINS = 3;
export const START_BUILDINGS: BuildingKind[] = ['rice', 'bakery'];
export const WINDMILL_COST = rules.windmill ?? 4;
export const MARKET_STALLS = rules.stalls ?? 8;
export const LANDMARK_ROW = 4;
export const LUCK_CAP = rules.luck ?? 3;
/** 神社 raises the cap and the nudge size. */
export const SHRINE_LUCK_BONUS = 2;

export const CATEGORY_NAMES: Record<ValleyCategory, string> = {
  field: '田园',
  shop: '作坊',
  food: '食肆',
  estate: '庄园',
};

export const BUILDINGS: BuildingDef[] = [
  { kind: 'rice', name: '稻田', category: 'field', numbers: [1], cost: 1, payout: 1, copies: 6, desc: '任何人掷出 1：+1' },
  { kind: 'ranch', name: '牧场', category: 'field', numbers: [2], cost: 1, payout: 1, copies: 6, desc: '任何人掷出 2：+1' },
  { kind: 'bamboo', name: '竹林', category: 'field', numbers: [5], cost: 2, payout: 1, copies: 6, desc: '任何人掷出 5：+1' },
  { kind: 'pond', name: '鱼塘', category: 'field', numbers: [8], cost: 4, payout: 2, copies: 6, desc: '任何人掷出 8：+2' },
  { kind: 'tea', name: '茶园', category: 'field', numbers: [10], cost: 3, payout: 3, copies: 6, desc: '任何人掷出 10：+3' },
  { kind: 'mine', name: '矿山', category: 'field', numbers: [11, 12], cost: 5, payout: 3, copies: 6, desc: '任何人掷出 11–12：+3' },
  { kind: 'bakery', name: '糕点铺', category: 'shop', numbers: [2, 3], cost: 1, payout: 1, copies: 6, desc: '自己掷出 2–3：+1' },
  { kind: 'grocery', name: '杂货铺', category: 'shop', numbers: [4], cost: 2, payout: 3, copies: 6, desc: '自己掷出 4：+3' },
  { kind: 'weaver', name: '织坊', category: 'shop', numbers: [6], cost: 4, payout: 2, combo: ['ranch'], copies: 6, desc: '自己掷出 6：每座牧场 +2' },
  { kind: 'carpenter', name: '木工坊', category: 'shop', numbers: [7], cost: 3, payout: 2, combo: ['bamboo', 'mine'], copies: 6, desc: '自己掷出 7：每座竹林、矿山 +2' },
  { kind: 'pickle', name: '酱园', category: 'shop', numbers: [9], cost: 3, payout: 2, combo: ['rice', 'tea'], copies: 6, desc: '自己掷出 9：每座稻田、茶园 +2' },
  { kind: 'teastall', name: '茶摊', category: 'food', numbers: [3], cost: 2, payout: 1, copies: 6, desc: '别人掷出 3：收掷骰者 1' },
  { kind: 'tavern', name: '酒楼', category: 'food', numbers: [7], cost: 5, payout: 2, copies: 6, desc: '别人掷出 7：收掷骰者 2' },
  { kind: 'noodle', name: '面馆', category: 'food', numbers: [10, 11], cost: 3, payout: 2, copies: 6, desc: '别人掷出 10–11：收掷骰者 2' },
  { kind: 'fair', name: '庙会', category: 'estate', numbers: [8], cost: 5, payout: 2, estate: 'each', copies: 4, desc: '自己掷出 8：每位其他玩家给你 2（限 1 座）' },
  { kind: 'pawn', name: '当铺', category: 'estate', numbers: [6], cost: 5, payout: 4, estate: 'richest', copies: 4, desc: '自己掷出 6：从金币最多的其他玩家拿 4（限 1 座）' },
];

for (const def of BUILDINGS) Object.assign(def, rules.buildings?.[def.kind]);

export const BUILDING_KINDS: BuildingKind[] = BUILDINGS.map((b) => b.kind);
export const BUILDING_BY_KIND = Object.fromEntries(BUILDINGS.map((b) => [b.kind, b])) as Record<BuildingKind, BuildingDef>;

export const LANDMARKS: LandmarkDef[] = [
  { id: 'bridge', name: '石桥', cost: 8, fame: 2, desc: '你掷出 1–3 时 +1' },
  { id: 'granary', name: '粮仓', cost: 8, fame: 2, desc: '你的回合没有收入时 +2' },
  { id: 'bell', name: '钟楼', cost: 10, fame: 2, desc: '每回合可重掷一次' },
  { id: 'teahouse', name: '茶馆', cost: 12, fame: 3, desc: '你的作坊每次多得 1' },
  { id: 'lantern', name: '灯会街', cost: 12, fame: 3, desc: '你的食肆每次多收 1' },
  { id: 'dock', name: '码头', cost: 14, fame: 3, desc: '你的田园每次多得 1' },
  { id: 'observatory', name: '观星台', cost: 14, fame: 3, desc: '你掷出对子时再来一回合' },
  { id: 'post', name: '邮局', cost: 16, fame: 4, desc: '每回合开始 +1' },
  { id: 'shrine', name: '神社', cost: 16, fame: 4, desc: '好运签上限 +2，每次可改 ±2' },
  { id: 'gate', name: '城门', cost: 20, fame: 6, desc: '无能力' },
];

for (const def of LANDMARKS) Object.assign(def, rules.landmarks?.[def.id]);

export const LANDMARK_BY_ID = Object.fromEntries(LANDMARKS.map((l) => [l.id, l])) as Record<LandmarkId, LandmarkDef>;

export function emptyBuildings(): BuildingCounts {
  return Object.fromEntries(BUILDING_KINDS.map((k) => [k, 0])) as BuildingCounts;
}

// Parameterized definitions also expose truthful descriptions to review tools.
for (const def of BUILDINGS) {
  if (!rules.buildings?.[def.kind]) continue;
  const points = def.numbers.join('、');
  if (def.category === 'field') def.desc = `任何人掷出 ${points}：+${def.payout}`;
  if (def.category === 'shop') {
    const units = def.combo?.map(k => BUILDING_BY_KIND[k].name).join('、');
    def.desc = `自己掷出 ${points}：${units ? '每座' + units + ' ' : ''}+${def.payout}`;
  }
  if (def.category === 'food') def.desc = `别人掷出 ${points}：收掷骰者 ${def.payout}`;
}
