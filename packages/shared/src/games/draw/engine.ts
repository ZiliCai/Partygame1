import type { GameEngine } from '../../engine/types.js';
import type { MatchParticipantResult, RoomSeat } from '../../types/common.js';
import {
  DRAW_CHOOSE_MS,
  DRAW_DEFAULT_CONFIG,
  DRAW_DRAWER_POINTS,
  DRAW_GUESS_MAX,
  DRAW_MESSAGES_MAX,
  DRAW_REVEAL_MS,
  drawGuessPoints,
  drawJudge,
  drawNextDeadline,
  drawPickWords,
  normalizeDrawConfig,
} from './rules.js';
import type { DrawAction, DrawConfig, DrawMessage, DrawMessageKind, DrawState, DrawView } from './types.js';

function nameOf(s: DrawState, seat: number): string {
  return s.players.find((p) => p.seatIndex === seat)?.nickname ?? '';
}

function say(s: DrawState, seat: number, kind: DrawMessageKind, text: string, extra: Partial<DrawMessage> = {}) {
  s.msgSeq += 1;
  s.messages.push({ id: s.msgSeq, turn: s.turnNo, seat, kind, text, ...extra });
  if (s.messages.length > DRAW_MESSAGES_MAX) s.messages.splice(0, s.messages.length - DRAW_MESSAGES_MAX);
}

/** 开始第 turnNo 次画画（选词阶段）；画完了就结束整局。 */
function startTurn(s: DrawState, turnNo: number, now: number, rng: () => number) {
  const n = s.order.length;
  s.turnNo = turnNo;
  s.strokes = [];
  s.inkPoints = 0;
  s.guessedSeats = [];
  s.word = null;
  s.hinted = false;
  if (turnNo >= s.config.rounds * n) {
    s.phase = 'finished';
    s.choices = [];
    s.phaseEndsAt = now;
    say(s, -1, 'system', '全部画完了，看看谁是画神！');
    return;
  }
  s.phase = 'choose';
  s.round = Math.floor(turnNo / n) + 1;
  s.drawerSeat = s.order[turnNo % n];
  s.choices = drawPickWords(s.usedWords, rng);
  s.usedWords.push(...s.choices.map((c) => c.w));
  s.phaseEndsAt = now + DRAW_CHOOSE_MS;
  s.drawStartedAt = 0;
  s.hintAt = 0;
  say(s, -1, 'system', `第 ${s.round} 轮：轮到 ${nameOf(s, s.drawerSeat)} 画`);
}

function beginDrawing(s: DrawState, index: number, now: number) {
  const word = s.choices[index];
  if (!word) throw new Error('没有这个词');
  s.word = word;
  s.choices = [];
  s.phase = 'draw';
  s.drawStartedAt = now;
  s.phaseEndsAt = now + s.config.drawSeconds * 1000;
  s.hintAt = now + Math.round(s.config.drawSeconds * 500);
}

/** 这次画画结束，公布答案。 */
function endTurn(s: DrawState, now: number) {
  const word = s.word!;
  const gains: Array<{ seat: number; points: number }> = s.guessedSeats.map((seat, k) => ({ seat, points: drawGuessPoints(k) }));
  if (s.guessedSeats.length > 0) gains.push({ seat: s.drawerSeat, points: s.guessedSeats.length * DRAW_DRAWER_POINTS });
  s.lastTurn = { turnNo: s.turnNo, drawerSeat: s.drawerSeat, word: { ...word }, gains, guessedCount: s.guessedSeats.length };
  s.phase = 'reveal';
  s.phaseEndsAt = now + DRAW_REVEAL_MS;
  say(s, -1, 'system', `答案是「${word.w}」，${s.guessedSeats.length > 0 ? `${s.guessedSeats.length} 人猜对` : '没有人猜对'}`);
}

export function createDraw(seats: RoomSeat[], config: DrawConfig, rng: () => number = Math.random, now = Date.now()): DrawState {
  const ordered = [...seats].sort((a, b) => a.seatIndex - b.seatIndex);
  const s: DrawState = {
    phase: 'choose',
    config: { ...config },
    players: ordered.map((seat) => ({
      seatIndex: seat.seatIndex,
      userId: seat.userId,
      nickname: seat.nickname,
      avatarId: seat.avatarId,
      isBot: seat.isBot,
      score: 0,
      guessed: 0,
      firsts: 0,
      drawHits: 0,
    })),
    order: ordered.map((seat) => seat.seatIndex),
    turnNo: 0,
    round: 1,
    drawerSeat: ordered[0]?.seatIndex ?? 0,
    choices: [],
    word: null,
    phaseEndsAt: now,
    drawStartedAt: 0,
    hintAt: 0,
    hinted: false,
    guessedSeats: [],
    strokes: [],
    inkPoints: 0,
    messages: [],
    msgSeq: 0,
    usedWords: [],
    lastTurn: null,
    seq: 0,
  };
  startTurn(s, 0, now, rng);
  return s;
}

