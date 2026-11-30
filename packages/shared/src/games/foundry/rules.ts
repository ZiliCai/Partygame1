import {
  FOUNDRY_CITIES,
  FOUNDRY_COAL_MAX,
  FOUNDRY_FLAT_MAT,
  FOUNDRY_INDUSTRIES,
  FOUNDRY_IRON_MAX,
  FOUNDRY_MAT_STACKS,
  FOUNDRY_MERCHANTS,
  FOUNDRY_MERCHANT_MAP,
  FOUNDRY_START_INCOME_POS,
  foundryActiveEdges,
  foundryBuildDeck,
  foundryCoalPrice,
  foundryCurrentTileDef,
  foundryDropIncomeLevels,
  foundryIncomeLevel,
  foundryIronPrice,
  foundryIsCityActive,
  foundryIsMerchantActive,
  foundryMerchantPool,
} from './board.js';
import {
  foundryConnectedMap,
  foundryEdgeOwned,
  foundryFindBeerSources,
  foundryPlanCoal,
  foundryPlanIron,
  foundryPreviewBuild,
  foundryPreviewNetwork,
  type BeerSource,
} from './network.js';
import type {
  FoundryAction,
  FoundryBuiltTile,
  FoundryCard,
  FoundryConfig,
  FoundryEvent,
  FoundryIndustry,
  FoundryMerchantState,
  FoundryPlayerState,
  FoundryState,
} from './types.js';

export function foundryTileDefByLevel(industry: FoundryIndustry, level: number) {
  return FOUNDRY_MAT_STACKS[industry].find((d) => d.level === level) ?? FOUNDRY_MAT_STACKS[industry][0];
}

export function foundryAddIncome(player: FoundryPlayerState, delta: number): void {
  player.incomePos = Math.max(0, Math.min(99, player.incomePos + delta));
}

export function foundryTileOutput(tile: FoundryBuiltTile, era: FoundryState['era']): number {
  const def = foundryTileDefByLevel(tile.industry, tile.level);
  return era === 'canal' ? (def.outputCanal ?? 0) : (def.outputRail ?? 0);
}

/** Flips a tile if its output/sell completed, immediately awarding VP + incomeGain. */
export function foundryFlipTile(state: FoundryState, tile: FoundryBuiltTile): void {
  if (tile.flipped) return;
  tile.flipped = true;
  tile.resources = 0;
  const def = foundryTileDefByLevel(tile.industry, tile.level);
  const owner = state.players[tile.owner];
  if (owner) {
    foundryAddIncome(owner, def.incomeGain);
  }
}

export function foundryPushEvent(state: FoundryState, ev: FoundryEvent): void {
  state.events.push(ev);
  if (state.events.length > 60) state.events.splice(0, state.events.length - 60);
}

function nextSeq(state: FoundryState): number {
  state.seq += 1;
  return state.seq;
}

export function foundryCanDevelopIndustry(ind: FoundryIndustry, matConsumed: number): string | null {
  const cur = foundryCurrentTileDef(ind, matConsumed);
  if (!cur) return '该工业板块已全部用完';
  if (cur.noDevelop) return '该陶器等级带灯泡标识，禁止被研发跳过';
  return null;
}

export interface DevelopPreview {
  ok: boolean;
  reason?: string;
  cost: number;
  levels: number[];
}

export function foundryPreviewDevelop(
  state: FoundryState,
  seat: number,
  industries: FoundryIndustry[],
  freeOne = false,
): DevelopPreview {
  const player = state.players[seat];
  if (!player) return { ok: false, reason: '无效座位', cost: 0, levels: [] };
  if (industries.length === 0 || industries.length > (freeOne ? 1 : 2)) {
    return { ok: false, reason: '每次研发只能移除 1–2 枚板块', cost: 0, levels: [] };
  }
  const simMat = { ...player.mat };
  const levels: number[] = [];
  for (const ind of industries) {
    const err = foundryCanDevelopIndustry(ind, simMat[ind]);
    if (err) return { ok: false, reason: err, cost: 0, levels: [] };
    levels.push(FOUNDRY_FLAT_MAT[ind][simMat[ind]].level);
    simMat[ind] += 1;
  }
  if (freeOne) {
    return { ok: true, cost: 0, levels };
  }
  const ironPlan = foundryPlanIron(state, industries.length);
  if (player.cash < ironPlan.marketCost) {
    return { ok: false, reason: `资金不足购买铁块（需 £${ironPlan.marketCost}）`, cost: ironPlan.marketCost, levels };
  }
  return { ok: true, cost: ironPlan.marketCost, levels };
}

