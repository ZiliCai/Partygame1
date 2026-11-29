import type { GameEngine } from '../../engine/types.js';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import {
  LC_COLORS,
  LC_COLOR_NAMES,
  LC_DECK,
  LC_DECK_SIZE,
  LC_EVENTS,
  LC_HAND,
  LC_TURN_LIMIT,
  getDefaultLcConfig,
  lcCardName,
  lcHandPoints,
  lcPlayable,
  normalizeLcConfig,
} from './data.js';
import { lcBot } from './bot.js';
import type { LcAction, LcColor, LcConfig, LcEvent, LcPlayer, LcState, LcView } from './types.js';

type EventBody = LcEvent extends infer E ? (E extends LcEvent ? Omit<E, 'seq'> : never) : never;

function shuffle<T>(cards: T[], rng: () => number) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

function push(s: LcState, e: EventBody) {
  s.seq += 1;
  s.events = [...s.events, { ...e, seq: s.seq } as LcEvent].slice(-LC_EVENTS);
}

function log(s: LcState, line: string) {
  s.log = [...s.log, line].slice(-40);
}

const seatOf = (s: LcState, seat: number) => s.players.find((p) => p.seatIndex === seat);

/** Seat `steps` places away in the current direction. */
export function lcNextSeat(s: Pick<LcState, 'players' | 'dir'>, from: number, steps = 1) {
  const n = s.players.length;
  const i = s.players.findIndex((p) => p.seatIndex === from);
  return s.players[(((i + s.dir * steps) % n) + n) % n].seatIndex;
}

export function createLastcard(seats: RoomSeat[], config: LcConfig = getDefaultLcConfig(), rng = Math.random): LcState {
  if (seats.length < 2 || seats.length > 10) throw new Error('喊一张支持 2–10 人');
  const deck = shuffle(
    Array.from({ length: LC_DECK_SIZE }, (_, i) => i),
    rng,
  );
  const players: LcPlayer[] = seats.map(({ seatIndex, userId, nickname, avatarId, isBot }) => ({
    seatIndex,
    userId,
    nickname,
    avatarId,
    isBot,
    called: false,
    missed: [],
    stats: { played: 0, drawn: 0, actions: 0, forgot: 0 },
    hand: deck.splice(-LC_HAND),
  }));
  // The opening card is always a number card; anything else goes back under the deck.
  const at = deck.map((id) => LC_DECK[id].kind).lastIndexOf('num');
  const [start] = deck.splice(at, 1);
  const first = players[Math.floor(rng() * players.length)].seatIndex;
  const s: LcState = {
    config,
    phase: 'play',
    turn: first,
    dir: 1,
    discard: [start],
    color: LC_DECK[start].color!,
    pending: 0,
    drawn: null,
    challenge: null,
    winner: null,
    turns: 0,
    seq: 0,
    events: [],
    log: [],
    deck,
    players,
  };
  log(s, '翻开第一张：' + lcCardName(start) + '，' + seatOf(s, first)!.nickname + ' 先出');
  return s;
}

function clone(s: LcState): LcState {
  return {
    ...s,
    config: { ...s.config },
    challenge: s.challenge ? { ...s.challenge } : null,
    discard: [...s.discard],
    deck: [...s.deck],
    events: [...s.events],
    log: [...s.log],
    players: s.players.map((p) => ({ ...p, hand: [...p.hand], missed: [...p.missed], stats: { ...p.stats } })),
  };
}

/** Take up to `count` cards, reshuffling the discard pile (minus its top) when the deck runs out. */
function drawCards(s: LcState, p: LcPlayer, count: number, rng: () => number) {
  const got: number[] = [];
  for (let i = 0; i < count; i++) {
    if (!s.deck.length && s.discard.length > 1) {
      const top = s.discard.pop()!;
      s.deck = shuffle(s.discard, rng);
      s.discard = [top];
      push(s, { kind: 'shuffle', count: s.deck.length });
      log(s, '牌堆摸完了，弃牌洗回去');
    }
    const id = s.deck.pop();
    if (id === undefined) break;
    got.push(id);
  }
  p.hand.push(...got);
  p.stats.drawn += got.length;
  if (p.hand.length !== 1) p.called = false;
  return got;
}

