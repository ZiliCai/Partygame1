import type { MonoSupply, MonoMapDef, MonoPlayerState, MonoTileState } from './types.js';

export function monoGroupTiles(map: MonoMapDef, group: string): number[] {
  const out: number[] = [];
  for (const t of map.nodes) {
    if (t.kind === 'property' && t.group === group) out.push(t.index);
  }
  return out;
}

export function monoOwnsFullGroup(
  map: MonoMapDef,
  tiles: readonly MonoTileState[],
  seat: number,
  group: string,
): boolean {
  const ids = monoGroupTiles(map, group);
  return ids.length > 0 && ids.every((idx) => tiles[idx]?.owner === seat);
}

export function monoGroupHasHouses(
  map: MonoMapDef,
  tiles: readonly MonoTileState[],
  group: string,
): boolean {
  return monoGroupTiles(map, group).some((idx) => (tiles[idx]?.houses ?? 0) > 0);
}

export function monoGroupHasMortgaged(
  map: MonoMapDef,
  tiles: readonly MonoTileState[],
  group: string,
): boolean {
  return monoGroupTiles(map, group).some((idx) => Boolean(tiles[idx]?.mortgaged));
}

export function monoCalcRent(map: MonoMapDef, tiles: readonly MonoTileState[], tileIdx: number, dice = 7): number {
  const def = map.nodes[tileIdx];
  const st = tiles[tileIdx];
  if (!def || !st || st.owner === null || st.mortgaged) return 0;

  if (def.kind === 'utility' && map.utilityMultipliers) {
    const count = map.nodes.filter(n => n.kind === 'utility' && tiles[n.index].owner === st.owner).length;
    return dice * map.utilityMultipliers[count > 1 ? 1 : 0];
  }
  if (def.kind === 'station') {
    let owned = 0;
    for (const t of map.nodes) {
      if (t.kind === 'station' && tiles[t.index]?.owner === st.owner && (map.countMortgagedStations || !tiles[t.index]?.mortgaged)) {
        owned += 1;
      }
    }
    return map.stationRents[Math.max(0, Math.min(map.stationRents.length - 1, owned - 1))];
  }

  if (def.kind === 'property' && def.group && def.rents) {
    if (st.houses > 0) {
      return def.rents[Math.min(5, st.houses)];
    }
    const monopoly =
      monoOwnsFullGroup(map, tiles, st.owner, def.group) &&
      !monoGroupHasMortgaged(map, tiles, def.group);
    return monopoly ? def.rents[0] * 2 : def.rents[0];
  }

  return 0;
}

export function monoMortgageValue(map: MonoMapDef, tileIdx: number): number {
  const price = map.nodes[tileIdx]?.price ?? 0;
  return Math.floor(price * 0.5);
}

export function monoUnmortgageCost(map: MonoMapDef, tileIdx: number): number {
  const price = map.nodes[tileIdx]?.price ?? 0;
  return Math.ceil(price * 0.55);
}

export function monoHouseSellRefund(map: MonoMapDef, tileIdx: number): number {
  const cost = map.nodes[tileIdx]?.buildCost ?? 0;
  return Math.floor(cost * 0.5);
}

export function monoCanBuild(
  map: MonoMapDef,
  tiles: readonly MonoTileState[],
  cash: number,
  seat: number,
  tileIdx: number,
  bank: MonoSupply | null,
): string | null {
  const def = map.nodes[tileIdx];
  const st = tiles[tileIdx];
  if (!def || !st || def.kind !== 'property' || !def.group || !def.buildCost) {
    return '该地块不能盖房';
  }
  if (st.owner !== seat) return '你不是这块地产的所有人';
  if (!monoOwnsFullGroup(map, tiles, seat, def.group)) return '先凑齐同色全部街区，才能加盖房屋';
  if (monoGroupHasMortgaged(map, tiles, def.group)) return '同色街区内有已抵押地产，须先赎回才能盖房';
  if (st.houses >= 5) return '这块地已经建成大酒店了';
  const groupIds = monoGroupTiles(map, def.group);
  const minHouses = Math.min(...groupIds.map((idx) => tiles[idx].houses));
  if (st.houses > minHouses) return '同色街区必须均匀加盖，请先给更少房屋的地块盖房';
  if (bank && st.houses < 4 && bank.houses === 0) return '银行没有小屋了';
  if (bank && st.houses === 4 && bank.hotels === 0) return '银行没有酒店了';
  if (cash < def.buildCost) return `现金不足，盖房需要 ${map.currency}${def.buildCost}`;
  return null;
}

