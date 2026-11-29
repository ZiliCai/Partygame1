import { ARK_MAP_DEFS } from './maps-data.js';
import type {
  ArkBuildingKind,
  ArkMapCellDef,
  ArkMapDef,
  ArkMapId,
  ArkPlacedBuilding,
  ArkTerrain,
} from './types.js';

export { ARK_MAP_DEFS };

export const ARK_HEX_DIRS: ReadonlyArray<readonly [number, number]> = [
  [0, -1], // N
  [1, -1], // NE
  [1, 0],  // SE
  [0, 1],  // S
  [-1, 1], // SW
  [-1, 0], // NW
];

export const ARK_BUILDING_NAMES: Record<ArkBuildingKind, string> = {
  enclosure: '标准围栏',
  kiosk: '售货亭',
  pavilion: '休憩亭',
  petting_zoo: '宠物园',
  reptile_house: '爬行馆',
  aviary: '大型鸟舍',
  unique: '独特建筑',
};

export const ARK_MAP_BONUS_NAMES: Record<string, string> = {
  money2: '2 金',
  money5: '5 金',
  money10: '10 金',
  xtoken: '1 枚 X 标记',
  rep1: '1 点声望',
  rep2: '2 点声望',
  card: '1 张卡牌',
  clever: '机灵（移 1 张行动牌至 1 号位）',
  kiosk: '免费售货亭',
  worker1: '1 位协会事务员',
  partner_zoo: '1 座友好动物园',
  university: '1 所合作大学',
  multiplier: '1 枚倍增标记',
  sponsor_for_money: '付费打 1 张赞助商',
};

export function cellKey(q: number, r: number): string {
  return `${q},${r}`;
}

export function parseCellKey(key: string): [number, number] {
  const [q, r] = key.split(',').map(Number);
  return [q, r];
}

export function hexNeighbors(q: number, r: number): Array<[number, number]> {
  return ARK_HEX_DIRS.map(([dq, dr]) => [q + dq, r + dr]);
}

export function hexDistance(aq: number, ar: number, bq: number, br: number): number {
  const dq = aq - bq;
  const dr = ar - br;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}

/** Flat-top axial (q, r) to unit SVG coordinates (hex radius R = 1). */
export function axialToPixel(q: number, r: number): { x: number; y: number } {
  return {
    x: 1.5 * q,
    y: Math.sqrt(3) * (r + q / 2),
  };
}

export const ARK_SHAPES: Record<string, Array<[number, number]>> = {
  'enclosure:1': [[0, 0]],
  'enclosure:2': [[0, 0], [1, 0]],
  'enclosure:3': [[0, 0], [1, 0], [0, 1]],
  'enclosure:4': [[0, 0], [1, -1], [1, 0], [2, -1]],
  'enclosure:5': [[0, 0], [1, -1], [1, 0], [2, -1], [2, 0]],
  'kiosk:1': [[0, 0]],
  'pavilion:1': [[0, 0]],
  'petting_zoo:3': [[0, 0], [1, -1], [2, -1]],
  'reptile_house:5': [[0, 0], [-1, 0], [-1, 1], [1, -1], [1, 0]],
  'aviary:5': [[0, 0], [-1, 0], [1, -1], [-1, 1], [0, 1]],
};

export const ARK_SPECIAL_KINDS: ReadonlySet<ArkBuildingKind> = new Set([
  'petting_zoo',
  'reptile_house',
  'aviary',
]);

function normOffsets(coords: Array<[number, number]>): Array<[number, number]> {
  const sorted = [...coords].sort((a, b) => (a[0] - b[0]) || (a[1] - b[1]));
  const [mq, mr] = sorted[0];
  return sorted.map(([q, r]) => [q - mq, r - mr]);
}

const orientationCache = new Map<string, Array<Array<[number, number]>>>();

