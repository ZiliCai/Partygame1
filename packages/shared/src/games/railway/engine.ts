import type { GameEngine } from '../../engine/types.js';
import type { RoomSeat } from '../../types/common.js';
import { RAIL_COLORS, RAIL_POINTS, RAIL_ROUTES, RAIL_TICKETS, type RailCard } from './data.js';
import { railBot } from './bot.js';
import { railActions, railLongest, railTicketStatus, RAIL_TURN_LIMIT } from './rules.js';
import type { RailAction, RailHand, RailwayState, RailwayView } from './types.js';

function shuffle<T>(cards: T[], rng: () => number) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

function draw(s: RailwayState, rng: () => number) {
  if (!s.deck.length) s.deck = shuffle(s.discard.splice(0), rng);
  return s.deck.pop();
}

function refill(s: RailwayState, rng: () => number) {
  for (let redraw = 0; ; redraw++) {
    while (s.market.length < 5) {
      const card = draw(s, rng);
      if (!card) break;
      s.market.push(card);
    }
    if (s.market.filter((c) => c === 'loco').length < 3) return;
    s.discard.push(...s.market.splice(0));
    const pool = [...s.deck, ...s.discard];
    const ordinary = pool.filter((c) => c !== 'loco').length;
    if (ordinary < Math.min(5, pool.length) - 2) return; // Blind draws until a viable display returns.
    if (redraw >= 12) {
      // Even a pathological RNG must terminate. Sample a viable display from the full supply.
      s.deck = shuffle(pool, rng);
      s.discard = [];
      let locos = 0;
      for (let i = s.deck.length - 1; i >= 0 && s.market.length < 5; i--) {
        if (s.deck[i] === 'loco' && locos === 2) continue;
        if (s.deck[i] === 'loco') locos++;
        s.market.push(s.deck.splice(i, 1)[0]);
      }
      return;
    }
  }
}

export function createRailway(seats: RoomSeat[], rng = Math.random): RailwayState {
  if (seats.length < 2 || seats.length > 5) throw new Error('神州铁路支持 2–5 人');
  const deck: RailCard[] = RAIL_COLORS.flatMap((c) => Array<RailCard>(12).fill(c));
  deck.push(...Array<RailCard>(14).fill('loco'));
  shuffle(deck, rng);
  const ticketDeck = shuffle(
    RAIL_TICKETS.map((t) => t.id),
    rng,
  );
  const players = seats.map(({ seatIndex, userId, nickname, avatarId, isBot }) => {
    const hand: RailHand = {
      red: 0,
      blue: 0,
      green: 0,
      yellow: 0,
      purple: 0,
      orange: 0,
      white: 0,
      black: 0,
      loco: 0,
    };
    for (let i = 0; i < 4; i++) hand[deck.pop()!]++;
    return {
      seatIndex,
      userId,
      nickname,
      avatarId,
      isBot,
      trains: 45,
      points: 0,
      hand,
      offer: ticketDeck.splice(0, 3),
      tickets: [] as number[],
      final: null,
    };
  });
  const state: RailwayState = {
    players,
    deck,
    ticketDeck,
    discard: [],
    passes: 0,
    phase: 'setup',
    active: players[0].seatIndex,
    turns: 0,
    remainingTurns: null,
    endReason: null,
    owners: RAIL_ROUTES.map(() => null),
    market: [],
    log: [],
  };
  refill(state, rng);
  return state;
}

export function projectRailway(s: RailwayState, viewer: number | null): RailwayView {
  const me = s.players.find((p) => p.seatIndex === viewer);
  return {
    phase: s.phase,
    active: s.active,
    turns: s.turns,
    remainingTurns: s.remainingTurns,
    endReason: s.endReason,
    market: [...s.market],
    log: [...s.log],
    owners: [...s.owners],
    viewer,
    hand: me ? { ...me.hand } : null,
    offer: me ? [...me.offer] : [],
    supply: s.deck.length + s.discard.length,
    ticketsLeft: s.ticketDeck.length,
    players: s.players.map(({ hand, offer: _offer, tickets, ...publicPlayer }) => ({
      ...publicPlayer,
      handCount: Object.values(hand).reduce((a, b) => a + b, 0),
      ticketCount: tickets.length,
      ...(publicPlayer.seatIndex === viewer || s.phase === 'finished'
        ? { tickets: railTicketStatus(s.owners, publicPlayer.seatIndex, tickets) }
        : {}),
    })),
  };
}

function finish(s: RailwayState, reason: RailwayState['endReason']) {
  s.phase = 'finished';
  s.endReason = reason;
  for (const p of s.players) {
    const tickets = railTicketStatus(s.owners, p.seatIndex, p.tickets);
    const ticketPoints = tickets.reduce((n, t) => n + (t.done ? 1 : -1) * RAIL_TICKETS[t.id].points, 0);
    const trail = railLongest(RAIL_ROUTES.filter((r) => s.owners[r.id] === p.seatIndex));
    p.final = {
      ...trail,
      completed: tickets.filter((t) => t.done).length,
      ticketPoints,
      bonus: 0,
      total: p.points + ticketPoints,
    };
  }
  const longest = Math.max(...s.players.map((p) => p.final!.longest));
  for (const p of s.players) {
    if (longest > 0 && p.final!.longest === longest) {
      p.final!.bonus = 10;
      p.final!.total += 10;
    }
  }
}

