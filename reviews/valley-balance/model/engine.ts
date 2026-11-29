import { rules } from '../variants.js';
/**
 * 山谷集市 engine (draft). Not registered with the server yet: it is shaped like
 * GameEngine so it can be wired in once the rules are settled.
 */
import type { BotLevel, MatchParticipantResult, RoomSeat } from '../../../packages/shared/src/types/common.js';
import {
  BUILDINGS,
  BUILDING_BY_KIND,
  BUILDING_KINDS,
  LANDMARK_BY_ID,
  LANDMARKS,
  LANDMARK_ROW,
  LUCK_CAP,
  MARKET_STALLS,
  SHRINE_LUCK_BONUS,
  START_BUILDINGS,
  START_COINS,
  WINDMILL_COST,
  emptyBuildings,
} from './data.js';
import type {
  BuildingDef,
  BuildingKind,
  CoinFlow,
  LandmarkId,
  ValleyAction,
  ValleyConfig,
  ValleyEventLog,
  ValleyPlayerState,
  ValleyState,
} from './types.js';

// Same order as the source arrays. The filtered lists speed up normal's many EV calls.
const activeDefs = Array.from({length: 13}, (_, t) => BUILDINGS.filter(b => b.numbers.includes(t)));
const foodDefs = activeDefs.map(defs => defs.filter(b => b.category === 'food'));
// These two counterfactual controls are used only for attribution experiments.
const deferredBonuses = new WeakMap<ValleyState, number[]>();
const protectedOpening = new WeakSet<ValleyState>();
const personalRows = new WeakMap<ValleyState, { row: LandmarkId[]; deck: LandmarkId[] }[]>();
const BANK = -1;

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

function rollDie(rng: () => number): number {
  return 1 + Math.floor(rng() * 6);
}

function has(p: ValleyPlayerState, id: LandmarkId): boolean {
  return p.landmarks.includes(id);
}

export function luckCap(p: ValleyPlayerState): number {
  return LUCK_CAP + (has(p, 'shrine') ? SHRINE_LUCK_BONUS : 0);
}

function nudgeSize(p: ValleyPlayerState): number {
  return has(p, 'shrine') ? 2 : 1;
}

function canAdjust(state: ValleyState, p: ValleyPlayerState): boolean {
  return p.luck > 0 || (has(p, 'bell') && !state.rerolled);
}

function refillMarket(state: ValleyState) {
  while (state.market.length < MARKET_STALLS && state.deck.length > 0) {
    const kind = state.deck.shift()!;
    const stall = state.market.find((s) => s.kind === kind);
    if (stall) stall.count += 1;
    else state.market.push({ kind, count: 1 });
  }
  state.deckCount = state.deck.length;
}

function refillLandmarks(state: ValleyState) {
  while (state.landmarkRow.length < LANDMARK_ROW && state.landmarkDeck.length > 0) {
    state.landmarkRow.push(state.landmarkDeck.shift()!);
  }
  state.landmarkDeckCount = state.landmarkDeck.length;
}

export function buildingCount(p: ValleyPlayerState): number {
  return BUILDING_KINDS.reduce((s, k) => s + p.buildings[k], 0);
}

/** Coins one copy of `def` pays its owner when it activates (before coin limits). */
export function payoutFor(def: BuildingDef, owner: ValleyPlayerState): number {
  let base = def.combo ? def.payout * def.combo.reduce((s, k) => s + owner.buildings[k], 0) : def.payout;
  if (def.category === 'field' && has(owner, 'dock')) base += 1;
  if (def.category === 'shop' && has(owner, 'teahouse')) base += 1;
  if (def.category === 'food' && has(owner, 'lantern')) base += 1;
  return base;
}

function richestOther(players: ValleyPlayerState[], rollerIdx: number): ValleyPlayerState | null {
  let best: ValleyPlayerState | null = null;
  for (let k = 1; k < players.length; k++) {
    const p = players[(rollerIdx + k) % players.length];
    if (p.coins > 0 && (!best || p.coins > best.coins)) best = p;
  }
  return best;
}