/** Distinct 60-degree axial rotations (no reflection, matching Ark Nova tile rules). */
export function shapeOrientations(base: Array<[number, number]>): Array<Array<[number, number]>> {
  const key = JSON.stringify(normOffsets(base));
  const cached = orientationCache.get(key);
  if (cached) return cached;

  const seen = new Set<string>();
  const out: Array<Array<[number, number]>> = [];
  let cur: Array<[number, number]> = base.map(([q, r]) => [q, r]);
  for (let i = 0; i < 6; i++) {
    const n = normOffsets(cur);
    const sig = JSON.stringify(n);
    if (!seen.has(sig)) {
      seen.add(sig);
      out.push(n);
    }
    cur = cur.map(([q, r]) => [-r, q + r]);
  }
  orientationCache.set(key, out);
  return out;
}

const mapCellLookupCache = new Map<ArkMapId, Map<string, ArkMapCellDef>>();

export function getMapCellMap(mapId: ArkMapId): Map<string, ArkMapCellDef> {
  let m = mapCellLookupCache.get(mapId);
  if (!m) {
    m = new Map();
    for (const c of ARK_MAP_DEFS[mapId].cells) {
      m.set(cellKey(c.q, c.r), c);
    }
    mapCellLookupCache.set(mapId, m);
  }
  return m;
}

export function isMapBorderCell(mapId: ArkMapId, q: number, r: number): boolean {
  const cellMap = getMapCellMap(mapId);
  if (!cellMap.has(cellKey(q, r))) return false;
  return hexNeighbors(q, r).some(([nq, nr]) => !cellMap.has(cellKey(nq, nr)));
}

export function getCellOwnerMap(buildings: ArkPlacedBuilding[]): Map<string, number> {
  const owner = new Map<string, number>();
  for (const b of buildings) {
    for (const ck of b.cells) owner.set(ck, b.id);
  }
  return owner;
}

