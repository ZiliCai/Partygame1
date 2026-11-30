import {
  FOUNDRY_CITY_MAP,
  FOUNDRY_MERCHANT_MAP,
  foundryActiveEdges,
  foundryCoalPrice,
  foundryCurrentTileDef,
  foundryIronPrice,
  foundryIsCityActive,
  foundryIsMerchantActive,
} from './board.js';
import type {
  FoundryCard,
  FoundryEdgeDef,
  FoundryIndustry,
  FoundryState,
} from './types.js';

export function foundryEdgeOwned(state: FoundryState, edgeId: string): number | null {
  const st = state.edges[edgeId];
  if (!st) return null;
  return state.era === 'canal' ? st.canalOwner : st.railOwner;
}

export function foundryEdgeOwnerAny(state: FoundryState, edgeId: string): number | null {
  const st = state.edges[edgeId];
  if (!st) return null;
  return state.era === 'canal' ? st.canalOwner : st.railOwner;
}

export function foundryEdgeMatchesEra(edge: FoundryEdgeDef, era: FoundryState['era']): boolean {
  return era === 'canal' ? edge.canal : edge.rail;
}

/** Nodes considered inside `seat`'s personal network (built tiles + own era links). */
export function foundryPlayerNetwork(state: FoundryState, seat: number): Set<string> {
  const set = new Set<string>();
  for (const [cityId, cs] of Object.entries(state.cities)) {
    if (!foundryIsCityActive(cityId, state.playerCount)) continue;
    if (cs.slots.some((t) => t && t.owner === seat)) set.add(cityId);
  }
  for (const edge of foundryActiveEdges(state.playerCount)) {
    if (foundryEdgeOwned(state, edge.id) === seat) {
      set.add(edge.a);
      set.add(edge.b);
    }
  }
  return set;
}

/** True when player has zero built tiles and zero era links (free opening placement). */
export function foundryPlayerHasBoardPresence(state: FoundryState, seat: number): boolean {
  for (const cs of Object.values(state.cities)) {
    if (cs.slots.some((t) => t && t.owner === seat)) return true;
  }
  for (const edge of foundryActiveEdges(state.playerCount)) {
    if (foundryEdgeOwned(state, edge.id) === seat) return true;
  }
  return false;
}

/**
 * Connected components over ALL built connections on the board (regardless of owner)
 * in the current era. Returns map of nodeId -> shortest hop distance.
 */
export function foundryConnectedMap(state: FoundryState, startId: string): Map<string, number> {
  const dist = new Map<string, number>([[startId, 0]]);
  const q: string[] = [startId];
  const edges = foundryActiveEdges(state.playerCount);
  let head = 0;
  while (head < q.length) {
    const cur = q[head++];
    const d = dist.get(cur)!;
    for (const e of edges) {
      if (foundryEdgeOwned(state, e.id) === null) continue;
      const next = e.a === cur ? e.b : e.b === cur ? e.a : null;
      if (next && !dist.has(next)) {
        dist.set(next, d + 1);
        q.push(next);
      }
    }
  }
  return dist;
}

export function foundryConnectedToAnyMerchant(state: FoundryState, startId: string): boolean {
  const reached = foundryConnectedMap(state, startId);
  for (const [id] of reached) {
    if (foundryIsMerchantActive(id, state.playerCount)) return true;
  }
  return false;
}

export interface CoalSource {
  cityId: string;
  slotIdx: number;
  amount: number;
}

export interface CoalPlan {
  ok: boolean;
  reason?: string;
  boardSources: CoalSource[];
  marketCount: number;
  marketCost: number;
  reachedNodes: string[];
}

/**
 * Brass coal consumption: must take from nearest connected coal mines first (closest hop distance);
 * if connected to any active merchant port, remaining demand can be bought from the coal market.
 */