/** Resolve a roll total for everyone. Returns the coin flows and whether the roller earned anything. */
function resolveRoll(state: ValleyState, rollerIdx: number, total: number): { flows: CoinFlow[]; rollerIncome: number } {
  const players = state.players;
  const roller = players[rollerIdx];
  const flows: CoinFlow[] = [];
  let rollerIncome = 0;
  const move = (from: number, to: number, amount: number, source: CoinFlow['source']) => {
    if (amount <= 0) return;
    if (from !== BANK) players[from].coins -= amount;
    if (to !== BANK) players[to].coins += amount;
    if (to === rollerIdx) rollerIncome += amount;
    const last = flows.find((f) => f.from === from && f.to === to && f.source === source);
    if (last) last.amount += amount;
    else flows.push({ from, to, amount, source });
  };
  const active = activeDefs[total];

  // 1. Food: others charge the roller, going round from the roller's left.
  for (let k = 1; k < players.length; k++) {
    const owner = players[(rollerIdx + k) % players.length];
    for (const def of active) {
      if (def.category !== 'food') continue;
      for (let c = 0; c < owner.buildings[def.kind]; c++) {
        move(rollerIdx, owner.seatIndex, Math.min(payoutFor(def, owner) + (players.length === 2 ? rules.duelFood ?? 0 : 0), roller.coins), def.kind);
      }
    }
  }
  // 2. Fields (everyone) and shops (roller only), paid by the bank.
  for (const owner of players) {
    for (const def of active) {
      if (def.category === 'field' || (def.category === 'shop' && owner.seatIndex === rollerIdx)) {
        const n = owner.buildings[def.kind];
        if (n > 0) move(BANK, owner.seatIndex, n * payoutFor(def, owner), def.kind);
      }
    }
  }
  if (total <= 3 && has(roller, 'bridge')) move(BANK, rollerIdx, 1, 'bridge');
  // 3. Estates: the roller takes from others.
  for (const def of active) {
    if (def.category !== 'estate' || roller.buildings[def.kind] === 0) continue;
    if (def.estate === 'each') {
      for (let k = 1; k < players.length; k++) {
        const other = players[(rollerIdx + k) % players.length];
        move(other.seatIndex, rollerIdx, Math.min(def.payout, other.coins), def.kind);
      }
    } else {
      const target = richestOther(players, rollerIdx);
      if (target) move(target.seatIndex, rollerIdx, Math.min(def.payout, target.coins), def.kind);
    }
  }
  return { flows, rollerIncome };
}

/** Resolve the current dice, then move to the build phase. */
function resolveCurrent(state: ValleyState) {
  const roller = state.players[state.currentTurnIdx];
  const dice = state.dice!;
  const total = dice.reduce((a, b) => a + b, 0);
  const { flows, rollerIncome } = resolveRoll(state, state.currentTurnIdx, total);
  if (rollerIncome === 0) {
    if (has(roller, 'granary')) {
      roller.coins += 2;
      flows.push({ from: BANK, to: roller.seatIndex, amount: 2, source: 'granary' });
    }
    if (roller.luck < luckCap(roller)) {
      roller.luck += 1;

    }
  }

  state.lastRoll = { seq: (state.lastRoll?.seq ?? 0) + 1, seatIndex: roller.seatIndex, dice: [...dice], total, flows };
  state.phase = 'build';
}

function startTurn(state: ValleyState) {
  const p = state.players[state.currentTurnIdx];
  state.phase = 'roll';
  state.dice = null;
  state.rerolled = false;
  if (has(p, 'post')) p.coins += 1;
}

function rankPlayers(players: ValleyPlayerState[]): ValleyPlayerState[] {
  return [...players].sort(
    (a, b) => b.fame - a.fame || b.coins - a.coins || buildingCount(a) - buildingCount(b) || a.seatIndex - b.seatIndex,
  );
}