function finish(s: LcState, winner: number) {
  s.phase = 'finished';
  s.challenge = null;
  s.winner = winner;
  s.pending = 0;
  s.drawn = null;
  push(s, { kind: 'win', seat: winner });
}

function endTurn(s: LcState, steps = 1) {
  s.phase = 'play';
  s.drawn = null;
  s.turns += 1;
  s.turn = lcNextSeat(s, s.turn, steps);
  if (s.turns >= LC_TURN_LIMIT) {
    const best = [...s.players].sort((a, b) => lcHandPoints(a.hand) - lcHandPoints(b.hand))[0];
    log(s, '回合太多，按手里剩的分数结算');
    finish(s, best.seatIndex);
  }
}

/** Penalty with stacking off: the next player takes it at once and loses the turn. */
function forcePenalty(s: LcState, rng: () => number) {
  const victim = lcNextSeat(s, s.turn);
  const p = seatOf(s, victim)!;
  const got = drawCards(s, p, s.pending, rng);
  push(s, { kind: 'draw', seat: victim, count: got.length, reason: 'penalty', cards: got });
  log(s, p.nickname + ' 被罚摸 ' + got.length + ' 张');
  s.pending = 0;
  endTurn(s, 2);
}

export function applyLastcard(state: LcState, seat: number, action: LcAction, rng = Math.random): LcState {
  if (state.phase === 'finished') throw new Error('这局已经结束了');
  if (state.turn !== seat) throw new Error('还没轮到你');
  const s = clone(state);
  const p = seatOf(s, seat);
  if (!p) throw new Error('你不在这局里');
  const top = s.discard[s.discard.length - 1];
  const challengeable = s.challenge;
  s.challenge = null;

  if (action?.type === 'challenge') {
    if (!challengeable || s.phase !== 'play' || s.pending <= 0) throw new Error('现在没有能质疑的变色加四');
    const target = seatOf(s, challengeable.offender)!;
    const hand = [...target.hand];
    const color = LC_COLOR_NAMES[challengeable.color];
    if (challengeable.guilty) {
      const got = drawCards(s, target, s.pending, rng);
      push(s, { kind: 'challenge', seat, target: target.seatIndex, color: challengeable.color, guilty: true, count: got.length, hand });
      log(s, p.nickname + ' 质疑成功：' + target.nickname + ' 手里有' + color + '色牌，改由对方摸 ' + got.length + ' 张');
      s.pending = 0;
      // The challenger was wronged, so they still take their turn.
      return s;
    }
    const got = drawCards(s, p, s.pending + 2, rng);
    push(s, { kind: 'challenge', seat, target: target.seatIndex, color: challengeable.color, guilty: false, count: got.length, hand });
    log(s, p.nickname + ' 质疑失败：' + target.nickname + ' 确实没有' + color + '色牌，' + p.nickname + ' 摸 ' + got.length + ' 张');
    s.pending = 0;
    endTurn(s);
    return s;
  }

  if (action?.type === 'play') {
    const id = action.card;
    if (!Number.isInteger(id) || !p.hand.includes(id)) throw new Error('手里没有这张牌');
    if (s.phase === 'drawn' && id !== s.drawn) throw new Error('摸牌后只能出刚摸到的那张，或者不出');
    if (s.pending > 0 && !s.config.stack) throw new Error('没开叠加：认罚摸 ' + s.pending + ' 张' + (challengeable ? '，或者质疑' : ''));
    if (!lcPlayable(id, top, s.color, s.pending)) {
      throw new Error(
        s.pending
          ? '要么接一张加牌叠上去，要么摸 ' + s.pending + ' 张'
          : '要和' + LC_COLOR_NAMES[s.color] + '色同色，或数字、符号相同',
      );
    }
    const card = LC_DECK[id];
    let color: LcColor;
    if (card.color) color = card.color;
    else if (action.color && LC_COLORS.includes(action.color)) color = action.color;
    else throw new Error('出万能牌要先选一种颜色');

    // A wild +4 on a clean pile is only fair when you hold nothing of the colour in play; bluffing risks a challenge.
    if (card.kind === 'wild4' && s.pending === 0) {
      const guilty = p.hand.some((x) => x !== id && LC_DECK[x].color === s.color);
      s.challenge = { offender: seat, color: s.color, guilty };
    }
    p.hand.splice(p.hand.indexOf(id), 1);
    s.discard.push(id);
    s.color = color;
    p.stats.played += 1;
    if (card.kind !== 'num') p.stats.actions += 1;
    p.missed = p.missed.filter((c) => c !== color);
    const call = p.hand.length === 1 && !!action.call;
    p.called = call;
    push(s, { kind: 'play', seat, card: id, color, call, left: p.hand.length });
    log(s, p.nickname + ' 出 ' + lcCardName(id) + (card.color ? '' : '，指定' + LC_COLOR_NAMES[color] + '色') + (call ? '，喊「喊一张」' : ''));

    if (p.hand.length === 0) {
      log(s, p.nickname + ' 出完了手牌');
      finish(s, seat);
      return s;
    }
    if (p.hand.length === 1 && !call && s.config.callRule) {
      const got = drawCards(s, p, 2, rng);
      p.stats.forgot += 1;
      push(s, { kind: 'draw', seat, count: got.length, reason: 'forgot', cards: got });
      log(s, p.nickname + ' 忘了喊「喊一张」，罚摸 ' + got.length + ' 张');
    }

    if (card.kind === 'skip') {
      const skipped = lcNextSeat(s, seat);
      push(s, { kind: 'skip', seat: skipped });
      log(s, seatOf(s, skipped)!.nickname + ' 被跳过');
      endTurn(s, 2);
    } else if (card.kind === 'reverse') {
      s.dir = s.dir === 1 ? -1 : 1;
      push(s, { kind: 'reverse', dir: s.dir });
      // Two players: reversing hands the turn straight back.
      endTurn(s, s.players.length === 2 ? 2 : 1);
    } else if (card.kind === 'draw2' || card.kind === 'wild4') {
      s.pending += card.kind === 'draw2' ? 2 : 4;
      // A challengeable +4 waits for the next player's answer even without stacking.
      if (s.config.stack || s.challenge) endTurn(s);
      else forcePenalty(s, rng);
    } else {
      endTurn(s);
    }
    return s;
  }

  if (action?.type === 'draw') {
    if (s.phase !== 'play') throw new Error('这回合已经摸过牌了');
    if (s.pending > 0) {
      const got = drawCards(s, p, s.pending, rng);
      push(s, { kind: 'draw', seat, count: got.length, reason: 'penalty', cards: got });
      log(s, p.nickname + ' 摸了 ' + got.length + ' 张罚牌');
      s.pending = 0;
      endTurn(s);
      return s;
    }
    if (!p.missed.includes(s.color)) p.missed.push(s.color);
    const got = drawCards(s, p, 1, rng);
    push(s, { kind: 'draw', seat, count: got.length, reason: 'draw', cards: got });
    log(s, p.nickname + ' 摸了一张');
    if (got.length && lcPlayable(got[0], top, s.color, 0)) {
      s.phase = 'drawn';
      s.drawn = got[0];
    } else {
      endTurn(s);
    }
    return s;
  }

  if (action?.type === 'pass') {
    if (s.phase !== 'drawn') throw new Error('先摸一张牌，接不上才能不出');
    push(s, { kind: 'pass', seat });
    endTurn(s);
    return s;
  }

  throw new Error('未知操作');
}

