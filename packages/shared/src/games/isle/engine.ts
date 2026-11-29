import type { GameEngine } from '../../engine/types.js';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import {
  emptyHand,
  handSize,
  ISLE_BANK_EACH,
  ISLE_COST,
  ISLE_DEV_DECK,
  ISLE_DEV_NAMES,
  ISLE_EDGES,
  ISLE_EVENTS,
  ISLE_HEXES,
  ISLE_NUMBER_TOKENS,
  ISLE_PIECES,
  ISLE_PORT_DECK,
  ISLE_PORT_EDGES,
  ISLE_RES,
  ISLE_RES_NAMES,
  ISLE_TARGET,
  ISLE_TERRAIN_DECK,
  ISLE_VERTICES,
} from './data.js';
import { isleBot } from './bot.js';
import {
  canAfford,
  canCityAt,
  canRoadAt,
  canSettleAt,
  isleHiddenPoints,
  islePublicPoints,
  isleRates,
  isleRoadLength,
  isleSeat,
  roadSpots,
  settleSpots,
  setupSeat,
} from './rules.js';
import type {
  IsleAction,
  IsleBoard,
  IsleEvent,
  IsleHand,
  IslePlayer,
  IsleRes,
  IsleState,
  IsleView,
} from './types.js';

/** Safety net so a stuck game still ends (one unit = one player's turn). */
export const ISLE_TURN_LIMIT = 500;

function shuffle<T>(a: T[], rng: () => number) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Random island: terrain and numbers shuffled, 6s and 8s never next to each other; harbours shuffled. */
export function makeIsleBoard(rng: () => number): IsleBoard {
  const terrain = shuffle([...ISLE_TERRAIN_DECK], rng);
  let numbers: (number | null)[] = [];
  for (let tries = 0; tries < 2000; tries++) {
    const tokens = shuffle([...ISLE_NUMBER_TOKENS], rng);
    numbers = terrain.map((t) => (t === 'desert' ? null : tokens.pop()!));
    const hot = (n: number | null) => n === 6 || n === 8;
    if (!ISLE_HEXES.some((h) => hot(numbers[h.id]) && h.neighbors.some((o) => hot(numbers[o])))) break;
  }
  const kinds = shuffle([...ISLE_PORT_DECK], rng);
  return { terrain, numbers, ports: ISLE_PORT_EDGES.map((edge, i) => ({ edge, kind: kinds[i] })) };
}

export function createIsle(seats: RoomSeat[], rng = Math.random): IsleState {
  if (seats.length < 3 || seats.length > 4) throw new Error('丰饶岛支持 3–4 人');
  const board = makeIsleBoard(rng);
  const seatIds = seats.map((s) => s.seatIndex);
  const start = Math.floor(rng() * seatIds.length);
  const order = [...seatIds.slice(start), ...seatIds.slice(0, start)];
  const bank = emptyHand();
  for (const r of ISLE_RES) bank[r] = ISLE_BANK_EACH;
  const s: IsleState = {
    phase: 'setup',
    board,
    robber: board.terrain.indexOf('desert'),
    buildings: ISLE_VERTICES.map(() => null),
    roads: ISLE_EDGES.map(() => null),
    bank,
    devDeck: shuffle([...ISLE_DEV_DECK], rng),
    order,
    current: order[0],
    turn: 0,
    setup: { step: 0, vertex: null },
    dice: null,
    discards: {},
    resume: 'main',
    stealFrom: [],
    freeRoads: 0,
    devPlayed: false,
    offer: null,
    offerSeq: 0,
    offersThisTurn: 0,
    longestRoad: null,
    largestArmy: null,
    target: ISLE_TARGET,
    winner: null,
    seq: 0,
    events: [],
    log: [],
    players: seats.map(({ seatIndex, userId, nickname, avatarId, isBot }) => ({
      seatIndex,
      userId,
      nickname,
      avatarId,
      isBot,
      knights: 0,
      roadLength: 0,
      pieces: { ...ISLE_PIECES },
      stats: { rolled7: 0, stolen: 0, trades: 0, produced: 0 },
      hand: emptyHand(),
      dev: [],
      fresh: [],
    })),
  };
  return s;
}

// ---------------------------------------------------------------------------------------------
// Rules helpers (also used by the bots and the client)

