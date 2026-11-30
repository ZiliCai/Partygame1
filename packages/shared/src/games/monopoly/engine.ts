import { monoGetMap, monoReach } from './maps/index.js';
import { forwardPath, monoPassTolls } from './maps/routes.js';
import type { GameEngine } from '../../engine/types.js';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import {
  MONO_BAIL_COST,
  MONO_BID_STEPS,
  MONO_BOT_DESCRIPTIONS,
  MONO_CLASSIC_MAX_ROUNDS,
  MONO_EVENTS_MAX,
  MONO_LOG_MAX,
} from './board.js';
import {
  monoCalcRent,
  monoCanBuild,
  monoCanMortgage,
  monoCanSellHouse,
  monoCanUnmortgage,
  monoGroupHasHouses,
  monoHouseSellRefund,
  monoLiquidationCapacity,
  monoMortgageValue,
  monoNetWorth,
  monoUnmortgageCost,
} from './rules.js';
import { MONO_STARTING_CASH } from './types.js';
import { monoBot } from './bot.js';
import { monoCongestionFee, monoFestivalMultiplier, monoFogHidesRoutes, monoMetroTargets, monoPortCharge, monoRollFeatures, monoRollRoutes } from './features.js';
import type {
  MonoAction,
  MonoConfig,
  MonoEvent,
  MonoPlayerState,
  MonoState,
  MonoView,
} from './types.js';

function shuffle<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function cloneState(s: MonoState): MonoState {
  return {
    ...s,
    mapId: s.mapId ?? 'quick28',
    pot: s.pot ?? 0,
    auction: s.auction ? { ...s.auction, eligible: [...s.auction.eligible] } : null,
    bank: s.bank ? { ...s.bank } : null,
    config: normalizeMonoConfig({ ...s.config, mapId: s.mapId ?? 'quick28' }),
    lastDice: s.lastDice ? [s.lastDice[0], s.lastDice[1]] : null,
    lastCard: s.lastCard ? { ...s.lastCard } : null,
    tiles: s.tiles.map((t) => ({ ...t })),
    chanceDeck: [...s.chanceDeck],
    fateDeck: [...s.fateDeck],
    debt: s.debt ? { ...s.debt } : null,
    trade: s.trade
      ? {
          ...s.trade,
          giveTiles: [...s.trade.giveTiles],
          wantTiles: [...s.trade.wantTiles],
        }
      : null,
    winners: [...s.winners],
    events: s.events.slice(-MONO_EVENTS_MAX),
    log: s.log.slice(-MONO_LOG_MAX),
    players: s.players.map((p) => ({
      ...p,
      trail: [...(p.trail ?? [])],
      stats: { ...p.stats },
    })),
    feat: s.feat ? {
      ...s.feat,
      festival: s.feat.festival ? { ...s.feat.festival } : null,
      metro: s.feat.metro ? { ...s.feat.metro } : null,
    } : undefined,
  };
}

/** Rolls this round's feature values once; also fills them in for games saved before features existed. */
function syncFeatures(s: MonoState, rng: () => number): void {
  const map = monoGetMap(s.mapId ?? 'quick28');
  if (!map.features || s.phase === 'finished') return;
  const { feat, notes } = monoRollFeatures(map, s.feat, s.round, rng);
  s.feat = feat;
  for (const note of notes) {
    pushLog(s, note.text);
    pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'note', feature: note.feature, text: note.text });
  }
}

function pushEvent(s: MonoState, ev: MonoEvent): void {
  s.events = [...s.events, ev].slice(-MONO_EVENTS_MAX);
}

function pushLog(s: MonoState, line: string): void {
  s.log = [...s.log, line].slice(-MONO_LOG_MAX);
}

function nextSeq(s: MonoState): number {
  s.seq += 1;
  return s.seq;
}

function playerBySeat(s: MonoState, seat: number): MonoPlayerState | undefined {
  return s.players.find((p) => p.seatIndex === seat);
}

export function normalizeMonoConfig(raw: unknown): MonoConfig {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const map = monoGetMap(obj.mapId);
  return {
    mapId: map.id,
    freeParkingPot: obj.freeParkingPot === true,
    fastRounds: typeof obj.fastRounds === 'number' && Number.isInteger(obj.fastRounds) && obj.fastRounds >= 1 && obj.fastRounds <= 120 ? obj.fastRounds : map.defaultFastRounds,
    mode: obj.mode === 'classic' ? 'classic' : 'fast30',
    startingCash: MONO_STARTING_CASH.find(amount => amount === obj.startingCash) ?? 1500,
  };
}

export function createMonopoly(
  seats: RoomSeat[],
  rawConfig?: unknown,
  rng: () => number = Math.random,
): MonoState {
  if (seats.length < 2 || seats.length > 4) {
    throw new Error('地产强手支持 2–4 人');
  }
  const config = normalizeMonoConfig(rawConfig);
  const map = monoGetMap(config.mapId);
  const maxRounds = config.mode === 'fast30' ? config.fastRounds : MONO_CLASSIC_MAX_ROUNDS;

  const players: MonoPlayerState[] = seats.map((seat) => ({
    seatIndex: seat.seatIndex,
    userId: seat.userId,
    nickname: seat.nickname,
    avatarId: seat.avatarId,
    isBot: seat.isBot,
    cash: config.startingCash,
    pos: map.start,
    trail: [],
    inJail: false,
    jailTries: 0,
    bailCards: 0,
    bankrupt: false,
    bankruptOrder: 0,
    stats: {
      rentCollected: 0,
      rentPaid: 0,
      propertiesBought: 0,
      housesBuilt: 0,
      tradesDone: 0,
      jailVisits: 0,
    },
  }));

  const state: MonoState = {
    phase: 'roll',
    mapId: map.id,
    pot: 0,
    auction: null,
    bank: map.houseSupply ? { ...map.houseSupply } : null,
    config,
    round: 1,
    maxRounds,
    turnCount: 1,
    seq: 0,
    currentSeat: players[0].seatIndex,
    doublesStreak: 0,
    extraRollPending: false,
    pendingJailReleaseMove: false,
    tradesThisTurn: 0,
    lastDice: null,
    lastCard: null,
    tiles: map.nodes.map(() => ({ owner: null, houses: 0, mortgaged: false })),
    chanceDeck: shuffle(map.chance.map((c) => c.id), rng),
    fateDeck: shuffle(map.fate.map((c) => c.id), rng),
    debt: null,
    trade: null,
    winners: [],
    events: [],
    log: [
      `开局！每人资金 ${map.currency}${config.startingCash}，${config.mode === 'fast30' ? `速战 · ${maxRounds} 回合` : '经典淘汰赛'}开始`,
    ],
    players,
  };
  syncFeatures(state, rng);
  return state;
}

