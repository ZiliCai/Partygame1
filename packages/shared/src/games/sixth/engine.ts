import type { GameEngine } from '../../engine/types.js';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import { SIX_CARDS, SIX_EVENTS, SIX_HAND, SIX_ROW_MAX, SIX_ROWS, SIX_TARGET, sixSum } from './data.js';
import { sixBot } from './bot.js';
import type { SixAction, SixEvent, SixState, SixStep, SixView } from './types.js';

function shuffle<T>(cards: T[], rng: () => number) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

/** Row a card joins: the one whose last card is the highest below it; -1 if it is lower than every row. */
export function sixTargetRow(rows: number[][], card: number) {
  let best = -1;
  for (let i = 0; i < rows.length; i++) {
    const end = rows[i][rows[i].length - 1];
    if (end < card && (best < 0 || end > rows[best][rows[best].length - 1])) best = i;
  }
  return best;
}

function deal(s: SixState, rng: () => number) {
  const deck = shuffle(
    Array.from({ length: SIX_CARDS }, (_, i) => i + 1),
    rng,
  );
  s.rows = Array.from({ length: SIX_ROWS }, () => [deck.pop()!]);
  for (const p of s.players) {
    p.hand = deck.splice(-SIX_HAND).sort((a, b) => a - b);
    p.chosen = null;
    p.roundGained = 0;
  }
  s.seen = s.rows.map((r) => r[0]);
  s.turn = 1;
  s.phase = 'select';
}

export function createSixth(seats: RoomSeat[], rng = Math.random): SixState {
  if (seats.length < 2 || seats.length > 10) throw new Error('谁是牛头王支持 2–10 人');
  const s: SixState = {
    phase: 'select',
    round: 1,
    turn: 1,
    rows: [],
    queue: [],
    pickSeat: null,
    pending: [],
    pendingBefore: null,
    last: null,
    seen: [],
    target: SIX_TARGET,
    winners: [],
    log: [],
    events: [],
    players: seats.map(({ seatIndex, userId, nickname, avatarId, isBot }) => ({
      seatIndex,
      userId,
      nickname,
      avatarId,
      isBot,
      score: 0,
      roundGained: 0,
      history: [],
      stats: { takes: 0, sixths: 0, lows: 0, cards: 0 },
      hand: [],
      chosen: null,
    })),
  };
  deal(s, rng);
  return s;
}

export function projectSixth(s: SixState, viewer: number | null): SixView {
  const me = s.players.find((p) => p.seatIndex === viewer);
  return {
    phase: s.phase,
    round: s.round,
    turn: s.turn,
    rows: s.rows.map((r) => [...r]),
    queue: s.queue.map((q) => ({ ...q })),
    pickSeat: s.pickSeat,
    pending: s.pending.map((st) => ({ ...st, took: [...st.took] })),
    pendingBefore: s.pendingBefore?.map((r) => [...r]) ?? null,
    last: s.last,
    seen: [...s.seen],
    target: s.target,
    winners: [...s.winners],
    log: [...s.log],
    events: [...(s.events ?? [])],
    viewer,
    hand: me ? [...me.hand] : null,
    chosen: me ? me.chosen : null,
    players: s.players.map(({ hand, chosen, ...pub }) => ({
      ...pub,
      history: [...pub.history],
      stats: { ...pub.stats },
      handCount: hand.length,
      ready: chosen !== null,
    })),
  };
}

function clone(s: SixState): SixState {
  return {
    ...s,
    rows: s.rows.map((r) => [...r]),
    queue: s.queue.map((q) => ({ ...q })),
    pending: s.pending.map((st) => ({ ...st, took: [...st.took] })),
    pendingBefore: s.pendingBefore?.map((r) => [...r]) ?? null,
    seen: [...s.seen],
    winners: [...s.winners],
    log: s.log.slice(-15),
    events: [...(s.events ?? [])],
    players: s.players.map((p) => ({ ...p, hand: [...p.hand], history: [...p.history], stats: { ...p.stats } })),
  };
}

function pushEvent(s: SixState, e: SixEvent) {
  s.events = [...(s.events ?? []), e].slice(-SIX_EVENTS);
}

const seatOf = (s: SixState, seat: number) => s.players.find((p) => p.seatIndex === seat);

function place(s: SixState, seat: number, card: number, row: number, reason: SixStep['reason']) {
  const p = seatOf(s, seat)!;
  const took = reason ? s.rows[row] : [];
  if (reason) s.rows[row] = [card];
  else s.rows[row].push(card);
  const gained = sixSum(took);
  p.score += gained;
  p.roundGained += gained;
  if (reason) {
    pushEvent(s, { kind: 'take', round: s.round, turn: s.turn, seat, card, row, took, reason, gained });
    p.stats.takes++;
    p.stats.cards += took.length;
    if (reason === 'sixth') p.stats.sixths++;
    else p.stats.lows++;
    s.log.push(
      p.nickname +
        (reason === 'sixth' ? ' 放下第六张 ' + card + '，收走第 ' : ' 的 ' + card + ' 比各列都小，收走第 ') +
        (row + 1) +
        ' 列 ' +
        took.length +
        ' 张，罚 ' +
        gained +
        ' 点',
    );
  }
  s.pending.push({ seat, card, row, took, reason });
  s.queue.shift();
}