export const isleTotalPoints = (s: IsleState, seat: number) => islePublicPoints(s, seat) + isleHiddenPoints(isleSeat(s, seat)!);

// ---------------------------------------------------------------------------------------------

function clone(s: IsleState): IsleState {
  return {
    ...s,
    board: s.board,
    buildings: s.buildings.map((b) => (b ? { ...b } : null)),
    roads: [...s.roads],
    bank: { ...s.bank },
    devDeck: [...s.devDeck],
    order: [...s.order],
    setup: { ...s.setup },
    dice: s.dice ? [s.dice[0], s.dice[1]] : null,
    discards: { ...s.discards },
    stealFrom: [...s.stealFrom],
    offer: s.offer ? { ...s.offer, give: { ...s.offer.give }, get: { ...s.offer.get }, answers: { ...s.offer.answers } } : null,
    events: [...s.events],
    log: s.log.slice(-30),
    players: s.players.map((p) => ({
      ...p,
      pieces: { ...p.pieces },
      stats: { ...p.stats },
      hand: { ...p.hand },
      dev: [...p.dev],
      fresh: [...p.fresh],
    })),
  };
}

type EventBody = IsleEvent extends infer E ? (E extends IsleEvent ? Omit<E, 'seq'> : never) : never;
function push(s: IsleState, e: EventBody) {
  s.seq++;
  s.events = [...s.events, { ...e, seq: s.seq } as IsleEvent].slice(-ISLE_EVENTS);
}

const handText = (h: IsleHand) =>
  ISLE_RES.filter((r) => h[r] > 0)
    .map((r) => ISLE_RES_NAMES[r] + (h[r] > 1 ? '×' + h[r] : ''))
    .join('、') || '无';

function pay(s: IsleState, p: IslePlayer, cost: IsleHand) {
  for (const r of ISLE_RES) {
    p.hand[r] -= cost[r];
    s.bank[r] += cost[r];
  }
}

function updateLongest(s: IsleState) {
  const lens = s.players.map((p) => (p.roadLength = isleRoadLength(s, p.seatIndex)));
  const best = Math.max(...lens);
  const prev = s.longestRoad;
  let next: number | null;
  if (best < 5) next = null;
  else if (prev !== null && isleSeat(s, prev)!.roadLength === best) next = prev;
  else {
    const top = s.players.filter((p) => p.roadLength === best);
    next = top.length === 1 ? top[0].seatIndex : null;
  }
  if (next === prev) return;
  s.longestRoad = next;
  if (next !== null) {
    push(s, { kind: 'award', seat: next, award: 'road', length: best, prev });
    s.log.push(isleSeat(s, next)!.nickname + ' 拿下「最长道路」（' + best + ' 段）');
  } else if (prev !== null) s.log.push('「最长道路」暂时无人持有');
}

function produce(s: IsleState, sum: number) {
  const want: Record<IsleRes, Map<number, number>> = {
    wood: new Map(),
    brick: new Map(),
    cotton: new Map(),
    wheat: new Map(),
    ore: new Map(),
  };
  let blocked: number | null = null;
  for (const h of ISLE_HEXES) {
    if (s.board.numbers[h.id] !== sum) continue;
    if (h.id === s.robber) {
      blocked = h.id;
      continue;
    }
    const res = s.board.terrain[h.id] as IsleRes;
    for (const v of h.vertices) {
      const b = s.buildings[v];
      if (b) want[res].set(b.seat, (want[res].get(b.seat) ?? 0) + (b.kind === 'city' ? 2 : 1));
    }
  }
  const gains = new Map<number, IsleHand>();
  const short: IsleRes[] = [];
  for (const r of ISLE_RES) {
    const total = [...want[r].values()].reduce((a, b) => a + b, 0);
    if (!total) continue;
    let grant = want[r];
    if (total > s.bank[r]) {
      short.push(r);
      // Not enough in the bank: nobody gets any, unless only one player is owed some.
      if (want[r].size > 1 || s.bank[r] === 0) continue;
      grant = new Map([[[...want[r].keys()][0], s.bank[r]]]);
    }
    for (const [seat, n] of grant) {
      const g = gains.get(seat) ?? emptyHand();
      g[r] += n;
      gains.set(seat, g);
      s.bank[r] -= n;
      const p = isleSeat(s, seat)!;
      p.hand[r] += n;
      p.stats.produced += n;
    }
  }
  const list = [...gains].map(([seat, hand]) => ({ seat, hand }));
  push(s, { kind: 'roll', seat: s.current, dice: s.dice!, gains: list, blocked, short });
  for (const g of list) s.log.push(isleSeat(s, g.seat)!.nickname + ' 收获 ' + handText(g.hand));
  if (short.length) s.log.push('银行的' + short.map((r) => ISLE_RES_NAMES[r]).join('、') + '不够分，这次不发');
}

