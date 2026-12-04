import {
  ARK_MAP_DEFS,
  cellKey,
  hexNeighbors,
  parseCellKey,
  type ArkMapCellDef,
  type ArkMapId,
  type ArkPlacedBuilding,
} from '@partygame/shared';
import { ARK_ICO, ARK_PARTNER_ZOO_SHAPE, ARK_RESEARCH_ART, ARK_UNIVERSITY_CREST, arkBuildingTileArt } from './ArkPieces';

const A = '/assets/arknova';

/** Special map spaces drawn on the zoo map, as a picture only; their words live in the cell detail. */
export type ArkSpecialId = 'tower' | 'outdoor' | 'lake' | 'harbor' | 'restaurant' | 'restaurantSide' | 'institute' | 'icecream' | 'starhill';

/** Which specialSpaces list on the map data each special reads from. */
const SPECIAL_SOURCE: Record<ArkSpecialId, string> = {
  tower: 'observation_tower',
  outdoor: 'outdoor_area',
  lake: 'silver_lake',
  harbor: 'harbor_connecting_building_space',
  restaurant: 'park_restaurant',
  restaurantSide: 'restaurant_adjacent_spaces',
  institute: 'institute_connecting_building_space',
  icecream: 'kiosk_bonus',
  starhill: 'H',
};

export const ARK_SPECIAL_NAME: Record<ArkSpecialId, string> = {
  tower: '瞭望塔',
  outdoor: '户外区',
  lake: '镜湖',
  harbor: '商业港连接格',
  restaurant: '公园餐厅',
  restaurantSide: '餐厅旁的格子',
  institute: '科研所连接格',
  icecream: '冰淇淋亭奖励格',
  starhill: '星光山丘格',
};

/** Round badge (Astra, reviews/arknova-map-icons) plus older art to fall back on; null = no mark on the map. */
export const ARK_SPECIAL_ART: Record<ArkSpecialId, { srcs: string[]; tint: string } | null> = {
  tower: { srcs: [`${A}/sp-tower.webp`], tint: '#6B4F2A' },
  outdoor: { srcs: [`${A}/sp-outdoor.webp`], tint: '#4F8A3A' },
  lake: null,
  harbor: { srcs: [`${A}/sp-harbor.webp`], tint: '#2F6E8F' },
  restaurant: { srcs: [`${A}/sp-restaurant.webp`], tint: '#B8562E' },
  restaurantSide: null,
  institute: { srcs: [`${A}/sp-institute.webp`, ARK_RESEARCH_ART.institute], tint: '#0E7490' },
  icecream: { srcs: [`${A}/sp-icecream.webp`], tint: '#D9608A' },
  starhill: { srcs: [`${A}/sp-starhill.webp`], tint: '#7A4FB0' },
};

/** Specials on one hex of a map, most important first. */
export function arkCellSpecials(mapId: ArkMapId, ck: string): ArkSpecialId[] {
  const sp = ARK_MAP_DEFS[mapId].specialSpaces;
  const [q, r] = parseCellKey(ck);
  return (Object.keys(SPECIAL_SOURCE) as ArkSpecialId[]).filter((id) =>
    (sp[SPECIAL_SOURCE[id]] ?? []).some(([sq, sr]) => sq === q && sr === r),
  );
}

function coveredCount(mapId: ArkMapId, buildings: ArkPlacedBuilding[], source: string): [number, number] {
  const list = ARK_MAP_DEFS[mapId].specialSpaces[source] ?? [];
  const covered = new Set(buildings.flatMap((b) => b.cells));
  return [list.filter(([q, r]) => covered.has(cellKey(q, r))).length, list.length];
}