export function projectLastcard(s: LcState, viewer: number | null): LcView {
  const me = s.players.find((p) => p.seatIndex === viewer);
  const done = s.phase === 'finished';
  return {
    config: { ...s.config },
    phase: s.phase,
    turn: s.turn,
    dir: s.dir,
    discard: s.discard.slice(-8),
    color: s.color,
    pending: s.pending,
    drawn: viewer === s.turn ? s.drawn : null,
    challenge: s.challenge ? { offender: s.challenge.offender, color: s.challenge.color } : null,
    winner: s.winner,
    turns: s.turns,
    seq: s.seq,
    events: s.events.map((e) =>
      e.kind === 'draw' && e.seat !== viewer
        ? { ...e, cards: undefined }
        : e.kind === 'challenge' && e.seat !== viewer && e.target !== viewer
          ? { ...e, hand: undefined }
          : e,
    ),
    log: [...s.log],
    deckCount: s.deck.length,
    viewer,
    hand: me ? [...me.hand] : null,
    players: s.players.map(({ hand, ...pub }) => ({
      ...pub,
      missed: [...pub.missed],
      stats: { ...pub.stats },
      handCount: hand.length,
      hand: done ? [...hand] : null,
    })),
  };
}

export const lcActiveSeats = (s: LcState) => (s.phase === 'finished' ? [] : [s.turn]);