/** Robber placed: steal straight away if only one player can be robbed. */
function afterRobber(s: IsleState, rng: () => number) {
  const victims = new Set<number>();
  for (const v of ISLE_HEXES[s.robber].vertices) {
    const b = s.buildings[v];
    if (b && b.seat !== s.current && handSize(isleSeat(s, b.seat)!.hand) > 0) victims.add(b.seat);
  }
  s.stealFrom = [...victims];
  if (s.stealFrom.length === 0) s.phase = s.resume;
  else if (s.stealFrom.length === 1) steal(s, s.stealFrom[0], rng);
  else s.phase = 'steal';
}

function steal(s: IsleState, from: number, rng: () => number) {
  const thief = isleSeat(s, s.current)!;
  const victim = isleSeat(s, from)!;
  const pool = ISLE_RES.flatMap((r) => Array<IsleRes>(victim.hand[r]).fill(r));
  const res = pool.length ? pool[Math.floor(rng() * pool.length)] : null;
  if (res) {
    victim.hand[res]--;
    thief.hand[res]++;
    thief.stats.stolen++;
  }
  push(s, { kind: 'steal', seat: s.current, from, res });
  s.log.push(thief.nickname + ' 从 ' + victim.nickname + ' 手里抽走 1 张牌');
  s.stealFrom = [];
  s.phase = s.resume;
}

function checkWin(s: IsleState) {
  if (s.phase === 'setup' || s.phase === 'finished') return;
  if (isleTotalPoints(s, s.current) >= s.target) {
    s.phase = 'finished';
    s.winner = s.current;
    s.offer = null;
    s.log.push(isleSeat(s, s.current)!.nickname + ' 拿到 ' + isleTotalPoints(s, s.current) + ' 分，获胜！');
    return;
  }
  if (s.turn > ISLE_TURN_LIMIT) {
    s.phase = 'finished';
    s.winner = [...s.players].sort((a, b) => isleTotalPoints(s, b.seatIndex) - isleTotalPoints(s, a.seatIndex))[0].seatIndex;
    s.log.push('回合数到上限，按分数结束');
  }
}

function validHand(h: unknown): h is IsleHand {
  if (!h || typeof h !== 'object') return false;
  return ISLE_RES.every((r) => Number.isInteger((h as IsleHand)[r]) && (h as IsleHand)[r] >= 0);
}
const cleanHand = (h: IsleHand): IsleHand => {
  const out = emptyHand();
  for (const r of ISLE_RES) out[r] = h[r];
  return out;
};

function endTurn(s: IsleState) {
  const p = isleSeat(s, s.current)!;
  p.dev.push(...p.fresh);
  p.fresh = [];
  s.devPlayed = false;
  s.offer = null;
  s.offersThisTurn = 0;
  s.freeRoads = 0;
  s.dice = null;
  const i = s.order.indexOf(s.current);
  s.current = s.order[(i + 1) % s.order.length];
  s.turn++;
  s.phase = 'roll';
  push(s, { kind: 'turn', seat: s.current, turn: s.turn });
}