export function foundryPlanCoal(state: FoundryState, targetNodes: string[], needed: number): CoalPlan {
  if (needed <= 0) {
    return { ok: true, boardSources: [], marketCount: 0, marketCost: 0, reachedNodes: targetNodes };
  }
  const mergedDist = new Map<string, number>();
  for (const start of targetNodes) {
    const dmap = foundryConnectedMap(state, start);
    for (const [node, d] of dmap) {
      const prev = mergedDist.get(node);
      if (prev === undefined || d < prev) mergedDist.set(node, d);
    }
  }

  const mines: Array<{ cityId: string; slotIdx: number; dist: number; resources: number }> = [];
  for (const [cityId, d] of mergedDist) {
    const cs = state.cities[cityId];
    if (!cs) continue;
    cs.slots.forEach((tile, slotIdx) => {
      if (tile && tile.industry === 'coal' && tile.resources > 0) {
        mines.push({ cityId, slotIdx, dist: d, resources: tile.resources });
      }
    });
  }
  mines.sort((a, b) => a.dist - b.dist || a.cityId.localeCompare(b.cityId));

  let rem = needed;
  const boardSources: CoalSource[] = [];
  for (const m of mines) {
    if (rem <= 0) break;
    const take = Math.min(rem, m.resources);
    boardSources.push({ cityId: m.cityId, slotIdx: m.slotIdx, amount: take });
    rem -= take;
  }

  let marketCost = 0;
  let marketCount = 0;
  if (rem > 0) {
    const hasMerchant = [...mergedDist.keys()].some((id) => foundryIsMerchantActive(id, state.playerCount));
    if (!hasMerchant) {
      return {
        ok: false,
        reason: '缺少连通煤矿，且未连通到任意商埠无法向市场买煤',
        boardSources: [],
        marketCount: 0,
        marketCost: 0,
        reachedNodes: [...mergedDist.keys()],
      };
    }
    let curStock = state.coalMarket;
    for (let i = 0; i < rem; i++) {
      marketCost += foundryCoalPrice(curStock);
      if (curStock > 0) curStock--;
      marketCount++;
    }
  }

  return {
    ok: true,
    boardSources,
    marketCount,
    marketCost,
    reachedNodes: [...mergedDist.keys()],
  };
}

export interface IronPlan {
  boardSources: Array<{ cityId: string; slotIdx: number; amount: number }>;
  marketCount: number;
  marketCost: number;
}

/** Iron never requires connectivity: pull from any iron works on the board first, else buy from iron market. */
export function foundryPlanIron(state: FoundryState, needed: number): IronPlan {
  if (needed <= 0) return { boardSources: [], marketCount: 0, marketCost: 0 };
  let rem = needed;
  const boardSources: Array<{ cityId: string; slotIdx: number; amount: number }> = [];
  for (const [cityId, cs] of Object.entries(state.cities)) {
    if (!foundryIsCityActive(cityId, state.playerCount)) continue;
    cs.slots.forEach((tile, slotIdx) => {
      if (rem > 0 && tile && tile.industry === 'iron' && tile.resources > 0) {
        const take = Math.min(rem, tile.resources);
        boardSources.push({ cityId, slotIdx, amount: take });
        rem -= take;
      }
    });
  }

  let curStock = state.ironMarket;
  let marketCost = 0;
  const marketCount = rem;
  for (let i = 0; i < rem; i++) {
    marketCost += foundryIronPrice(curStock);
    if (curStock > 0) curStock--;
  }
  return { boardSources, marketCount, marketCost };
}

export interface BeerSource {
  kind: 'brewery' | 'merchant';
  cityId?: string;
  slotIdx?: number;
  merchantId?: string;
  merchantSlotIdx?: number;
  amount: number;
}

