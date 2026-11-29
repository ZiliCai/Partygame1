/** 山谷集市 v1.0 engine: private landmark race, four building types, 钱庄 / 换铺 choices. */
import type { GameEngine } from '../../engine/types.js';
import type { BotLevel, MatchParticipantResult, RoomSeat } from '../../types/common.js';
import {
  BUILDINGS,
  BUILDING_BY_KIND,
  BUILDING_KINDS,
  EMPTY_PURSE_AID,
  LANDMARKS,
  LANDMARK_BY_ID,
  START_BUILDINGS,
  buildingCost,
  emptyBuildings,
  marketRowOf,
  startingCoins,
} from './data.js';
import { chooseHardBuild, chooseHardSwap, chooseHardTarget, hardRoll } from './hardBot.js';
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

const MAX_LOGS = 30;
/** How often 普通 builds like 高手 (the rest of the time it uses its own weighted preferences). */
const NORMAL_SHARP = 0.6;
const BANK = -1;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function clone(state: ValleyState): ValleyState {
  return {
    ...state,
    dice: state.dice ? [...state.dice] : null,
    pending: [...state.pending],
    market: state.market.map((s) => ({ ...s })),
    players: state.players.map((p) => ({ ...p, buildings: { ...p.buildings }, landmarks: [...p.landmarks] })),
    logs: [...state.logs],
  };
}

function pushLog(state: ValleyState, seatIndex: number, kind: ValleyEventLog['kind'], text: string) {
  state.logs.push({
    id: `${state.turnCount}-${state.logs.length}-${Math.random().toString(36).slice(2, 6)}`,
    seatIndex,
    kind,
    text,
  });
  if (state.logs.length > MAX_LOGS) state.logs = state.logs.slice(-MAX_LOGS);
}

function rollDie(rng: () => number): number {
  return 1 + Math.floor(rng() * 6);
}

export function has(p: ValleyPlayerState, id: LandmarkId): boolean {
  return p.landmarks.includes(id);
}

export function buildingCount(p: ValleyPlayerState): number {
  return BUILDING_KINDS.reduce((s, k) => s + p.buildings[k], 0);
}

/** Buildings that can change hands through 换铺 (estates never move). */
export function tradeableKinds(p: ValleyPlayerState): BuildingKind[] {
  return BUILDING_KINDS.filter((k) => p.buildings[k] > 0 && BUILDING_BY_KIND[k].category !== 'estate');
}

/** Coins still needed to finish every landmark. */
export function landmarksLeftCost(p: ValleyPlayerState): number {
  return LANDMARKS.filter((l) => !has(p, l.id)).reduce((s, l) => s + l.cost, 0);
}

/** Coins one copy of `def` pays its owner when it activates (before purse limits). */
export function payoutFor(def: BuildingDef, owner: ValleyPlayerState): number {
  const base = def.combo ? def.payout * def.combo.reduce((s, k) => s + owner.buildings[k], 0) : def.payout;
  // 灯会牌坊: every shop and eatery that fires earns 1 more.
  // 灯会牌坊: plain shops (not the factories) and eateries earn 1 more each time they fire.
  if (((def.category === 'shop' && !def.combo) || def.category === 'food') && has(owner, 'arch')) return base + 1;
  return base;
}

/** Settle a roll for everyone: eateries, then fields and shops, then 庙会. 钱庄 / 换铺 are handled as choices. */
function resolveRoll(state: ValleyState, rollerIdx: number, total: number): { flows: CoinFlow[] } {
  const players = state.players;
  const roller = players[rollerIdx];
  const flows: CoinFlow[] = [];
  const move = (from: number, to: number, amount: number, source: CoinFlow['source']) => {
    if (amount <= 0) return;
    if (from !== BANK) players[from].coins -= amount;
    if (to !== BANK) players[to].coins += amount;
    const last = flows.find((f) => f.from === from && f.to === to && f.source === source);
    if (last) last.amount += amount;
    else flows.push({ from, to, amount, source });
  };
  const active = (def: BuildingDef) => def.numbers.includes(total);

  for (let k = 1; k < players.length; k++) {
    const owner = players[(rollerIdx + k) % players.length];
    for (const def of BUILDINGS) {
      if (def.category !== 'food' || !active(def)) continue;
      for (let c = 0; c < owner.buildings[def.kind]; c++) {
        move(rollerIdx, owner.seatIndex, Math.min(payoutFor(def, owner), roller.coins), def.kind);
      }
    }
  }
  for (const owner of players) {
    for (const def of BUILDINGS) {
      if (!active(def)) continue;
      if (def.category === 'field' || (def.category === 'shop' && owner.seatIndex === rollerIdx)) {
        const n = owner.buildings[def.kind];
        if (n > 0) move(BANK, owner.seatIndex, n * payoutFor(def, owner), def.kind);
      }
    }
  }
  const fair = BUILDING_BY_KIND.fair;
  if (roller.buildings.fair > 0 && active(fair)) {
    for (let k = 1; k < players.length; k++) {
      const other = players[(rollerIdx + k) % players.length];
      move(other.seatIndex, rollerIdx, Math.min(fair.payout, other.coins), 'fair');
    }
  }
  return { flows };
}