export function applyIsle(state: IsleState, seat: number, action: IsleAction, rng = Math.random): IsleState {
  const s = clone(state);
  const p = isleSeat(s, seat);
  if (!p) throw new Error('你不在这局里');
  if (s.phase === 'finished') throw new Error('游戏已经结束');
  const t = action?.type;

  // ---- simultaneous / out-of-turn actions
  if (t === 'discard') {
    const need = s.discards[seat];
    if (s.phase !== 'discard' || !need) throw new Error('现在不用弃牌');
    if (!validHand(action.hand) || handSize(action.hand) !== need || !canAfford(p.hand, action.hand))
      throw new Error('要弃掉 ' + need + ' 张手里有的牌');
    const h = cleanHand(action.hand);
    pay(s, p, h);
    delete s.discards[seat];
    push(s, { kind: 'discard', seat, n: need, hand: h });
    s.log.push(p.nickname + ' 弃掉 ' + need + ' 张牌');
    if (Object.keys(s.discards).length === 0) s.phase = 'robber';
    return s;
  }
  if (t === 'answer') {
    const o = s.offer;
    if (!o || seat === o.from) throw new Error('现在没有给你的交易');
    if (action.accept && !canAfford(p.hand, o.get)) throw new Error('你手里的牌不够');
    o.answers[seat] = !!action.accept;
    return s;
  }

  if (seat !== (s.phase === 'setup' ? setupSeat(s) : s.current)) throw new Error('还没轮到你');

  // ---- setup: settlement + road, snake order
  if (s.phase === 'setup') {
    if (t === 'settle') {
      if (s.setup.vertex !== null) throw new Error('先给刚建的村庄修一条路');
      if (!Number.isInteger(action.vertex) || !ISLE_VERTICES[action.vertex] || !canSettleAt(s, seat, action.vertex, true))
        throw new Error('这里不能建村庄（离别的村庄太近）');
      s.buildings[action.vertex] = { seat, kind: 'settlement' };
      p.pieces.settlement--;
      s.setup.vertex = action.vertex;
      push(s, { kind: 'build', seat, piece: 'settlement', at: action.vertex, free: true });
      s.log.push(p.nickname + ' 建了一座村庄');
      if (s.setup.step >= s.order.length) {
        const gain = emptyHand();
        for (const h of ISLE_VERTICES[action.vertex].hexes) {
          const terr = s.board.terrain[h];
          if (terr !== 'desert' && s.bank[terr] > 0) {
            gain[terr]++;
            s.bank[terr]--;
            p.hand[terr]++;
          }
        }
        push(s, { kind: 'setupGain', seat, hand: gain });
        s.log.push(p.nickname + ' 获得开局资源 ' + handText(gain));
      }
      return s;
    }
    if (t === 'road') {
      if (s.setup.vertex === null) throw new Error('先建村庄');
      if (!Number.isInteger(action.edge) || !ISLE_EDGES[action.edge] || !canRoadAt(s, seat, action.edge, s.setup.vertex))
        throw new Error('道路要连着刚建的村庄');
      s.roads[action.edge] = seat;
      p.pieces.road--;
      push(s, { kind: 'build', seat, piece: 'road', at: action.edge, free: true });
      s.setup = { step: s.setup.step + 1, vertex: null };
      updateLongest(s);
      if (s.setup.step >= s.order.length * 2) {
        s.phase = 'roll';
        s.current = s.order[0];
        s.turn = 1;
        push(s, { kind: 'turn', seat: s.current, turn: 1 });
        s.log.push('开局布置完成，' + isleSeat(s, s.current)!.nickname + ' 先掷骰');
      }
      return s;
    }
    throw new Error('开局只能建村庄和道路');
  }

  // ---- road building card: place the free roads first
  if (s.freeRoads > 0 && roadSpots(s, seat).length === 0) s.freeRoads = 0;
  if (s.freeRoads > 0 && t !== 'road') throw new Error('先把免费的道路修完');

  switch (t) {
    case 'roll': {
      if (s.phase !== 'roll') throw new Error('这回合已经掷过骰子');
      const d: [number, number] = [1 + Math.floor(rng() * 6), 1 + Math.floor(rng() * 6)];
      s.dice = d;
      const sum = d[0] + d[1];
      s.log.push(p.nickname + ' 掷出 ' + sum);
      if (sum === 7) {
        p.stats.rolled7++;
        push(s, { kind: 'roll', seat, dice: d, gains: [], blocked: null, short: [] });
        s.discards = {};
        for (const x of s.players) {
          const n = handSize(x.hand);
          if (n > 7) s.discards[x.seatIndex] = Math.floor(n / 2);
        }
        s.resume = 'main';
        s.phase = Object.keys(s.discards).length ? 'discard' : 'robber';
      } else {
        produce(s, sum);
        s.phase = 'main';
      }
      break;
    }
    case 'robber': {
      if (s.phase !== 'robber') throw new Error('现在不能挪山贼');
      if (!Number.isInteger(action.hex) || !ISLE_HEXES[action.hex] || action.hex === s.robber)
        throw new Error('山贼要挪到另一块地上');
      s.robber = action.hex;
      push(s, { kind: 'robber', seat, hex: action.hex });
      s.log.push(p.nickname + ' 把山贼挪到了新地块');
      afterRobber(s, rng);
      break;
    }
    case 'steal': {
      if (s.phase !== 'steal' || !s.stealFrom.includes(action.seat)) throw new Error('不能抽这位玩家的牌');
      steal(s, action.seat, rng);
      break;
    }
    case 'road': {
      if (s.phase !== 'main' && !(s.freeRoads > 0 && s.phase === 'roll')) throw new Error('现在不能修路');
      if (!Number.isInteger(action.edge) || !ISLE_EDGES[action.edge] || !canRoadAt(s, seat, action.edge))
        throw new Error('道路要接在自己的道路或村庄上');
      if (p.pieces.road <= 0) throw new Error('道路用完了');
      const free = s.freeRoads > 0;
      if (free) s.freeRoads--;
      else {
        if (!canAfford(p.hand, ISLE_COST.road)) throw new Error('修路需要木材和砖块各 1');
        pay(s, p, ISLE_COST.road);
      }
      s.roads[action.edge] = seat;
      p.pieces.road--;
      if (p.pieces.road === 0) s.freeRoads = 0;
      push(s, { kind: 'build', seat, piece: 'road', at: action.edge, free });
      s.log.push(p.nickname + (free ? ' 免费修了一段路' : ' 修了一段路'));
      updateLongest(s);
      break;
    }
    case 'settle': {
      if (s.phase !== 'main') throw new Error('现在不能建村庄');
      if (!Number.isInteger(action.vertex) || !ISLE_VERTICES[action.vertex] || !canSettleAt(s, seat, action.vertex, false))
        throw new Error('村庄要建在自己道路的尽头，且和别的建筑隔开一段路');
      if (p.pieces.settlement <= 0) throw new Error('村庄用完了，先把村庄升级成城镇');
      if (!canAfford(p.hand, ISLE_COST.settlement)) throw new Error('建村庄需要木材、砖块、棉花、小麦各 1');
      pay(s, p, ISLE_COST.settlement);
      s.buildings[action.vertex] = { seat, kind: 'settlement' };
      p.pieces.settlement--;
      push(s, { kind: 'build', seat, piece: 'settlement', at: action.vertex });
      s.log.push(p.nickname + ' 建了一座村庄');
      updateLongest(s);
      break;
    }
    case 'city': {
      if (s.phase !== 'main') throw new Error('现在不能升级城镇');
      if (!Number.isInteger(action.vertex) || !canCityAt(s, seat, action.vertex)) throw new Error('只能把自己的村庄升级成城镇');
      if (p.pieces.city <= 0) throw new Error('城镇用完了');
      if (!canAfford(p.hand, ISLE_COST.city)) throw new Error('升级城镇需要小麦 2、矿石 3');
      pay(s, p, ISLE_COST.city);
      s.buildings[action.vertex] = { seat, kind: 'city' };
      p.pieces.city--;
      p.pieces.settlement++;
      push(s, { kind: 'build', seat, piece: 'city', at: action.vertex });
      s.log.push(p.nickname + ' 把村庄升级成了城镇');
      break;
    }
    case 'buy': {
      if (s.phase !== 'main') throw new Error('现在不能买锦囊');
      if (!s.devDeck.length) throw new Error('锦囊已经卖完了');
      if (!canAfford(p.hand, ISLE_COST.dev)) throw new Error('买锦囊需要棉花、小麦、矿石各 1');
      pay(s, p, ISLE_COST.dev);
      p.fresh.push(s.devDeck.pop()!);
      push(s, { kind: 'buy', seat });
      s.log.push(p.nickname + ' 买了一张锦囊');
      break;
    }
    case 'dev': {
      if (s.phase !== 'main' && s.phase !== 'roll') throw new Error('现在不能打锦囊');
      if (s.devPlayed) throw new Error('每回合只能打一张锦囊');
      const card = action.card;
      const idx = p.dev.indexOf(card);
      if (card === ('point' as string) || idx < 0)
        throw new Error(p.fresh.includes(card) ? '这回合刚买的锦囊要下回合才能用' : '你没有这张锦囊');
      const res = action.res ?? [];
      if (card === 'plenty') {
        if (res.length !== 2 || !res.every((r) => ISLE_RES.includes(r))) throw new Error('丰收要选 2 张资源');
        const need = emptyHand();
        for (const r of res) need[r]++;
        if (!canAfford(s.bank, need)) throw new Error('银行里这种资源不够了');
      }
      if (card === 'monopoly' && (res.length !== 1 || !ISLE_RES.includes(res[0]))) throw new Error('垄断要选一种资源');
      p.dev.splice(idx, 1);
      s.devPlayed = true;
      s.log.push(p.nickname + ' 打出锦囊「' + ISLE_DEV_NAMES[card] + '」');
      if (card === 'knight') {
        p.knights++;
        push(s, { kind: 'dev', seat, card });
        const holder = s.largestArmy === null ? null : isleSeat(s, s.largestArmy)!;
        if (p.knights >= 3 && s.largestArmy !== seat && (!holder || p.knights > holder.knights)) {
          push(s, { kind: 'award', seat, award: 'army', length: p.knights, prev: s.largestArmy });
          s.largestArmy = seat;
          s.log.push(p.nickname + ' 拿下「最强护卫队」（' + p.knights + ' 名护卫）');
        }
        s.resume = s.phase as 'roll' | 'main';
        s.phase = 'robber';
      } else if (card === 'road') {
        s.freeRoads = Math.min(2, p.pieces.road);
        if (roadSpots(s, seat).length === 0) s.freeRoads = 0;
        push(s, { kind: 'dev', seat, card });
      } else if (card === 'plenty') {
        for (const r of res) {
          s.bank[r]--;
          p.hand[r]++;
        }
        push(s, { kind: 'dev', seat, card, res: [...res] });
      } else {
        const r = res[0];
        let taken = 0;
        for (const o of s.players)
          if (o !== p) {
            taken += o.hand[r];
            p.hand[r] += o.hand[r];
            o.hand[r] = 0;
          }
        push(s, { kind: 'dev', seat, card, res: [r], taken });
        s.log.push(p.nickname + ' 收走了所有人的' + ISLE_RES_NAMES[r] + '（' + taken + ' 张）');
      }
      break;
    }
    case 'bank': {
      if (s.phase !== 'main') throw new Error('掷骰之后才能交易');
      const { give, get } = action;
      if (!ISLE_RES.includes(give) || !ISLE_RES.includes(get) || give === get) throw new Error('选一种给出、另一种换回');
      const rate = isleRates(s, seat)[give];
      if (p.hand[give] < rate) throw new Error('需要 ' + rate + ' 张' + ISLE_RES_NAMES[give]);
      if (s.bank[get] < 1) throw new Error('银行没有' + ISLE_RES_NAMES[get] + '了');
      p.hand[give] -= rate;
      s.bank[give] += rate;
      p.hand[get]++;
      s.bank[get]--;
      s.offer = null;
      push(s, { kind: 'bank', seat, give, n: rate, get });
      s.log.push(p.nickname + ' 用 ' + rate + ' 张' + ISLE_RES_NAMES[give] + '换了 1 张' + ISLE_RES_NAMES[get]);
      break;
    }
    case 'offer': {
      if (s.phase !== 'main') throw new Error('掷骰之后才能交易');
      if (!validHand(action.give) || !validHand(action.get)) throw new Error('交易内容不对');
      const give = cleanHand(action.give);
      const get = cleanHand(action.get);
      if (!handSize(give) || !handSize(get)) throw new Error('双方都要至少出 1 张');
      if (ISLE_RES.some((r) => give[r] && get[r])) throw new Error('同一种资源不能既给又要');
      if (!canAfford(p.hand, give)) throw new Error('你手里的牌不够');
      s.offerSeq++;
      s.offersThisTurn++;
      // Players who could not pay anyway decline straight away, so nobody waits on them.
      const answers: Record<number, boolean> = {};
      for (const o of s.players) if (o.seatIndex !== seat && !canAfford(o.hand, get)) answers[o.seatIndex] = false;
      s.offer = { id: s.offerSeq, from: seat, give, get, answers };
      s.log.push(p.nickname + ' 想用 ' + handText(give) + ' 换 ' + handText(get));
      break;
    }
    case 'confirm': {
      const o = s.offer;
      if (!o) throw new Error('没有进行中的交易');
      if (o.answers[action.seat] !== true) throw new Error('这位玩家没有接受');
      const other = isleSeat(s, action.seat)!;
      if (!canAfford(p.hand, o.give) || !canAfford(other.hand, o.get)) {
        o.answers[action.seat] = false;
        throw new Error('手牌已经变了，这笔交易做不成');
      }
      for (const r of ISLE_RES) {
        p.hand[r] += o.get[r] - o.give[r];
        other.hand[r] += o.give[r] - o.get[r];
      }
      p.stats.trades++;
      other.stats.trades++;
      push(s, { kind: 'trade', seat, with: action.seat, give: o.give, get: o.get });
      s.log.push(p.nickname + ' 和 ' + other.nickname + ' 成交：' + handText(o.give) + ' 换 ' + handText(o.get));
      s.offer = null;
      break;
    }
    case 'cancel': {
      s.offer = null;
      break;
    }
    case 'end': {
      if (s.phase !== 'main') throw new Error(s.phase === 'roll' ? '先掷骰子' : '先处理完山贼');
      endTurn(s);
      break;
    }
    default:
      throw new Error('未知操作');
  }
  checkWin(s);
  return s;
}