/** Finds usable beer sources for a sell or double-rail action. Own breweries need no link! */
export function foundryFindBeerSources(
  state: FoundryState,
  seat: number,
  targetNodes: string[],
  needed: number,
  sellMerchantId?: string,
  sellGood?: FoundryIndustry,
): BeerSource[] | null {
  if (needed <= 0) return [];
  const connected = new Set<string>();
  for (const n of targetNodes) {
    for (const id of foundryConnectedMap(state, n).keys()) connected.add(id);
  }

  const candidates: Array<{ score: number; src: BeerSource }> = [];
  for (const [cityId, cs] of Object.entries(state.cities)) {
    if (!foundryIsCityActive(cityId, state.playerCount)) continue;
    cs.slots.forEach((tile, slotIdx) => {
      if (!tile || tile.industry !== 'brewery' || tile.resources <= 0) return;
      if (tile.owner === seat || connected.has(cityId)) {
        candidates.push({
          score: tile.owner === seat ? 0 : 1,
          src: { kind: 'brewery', cityId, slotIdx, amount: tile.resources },
        });
      }
    });
  }

  // Merchant free beer is available only during Sell action on that merchant port
  if (sellMerchantId && sellGood) {
    const ms = state.merchants[sellMerchantId];
    if (ms && connected.has(sellMerchantId)) {
      ms.slots.forEach((slot, idx) => {
        if (slot.hasBeer && (slot.good === sellGood || slot.good === 'any')) {
          candidates.push({
            score: 2,
            src: { kind: 'merchant', merchantId: sellMerchantId, merchantSlotIdx: idx, amount: 1 },
          });
        }
      });
    }
  }

  candidates.sort((a, b) => a.score - b.score);
  const picked: BeerSource[] = [];
  let rem = needed;
  for (const c of candidates) {
    if (rem <= 0) break;
    const take = Math.min(rem, c.src.amount);
    picked.push({ ...c.src, amount: take });
    rem -= take;
  }
  return rem > 0 ? null : picked;
}

export function foundryBoardHasResource(state: FoundryState, ind: 'coal' | 'iron'): boolean {
  if (ind === 'coal' && state.coalMarket > 0) return true;
  if (ind === 'iron' && state.ironMarket > 0) return true;
  for (const [cityId, cs] of Object.entries(state.cities)) {
    if (!foundryIsCityActive(cityId, state.playerCount)) continue;
    if (cs.slots.some((t) => t && t.industry === ind && t.resources > 0)) return true;
  }
  return false;
}

export function foundryCardCanBuildAt(
  state: FoundryState,
  seat: number,
  cards: FoundryCard[],
  cityId: string,
  industry: FoundryIndustry,
): boolean {
  if (cards.length === 2) {
    // Two discarded cards act as a wild location when player doesn't have wild cards
    return cards[0].id !== cards[1].id;
  }
  if (cards.length !== 1) return false;
  const c = cards[0];
  if (c.kind === 'wild_location') return true;
  if (c.kind === 'location') return c.cityId === cityId;
  if (c.kind === 'wild_industry') {
    const net = foundryPlayerNetwork(state, seat);
    return !foundryPlayerHasBoardPresence(state, seat) || net.has(cityId);
  }
  if (c.kind === 'industry') {
    if (!c.industries?.includes(industry)) return false;
    const net = foundryPlayerNetwork(state, seat);
    return !foundryPlayerHasBoardPresence(state, seat) || net.has(cityId);
  }
  return false;
}

export interface BuildPreview {
  ok: boolean;
  reason?: string;
  cashCost: number;
  coalPlan?: CoalPlan;
  ironPlan?: IronPlan;
  isOverbuild?: boolean;
}

