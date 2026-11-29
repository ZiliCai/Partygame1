import type { GameEngine } from '../../engine/types.js';
import type { MatchParticipantResult, RoomSeat } from '../../types/common.js';
import {
  ALL_CARDS,
  ALL_PATRONS,
  sceneOf,
  GEM_COLORS,
  gemToken,
  gemSupplyFor,
  GOLD_SUPPLY,
  MARKET_SIZE,
  MAX_RESERVED,
  TIER_NAMES,
  TOKEN_COLORS,
  TOKEN_LIMIT,
} from './data.js';
import type {
  CardTier,
  GemCard,
  GemColor,
  GemCounts,
  GemsAction,
  GemsConfig,
  GemsEventLog,
  GemsPlayerState,
  GemsState,
  TokenColor,
} from './types.js';

import { bonusesOf, emptyGems, emptyTokens, isHiddenCard, paymentFor, tokenTotal } from './economy.js';
import { chooseHardBot } from './hardBot.js';

export { bonusesOf, emptyGems, emptyTokens, isHiddenCard, paymentFor, tokenTotal } from './economy.js';

const MAX_LOGS = 20;
const TIERS: CardTier[] = [1, 2, 3];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function shuffle<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function clone(state: GemsState): GemsState {
  return {
    ...state,
    bank: { ...state.bank },
    decks: { 1: [...state.decks[1]], 2: [...state.decks[2]], 3: [...state.decks[3]] },
    deckCounts: { ...state.deckCounts },
    market: { 1: [...state.market[1]], 2: [...state.market[2]], 3: [...state.market[3]] },
    patrons: [...state.patrons],
    players: state.players.map((p) => ({
      ...p,
      tokens: { ...p.tokens },
      built: [...p.built],
      reserved: [...p.reserved],
      patrons: [...p.patrons],
    })),
    logs: [...state.logs],
  };
}

function pushLog(state: GemsState, seatIndex: number, kind: GemsEventLog['kind'], text: string) {
  state.logs.push({
    id: `${state.turnCount}-${state.logs.length}-${Math.random().toString(36).slice(2, 6)}`,
    seatIndex,
    kind,
    text,
  });
  if (state.logs.length > MAX_LOGS) state.logs = state.logs.slice(-MAX_LOGS);
}

function recountPoints(p: GemsPlayerState) {
  p.points = p.built.reduce((s, c) => s + c.points, 0) + p.patrons.reduce((s, n) => s + n.points, 0);
}

export function cardLabel(card: GemCard): string {
  return `「${sceneOf(card).name}」`;
}

function colorsLabel(colors: TokenColor[]): string {
  const counts = new Map<TokenColor, number>();
  for (const c of colors) counts.set(c, (counts.get(c) ?? 0) + 1);
  return [...counts.entries()].map(([c, n]) => `${gemToken(c)}×${n}`).join(' ');
}

function combinations<T>(items: T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (items.length < k) return [];
  const [first, ...rest] = items;
  return [...combinations(rest, k - 1).map((c) => [first, ...c]), ...combinations(rest, k)];
}

function findMarketCard(state: GemsState, cardId: string): { tier: CardTier; index: number } | null {
  for (const tier of TIERS) {
    const index = state.market[tier].findIndex((c) => c?.id === cardId);
    if (index !== -1) return { tier, index };
  }
  return null;
}

function refillSlot(state: GemsState, tier: CardTier, index: number) {
  const next = state.decks[tier].shift() ?? null;
  state.market[tier][index] = next;
  state.deckCounts[tier] = state.decks[tier].length;
}

export function getDefaultGemsConfig(): GemsConfig {
  return { targetScore: 15 };
}

export function normalizeGemsConfig(raw: unknown): GemsConfig {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const t = obj.targetScore;
  return { targetScore: t === 12 || t === 18 ? t : 15 };
}

/* ------------------------------------------------------------------ */
/* Turn flow                                                           */
/* ------------------------------------------------------------------ */