export function isleActiveSeats(s: IsleState): number[] {
  if (s.phase === 'finished') return [];
  if (s.phase === 'setup') return [setupSeat(s)];
  if (s.phase === 'discard') return Object.keys(s.discards).map(Number);
  if (s.offer) {
    const i = s.order.indexOf(s.current);
    const waiting = [...s.order.slice(i + 1), ...s.order.slice(0, i)].filter((x) => s.offer!.answers[x] === undefined);
    return [...waiting, s.current];
  }
  return [s.current];
}

export function projectIsle(s: IsleState, viewer: number | null): IsleView {
  const me = viewer === null ? undefined : isleSeat(s, viewer);
  const { players, devDeck, events, ...rest } = s;
  const done = s.phase === 'finished';
  return {
    ...rest,
    buildings: s.buildings.map((b) => (b ? { ...b } : null)),
    roads: [...s.roads],
    bank: { ...s.bank },
    discards: { ...s.discards },
    offer: s.offer ? { ...s.offer, give: { ...s.offer.give }, get: { ...s.offer.get }, answers: { ...s.offer.answers } } : null,
    log: [...s.log],
    devLeft: devDeck.length,
    events: events.map((e) => {
      if (e.kind === 'steal' && viewer !== e.seat && viewer !== e.from) return { ...e, res: null };
      if (e.kind === 'discard' && viewer !== e.seat) return { ...e, hand: null };
      return e;
    }),
    players: players.map(({ hand, dev, fresh, ...pub }) => ({
      ...pub,
      pieces: { ...pub.pieces },
      stats: { ...pub.stats },
      handCount: handSize(hand),
      devCount: dev.length + fresh.length,
      points: islePublicPoints(s, pub.seatIndex),
      finalPoints: done ? islePublicPoints(s, pub.seatIndex) + isleHiddenPoints({ dev, fresh }) : null,
    })),
    viewer,
    hand: me ? { ...me.hand } : null,
    dev: me ? [...me.dev] : null,
    fresh: me ? [...me.fresh] : null,
    myPoints: me ? isleTotalPoints(s, me.seatIndex) : null,
  };
}