export interface SellPreview {
  ok: boolean;
  reason?: string;
  totalBeer: number;
}

export function foundryPreviewSell(
  state: FoundryState,
  seat: number,
  sales: Array<{ cityId: string; slotIdx: number; merchantId: string }>,
): SellPreview {
  const player = state.players[seat];
  if (!player) return { ok: false, reason: '无效座位', totalBeer: 0 };
  if (sales.length === 0 || sales.length > 6) {
    return { ok: false, reason: '至少选择 1 座待售工厂', totalBeer: 0 };
  }

  // Deep-shallow simulate beer & merchant slot state so sequential multi-sell is exact
  const seenSlots = new Set<string>();
  const simCities: Record<string, { slots: Array<FoundryBuiltTile | null> }> = {};
  for (const [k, v] of Object.entries(state.cities)) {
    simCities[k] = { slots: v.slots.map((t) => (t ? { ...t } : null)) };
  }
  const simMerchants: Record<string, FoundryMerchantState> = {};
  for (const [k, v] of Object.entries(state.merchants)) {
    simMerchants[k] = { slots: v.slots.map((s) => ({ ...s })) };
  }
  const simState: FoundryState = { ...state, cities: simCities, merchants: simMerchants };

  let totalBeer = 0;
  for (const s of sales) {
    const key = `${s.cityId}:${s.slotIdx}`;
    if (seenSlots.has(key)) return { ok: false, reason: '同一座工厂不能在单次行动中重复出售', totalBeer: 0 };
    seenSlots.add(key);

    if (!foundryIsCityActive(s.cityId, state.playerCount)) {
      return { ok: false, reason: '所在城市未启用', totalBeer: 0 };
    }
    if (!foundryIsMerchantActive(s.merchantId, state.playerCount)) {
      return { ok: false, reason: '目标商埠未启用', totalBeer: 0 };
    }

    const tile = simCities[s.cityId]?.slots[s.slotIdx];
    if (!tile || tile.owner !== seat) return { ok: false, reason: '只能出售己方工厂', totalBeer: 0 };
    if (tile.flipped) return { ok: false, reason: '该工厂已翻面', totalBeer: 0 };
    if (tile.industry !== 'cotton' && tile.industry !== 'goods' && tile.industry !== 'pottery') {
      return { ok: false, reason: '煤/铁/酒厂不能通过销售行动翻面', totalBeer: 0 };
    }

    const reached = foundryConnectedMap(simState, s.cityId);
    if (!reached.has(s.merchantId)) {
      return { ok: false, reason: `该工厂尚未连通到【${FOUNDRY_MERCHANT_MAP.get(s.merchantId)?.name ?? s.merchantId}】`, totalBeer: 0 };
    }

    const ms = simMerchants[s.merchantId];
    const matchingSlot = ms?.slots.find((slot) => slot.good === tile.industry || slot.good === 'any');
    if (!matchingSlot) {
      return { ok: false, reason: '目标商埠不收购该品类商品', totalBeer: 0 };
    }

    const def = foundryTileDefByLevel(tile.industry, tile.level);
    const beerCost = def.beerCost ?? 0;
    const sources = foundryFindBeerSources(simState, seat, [s.cityId], beerCost, s.merchantId, tile.industry);
    if (!sources) {
      return { ok: false, reason: `缺少 ${beerCost} 桶可用啤酒来销售该工厂`, totalBeer: 0 };
    }
    consumeBeerSimulated(simState, sources);
    tile.flipped = true;
    totalBeer += beerCost;
  }

  return { ok: true, totalBeer };
}

function consumeBeerSimulated(state: FoundryState, sources: BeerSource[]): void {
  for (const src of sources) {
    if (src.kind === 'brewery' && src.cityId !== undefined && src.slotIdx !== undefined) {
      const t = state.cities[src.cityId]?.slots[src.slotIdx];
      if (t) t.resources = Math.max(0, t.resources - src.amount);
    } else if (src.kind === 'merchant' && src.merchantId && src.merchantSlotIdx !== undefined) {
      const slot = state.merchants[src.merchantId]?.slots[src.merchantSlotIdx];
      if (slot) slot.hasBeer = false;
    }
  }
}

