import * as source from '../../../packages/shared/src/games/valley/data.js';
import { rules } from '../variants.js';
import type { BuildingDef, BuildingKind, LandmarkDef } from './types.js';

export {
  START_BUILDINGS, LUCK_CAP, SHRINE_LUCK_BONUS, LANDMARK_ROW, emptyBuildings, buildingCost,
  BUILDING_KINDS, CATEGORY_NAMES
} from '../../../packages/shared/src/games/valley/data.js';
export const BUILDINGS: BuildingDef[] = source.BUILDINGS.map(b => ({ ...b, ...rules.buildings?.[b.kind] }));
export const LANDMARKS: LandmarkDef[] = source.LANDMARKS.map(l => ({
  ...l, cost: l.cost + (rules.landmarkAdd ?? 0), ...rules.landmarks?.[l.id],
}));
export const BUILDING_BY_KIND = Object.fromEntries(BUILDINGS.map(b => [b.kind, b])) as typeof source.BUILDING_BY_KIND;
export const LANDMARK_BY_ID = Object.fromEntries(LANDMARKS.map(l => [l.id, l])) as typeof source.LANDMARK_BY_ID;
export const START_COINS = source.START_COINS;
export const MARKET_ROW_STALLS = rules.rowStalls ?? source.MARKET_ROW_STALLS;
export const startCoins = (players: number, order: number) => rules.startCoins?.[players]?.[order] ?? START_COINS + order;
export const windmillCost = (players: number) => rules.windmill?.[players] ?? source.windmillCost(players);
export const marketRowOf = (kind: BuildingKind) => Math.min(...BUILDING_BY_KIND[kind].numbers) <= 6 ? 'low' : 'high';