function legal(s: LcState, seat: number): LcAction[] {
  if (s.phase === 'finished' || s.turn !== seat) return [];
  const p = seatOf(s, seat)!;
  const top = s.discard[s.discard.length - 1];
  const out: LcAction[] = [];
  const ids = s.phase === 'drawn' ? [s.drawn!] : s.pending > 0 && !s.config.stack ? [] : p.hand;
  const call = p.hand.length === 2;
  if (s.challenge && s.pending > 0) out.push({ type: 'challenge' });
  for (const id of ids) {
    if (!lcPlayable(id, top, s.color, s.pending)) continue;
    if (LC_DECK[id].color) out.push({ type: 'play', card: id, call });
    else for (const color of LC_COLORS) out.push({ type: 'play', card: id, color, call });
  }
  out.push(s.phase === 'drawn' ? { type: 'pass' } : { type: 'draw' });
  return out;
}

export const lastcardEngine: GameEngine<LcState, LcAction, LcConfig, LcView> = {
  gameType: 'lastcard',
  supportsBotLevels: true,
  getDefaultConfig: getDefaultLcConfig,
  normalizeConfig: normalizeLcConfig,
  createInitialState: (seats, config, rng) => createLastcard(seats, normalizeLcConfig(config), rng),
  projectStateForViewer: projectLastcard,
  getCurrentTurnSeat: (s) => lcActiveSeats(s)[0] ?? null,
  getActiveSeats: lcActiveSeats,
  getLegalActions: legal,
  applyAction: (s, seat, action, rng) => {
    const next = applyLastcard(s, seat, action, rng);
    return { state: next, finished: next.phase === 'finished' };
  },
  chooseBotAction: (s, seat, rng, level?: BotLevel) =>
    lcActiveSeats(s).includes(seat) ? lcBot(projectLastcard(s, seat), level ?? 'normal', rng ?? Math.random) : null,
  extractMatchResult(s) {
    const left = (p: LcPlayer) => (p.seatIndex === s.winner ? -1 : lcHandPoints(p.hand));
    const sorted = [...s.players].sort((a, b) => left(a) - left(b));
    const pot = s.players.reduce((n, p) => n + (p.seatIndex === s.winner ? 0 : lcHandPoints(p.hand)), 0);
    let rank = 1;
    const participants = sorted.map((p, i) => {
      if (i > 0 && left(sorted[i - 1]) !== left(p)) rank = i + 1;
      const points = p.seatIndex === s.winner ? 0 : lcHandPoints(p.hand);
      return {
        seatIndex: p.seatIndex,
        userId: p.userId,
        nickname: p.nickname,
        avatarId: p.avatarId,
        isBot: p.isBot,
        rank,
        // The winner scores everyone else's leftover points; the rest score minus their own.
        score: p.seatIndex === s.winner ? pot : -points,
        stats: { left: points, cards: p.hand.length, played: p.stats.played, drawn: p.stats.drawn, forgot: p.stats.forgot },
      };
    });
    return { winnerSeatIndex: s.winner ?? participants[0].seatIndex, participants };
  },
};
