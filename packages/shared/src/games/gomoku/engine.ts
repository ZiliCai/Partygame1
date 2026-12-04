import type { GameEngine } from '../../engine/types.js';
import type { BotLevel, MatchParticipantResult, RoomSeat } from '../../types/common.js';
import { gomokuBot } from './bot.js';
import {
  GOMOKU_SIZE,
  gomokuCanRequest,
  gomokuColorName,
  gomokuFiveAt,
  gomokuForbiddenReason,
  gomokuLegalActions,
  gomokuPointName,
  gomokuUndoCount,
} from './rules.js';
import type {
  GomokuAction,
  GomokuColor,
  GomokuConfig,
  GomokuEndReason,
  GomokuState,
  GomokuView,
} from './types.js';

const LOG_MAX = 40;

export const GOMOKU_BOT_DESCRIPTIONS: Record<BotLevel, string> = {
  easy: '会连会堵，但常常看漏活三，适合刚上手。',
  normal: '攻守兼顾，看得出活三冲四，能下出像样的一盘。',
  hard: '会算连续冲四的杀法，也会提前拆掉你的双三。',
};

export function normalizeGomokuConfig(raw: unknown): GomokuConfig {
  const cfg = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Partial<GomokuConfig>) : {};
  return {
    // Only the free rule set is played for now; 'renju' is kept for black's forbidden moves later.
    ruleset: 'free',
    first: cfg.first === 'seat0' || cfg.first === 'seat1' ? cfg.first : 'random',
  };
}

function pushLog(s: GomokuState, line: string) {
  s.log.push(line);
  if (s.log.length > LOG_MAX) s.log.splice(0, s.log.length - LOG_MAX);
}

function nameOf(s: GomokuState, seat: number): string {
  return s.players.find((p) => p.seatIndex === seat)?.nickname ?? '';
}

export function createGomoku(seats: RoomSeat[], config: GomokuConfig, rng: () => number = Math.random): GomokuState {
  const ordered = [...seats].sort((a, b) => a.seatIndex - b.seatIndex).slice(0, 2);
  const blackPos = config.first === 'seat0' ? 0 : config.first === 'seat1' ? 1 : rng() < 0.5 ? 0 : 1;
  const players = ordered.map((seat, i) => ({
    seatIndex: seat.seatIndex,
    userId: seat.userId,
    nickname: seat.nickname,
    avatarId: seat.avatarId,
    isBot: seat.isBot,
    color: (i === blackPos ? 0 : 1) as GomokuColor,
    stones: 0,
    undosUsed: 0,
  }));
  const black = players.find((p) => p.color === 0)!;
  const s: GomokuState = {
    phase: 'play',
    config: { ...config },
    size: GOMOKU_SIZE,
    board: Array(GOMOKU_SIZE * GOMOKU_SIZE).fill(-1),
    moves: [],
    currentSeat: black.seatIndex,
    request: null,
    refused: {},
    winners: [],
    endReason: null,
    winLine: [],
    seq: 0,
    log: [],
    players,
  };
  pushLog(s, `${black.nickname} 执黑先行，${players.find((p) => p.color === 1)?.nickname ?? ''} 执白`);
  return s;
}

function finish(s: GomokuState, winners: number[], reason: GomokuEndReason) {
  s.phase = 'finished';
  s.request = null;
  s.winners = winners;
  s.endReason = reason;
}

function otherSeat(s: GomokuState, seat: number): number {
  return s.players.find((p) => p.seatIndex !== seat)?.seatIndex ?? seat;
}

