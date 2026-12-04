import type { GameEngine } from '../../engine/types.js';
import type { BotLevel, MatchParticipantResult, RoomSeat } from '../../types/common.js';
import { xqBot } from './bot.js';
import {
  XQ_INITIAL,
  XQ_QUIET_LIMIT,
  xqCanRequest,
  xqDeadMaterial,
  xqHasLegalMove,
  xqInCheck,
  xqLegalActions,
  xqLegalTargets,
  xqNotation,
  xqPositionKey,
  xqRepetitionVerdict,
  xqSideName,
  xqUndoCount,
} from './rules.js';
import type { XqAction, XqConfig, XqEndReason, XqSide, XqState, XqView } from './types.js';

const LOG_MAX = 40;

export const XQ_BOT_DESCRIPTIONS: Record<BotLevel, string> = {
  easy: '只看眼前一步，常常丢子，适合认识棋子走法。',
  normal: '会算两三步，不随便送子，能下出完整的一盘。',
  hard: '算得更深，抓住漏着就进攻，适合想认真练棋的人。',
};

export function normalizeXqConfig(raw: unknown): XqConfig {
  const cfg = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Partial<XqConfig>) : {};
  return { first: cfg.first === 'seat0' || cfg.first === 'seat1' ? cfg.first : 'random' };
}

function pushLog(s: XqState, line: string) {
  s.log.push(line);
  if (s.log.length > LOG_MAX) s.log.splice(0, s.log.length - LOG_MAX);
}

function seatOfSide(s: XqState, side: XqSide): number {
  return s.players.find((p) => p.side === side)?.seatIndex ?? 0;
}

function otherSeat(s: XqState, seat: number): number {
  return s.players.find((p) => p.seatIndex !== seat)?.seatIndex ?? seat;
}

export function createXiangqi(seats: RoomSeat[], config: XqConfig, rng: () => number = Math.random): XqState {
  const ordered = [...seats].sort((a, b) => a.seatIndex - b.seatIndex).slice(0, 2);
  const redPos = config.first === 'seat0' ? 0 : config.first === 'seat1' ? 1 : rng() < 0.5 ? 0 : 1;
  const players = ordered.map((seat, i) => ({
    seatIndex: seat.seatIndex,
    userId: seat.userId,
    nickname: seat.nickname,
    avatarId: seat.avatarId,
    isBot: seat.isBot,
    side: (i === redPos ? 1 : -1) as XqSide,
    undosUsed: 0,
  }));
  const board = [...XQ_INITIAL];
  const s: XqState = {
    phase: 'play',
    config: { ...config },
    board,
    side: 1,
    currentSeat: players.find((p) => p.side === 1)!.seatIndex,
    moves: [],
    keys: [xqPositionKey(board, 1)],
    quiet: 0,
    inCheck: false,
    request: null,
    refused: {},
    winners: [],
    endReason: null,
    seq: 0,
    log: [],
    players,
  };
  const red = players.find((p) => p.side === 1)!;
  const black = players.find((p) => p.side === -1);
  pushLog(s, `${red.nickname} 执红先行，${black?.nickname ?? ''} 执黑`);
  return s;
}

function finish(s: XqState, winners: number[], reason: XqEndReason) {
  s.phase = 'finished';
  s.request = null;
  s.winners = winners;
  s.endReason = reason;
}