/** Rule of one special, with how far this zoo has got where that matters. */
export function arkSpecialRule(id: ArkSpecialId, mapId: ArkMapId, buildings: ArkPlacedBuilding[]): string {
  switch (id) {
    case 'tower':
      return '紧挨瞭望塔的空标准围栏住进动物时，魅力 +2。瞭望塔本身是岩石，不能建造。';
    case 'outdoor':
      return '紧挨户外区建的标准围栏，容量多算 2 格（能住更大的动物）。户外区本身是水域，不能建造。';
    case 'lake':
      return '镜湖公园中央湖泊的一部分，算水域：不能建造，紧挨它的围栏算紧挨水域。';
    case 'harbor': {
      const [n] = coveredCount(mapId, buildings, SPECIAL_SOURCE.harbor);
      return `用建筑盖住这格后，每回合可以弃 1 张手牌换 3 金（每回合 1 次）。${n > 0 ? '已盖住，已生效。' : '还没盖住。'}`;
    }
    case 'restaurant': {
      const covered = new Set(buildings.flatMap((b) => b.cells));
      const cells = new Set(ARK_MAP_DEFS[mapId].cells.map((c) => cellKey(c.q, c.r)));
      const [rq, rr] = (ARK_MAP_DEFS[mapId].specialSpaces.park_restaurant ?? [[0, 0]])[0];
      const around = hexNeighbors(rq, rr).map(([q, r]) => cellKey(q, r)).filter((k) => cells.has(k));
      const n = around.filter((k) => covered.has(k)).length;
      return `中场休息时，紧挨餐厅的格子每被建筑盖住 1 格，+1 金。现在盖住了 ${n} / ${around.length} 格，每次休息 +${n} 金。餐厅本身是岩石，不能建造。`;
    }
    case 'restaurantSide':
      return '紧挨公园餐厅：被建筑盖住后，每次中场休息多拿 1 金。';
    case 'institute': {
      const [n] = coveredCount(mapId, buildings, SPECIAL_SOURCE.institute);
      return `用建筑盖住这格后，打出动物牌时可以无视 1 项前置条件。${n > 0 ? '已盖住，已生效。' : '还没盖住。'}`;
    }
    case 'icecream': {
      const [n, all] = coveredCount(mapId, buildings, SPECIAL_SOURCE.icecream);
      return `地图上共 ${all} 格，全部被建筑盖住后，中场休息时每座售货亭再 +1 金。现在盖住了 ${n} / ${all} 格。`;
    }
    case 'starhill': {
      const [n, all] = coveredCount(mapId, buildings, SPECIAL_SOURCE.starhill);
      return `每盖住 1 格，就从牌库翻牌，直到翻出 1 张赞助商卡加入手牌。地图上共 ${all} 格，全部盖住后，赞助商卡的等级要求 -1。现在盖住了 ${n} / ${all} 格。`;
    }
  }
}

/** Picture for a hex bonus on the map, best first; the last entry is the older stand-in. */
export function arkBonusArt(bonus: string): { srcs: string[]; count: number; round: boolean } {
  switch (bonus) {
    case 'money2':
      return { srcs: [`${A}/bonus-money2.webp`, ARK_ICO.money], count: 1, round: false };
    case 'money5':
      return { srcs: [`${A}/bonus-money5.webp`, ARK_ICO.money], count: 1, round: false };
    case 'money10':
      return { srcs: [`${A}/bonus-money10.webp`, ARK_ICO.money], count: 1, round: false };
    case 'rep1':
      return { srcs: [ARK_ICO.reputation], count: 1, round: false };
    case 'rep2':
      return { srcs: [ARK_ICO.reputation], count: 2, round: false };
    case 'xtoken':
      return { srcs: [ARK_ICO.xtoken], count: 1, round: false };
    case 'card':
      return { srcs: [ARK_ICO.card], count: 1, round: false };
    case 'worker1':
      return { srcs: [ARK_ICO.worker], count: 1, round: false };
    case 'clever':
      return { srcs: [`${A}/bonus-clever.webp`, ARK_ICO.upgrade], count: 1, round: false };
    case 'multiplier':
      return { srcs: [`${A}/bonus-multiplier.webp`], count: 1, round: false };
    case 'sponsor_for_money':
      return { srcs: [`${A}/bonus-sponsor.webp`, ARK_ICO.card], count: 1, round: false };
    case 'university':
      return { srcs: [ARK_UNIVERSITY_CREST.science2[0], ARK_UNIVERSITY_CREST.science2[1]], count: 1, round: true };
    case 'partner_zoo':
      return { srcs: ARK_PARTNER_ZOO_SHAPE.africa, count: 1, round: true };
    case 'kiosk':
      return { srcs: [arkBuildingTileArt('kiosk', true)], count: 1, round: true };
    default:
      return { srcs: [], count: 1, round: false };
  }
}

export const ARK_BUILD2_ART = [`${A}/map-build2.webp`, ARK_ICO.upgrade];

/** One-line name of a bare hex, e.g. 「水域」 or 「瞭望塔」. */
export function arkCellTitle(c: ArkMapCellDef, specials: ArkSpecialId[]): string {
  const main = specials.find((s) => s !== 'restaurantSide' && s !== 'lake');
  if (main) return ARK_SPECIAL_NAME[main];
  if (c.terrain === 'water') return specials.includes('lake') ? '镜湖（水域）' : '水域';
  if (c.terrain === 'rock') return '岩石';
  return c.build2Only ? '空地（需建造 II）' : '空地';
}