export function applyGomoku(prev: GomokuState, seat: number, action: GomokuAction): GomokuState {
  if (prev.phase !== 'play') throw new Error('对局已经结束');
  const me = prev.players.find((p) => p.seatIndex === seat);
  if (!me) throw new Error('你不在这盘棋里');
  const s: GomokuState = structuredClone(prev);
  const actor = s.players.find((p) => p.seatIndex === seat)!;

  switch (action.type) {
    case 'place': {
      if (s.request) throw new Error('先处理对方的请求');
      if (s.currentSeat !== seat) throw new Error('还没轮到你');
      const idx = action.idx;
      if (!Number.isInteger(idx) || idx < 0 || idx >= s.board.length) throw new Error('落点不在棋盘上');
      if (s.board[idx] !== -1) throw new Error('这里已经有棋子了');
      const forbidden = gomokuForbiddenReason(s.board, idx, actor.color, s.config.ruleset);
      if (forbidden) throw new Error(forbidden);
      s.board[idx] = actor.color;
      s.moves.push(idx);
      actor.stones += 1;
      s.seq += 1;
      const line = gomokuFiveAt(s.board, idx, s.size);
      if (line.length >= 5) {
        s.winLine = line;
        finish(s, [seat], 'five');
        pushLog(s, `${actor.nickname} ${gomokuColorName(actor.color)}棋落在 ${gomokuPointName(idx, s.size)}，连成五子获胜！`);
        return s;
      }
      if (s.moves.length >= s.board.length) {
        finish(s, s.players.map((p) => p.seatIndex), 'full');
        pushLog(s, '棋盘已经下满，双方和棋');
        return s;
      }
      s.currentSeat = otherSeat(s, seat);
      return s;
    }
    case 'request': {
      if (action.kind !== 'undo' && action.kind !== 'draw') throw new Error('请求无效');
      if (s.request) throw new Error('已经有一个请求在等回复');
      if (!gomokuCanRequest(s, seat, action.kind)) {
        if (action.kind === 'undo' && gomokuUndoCount(s, seat) === 0) throw new Error('你还没有落子，没有可悔的棋');
        if (action.kind === 'draw' && s.moves.length < 10) throw new Error('开局前几手不能求和');
        throw new Error('对方刚拒绝过，下一手之后才能再提');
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
      const n = gomokuUndoCount(s, req.fromSeat);
      for (let i = 0; i < n; i++) {
        const idx = s.moves.pop()!;
        const owner = s.players.find((p) => p.color === s.board[idx]);
        if (owner) owner.stones -= 1;
        s.board[idx] = -1;
      }
      asker.undosUsed += 1;
      s.currentSeat = asker.seatIndex;
      s.refused = {};
      pushLog(s, `${actor.nickname} 同意悔棋，${asker.nickname} 收回 ${n} 手`);
      return s;
    }
    case 'resign': {
      const opp = otherSeat(s, seat);
      finish(s, [opp], 'resign');
      s.seq += 1;
      pushLog(s, `${actor.nickname} 认输，${nameOf(s, opp)} 获胜`);
      return s;
    }
    default:
      throw new Error('未知操作');
  }
}

export function projectGomoku(s: GomokuState, viewer: number | null): GomokuView {
  return { ...structuredClone(s), viewer };
}

/** Whose answer the table waits for: the one asked during a request, otherwise the side to move. */
function activeSeats(s: GomokuState): number[] {
  if (s.phase !== 'play') return [];
  if (s.request) return [otherSeat(s, s.request.fromSeat)];
  return [s.currentSeat];
}

export const gomokuEngine: GameEngine<GomokuState, GomokuAction, GomokuConfig, GomokuView> = {
  gameType: 'gomoku',
  supportsBotLevels: true,
  getDefaultConfig: () => ({ ruleset: 'free', first: 'random' }),
  normalizeConfig: normalizeGomokuConfig,
  createInitialState: (seats, config, rng) => createGomoku(seats, normalizeGomokuConfig(config), rng ?? Math.random),
  projectStateForViewer: projectGomoku,
  getCurrentTurnSeat: (s) => activeSeats(s)[0] ?? null,
  getActiveSeats: activeSeats,
  getLegalActions: gomokuLegalActions,
  applyAction: (s, seat, action) => {
    const next = applyGomoku(s, seat, action);
    return { state: next, finished: next.phase === 'finished' };
  },
  chooseBotAction: (s, seat, rng, level?: BotLevel) =>
    activeSeats(s).includes(seat) ? gomokuBot(s, seat, level ?? 'normal', rng ?? Math.random) : null,
  extractMatchResult(s) {
    const draw = s.winners.length !== 1;
    const reasonCode = s.endReason === 'five' ? 1 : s.endReason === 'resign' ? 2 : 0;
    const participants: MatchParticipantResult[] = [...s.players]
      .sort((a, b) => Number(s.winners.includes(b.seatIndex)) - Number(s.winners.includes(a.seatIndex)) || a.seatIndex - b.seatIndex)
      .map((p) => {
        const won = !draw && s.winners.includes(p.seatIndex);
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
            black: p.color === 0 ? 1 : 0,
            stones: p.stones,
            reason: reasonCode,
          },
        };
      });
    // A draw has no winner (stored as no winning user).
    return { winnerSeatIndex: draw ? -1 : s.winners[0], participants };
  },
};