function rankPlayers(players: GemsPlayerState[]): GemsPlayerState[] {
  return [...players].sort(
    (a, b) => b.points - a.points || a.built.length - b.built.length || a.seatIndex - b.seatIndex,
  );
}

/** End of the current player's turn: patron visit, final-round check, next player. */
function endTurn(state: GemsState): boolean {
  const player = state.players[state.currentTurnIdx];

  const bonus = bonusesOf(player);
  const visiting = state.patrons.find((patron) =>
    GEM_COLORS.every((c) => bonus[c] >= (patron.requires[c] ?? 0)),
  );
  if (visiting) {
    state.patrons = state.patrons.filter((p) => p.id !== visiting.id);
    player.patrons.push(visiting);
    recountPoints(player);
    pushLog(state, player.seatIndex, 'patron', `${visiting.name} 登门拜访了 ${player.nickname}！+${visiting.points} 分`);
    if (state.lastMove) state.lastMove = { ...state.lastMove, patronId: visiting.id };
  }

  if (!state.finalRound && player.points >= state.config.targetScore) {
    state.finalRound = true;
    pushLog(state, player.seatIndex, 'final', `${player.nickname} 达到 ${state.config.targetScore} 分！打完这一轮就结算`);
  }

  const nextIdx = (state.currentTurnIdx + 1) % state.players.length;
  state.turnCount += 1;
  if (state.finalRound && nextIdx === (state.startTurnIdx ?? 0)) {
    state.phase = 'finished';
    const ranked = rankPlayers(state.players);
    state.winnerSeatIndex = ranked[0].seatIndex;
    pushLog(state, ranked[0].seatIndex, 'finish', `${ranked[0].nickname} 以 ${ranked[0].points} 分拔得头筹！`);
    return true;
  }
  state.currentTurnIdx = nextIdx;
  state.phase = 'action';
  return false;
}

/** After a main action: discard down to the limit first, otherwise end the turn. */
function afterMainAction(state: GemsState): boolean {
  const player = state.players[state.currentTurnIdx];
  if (tokenTotal(player.tokens) > TOKEN_LIMIT) {
    state.phase = 'discard';
    return false;
  }
  return endTurn(state);
}

/* ------------------------------------------------------------------ */
/* Bot                                                                 */
/* ------------------------------------------------------------------ */

function visibleOptions(state: GemsState, player: GemsPlayerState): GemCard[] {
  const market = TIERS.flatMap((t) => state.market[t].filter((c): c is GemCard => c !== null));
  const own = player.reserved.filter((c): c is GemCard & { blind?: boolean } => !isHiddenCard(c));
  return [...market, ...own];
}

function missingFor(player: GemsPlayerState, card: GemCard): GemCounts {
  const bonus = bonusesOf(player);
  const miss = emptyGems();
  for (const c of GEM_COLORS) {
    miss[c] = Math.max(0, (card.cost[c] ?? 0) - bonus[c] - player.tokens[c]);
  }
  return miss;
}

function sum(g: GemCounts): number {
  return GEM_COLORS.reduce((s, c) => s + g[c], 0);
}

/** How much a card's bonus color helps toward patrons still on the table. */
function patronHelp(state: GemsState, player: GemsPlayerState, color: GemColor): number {
  const bonus = bonusesOf(player);
  return state.patrons.filter((p) => (p.requires[color] ?? 0) > bonus[color]).length;
}

/**
 * Rough number of turns until `card` can be bought, honouring the take rules:
 * at most 3 different colors per turn, 2 of one color only while the bank has 4+,
 * nothing the bank does not have, and never more than TOKEN_LIMIT tokens in hand.
 */
