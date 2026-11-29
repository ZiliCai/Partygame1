import type { GameEngine } from '../../engine/types.js';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import {
  MONO_BAIL_COST,
  MONO_BOARD_SIZE,
  MONO_BOT_DESCRIPTIONS,
  MONO_CARD_BY_ID,
  MONO_CHANCE_CARDS,
  MONO_CLASSIC_MAX_ROUNDS,
  MONO_EVENTS_MAX,
  MONO_FAST_ROUNDS,
  MONO_FATE_CARDS,
  MONO_GO_SALARY,
  MONO_LOG_MAX,
  MONO_TILES,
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
import { monoBot } from './bot.js';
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
    config: { ...s.config },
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
    events: s.events.slice(-MONO_EVENTS_MAX).map((e) => ({ ...e })),
    log: s.log.slice(-MONO_LOG_MAX),
    players: s.players.map((p) => ({
      ...p,
      stats: { ...p.stats },
    })),
  };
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
  return {
    mode: obj.mode === 'classic' ? 'classic' : 'fast30',
    startingCash: obj.startingCash === 2000 ? 2000 : 1500,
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
  const maxRounds = config.mode === 'fast30' ? MONO_FAST_ROUNDS : MONO_CLASSIC_MAX_ROUNDS;

  const players: MonoPlayerState[] = seats.map((seat) => ({
    seatIndex: seat.seatIndex,
    userId: seat.userId,
    nickname: seat.nickname,
    avatarId: seat.avatarId,
    isBot: seat.isBot,
    cash: config.startingCash,
    pos: 0,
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

  return {
    phase: 'roll',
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
    tiles: MONO_TILES.map(() => ({ owner: null, houses: 0, mortgaged: false })),
    chanceDeck: shuffle(MONO_CHANCE_CARDS.map((c) => c.id), rng),
    fateDeck: shuffle(MONO_FATE_CARDS.map((c) => c.id), rng),
    debt: null,
    trade: null,
    winners: [],
    events: [],
    log: [
      `开局！每人资金 $${config.startingCash}，${config.mode === 'fast30' ? '30 回合快局' : '经典淘汰赛'}开始`,
    ],
    players,
  };
}

function activePlayers(s: MonoState): MonoPlayerState[] {
  return s.players.filter((p) => !p.bankrupt);
}

function rankByWorth(s: MonoState): MonoPlayerState[] {
  return [...s.players].sort((a, b) => {
    if (a.bankrupt !== b.bankrupt) return a.bankrupt ? 1 : -1;
    if (a.bankrupt && b.bankrupt) return b.bankruptOrder - a.bankruptOrder;
    const wa = monoNetWorth(a, s.tiles);
    const wb = monoNetWorth(b, s.tiles);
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
  const sorted = rankByWorth(s);
  const top = sorted[0];
  const topWorth = top.bankrupt ? -1 : monoNetWorth(top, s.tiles);
  s.winners = sorted
    .filter((p) => !p.bankrupt && monoNetWorth(p, s.tiles) === topWorth)
    .map((p) => p.seatIndex);
  if (s.winners.length === 0) s.winners = [top.seatIndex];

  pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'game_end', winners: [...s.winners] });
  pushLog(s, reasonLog);
}

function sendToJail(s: MonoState, actor: MonoPlayerState): void {
  actor.pos = 7;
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
): void {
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
      pushLog(s, `${debtor.nickname} 向 ${creditor.nickname} 支付 ${reason} $${amount}`);
    } else {
      pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'tax', seat: debtor.seatIndex, amount });
      pushLog(s, `${debtor.nickname} 缴纳 ${reason} $${amount}`);
    }
    s.phase = 'manage';
    return;
  }

  s.debt = {
    debtor: debtor.seatIndex,
    creditor: creditorSeat,
    amount,
    reason,
  };
  s.phase = 'debt';
  pushLog(
    s,
    `${debtor.nickname} 需支付 ${reason} $${amount}，现金仅 $${debtor.cash}，须变卖房屋或抵押地产筹款`,
  );
}

function drawDeckCard(s: MonoState, deck: 'chance' | 'fate', rng: () => number) {
  const arr = deck === 'chance' ? s.chanceDeck : s.fateDeck;
  if (arr.length === 0) {
    const fresh = (deck === 'chance' ? MONO_CHANCE_CARDS : MONO_FATE_CARDS).map((c) => c.id);
    arr.push(...shuffle(fresh, rng));
  }
  const id = arr.pop()!;
  return MONO_CARD_BY_ID.get(id)!;
}