function activePlayers(s: MonoState): MonoPlayerState[] {
  return s.players.filter((p) => !p.bankrupt);
}

function rankByWorth(s: MonoState): MonoPlayerState[] {
  const map = monoGetMap(s.mapId ?? 'quick28');
  return [...s.players].sort((a, b) => {
    if (a.bankrupt !== b.bankrupt) return a.bankrupt ? 1 : -1;
    if (a.bankrupt && b.bankrupt) return b.bankruptOrder - a.bankruptOrder;
    const wa = monoNetWorth(map, a, s.tiles);
    const wb = monoNetWorth(map, b, s.tiles);
    if (wb !== wa) return wb - wa;
    if (b.cash !== a.cash) return b.cash - a.cash;
    return b.stats.rentCollected - a.stats.rentCollected;
  });
}

function finishGame(s: MonoState, reasonLog: string): void {
  s.phase = 'finished';
  s.debt = null;
  s.trade = null;
  s.extraRollPending = false;
  const map = monoGetMap(s.mapId ?? 'quick28');
  const sorted = rankByWorth(s);
  const top = sorted[0];
  const topWorth = top.bankrupt ? -1 : monoNetWorth(map, top, s.tiles);
  s.winners = sorted
    .filter((p) => !p.bankrupt && monoNetWorth(map, p, s.tiles) === topWorth)
    .map((p) => p.seatIndex);
  if (s.winners.length === 0) s.winners = [top.seatIndex];

  pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'game_end', winners: [...s.winners] });
  pushLog(s, reasonLog);
}

function sendToJail(s: MonoState, actor: MonoPlayerState): void {
  const map = monoGetMap(s.mapId ?? 'quick28');
  actor.pos = map.jail;
  actor.trail = [];
  actor.inJail = true;
  actor.jailTries = 0;
  actor.stats.jailVisits += 1;
  s.doublesStreak = 0;
  s.extraRollPending = false;
  s.phase = 'manage';
  pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'jail', seat: actor.seatIndex, action: 'enter' });
  pushLog(s, `${actor.nickname} 前往暂留区配合检查`);
}

function chargeOrDebt(
  s: MonoState,
  debtor: MonoPlayerState,
  creditorSeat: number | null,
  amount: number,
  reason: string,
  tileForRentEvent?: number,
  toPot = false,
): void {
  const map = monoGetMap(s.mapId);
  if (amount <= 0) {
    s.phase = 'manage';
    return;
  }
  const creditor = creditorSeat !== null ? playerBySeat(s, creditorSeat) ?? null : null;
  if (debtor.cash >= amount) {
    debtor.cash -= amount;
    if (creditor) {
      creditor.cash += amount;
      debtor.stats.rentPaid += amount;
      creditor.stats.rentCollected += amount;
      if (tileForRentEvent !== undefined) {
        pushEvent(s, {
          seq: nextSeq(s),
          round: s.round,
          kind: 'rent',
          from: debtor.seatIndex,
          to: creditor.seatIndex,
          tile: tileForRentEvent,
          amount,
        });
      }
      pushLog(s, `${debtor.nickname} 向 ${creditor.nickname} 支付 ${reason} ${map.currency}${amount}`);
    } else {
      if (toPot && s.config.freeParkingPot) s.pot += amount;
      pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'tax', seat: debtor.seatIndex, amount });
      pushLog(s, `${debtor.nickname} 缴纳 ${reason} ${map.currency}${amount}`);
    }
    s.phase = 'manage';
    return;
  }

  s.debt = {
    debtor: debtor.seatIndex,
    creditor: creditorSeat,
    toPot: toPot && s.config.freeParkingPot,
    amount,
    reason,
  };
  s.phase = 'debt';
  pushLog(
    s,
    `${debtor.nickname} 需支付 ${reason} ${map.currency}${amount}，现金仅 ${map.currency}${debtor.cash}，须变卖房屋或抵押地产筹款`,
  );
}

function settleCardTransfers(s: MonoState, transfers: { from: number; to: number }[], amount: number, reason: string) {
  const map = monoGetMap(s.mapId);
  for (const [i, { from, to }] of transfers.entries()) {
    const payer = playerBySeat(s, from)!;
    const recipient = playerBySeat(s, to)!;
    if (payer.cash < amount) {
      s.debt = { debtor: from, creditor: to, amount, reason, remainingTransfers: transfers.slice(i + 1), cardPayment: true };
      s.phase = 'debt';
      return;
    }
    payer.cash -= amount;
    recipient.cash += amount;
    pushLog(s, `${payer.nickname} 向 ${recipient.nickname} 支付 ${map.currency}${amount}`);
  }
  s.phase = 'manage';
}

function drawDeckCard(s: MonoState, deck: 'chance' | 'fate', rng: () => number) {
  const map = monoGetMap(s.mapId ?? 'quick28');
  const arr = deck === 'chance' ? s.chanceDeck : s.fateDeck;
  if (arr.length === 0) {
    const fresh = (deck === 'chance' ? map.chance : map.fate).map((c) => c.id);
    arr.push(...shuffle(fresh, rng));
  }
  const id = arr.pop()!;
  return map[deck].find(card => card.id === id)!;
}

function walk(s: MonoState, actor: MonoPlayerState, path: number[], collectSalary = true) {
  const map = monoGetMap(s.mapId);
  const from = actor.pos;
  const to = path[path.length - 1] ?? from;
  actor.trail = [...actor.trail, from, ...path.slice(0, -1)].slice(-16);
  actor.pos = to;
  const passedGo = collectSalary && path.some(i => map.banks.includes(i));
  if (passedGo) actor.cash += map.salary;
  return { from, to, path, passedGo };
}