export function turnsToAfford(state: GemsState, player: GemsPlayerState, card: GemCard): number {
  const bonus = bonusesOf(player);
  const miss = emptyGems();
  let mustHold = 0;
  for (const c of GEM_COLORS) {
    const req = Math.max(0, (card.cost[c] ?? 0) - bonus[c]);
    mustHold += req;
    miss[c] = Math.max(0, req - player.tokens[c]);
  }
  // Can't ever hold enough tokens at once: needs more cards first
  if (mustHold > TOKEN_LIMIT) return Infinity;
  // Gold covers the biggest gaps
  let gold = player.tokens.gold;
  while (gold > 0) {
    const worst = GEM_COLORS.reduce((a, b) => (miss[b] > miss[a] ? b : a));
    if (miss[worst] === 0) break;
    miss[worst] -= 1;
    gold -= 1;
  }
  const total = sum(miss);
  if (total === 0) return 0;
  let turns = Math.ceil(total / 3);
  let penalty = 0;
  for (const c of GEM_COLORS) {
    if (miss[c] === 0) continue;
    const perTurn = state.bank[c] >= 4 ? 2 : 1;
    turns = Math.max(turns, Math.ceil(miss[c] / perTurn));
    // The bank can't supply it yet: someone has to pay those gems back first
    if (state.bank[c] < miss[c]) penalty += (miss[c] - state.bank[c]) * 2;
  }
  return turns + penalty;
}

/** Whole rounds without anyone building a card. */
const STALL_ROUNDS = 3;
function isStalled(state: GemsState): boolean {
  const since = state.turnCount - (state.lastBuildTurn ?? state.turnCount);
  return since >= STALL_ROUNDS * state.players.length;
}

function pickGoal(state: GemsState, player: GemsPlayerState, stalled: boolean): GemCard | null {
  let best: GemCard | null = null;
  let bestValue = -Infinity;
  for (const card of visibleOptions(state, player)) {
    const turns = turnsToAfford(state, player, card);
    if (!Number.isFinite(turns)) continue;
    // On a stalled table, aim for whatever is closest
    const value = stalled
      ? (card.points + 1) / (turns + 1) ** 2
      : (card.points * 3 + 1 + patronHelp(state, player, card.bonus)) / (turns + 1);
    if (value > bestValue) {
      bestValue = value;
      best = card;
    }
  }
  return best;
}

function chooseBot(state: GemsState, seatIndex: number, rng: () => number): GemsAction | null {
  const legal = gemsEngine.getLegalActions(state, seatIndex);
  if (legal.length <= 1) return legal[0] ?? null;
  const player = state.players[state.currentTurnIdx];
  const stalled = isStalled(state);
  const goal = pickGoal(state, player, stalled);
  const goalMissing = goal ? missingFor(player, goal) : emptyGems();

  if (state.phase === 'discard') {
    let best: GemsAction = legal[0];
    let bestScore = -Infinity;
    for (const a of legal) {
      if (a.type !== 'discard') continue;
      const c = a.color;
      const keepValue = c === 'gold' ? 99 : (goal?.cost[c] ?? 0) - bonusesOf(player)[c];
      const score = player.tokens[c] - keepValue + rng() * 0.1;
      if (score > bestScore) {
        bestScore = score;
        best = a;
      }
    }
    return best;
  }

  // 0) Opening: a random legal take, so seats don't all follow the same script
  //    (identical openings left the 2nd seat of an all-bot 4-player table at ~19% wins)
  const takes = legal.filter((a): a is Extract<GemsAction, { type: 'take' }> => a.type === 'take');
  const isOpening = player.built.length === 0 && player.reserved.length === 0 && tokenTotal(player.tokens) === 0;
  if (isOpening && takes.length > 0) return takes[Math.floor(rng() * takes.length)];

  // 1) Build whatever scores best
  const builds = legal.filter((a): a is Extract<GemsAction, { type: 'build' }> => a.type === 'build');
  if (builds.length > 0) {
    const options = visibleOptions(state, player);
    let best = builds[0];
    let bestScore = -Infinity;
    for (const a of builds) {
      const card = options.find((c) => c.id === a.cardId)!;
      const fromReserve = player.reserved.some((r) => r.id === card.id);
      const score =
        card.points * 10 +
        patronHelp(state, player, card.bonus) * 3 +
        (goal && goal.cost[card.bonus] ? 2 : 0) +
        (fromReserve ? 2 : 0) +
        rng();
      if (score > bestScore) {
        bestScore = score;
        best = a;
      }
    }
    // A pointless buy (no points, no patron, no discount toward the goal) is skipped when the
    // scoring goal is at most one more take away: keep the gems for it instead.
    const card = options.find((c) => c.id === best.cardId)!;
    const bonus = bonusesOf(player);
    const useful =
      card.points > 0 ||
      patronHelp(state, player, card.bonus) > 0 ||
      player.built.length < 4 ||
      !goal ||
      goal.id === card.id ||
      (goal.cost[card.bonus] ?? 0) > bonus[card.bonus];
    if (stalled || useful || !goal || goal.points === 0 || turnsToAfford(state, player, goal) > 1) return best;
  }

  // 2) Take tokens toward the goal
  const held = tokenTotal(player.tokens);
  let bestTake: GemsAction | null = null;
  let bestTakeScore = -Infinity;
  for (const a of takes) {
    const counts = new Map<GemColor, number>();
    for (const c of a.colors) counts.set(c, (counts.get(c) ?? 0) + 1);
    let score = 0;
    for (const [c, n] of counts) score += Math.min(n, goalMissing[c]) * 3 + n * 0.3;
    const overflow = Math.max(0, held + a.colors.length - TOKEN_LIMIT);
    score -= overflow * 2.5;
    score += rng() * 0.5;
    if (score > bestTakeScore) {
      bestTakeScore = score;
      bestTake = a;
    }
  }

  // 3) Reserve the goal when taking does not help (and grab a gold)
  const canReserve = player.reserved.length < MAX_RESERVED;
  const goalInMarket = goal && !player.reserved.some((r) => r.id === goal.id);
  if (canReserve && goalInMarket && (bestTakeScore < 1.5 || held >= 9) && state.bank.gold > 0) {
    return { type: 'reserve', cardId: goal!.id };
  }
  if (bestTake) return bestTake;
  return legal[0];
}