function consumeBeerReal(state: FoundryState, sources: BeerSource[]): void {
  for (const src of sources) {
    if (src.kind === 'brewery' && src.cityId !== undefined && src.slotIdx !== undefined) {
      const t = state.cities[src.cityId]?.slots[src.slotIdx];
      if (t) {
        t.resources = Math.max(0, t.resources - src.amount);
        if (t.resources === 0) foundryFlipTile(state, t);
      }
    } else if (src.kind === 'merchant' && src.merchantId && src.merchantSlotIdx !== undefined) {
      const slot = state.merchants[src.merchantId]?.slots[src.merchantSlotIdx];
      if (slot) slot.hasBeer = false;
    }
  }
}

function consumeCoalReal(state: FoundryState, seat: number, targets: string[], count: number): number {
  const plan = foundryPlanCoal(state, targets, count);
  if (!plan.ok) throw new Error(plan.reason ?? '煤炭不足');
  for (const src of plan.boardSources) {
    const t = state.cities[src.cityId]?.slots[src.slotIdx];
    if (t) {
      t.resources = Math.max(0, t.resources - src.amount);
      if (t.resources === 0) foundryFlipTile(state, t);
    }
  }
  state.coalMarket = Math.max(0, state.coalMarket - plan.marketCount);
  if (plan.marketCost > 0) {
    state.players[seat].cash -= plan.marketCost;
    state.players[seat].spent += plan.marketCost;
  }
  return plan.marketCost;
}

function consumeIronReal(state: FoundryState, seat: number, count: number): number {
  const plan = foundryPlanIron(state, count);
  for (const src of plan.boardSources) {
    const t = state.cities[src.cityId]?.slots[src.slotIdx];
    if (t) {
      t.resources = Math.max(0, t.resources - src.amount);
      if (t.resources === 0) foundryFlipTile(state, t);
    }
  }
  state.ironMarket = Math.max(0, state.ironMarket - plan.marketCount);
  if (plan.marketCost > 0) {
    state.players[seat].cash -= plan.marketCost;
    state.players[seat].spent += plan.marketCost;
  }
  return plan.marketCost;
}

function discardCard(player: FoundryPlayerState, cardIdx: number): FoundryCard {
  const [card] = player.hand.splice(cardIdx, 1);
  if (card.kind !== 'wild_location' && card.kind !== 'wild_industry') {
    player.discards.push(card);
  }
  return card;
}

function drawUpToHandLimit(state: FoundryState): void {
  for (const seat of state.turnOrder) {
    const p = state.players[seat];
    while (p.hand.length < 8 && state.drawDeck.length > 0) {
      p.hand.push(state.drawDeck.pop()!);
    }
  }
}

function scoreCurrentEra(state: FoundryState): void {
  const activeEdges = foundryActiveEdges(state.playerCount);
  const linkVps = new Array<number>(state.playerCount).fill(0);
  const tileVps = new Array<number>(state.playerCount).fill(0);

  // Score connections
  for (const edge of activeEdges) {
    const owner = foundryEdgeOwned(state, edge.id);
    if (owner === null) continue;
    let pts = 0;
    for (const nodeId of [edge.a, edge.b]) {
      if (foundryIsMerchantActive(nodeId, state.playerCount)) {
        pts += 2;
      } else if (foundryIsCityActive(nodeId, state.playerCount)) {
        const cs = state.cities[nodeId];
        for (const tile of cs.slots) {
          if (tile && tile.flipped) {
            pts += foundryTileDefByLevel(tile.industry, tile.level).linkVp;
          }
        }
      }
    }
    linkVps[owner] += pts;
  }

  // Score flipped industry tiles
  for (const [cityId, cs] of Object.entries(state.cities)) {
    if (!foundryIsCityActive(cityId, state.playerCount)) continue;
    for (const tile of cs.slots) {
      if (tile && tile.flipped) {
        tileVps[tile.owner] += foundryTileDefByLevel(tile.industry, tile.level).vp;
      }
    }
  }

  const scores: Array<{ seat: number; linkVp: number; tileVp: number }> = [];
  for (let i = 0; i < state.playerCount; i++) {
    state.players[i].vp += linkVps[i] + tileVps[i];
    scores.push({ seat: i, linkVp: linkVps[i], tileVp: tileVps[i] });
  }
  foundryPushEvent(state, { seq: nextSeq(state), kind: 'era_score', era: state.era, scores });
}