function resolveRoll(s: MonoState, actor: MonoPlayerState, rng: () => number, destination?: number) {
  const map = monoGetMap(s.mapId);
  const [d1, d2] = s.lastDice!;
  const routes = monoRollRoutes(map, s.feat, s.round, actor.pos, d1 + d2);
  if (destination === undefined && routes.length > 1 && monoFogHidesRoutes(map, s.feat)) {
    // Fog: the player cannot see the fork, so the seeded rng picks the road.
    destination = routes[Math.floor(rng() * routes.length)].to;
    pushLog(s, `${actor.nickname} 在雾里看不清岔路，随缘走了一条`);
  }
  if (destination === undefined && routes.length > 1) {
    s.phase = 'route';
    pushLog(s, `${actor.nickname} 掷出 ${d1}+${d2}，请选择落点`);
    return;
  }
  const route = destination === undefined ? routes[0] : routes.find(r => r.to === destination);
  if (!route) throw new Error('请选择本次掷骰可达的落点');
  const step = walk(s, actor, route.path);
  pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'roll', seat: actor.seatIndex, d1, d2, ...step });
  pushLog(s, `${actor.nickname} 掷出 ${d1}+${d2}${'breeze' in route && route.breeze ? '，顺风多行 1 格' : ''}，来到「${map.nodes[route.to].name}」${step.passedGo ? `（领工薪 ${map.currency}${map.salary}）` : ''}`);
  settlePath(s, actor, route.path, rng, 1, undefined, step.from);
}

/** `rollFrom` marks a dice move, the only kind that pays ship fares. */
function settlePath(s: MonoState, actor: MonoPlayerState, path: number[], rng: () => number,
  depth: number, rent?: 'double_station' | 'utility_10', rollFrom?: number) {
  const map = monoGetMap(s.mapId);
  const tolls = monoPassTolls(map, path);
  if (tolls) {
    chargeOrDebt(s, actor, null, tolls, '过江费', undefined, true);
    if (s.debt) {
      s.debt.pendingLanding = { depth, rent };
      return;
    }
  }
  const congestion = rollFrom === undefined ? 0 : monoCongestionFee(map, rollFrom, path);
  if (congestion) {
    chargeOrDebt(s, actor, null, congestion, map.features!.congestion!.name, undefined, true);
    if (s.debt) {
      s.debt.pendingLanding = { depth, rent };
      return;
    }
  }
  const fare = rollFrom === undefined ? null : monoPortCharge(map, s.tiles, actor.seatIndex, rollFrom, path);
  if (fare) {
    const paid = actor.cash >= fare.amount;
    chargeOrDebt(s, actor, fare.owner, fare.amount, `船费（${map.nodes[fare.tile].name}）`);
    if (paid) pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'port_fee', from: actor.seatIndex, to: fare.owner, tile: fare.tile, amount: fare.amount });
    if (s.debt) {
      s.debt.pendingLanding = { depth, rent };
      return;
    }
  }
  resolveTileLanding(s, actor, rng, depth, rent);
}

function resolveTileLanding(
  s: MonoState,
  actor: MonoPlayerState,
  rng: () => number,
  cardDepth: number,
  specialRent?: 'double_station' | 'utility_10',
  rodeMetro = false,
): void {
  const map = monoGetMap(s.mapId ?? 'quick28');
  const def = map.nodes[actor.pos];
  const tileState = s.tiles[actor.pos];

  // Offer the metro before settling the station, so riding replaces this landing.
  if (!rodeMetro && s.feat && map.features?.metro && monoMetroTargets(map, actor.pos).length &&
      actor.cash >= map.features.metro.fare) {
    s.feat.metro = { depth: cardDepth, rent: specialRent };
    s.phase = 'metro';
    pushLog(s, `${actor.nickname} 到达「${def.name}」，可以付 ${map.currency}${map.features.metro.fare} 换乘地铁`);
    return;
  }

  if (def.kind === 'sight') {
    const bonus = map.sightBonus ?? 50;
    actor.cash += bonus;
    pushLog(s, `${actor.nickname} 游览「${def.name}」，领取游览补贴 ${map.currency}${bonus}`);
    s.phase = 'manage';
    return;
  }

  if (def.kind === 'free' && s.config.freeParkingPot && s.pot > 0) {
    actor.cash += s.pot;
    pushLog(s, `${actor.nickname} 在${def.name}领取奖池 ${map.currency}${s.pot}`);
    s.pot = 0;
  }
  if (def.kind === 'go' || def.kind === 'jail' || def.kind === 'free') {
    s.phase = 'manage';
    return;
  }

  if (def.kind === 'gotojail') {
    sendToJail(s, actor);
    return;
  }

  if (def.kind === 'tax') {
    chargeOrDebt(s, actor, null, def.taxAmount!, def.name, undefined, true);
    return;
  }

  if (def.price) {
    if (tileState.owner === null) {
      s.phase = 'buy';
      return;
    }
    if (tileState.owner === actor.seatIndex || tileState.mortgaged) {
      s.phase = 'manage';
      return;
    }
    const dice = s.lastDice ? s.lastDice[0] + s.lastDice[1] : 0;
    const rent = specialRent === 'utility_10' ? dice * 10 :
      Math.round(monoCalcRent(map, s.tiles, actor.pos, dice) * monoFestivalMultiplier(map, s.feat, actor.pos)) *
      (specialRent === 'double_station' ? 2 : 1);
    chargeOrDebt(s, actor, tileState.owner, rent, `地租（${def.name}）`, actor.pos);
    return;
  }

  // Chance or Fate card draw (guard recursive chains with depth limit).
  if ((def.kind === 'chance' || def.kind === 'fate') && cardDepth <= 2) {
    const card = drawDeckCard(s, def.kind, rng);
    s.lastCard = card;
    pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'card', seat: actor.seatIndex, card });
    pushLog(s, `${actor.nickname} 抽到${def.kind === 'chance' ? '机会' : '命运'}卡「${card.title}」：${card.text}`);

    const eff = card.effect;
    if (eff.type === 'cash') {
      if (eff.delta >= 0) {
        actor.cash += eff.delta;
        s.phase = 'manage';
      } else {
        chargeOrDebt(s, actor, null, -eff.delta, card.title, undefined, true);
      }
      return;
    }
    if (eff.type === 'bail_card') {
      actor.bailCards += 1;
      s.phase = 'manage';
      return;
    }
    if (eff.type === 'go_jail') {
      sendToJail(s, actor);
      return;
    }
    if (eff.type === 'move') {
      const { path } = walk(s, actor, forwardPath(map, actor.pos, n => n.index === eff.target), eff.collectGo);
      settlePath(s, actor, path, rng, cardDepth + 1);
      return;
    }
    if (eff.type === 'move_rel') {
      const path = [];
      if (eff.steps > 0) {
        path.push(...walk(s, actor, monoReach(map, actor.pos, eff.steps)[0].path).path);
      } else {
        for (let n = 0; n < -eff.steps; n++) {
          const previous = actor.trail.pop() ?? (map.shape === 'loop' ? map.nodes.find(node => node.next.includes(actor.pos))?.index : undefined);
          if (previous === undefined) break;
          actor.pos = previous;
          path.push(previous);
        }
      }
      settlePath(s, actor, path, rng, cardDepth + 1);
      return;
    }
    if (eff.type === 'nearest_station' || eff.type === 'nearest_utility') {
      const kind = eff.type === 'nearest_station' ? 'station' : 'utility';
      const { path } = walk(s, actor, forwardPath(map, actor.pos, n => n.kind === kind));
      const special = eff.type === 'nearest_utility' ? 'utility_10' : eff.double ? 'double_station' : undefined;
      settlePath(s, actor, path, rng, cardDepth + 1, special);
      return;
    }
    if (eff.type === 'repairs') {
      let cost = 0;
      for (const t of s.tiles) {
        if (t.owner !== actor.seatIndex || t.houses <= 0) continue;
        if (t.houses === 5) cost += eff.hotelCost;
        else cost += t.houses * eff.houseCost;
      }
      if (cost > 0) {
        chargeOrDebt(s, actor, null, cost, card.title);
      } else {
        s.phase = 'manage';
      }
      return;
    }
    if (eff.type === 'pay_each' || (eff.type === 'collect_each' && eff.inFull)) {
      const transfers = activePlayers(s).filter(p => p !== actor).map(other => eff.type === 'pay_each'
        ? { from: actor.seatIndex, to: other.seatIndex }
        : { from: other.seatIndex, to: actor.seatIndex });
      settleCardTransfers(s, transfers, eff.amount, card.title);
      return;
    }
    if (eff.type === 'collect_each') {
      for (const opp of activePlayers(s)) {
        if (opp.seatIndex === actor.seatIndex) continue;
        const pay = Math.min(opp.cash, eff.amount);
        opp.cash -= pay;
        actor.cash += pay;
      }
      s.phase = 'manage';
      return;
    }
  }

  s.phase = 'manage';
}