/** Plays a legal move on `s` (already a copy) and settles the game if it ended. */
function playMove(s: XqState, from: number, to: number) {
  const mover = s.players.find((p) => p.side === s.side)!;
  const piece = s.board[from];
  const captured = s.board[to];
  const notation = xqNotation(s.board, from, to);
  s.board[to] = piece;
  s.board[from] = 0;
  const enemy = -s.side as XqSide;
  const check = xqInCheck(s.board, enemy);
  const key = xqPositionKey(s.board, enemy);
  const verdict = xqRepetitionVerdict(s, key, check, captured !== 0);
  s.moves.push({ from, to, piece, captured, check, notation, quietBefore: s.quiet });
  s.keys.push(key);
  s.quiet = captured !== 0 ? 0 : s.quiet + 1;
  s.side = enemy;
  s.currentSeat = seatOfSide(s, enemy);
  s.inCheck = check;
  s.seq += 1;
  const opp = s.players.find((p) => p.side === enemy)!;

  if (!xqHasLegalMove(s.board, enemy)) {
    finish(s, [mover.seatIndex], check ? 'checkmate' : 'stalemate');
    pushLog(s, `${mover.nickname} ${notation}，${check ? '绝杀' : `${opp.nickname} 无子可走（困毙）`}，${mover.nickname} 获胜！`);
    return;
  }
  if (verdict === 'mover_loses') {
    finish(s, [opp.seatIndex], 'perpetual_check');
    pushLog(s, `${mover.nickname} ${notation}，长将三次重复局面，判负；${opp.nickname} 获胜`);
    return;
  }
  if (verdict === 'mover_wins') {
    finish(s, [mover.seatIndex], 'perpetual_check');
    pushLog(s, `${opp.nickname} 长将三次重复局面，判负；${mover.nickname} 获胜`);
    return;
  }
  if (verdict === 'draw') {
    finish(s, s.players.map((p) => p.seatIndex), 'repetition');
    pushLog(s, `${mover.nickname} ${notation}，同一局面第三次出现，判和`);
    return;
  }
  if (s.quiet >= XQ_QUIET_LIMIT) {
    finish(s, s.players.map((p) => p.seatIndex), 'move_limit');
    pushLog(s, '双方 60 回合未吃子，判和');
    return;
  }
  if (captured !== 0 && xqDeadMaterial(s.board)) {
    finish(s, s.players.map((p) => p.seatIndex), 'material');
    pushLog(s, '双方都没有过河进攻的子力了，判和');
    return;
  }
  if (captured !== 0) pushLog(s, `${mover.nickname} ${notation}，吃掉${opp.nickname}的一子${check ? '，将军！' : ''}`);
  else if (check) pushLog(s, `${mover.nickname} ${notation}，将军！`);
}

export function applyXiangqi(prev: XqState, seat: number, action: XqAction): XqState {
  if (prev.phase !== 'play') throw new Error('对局已经结束');
  if (!prev.players.some((p) => p.seatIndex === seat)) throw new Error('你不在这盘棋里');
  const s: XqState = structuredClone(prev);
  const actor = s.players.find((p) => p.seatIndex === seat)!;

  switch (action.type) {
    case 'move': {
      if (s.request) throw new Error('先处理对方的请求');
      if (s.currentSeat !== seat || actor.side !== s.side) throw new Error('还没轮到你');
      const { from, to } = action;
      if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from >= 90 || to < 0 || to >= 90) {
        throw new Error('走法不在棋盘上');
      }
      const piece = s.board[from];
      if (piece === 0 || (piece > 0 ? 1 : -1) !== actor.side) throw new Error('只能走自己的棋子');
      if (!xqLegalTargets(s.board, from).includes(to)) {
        throw new Error('这步不合规则（可能蹩马腿、塞象眼，或会让自己的将帅被将）');
      }
      playMove(s, from, to);
      return s;
    }
    case 'request': {
      if (action.kind !== 'undo' && action.kind !== 'draw') throw new Error('请求无效');
      if (s.request) throw new Error('已经有一个请求在等回复');
      if (!xqCanRequest(s, seat, action.kind)) {
        if (action.kind === 'undo' && xqUndoCount(s, seat) === 0) throw new Error('你还没有走棋，没有可悔的棋');
        if (action.kind === 'draw' && s.moves.length < 10) throw new Error('开局前几步不能求和');
        throw new Error('对方刚拒绝过，下一步之后才能再提');
      }
      s.request = { kind: action.kind, fromSeat: seat };
      s.seq += 1;
      pushLog(s, `${actor.nickname} 请求${action.kind === 'undo' ? '悔棋' : '和棋'}`);
      return s;
    }
    case 'cancel_request': {
      if (!s.request || s.request.fromSeat !== seat) throw new Error('没有可撤回的请求');
      pushLog(s, `${actor.nickname} 撤回了${s.request.kind === 'undo' ? '悔棋' : '和棋'}请求`);
      s.request = null;
      s.seq += 1;
      return s;
    }
    case 'respond': {
      const req = s.request;
      if (!req || req.fromSeat === seat) throw new Error('没有需要你回复的请求');
      if (typeof action.accept !== 'boolean') throw new Error('回复无效');
      const asker = s.players.find((p) => p.seatIndex === req.fromSeat)!;
      s.request = null;
      s.seq += 1;
      if (!action.accept) {
        s.refused[`${req.fromSeat}:${req.kind}`] = s.moves.length;
        pushLog(s, `${actor.nickname} 拒绝了${asker.nickname}的${req.kind === 'undo' ? '悔棋' : '和棋'}请求`);
        return s;
      }
      if (req.kind === 'draw') {
        finish(s, s.players.map((p) => p.seatIndex), 'agreed');
        pushLog(s, `${actor.nickname} 同意和棋，双方握手言和`);
        return s;
      }
      const n = xqUndoCount(s, req.fromSeat);
      for (let i = 0; i < n; i++) {
        const m = s.moves.pop()!;
        s.keys.pop();
        s.board[m.from] = m.piece;
        s.board[m.to] = m.captured;
        s.quiet = m.quietBefore;
        s.side = m.piece > 0 ? 1 : -1;
      }
      s.currentSeat = seatOfSide(s, s.side);
      s.inCheck = xqInCheck(s.board, s.side);
      asker.undosUsed += 1;
      s.refused = {};
      pushLog(s, `${actor.nickname} 同意悔棋，${asker.nickname} 收回 ${n} 步`);
      return s;
    }
    case 'resign': {
      const opp = otherSeat(s, seat);
      finish(s, [opp], 'resign');
      s.seq += 1;
      pushLog(s, `${actor.nickname}（${xqSideName(actor.side)}）认输，${s.players.find((p) => p.seatIndex === opp)?.nickname ?? ''} 获胜`);
      return s;
    }
    default:
      throw new Error('未知操作');
  }
}