function transitionToRailEra(state: FoundryState, rng: () => number): void {
  state.era = 'rail';
  state.round = 1;
  state.actionsLeft = 2;

  // Remove all canal edges & all level 1 industry tiles; reset linksLeft to 14
  for (const es of Object.values(state.edges)) {
    es.canalOwner = null;
  }
  for (const cs of Object.values(state.cities)) {
    cs.slots = cs.slots.map((t) => (t && t.level === 1 ? null : t));
  }
  for (const m of FOUNDRY_MERCHANTS) {
    if (!foundryIsMerchantActive(m.id, state.playerCount)) continue;
    for (const slot of state.merchants[m.id].slots) {
      slot.hasBeer = slot.good !== 'blank';
    }
  }
  for (const p of state.players) {
    p.linksLeft = 14;
    p.discards = [];
    p.hand = [];
    p.spent = 0;
  }

  // Rebuild fresh rail deck & deal 8 cards to each seat
  state.drawDeck = foundryBuildDeck(state.playerCount, state.config.mode, rng);
  drawUpToHandLimit(state);
  foundryPushEvent(state, { seq: nextSeq(state), kind: 'era_start', era: 'rail' });
}

function finalizeMatch(state: FoundryState): void {
  state.phase = 'finished';
  const sorted = [...state.players].sort((a, b) => {
    if (b.vp !== a.vp) return b.vp - a.vp;
    const incDiff = foundryIncomeLevel(b.incomePos) - foundryIncomeLevel(a.incomePos);
    if (incDiff !== 0) return incDiff;
    return b.cash - a.cash;
  });
  state.winnerSeat = sorted[0].seatIndex;
  foundryPushEvent(state, { seq: nextSeq(state), kind: 'finish', winnerSeat: state.winnerSeat });
}

function advanceAfterAction(state: FoundryState, rng: () => number): void {
  if (state.phase === 'bonus_develop' || state.phase === 'debt' || state.phase === 'finished') return;

  state.actionsLeft -= 1;
  if (state.actionsLeft > 0 && state.players[state.turnOrder[state.turnIdx]].hand.length > 0) return;

  // Advance to next player in turnOrder that still has cards (or finish round if nobody does)
  let nextIdx = state.turnIdx + 1;
  while (nextIdx < state.turnOrder.length && state.players[state.turnOrder[nextIdx]].hand.length === 0 && state.drawDeck.length === 0) {
    nextIdx += 1;
  }
  if (nextIdx < state.turnOrder.length) {
    state.turnIdx = nextIdx;
    state.actionsLeft = Math.min(
      state.era === 'canal' && state.round === 1 ? 1 : 2,
      Math.max(1, state.players[state.turnOrder[nextIdx]].hand.length),
    );
    return;
  }

  // End of round!
  // 1. Update turn order: least spent goes first; preserve relative order on ties
  const indexed = state.turnOrder.map((seat, orderIdx) => ({
    seat,
    spent: state.players[seat].spent,
    orderIdx,
  }));
  indexed.sort((a, b) => a.spent - b.spent || a.orderIdx - b.orderIdx);
  state.turnOrder = indexed.map((x) => x.seat);
  for (const p of state.players) p.spent = 0;

  // 2. Refill hands up to 8 from drawDeck
  drawUpToHandLimit(state);

  // 3. Collect/pay income (skip on the final round of Rail Era)
  const eraEnding = state.drawDeck.length === 0 && state.players.every((p) => p.hand.length === 0);
  const incomes: Array<{ seat: number; delta: number }> = [];
  if (!(state.era === 'rail' && eraEnding)) {
    for (const seat of state.turnOrder) {
      const p = state.players[seat];
      const delta = foundryIncomeLevel(p.incomePos);
      p.cash += delta;
      incomes.push({ seat, delta });
    }
    foundryPushEvent(state, { seq: nextSeq(state), kind: 'round_end', round: state.round, incomes });
  }

  // 4. Check for negative cash requiring tile liquidation
  for (const seat of state.turnOrder) {
    const p = state.players[seat];
    if (p.cash < 0) {
      const hasTile = hasOwnTile(state, seat);
      if (hasTile) {
        state.phase = 'debt';
        state.debtSeat = seat;
        state.debtOwed = -p.cash;
        return;
      } else {
        // Fallback: deduct 1 VP per unpaid £ (clamped at 0), reset cash to 0 so game never soft-locks
        p.vp = Math.max(0, p.vp - Math.abs(p.cash));
        p.cash = 0;
      }
    }
  }

  finishRoundOrEra(state, eraEnding, rng);
}