export function foundryPreviewBuild(
  state: FoundryState,
  seat: number,
  cardIndices: number[],
  cityId: string,
  slotIdx: number,
  industry: FoundryIndustry,
): BuildPreview {
  const player = state.players[seat];
  if (!player) return { ok: false, reason: '无效座位', cashCost: 0 };
  if (!foundryIsCityActive(cityId, state.playerCount)) {
    return { ok: false, reason: '当前人数未启用该地点', cashCost: 0 };
  }
  const cityDef = FOUNDRY_CITY_MAP.get(cityId);
  const cityState = state.cities[cityId];
  if (!cityDef || !cityState) return { ok: false, reason: '地点不存在', cashCost: 0 };

  const cards = cardIndices.map((idx) => player.hand[idx]).filter(Boolean);
  if (cards.length !== cardIndices.length || new Set(cardIndices).size !== cardIndices.length) {
    return { ok: false, reason: '手牌索引无效', cashCost: 0 };
  }
  if (!foundryCardCanBuildAt(state, seat, cards, cityId, industry)) {
    return { ok: false, reason: '手牌或网络条件不满足', cashCost: 0 };
  }

  const slotAllowed = cityDef.slots[slotIdx];
  if (!slotAllowed || !slotAllowed.includes(industry)) {
    return { ok: false, reason: '该槽位不支持建造此工业', cashCost: 0 };
  }

  const tileDef = foundryCurrentTileDef(industry, player.mat[industry]);
  if (!tileDef) return { ok: false, reason: '该工业板块已全部用完', cashCost: 0 };
  if (state.era === 'canal' && tileDef.railOnly) {
    return { ok: false, reason: '该等级工业仅限铁路时代建造，请先研发越级', cashCost: 0 };
  }
  if (state.era === 'rail' && tileDef.canalOnly) {
    return { ok: false, reason: '1 级基础工业不可在铁路时代建造，请先研发升级', cashCost: 0 };
  }

  const existing = cityState.slots[slotIdx];
  let isOverbuild = false;
  if (existing) {
    if (tileDef.level <= existing.level) {
      return { ok: false, reason: '覆盖升级必须使用更高等级的工业板块', cashCost: 0 };
    }
    if (existing.owner === seat) {
      if (existing.industry !== industry) {
        return { ok: false, reason: '己方覆盖升级必须为同一工业类型', cashCost: 0 };
      }
      isOverbuild = true;
    } else if (existing.industry === 'coal' || existing.industry === 'iron') {
      if (existing.industry !== industry) {
        return { ok: false, reason: '跨玩家覆盖仅限同类型煤/铁厂', cashCost: 0 };
      }
      if (foundryBoardHasResource(state, existing.industry)) {
        return { ok: false, reason: '场上或市场尚有对应资源，不能覆盖对手煤/铁厂', cashCost: 0 };
      }
      isOverbuild = true;
    } else {
      return { ok: false, reason: '该槽位已被占用', cashCost: 0 };
    }
  } else if (state.era === 'canal') {
    const alreadyInCity = cityState.slots.some((t) => t && t.owner === seat);
    if (alreadyInCity) {
      return { ok: false, reason: '运河时代同一城市每位玩家只能建 1 座工业', cashCost: 0 };
    }
  }

  const coalPlan = foundryPlanCoal(state, [cityId], tileDef.coalCost);
  if (!coalPlan.ok) {
    return { ok: false, reason: coalPlan.reason, cashCost: 0 };
  }
  const ironPlan = foundryPlanIron(state, tileDef.ironCost);
  const cashCost = tileDef.cost + coalPlan.marketCost + ironPlan.marketCost;
  if (player.cash < cashCost) {
    return { ok: false, reason: `资金不足（需 £${cashCost}，当前 £${player.cash}）`, cashCost };
  }

  return { ok: true, cashCost, coalPlan, ironPlan, isOverbuild };
}

export interface NetworkPreview {
  ok: boolean;
  reason?: string;
  cashCost: number;
  coalPlan?: CoalPlan;
  beerUsed: boolean;
}