function endTurn(state: ValleyState): boolean {
  const p = state.players[state.currentTurnIdx];
  if (rules.deferBonus) {
    const awards = deferredBonuses.get(state)!;
    p.coins += awards[p.seatIndex];
    awards[p.seatIndex] = 0;
  }
  if (!state.finalRound && p.fame >= state.config.targetFame) {
    state.finalRound = true;

  }
  if (!state.finalRound && state.landmarkRow.length === 0) {
    state.finalRound = true;

  }
  state.turnCount += 1;
  const dice = state.dice ?? [];
  if (dice.length === 2 && dice[0] === dice[1] && has(p, 'observatory')) {

    startTurn(state);
    return false;
  }
  const nextIdx = (state.currentTurnIdx + 1) % state.players.length;
  if (nextIdx === state.startTurnIdx && rules.openingStock) protectedOpening.delete(state);
  if (state.finalRound && nextIdx === state.startTurnIdx) {
    state.phase = 'finished';
    const ranked = rankPlayers(state.players);
    state.winnerSeatIndex = ranked[0].seatIndex;

    return true;
  }
  if (rules.personalLandmarks) {
    const rows = personalRows.get(state)!;
    rows[state.currentTurnIdx] = {row: state.landmarkRow, deck: state.landmarkDeck};
    state.landmarkRow = rows[nextIdx].row;
    state.landmarkDeck = rows[nextIdx].deck;
    state.landmarkDeckCount = state.landmarkDeck.length;
  }
  state.currentTurnIdx = nextIdx;
  startTurn(state);
  return false;
}

export function getDefaultValleyConfig(): ValleyConfig {
  return { targetFame: rules.target ?? 10 };
}

export function normalizeValleyConfig(raw: unknown): ValleyConfig {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const t = obj.targetFame;
  return { targetFame: t === 8 || t === 12 ? t : 10 };
}

function canBuy(state: ValleyState, p: ValleyPlayerState, kind: BuildingKind): boolean {
  const def = BUILDING_BY_KIND[kind];
  return (
    state.market.some((s) => s.kind === kind) &&
    p.coins >= def.cost &&
    !(def.category === 'estate' && p.buildings[kind] > 0)
  );
}

/* ------------------------------------------------------------------ */
/* Bot                                                                 */
/* ------------------------------------------------------------------ */

const DIST: Record<1 | 2, Array<[number, number]>> = {
  1: [1, 2, 3, 4, 5, 6].map((t) => [t, 1 / 6]),
  2: Array.from({ length: 11 }, (_, i) => [i + 2, (6 - Math.abs(5 - i)) / 36] as [number, number]),
};

/** Net coins `p` gets when `roller` rolls `total` (estimate, ignoring the order of payments). */
function gainOn(players: ValleyPlayerState[], pIdx: number, rollerIdx: number, total: number): number {
  const p = players[pIdx];
  const roller = players[rollerIdx];
  let gain = 0;
  for (const def of activeDefs[total]) {
    const n = p.buildings[def.kind];
    if (n === 0) continue;
    if (def.category === 'field') gain += n * payoutFor(def, p);
    else if (def.category === 'shop' && pIdx === rollerIdx) gain += n * payoutFor(def, p);
    else if (def.category === 'food' && pIdx !== rollerIdx) gain += Math.min(n * (payoutFor(def, p) + (players.length === 2 ? rules.duelFood ?? 0 : 0)), roller.coins);
    else if (def.category === 'estate' && pIdx === rollerIdx) {
      if (def.estate === 'each') gain += players.reduce((s, o, i) => (i === pIdx ? s : s + Math.min(def.payout, o.coins)), 0);
      else {
        const r = richestOther(players, rollerIdx);
        gain += r ? Math.min(def.payout, r.coins) : 0;
      }
    }
  }
  if (pIdx === rollerIdx) {
    if (total <= 3 && has(p, 'bridge')) gain += 1;
    for (let k = 1; k < players.length; k++) {
      const o = players[(rollerIdx + k) % players.length];
      for (const def of foodDefs[total]) {
        if (o.buildings[def.kind] > 0) {
          gain -= Math.min(o.buildings[def.kind] * (payoutFor(def, o) + (players.length === 2 ? rules.duelFood ?? 0 : 0)), p.coins);
        }
      }
    }
  }
  return gain;
}

function expectedOwnRoll(players: ValleyPlayerState[], idx: number, dice: 1 | 2): number {
  return DIST[dice].reduce((s, [t, pr]) => s + pr * gainOn(players, idx, idx, t), 0);
}