function advanceNextSeat(s: MonoState): void {
  const alive = activePlayers(s);
  if (alive.length <= 1) {
    const winName = alive[0]?.nickname ?? '';
    finishGame(s, `${winName} 成为城邦唯一强手，获得胜利！`);
    return;
  }

  const prevSeat = s.currentSeat;
  const idx = alive.findIndex((p) => p.seatIndex === prevSeat);
  const next = alive[(idx >= 0 ? idx + 1 : 0) % alive.length];

  if (next.seatIndex <= prevSeat) {
    s.round += 1;
    if (s.round > s.maxRounds) {
      finishGame(s, `第 ${s.maxRounds} 回合结束，按总净资产排名决出胜负！`);
      return;
    }
  }

  s.currentSeat = next.seatIndex;
  s.turnCount += 1;
  s.doublesStreak = 0;
  s.extraRollPending = false;
  s.pendingJailReleaseMove = false;
  s.tradesThisTurn = 0;
  s.phase = 'roll';
}

function advanceAuction(s: MonoState, after: number) {
  const auction = s.auction!;
  auction.eligible = auction.eligible.filter(seat => seat === auction.leader ||
    playerBySeat(s, seat)!.cash >= auction.amount + MONO_BID_STEPS[0]);
  const contenders = auction.eligible.filter(seat => seat !== auction.leader);
  if (contenders.length) {
    auction.bidder = contenders.find(seat => seat > after) ?? contenders[0];
    s.phase = 'auction';
    return;
  }

  const map = monoGetMap(s.mapId);
  const name = map.nodes[auction.tile].name;
  if (auction.leader === null) {
    pushLog(s, `「${name}」流拍，地产留在银行`);
  } else {
    const winner = playerBySeat(s, auction.leader)!;
    winner.cash -= auction.amount;
    winner.stats.propertiesBought++;
    s.tiles[auction.tile].owner = winner.seatIndex;
    pushLog(s, `${winner.nickname} 以 ${map.currency}${auction.amount} 拍下「${name}」`);
  }
  pushEvent(s, { kind: 'auction', seq: nextSeq(s), round: s.round, tile: auction.tile, winner: auction.leader, amount: auction.amount });
  s.auction = null;
  s.phase = 'manage';
}

export function applyMonopoly(
  state: MonoState,
  seat: number,
  action: MonoAction,
  rng: () => number = Math.random,
): MonoState {
  const s = applyMonopolyAction(state, seat, action, rng);
  // A new round may have started during this action; roll its feature values before anyone sees it.
  syncFeatures(s, rng);
  return s;
}