function chooseEasyBot(state: GemsState, player: GemsPlayerState, cards: GemCard[], legal: GemsAction[], rng: () => number): GemsAction {
  const random = <T>(items: T[]) => items[Math.floor(rng() * items.length)];
  if (state.phase === 'discard') return random(legal);

  // Shop for the closest card, breaking ties by price. Overlook long-term discounts.
  const bonus = bonusesOf(player);
  const ranked = cards.map((card) => {
    const missing = missingFor(player, card);
    const price = GEM_COLORS.reduce((n, c) => n + Math.max(0, (card.cost[c] ?? 0) - bonus[c]), 0);
    return { card, missing, rank: Math.max(0, sum(missing) - player.tokens.gold) * 20 + price + rng() };
  }).sort((a, b) => a.rank - b.rank);
  const goal = ranked[0];
  if (!goal) return random(legal);
  const build = legal.find((a) => a.type === 'build' && a.cardId === goal.card.id);
  if (build) return build;

  const takes = legal.filter((a) => a.type === 'take');
  if (!takes.length) return random(legal);
  if (rng() < 0.25) return random(takes);
  const score = (colors: GemColor[]) => {
    const missing = { ...goal.missing };
    return colors.reduce((n, c) => n + Number(missing[c]-- > 0), rng() * 0.5);
  };
  return takes.map((action) => ({ action, value: score(action.colors) })).sort((a, b) => b.value - a.value)[0].action;
}

/* ------------------------------------------------------------------ */
/* Engine                                                              */
/* ------------------------------------------------------------------ */