function moveRelativeOrTarget(
  s: MonoState,
  actor: MonoPlayerState,
  targetPos: number,
  collectGo: boolean,
  rng: () => number,
): void {
  const passedGo = collectGo && (targetPos <= actor.pos || targetPos === 0);
  actor.pos = targetPos;
  if (passedGo) {
    actor.cash += MONO_GO_SALARY;
    pushLog(s, `${actor.nickname} 经过或停在起点，领取工薪 $${MONO_GO_SALARY}`);
  }
  resolveTileLanding(s, actor, rng, 1);
}

function resolveTileLanding(
  s: MonoState,
  actor: MonoPlayerState,
  rng: () => number,
  cardDepth: number,
): void {
  const def = MONO_TILES[actor.pos];
  const tileState = s.tiles[actor.pos];

  if (def.kind === 'go' || def.kind === 'jail' || def.kind === 'free') {
    s.phase = 'manage';
    return;
  }

  if (def.kind === 'gotojail') {
    sendToJail(s, actor);
    return;
  }

  if (def.kind === 'tax') {
    chargeOrDebt(s, actor, null, def.taxAmount ?? 120, def.name);
    return;
  }

  if (def.kind === 'property' || def.kind === 'station') {
    if (tileState.owner === null) {
      s.phase = 'buy';
      return;
    }
    if (tileState.owner === actor.seatIndex || tileState.mortgaged) {
      s.phase = 'manage';
      return;
    }
    const rent = monoCalcRent(s.tiles, actor.pos);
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
        chargeOrDebt(s, actor, null, -eff.delta, card.title);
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
      moveRelativeOrTarget(s, actor, eff.target, eff.collectGo, rng);
      return;
    }
    if (eff.type === 'move_rel') {
      if (eff.steps > 0) {
        const raw = actor.pos + eff.steps;
        const nextPos = raw % MONO_BOARD_SIZE;
        if (raw >= MONO_BOARD_SIZE) {
          actor.cash += MONO_GO_SALARY;
          pushLog(s, `${actor.nickname} 经过起点领取工薪 $${MONO_GO_SALARY}`);
        }
        actor.pos = nextPos;
      } else {
        actor.pos = (actor.pos + eff.steps + MONO_BOARD_SIZE) % MONO_BOARD_SIZE;
      }
      resolveTileLanding(s, actor, rng, cardDepth + 1);
      return;
    }
    if (eff.type === 'nearest_station') {
      const stations = [3, 10, 17, 24];
      const nextStation = stations.find((idx) => idx > actor.pos) ?? stations[0];
      moveRelativeOrTarget(s, actor, nextStation, true, rng);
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

export function applyMonopoly(
  state: MonoState,
  seat: number,
  action: MonoAction,
  rng: () => number = Math.random,
): MonoState {
  if (state.phase === 'finished') {
    throw new Error('本局地产强手已经结束');
  }
  const s = cloneState(state);
  const actor = playerBySeat(s, seat);
  if (!actor) throw new Error('你不在这局里');
  if (actor.bankrupt) throw new Error('你已在本局宣告破产');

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

  if (seat !== s.currentSeat) {
    throw new Error(`现在轮到 ${playerBySeat(s, s.currentSeat)?.nickname ?? ''} 行动`);
  }

  if (action?.type === 'pay_bail') {
    if (s.phase !== 'roll' || !actor.inJail) throw new Error('当前不需要缴纳保释金');
    if (actor.cash < MONO_BAIL_COST) throw new Error(`现金不足 $${MONO_BAIL_COST}，无法保释`);
    actor.cash -= MONO_BAIL_COST;
    actor.inJail = false;
    actor.jailTries = 0;
    pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'jail', seat, action: 'escape' });
    pushLog(s, `${actor.nickname} 缴纳 $${MONO_BAIL_COST} 离开暂留区，现在可以掷骰前进`);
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
    const sum = d1 + d2;
    const isDouble = d1 === d2;
    s.lastDice = [d1, d2];

    if (actor.inJail) {
      if (isDouble) {
        actor.inJail = false;
        actor.jailTries = 0;
        s.doublesStreak = 0;
        s.extraRollPending = false;
        const from = actor.pos;
        const raw = from + sum;
        const to = raw % MONO_BOARD_SIZE;
        const passedGo = raw >= MONO_BOARD_SIZE;
        actor.pos = to;
        if (passedGo) actor.cash += MONO_GO_SALARY;
        pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'jail', seat, action: 'escape' });
        pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'roll', seat, d1, d2, from, to, passedGo });
        pushLog(s, `${actor.nickname} 掷出对子 ${d1}+${d2} 脱离暂留区，前进至「${MONO_TILES[to].name}」`);
        resolveTileLanding(s, actor, rng, 1);
        return s;
      }
      actor.jailTries += 1;
      if (actor.jailTries >= 3) {
        actor.inJail = false;
        actor.jailTries = 0;
        s.extraRollPending = false;
        if (actor.cash >= MONO_BAIL_COST) {
          actor.cash -= MONO_BAIL_COST;
          const from = actor.pos;
          const raw = from + sum;
          const to = raw % MONO_BOARD_SIZE;
          const passedGo = raw >= MONO_BOARD_SIZE;
          actor.pos = to;
          if (passedGo) actor.cash += MONO_GO_SALARY;
          pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'jail', seat, action: 'escape' });
          pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'roll', seat, d1, d2, from, to, passedGo });
          pushLog(s, `${actor.nickname} 滞留第 3 回合缴金 $${MONO_BAIL_COST} 离开，掷出 ${d1}+${d2} 前进至「${MONO_TILES[to].name}」`);
          resolveTileLanding(s, actor, rng, 1);
          return s;
        }
        s.pendingJailReleaseMove = true;
        s.debt = { debtor: seat, creditor: null, amount: MONO_BAIL_COST, reason: '暂留期满保释金' };
        s.phase = 'debt';
        pushLog(s, `${actor.nickname} 滞留第 3 回合须缴纳 $${MONO_BAIL_COST} 保释金，现金不足请先筹款`);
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

    const from = actor.pos;
    const raw = from + sum;
    const to = raw % MONO_BOARD_SIZE;
    const passedGo = raw >= MONO_BOARD_SIZE;
    actor.pos = to;
    if (passedGo) {
      actor.cash += MONO_GO_SALARY;
    }
    pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'roll', seat, d1, d2, from, to, passedGo });
    pushLog(
      s,
      `${actor.nickname} 掷出 ${d1}+${d2}${isDouble ? '（对子！）' : ''}，来到「${MONO_TILES[to].name}」${passedGo ? `（领工薪 $${MONO_GO_SALARY}）` : ''}`,
    );
    resolveTileLanding(s, actor, rng, 1);
    return s;
  }

  if (action?.type === 'buy') {
    if (s.phase !== 'buy') throw new Error('现在不在购地选择阶段');
    const def = MONO_TILES[actor.pos];
    const st = s.tiles[actor.pos];
    if (!def.price || st.owner !== null) throw new Error('这块地产无法购买');
    if (actor.cash < def.price) throw new Error(`现金不足，购入需要 $${def.price}`);
    actor.cash -= def.price;
    st.owner = seat;
    actor.stats.propertiesBought += 1;
    pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'buy', seat, tile: def.index, price: def.price });
    pushLog(s, `${actor.nickname} 花费 $${def.price} 买下「${def.name}」`);
    s.phase = 'manage';
    return s;
  }

  if (action?.type === 'decline_buy') {
    if (s.phase !== 'buy') throw new Error('现在不在购地选择阶段');
    pushLog(s, `${actor.nickname} 放弃购入「${MONO_TILES[actor.pos].name}」`);
    s.phase = 'manage';
    return s;
  }

  if (action?.type === 'build') {
    if (s.phase !== 'roll' && s.phase !== 'manage') throw new Error('当前阶段不能盖房');
    if (!Number.isInteger(action.tile) || action.tile < 0 || action.tile >= MONO_BOARD_SIZE) {
      throw new Error('地块编号不对');
    }
    const err = monoCanBuild(s.tiles, actor.cash, seat, action.tile);
    if (err) throw new Error(err);
    const def = MONO_TILES[action.tile];
    actor.cash -= def.buildCost!;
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
    if (!Number.isInteger(action.tile) || action.tile < 0 || action.tile >= MONO_BOARD_SIZE) {
      throw new Error('地块编号不对');
    }
    const err = monoCanSellHouse(s.tiles, seat, action.tile);
    if (err) throw new Error(err);
    const refund = monoHouseSellRefund(action.tile);
    actor.cash += refund;
    s.tiles[action.tile].houses -= 1;
    pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'build', seat, tile: action.tile, houses: s.tiles[action.tile].houses, sold: true });
    pushLog(s, `${actor.nickname} 拆除「${MONO_TILES[action.tile].name}」一处房屋，收回 $${refund}`);
    return s;
  }

  if (action?.type === 'mortgage') {
    if (s.phase !== 'roll' && s.phase !== 'manage' && s.phase !== 'debt') {
      throw new Error('当前阶段不能抵押地产');
    }
    if (!Number.isInteger(action.tile) || action.tile < 0 || action.tile >= MONO_BOARD_SIZE) {
      throw new Error('地块编号不对');
    }
    const err = monoCanMortgage(s.tiles, seat, action.tile);
    if (err) throw new Error(err);
    const gain = monoMortgageValue(action.tile);
    s.tiles[action.tile].mortgaged = true;
    actor.cash += gain;
    pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'mortgage', seat, tile: action.tile, mortgaged: true });
    pushLog(s, `${actor.nickname} 抵押「${MONO_TILES[action.tile].name}」获得 $${gain}`);
    return s;
  }

  if (action?.type === 'unmortgage') {
    if (s.phase !== 'roll' && s.phase !== 'manage') {
      throw new Error('当前阶段不能赎回地产');
    }
    if (!Number.isInteger(action.tile) || action.tile < 0 || action.tile >= MONO_BOARD_SIZE) {
      throw new Error('地块编号不对');
    }
    const err = monoCanUnmortgage(s.tiles, actor.cash, seat, action.tile);
    if (err) throw new Error(err);
    const cost = monoUnmortgageCost(action.tile);
    actor.cash -= cost;
    s.tiles[action.tile].mortgaged = false;
    pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'mortgage', seat, tile: action.tile, mortgaged: false });
    pushLog(s, `${actor.nickname} 花费 $${cost} 赎回「${MONO_TILES[action.tile].name}」`);
    return s;
  }

  if (action?.type === 'pay_debt') {
    if (s.phase !== 'debt' || !s.debt) throw new Error('当前没有待偿欠款');
    if (actor.cash < s.debt.amount) {
      throw new Error(`现金 $${actor.cash} 仍不够偿还 $${s.debt.amount}，请先抵押或拆房，或宣告破产`);
    }
    const { creditor, amount, reason } = s.debt;
    actor.cash -= amount;
    if (creditor !== null) {
      const target = playerBySeat(s, creditor);
      if (target) {
        target.cash += amount;
        actor.stats.rentPaid += amount;
        target.stats.rentCollected += amount;
      }
    }
    s.debt = null;
    pushLog(s, `${actor.nickname} 凑齐资金还清 ${reason} $${amount}`);

    if (s.pendingJailReleaseMove && s.lastDice) {
      s.pendingJailReleaseMove = false;
      const sum = s.lastDice[0] + s.lastDice[1];
      const raw = actor.pos + sum;
      const to = raw % MONO_BOARD_SIZE;
      const passedGo = raw >= MONO_BOARD_SIZE;
      actor.pos = to;
      if (passedGo) actor.cash += MONO_GO_SALARY;
      resolveTileLanding(s, actor, rng, 1);
      return s;
    }

    s.phase = 'manage';
    return s;
  }

  if (action?.type === 'bankrupt') {
    if (s.phase !== 'debt' || !s.debt) throw new Error('仅在资不抵债或无法偿款时可宣告破产');
    const creditorSeat = s.debt.creditor;
    const creditor = creditorSeat !== null ? playerBySeat(s, creditorSeat) ?? null : null;

    // Liquidate all houses on debtor properties at half price before transferring.
    for (let i = 0; i < s.tiles.length; i++) {
      const st = s.tiles[i];
      if (st.owner !== seat) continue;
      if (st.houses > 0) {
        actor.cash += st.houses * monoHouseSellRefund(i);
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
      creditor.stats.rentCollected += actor.cash;
    }
    actor.cash = 0;
    actor.bailCards = 0;
    actor.bankrupt = true;
    actor.bankruptOrder = s.players.filter((p) => p.bankrupt).length;
    s.debt = null;
    s.pendingJailReleaseMove = false;

    pushEvent(s, { seq: nextSeq(s), round: s.round, kind: 'bankrupt', seat, creditor: creditorSeat });
    pushLog(s, `${actor.nickname} 无力清偿，宣告破产退场！`);

    advanceNextSeat(s);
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
      const def = MONO_TILES[tid];
      const st = s.tiles[tid];
      if (!def || !st || st.owner !== seat) throw new Error('你并没有全部所选的出让地产');
      if (st.mortgaged) throw new Error('抵押中的地产需先赎回才能交易');
      if (def.group && monoGroupHasHouses(s.tiles, def.group)) {
        throw new Error('带房屋的同色街区需先拆房才能交易');
      }
    }
    for (const tid of wantTiles) {
      const def = MONO_TILES[tid];
      const st = s.tiles[tid];
      if (!def || !st || st.owner !== to.seatIndex) throw new Error('对方并没有全部所选的求购地产');
      if (st.mortgaged) throw new Error('不能交易对方已抵押的地产');
      if (def.group && monoGroupHasHouses(s.tiles, def.group)) {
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
    config: { ...s.config },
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
      stats: { ...p.stats },
    })),
    viewer,
  };
}