function applyMonopolyAction(
  state: MonoState,
  seat: number,
  action: MonoAction,
  rng: () => number,
): MonoState {
  if (state.phase === 'finished') {
    throw new Error('本局地产强手已经结束');
  }
  const s = cloneState(state);
  syncFeatures(s, rng);
  const map = monoGetMap(s.mapId ?? 'quick28');
  const actor = playerBySeat(s, seat);
  if (!actor) throw new Error('你不在这局里');
  if (actor.bankrupt) throw new Error('你已在本局宣告破产');

  if (s.phase === 'auction' && s.auction) {
    const auction = s.auction;
    if (seat !== auction.bidder) throw new Error('请等待轮到你出价');
    if (action?.type === 'bid') {
      if (!MONO_BID_STEPS.some(step => auction.amount + step === action.amount)) throw new Error(`每次可加价 ${map.currency}10、${map.currency}50 或 ${map.currency}100`);
      if (action.amount > actor.cash) throw new Error('现金不够');
      auction.amount = action.amount;
      auction.leader = seat;
      pushLog(s, `${actor.nickname} 为「${map.nodes[auction.tile].name}」出价 ${map.currency}${action.amount}`);
    } else if (action?.type === 'pass_bid') {
      auction.eligible = auction.eligible.filter(s => s !== seat);
    } else throw new Error('请先出价或放弃本轮拍卖');
    advanceAuction(s, seat);
    return s;
  }

  // Pending trade approval/cancellation can involve the recipient seat.
  if (s.phase === 'trade') {
    if (!s.trade) throw new Error('当前没有待处理的交易');
    if (action?.type === 'cancel_trade') {
      if (seat !== s.trade.fromSeat) throw new Error('只有发起方可以撤回交易');
      const to = playerBySeat(s, s.trade.toSeat);
      pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'trade', from: s.trade.fromSeat, to: s.trade.toSeat, accepted: false });
      pushLog(s, `${actor.nickname} 撤回了向 ${to?.nickname ?? ''} 发出的交易`);
      s.trade = null;
      s.phase = 'manage';
      return s;
    }
    if (action?.type === 'reject_trade') {
      if (seat !== s.trade.toSeat) throw new Error('现在等待对方回应交易');
      const from = playerBySeat(s, s.trade.fromSeat);
      pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'trade', from: s.trade.fromSeat, to: s.trade.toSeat, accepted: false });
      pushLog(s, `${actor.nickname} 婉拒了 ${from?.nickname ?? ''} 的交易请求`);
      s.trade = null;
      s.phase = 'manage';
      return s;
    }
    if (action?.type === 'accept_trade') {
      if (seat !== s.trade.toSeat) throw new Error('现在等待对方回应交易');
      const tr = s.trade;
      const from = playerBySeat(s, tr.fromSeat)!;
      const to = playerBySeat(s, tr.toSeat)!;
      if (from.cash < tr.giveCash || to.cash < tr.wantCash) {
        s.trade = null;
        s.phase = 'manage';
        throw new Error('交易双方资金不足，交易已取消');
      }
      from.cash = from.cash - tr.giveCash + tr.wantCash;
      to.cash = to.cash - tr.wantCash + tr.giveCash;
      for (const tid of tr.giveTiles) {
        if (s.tiles[tid].owner === from.seatIndex) s.tiles[tid].owner = to.seatIndex;
      }
      for (const tid of tr.wantTiles) {
        if (s.tiles[tid].owner === to.seatIndex) s.tiles[tid].owner = from.seatIndex;
      }
      from.stats.tradesDone += 1;
      to.stats.tradesDone += 1;
      pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'trade', from: tr.fromSeat, to: tr.toSeat, accepted: true });
      pushLog(s, `${from.nickname} 与 ${to.nickname} 达成地产交易！`);
      s.trade = null;
      s.phase = 'manage';
      return s;
    }
    throw new Error('请先回应当前交易报价');
  }

  const active = s.debt?.debtor ?? s.currentSeat;
  if (seat !== active) {
    throw new Error(`现在轮到 ${playerBySeat(s, active)?.nickname ?? ''} 行动`);
  }

  if (action?.type === 'choose_route') {
    if (s.phase !== 'route' || !Number.isInteger(action.to)) throw new Error('当前无法选择这个落点');
    resolveRoll(s, actor, rng, action.to);
    return s;
  }

  if (action?.type === 'ride_metro' || action?.type === 'skip_metro') {
    const pending = s.feat?.metro;
    if (s.phase !== 'metro' || !pending || seat !== s.currentSeat) throw new Error('现在不能换乘地铁');
    if (action.type === 'ride_metro') {
      const metro = map.features!.metro!;
      if (!monoMetroTargets(map, actor.pos).includes(action.to)) throw new Error('只能换乘到其他地铁站');
      if (actor.cash < metro.fare) throw new Error('现金不够买地铁票');
      const from = actor.pos;
      actor.cash -= metro.fare;
      actor.trail = [];
      actor.pos = action.to;
      pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'metro', seat, from, to: action.to, fare: metro.fare });
      pushLog(s, `${actor.nickname} 付 ${map.currency}${metro.fare} 坐地铁，从「${map.nodes[from].name}」到「${map.nodes[action.to].name}」`);
    }
    s.feat!.metro = null;
    resolveTileLanding(s, actor, rng, pending.depth, pending.rent, true);
    return s;
  }

  if (action?.type === 'pay_bail') {
    if (s.phase !== 'roll' || !actor.inJail) throw new Error('当前不需要缴纳保释金');
    if (actor.cash < MONO_BAIL_COST) throw new Error(`现金不足 ${map.currency}${MONO_BAIL_COST}，无法保释`);
    actor.cash -= MONO_BAIL_COST;
    actor.inJail = false;
    actor.jailTries = 0;
    pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'jail', seat, action: 'escape' });
    pushLog(s, `${actor.nickname} 缴纳 ${map.currency}${MONO_BAIL_COST} 离开暂留区，现在可以掷骰前进`);
    return s;
  }

  if (action?.type === 'use_card') {
    if (s.phase !== 'roll' || !actor.inJail) throw new Error('当前不需要使用免拘卡');
    if (actor.bailCards < 1) throw new Error('手里没有免拘通行证');
    actor.bailCards -= 1;
    actor.inJail = false;
    actor.jailTries = 0;
    pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'jail', seat, action: 'escape' });
    pushLog(s, `${actor.nickname} 出示免拘通行证离开暂留区`);
    return s;
  }

  if (action?.type === 'roll') {
    if (s.phase !== 'roll') throw new Error('本回合已经掷过骰子了');
    const d1 = Math.floor(rng() * 6) + 1;
    const d2 = Math.floor(rng() * 6) + 1;
    const isDouble = d1 === d2;
    s.lastDice = [d1, d2];

    if (actor.inJail) {
      if (isDouble) {
        actor.inJail = false;
        actor.jailTries = 0;
        s.doublesStreak = 0;
        s.extraRollPending = false;
        pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'jail', seat, action: 'escape' });
        pushLog(s, `${actor.nickname} 掷出对子，离开暂留区`);
        resolveRoll(s, actor, rng);
        return s;
      }
      actor.jailTries += 1;
      if (actor.jailTries >= 3) {
        actor.inJail = false;
        actor.jailTries = 0;
        s.extraRollPending = false;
        if (actor.cash >= MONO_BAIL_COST) {
          actor.cash -= MONO_BAIL_COST;
          pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'jail', seat, action: 'escape' });
          pushLog(s, `${actor.nickname} 缴纳 ${map.currency}${MONO_BAIL_COST} 保释金离开暂留区`);
          resolveRoll(s, actor, rng);
          return s;
        }
        s.pendingJailReleaseMove = true;
        s.debt = { debtor: seat, creditor: null, amount: MONO_BAIL_COST, reason: '暂留期满保释金' };
        s.phase = 'debt';
        pushLog(s, `${actor.nickname} 滞留第 3 回合须缴纳 ${map.currency}${MONO_BAIL_COST} 保释金，现金不足请先筹款`);
        return s;
      }
      pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'jail', seat, action: 'stay' });
      pushLog(s, `${actor.nickname} 掷出 ${d1}+${d2}（第 ${actor.jailTries}/3 次尝试），继续暂留`);
      s.phase = 'manage';
      s.extraRollPending = false;
      return s;
    }

    if (isDouble) {
      s.doublesStreak += 1;
      if (s.doublesStreak >= 3) {
        pushLog(s, `${actor.nickname} 连续 3 次掷出对子 ${d1}+${d2}，直接前往暂留区！`);
        sendToJail(s, actor);
        return s;
      }
      s.extraRollPending = true;
    } else {
      s.doublesStreak = 0;
      s.extraRollPending = false;
    }

    resolveRoll(s, actor, rng);
    return s;
  }

  if (action?.type === 'buy') {
    if (s.phase !== 'buy') throw new Error('现在不在购地选择阶段');
    const def = map.nodes[actor.pos];
    const st = s.tiles[actor.pos];
    if (!def.price || st.owner !== null) throw new Error('这块地产无法购买');
    if (actor.cash < def.price) throw new Error(`现金不足，购入需要 ${map.currency}${def.price}`);
    actor.cash -= def.price;
    st.owner = seat;
    actor.stats.propertiesBought += 1;
    pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'buy', seat, tile: def.index, price: def.price });
    pushLog(s, `${actor.nickname} 花费 ${map.currency}${def.price} 买下「${def.name}」`);
    s.phase = 'manage';
    return s;
  }

  if (action?.type === 'decline_buy') {
    if (s.phase !== 'buy') throw new Error('现在不在购地选择阶段');
    pushLog(s, `${actor.nickname} 放弃原价购入，开始拍卖「${map.nodes[actor.pos].name}」`);
    s.auction = { tile: actor.pos, leader: null, amount: 0, bidder: seat, eligible: activePlayers(s).map(p => p.seatIndex).sort((a, b) => a - b) };
    advanceAuction(s, seat);
    return s;
  }

  if (action?.type === 'build') {
    if (s.phase !== 'roll' && s.phase !== 'manage') throw new Error('当前阶段不能盖房');
    if (!Number.isInteger(action.tile) || action.tile < 0 || action.tile >= map.nodes.length) {
      throw new Error('地块编号不对');
    }
    const err = monoCanBuild(map, s.tiles, actor.cash, seat, action.tile, s.bank);
    if (err) throw new Error(err);
    const def = map.nodes[action.tile];
    actor.cash -= def.buildCost!;
    if (s.bank) {
      if (s.tiles[action.tile].houses === 4) {
        s.bank.hotels--;
        s.bank.houses += 4;
      } else s.bank.houses--;
    }
    s.tiles[action.tile].houses += 1;
    actor.stats.housesBuilt += 1;
    const h = s.tiles[action.tile].houses;
    pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'build', seat, tile: action.tile, houses: h });
    pushLog(s, `${actor.nickname} 在「${def.name}」加盖至 ${h === 5 ? '大酒店' : `${h} 栋小屋`}`);
    return s;
  }

  if (action?.type === 'sell_house') {
    if (s.phase !== 'roll' && s.phase !== 'manage' && s.phase !== 'debt') {
      throw new Error('当前阶段不能拆房变现');
    }
    if (!Number.isInteger(action.tile) || action.tile < 0 || action.tile >= map.nodes.length) {
      throw new Error('地块编号不对');
    }
    const err = monoCanSellHouse(map, s.tiles, seat, action.tile);
    if (err) throw new Error(err);
    const before = s.tiles[action.tile].houses;
    let after = before - 1;
    if (s.bank) {
      if (before === 5) {
        after = Math.min(4, s.bank.houses);
        s.bank.houses -= after;
        s.bank.hotels++;
      } else s.bank.houses++;
    }
    const refund = (before - after) * monoHouseSellRefund(map, action.tile);
    actor.cash += refund;
    s.tiles[action.tile].houses = after;
    pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'build', seat, tile: action.tile, houses: s.tiles[action.tile].houses, sold: true });
    pushLog(s, `${actor.nickname} 拆除「${map.nodes[action.tile].name}」一处房屋，收回 ${map.currency}${refund}`);
    return s;
  }

  if (action?.type === 'mortgage') {
    if (s.phase !== 'roll' && s.phase !== 'manage' && s.phase !== 'debt') {
      throw new Error('当前阶段不能抵押地产');
    }
    if (!Number.isInteger(action.tile) || action.tile < 0 || action.tile >= map.nodes.length) {
      throw new Error('地块编号不对');
    }
    const err = monoCanMortgage(map, s.tiles, seat, action.tile);
    if (err) throw new Error(err);
    const gain = monoMortgageValue(map, action.tile);
    s.tiles[action.tile].mortgaged = true;
    actor.cash += gain;
    pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'mortgage', seat, tile: action.tile, mortgaged: true });
    pushLog(s, `${actor.nickname} 抵押「${map.nodes[action.tile].name}」获得 ${map.currency}${gain}`);
    return s;
  }

  if (action?.type === 'unmortgage') {
    if (s.phase !== 'roll' && s.phase !== 'manage') {
      throw new Error('当前阶段不能赎回地产');
    }
    if (!Number.isInteger(action.tile) || action.tile < 0 || action.tile >= map.nodes.length) {
      throw new Error('地块编号不对');
    }
    const err = monoCanUnmortgage(map, s.tiles, actor.cash, seat, action.tile);
    if (err) throw new Error(err);
    const cost = monoUnmortgageCost(map, action.tile);
    actor.cash -= cost;
    s.tiles[action.tile].mortgaged = false;
    pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'mortgage', seat, tile: action.tile, mortgaged: false });
    pushLog(s, `${actor.nickname} 花费 ${map.currency}${cost} 赎回「${map.nodes[action.tile].name}」`);
    return s;
  }

  if (action?.type === 'pay_debt') {
    if (s.phase !== 'debt' || !s.debt) throw new Error('当前没有待偿欠款');
    if (actor.cash < s.debt.amount) {
      throw new Error(`现金 ${map.currency}${actor.cash} 仍不够偿还 ${map.currency}${s.debt.amount}，请先抵押或拆房，或宣告破产`);
    }
    if (s.debt.toPot) s.pot += s.debt.amount;
    const { creditor, amount, reason, remainingTransfers, cardPayment, pendingLanding } = s.debt;
    actor.cash -= amount;
    if (creditor !== null) {
      const target = playerBySeat(s, creditor);
      if (target) {
        target.cash += amount;
        if (!cardPayment) {
          actor.stats.rentPaid += amount;
          target.stats.rentCollected += amount;
        }
      }
    }
    s.debt = null;
    pushLog(s, `${actor.nickname} 凑齐资金还清 ${reason} ${map.currency}${amount}`);

    if (remainingTransfers) {
      settleCardTransfers(s, remainingTransfers, amount, reason);
      return s;
    }
    if (pendingLanding) {
      resolveTileLanding(s, actor, rng, pendingLanding.depth, pendingLanding.rent);
      return s;
    }
    if (s.pendingJailReleaseMove && s.lastDice) {
      s.pendingJailReleaseMove = false;
      resolveRoll(s, actor, rng);
      return s;
    }

    s.phase = 'manage';
    return s;
  }

  if (action?.type === 'bankrupt') {
    if (s.phase !== 'debt' || !s.debt) throw new Error('仅在资不抵债或无法偿款时可宣告破产');
    const { remainingTransfers, amount, reason } = s.debt;
    const creditorSeat = s.debt.creditor;
    const creditor = creditorSeat !== null ? playerBySeat(s, creditorSeat) ?? null : null;

    // Liquidate all houses on debtor properties at half price before transferring.
    for (let i = 0; i < s.tiles.length; i++) {
      const st = s.tiles[i];
      if (st.owner !== seat) continue;
      if (st.houses > 0) {
        actor.cash += st.houses * monoHouseSellRefund(map, i);
        if (s.bank) {
          if (st.houses === 5) s.bank.hotels++;
          else s.bank.houses += st.houses;
        }
        st.houses = 0;
      }
      if (creditor) {
        st.owner = creditor.seatIndex;
      } else {
        st.owner = null;
        st.mortgaged = false;
      }
    }

    if (creditor && actor.cash > 0) {
      creditor.cash += actor.cash;
      if (!s.debt.cardPayment) creditor.stats.rentCollected += actor.cash;
    }
    if (s.debt.toPot) s.pot += Math.min(actor.cash, s.debt.amount);
    actor.cash = 0;
    actor.bailCards = 0;
    actor.bankrupt = true;
    actor.bankruptOrder = s.players.filter((p) => p.bankrupt).length;
    s.debt = null;
    s.pendingJailReleaseMove = false;

    pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'bankrupt', seat, creditor: creditorSeat });
    pushLog(s, `${actor.nickname} 无力清偿，宣告破产退场！`);

    if (seat !== s.currentSeat && remainingTransfers && activePlayers(s).length > 1) {
      settleCardTransfers(s, remainingTransfers, amount, reason);
    } else {
      advanceNextSeat(s);
    }
    return s;
  }

  if (action?.type === 'offer_trade') {
    if (s.phase !== 'manage') throw new Error('仅在回合整理阶段可以发起交易');
    if (s.tradesThisTurn >= 2) throw new Error('每回合最多发起 2 次交易报价');
    const to = playerBySeat(s, action.toSeat);
    if (!to || to.seatIndex === seat || to.bankrupt) throw new Error('交易对象无效');
    if (!Number.isInteger(action.giveCash) || !Number.isInteger(action.wantCash) || action.giveCash < 0 || action.wantCash < 0) {
      throw new Error('交易金额必须是非负整数');
    }
    if (action.giveCash > actor.cash || action.wantCash > to.cash) {
      throw new Error('交易现金不能超过持有现金');
    }
    const giveTiles = Array.isArray(action.giveTiles) ? [...new Set(action.giveTiles)] : [];
    const wantTiles = Array.isArray(action.wantTiles) ? [...new Set(action.wantTiles)] : [];
    if (giveTiles.length === 0 && wantTiles.length === 0 && action.giveCash === 0 && action.wantCash === 0) {
      throw new Error('交易内容不能为空');
    }
    for (const tid of giveTiles) {
      const def = map.nodes[tid];
      const st = s.tiles[tid];
      if (!def?.price || !st || st.owner !== seat) throw new Error('你并没有全部所选的出让地产');
      if (st.mortgaged) throw new Error('抵押中的地产需先赎回才能交易');
      if (def.group && monoGroupHasHouses(map, s.tiles, def.group)) {
        throw new Error('带房屋的同色街区需先拆房才能交易');
      }
    }
    for (const tid of wantTiles) {
      const def = map.nodes[tid];
      const st = s.tiles[tid];
      if (!def?.price || !st || st.owner !== to.seatIndex) throw new Error('对方并没有全部所选的求购地产');
      if (st.mortgaged) throw new Error('不能交易对方已抵押的地产');
      if (def.group && monoGroupHasHouses(map, s.tiles, def.group)) {
        throw new Error('对方同色街区带有房屋，无法直接交易');
      }
    }

    s.tradesThisTurn += 1;
    s.trade = {
      fromSeat: seat,
      toSeat: to.seatIndex,
      giveCash: action.giveCash,
      wantCash: action.wantCash,
      giveTiles,
      wantTiles,
    };
    s.phase = 'trade';
    pushLog(s, `${actor.nickname} 向 ${to.nickname} 发出地产交易报价`);
    return s;
  }

  if (action?.type === 'end_turn') {
    if (s.phase !== 'manage') throw new Error('当前还有未完成的操作，不能结束回合');
    if (s.extraRollPending && !actor.inJail) {
      s.extraRollPending = false;
      s.phase = 'roll';
      pushLog(s, `${actor.nickname} 之前掷出对子，获得额外掷骰机会！`);
      return s;
    }
    advanceNextSeat(s);
    return s;
  }

  throw new Error('未知操作');
}