export function projectXiangqi(s: XqState, viewer: number | null): XqView {
  const { keys: _keys, ...rest } = structuredClone(s);
  return { ...rest, viewer };
}

function activeSeats(s: XqState): number[] {
  if (s.phase !== 'play') return [];
  if (s.request) return [otherSeat(s, s.request.fromSeat)];
  return [s.currentSeat];
}

const REASON_CODE: Record<XqEndReason, number> = {
  checkmate: 1, stalemate: 2, resign: 3, perpetual_check: 4, repetition: 0, move_limit: 0, material: 0, agreed: 0,
};

export const xiangqiEngine: GameEngine<XqState, XqAction, XqConfig, XqView> = {
  gameType: 'xiangqi',
  supportsBotLevels: true,
  getDefaultConfig: () => ({ first: 'random' }),
  normalizeConfig: normalizeXqConfig,
  createInitialState: (seats, config, rng) => createXiangqi(seats, normalizeXqConfig(config), rng ?? Math.random),
  projectStateForViewer: projectXiangqi,
  getCurrentTurnSeat: (s) => activeSeats(s)[0] ?? null,
  getActiveSeats: activeSeats,
  getLegalActions: xqLegalActions,
  applyAction: (s, seat, action) => {
    const next = applyXiangqi(s, seat, action);
    return { state: next, finished: next.phase === 'finished' };
  },
  chooseBotAction: (s, seat, rng, level?: BotLevel) =>
    activeSeats(s).includes(seat) ? xqBot(s, seat, level ?? 'normal', rng ?? Math.random) : null,
  extractMatchResult(s) {
    const draw = s.winners.length !== 1;
    const participants: MatchParticipantResult[] = [...s.players]
      .sort((a, b) => Number(s.winners.includes(b.seatIndex)) - Number(s.winners.includes(a.seatIndex)) || a.seatIndex - b.seatIndex)
      .map((p) => {
        const won = !draw && s.winners.includes(p.seatIndex);
        const captures = s.moves.filter((m) => m.captured !== 0 && (m.piece > 0 ? 1 : -1) === p.side).length;
        return {
          seatIndex: p.seatIndex,
          userId: p.userId,
          nickname: p.nickname,
          avatarId: p.avatarId,
          isBot: p.isBot,
          rank: draw || won ? 1 : 2,
          score: won ? 1 : 0,
          stats: {
            won: won ? 1 : 0,
            draw: draw ? 1 : 0,
            red: p.side === 1 ? 1 : 0,
            moves: s.moves.filter((m) => (m.piece > 0 ? 1 : -1) === p.side).length,
            captures,
            reason: s.endReason ? REASON_CODE[s.endReason] : 0,
          },
        };
      });
    return { winnerSeatIndex: draw ? -1 : s.winners[0], participants };
  },
};