function nameOf(state: ValleyState, idx: number): string {
  return idx === BANK ? '银行' : state.players[idx].nickname;
}

function sourceName(source: CoinFlow['source']): string {
  if (source === 'bank') return '银行';
  if (source in BUILDING_BY_KIND) return BUILDING_BY_KIND[source as BuildingKind].name;
  return LANDMARK_BY_ID[source as LandmarkId].name;
}

/** Move on to the next owed choice, or to the build step (with the empty-purse aid). */
function advance(state: ValleyState) {
  const next = state.pending.shift();
  if (next) {
    state.phase = next;
    return;
  }
  state.phase = 'build';
  const p = state.players[state.currentTurnIdx];
  if (p.coins === 0) {
    p.coins += EMPTY_PURSE_AID;
    pushLog(state, p.seatIndex, 'income', `${p.nickname} 身无分文，银行接济 ${EMPTY_PURSE_AID} 金`);
  }
}

/** Resolve the current dice, queue 钱庄 / 换铺 if they fired, then advance. */
function resolveCurrent(state: ValleyState) {
  const idx = state.currentTurnIdx;
  const roller = state.players[idx];
  const dice = state.dice!;
  const total = dice.reduce((a, b) => a + b, 0);
  const { flows } = resolveRoll(state, idx, total);
  const parts = flows.map((f) =>
    f.from === BANK
      ? `${nameOf(state, f.to)} +${f.amount}（${sourceName(f.source)}）`
      : `${nameOf(state, f.from)} 付 ${nameOf(state, f.to)} ${f.amount}（${sourceName(f.source)}）`,
  );
  pushLog(state, idx, 'income', `${roller.nickname} 掷出 ${total}：${parts.length ? parts.join('，') : '没有建筑开工'}`);
  state.lastRoll = { seq: (state.lastRoll?.seq ?? 0) + 1, seatIndex: idx, dice: [...dice], total, flows };

  state.pending = [];
  const others = state.players.filter((p) => p.seatIndex !== idx);
  if (roller.buildings.pawn > 0 && BUILDING_BY_KIND.pawn.numbers.includes(total) && others.some((p) => p.coins > 0)) {
    state.pending.push('steal');
  }
  if (
    roller.buildings.exchange > 0 &&
    BUILDING_BY_KIND.exchange.numbers.includes(total) &&
    tradeableKinds(roller).length > 0 &&
    others.some((p) => tradeableKinds(p).length > 0)
  ) {
    state.pending.push('swap');
  }
  advance(state);
}

function startTurn(state: ValleyState) {
  state.phase = 'roll';
  state.dice = null;
  state.rerolled = false;
  state.pending = [];
}

function rankPlayers(state: ValleyState): ValleyPlayerState[] {
  return [...state.players].sort(
    (a, b) =>
      Number(b.seatIndex === state.winnerSeatIndex) - Number(a.seatIndex === state.winnerSeatIndex) ||
      b.landmarks.length - a.landmarks.length ||
      landmarksLeftCost(a) - landmarksLeftCost(b) ||
      b.coins - a.coins ||
      a.seatIndex - b.seatIndex,
  );
}

function endTurn(state: ValleyState) {
  const p = state.players[state.currentTurnIdx];
  state.turnCount += 1;
  const dice = state.dice ?? [];
  if (dice.length === 2 && dice[0] === dice[1] && has(p, 'observatory')) {
    pushLog(state, p.seatIndex, 'roll', `观星台：${p.nickname} 掷出对子，再来一回合`);
    startTurn(state);
    return;
  }
  state.currentTurnIdx = (state.currentTurnIdx + 1) % state.players.length;
  startTurn(state);
}

