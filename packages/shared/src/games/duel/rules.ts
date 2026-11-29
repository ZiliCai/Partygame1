import {
  DUEL_CARD_BY_ID,
  DUEL_RESOURCES,
  DUEL_WONDER_BY_ID,
} from './cards.js';
import type {
  DuelAction,
  DuelCardDef,
  DuelPlayerState,
  DuelPyramidNode,
  DuelResource,
  DuelScienceSymbol,
  DuelState,
  DuelView,
  DuelWonderDef,
} from './types.js';

export function duelExposedSlots(pyramid: readonly DuelPyramidNode[]): number[] {
  const out: number[] = [];
  for (const node of pyramid) {
    if (node.taken) continue;
    if (node.coveredBy.every((blocker) => pyramid[blocker]?.taken)) {
      out.push(node.slot);
    }
  }
  return out;
}

export function duelFixedProduction(player: Pick<DuelPlayerState, 'builtCards'>): Record<DuelResource, number> {
  const prod: Record<DuelResource, number> = {
    wood: 0,
    stone: 0,
    clay: 0,
    glass: 0,
    scroll: 0,
  };
  for (const id of player.builtCards) {
    const def = DUEL_CARD_BY_ID.get(id);
    if (!def?.produces) continue;
    for (const r of DUEL_RESOURCES) {
      prod[r] += def.produces[r] ?? 0;
    }
  }
  return prod;
}

export function duelWildcards(
  player: Pick<DuelPlayerState, 'builtCards' | 'wonders'>,
): { rawWild: number; craftedWild: number } {
  let rawWild = 0;
  let craftedWild = 0;
  for (const id of player.builtCards) {
    const def = DUEL_CARD_BY_ID.get(id);
    if (def?.wildcardRaw) rawWild += 1;
    if (def?.wildcardCrafted) craftedWild += 1;
  }
  for (const w of player.wonders) {
    if (!w.built) continue;
    const def = DUEL_WONDER_BY_ID.get(w.id);
    if (def?.wildcardRaw) rawWild += 1;
    if (def?.wildcardCrafted) craftedWild += 1;
  }
  return { rawWild, craftedWild };
}

export function duelTradeUnitPrice(
  player: Pick<DuelPlayerState, 'builtCards'>,
  opponent: Pick<DuelPlayerState, 'builtCards'>,
  res: DuelResource,
): number {
  for (const id of player.builtCards) {
    const def = DUEL_CARD_BY_ID.get(id);
    if (def?.discountRes?.includes(res)) return 1;
  }
  const oppProd = duelFixedProduction(opponent)[res];
  return 2 + oppProd;
}

export function duelResourceCost(
  player: Pick<DuelPlayerState, 'builtCards' | 'wonders'>,
  opponent: Pick<DuelPlayerState, 'builtCards'>,
  required: Partial<Record<DuelResource, number>> | undefined,
  discountFreeAny = 0,
): { totalCost: number; tradeFeePaid: number } {
  if (!required) return { totalCost: 0, tradeFeePaid: 0 };

  const fixed = duelFixedProduction(player);
  const { rawWild, craftedWild } = duelWildcards(player);

  const missing: Array<{ res: DuelResource; price: number }> = [];
  for (const r of DUEL_RESOURCES) {
    const need = Math.max(0, (required[r] ?? 0) - fixed[r]);
    if (need > 0) {
      const price = duelTradeUnitPrice(player, opponent, r);
      for (let i = 0; i < need; i++) missing.push({ res: r, price });
    }
  }

  // Greedily apply raw wildcards to the highest-priced missing raw material
  const rawSet: ReadonlySet<DuelResource> = new Set(['wood', 'stone', 'clay']);
  missing.sort((a, b) => b.price - a.price);

  let remRaw = rawWild;
  let remCrafted = craftedWild;
  const afterWilds: typeof missing = [];
  for (const m of missing) {
    if (rawSet.has(m.res) && remRaw > 0) {
      remRaw -= 1;
    } else if (!rawSet.has(m.res) && remCrafted > 0) {
      remCrafted -= 1;
    } else {
      afterWilds.push(m);
    }
  }

  // Apply architecture/masonry free-any-resource discounts to most expensive remaining deficits
  const finalDeficits = afterWilds.slice(Math.max(0, discountFreeAny));
  let tradeFeePaid = 0;
  for (const m of finalDeficits) tradeFeePaid += m.price;
  return { totalCost: tradeFeePaid, tradeFeePaid };
}