function endTurn(s: SixState, rng: () => number) {
  s.last = {
    round: s.round,
    turn: s.turn,
    before: s.pendingBefore ?? s.rows.map((r) => [...r]),
    plays: s.pending.map(({ seat, card }) => ({ seat, card })),
    steps: s.pending,
    after: s.rows.map((r) => [...r]),
    roundEnd: null,
  };
  s.pending = [];
  s.pendingBefore = null;
  s.pickSeat = null;
  s.phase = 'select';
  if (s.players[0].hand.length > 0) {
    s.turn++;
    return;
  }
  s.last.roundEnd = s.players.map((p) => ({ seat: p.seatIndex, gained: p.roundGained, total: p.score }));
  for (const p of s.players) p.history.push(p.roundGained);
  s.log.push('第 ' + s.round + ' 轮结束');
  pushEvent(s, { kind: 'round', round: s.round, gains: s.last.roundEnd });
  if (s.players.some((p) => p.score >= s.target)) {
    s.phase = 'finished';
    const best = Math.min(...s.players.map((p) => p.score));
    s.winners = s.players.filter((p) => p.score === best).map((p) => p.seatIndex);
    return;
  }
  s.round++;
  deal(s, rng);
}

/** Place revealed cards in ascending order until done or someone must pick a row. */
function resolve(s: SixState, rng: () => number) {
  while (s.queue.length) {
    const { seat, card } = s.queue[0];
    const row = sixTargetRow(s.rows, card);
    if (row < 0) {
      s.phase = 'pick';
      s.pickSeat = seat;
      return;
    }
    place(s, seat, card, row, s.rows[row].length >= SIX_ROW_MAX ? 'sixth' : null);
  }
  endTurn(s, rng);
}

export function applySixth(state: SixState, seat: number, action: SixAction, rng = Math.random): SixState {
  const s = clone(state);
  const p = seatOf(s, seat);
  if (!p) throw new Error('你不在这局里');
  if (action?.type === 'play') {
    if (s.phase !== 'select') throw new Error('现在不能出牌');
    if (!Number.isInteger(action.card) || !p.hand.includes(action.card)) throw new Error('手里没有这张牌');
    p.chosen = action.card;
    if (s.players.some((x) => x.chosen === null)) return s;
    s.pendingBefore = s.rows.map((r) => [...r]);
    s.pending = [];
    s.queue = s.players.map((x) => ({ seat: x.seatIndex, card: x.chosen! })).sort((a, b) => a.card - b.card);
    for (const x of s.players) {
      x.hand = x.hand.filter((c) => c !== x.chosen);
      x.chosen = null;
    }
    s.seen.push(...s.queue.map((q) => q.card));
    resolve(s, rng);
    return s;
  }
  if (action?.type === 'row') {
    if (s.phase !== 'pick' || s.pickSeat !== seat) throw new Error('现在不该你选列');
    if (!Number.isInteger(action.row) || action.row < 0 || action.row >= s.rows.length) throw new Error('没有这一列');
    place(s, seat, s.queue[0].card, action.row, 'low');
    s.phase = 'select';
    s.pickSeat = null;
    resolve(s, rng);
    return s;
  }
  throw new Error('未知操作');
}

export const sixActiveSeats = (s: SixState) =>
  s.phase === 'finished'
    ? []
    : s.phase === 'pick'
      ? [s.pickSeat!]
      : s.players.filter((p) => p.chosen === null).map((p) => p.seatIndex);

function legal(s: SixState, seat: number): SixAction[] {
  if (s.phase === 'pick') return s.pickSeat === seat ? s.rows.map((_, row) => ({ type: 'row' as const, row })) : [];
  const p = seatOf(s, seat);
  if (s.phase !== 'select' || !p) return [];
  return p.hand.map((card) => ({ type: 'play' as const, card }));
}

export const sixthEngine: GameEngine<SixState, SixAction, Record<string, never>, SixView> = {
  gameType: 'sixth',
  supportsBotLevels: true,
  getDefaultConfig: () => ({}),
  normalizeConfig: () => ({}),
  createInitialState: (seats, _config, rng) => createSixth(seats, rng),
  projectStateForViewer: projectSixth,
  getCurrentTurnSeat: (s) => sixActiveSeats(s)[0] ?? null,
  getActiveSeats: sixActiveSeats,
  getLegalActions: legal,
  applyAction: (s, seat, action, rng) => {
    const next = applySixth(s, seat, action, rng);
    return { state: next, finished: next.phase === 'finished' };
  },
  chooseBotAction: (s, seat, rng, level?: BotLevel) =>
    sixActiveSeats(s).includes(seat) ? sixBot(projectSixth(s, seat), level ?? 'normal', rng ?? Math.random) : null,
  extractMatchResult(s) {
    const sorted = [...s.players].sort((a, b) => a.score - b.score);
    let rank = 1;
    const participants = sorted.map((p, i) => {
      if (i > 0 && sorted[i - 1].score !== p.score) rank = i + 1;
      return {
        seatIndex: p.seatIndex,
        userId: p.userId,
        nickname: p.nickname,
        avatarId: p.avatarId,
        isBot: p.isBot,
        rank,
        score: p.score,
        stats: { penalty: p.score, rounds: p.history.length, takes: p.stats.takes, sixths: p.stats.sixths, cards: p.stats.cards },
      };
    });
    return { winnerSeatIndex: participants[0].seatIndex, participants };
  },
};