export function getDefaultValleyConfig(): ValleyConfig {
  return { variant: 'standard' };
}

export function normalizeValleyConfig(_raw: unknown): ValleyConfig {
  return { variant: 'standard' };
}

export function canBuy(state: ValleyState, p: ValleyPlayerState, kind: BuildingKind): boolean {
  const def = BUILDING_BY_KIND[kind];
  return (
    state.market.some((s) => s.kind === kind) &&
    p.coins >= buildingCost(def, state.players.length) &&
    !(def.category === 'estate' && p.buildings[kind] > 0)
  );
}

/* ------------------------------------------------------------------ */
/* Income estimates (shared by the bots and the roll preview)          */
/* ------------------------------------------------------------------ */

export const DIST: Record<1 | 2, Array<[number, number]>> = {
  1: [1, 2, 3, 4, 5, 6].map((t) => [t, 1 / 6]),
  2: Array.from({ length: 11 }, (_, i) => [i + 2, (6 - Math.abs(5 - i)) / 36] as [number, number]),
};

/** Net coins `p` gets when `roller` rolls `total` (estimate; 钱庄 counted as up to 5 from the richest). */
export function gainOn(players: ValleyPlayerState[], pIdx: number, rollerIdx: number, total: number): number {
  const p = players[pIdx];
  const roller = players[rollerIdx];
  let gain = 0;
  for (const def of BUILDINGS) {
    const n = p.buildings[def.kind];
    if (n === 0 || !def.numbers.includes(total)) continue;
    if (def.category === 'field') gain += n * payoutFor(def, p);
    else if (def.category === 'shop' && pIdx === rollerIdx) gain += n * payoutFor(def, p);
    else if (def.category === 'food' && pIdx !== rollerIdx) gain += Math.min(n * payoutFor(def, p), roller.coins);
    else if (def.category === 'estate' && pIdx === rollerIdx) {
      if (def.estate === 'each') gain += players.reduce((s, o, i) => (i === pIdx ? s : s + Math.min(def.payout, o.coins)), 0);
      else if (def.estate === 'choose') gain += Math.min(def.payout, Math.max(0, ...players.filter((_, i) => i !== pIdx).map((o) => o.coins)));
      else gain += 1.5; // 换铺: worth a little, depends on the table
    }
  }
  if (pIdx === rollerIdx) {
    let left = p.coins;
    for (let k = 1; k < players.length; k++) {
      const o = players[(rollerIdx + k) % players.length];
      for (const def of BUILDINGS) {
        if (def.category === 'food' && def.numbers.includes(total) && o.buildings[def.kind] > 0) {
          const pay = Math.min(o.buildings[def.kind] * payoutFor(def, o), left);
          left -= pay;
          gain -= pay;
        }
      }
    }
  }
  return gain;
}

function expectedOwnRoll(players: ValleyPlayerState[], idx: number, dice: 1 | 2): number {
  return DIST[dice].reduce((s, [t, pr]) => s + pr * gainOn(players, idx, idx, t), 0);
}

export function bestDice(players: ValleyPlayerState[], idx: number): 1 | 2 {
  if (!has(players[idx], 'windmill')) return 1;
  const two = expectedOwnRoll(players, idx, 2);
  const repeat = has(players[idx], 'observatory') ? (2 + Math.max(0, two)) / 6 : 0;
  return two + repeat > expectedOwnRoll(players, idx, 1) ? 2 : 1;
}

/** Expected coins per full round for player `idx`. */
export function roundEV(players: ValleyPlayerState[], idx: number): number {
  let ev = 0;
  for (let r = 0; r < players.length; r++) {
    const dice = bestDice(players, r);
    ev += DIST[dice].reduce((s, [t, pr]) => s + pr * gainOn(players, idx, r, t), 0);
  }
  const p = players[idx];
  const own = expectedOwnRoll(players, idx, bestDice(players, idx));
  if (has(p, 'bell')) ev += 0.25 * Math.max(own, 0.5);
  if (has(p, 'observatory') && has(p, 'windmill')) ev += Math.max(own, 0) / 6;
  return ev;
}

export function withPlayer(players: ValleyPlayerState[], idx: number, edit: (p: ValleyPlayerState) => void): ValleyPlayerState[] {
  const copy = players.map((p, i) => (i === idx ? { ...p, buildings: { ...p.buildings }, landmarks: [...p.landmarks] } : p));
  edit(copy[idx]);
  return copy;
}