function hasOwnTile(state: FoundryState, seat: number): boolean {
  for (const cs of Object.values(state.cities)) {
    if (cs.slots.some((t) => t && t.owner === seat)) return true;
  }
  return false;
}

function finishRoundOrEra(state: FoundryState, eraEnding: boolean, rng: () => number): void {
  if (eraEnding) {
    scoreCurrentEra(state);
    if (state.era === 'canal') {
      transitionToRailEra(state, rng);
      state.turnIdx = 0;
      state.actionsLeft = 2;
      state.phase = 'play';
    } else {
      finalizeMatch(state);
    }
    return;
  }

  state.round += 1;
  state.turnIdx = 0;
  while (state.turnIdx < state.turnOrder.length && state.players[state.turnOrder[state.turnIdx]].hand.length === 0 && state.drawDeck.length === 0) {
    state.turnIdx += 1;
  }
  if (state.turnIdx >= state.turnOrder.length) {
    scoreCurrentEra(state);
    if (state.era === 'canal') {
      transitionToRailEra(state, rng);
      state.turnIdx = 0;
      state.actionsLeft = 2;
      state.phase = 'play';
    } else {
      finalizeMatch(state);
    }
    return;
  }
  state.actionsLeft = Math.min(2, Math.max(1, state.players[state.turnOrder[state.turnIdx]].hand.length));
  state.phase = 'play';
}

export function foundryCurrentSeat(state: FoundryState): number | null {
  if (state.phase === 'finished') return null;
  if (state.phase === 'bonus_develop') return state.bonusSeat;
  if (state.phase === 'debt') return state.debtSeat;
  return state.turnOrder[state.turnIdx] ?? null;
}

export function createFoundryState(
  seats: Array<{ userId: string; nickname: string; avatarId: string; isBot: boolean }>,
  config: FoundryConfig,
  rng: () => number,
): FoundryState {
  const playerCount = Math.max(2, Math.min(4, seats.length));
  const mode = config.mode === 'quick' ? 'quick' : 'standard';
  const startCash = mode === 'quick' ? 22 : 17;

  const cities: Record<string, { slots: Array<FoundryBuiltTile | null> }> = {};
  for (const c of FOUNDRY_CITIES) {
    cities[c.id] = { slots: c.slots.map(() => null) };
  }

  const merchantPool = foundryMerchantPool(playerCount, rng);
  let mpIdx = 0;
  const merchants: Record<string, FoundryMerchantState> = {};
  for (const m of FOUNDRY_MERCHANTS) {
    const active = foundryIsMerchantActive(m.id, playerCount);
    merchants[m.id] = {
      slots: Array.from({ length: m.slotCount }, () => {
        const good = active ? (merchantPool[mpIdx++] ?? 'blank') : 'blank';
        return { good, hasBeer: active && good !== 'blank' };
      }),
    };
  }

  const edges: Record<string, { canalOwner: null; railOwner: null }> = {};
  for (const e of foundryActiveEdges(playerCount)) {
    edges[e.id] = { canalOwner: null, railOwner: null };
  }

  const drawDeck = foundryBuildDeck(playerCount, mode, rng);
  const players: FoundryPlayerState[] = seats.slice(0, playerCount).map((s, idx) => {
    const hand: FoundryCard[] = [];
    for (let i = 0; i < 8 && drawDeck.length > 0; i++) hand.push(drawDeck.pop()!);
    return {
      seatIndex: idx,
      userId: s.userId,
      nickname: s.nickname,
      avatarId: s.avatarId,
      isBot: s.isBot,
      cash: startCash,
      spent: 0,
      vp: 0,
      incomePos: FOUNDRY_START_INCOME_POS,
      hand,
      discards: [],
      mat: { coal: 0, iron: 0, brewery: 0, cotton: 0, goods: 0, pottery: 0 },
      linksLeft: 14,
      soldCount: 0,
      builtCount: 0,
    };
  });

  // Randomize initial turn order
  const turnOrder = players.map((p) => p.seatIndex);
  for (let i = turnOrder.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [turnOrder[i], turnOrder[j]] = [turnOrder[j], turnOrder[i]];
  }

  const approxRoundsPerEra = Math.max(4, Math.ceil(drawDeck.length / (playerCount * 2)) + 4);
  return {
    config: { mode },
    playerCount,
    era: 'canal',
    round: 1,
    maxRounds: approxRoundsPerEra,
    turnOrder,
    turnIdx: 0,
    actionsLeft: 1, // First round of Canal Era has 1 action per player
    phase: 'play',
    bonusSeat: null,
    debtSeat: null,
    debtOwed: 0,
    coalMarket: FOUNDRY_COAL_MAX - 1, // £1 slot starts with 1 empty space (13 cubes)
    ironMarket: FOUNDRY_IRON_MAX - 2, // £1 slot starts empty (8 cubes)
    drawDeck,
    cities,
    merchants,
    edges,
    players,
    winnerSeat: null,
    seq: 1,
    events: [{ seq: 1, kind: 'era_start', era: 'canal' }],
  };
}