function bestDice(players: ValleyPlayerState[], idx: number): 1 | 2 {
  if (!players[idx].windmill) return 1;
  return expectedOwnRoll(players, idx, 2) > expectedOwnRoll(players, idx, 1) ? 2 : 1;
}

/** Expected coins per full round for player `idx`. */
function roundEV(players: ValleyPlayerState[], idx: number): number {
  let ev = 0;
  for (let r = 0; r < players.length; r++) {
    const dice = bestDice(players, r);
    ev += DIST[dice].reduce((s, [t, pr]) => s + pr * gainOn(players, idx, r, t), 0);
  }
  const p = players[idx];
  const own = expectedOwnRoll(players, idx, bestDice(players, idx));
  if (has(p, 'post')) ev += 1;
  if (has(p, 'bell')) ev += 0.2 * Math.max(own, 0.5);
  if (has(p, 'observatory') && p.windmill) ev += own / 6;
  if (has(p, 'granary')) ev += 2 * zeroIncomeChance(players, idx);
  return ev;
}

function zeroIncomeChance(players: ValleyPlayerState[], idx: number): number {
  const dice = bestDice(players, idx);
  return DIST[dice].reduce((s, [t, pr]) => s + (gainOn(players, idx, idx, t) <= 0 ? pr : 0), 0);
}

function withPlayer(players: ValleyPlayerState[], idx: number, edit: (p: ValleyPlayerState) => void): ValleyPlayerState[] {
  const copy = players.map((p, i) => (i === idx ? { ...p, buildings: { ...p.buildings }, landmarks: [...p.landmarks] } : p));
  edit(copy[idx]);
  return copy;
}

/** Rough number of rounds left, from how close the leader is to the target. */
function horizon(state: ValleyState): number {
  const lead = Math.max(...state.players.map((p) => p.fame));
  return Math.max(2, Math.min(18, (state.config.targetFame - lead) * 1.8 + 2));
}

const FAME_VALUE = 5;

function chooseAdjust(state: ValleyState, idx: number, rng: () => number, level: BotLevel): ValleyAction {
  const p = state.players[idx];
  const dice = state.dice!;
  const total = dice.reduce((a, b) => a + b, 0);
  const luckValue = 1.2;
  const score = (t: number, spend: boolean) => {
    const g = gainOn(state.players, idx, idx, t);
    let s = g - (spend ? luckValue : 0);
    if (g <= 0) s += (has(p, 'granary') ? 2 : 0) + (p.luck - (spend ? 1 : 0) < luckCap(p) ? luckValue : 0);
    return s;
  };
  let best: ValleyAction = { type: 'keep' };
  let bestScore = score(total, false);
  if (level === 'easy') {
    if (p.luck > 0 && gainOn(state.players, idx, idx, total) <= 0 && rng() < 0.5) {
      for (let d = 0; d < dice.length; d++) {
        for (const delta of [1, -1]) {
          const v = dice[d] + delta;
          if (v >= 1 && v <= 6 && gainOn(state.players, idx, idx, total + delta) > 0) return { type: 'nudge', die: d, delta };
        }
      }
    }
    return best;
  }
  if (p.luck > 0) {
    const size = nudgeSize(p);
    for (let d = 0; d < dice.length; d++) {
      for (let delta = -size; delta <= size; delta++) {
        if (delta === 0) continue;
        const v = dice[d] + delta;
        if (v < 1 || v > 6) continue;
        const s = score(total + delta, true);
        if (s > bestScore + 0.01) {
          bestScore = s;
          best = { type: 'nudge', die: d, delta };
        }
      }
    }
  }
  if (has(p, 'bell') && !state.rerolled) {
    const n = dice.length as 1 | 2;
    const rerollEV = DIST[n].reduce((s, [t, pr]) => s + pr * score(t, false), 0);
    if (rerollEV > bestScore + 0.5) return { type: 'reroll' };
  }
  return best;
}

