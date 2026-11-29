import type { BotLevel } from '../../types/common.js';
import type { BuildingCounts, BuildingDef, BuildingKind, LandmarkDef, LandmarkId, MarketRow, ValleyCategory } from './types.js';

export const START_COINS = 3;

/** Same purse for every seat, like the classic game. `order` is relative to the random first player. */
export function startingCoins(_order: number, _playerCount: number): number {
  return START_COINS;
}

export const START_BUILDINGS: BuildingKind[] = ['rice', 'bakery'];
/** Coins handed out when you reach the build step with an empty purse. */
export const EMPTY_PURSE_AID = 1;

export const CATEGORY_NAMES: Record<ValleyCategory, string> = {
  field: '田园',
  shop: '作坊',
  food: '食肆',
  estate: '庄园',
};

/** Values follow the proven classic curve; 鱼塘 and 面馆 are our own extra cards. */
export const BUILDINGS: BuildingDef[] = [
  { kind: 'rice', name: '稻田', category: 'field', numbers: [1], cost: 1, payout: 1, copies: 6, desc: '任何人掷出 1：得 1金' },
  { kind: 'ranch', name: '牧场', category: 'field', numbers: [2], cost: 1, payout: 1, copies: 6, desc: '任何人掷出 2：得 1金' },
  { kind: 'bamboo', name: '竹林', category: 'field', numbers: [5], cost: 3, payout: 1, copies: 6, desc: '任何人掷出 5：得 1金' },
  { kind: 'pond', name: '鱼塘', category: 'field', numbers: [8], cost: 4, payout: 2, copies: 6, desc: '任何人掷出 8：得 2金' },
  { kind: 'tea', name: '茶园', category: 'field', numbers: [10], cost: 3, payout: 3, copies: 6, desc: '任何人掷出 10：得 3金' },
  { kind: 'mine', name: '矿山', category: 'field', numbers: [9], cost: 6, payout: 5, copies: 6, desc: '任何人掷出 9：得 5金' },
  { kind: 'bakery', name: '糕点铺', category: 'shop', numbers: [2, 3], cost: 1, payout: 1, copies: 6, desc: '自己掷出 2–3：得 1金' },
  { kind: 'grocery', name: '杂货铺', category: 'shop', numbers: [4], cost: 2, payout: 3, copies: 6, desc: '自己掷出 4：得 3金' },
  { kind: 'weaver', name: '织坊', category: 'shop', numbers: [7], cost: 5, payout: 3, combo: ['ranch'], copies: 6, desc: '自己掷出 7：每座牧场得 3金' },
  { kind: 'carpenter', name: '木工坊', category: 'shop', numbers: [8], cost: 3, payout: 3, combo: ['bamboo', 'mine'], copies: 6, desc: '自己掷出 8：每座竹林、矿山得 3金' },
  { kind: 'pickle', name: '酱园', category: 'shop', numbers: [11, 12], cost: 2, payout: 2, combo: ['rice', 'tea'], copies: 6, desc: '自己掷出 11–12：每座稻田、茶园得 2金' },
  { kind: 'teastall', name: '茶摊', category: 'food', numbers: [3], cost: 2, payout: 1, copies: 6, desc: '别人掷出 3：收掷骰者 1金' },
  { kind: 'tavern', name: '酒楼', category: 'food', numbers: [9, 10], cost: 3, payout: 2, copies: 6, desc: '别人掷出 9–10：收掷骰者 2金' },
  { kind: 'noodle', name: '面馆', category: 'food', numbers: [7], cost: 4, payout: 2, copies: 6, desc: '别人掷出 7：收掷骰者 2金' },
  { kind: 'fair', name: '庙会', category: 'estate', numbers: [6], cost: 6, payout: 2, estate: 'each', copies: 4, desc: '自己掷出 6：每位其他玩家给你 2金（限 1 座）' },
  { kind: 'pawn', name: '钱庄', category: 'estate', numbers: [6], cost: 7, payout: 5, estate: 'choose', copies: 4, desc: '自己掷出 6：点名一位玩家，拿他 5金（限 1 座）' },
  { kind: 'exchange', name: '换铺', category: 'estate', numbers: [6], cost: 8, payout: 0, estate: 'swap', copies: 4, desc: '自己掷出 6：可以和任意一位玩家交换一座非庄园建筑（限 1 座）' },
];

export const BUILDING_KINDS: BuildingKind[] = BUILDINGS.map((b) => b.kind);
export const BUILDING_BY_KIND = Object.fromEntries(BUILDINGS.map((b) => [b.kind, b])) as Record<BuildingKind, BuildingDef>;

/** Built in any order; the fourth one wins the game immediately. */
export const LANDMARKS: LandmarkDef[] = [
  { id: 'windmill', name: '风车', cost: 4, title: '双骰', desc: '可以选择掷 1 颗或 2 颗骰子' },
  { id: 'arch', name: '灯会牌坊', cost: 10, title: '客似云来', desc: '你的糕点铺、杂货铺和食肆每次多得 1金' },
  { id: 'observatory', name: '观星台', cost: 16, title: '好事成双', desc: '掷出对子时，再来一回合' },
  { id: 'bell', name: '钟楼', cost: 22, title: '晨钟再响', desc: '每回合可以重掷一次' },
];

export const LANDMARK_BY_ID = Object.fromEntries(LANDMARKS.map((l) => [l.id, l])) as Record<LandmarkId, LandmarkDef>;

export function emptyBuildings(): BuildingCounts {
  return Object.fromEntries(BUILDING_KINDS.map((k) => [k, 0])) as BuildingCounts;
}

/** A building is shown in the 1–6 row when its lowest trigger is 6 or less. */
export function marketRowOf(kind: BuildingKind): MarketRow {
  return Math.min(...BUILDING_BY_KIND[kind].numbers) <= 6 ? 'low' : 'high';
}

/** Kept as a function so table-size pricing can come back without touching callers. */
export function buildingCost(def: BuildingDef, _playerCount: number): number {
  return def.cost;
}

/** Bot level blurbs for the add-bot sheet. */
export const VALLEY_BOT_LEVEL_DESCRIPTIONS: Record<BotLevel, string> = {
  easy: '随手买便宜的建筑，有钱就建地标。',
  normal: '看已有原料和对手的风车选建筑，成形后攒钱建地标。',
  hard: '算准哪一步离建齐地标最近，会用钱庄和换铺针对领先者。',
};