function handleGuess(s: DrawState, seat: number, raw: string, now: number) {
  const text = [...raw.replace(/\s+/g, ' ').trim()].slice(0, DRAW_GUESS_MAX).join('');
  if (!text) throw new Error('先写点什么');
  if (s.phase === 'finished') throw new Error('这局已经结束了');
  if (s.phase !== 'draw') {
    say(s, seat, 'chat', text);
    return;
  }
  if (seat === s.drawerSeat) throw new Error('画的人不能说话，用画告诉大家吧');
  if (s.guessedSeats.includes(seat)) {
    say(s, seat, 'inner', text);
    return;
  }
  const verdict = drawJudge(text, s.word!.w);
  if (verdict === 'correct') {
    const k = s.guessedSeats.length;
    const points = drawGuessPoints(k);
    s.guessedSeats.push(seat);
    const me = s.players.find((p) => p.seatIndex === seat)!;
    me.score += points;
    me.guessed += 1;
    if (k === 0) me.firsts += 1;
    const drawer = s.players.find((p) => p.seatIndex === s.drawerSeat);
    if (drawer) {
      drawer.score += DRAW_DRAWER_POINTS;
      drawer.drawHits += 1;
    }
    say(s, seat, 'correct', text, { points });
    if (s.guessedSeats.length >= s.players.length - 1) endTurn(s, now);
    return;
  }
  if (verdict === 'hidden') say(s, seat, 'close', text, { open: false });
  else if (verdict === 'close') say(s, seat, 'close', text, { open: true });
  else say(s, seat, 'guess', text);
}

function handleTick(s: DrawState, away: readonly number[], now: number, rng: () => number) {
  const due = drawNextDeadline(s);
  if (due === null || now < due) throw new Error('还没到时间');
  if (s.phase === 'choose') {
    if (away.includes(s.drawerSeat)) {
      say(s, -1, 'system', `${nameOf(s, s.drawerSeat)} 不在线，跳过这次画画`);
      s.lastTurn = { turnNo: s.turnNo, drawerSeat: s.drawerSeat, word: s.choices[0] ?? { w: '', c: '' }, gains: [], guessedCount: 0, skipped: true };
      startTurn(s, s.turnNo + 1, now, rng);
      return;
    }
    // 到点还没选：随便挑一个。
    beginDrawing(s, Math.floor(rng() * s.choices.length) % Math.max(1, s.choices.length), now);
    return;
  }
  if (s.phase === 'draw') {
    if (!s.hinted && now >= s.hintAt) {
      s.hinted = true;
      say(s, -1, 'system', `提示：${[...s.word!.w].length} 个字，${s.word!.c}`);
    }
    if (now >= s.phaseEndsAt) endTurn(s, now);
    return;
  }
  if (s.phase === 'reveal') startTurn(s, s.turnNo + 1, now, rng);
}

export function applyDraw(prev: DrawState, seat: number, action: DrawAction, rng: () => number = Math.random, now = Date.now()): DrawState {
  if (prev.phase === 'finished') throw new Error('这局已经结束了');
  if (!action || typeof action !== 'object') throw new Error('未知操作');
  if (action.type !== 'tick' && !prev.players.some((p) => p.seatIndex === seat)) throw new Error('你不在这局里');
  const s: DrawState = structuredClone(prev);
  switch (action.type) {
    case 'choose': {
      if (s.phase !== 'choose') throw new Error('现在不是选词的时候');
      if (seat !== s.drawerSeat) throw new Error('这次不是你画');
      if (!Number.isInteger(action.index) || action.index < 0 || action.index >= s.choices.length) throw new Error('没有这个词');
      beginDrawing(s, action.index, now);
      break;
    }
    case 'guess': {
      if (typeof action.text !== 'string') throw new Error('先写点什么');
      handleGuess(s, seat, action.text, now);
      break;
    }
    case 'undo': {
      if (s.phase !== 'draw' || seat !== s.drawerSeat) throw new Error('这次不是你画');
      const last = s.strokes.pop();
      if (!last) throw new Error('还没有可以撤销的笔画');
      s.inkPoints = Math.max(0, s.inkPoints - last.p.length / 2);
      break;
    }
    case 'clear': {
      if (s.phase !== 'draw' || seat !== s.drawerSeat) throw new Error('这次不是你画');
      if (s.strokes.length === 0) throw new Error('画布已经是空的');
      s.strokes = [];
      s.inkPoints = 0;
      break;
    }
    case 'end': {
      if (s.phase !== 'draw' || seat !== s.drawerSeat) throw new Error('这次不是你画');
      say(s, -1, 'system', `${nameOf(s, seat)} 提前结束了这次画画`);
      endTurn(s, now);
      break;
    }
    case 'tick': {
      const away = Array.isArray(action.away) ? action.away.filter((x) => Number.isInteger(x)) : [];
      handleTick(s, away, now, rng);
      break;
    }
    default:
      throw new Error('未知操作');
  }
  s.seq += 1;
  return s;
}