export function projectMonopoly(s: MonoState, viewer: number | null): MonoView {
  return {
    phase: s.phase,
    mapId: s.mapId ?? 'quick28',
    pot: s.pot ?? 0,
    auction: s.auction ? { ...s.auction, eligible: [...s.auction.eligible] } : null,
    bank: s.bank ? { ...s.bank } : null,
    config: normalizeMonoConfig({ ...s.config, mapId: s.mapId ?? 'quick28' }),
    round: s.round,
    maxRounds: s.maxRounds,
    turnCount: s.turnCount,
    seq: s.seq,
    currentSeat: s.currentSeat,
    doublesStreak: s.doublesStreak,
    extraRollPending: s.extraRollPending,
    tradesThisTurn: s.tradesThisTurn,
    lastDice: s.lastDice ? [s.lastDice[0], s.lastDice[1]] : null,
    lastCard: s.lastCard ? { ...s.lastCard } : null,
    chanceDeckCount: s.chanceDeck.length,
    fateDeckCount: s.fateDeck.length,
    tiles: s.tiles.map((t) => ({ ...t })),
    debt: s.debt ? { ...s.debt } : null,
    trade: s.trade
      ? {
          ...s.trade,
          giveTiles: [...s.trade.giveTiles],
          wantTiles: [...s.trade.wantTiles],
        }
      : null,
    winners: [...s.winners],
    events: s.events.map((e) => ({ ...e })),
    log: [...s.log],
    players: s.players.map((p) => ({
      ...p,
      trail: [...(p.trail ?? [])],
      stats: { ...p.stats },
    })),
    viewer,
    feat: s.feat ? {
      ...s.feat,
      festival: s.feat.festival ? { ...s.feat.festival } : null,
      metro: s.feat.metro ? { ...s.feat.metro } : null,
    } : null,
  };
}

