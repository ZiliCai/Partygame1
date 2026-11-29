import { MONO_STATION_RENTS, MONO_TILES } from './board.js';
import type { MonoColorGroup, MonoPlayerState, MonoTileState } from './types.js';

export function monoGroupTiles(group: MonoColorGroup): number[] {
  const out: number[] = [];
  for (const t of MONO_TILES) {
    if (t.kind === 'property' && t.group === group) out.push(t.index);
  }
  return out;
}

export function monoOwnsFullGroup(
  tiles: readonly MonoTileState[],
  seat: number,
  group: MonoColorGroup,
): boolean {
  const ids = monoGroupTiles(group);
  return ids.length > 0 && ids.every((idx) => tiles[idx]?.owner === seat);
}

export function monoGroupHasHouses(
  tiles: readonly MonoTileState[],
  group: MonoColorGroup,
): boolean {
  return monoGroupTiles(group).some((idx) => (tiles[idx]?.houses ?? 0) > 0);
}

export function monoGroupHasMortgaged(
  tiles: readonly MonoTileState[],
  group: MonoColorGroup,
): boolean {
  return monoGroupTiles(group).some((idx) => Boolean(tiles[idx]?.mortgaged));
}

export function monoCalcRent(tiles: readonly MonoTileState[], tileIdx: number): number {
  const def = MONO_TILES[tileIdx];
  const st = tiles[tileIdx];
  if (!def || !st || st.owner === null || st.mortgaged) return 0;

  if (def.kind === 'station') {
    let owned = 0;
    for (const t of MONO_TILES) {
      if (t.kind === 'station' && tiles[t.index]?.owner === st.owner && !tiles[t.index]?.mortgaged) {
        owned += 1;
      }
    }
    return MONO_STATION_RENTS[Math.max(0, Math.min(3, owned - 1))];
  }

  if (def.kind === 'property' && def.group && def.rents) {
    if (st.houses > 0) {
      return def.rents[Math.min(5, st.houses)];
    }
    const monopoly =
      monoOwnsFullGroup(tiles, st.owner, def.group) &&
      !monoGroupHasMortgaged(tiles, def.group);
    return monopoly ? def.rents[0] * 2 : def.rents[0];
  }

  return 0;
}

export function monoMortgageValue(tileIdx: number): number {
  const price = MONO_TILES[tileIdx]?.price ?? 0;
  return Math.floor(price * 0.5);
}

export function monoUnmortgageCost(tileIdx: number): number {
  const price = MONO_TILES[tileIdx]?.price ?? 0;
  return Math.ceil(price * 0.55);
}

export function monoHouseSellRefund(tileIdx: number): number {
  const cost = MONO_TILES[tileIdx]?.buildCost ?? 0;
  return Math.floor(cost * 0.5);
}

export function monoCanBuild(
  tiles: readonly MonoTileState[],
  cash: number,
  seat: number,
  tileIdx: number,
): string | null {
  const def = MONO_TILES[tileIdx];
  const st = tiles[tileIdx];
  if (!def || !st || def.kind !== 'property' || !def.group || !def.buildCost) {
    return '该地块不能盖房';
  }
  if (st.owner !== seat) return '你不是这块地产的所有人';
  if (!monoOwnsFullGroup(tiles, seat, def.group)) return '先凑齐同色全部街区，才能加盖房屋';
  if (monoGroupHasMortgaged(tiles, def.group)) return '同色街区内有已抵押地产，须先赎回才能盖房';
  if (st.houses >= 5) return '这块地已经建成大酒店了';
  const groupIds = monoGroupTiles(def.group);
  const minHouses = Math.min(...groupIds.map((idx) => tiles[idx].houses));
  if (st.houses > minHouses) return '同色街区必须均匀加盖，请先给更少房屋的地块盖房';
  if (cash < def.buildCost) return `现金不足，盖房需要 $${def.buildCost}`;
  return null;
}

export function monoCanSellHouse(
  tiles: readonly MonoTileState[],
  seat: number,
  tileIdx: number,
): string | null {
  const def = MONO_TILES[tileIdx];
  const st = tiles[tileIdx];
  if (!def || !st || def.kind !== 'property' || !def.group) return '该地块没有房屋可拆';
  if (st.owner !== seat) return '这不是你的地产';
  if (st.houses <= 0) return '这块地还没有房屋';
  const groupIds = monoGroupTiles(def.group);
  const maxHouses = Math.max(...groupIds.map((idx) => tiles[idx].houses));
  if (st.houses < maxHouses) return '同色街区必须均匀拆房，请先拆房屋更多的一块';
  return null;
}

export function monoCanMortgage(
  tiles: readonly MonoTileState[],
  seat: number,
  tileIdx: number,
): string | null {
  const def = MONO_TILES[tileIdx];
  const st = tiles[tileIdx];
  if (!def || !st || (def.kind !== 'property' && def.kind !== 'station')) return '该地块不可抵押';
  if (st.owner !== seat) return '这不是你的地产';
  if (st.mortgaged) return '该地产已经在抵押中';
  if (def.group && monoGroupHasHouses(tiles, def.group)) {
    return '必须先拆光同色街区的房屋，才能抵押';
  }
  return null;
}

export function monoCanUnmortgage(
  tiles: readonly MonoTileState[],
  cash: number,
  seat: number,
  tileIdx: number,
): string | null {
  const def = MONO_TILES[tileIdx];
  const st = tiles[tileIdx];
  if (!def || !st || (def.kind !== 'property' && def.kind !== 'station')) return '该地块不可赎回';
  if (st.owner !== seat) return '这不是你的地产';
  if (!st.mortgaged) return '该地产未处于抵押状态';
  const cost = monoUnmortgageCost(tileIdx);
  if (cash < cost) return `现金不足，赎回需要 $${cost}`;
  return null;
}

export function monoNetWorth(
  player: Pick<MonoPlayerState, 'seatIndex' | 'cash' | 'bankrupt'>,
  tiles: readonly MonoTileState[],
): number {
  if (player.bankrupt) return 0;
  let total = player.cash;
  for (let i = 0; i < tiles.length; i++) {
    const st = tiles[i];
    const def = MONO_TILES[i];
    if (st.owner !== player.seatIndex || !def.price) continue;
    total += st.mortgaged ? monoMortgageValue(i) : def.price;
    if (st.houses > 0 && def.buildCost) {
      total += st.houses * def.buildCost;
    }
  }
  return total;
}

export function monoLiquidationCapacity(
  player: Pick<MonoPlayerState, 'seatIndex' | 'cash'>,
  tiles: readonly MonoTileState[],
): number {
  let cap = player.cash;
  for (let i = 0; i < tiles.length; i++) {
    const st = tiles[i];
    const def = MONO_TILES[i];
    if (st.owner !== player.seatIndex || !def.price) continue;
    if (st.houses > 0) {
      cap += st.houses * monoHouseSellRefund(i);
    }
    if (!st.mortgaged) {
      cap += monoMortgageValue(i);
    }
  }
  return cap;
}