/** 这次画画的答案，看的人能不能看到。 */
function canSeeWord(s: DrawState, viewer: number | null): boolean {
  if (s.phase === 'reveal' || s.phase === 'finished') return true;
  if (viewer === null) return false;
  return viewer === s.drawerSeat || s.guessedSeats.includes(viewer);
}

export function projectDraw(s: DrawState, viewer: number | null, now = Date.now()): DrawView {
  const sees = canSeeWord(s, viewer);
  const turnOpen = (turn: number) => turn < s.turnNo || sees;
  const messages: DrawMessage[] = [];
  for (const m of s.messages) {
    if (m.kind === 'correct') {
      messages.push(turnOpen(m.turn) || m.seat === viewer ? { ...m } : { ...m, text: '' });
    } else if (m.kind === 'close') {
      if (m.seat === viewer || turnOpen(m.turn)) messages.push({ ...m });
      else if (m.open) messages.push({ id: m.id, turn: m.turn, seat: m.seat, kind: 'guess', text: m.text });
    } else if (m.kind === 'inner') {
      if (turnOpen(m.turn) || m.seat === viewer) messages.push({ ...m });
    } else {
      messages.push({ ...m });
    }
  }
  const { word, choices, usedWords: _used, ...rest } = s;
  return {
    ...structuredClone(rest),
    messages,
    viewer,
    word: sees && word ? { ...word } : null,
    choices: viewer !== null && viewer === s.drawerSeat && s.phase === 'choose' ? choices.map((c) => ({ ...c })) : [],
    hint: word && (sees || s.hinted) ? { length: [...word.w].length, category: word.c } : null,
    serverNow: now,
  };
}

export const drawEngine: GameEngine<DrawState, DrawAction, DrawConfig, DrawView> = {
  gameType: 'draw',
  // 电脑不会画画，这款只能真人玩（catalog 里的 gameAllowsBots 也是 false）。
  supportsBotLevels: false,
  getDefaultConfig: () => ({ ...DRAW_DEFAULT_CONFIG }),
  normalizeConfig: normalizeDrawConfig,
  createInitialState: (seats, config, rng) => createDraw(seats, normalizeDrawConfig(config), rng ?? Math.random),
  projectStateForViewer: (s, viewer) => projectDraw(s, viewer),
  getCurrentTurnSeat: (s) => (s.phase === 'choose' || s.phase === 'draw' ? s.drawerSeat : null),
  // 时间由服务端的 tick 推进；只有选词时需要画的人动手，掉线代打也只会替人选词。
  getActiveSeats: (s) => (s.phase === 'choose' ? [s.drawerSeat] : []),
  getNextDeadline: drawNextDeadline,
  getLegalActions: (s, seat) => {
    if (seat !== s.drawerSeat) return [];
    if (s.phase === 'choose') return s.choices.map((_, index) => ({ type: 'choose' as const, index }));
    if (s.phase === 'draw') return [{ type: 'end' as const }];
    return [];
  },
  applyAction: (s, seat, action, rng) => {
    const next = applyDraw(s, seat, action, rng ?? Math.random);
    return { state: next, finished: next.phase === 'finished' };
  },
  chooseBotAction: (s, seat, rng) => {
    if (s.phase !== 'choose' || seat !== s.drawerSeat || s.choices.length === 0) return null;
    return { type: 'choose', index: Math.floor((rng ?? Math.random)() * s.choices.length) % s.choices.length };
  },
  extractMatchResult(s) {
    const sorted = [...s.players].sort((a, b) => b.score - a.score || a.seatIndex - b.seatIndex);
    const participants: MatchParticipantResult[] = sorted.map((p) => ({
      seatIndex: p.seatIndex,
      userId: p.userId,
      nickname: p.nickname,
      avatarId: p.avatarId,
      isBot: p.isBot,
      rank: 1 + s.players.filter((o) => o.score > p.score).length,
      score: p.score,
      stats: { score: p.score, guessed: p.guessed, firsts: p.firsts, drawHits: p.drawHits },
    }));
    return { winnerSeatIndex: sorted[0]?.seatIndex ?? -1, participants };
  },
};