function legal(s: IsleState, seat: number): IsleAction[] {
  if (!isleActiveSeats(s).includes(seat)) return [];
  const p = isleSeat(s, seat)!;
  if (s.phase === 'setup')
    return s.setup.vertex === null
      ? settleSpots(s, seat, true).map((vertex) => ({ type: 'settle' as const, vertex }))
      : roadSpots(s, seat, s.setup.vertex).map((edge) => ({ type: 'road' as const, edge }));
  if (s.phase === 'discard') return [];
  if (s.offer && seat !== s.current) return [{ type: 'answer', accept: false }, ...(canAfford(p.hand, s.offer.get) ? [{ type: 'answer' as const, accept: true }] : [])];
  if (s.freeRoads > 0) return roadSpots(s, seat).map((edge) => ({ type: 'road' as const, edge }));
  if (s.phase === 'robber') return ISLE_HEXES.filter((h) => h.id !== s.robber).map((h) => ({ type: 'robber' as const, hex: h.id }));
  if (s.phase === 'steal') return s.stealFrom.map((x) => ({ type: 'steal' as const, seat: x }));
  const out: IsleAction[] = [];
  if (s.phase === 'roll') out.push({ type: 'roll' });
  if (!s.devPlayed && p.dev.includes('knight')) out.push({ type: 'dev', card: 'knight' });
  if (s.phase !== 'main') return out;
  out.push({ type: 'end' });
  if (canAfford(p.hand, ISLE_COST.road) && p.pieces.road > 0) for (const edge of roadSpots(s, seat)) out.push({ type: 'road', edge });
  if (canAfford(p.hand, ISLE_COST.settlement) && p.pieces.settlement > 0)
    for (const vertex of settleSpots(s, seat)) out.push({ type: 'settle', vertex });
  if (canAfford(p.hand, ISLE_COST.city) && p.pieces.city > 0)
    s.buildings.forEach((b, vertex) => b?.seat === seat && b.kind === 'settlement' && out.push({ type: 'city', vertex }));
  if (canAfford(p.hand, ISLE_COST.dev) && s.devDeck.length) out.push({ type: 'buy' });
  const rates = isleRates(s, seat);
  for (const give of ISLE_RES)
    if (p.hand[give] >= rates[give]) for (const get of ISLE_RES) if (get !== give && s.bank[get]) out.push({ type: 'bank', give, get });
  return out;
}