function endTurn(s: RailwayState) {
  const idx = s.players.findIndex((p) => p.seatIndex === s.active);
  s.turns++;
  if (s.remainingTurns !== null) {
    if (--s.remainingTurns === 0) return finish(s, 'trains');
  } else if (s.players[idx].trains <= 2) {
    s.remainingTurns = s.players.length;
  }
  if (s.turns >= RAIL_TURN_LIMIT) return finish(s, 'limit');
  if (s.passes >= s.players.length) return finish(s, 'blocked');
  s.active = s.players[(idx + 1) % s.players.length].seatIndex;
  s.phase = 'turn';
}

function sameAction(a: RailAction, b: RailAction) {
  if (!b || a.type !== b.type) return false;
  if (a.type === 'face') return b.type === 'face' && a.slot === b.slot;
  if (a.type === 'claim')
    return b.type === 'claim' && a.route === b.route && a.color === b.color && a.locos === b.locos;
  if (a.type === 'keep')
    return (
      b.type === 'keep' &&
      Array.isArray(b.ids) &&
      a.ids.length === b.ids.length &&
      a.ids.every((id) => b.ids.includes(id))
    );
  return true;
}

export function applyRailway(state: RailwayState, seat: number, action: RailAction, rng = Math.random) {
  const legal = railActions(projectRailway(state, seat)).find((a) => sameAction(a, action));
  if (!legal) throw new Error('当前不能执行这个铁路行动');
  const s: RailwayState = {
    ...state,
    players: state.players.map((p) => ({ ...p })),
    deck: [...state.deck],
    discard: [...state.discard],
    ticketDeck: [...state.ticketDeck],
    owners: [...state.owners],
    log: state.log.slice(-11),
    market: [...state.market],
  };
  const p = s.players.find((player) => player.seatIndex === seat)!;
  p.hand = { ...p.hand };
  if (legal.type !== 'pass') s.passes = 0;
  const log = (text: string) => s.log.push(p.nickname + text);
  switch (legal.type) {
    case 'keep': {
      p.tickets = [...p.tickets, ...legal.ids];
      s.ticketDeck.push(...p.offer.filter((id) => !legal.ids.includes(id)));
      p.offer = [];
      log(' 保留了 ' + legal.ids.length + ' 张车票');
      if (s.phase === 'setup') {
        const next = s.players.find((other) => other.offer.length);
        s.active = (next ?? s.players[0]).seatIndex;
        if (!next) s.phase = 'turn';
      } else endTurn(s);
      break;
    }
    case 'tickets':
      p.offer = s.ticketDeck.splice(0, 3);
      s.phase = 'choose';
      log(' 正在选票');
      break;
    case 'face':
    case 'blind': {
      const card = legal.type === 'face' ? s.market.splice(legal.slot, 1)[0] : draw(s, rng)!;
      p.hand[card]++;
      refill(s, rng);
      log(legal.type === 'blind' ? ' 暗摸一张' : card === 'loco' ? ' 拿走明牌机车' : ' 拿走一张明牌');
      if (
        s.phase === 'second' ||
        (legal.type === 'face' && card === 'loco') ||
        (!s.deck.length && !s.discard.length && !s.market.some((c) => c !== 'loco'))
      )
        endTurn(s);
      else s.phase = 'second';
      break;
    }
    case 'claim': {
      const r = RAIL_ROUTES[legal.route];
      const ordinary = r.length - legal.locos;
      p.hand[legal.color] -= ordinary;
      p.hand.loco -= legal.locos;
      s.discard.push(
        ...Array<RailCard>(ordinary).fill(legal.color),
        ...Array<RailCard>(legal.locos).fill('loco'),
      );
      p.trains -= r.length;
      p.points += RAIL_POINTS[r.length];
      s.owners[r.id] = seat;
      refill(s, rng);
      log(' 铺通' + r.a + '—' + r.b + '，得 ' + RAIL_POINTS[r.length] + ' 分');
      endTurn(s);
      break;
    }
    case 'pass':
      s.passes++;
      log(' 无合法行动，跳过');
      endTurn(s);
  }
  return s;
}

export const railwayEngine: GameEngine<RailwayState, RailAction, Record<string, never>, RailwayView> = {
  gameType: 'railway',
  supportsBotLevels: true,
  getDefaultConfig: () => ({}),
  normalizeConfig: () => ({}),
  createInitialState: (seats, _config, rng) => createRailway(seats, rng),
  projectStateForViewer: projectRailway,
  getCurrentTurnSeat: (s) => (s.phase === 'finished' ? null : s.active),
  getLegalActions: (s, seat) => railActions(projectRailway(s, seat)),
  applyAction: (s, seat, action, rng) => {
    const next = applyRailway(s, seat, action, rng);
    return { state: next, finished: next.phase === 'finished' };
  },
  chooseBotAction: (s, seat, rng, level) => railBot(projectRailway(s, seat), level, rng),
  extractMatchResult(s) {
    const sorted = [...s.players].sort(
      (a, b) =>
        b.final!.total - a.final!.total ||
        b.final!.completed - a.final!.completed ||
        b.final!.longest - a.final!.longest,
    );
    let rank = 1;
    const participants = sorted.map((p, i) => {
      const f = p.final!,
        prev = sorted[i - 1]?.final;
      if (!prev || prev.total !== f.total || prev.completed !== f.completed || prev.longest !== f.longest)
        rank = i + 1;
      return {
        seatIndex: p.seatIndex,
        userId: p.userId,
        nickname: p.nickname,
        avatarId: p.avatarId,
        isBot: p.isBot,
        rank,
        score: f.total,
        stats: {
          score: f.total,
          routePoints: p.points,
          completed: f.completed,
          longest: f.longest,
          bonus: f.bonus,
          ticketPoints: f.ticketPoints,
        },
      };
    });
    return { winnerSeatIndex: participants[0].seatIndex, participants };
  },
};