export function monoActiveSeats(s: MonoState): number[] {
  if (s.phase === 'finished') return [];
  if (s.phase === 'auction' && s.auction) return [s.auction.bidder];
  if (s.phase === 'trade' && s.trade) return [s.trade.toSeat];
  return [s.debt?.debtor ?? s.currentSeat];
}

export function monoLegalActions(s: MonoState, seat: number): MonoAction[] {
  if (s.phase === 'finished') return [];
  if (s.phase === 'auction' && s.auction) {
    const auction = s.auction;
    if (seat !== auction.bidder) return [];
    const cash = playerBySeat(s, seat)!.cash;
    const bids = MONO_BID_STEPS.map(step => auction.amount + step).filter(amount => amount <= cash);
    return [{ type: 'pass_bid' }, ...bids.map(amount => ({ type: 'bid' as const, amount }))];
  }
  if (s.phase === 'trade' && s.trade) {
    if (seat === s.trade.toSeat) return [{ type: 'accept_trade' }, { type: 'reject_trade' }];
    if (seat === s.trade.fromSeat) return [{ type: 'cancel_trade' }];
    return [];
  }
  if (seat !== (s.debt?.debtor ?? s.currentSeat)) return [];
  const map = monoGetMap(s.mapId ?? 'quick28');
  const actor = playerBySeat(s, seat);
  if (!actor || actor.bankrupt) return [];

  if (s.phase === 'route' && s.lastDice) {
    return monoRollRoutes(map, s.feat, s.round, actor.pos, s.lastDice[0] + s.lastDice[1]).map(({ to }) => ({ type: 'choose_route', to }));
  }
  if (s.phase === 'metro') {
    return [{ type: 'skip_metro' }, ...monoMetroTargets(map, actor.pos).map(to => ({ type: 'ride_metro' as const, to }))];
  }

  if (s.phase === 'roll') {
    const out: MonoAction[] = [{ type: 'roll' }];
    if (actor.inJail) {
      if (actor.bailCards > 0) out.push({ type: 'use_card' });
      if (actor.cash >= MONO_BAIL_COST) out.push({ type: 'pay_bail' });
    }
    return out;
  }

  if (s.phase === 'buy') {
    const def = map.nodes[actor.pos];
    const out: MonoAction[] = [{ type: 'decline_buy' }];
    if (def.price && actor.cash >= def.price) out.unshift({ type: 'buy' });
    return out;
  }

  if (s.phase === 'debt' && s.debt) {
    if (actor.cash >= s.debt.amount) return [{ type: 'pay_debt' }];
    const out: MonoAction[] = [];
    for (let i = 0; i < map.nodes.length; i++) {
      if (monoCanSellHouse(map, s.tiles, seat, i) === null) out.push({ type: 'sell_house', tile: i });
      else if (monoCanMortgage(map, s.tiles, seat, i) === null) out.push({ type: 'mortgage', tile: i });
    }
    if (out.length === 0 || monoLiquidationCapacity(map, actor, s.tiles) < s.debt.amount) {
      out.push({ type: 'bankrupt' });
    }
    return out;
  }

  if (s.phase === 'manage') {
    const out: MonoAction[] = [{ type: 'end_turn' }];
    for (let i = 0; i < map.nodes.length; i++) {
      if (monoCanBuild(map, s.tiles, actor.cash, seat, i, s.bank) === null) out.push({ type: 'build', tile: i });
    }
    return out;
  }

  return [];
}