export const isleEngine: GameEngine<IsleState, IsleAction, Record<string, never>, IsleView> = {
  gameType: 'isle',
  supportsBotLevels: true,
  getDefaultConfig: () => ({}),
  normalizeConfig: () => ({}),
  createInitialState: (seats, _config, rng) => createIsle(seats, rng),
  projectStateForViewer: projectIsle,
  getCurrentTurnSeat: (s) => (s.phase === 'finished' ? null : s.phase === 'setup' ? setupSeat(s) : s.current),
  getActiveSeats: isleActiveSeats,
  getLegalActions: legal,
  applyAction: (s, seat, action, rng) => {
    const next = applyIsle(s, seat, action, rng);
    return { state: next, finished: next.phase === 'finished' };
  },
  chooseBotAction: (s, seat, rng, level?: BotLevel) =>
    isleActiveSeats(s).includes(seat) ? isleBot(projectIsle(s, seat), level ?? 'normal', rng ?? Math.random) : null,
  extractMatchResult(s) {
    const total = (seat: number) => isleTotalPoints(s, seat);
    const sorted = [...s.players].sort(
      (a, b) => Number(b.seatIndex === s.winner) - Number(a.seatIndex === s.winner) || total(b.seatIndex) - total(a.seatIndex),
    );
    let rank = 1;
    const participants = sorted.map((p, i) => {
      if (i > 0 && (i === 1 || total(sorted[i - 1].seatIndex) !== total(p.seatIndex))) rank = i + 1;
      const mine = s.buildings.filter((b) => b?.seat === p.seatIndex);
      return {
        seatIndex: p.seatIndex,
        userId: p.userId,
        nickname: p.nickname,
        avatarId: p.avatarId,
        isBot: p.isBot,
        rank,
        score: total(p.seatIndex),
        stats: {
          points: total(p.seatIndex),
          settlements: mine.filter((b) => b!.kind === 'settlement').length,
          cities: mine.filter((b) => b!.kind === 'city').length,
          road: p.roadLength,
          knights: p.knights,
          longest: s.longestRoad === p.seatIndex ? 1 : 0,
          army: s.largestArmy === p.seatIndex ? 1 : 0,
          trades: p.stats.trades,
        },
      };
    });
    return { winnerSeatIndex: participants[0].seatIndex, participants };
  },
};