export const gemsEngine: GameEngine<GemsState, GemsAction, GemsConfig, GemsState> = {
  gameType: 'gems',
  supportsBotLevels: true,
  getDefaultConfig: getDefaultGemsConfig,
  normalizeConfig: normalizeGemsConfig,

  createInitialState(seats: RoomSeat[], config: GemsConfig, rng: () => number = Math.random): GemsState {
    const supply = gemSupplyFor(seats.length);
    const bank = emptyTokens();
    for (const c of GEM_COLORS) bank[c] = supply;
    bank.gold = GOLD_SUPPLY;

    const decks = {
      1: shuffle(ALL_CARDS[1], rng),
      2: shuffle(ALL_CARDS[2], rng),
      3: shuffle(ALL_CARDS[3], rng),
    } as Record<CardTier, GemCard[]>;
    const market = {} as Record<CardTier, Array<GemCard | null>>;
    for (const tier of TIERS) market[tier] = decks[tier].splice(0, MARKET_SIZE);

    const players: GemsPlayerState[] = seats.map((seat) => ({
      seatIndex: seat.seatIndex,
      userId: seat.userId,
      nickname: seat.nickname,
      avatarId: seat.avatarId,
      isBot: seat.isBot,
      tokens: emptyTokens(),
      built: [],
      reserved: [],
      patrons: [],
      points: 0,
    }));

    // Random first player: moving first is a small edge (first pick of cards and patrons)
    const first = Math.floor(rng() * players.length);

    return {
      config: normalizeGemsConfig(config),
      players,
      currentTurnIdx: first,
      startTurnIdx: first,
      phase: 'action',
      bank,
      decks,
      deckCounts: { 1: decks[1].length, 2: decks[2].length, 3: decks[3].length },
      market,
      patrons: shuffle(ALL_PATRONS, rng).slice(0, seats.length + 1),
      finalRound: false,
      turnCount: 1,
      lastBuildTurn: 1,
      winnerSeatIndex: null,
      logs: [
        {
          id: 'init',
          seatIndex: players[first].seatIndex,
          kind: 'take',
          text: `开局！随机抽到 ${players[first].nickname} 先手，目标 ${normalizeGemsConfig(config).targetScore} 分`,
        },
      ],
      lastMove: null,
      startedAt: Date.now(),
    };
  },

  getCurrentTurnSeat(state) {
    if (state.phase === 'finished') return null;
    return state.players[state.currentTurnIdx]?.seatIndex ?? null;
  },

  getLegalActions(state, seatIndex) {
    if (state.phase === 'finished') return [];
    const player = state.players[state.currentTurnIdx];
    if (!player || player.seatIndex !== seatIndex) return [];

    if (state.phase === 'discard') {
      return TOKEN_COLORS.filter((c) => player.tokens[c] > 0).map((color) => ({ type: 'discard', color }));
    }

    const actions: GemsAction[] = [];
    const available = GEM_COLORS.filter((c) => state.bank[c] > 0);
    const k = Math.min(3, available.length);
    if (k > 0) {
      for (const combo of combinations(available, k)) actions.push({ type: 'take', colors: combo });
    }
    for (const c of GEM_COLORS) {
      if (state.bank[c] >= 4) actions.push({ type: 'take', colors: [c, c] });
    }
    for (const tier of TIERS) {
      for (const card of state.market[tier]) {
        if (!card) continue;
        if (paymentFor(player, card).affordable) actions.push({ type: 'build', cardId: card.id });
        if (player.reserved.length < MAX_RESERVED) actions.push({ type: 'reserve', cardId: card.id });
      }
      if (player.reserved.length < MAX_RESERVED && state.deckCounts[tier] > 0) {
        actions.push({ type: 'reserveDeck', tier });
      }
    }
    for (const card of player.reserved) {
      if (!isHiddenCard(card) && paymentFor(player, card).affordable) {
        actions.push({ type: 'build', cardId: card.id });
      }
    }
    if (actions.length === 0) actions.push({ type: 'pass' });
    return actions;
  },

  applyAction(prev, seatIndex, action) {
    if (prev.phase === 'finished') throw new Error('对局已结束');
    const current = prev.players[prev.currentTurnIdx];
    if (!current || current.seatIndex !== seatIndex) throw new Error('尚未轮到你的回合');

    const state = clone(prev);
    const player = state.players[state.currentTurnIdx];
    const seq = (prev.lastMove?.seq ?? 0) + 1;

    if (state.phase === 'discard') {
      if (action.type !== 'discard') throw new Error('宝石超过 10 枚，请先归还');
      if (player.tokens[action.color] <= 0) throw new Error('没有这种宝石可以归还');
      player.tokens[action.color] -= 1;
      state.bank[action.color] += 1;
      const prevDiscard = prev.lastMove?.kind === 'discard' && prev.lastMove.seatIndex === seatIndex;
      state.lastMove = {
        seq,
        seatIndex,
        kind: 'discard',
        colors: [...(prevDiscard ? (prev.lastMove!.colors ?? []) : []), action.color],
      };
      if (tokenTotal(player.tokens) <= TOKEN_LIMIT) {
        pushLog(state, seatIndex, 'discard', `${player.nickname} 归还了 ${colorsLabel(state.lastMove.colors!)}`);
        return { state, finished: endTurn(state) };
      }
      return { state, finished: false };
    }

    switch (action.type) {
      case 'take': {
        const colors = action.colors;
        if (!Array.isArray(colors) || colors.length === 0 || colors.some((c) => !GEM_COLORS.includes(c))) {
          throw new Error('请选择要拿取的宝石');
        }
        if (colors.length === 2 && colors[0] === colors[1]) {
          if (state.bank[colors[0]] < 4) throw new Error('同色拿 2 枚需要该宝石至少剩 4 枚');
        } else {
          const distinct = new Set(colors);
          const available = GEM_COLORS.filter((c) => state.bank[c] > 0).length;
          if (distinct.size !== colors.length) throw new Error('拿 3 枚时需要颜色各不相同');
          if (colors.length !== Math.min(3, available)) throw new Error('请拿 3 枚不同颜色的宝石');
          if (colors.some((c) => state.bank[c] <= 0)) throw new Error('这种宝石已经拿完了');
        }
        for (const c of colors) {
          state.bank[c] -= 1;
          player.tokens[c] += 1;
        }
        state.lastMove = { seq, seatIndex, kind: 'take', colors };
        pushLog(state, seatIndex, 'take', `${player.nickname} 拿取 ${colorsLabel(colors)}`);
        return { state, finished: afterMainAction(state) };
      }

      case 'reserve':
      case 'reserveDeck': {
        if (player.reserved.length >= MAX_RESERVED) throw new Error(`最多只能预留 ${MAX_RESERVED} 张`);
        let card: GemCard;
        let blind = false;
        let tier: CardTier;
        if (action.type === 'reserve') {
          const found = findMarketCard(state, action.cardId);
          if (!found) throw new Error('这张卡已经不在市场上了');
          tier = found.tier;
          card = state.market[found.tier][found.index]!;
          refillSlot(state, found.tier, found.index);
        } else {
          tier = action.tier;
          const top = state.decks[tier].shift();
          if (!top) throw new Error('这一级的牌堆已经空了');
          state.deckCounts[tier] = state.decks[tier].length;
          card = top;
          blind = true;
        }
        player.reserved.push(blind ? { ...card, blind: true } : card);
        const gotGold = state.bank.gold > 0;
        if (gotGold) {
          state.bank.gold -= 1;
          player.tokens.gold += 1;
        }
        state.lastMove = {
          seq,
          seatIndex,
          kind: 'reserve',
          cardId: card.id,
          from: blind ? 'deck' : 'market',
          tier,
          colors: gotGold ? ['gold'] : [],
        };
        pushLog(
          state,
          seatIndex,
          'reserve',
          blind
            ? `${player.nickname} 从 ${TIER_NAMES[tier]} 牌堆暗中预留了一张${gotGold ? `，得到 ${gemToken('gold')}` : ''}`
            : `${player.nickname} 预留了 ${cardLabel(card)}${gotGold ? `，得到 ${gemToken('gold')}` : ''}`,
        );
        return { state, finished: afterMainAction(state) };
      }

      case 'build': {
        const found = findMarketCard(state, action.cardId);
        const reservedIdx = player.reserved.findIndex((r) => r.id === action.cardId);
        let card: GemCard | null = null;
        if (found) card = state.market[found.tier][found.index];
        else if (reservedIdx !== -1 && !isHiddenCard(player.reserved[reservedIdx])) {
          const { blind: _blind, ...rest } = player.reserved[reservedIdx] as GemCard & { blind?: boolean };
          card = rest;
        }
        if (!card) throw new Error('找不到这张卡');
        const { pay, affordable } = paymentFor(player, card);
        if (!affordable) throw new Error('宝石不够，还买不了这张卡');
        for (const c of TOKEN_COLORS) {
          player.tokens[c] -= pay[c];
          state.bank[c] += pay[c];
        }
        if (found) refillSlot(state, found.tier, found.index);
        else player.reserved.splice(reservedIdx, 1);
        player.built.push(card);
        state.lastBuildTurn = state.turnCount;
        recountPoints(player);
        const paid = TOKEN_COLORS.flatMap((c) => Array<TokenColor>(pay[c]).fill(c));
        state.lastMove = {
          seq,
          seatIndex,
          kind: 'build',
          cardId: card.id,
          from: found ? 'market' : 'reserve',
          tier: card.tier,
          colors: paid,
        };
        pushLog(
          state,
          seatIndex,
          'build',
          `${player.nickname} 购入 ${cardLabel(card)}${card.points ? `，+${card.points} 分` : ''}`,
        );
        return { state, finished: afterMainAction(state) };
      }

      case 'pass': {
        const legal = gemsEngine.getLegalActions(prev, seatIndex);
        if (!legal.some((a) => a.type === 'pass')) throw new Error('现在还有可以做的事');
        state.lastMove = { seq, seatIndex, kind: 'pass' };
        pushLog(state, seatIndex, 'pass', `${player.nickname} 无事可做，跳过`);
        return { state, finished: endTurn(state) };
      }

      default:
        throw new Error('未知操作');
    }
  },

  chooseBotAction(state, seatIndex, rng = Math.random, level = 'normal') {
    const view = gemsEngine.projectStateForViewer(state, seatIndex);
    if (level === 'normal') return chooseBot(view, seatIndex, rng);
    const legal = gemsEngine.getLegalActions(view, seatIndex);
    if (legal.length <= 1) return legal[0] ?? null;
    const player = view.players[view.currentTurnIdx];
    const cards = visibleOptions(view, player);
    return level === 'easy'
      ? chooseEasyBot(view, player, cards, legal, rng)
      : chooseHardBot(view, player, cards, legal, isStalled(view), rng);
  },

  projectStateForViewer(state, viewerSeatIndex) {
    // Deck order and other players' blind reserves stay secret. Card ids encode color and
    // cost, so hidden cards get an opaque id instead.
    const lm = state.lastMove;
    const hideLastCard = lm && lm.from === 'deck' && lm.seatIndex !== viewerSeatIndex;
    return {
      ...state,
      decks: { 1: [], 2: [], 3: [] },
      lastMove: hideLastCard ? { ...lm, cardId: undefined } : lm,
      players: state.players.map((p) =>
        p.seatIndex === viewerSeatIndex
          ? p
          : {
              ...p,
              reserved: p.reserved.map((r, i) =>
                !isHiddenCard(r) && r.blind
                  ? { id: `hidden-${p.seatIndex}-${i}`, tier: r.tier, hidden: true as const }
                  : r,
              ),
            },
      ),
    };
  },

  extractMatchResult(state) {
    const ranked = rankPlayers(state.players);
    const participants: MatchParticipantResult[] = ranked.map((p, idx) => ({
      seatIndex: p.seatIndex,
      userId: p.userId,
      nickname: p.nickname,
      avatarId: p.avatarId,
      isBot: p.isBot,
      rank: idx + 1,
      score: p.points,
      stats: {
        points: p.points,
        cards: p.built.length,
        patrons: p.patrons.length,
      },
    }));
    return { winnerSeatIndex: ranked[0].seatIndex, participants };
  },
};