export function duelHasChain(player: Pick<DuelPlayerState, 'builtCards'>, chainFrom?: string): boolean {
  if (!chainFrom) return false;
  return player.builtCards.some((id) => DUEL_CARD_BY_ID.get(id)?.chainSymbol === chainFrom);
}

export function duelCardCost(
  player: Pick<DuelPlayerState, 'builtCards' | 'wonders' | 'tokens'>,
  opponent: Pick<DuelPlayerState, 'builtCards'>,
  card: DuelCardDef,
): { cost: number; tradeFee: number; freeByChain: boolean } {
  if (duelHasChain(player, card.chainFrom)) {
    return { cost: 0, tradeFee: 0, freeByChain: true };
  }
  const freeAny = card.color === 'civic' && player.tokens.includes('masonry') ? 2 : 0;
  const res = duelResourceCost(player, opponent, card.costRes, freeAny);
  const coinFee = card.costCoins ?? 0;
  return {
    cost: coinFee + res.totalCost,
    tradeFee: res.tradeFeePaid,
    freeByChain: false,
  };
}

export function duelWonderCost(
  player: Pick<DuelPlayerState, 'builtCards' | 'wonders' | 'tokens'>,
  opponent: Pick<DuelPlayerState, 'builtCards'>,
  wonder: DuelWonderDef,
): { cost: number; tradeFee: number } {
  const freeAny = player.tokens.includes('architecture') ? 2 : 0;
  const res = duelResourceCost(player, opponent, wonder.costRes, freeAny);
  return { cost: res.totalCost, tradeFee: res.tradeFeePaid };
}

export function duelDiscardGold(player: Pick<DuelPlayerState, 'builtCards'>): number {
  let yellow = 0;
  for (const id of player.builtCards) {
    if (DUEL_CARD_BY_ID.get(id)?.color === 'commerce') yellow += 1;
  }
  return 2 + yellow;
}

export function duelScienceSymbols(player: Pick<DuelPlayerState, 'builtCards' | 'tokens'>): DuelScienceSymbol[] {
  const set = new Set<DuelScienceSymbol>();
  for (const id of player.builtCards) {
    const sym = DUEL_CARD_BY_ID.get(id)?.science;
    if (sym) set.add(sym);
  }
  if (player.tokens.includes('law')) set.add('law');
  return [...set];
}

export function duelCountSciencePairsTarget(
  player: Pick<DuelPlayerState, 'builtCards'>,
  symbol: Exclude<DuelScienceSymbol, 'law'>,
): number {
  let count = 0;
  for (const id of player.builtCards) {
    if (DUEL_CARD_BY_ID.get(id)?.science === symbol) count += 1;
  }
  return count;
}

export function duelTotalWondersBuilt(players: readonly Pick<DuelPlayerState, 'wonders'>[]): number {
  let total = 0;
  for (const p of players) {
    for (const w of p.wonders) {
      if (w.built) total += 1;
    }
  }
  return total;
}

export function duelMilitaryVP(milPos: number, seat: number): number {
  const lead = seat === 0 ? milPos : -milPos;
  if (lead <= 0) return 0;
  if (lead <= 2) return 2;
  if (lead <= 5) return 5;
  return 10;
}

export function duelCountColor(player: Pick<DuelPlayerState, 'builtCards'>, color: DuelCardDef['color']): number {
  let c = 0;
  for (const id of player.builtCards) {
    if (DUEL_CARD_BY_ID.get(id)?.color === color) c += 1;
  }
  return c;
}