export const monopolyEngine: GameEngine<MonoState, MonoAction, MonoConfig, MonoView> = {
  gameType: 'monopoly',
  supportsBotLevels: true,
  getDefaultConfig: () => normalizeMonoConfig(null),
  normalizeConfig: normalizeMonoConfig,
  createInitialState: (seats, config, rng) => createMonopoly(seats, config, rng),
  projectStateForViewer: projectMonopoly,
  getCurrentTurnSeat: (s) => monoActiveSeats(s)[0] ?? null,
  getActiveSeats: monoActiveSeats,
  getLegalActions: monoLegalActions,
  applyAction: (s, seat, action, rng) => {
    const next = applyMonopoly(s, seat, action, rng);
    return { state: next, finished: next.phase === 'finished' };
  },
  chooseBotAction: (s, seat, rng, level?: BotLevel) =>
    monoActiveSeats(s).includes(seat)
      ? monoBot(projectMonopoly(s, seat), level ?? 'normal', rng ?? Math.random)
      : null,
  extractMatchResult(s) {
    const map = monoGetMap(s.mapId ?? 'quick28');
    const sorted = rankByWorth(s);
    let rank = 1;
    const participants = sorted.map((p, idx) => {
      const worth = p.bankrupt ? 0 : monoNetWorth(map, p, s.tiles);
      if (idx > 0) {
        const prev = sorted[idx - 1];
        const prevWorth = prev.bankrupt ? -1 : monoNetWorth(map, prev, s.tiles);
        const curWorth = p.bankrupt ? -1 : worth;
        if (
          prev.bankrupt !== p.bankrupt ||
          prevWorth !== curWorth ||
          prev.bankruptOrder !== p.bankruptOrder
        ) {
          rank = idx + 1;
        }
      }
      const props = s.tiles.filter((t) => t.owner === p.seatIndex).length;
      return {
        seatIndex: p.seatIndex,
        userId: p.userId,
        nickname: p.nickname,
        avatarId: p.avatarId,
        isBot: p.isBot,
        rank,
        score: worth,
        stats: {
          ['rent' + map.currency]: p.stats.rentCollected,
          worth,
          cash: p.cash,
          props,
          rentCollected: p.stats.rentCollected,
          housesBuilt: p.stats.housesBuilt,
          bankrupt: p.bankrupt ? 1 : 0,
        },
      };
    });
    return {
      winnerSeatIndex: participants[0].seatIndex,
      participants,
    };
  },
};

export { MONO_BOT_DESCRIPTIONS };