export function monoActiveSeats(s: MonoState): number[] {
  if (s.phase === 'finished') return [];
  if (s.phase === 'trade' && s.trade) return [s.trade.toSeat];
  return [s.currentSeat];
}

export function monoLegalActions(s: MonoState, seat: number): MonoAction[] {
  if (s.phase === 'finished') return [];
  if (s.phase === 'trade' && s.trade) {
    if (seat === s.trade.toSeat) return [{ type: 'accept_trade' }, { type: 'reject_trade' }];
    if (seat === s.trade.fromSeat) return [{ type: 'cancel_trade' }];
    return [];
  }
  if (seat !== s.currentSeat) return [];
  const actor = playerBySeat(s, seat);
  if (!actor || actor.bankrupt) return [];

  if (s.phase === 'roll') {
    const out: MonoAction[] = [{ type: 'roll' }];
    if (actor.inJail) {
      if (actor.bailCards > 0) out.push({ type: 'use_card' });
      if (actor.cash >= MONO_BAIL_COST) out.push({ type: 'pay_bail' });
    }
    return out;
  }

  if (s.phase === 'buy') {
    const def = MONO_TILES[actor.pos];
    const out: MonoAction[] = [{ type: 'decline_buy' }];
    if (def.price && actor.cash >= def.price) out.unshift({ type: 'buy' });
    return out;
  }

  if (s.phase === 'debt' && s.debt) {
    if (actor.cash >= s.debt.amount) return [{ type: 'pay_debt' }];
    const out: MonoAction[] = [];
    for (let i = 0; i < MONO_BOARD_SIZE; i++) {
      if (monoCanSellHouse(s.tiles, seat, i) === null) out.push({ type: 'sell_house', tile: i });
      else if (monoCanMortgage(s.tiles, seat, i) === null) out.push({ type: 'mortgage', tile: i });
    }
    if (out.length === 0 || monoLiquidationCapacity(actor, s.tiles) < s.debt.amount) {
      out.push({ type: 'bankrupt' });
    }
    return out;
  }

  if (s.phase === 'manage') {
    const out: MonoAction[] = [{ type: 'end_turn' }];
    for (let i = 0; i < MONO_BOARD_SIZE; i++) {
      if (monoCanBuild(s.tiles, actor.cash, seat, i) === null) out.push({ type: 'build', tile: i });
    }
    return out;
  }

  return [];
}

export const monopolyEngine: GameEngine<MonoState, MonoAction, MonoConfig, MonoView> = {
  gameType: 'monopoly',
  supportsBotLevels: true,
  getDefaultConfig: () => ({ mode: 'fast30', startingCash: 1500 }),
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
    const sorted = rankByWorth(s);
    let rank = 1;
    const participants = sorted.map((p, idx) => {
      const worth = p.bankrupt ? 0 : monoNetWorth(p, s.tiles);
      if (idx > 0) {
        const prev = sorted[idx - 1];
        const prevWorth = prev.bankrupt ? -1 : monoNetWorth(prev, s.tiles);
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