export function foundryPreviewNetwork(
  state: FoundryState,
  seat: number,
  edgeIds: string[],
): NetworkPreview {
  const player = state.players[seat];
  if (!player) return { ok: false, reason: '无效座位', cashCost: 0, beerUsed: false };
  if (edgeIds.length === 0 || edgeIds.length > 2) {
    return { ok: false, reason: '请选择 1 条（或铁路时代 2 条）连接', cashCost: 0, beerUsed: false };
  }
  if (state.era === 'canal' && edgeIds.length !== 1) {
    return { ok: false, reason: '运河时代每次行动仅能铺 1 条运河', cashCost: 0, beerUsed: false };
  }
  if (player.linksLeft < edgeIds.length) {
    return { ok: false, reason: '剩余连通标记不足', cashCost: 0, beerUsed: false };
  }
  if (new Set(edgeIds).size !== edgeIds.length) {
    return { ok: false, reason: '不能重复选择同一条连接', cashCost: 0, beerUsed: false };
  }

  const activeEdges = new Map(foundryActiveEdges(state.playerCount).map((e) => [e.id, e]));
  const net = foundryPlayerNetwork(state, seat);
  const hasPresence = foundryPlayerHasBoardPresence(state, seat);

  const simEdges = edgeIds.map((id) => activeEdges.get(id)).filter((e): e is FoundryEdgeDef => Boolean(e));
  if (simEdges.length !== edgeIds.length) {
    return { ok: false, reason: '包含未启用的连接', cashCost: 0, beerUsed: false };
  }

  for (let i = 0; i < simEdges.length; i++) {
    const e = simEdges[i];
    if (!foundryEdgeMatchesEra(e, state.era)) {
      return {
        ok: false,
        reason: state.era === 'canal' ? '该线路仅支持铁路时代' : '该线路仅支持运河时代',
        cashCost: 0,
        beerUsed: false,
      };
    }
    if (foundryEdgeOwned(state, e.id) !== null) {
      return { ok: false, reason: '该连接已被占领', cashCost: 0, beerUsed: false };
    }
    if (hasPresence || i > 0) {
      if (!net.has(e.a) && !net.has(e.b)) {
        return { ok: false, reason: '新铺连接必须紧邻你已有的网络', cashCost: 0, beerUsed: false };
      }
    }
    net.add(e.a);
    net.add(e.b);
  }

  if (state.era === 'canal') {
    const cost = 3;
    if (player.cash < cost) return { ok: false, reason: '资金不足 £3', cashCost: cost, beerUsed: false };
    return { ok: true, cashCost: cost, beerUsed: false };
  }

  // Rail era: 1 link = £5 + 1 coal; 2 links = £15 + 2 coal + 1 beer
  const baseCash = simEdges.length === 1 ? 5 : 15;
  const targets = simEdges.flatMap((e) => [e.a, e.b]);
  const coalPlan = foundryPlanCoal(state, targets, simEdges.length);
  if (!coalPlan.ok) return { ok: false, reason: coalPlan.reason, cashCost: baseCash, beerUsed: false };

  let beerUsed = false;
  if (simEdges.length === 2) {
    const beer = foundryFindBeerSources(state, seat, targets, 1);
    if (!beer) {
      return { ok: false, reason: '连续铺设两条铁路需要消耗 1 桶连通酒厂或自有酒厂的啤酒', cashCost: baseCash, beerUsed: false };
    }
    beerUsed = true;
  }

  const cashCost = baseCash + coalPlan.marketCost;
  if (player.cash < cashCost) {
    return { ok: false, reason: `资金不足（需 £${cashCost}）`, cashCost, coalPlan, beerUsed };
  }
  return { ok: true, cashCost, coalPlan, beerUsed };
}

export function foundryCardLabel(card: FoundryCard): string {
  if (card.kind === 'wild_location') return '万能地点卡';
  if (card.kind === 'wild_industry') return '万能工业卡';
  if (card.kind === 'location') {
    return FOUNDRY_CITY_MAP.get(card.cityId ?? '')?.name ?? card.cityId ?? '地点';
  }
  return (card.industries ?? []).map((i) => ({ coal: '煤矿', iron: '铁厂', brewery: '酒厂', cotton: '棉纺', goods: '工艺', pottery: '陶器' }[i])).join('/');
}

export function foundryNodeName(id: string): string {
  return FOUNDRY_CITY_MAP.get(id)?.name ?? FOUNDRY_MERCHANT_MAP.get(id)?.name ?? id;
}