export function arkLegalPlacements(params: {
  mapId: ArkMapId;
  buildings: ArkPlacedBuilding[];
  kind: ArkBuildingKind;
  size: number;
  build2: boolean;
  shape?: Array<[number, number]>;
  needRock?: number;
  needWater?: number;
  minBorder?: number;
  adjacent?: boolean;
  anyTerrain?: boolean;
}): string[][] {
  const {
    mapId,
    buildings,
    kind,
    size,
    build2,
    shape,
    needRock = 0,
    needWater = 0,
    minBorder = 0,
    adjacent = true,
    anyTerrain = false,
  } = params;

  if (ARK_SPECIAL_KINDS.has(kind) && buildings.some((b) => b.kind === kind)) {
    return [];
  }

  const reqRock = anyTerrain ? 0 : needRock;
  const reqWater = anyTerrain ? 0 : needWater;
  const base = shape ?? ARK_SHAPES[`${kind}:${size}`];
  if (!base) return [];

  const cellMap = getMapCellMap(mapId);
  const owner = getCellOwnerMap(buildings);
  const occupiedAdj = new Set<string>();
  for (const ck of owner.keys()) {
    const [q, r] = parseCellKey(ck);
    for (const [nq, nr] of hexNeighbors(q, r)) {
      occupiedAdj.add(cellKey(nq, nr));
    }
  }

  const kioskCoords: Array<[number, number]> =
    kind === 'kiosk'
      ? buildings.filter((b) => b.kind === 'kiosk').flatMap((b) => b.cells.map(parseCellKey))
      : [];

  const isFirst = buildings.length === 0;
  const seenSets = new Set<string>();
  const results: string[][] = [];
  const orients = shapeOrientations(base);

  for (const orient of orients) {
    for (const anchor of ARK_MAP_DEFS[mapId].cells) {
      const placedKeys: string[] = [];
      let valid = true;
      let hasBuild2 = false;
      let borderCount = 0;

      for (const [oq, or] of orient) {
        const q = anchor.q + oq;
        const r = anchor.r + or;
        const ck = cellKey(q, r);
        const cell = cellMap.get(ck);
        if (!cell) {
          valid = false;
          break;
        }
        if (cell.terrain !== 'plain' && !anyTerrain) {
          valid = false;
          break;
        }
        if (owner.has(ck)) {
          valid = false;
          break;
        }
        if (cell.build2Only) hasBuild2 = true;
        if (isMapBorderCell(mapId, q, r)) borderCount += 1;
        placedKeys.push(ck);
      }
      if (!valid) continue;
      if (hasBuild2 && !build2) continue;
      if (borderCount < minBorder) continue;

      if (isFirst) {
        if (borderCount === 0) continue;
      } else if (adjacent && !placedKeys.some((ck) => occupiedAdj.has(ck))) {
        continue;
      }

      const sortedKeys = [...placedKeys].sort();
      const sig = sortedKeys.join('|');
      if (seenSets.has(sig)) continue;

      if (reqRock > 0 || reqWater > 0) {
        const placedSet = new Set(sortedKeys);
        const nearCells = new Set<string>();
        for (const ck of sortedKeys) {
          const [q, r] = parseCellKey(ck);
          for (const [nq, nr] of hexNeighbors(q, r)) {
            const nk = cellKey(nq, nr);
            if (!placedSet.has(nk) && cellMap.has(nk)) nearCells.add(nk);
          }
        }
        let rocks = 0;
        let waters = 0;
        for (const nk of nearCells) {
          const t = cellMap.get(nk)!.terrain;
          if (t === 'rock') rocks += 1;
          else if (t === 'water') waters += 1;
        }
        if (rocks < reqRock || waters < reqWater) continue;
      }

      if (kioskCoords.length > 0) {
        let tooClose = false;
        for (const ck of sortedKeys) {
          const [q, r] = parseCellKey(ck);
          if (kioskCoords.some(([kq, kr]) => hexDistance(q, r, kq, kr) < 3)) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;
      }

      seenSets.add(sig);
      results.push(sortedKeys);
    }
  }

  return results.sort((a, b) => a.join('|').localeCompare(b.join('|')));
}

export function arkBuildingAdjacentTerrain(
  mapId: ArkMapId,
  cells: string[],
  terrain: ArkTerrain,
): number {
  const cellMap = getMapCellMap(mapId);
  const placedSet = new Set(cells);
  const seen = new Set<string>();
  let count = 0;
  for (const ck of cells) {
    const [q, r] = parseCellKey(ck);
    for (const [nq, nr] of hexNeighbors(q, r)) {
      const nk = cellKey(nq, nr);
      if (placedSet.has(nk) || seen.has(nk)) continue;
      seen.add(nk);
      if (cellMap.get(nk)?.terrain === terrain) count += 1;
    }
  }
  return count;
}

export function arkAdjacentBuildings(
  buildings: ArkPlacedBuilding[],
  target: ArkPlacedBuilding,
): ArkPlacedBuilding[] {
  const owner = getCellOwnerMap(buildings);
  const ids = new Set<number>();
  for (const ck of target.cells) {
    const [q, r] = parseCellKey(ck);
    for (const [nq, nr] of hexNeighbors(q, r)) {
      const bid = owner.get(cellKey(nq, nr));
      if (bid !== undefined && bid !== target.id) ids.add(bid);
    }
  }
  return [...ids]
    .sort((a, b) => a - b)
    .map((id) => buildings.find((b) => b.id === id)!)
    .filter(Boolean);
}

export function arkKioskIncome(buildings: ArkPlacedBuilding[]): number {
  let total = 0;
  for (const k of buildings) {
    if (k.kind !== 'kiosk') continue;
    for (const adj of arkAdjacentBuildings(buildings, k)) {
      if (
        adj.kind === 'pavilion' ||
        adj.kind === 'unique' ||
        ARK_SPECIAL_KINDS.has(adj.kind) ||
        (adj.kind === 'enclosure' && adj.occupied)
      ) {
        total += 1;
      }
    }
  }
  return total;
}

export function arkIsFullyCovered(mapId: ArkMapId, buildings: ArkPlacedBuilding[]): boolean {
  const owner = getCellOwnerMap(buildings);
  return ARK_MAP_DEFS[mapId].cells.every((c) => c.terrain !== 'plain' || owner.has(cellKey(c.q, c.r)));
}

export function arkEmptyPlainSpaces(mapId: ArkMapId, buildings: ArkPlacedBuilding[]): ArkMapCellDef[] {
  const owner = getCellOwnerMap(buildings);
  return ARK_MAP_DEFS[mapId].cells.filter((c) => c.terrain === 'plain' && !owner.has(cellKey(c.q, c.r)));
}

function isNextToBuilding(owner: Map<string, number>, q: number, r: number): boolean {
  return hexNeighbors(q, r).some(([nq, nr]) => owner.has(cellKey(nq, nr)));
}

export function arkConnectedTerrain(
  mapId: ArkMapId,
  buildings: ArkPlacedBuilding[],
  terrain: 'rock' | 'water',
): { connected: number; unconnected: number } {
  const owner = getCellOwnerMap(buildings);
  const cells = ARK_MAP_DEFS[mapId].cells.filter((c) => c.terrain === terrain);
  let connected = 0;
  for (const c of cells) {
    if (isNextToBuilding(owner, c.q, c.r)) connected += 1;
  }
  return { connected, unconnected: cells.length - connected };
}

export function arkConnectedEmptyBorders(mapId: ArkMapId, buildings: ArkPlacedBuilding[]): {
  connected: number;
  allConnected: boolean;
} {
  const owner = getCellOwnerMap(buildings);
  const emptyBorder = arkEmptyPlainSpaces(mapId, buildings).filter((c) =>
    isMapBorderCell(mapId, c.q, c.r),
  );
  let connected = 0;
  for (const c of emptyBorder) {
    if (isNextToBuilding(owner, c.q, c.r)) connected += 1;
  }
  return { connected, allConnected: connected === emptyBorder.length };
}

export function arkBonusSpacesInfo(
  mapId: ArkMapId,
  buildings: ArkPlacedBuilding[],
): { connected: number; unconnected: number } {
  const owner = getCellOwnerMap(buildings);
  const uncoveredBonus = arkEmptyPlainSpaces(mapId, buildings).filter((c) => Boolean(c.bonus));
  let connected = 0;
  for (const c of uncoveredBonus) {
    if (isNextToBuilding(owner, c.q, c.r)) connected += 1;
  }
  return { connected, unconnected: uncoveredBonus.length - connected };
}

export function arkEffectiveCapacity(mapId: ArkMapId, b: ArkPlacedBuilding): number {
  return b.size + b.extraSize;
}

export function arkMapHasCoveredSpecial(
  mapId: ArkMapId,
  buildings: ArkPlacedBuilding[],
  specialName: string,
): boolean {
  const list = ARK_MAP_DEFS[mapId].specialSpaces[specialName];
  if (!list || list.length === 0) return false;
  const owner = getCellOwnerMap(buildings);
  return list.some(([q, r]) => owner.has(cellKey(q, r)));
}

export function arkCellsAdjacentSpecial(
  mapId: ArkMapId,
  cells: string[],
  specialName: string,
): boolean {
  const list = ARK_MAP_DEFS[mapId].specialSpaces[specialName];
  if (!list || list.length === 0) return false;
  const target = new Set(list.map(([q, r]) => cellKey(q, r)));
  return cells.some((ck) => {
    const [q, r] = parseCellKey(ck);
    return hexNeighbors(q, r).some(([nq, nr]) => target.has(cellKey(nq, nr)));
  });
}

export function arkAllSpecialCovered(
  mapId: ArkMapId,
  buildings: ArkPlacedBuilding[],
  specialName: string,
): boolean {
  const list = ARK_MAP_DEFS[mapId].specialSpaces[specialName];
  if (!list || list.length === 0) return false;
  const owner = getCellOwnerMap(buildings);
  return list.every(([q, r]) => owner.has(cellKey(q, r)));
}