/* ------------------------------------------------------------------ */
/* Easy and normal bots                                                */
/* ------------------------------------------------------------------ */

function chooseBuild(state: ValleyState, idx: number, rng: () => number, level: BotLevel): ValleyAction {
  const p = state.players[idx];
  const n = state.players.length;
  const open = LANDMARKS.filter((l) => !has(p, l.id));
  const affordable = open.filter((l) => l.cost <= p.coins);
  const buyable = state.market.filter((s) => canBuy(state, p, s.kind)).map((s) => s.kind);
  const costOf = (kind: BuildingKind) => buildingCost(BUILDING_BY_KIND[kind], n);

  if (open.length === 1 && affordable.length === 1) return { type: 'landmark', id: open[0].id };

  if (level === 'easy') {
    if (affordable.length) return { type: 'landmark', id: affordable[0].id };
    const cheap = buyable.filter((k) => costOf(k) <= 3);
    if (cheap.length && rng() < 0.7) return { type: 'buy', kind: cheap[Math.floor(rng() * cheap.length)] };
    return { type: 'pass' };
  }

  const b = p.buildings;
  const others = state.players.filter(o => o !== p);
  const extra = buildingCount(p) - START_BUILDINGS.length;
  const mills = others.filter(o => has(o, 'windmill')).length;
  const high = b.pond + b.tea + b.mine + b.weaver + b.carpenter + b.pickle;
  const rivalProgress = Math.max(...others.map(o => o.landmarks.length));
  const mill = has(p, 'windmill');
  if (!mill && (high || b.ranch || b.bamboo || extra >= 4) && p.coins >= LANDMARK_BY_ID.windmill.cost) {
    return { type: 'landmark', id: 'windmill' };
  }

  // Once the engine is established, spend the limited build steps on landmarks.
  const shops = b.bakery + b.grocery + b.teastall + b.noodle + b.tavern;
  const save = extra >= 6 || (extra >= 4 && rivalProgress >= 2) || rivalProgress >= 3;
  const bell = affordable.find(l => l.id === 'bell');
  const observatory = high >= 2 && affordable.find(l => l.id === 'observatory');
  const arch = affordable.find(l => l.id === 'arch');
  if (affordable.length && (save || (extra >= 2 && (bell || observatory || (arch && shops >= 3))))) {
    const pick = bell || observatory || arch || affordable[0];
    return { type: 'landmark', id: pick.id };
  }
  if (save) return { type: 'pass' };

  // These weights are strategic preferences, not predicted coin amounts. Multiple
  // attractive projects can win the choice; past investments then guide the next one.
  const purses = others.map(o => o.coins);
  const weights: Record<BuildingKind, number> = {
    rice: 0.65 + 0.35 * n + 0.9 * b.pickle,
    bakery: 1.5 + Number(has(p, 'arch')) + 0.35 * b.grocery,
    grocery: 2.5 + 0.5 * Number(has(p, 'arch')),
    ranch: 2.1 + 1.5 * b.weaver,
    bamboo: 2.05 + 1.5 * b.carpenter,
    weaver: b.ranch * (mill ? 4 : 2),
    carpenter: (b.bamboo + b.mine) * (mill ? 4 : 2),
    pickle: (b.rice + b.tea) * (mill ? 2.6 : 1.3),
    pond: 2.1 + 0.55 * mills,
    tea: 1.8 + 0.5 * mills + b.pickle,
    mine: 1.6 + 0.45 * mills + b.carpenter,
    teastall: 1.05 + 0.41 * n,
    noodle: 0.6 + 1.15 * mills,
    tavern: 0.6 + 0.9 * mills,
    pawn: 1.1 + Math.min(1.5, Math.max(...purses) / 4),
    fair: 1.05 + 0.47 * (n - 1) + 0.12 * Math.min(3, ...purses),
    exchange: 1 + Math.min(2, Math.max(...others.map(buildingCount)) - 2) * 0.65,
  };
  let best: ValleyAction = { type: 'pass' };
  let bestScore = 0;
  for (const kind of buyable) {
    const owned = b[kind] - Number(START_BUILDINGS.includes(kind));
    const appeal = weights[kind] / (1 + 0.35 * owned);
    const score = appeal * (0.5 + rng());
    if (score > bestScore) {
      bestScore = score;
      best = { type: 'buy', kind };
    }
  }
  return best;
}