export function applyFoundryAction(
  prevState: FoundryState,
  seatIndex: number,
  action: FoundryAction,
  rng: () => number,
): FoundryState {
  const curSeat = foundryCurrentSeat(prevState);
  if (curSeat === null || curSeat !== seatIndex) {
    throw new Error('当前不是你的行动回合');
  }

  const state: FoundryState = structuredClone(prevState);
  const player = state.players[seatIndex];

  if (state.phase === 'bonus_develop') {
    if (action.type !== 'bonus_develop') throw new Error('请先选择要免费研发的工业或跳过');
    if (action.industry !== null) {
      const err = foundryCanDevelopIndustry(action.industry, player.mat[action.industry]);
      if (err) throw new Error(err);
      const lvl = FOUNDRY_FLAT_MAT[action.industry][player.mat[action.industry]].level;
      player.mat[action.industry] += 1;
      foundryPushEvent(state, {
        seq: nextSeq(state),
        kind: 'develop',
        seat: seatIndex,
        items: [{ industry: action.industry, level: lvl }],
        cost: 0,
        bonus: true,
      });
    }
    state.bonusSeat = null;
    state.phase = 'play';
    advanceAfterAction(state, rng);
    return state;
  }

  if (state.phase === 'debt') {
    if (action.type !== 'liquidate') throw new Error('负现金必须先拆除一座己方工厂抵债');
    const cs = state.cities[action.cityId];
    const tile = cs?.slots[action.slotIdx];
    if (!tile || tile.owner !== seatIndex) throw new Error('只能拆除自己的工厂');
    const def = foundryTileDefByLevel(tile.industry, tile.level);
    const refund = Math.floor(def.cost / 2);
    player.cash += refund;
    cs.slots[action.slotIdx] = null;
    foundryPushEvent(state, {
      seq: nextSeq(state),
      kind: 'liquidate',
      seat: seatIndex,
      cityId: action.cityId,
      cash: refund,
    });

    if (player.cash < 0 && hasOwnTile(state, seatIndex)) {
      state.debtOwed = -player.cash;
      return state;
    }
    if (player.cash < 0) {
      player.vp = Math.max(0, player.vp - Math.abs(player.cash));
      player.cash = 0;
    }

    // Check if another player down the order also owes cash
    for (const s of state.turnOrder) {
      const other = state.players[s];
      if (other.cash < 0) {
        if (hasOwnTile(state, s)) {
          state.debtSeat = s;
          state.debtOwed = -other.cash;
          return state;
        }
        other.vp = Math.max(0, other.vp - Math.abs(other.cash));
        other.cash = 0;
      }
    }

    state.debtSeat = null;
    state.debtOwed = 0;
    state.phase = 'play';
    const eraEnding = state.drawDeck.length === 0 && state.players.every((p) => p.hand.length === 0);
    finishRoundOrEra(state, eraEnding, rng);
    return state;
  }

  // Normal action phase ('play')
  switch (action.type) {
    case 'build': {
      const preview = foundryPreviewBuild(state, seatIndex, action.cardIndices, action.cityId, action.slotIdx, action.industry);
      if (!preview.ok) throw new Error(preview.reason ?? '无法在此建造');
      const tileDef = foundryCurrentTileDef(action.industry, player.mat[action.industry])!;
      // Remove discarded cards highest index first
      const sortedIdx = [...action.cardIndices].sort((a, b) => b - a);
      for (const idx of sortedIdx) discardCard(player, idx);

      // Spend cash & resources
      player.cash -= tileDef.cost;
      player.spent += tileDef.cost;
      if (tileDef.coalCost > 0) consumeCoalReal(state, seatIndex, [action.cityId], tileDef.coalCost);
      if (tileDef.ironCost > 0) consumeIronReal(state, seatIndex, tileDef.ironCost);

      // Advance mat & place tile
      player.mat[action.industry] += 1;
      player.builtCount += 1;
      const newTile: FoundryBuiltTile = {
        owner: seatIndex,
        industry: action.industry,
        level: tileDef.level,
        flipped: false,
        resources: 0,
      };
      if (action.industry === 'coal' || action.industry === 'iron' || action.industry === 'brewery') {
        newTile.resources = foundryTileOutput(newTile, state.era);
      }
      state.cities[action.cityId].slots[action.slotIdx] = newTile;

      let marketSold = 0;
      // Coal/Iron immediate market sell if connected/always-iron
      if (action.industry === 'coal') {
        const connectedToMerchant = [...foundryConnectedMap(state, action.cityId).keys()].some((id) =>
          foundryIsMerchantActive(id, state.playerCount),
        );
        if (connectedToMerchant) {
          while (newTile.resources > 0 && state.coalMarket < FOUNDRY_COAL_MAX) {
            state.coalMarket += 1;
            player.cash += foundryCoalPrice(state.coalMarket);
            newTile.resources -= 1;
            marketSold += 1;
          }
          if (newTile.resources === 0) foundryFlipTile(state, newTile);
        }
      } else if (action.industry === 'iron') {
        while (newTile.resources > 0 && state.ironMarket < FOUNDRY_IRON_MAX) {
          state.ironMarket += 1;
          player.cash += foundryIronPrice(state.ironMarket);
          newTile.resources -= 1;
          marketSold += 1;
        }
        if (newTile.resources === 0) foundryFlipTile(state, newTile);
      }

      foundryPushEvent(state, {
        seq: nextSeq(state),
        kind: 'build',
        seat: seatIndex,
        cityId: action.cityId,
        industry: action.industry,
        level: tileDef.level,
        cost: preview.cashCost,
        marketSold: marketSold || undefined,
      });
      advanceAfterAction(state, rng);
      return state;
    }

    case 'network': {
      if (action.cardIndex < 0 || action.cardIndex >= player.hand.length) throw new Error('请选择有效手牌');
      const preview = foundryPreviewNetwork(state, seatIndex, action.edgeIds);
      if (!preview.ok) throw new Error(preview.reason ?? '无法铺设连接');
      discardCard(player, action.cardIndex);

      if (state.era === 'canal') {
        player.cash -= 3;
        player.spent += 3;
        player.linksLeft -= 1;
        state.edges[action.edgeIds[0]].canalOwner = seatIndex;
      } else {
        const baseCash = action.edgeIds.length === 1 ? 5 : 15;
        player.cash -= baseCash;
        player.spent += baseCash;
        player.linksLeft -= action.edgeIds.length;
        const targets: string[] = [];
        for (const eid of action.edgeIds) {
          const edge = foundryActiveEdges(state.playerCount).find((e) => e.id === eid)!;
          targets.push(edge.a, edge.b);
          state.edges[eid].railOwner = seatIndex;
        }
        consumeCoalReal(state, seatIndex, targets, action.edgeIds.length);
        if (action.edgeIds.length === 2) {
          const beer = foundryFindBeerSources(state, seatIndex, targets, 1)!;
          consumeBeerReal(state, beer);
        }
      }

      foundryPushEvent(state, {
        seq: nextSeq(state),
        kind: 'network',
        seat: seatIndex,
        edgeIds: action.edgeIds,
        era: state.era,
        cost: preview.cashCost,
      });
      advanceAfterAction(state, rng);
      return state;
    }

    case 'develop': {
      if (action.cardIndex < 0 || action.cardIndex >= player.hand.length) throw new Error('请选择有效手牌');
      const preview = foundryPreviewDevelop(state, seatIndex, action.industries);
      if (!preview.ok) throw new Error(preview.reason ?? '无法研发');
      discardCard(player, action.cardIndex);
      const cost = consumeIronReal(state, seatIndex, action.industries.length);
      const items = action.industries.map((ind, idx) => {
        player.mat[ind] += 1;
        return { industry: ind, level: preview.levels[idx] };
      });
      foundryPushEvent(state, { seq: nextSeq(state), kind: 'develop', seat: seatIndex, items, cost });
      advanceAfterAction(state, rng);
      return state;
    }

    case 'sell': {
      if (action.cardIndex < 0 || action.cardIndex >= player.hand.length) throw new Error('请选择有效手牌');
      const preview = foundryPreviewSell(state, seatIndex, action.sales);
      if (!preview.ok) throw new Error(preview.reason ?? '无法完成销售');
      discardCard(player, action.cardIndex);

      const items: Array<{ cityId: string; industry: FoundryIndustry; level: number; vp: number }> = [];
      let triggeredBonus: 'develop' | 'income2' | 'vp4' | 'cash5' | 'vp3' | undefined;

      for (const s of action.sales) {
        const tile = state.cities[s.cityId].slots[s.slotIdx]!;
        const def = foundryTileDefByLevel(tile.industry, tile.level);
        const sources = foundryFindBeerSources(state, seatIndex, [s.cityId], def.beerCost ?? 0, s.merchantId, tile.industry)!;
        const usedMerchantBeer = sources.some((src) => src.kind === 'merchant');
        consumeBeerReal(state, sources);
        foundryFlipTile(state, tile);
        player.soldCount += 1;
        items.push({ cityId: s.cityId, industry: tile.industry, level: tile.level, vp: def.vp });

        if (usedMerchantBeer) {
          const bonus = FOUNDRY_MERCHANT_MAP.get(s.merchantId)?.bonus;
          if (bonus === 'cash5') player.cash += 5;
          else if (bonus === 'vp3') player.vp += 3;
          else if (bonus === 'vp4') player.vp += 4;
          else if (bonus === 'income2') foundryAddIncome(player, 2);
          else if (bonus === 'develop' && FOUNDRY_INDUSTRIES.some((ind) => foundryCanDevelopIndustry(ind, player.mat[ind]) === null)) {
            triggeredBonus = 'develop';
          }
          if (bonus && !triggeredBonus) triggeredBonus = bonus;
        }
      }

      foundryPushEvent(state, {
        seq: nextSeq(state),
        kind: 'sell',
        seat: seatIndex,
        merchantId: action.sales[0].merchantId,
        items,
        bonus: triggeredBonus,
      });

      if (triggeredBonus === 'develop') {
        state.phase = 'bonus_develop';
        state.bonusSeat = seatIndex;
        return state;
      }
      advanceAfterAction(state, rng);
      return state;
    }

    case 'loan': {
      if (action.cardIndex < 0 || action.cardIndex >= player.hand.length) throw new Error('请选择有效手牌');
      discardCard(player, action.cardIndex);
      player.cash += 30;
      player.incomePos = foundryDropIncomeLevels(player.incomePos, 3);
      const newIncome = foundryIncomeLevel(player.incomePos);
      foundryPushEvent(state, { seq: nextSeq(state), kind: 'loan', seat: seatIndex, cash: 30, newIncome });
      advanceAfterAction(state, rng);
      return state;
    }

    case 'scout': {
      if (player.hand.some((c) => c.kind === 'wild_location' || c.kind === 'wild_industry')) {
        throw new Error('手牌中已有万能卡时不能再执行侦察');
      }
      if (action.cardIndices.length !== 3 || new Set(action.cardIndices).size !== 3) {
        throw new Error('侦察需要弃掉 3 张不同的手牌');
      }
      for (const idx of action.cardIndices) {
        if (idx < 0 || idx >= player.hand.length) throw new Error('手牌索引无效');
      }
      const sorted = [...action.cardIndices].sort((a, b) => b - a);
      for (const idx of sorted) discardCard(player, idx);
      const s = nextSeq(state);
      player.hand.push(
        { id: `wild-loc-${seatIndex}-${s}`, kind: 'wild_location' },
        { id: `wild-ind-${seatIndex}-${s}`, kind: 'wild_industry' },
      );
      foundryPushEvent(state, { seq: nextSeq(state), kind: 'scout', seat: seatIndex });
      advanceAfterAction(state, rng);
      return state;
    }

    case 'pass': {
      if (player.hand.length > 0) {
        if (action.cardIndex < 0 || action.cardIndex >= player.hand.length) throw new Error('请选择要弃置的手牌');
        discardCard(player, action.cardIndex);
      }
      foundryPushEvent(state, { seq: nextSeq(state), kind: 'pass', seat: seatIndex });
      advanceAfterAction(state, rng);
      return state;
    }

    default:
      throw new Error('当前阶段不支持该操作');
  }
}