export function monoCanSellHouse(
  map: MonoMapDef,
  tiles: readonly MonoTileState[],
  seat: number,
  tileIdx: number,
): string | null {
  const def = map.nodes[tileIdx];
  const st = tiles[tileIdx];
  if (!def || !st || def.kind !== 'property' || !def.group) return '该地块没有房屋可拆';
  if (st.owner !== seat) return '这不是你的地产';
  if (st.houses <= 0) return '这块地还没有房屋';
  const groupIds = monoGroupTiles(map, def.group);
  const maxHouses = Math.max(...groupIds.map((idx) => tiles[idx].houses));
  if (st.houses < maxHouses) return '同色街区必须均匀拆房，请先拆房屋更多的一块';
  return null;
}

export function monoCanMortgage(
  map: MonoMapDef,
  tiles: readonly MonoTileState[],
  seat: number,
  tileIdx: number,
): string | null {
  const def = map.nodes[tileIdx];
  const st = tiles[tileIdx];
  if (!def || !st || !def.price) return '该地块不可抵押';
  if (st.owner !== seat) return '这不是你的地产';
  if (st.mortgaged) return '该地产已经在抵押中';
  if (def.group && monoGroupHasHouses(map, tiles, def.group)) {
    return '必须先拆光同色街区的房屋，才能抵押';
  }
  return null;
}

export function monoCanUnmortgage(
  map: MonoMapDef,
  tiles: readonly MonoTileState[],
  cash: number,
  seat: number,
  tileIdx: number,
): string | null {
  const def = map.nodes[tileIdx];
  const st = tiles[tileIdx];
  if (!def || !st || !def.price) return '该地块不可赎回';
  if (st.owner !== seat) return '这不是你的地产';
  if (!st.mortgaged) return '该地产未处于抵押状态';
  const cost = monoUnmortgageCost(map, tileIdx);
  if (cash < cost) return `现金不足，赎回需要 ${map.currency}${cost}`;
  return null;
}

export function monoNetWorth(
  map: MonoMapDef,
  player: Pick<MonoPlayerState, 'seatIndex' | 'cash' | 'bankrupt'>,
  tiles: readonly MonoTileState[],
): number {
  if (player.bankrupt) return 0;
  let total = player.cash;
  for (let i = 0; i < tiles.length; i++) {
    const st = tiles[i];
    const def = map.nodes[i];
    if (st.owner !== player.seatIndex || !def.price) continue;
    total += st.mortgaged ? monoMortgageValue(map, i) : def.price;
    if (st.houses > 0 && def.buildCost) {
      total += st.houses * def.buildCost;
    }
  }
  return total;
}

export function monoLiquidationCapacity(
  map: MonoMapDef,
  player: Pick<MonoPlayerState, 'seatIndex' | 'cash'>,
  tiles: readonly MonoTileState[],
): number {
  let cap = player.cash;
  for (let i = 0; i < tiles.length; i++) {
    const st = tiles[i];
    const def = map.nodes[i];
    if (st.owner !== player.seatIndex || !def.price) continue;
    if (st.houses > 0) {
      cap += st.houses * monoHouseSellRefund(map, i);
    }
    if (!st.mortgaged) {
      cap += monoMortgageValue(map, i);
    }
  }
  return cap;
}