function chooseTarget(state: ValleyState, idx: number, rng: () => number, level: BotLevel): number {
  const others = state.players.filter((p) => p.seatIndex !== idx && p.coins > 0);
  if (level === 'easy') return others[Math.floor(rng() * others.length)].seatIndex;
  return [...others].sort((a, b) => Math.min(5, b.coins) - Math.min(5, a.coins) || b.landmarks.length - a.landmarks.length)[0].seatIndex;
}

function chooseSwap(state: ValleyState, idx: number): ValleyAction {
  const base = roundEV(state.players, idx);
  let best: ValleyAction = { type: 'skipSwap' };
  let bestGain = 0.3;
  for (const o of state.players) {
    if (o.seatIndex === idx) continue;
    for (const take of tradeableKinds(o)) {
      for (const give of tradeableKinds(state.players[idx])) {
        if (give === take) continue;
        let after = withPlayer(state.players, idx, (q) => {
          q.buildings[give] -= 1;
          q.buildings[take] += 1;
        });
        after = withPlayer(after, o.seatIndex, (q) => {
          q.buildings[take] -= 1;
          q.buildings[give] += 1;
        });
        const gain = roundEV(after, idx) - base;
        if (gain > bestGain) {
          bestGain = gain;
          best = { type: 'swap', target: o.seatIndex, give, take };
        }
      }
    }
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* Engine                                                              */
/* ------------------------------------------------------------------ */

export const valleyEngine: GameEngine<ValleyState, ValleyAction, ValleyConfig, ValleyState> = {
  gameType: 'valley',
  supportsBotLevels: true,
  getDefaultConfig: getDefaultValleyConfig,
  normalizeConfig: normalizeValleyConfig,

  createInitialState(seats: RoomSeat[], _config: ValleyConfig, rng: () => number = Math.random): ValleyState {
    const first = Math.floor(rng() * seats.length);
    const players: ValleyPlayerState[] = seats.map((seat, i) => {
      const buildings = emptyBuildings();
      for (const k of START_BUILDINGS) buildings[k] += 1;
      return {
        seatIndex: seat.seatIndex,
        userId: seat.userId,
        nickname: seat.nickname,
        avatarId: seat.avatarId,
        isBot: seat.isBot,
        coins: startingCoins((i - first + seats.length) % seats.length, seats.length),
        buildings,
        landmarks: [],
      };
    });
    const market = BUILDINGS.map((b) => ({ kind: b.kind, count: b.copies, row: marketRowOf(b.kind) })).sort((a, b) =>
      a.row === b.row ? BUILDING_BY_KIND[a.kind].numbers[0] - BUILDING_BY_KIND[b.kind].numbers[0] : a.row === 'low' ? -1 : 1,
    );
    const state: ValleyState = {
      config: getDefaultValleyConfig(),
      players,
      currentTurnIdx: first,
      startTurnIdx: first,
      phase: 'roll',
      dice: null,
      rerolled: false,
      pending: [],
      market,
      turnCount: 1,
      winnerSeatIndex: null,
      logs: [],
      lastRoll: null,
      startedAt: Date.now(),
    };
    pushLog(state, first, 'roll', `开局！随机抽到 ${players[first].nickname} 先手`);
    return state;
  },

  getLegalActions(state: ValleyState, seatIndex: number): ValleyAction[] {
    if (state.phase === 'finished' || seatIndex !== state.currentTurnIdx) return [];
    const p = state.players[seatIndex];
    switch (state.phase) {
      case 'roll':
        return has(p, 'windmill') ? [{ type: 'roll', dice: 1 }, { type: 'roll', dice: 2 }] : [{ type: 'roll', dice: 1 }];
      case 'adjust':
        return [{ type: 'keep' }, { type: 'reroll' }];
      case 'steal':
        return state.players.filter((o) => o.seatIndex !== seatIndex && o.coins > 0).map((o) => ({ type: 'steal', target: o.seatIndex }));
      case 'swap': {
        const actions: ValleyAction[] = [{ type: 'skipSwap' }];
        for (const o of state.players) {
          if (o.seatIndex === seatIndex) continue;
          for (const take of tradeableKinds(o)) {
            for (const give of tradeableKinds(p)) actions.push({ type: 'swap', target: o.seatIndex, give, take });
          }
        }
        return actions;
      }
      default: {
        const actions: ValleyAction[] = [{ type: 'pass' }];
        for (const s of state.market) if (canBuy(state, p, s.kind)) actions.push({ type: 'buy', kind: s.kind });
        for (const l of LANDMARKS) if (!has(p, l.id) && p.coins >= l.cost) actions.push({ type: 'landmark', id: l.id });
        return actions;
      }
    }
  },

  applyAction(state: ValleyState, seatIndex: number, action: ValleyAction, rng: () => number = Math.random) {
    if (state.phase === 'finished') throw new Error('对局已结束');
    if (seatIndex !== state.currentTurnIdx) throw new Error('还没轮到你');
    const next = clone(state);
    const p = next.players[seatIndex];

    if (next.phase === 'roll') {
      if (action.type !== 'roll') throw new Error('请先掷骰');
      if (action.dice === 2 && !has(p, 'windmill')) throw new Error('建成风车后才能掷两颗骰子');
      next.dice = Array.from({ length: action.dice }, () => rollDie(rng));
      pushLog(next, seatIndex, 'roll', `${p.nickname} 掷出 ${next.dice.join('+')}${next.dice.length > 1 ? `=${next.dice[0] + next.dice[1]}` : ''}`);
      if (has(p, 'bell') && !next.rerolled) next.phase = 'adjust';
      else resolveCurrent(next);
      return { state: next, finished: false };
    }

    if (next.phase === 'adjust') {
      if (action.type === 'reroll') {
        next.rerolled = true;
        next.dice = next.dice!.map(() => rollDie(rng));
        pushLog(next, seatIndex, 'roll', `${p.nickname} 用钟楼重掷，掷出 ${next.dice.join('+')}`);
      } else if (action.type !== 'keep') {
        throw new Error('先决定是否重掷');
      }
      resolveCurrent(next);
      return { state: next, finished: false };
    }

    if (next.phase === 'steal') {
      if (action.type !== 'steal') throw new Error('请选择钱庄要收钱的玩家');
      const target = next.players.find((o) => o.seatIndex === action.target);
      if (!target || target.seatIndex === seatIndex || target.coins <= 0) throw new Error('不能选这位玩家');
      const amount = Math.min(BUILDING_BY_KIND.pawn.payout, target.coins);
      target.coins -= amount;
      p.coins += amount;
      pushLog(next, seatIndex, 'steal', `钱庄：${p.nickname} 从 ${target.nickname} 那里收走 ${amount} 金`);
      const flows: CoinFlow[] = [{ from: target.seatIndex, to: seatIndex, amount, source: 'pawn' }];
      if (next.lastRoll) next.lastRoll = { ...next.lastRoll, seq: next.lastRoll.seq + 1, flows };
      advance(next);
      return { state: next, finished: false };
    }

    if (next.phase === 'swap') {
      if (action.type === 'skipSwap') {
        pushLog(next, seatIndex, 'swap', `${p.nickname} 放弃换铺`);
      } else if (action.type === 'swap') {
        const target = next.players.find((o) => o.seatIndex === action.target);
        if (!target || target.seatIndex === seatIndex) throw new Error('不能和这位玩家交换');
        if (!tradeableKinds(p).includes(action.give) || !tradeableKinds(target).includes(action.take)) throw new Error('这两座建筑不能交换');
        p.buildings[action.give] -= 1;
        p.buildings[action.take] += 1;
        target.buildings[action.take] -= 1;
        target.buildings[action.give] += 1;
        pushLog(
          next,
          seatIndex,
          'swap',
          `换铺：${p.nickname} 用${BUILDING_BY_KIND[action.give].name}换走了 ${target.nickname} 的${BUILDING_BY_KIND[action.take].name}`,
        );
      } else {
        throw new Error('请先决定是否换铺');
      }
      advance(next);
      return { state: next, finished: false };
    }

    // Build phase.
    switch (action.type) {
      case 'buy': {
        if (!canBuy(next, p, action.kind)) throw new Error('买不了这座建筑');
        const def = BUILDING_BY_KIND[action.kind];
        const cost = buildingCost(def, next.players.length);
        p.coins -= cost;
        p.buildings[action.kind] += 1;
        const stall = next.market.find((s) => s.kind === action.kind)!;
        stall.count -= 1;
        if (stall.count === 0) next.market = next.market.filter((s) => s !== stall);
        pushLog(next, seatIndex, 'build', `${p.nickname} 花 ${cost} 金建了${def.name}`);
        break;
      }
      case 'landmark': {
        const def = LANDMARK_BY_ID[action.id];
        if (!def || has(p, action.id) || p.coins < def.cost) throw new Error('建不了这个地标');
        p.coins -= def.cost;
        p.landmarks.push(action.id);
        pushLog(next, seatIndex, 'landmark', `${p.nickname} 花 ${def.cost} 金建成${def.name}（${p.landmarks.length}/${LANDMARKS.length}）`);
        if (p.landmarks.length === LANDMARKS.length) {
          next.phase = 'finished';
          next.winnerSeatIndex = seatIndex;
          pushLog(next, seatIndex, 'finish', `${p.nickname} 建齐全部地标，赢下这一局！`);
          return { state: next, finished: true };
        }
        break;
      }
      case 'pass':
        pushLog(next, seatIndex, 'pass', `${p.nickname} 这回合不建造`);
        break;
      default:
        throw new Error('现在是建造阶段');
    }
    endTurn(next);
    return { state: next, finished: false };
  },

  chooseBotAction(state: ValleyState, seatIndex: number, rng: () => number = Math.random, level: BotLevel = 'normal'): ValleyAction | null {
    if (state.phase === 'finished' || seatIndex !== state.currentTurnIdx) return null;
    const p = state.players[seatIndex];
    switch (state.phase) {
      case 'roll':
        if (level === 'hard' && has(p, 'windmill')) return hardRoll(state, seatIndex);
        if (!has(p, 'windmill')) return { type: 'roll', dice: 1 };
        return { type: 'roll', dice: level === 'easy' ? (rng() < 0.5 ? 1 : 2) : bestDice(state.players, seatIndex) };
      case 'adjust': {
        if (level === 'easy') return { type: 'keep' };
        if (level === 'hard') return hardRoll(state, seatIndex);
        const total = state.dice!.reduce((a, b) => a + b, 0);
        const now = gainOn(state.players, seatIndex, seatIndex, total);
        const avg = DIST[state.dice!.length as 1 | 2].reduce((s, [t, pr]) => s + pr * gainOn(state.players, seatIndex, seatIndex, t), 0);
        return now < avg - 0.5 ? { type: 'reroll' } : { type: 'keep' };
      }
      case 'steal':
        return { type: 'steal', target: level === 'hard' ? chooseHardTarget(state, seatIndex) : chooseTarget(state, seatIndex, rng, level) };
      case 'swap':
        if (level === 'easy') return { type: 'skipSwap' };
        return level === 'hard' ? chooseHardSwap(state, seatIndex) : chooseSwap(state, seatIndex);
      default:
        if (level === 'hard') return chooseHardBuild(state, seatIndex);
        // 普通: usually reasons like 高手, sometimes follows its own taste, so it plays well but not the same way every game.
        if (level === 'normal' && rng() < NORMAL_SHARP) return chooseHardBuild(state, seatIndex);
        return chooseBuild(state, seatIndex, rng, level);
    }
  },

  getCurrentTurnSeat(state: ValleyState): number | null {
    return state.phase === 'finished' ? null : state.currentTurnIdx;
  },

  /** Everything is public in v1.0. */
  projectStateForViewer(state: ValleyState, _viewerSeatIndex: number | null): ValleyState {
    return state;
  },

  extractMatchResult(state: ValleyState) {
    const ranked = rankPlayers(state);
    const participants: MatchParticipantResult[] = ranked.map((p, idx) => ({
      seatIndex: p.seatIndex,
      userId: p.userId,
      nickname: p.nickname,
      avatarId: p.avatarId,
      isBot: p.isBot,
      rank: idx + 1,
      score: p.landmarks.length,
      stats: { landmarks: p.landmarks.length, coins: p.coins, buildings: buildingCount(p) },
    }));
    return { winnerSeatIndex: ranked[0].seatIndex, participants };
  },
};

/** What `seatIndex` would net if they rolled `total` right now (runs the real settlement on a copy). */
export function rollGainPreview(state: ValleyState, seatIndex: number, total: number): number {
  const copy = clone(state);
  const before = copy.players[seatIndex].coins;
  resolveRoll(copy, seatIndex, total);
  return copy.players[seatIndex].coins - before;
}