function chooseBuild(state: ValleyState, idx: number, rng: () => number, level: BotLevel): ValleyAction {
  const p = state.players[idx];
  const affordableLandmarks = state.landmarkRow.filter((id) => LANDMARK_BY_ID[id].cost <= p.coins);
  const buyable = state.market.filter((s) => canBuy(state, p, s.kind)).map((s) => s.kind);

  if (level === 'easy') {
    if (affordableLandmarks.length) {
      const cheapest = affordableLandmarks.sort((a, b) => LANDMARK_BY_ID[a].cost - LANDMARK_BY_ID[b].cost)[0];
      return { type: 'landmark', id: cheapest };
    }
    if (!p.windmill && p.coins >= WINDMILL_COST && buildingCount(p) >= 5 && rng() < 0.5) return { type: 'windmill' };
    const cheap = buyable.filter((k) => BUILDING_BY_KIND[k].cost <= 3);
    if (cheap.length && rng() < 0.7) return { type: 'buy', kind: cheap[Math.floor(rng() * cheap.length)] };
    return { type: 'pass' };
  }

  const H = horizon(state);
  const base = roundEV(state.players, idx);
  let best = { type: 'pass' } as ValleyAction;
  let bestValue = 0;
  const consider = (action: ValleyAction, value: number) => {
    if (value > bestValue) {
      bestValue = value;
      best = action;
    }
  };

  for (const id of affordableLandmarks) {
    const def = LANDMARK_BY_ID[id];
    const after = withPlayer(state.players, idx, (q) => q.landmarks.push(id));
    let value = def.fame * FAME_VALUE + (roundEV(after, idx) - base) * H - def.cost;
    if (p.fame + def.fame >= state.config.targetFame) value += 100;
    // Landmarks are first come, first served: any affordable one is worth taking soon.
    consider({ type: 'landmark', id }, value + 3);
  }
  if (!p.windmill && p.coins >= WINDMILL_COST) {
    const after = withPlayer(state.players, idx, (q) => (q.windmill = true));
    consider({ type: 'windmill' }, (roundEV(after, idx) - base) * H - WINDMILL_COST);
  }
  let millBase: number | undefined;
  for (const kind of buyable) {
    const def = BUILDING_BY_KIND[kind];
    const after = withPlayer(state.players, idx, (q) => (q.buildings[kind] += 1));
    let value = (roundEV(after, idx) - base) * H - def.cost;
    if (!p.windmill && def.numbers.some((n) => n >= 7)) {
      // Plan the two-dice route: value it as if the windmill comes next, sharing part of its cost.
      const mill = withPlayer(state.players, idx, (q) => (q.windmill = true));
      const millAfter = withPlayer(mill, idx, (q) => (q.buildings[kind] += 1));
      value = Math.max(value, (roundEV(millAfter, idx) - (millBase ??= roundEV(mill, idx))) * (H - 1) - def.cost - WINDMILL_COST * 0.5);
    }
    consider({ type: 'buy', kind }, value);
  }

  // Saving: don't spend on a weak building when a landmark is nearly affordable.
  if (best.type === 'buy') {
    const next = state.landmarkRow.map((id) => LANDMARK_BY_ID[id].cost).filter((c) => c > p.coins);
    const gap = next.length ? Math.min(...next) - p.coins : Infinity;
    if (gap <= base && bestValue < BUILDING_BY_KIND[best.kind].cost) return { type: 'pass' };
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* Engine                                                              */
/* ------------------------------------------------------------------ */

export const valleyEngine = {
  gameType: 'valley' as const,
  supportsBotLevels: true,
  getDefaultConfig: getDefaultValleyConfig,
  normalizeConfig: normalizeValleyConfig,

  createInitialState(seats: RoomSeat[], config: ValleyConfig, rng: () => number = Math.random): ValleyState {
    const deck = shuffle(
      BUILDINGS.flatMap((b) => Array.from({ length: b.copies }, () => b.kind)),
      rng,
    );
    const players: ValleyPlayerState[] = seats.map((seat) => {
      const buildings = emptyBuildings();
      for (const k of START_BUILDINGS) buildings[k] += 1;
      return {
        seatIndex: seat.seatIndex,
        userId: seat.userId,
        nickname: seat.nickname,
        avatarId: seat.avatarId,
        isBot: seat.isBot,
        coins: START_COINS,
        buildings,
        landmarks: [],
        windmill: rules.freeMill ?? false,
        luck: 0,
        fame: 0,
      };
    });
    const first = Math.floor(rng() * players.length);
    const state: ValleyState = {
      config: normalizeValleyConfig(config),
      players,
      currentTurnIdx: first,
      startTurnIdx: first,
      phase: 'roll',
      dice: null,
      rerolled: false,
      deck,
      deckCount: deck.length,
      market: [],
      landmarkDeck: shuffle(LANDMARKS.map((l) => l.id), rng),
      landmarkDeckCount: 0,
      landmarkRow: [],
      finalRound: false,
      turnCount: 1,
      winnerSeatIndex: null,
      logs: [],
      lastRoll: null,
      startedAt: Date.now(),
    };
    const bonuses = Array.isArray(rules.bonus) ? rules.bonus : rules.bonus?.[players.length];
    const awards = players.map((_, idx) => bonuses?.[(idx - first + players.length) % players.length] ?? 0);
    if (!rules.deferBonus) players.forEach((p, idx) => { p.coins += awards[idx]; });
    refillMarket(state);
    refillLandmarks(state);
    if (rules.deferBonus) deferredBonuses.set(state, awards);
    if (rules.openingStock) protectedOpening.add(state);
    if (rules.fullMarket) {
      // Counterfactual stationary catalog. All 16 kinds have effectively unlimited stock.
      state.market = BUILDINGS.map(b => ({kind: b.kind, count: 1000000}));
      state.deck = [];
      state.deckCount = 0;
    }
    if (rules.personalLandmarks) {
      const rows = players.map(() => ({row: [...state.landmarkRow], deck: [...state.landmarkDeck]}));
      personalRows.set(state, rows);
      state.landmarkRow = rows[first].row;
      state.landmarkDeck = rows[first].deck;
    }

    return state;
  },

  getLegalActions(state: ValleyState, seatIndex: number): ValleyAction[] {
    if (state.phase === 'finished' || seatIndex !== state.currentTurnIdx) return [];
    const p = state.players[seatIndex];
    if (state.phase === 'roll') {
      return p.windmill ? [{ type: 'roll', dice: 1 }, { type: 'roll', dice: 2 }] : [{ type: 'roll', dice: 1 }];
    }
    if (state.phase === 'adjust') {
      const actions: ValleyAction[] = [{ type: 'keep' }];
      if (has(p, 'bell') && !state.rerolled) actions.push({ type: 'reroll' });
      if (p.luck > 0) {
        const size = nudgeSize(p);
        state.dice!.forEach((v, die) => {
          for (let delta = -size; delta <= size; delta++) {
            if (delta !== 0 && v + delta >= 1 && v + delta <= 6) actions.push({ type: 'nudge', die, delta });
          }
        });
      }
      return actions;
    }
    const actions: ValleyAction[] = [{ type: 'pass' }];
    for (const s of state.market) if (canBuy(state, p, s.kind)) actions.push({ type: 'buy', kind: s.kind });
    for (const id of state.landmarkRow) if (LANDMARK_BY_ID[id].cost <= p.coins) actions.push({ type: 'landmark', id });
    if (!p.windmill && p.coins >= WINDMILL_COST) actions.push({ type: 'windmill' });
    return actions;
  },

  applyAction(state: ValleyState, seatIndex: number, action: ValleyAction, rng: () => number = Math.random) {
    if (state.phase === 'finished') throw new Error('对局已结束');
    if (seatIndex !== state.currentTurnIdx) throw new Error('还没轮到你');
    const next = state; // Review simulator owns this state exclusively.
    const p = next.players[seatIndex];

    if (next.phase === 'roll') {
      if (action.type !== 'roll') throw new Error('请先掷骰');
      if (action.dice === 2 && !p.windmill) throw new Error('建成风车后才能掷两颗骰子');
      next.dice = Array.from({ length: action.dice }, () => rollDie(rng));

      if (canAdjust(next, p)) next.phase = 'adjust';
      else resolveCurrent(next);
      return { state: next, finished: false };
    }

    if (next.phase === 'adjust') {
      if (action.type === 'reroll') {
        if (!has(p, 'bell') || next.rerolled) throw new Error('不能重掷');
        next.rerolled = true;
        next.dice = next.dice!.map(() => rollDie(rng));

        if (!canAdjust(next, p)) resolveCurrent(next);
        return { state: next, finished: false };
      }
      if (action.type === 'nudge') {
        const v = next.dice![action.die];
        const size = nudgeSize(p);
        if (p.luck <= 0 || v === undefined || action.delta === 0 || Math.abs(action.delta) > size) throw new Error('不能这样改点数');
        if (v + action.delta < 1 || v + action.delta > 6) throw new Error('点数只能在 1–6 之间');
        p.luck -= 1;
        next.dice![action.die] = v + action.delta;

        resolveCurrent(next);
        return { state: next, finished: false };
      }
      if (action.type !== 'keep') throw new Error('请先结算骰子');
      resolveCurrent(next);
      return { state: next, finished: false };
    }

    // Build phase.
    switch (action.type) {
      case 'buy': {
        if (!canBuy(next, p, action.kind)) throw new Error('买不了这座建筑');
        const def = BUILDING_BY_KIND[action.kind];
        p.coins -= def.cost;
        p.buildings[action.kind] += 1;
        if (!protectedOpening.has(next)) {
          const stall = next.market.find((s) => s.kind === action.kind)!;
          stall.count -= 1;
          if (stall.count === 0) next.market = next.market.filter((s) => s !== stall);
          refillMarket(next);
        }

        break;
      }
      case 'landmark': {
        const def = LANDMARK_BY_ID[action.id];
        if (!next.landmarkRow.includes(action.id) || p.coins < def.cost) throw new Error('建不了这个地标');
        p.coins -= def.cost;
        p.landmarks.push(action.id);
        p.fame += def.fame;
        next.landmarkRow = next.landmarkRow.filter((id) => id !== action.id);
        refillLandmarks(next);

        break;
      }
      case 'windmill': {
        if (p.windmill || p.coins < WINDMILL_COST) throw new Error('建不了风车');
        p.coins -= WINDMILL_COST;
        p.windmill = true;

        break;
      }
      case 'pass':

        break;
      default:
        throw new Error('现在是建造阶段');
    }
    const finished = endTurn(next);
    return { state: next, finished };
  },

  chooseBotAction(state: ValleyState, seatIndex: number, rng: () => number = Math.random, level: BotLevel = 'normal'): ValleyAction | null {
    if (state.phase === 'finished' || seatIndex !== state.currentTurnIdx) return null;
    const view = valleyEngine.projectStateForViewer(state, seatIndex);
    if (view.phase === 'roll') {
      return { type: 'roll', dice: level === 'easy' && view.players[seatIndex].windmill ? (rng() < 0.5 ? 1 : 2) : bestDice(view.players, seatIndex) };
    }
    if (view.phase === 'adjust') return chooseAdjust(view, seatIndex, rng, level);
    return chooseBuild(view, seatIndex, rng, level);
  },

  getCurrentTurnSeat(state: ValleyState): number | null {
    return state.phase === 'finished' ? null : state.currentTurnIdx;
  },

  /** Deck orders are secret; everything else is public. */
  projectStateForViewer(state: ValleyState, _viewerSeatIndex: number | null): ValleyState {
    return { ...state, deck: [], landmarkDeck: [] };
  },

  extractMatchResult(state: ValleyState) {
    const ranked = rankPlayers(state.players);
    const participants: MatchParticipantResult[] = ranked.map((p, idx) => ({
      seatIndex: p.seatIndex,
      userId: p.userId,
      nickname: p.nickname,
      avatarId: p.avatarId,
      isBot: p.isBot,
      rank: idx + 1,
      score: p.fame,
      stats: { fame: p.fame, coins: p.coins, buildings: buildingCount(p), landmarks: p.landmarks.length },
    }));
    return { winnerSeatIndex: ranked[0].seatIndex, participants };
  },
};