export function duelComputeScoreBreakdown(
  state: Pick<DuelState | DuelView, 'players' | 'milPos'>,
  seat: number,
): {
  total: number;
  civic: number;
  science: number;
  commerce: number;
  guild: number;
  wonder: number;
  token: number;
  military: number;
  coinVP: number;
} {
  const me = state.players.find((p) => p.seatIndex === seat)!;
  const opp = state.players.find((p) => p.seatIndex !== seat)!;

  let civic = 0;
  let science = 0;
  let commerce = 0;
  let guild = 0;

  for (const id of me.builtCards) {
    const def = DUEL_CARD_BY_ID.get(id);
    if (!def) continue;
    const baseVp = def.vp ?? 0;
    if (def.color === 'civic') civic += baseVp;
    else if (def.color === 'science') science += baseVp;
    else if (def.color === 'commerce') commerce += baseVp;
    else if (def.color === 'guild' && def.guildRule) {
      if (def.guildRule === 'builders') {
        const myW = me.wonders.filter((w) => w.built).length;
        const oppW = opp.wonders.filter((w) => w.built).length;
        guild += 2 * Math.max(myW, oppW);
      } else if (def.guildRule === 'moneylenders') {
        guild += Math.floor(Math.max(me.coins, opp.coins) / 3);
      } else if (def.guildRule === 'merchants') {
        guild += Math.max(duelCountColor(me, 'commerce'), duelCountColor(opp, 'commerce'));
      } else if (def.guildRule === 'magistrates') {
        guild += Math.max(duelCountColor(me, 'civic'), duelCountColor(opp, 'civic'));
      } else if (def.guildRule === 'tacticians') {
        guild += Math.max(duelCountColor(me, 'military'), duelCountColor(opp, 'military'));
      } else if (def.guildRule === 'scientists') {
        guild += Math.max(duelCountColor(me, 'science'), duelCountColor(opp, 'science'));
      }
    }
  }

  let wonder = 0;
  for (const w of me.wonders) {
    if (w.built) wonder += DUEL_WONDER_BY_ID.get(w.id)?.vp ?? 0;
  }

  let token = 0;
  if (me.tokens.includes('agriculture')) token += 4;
  if (me.tokens.includes('mathematics')) token += 3 * me.tokens.length;

  const military = duelMilitaryVP(state.milPos, seat);
  const coinVP = Math.floor(me.coins / 3);
  const total = civic + science + commerce + guild + wonder + token + military + coinVP;

  return { total, civic, science, commerce, guild, wonder, token, military, coinVP };
}

export function duelLegalActions(
  state: Pick<DuelState | DuelView, 'phase' | 'currentSeat' | 'draftPool' | 'pyramid' | 'pending' | 'players'>,
  seat: number,
): DuelAction[] {
  if (state.phase === 'finished' || seat !== state.currentSeat) return [];

  if (state.phase === 'wonder_draft') {
    return state.draftPool.map((wonderId) => ({ type: 'draft_wonder', wonderId }));
  }

  if (state.phase === 'pick_token' && state.pending?.kind === 'pick_token') {
    return state.pending.choices.map((tokenId) => ({ type: 'pick_token', tokenId }));
  }

  if (state.phase === 'pick_destroy' && state.pending?.kind === 'pick_destroy') {
    return state.pending.choices.map((cardId) => ({ type: 'destroy_card', cardId }));
  }

  if (state.phase === 'pick_discard' && state.pending?.kind === 'pick_discard') {
    return state.pending.choices.map((cardId) => ({ type: 'build_discard', cardId }));
  }

  if (state.phase === 'choose_starter') {
    return [{ type: 'choose_starter', seat: 0 }, { type: 'choose_starter', seat: 1 }];
  }

  if (state.phase !== 'play') return [];

  const me = state.players.find((p) => p.seatIndex === seat);
  const opp = state.players.find((p) => p.seatIndex !== seat);
  if (!me || !opp) return [];

  const exposed = duelExposedSlots(state.pyramid);
  const actions: DuelAction[] = [];
  const totalWonders = duelTotalWondersBuilt(state.players);

  for (const slot of exposed) {
    const node = state.pyramid[slot];
    const card = node?.cardId ? DUEL_CARD_BY_ID.get(node.cardId) : null;
    if (card) {
      const { cost } = duelCardCost(me, opp, card);
      if (me.coins >= cost) {
        actions.push({ type: 'build', slot });
      }
    }
    actions.push({ type: 'discard', slot });

    if (totalWonders < 7) {
      for (const w of me.wonders) {
        if (w.built || w.retired) continue;
        const wDef = DUEL_WONDER_BY_ID.get(w.id);
        if (!wDef) continue;
        const { cost } = duelWonderCost(me, opp, wDef);
        if (me.coins >= cost) {
          actions.push({ type: 'wonder', slot, wonderId: w.id });
        }
      }
    }
  }

  return actions;
}
