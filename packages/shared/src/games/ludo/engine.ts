import type { GameEngine } from '../../engine/types.js';
import type { MatchParticipantResult, RoomSeat } from '../../types/common.js';
import {
  assignLudoColors,
  GOAL_PROGRESS,
  HOME_LANE_START,
  isOwnColorProgress,
  LAST_JUMP_PROGRESS,
  RING_STEPS,
  LUDO_COLOR_META,
  SHORTCUT_CROSS_COLOR,
  SHORTCUT_CROSS_HOME_PROGRESS,
  SHORTCUT_END_PROGRESS,
  SHORTCUT_START_PROGRESS,
  toGlobalRingIndex,
} from './board.js';
import type {
  LudoAction,
  LudoColor,
  LudoConfig,
  LudoEventLog,
  LudoPlayerState,
  LudoState,
} from './types.js';

const MAX_LOGS = 20;

export function getDefaultLudoConfig(): LudoConfig {
  return {
    takeoffRule: 'five_or_six',
    // Optional house rule: off by default, so planes sharing a tile still move one at a time
    stackingEnabled: false,
    threeSixesPenalty: true,
  };
}

export function normalizeLudoConfig(raw: unknown): LudoConfig {
  const def = getDefaultLudoConfig();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;
  return {
    takeoffRule: obj.takeoffRule === 'six_only' ? 'six_only' : 'five_or_six',
    stackingEnabled:
      typeof obj.stackingEnabled === 'boolean' ? obj.stackingEnabled : def.stackingEnabled,
    threeSixesPenalty:
      typeof obj.threeSixesPenalty === 'boolean' ? obj.threeSixesPenalty : def.threeSixesPenalty,
  };
}

function canTakeoffWithRoll(roll: number, rule: LudoConfig['takeoffRule']): boolean {
  return rule === 'six_only' ? roll === 6 : roll === 5 || roll === 6;
}

function appendLog(
  logs: LudoEventLog[],
  player: LudoPlayerState,
  kind: LudoEventLog['kind'],
  text: string,
  turnCount: number,
): LudoEventLog[] {
  const entry: LudoEventLog = {
    id: `${turnCount}-${logs.length}-${Math.random().toString(36).slice(2, 6)}`,
    seatIndex: player.seatIndex,
    color: player.color,
    kind,
    text,
  };
  const next = [...logs, entry];
  return next.length > MAX_LOGS ? next.slice(next.length - MAX_LOGS) : next;
}

function isPlayerFinished(player: LudoPlayerState): boolean {
  return player.pieces.every((p) => p.progress === GOAL_PROGRESS);
}

function clonePlayers(players: LudoPlayerState[]): LudoPlayerState[] {
  return players.map((pl) => ({
    ...pl,
    pieces: pl.pieces.map((pc) => ({ ...pc })),
  }));
}

function findMovablePieceIds(player: LudoPlayerState, roll: number, config: LudoConfig): number[] {
  const ids: number[] = [];
  for (const piece of player.pieces) {
    if (piece.progress === GOAL_PROGRESS) continue;
    if (piece.progress === -2) {
      if (canTakeoffWithRoll(roll, config.takeoffRule)) {
        ids.push(piece.id);
      }
      continue;
    }
    ids.push(piece.id);
  }
  return ids;
}

function advanceProgress(current: number, roll: number): number {
  const start = current === -1 ? 0 : current;
  const raw = start + roll;
  if (raw <= GOAL_PROGRESS) return raw;
  // Bounce back from the goal
  return GOAL_PROGRESS - (raw - GOAL_PROGRESS);
}

function resolveRingCapture(
  players: LudoPlayerState[],
  attackerIdx: number,
  attackerStackIds: number[],
  ringIdx: number,
  stackingEnabled: boolean,
  logs: LudoEventLog[],
  turnCount: number,
): { bouncedAttacker: boolean; logs: LudoEventLog[] } {
  const attacker = players[attackerIdx];
  const attackerSize = attackerStackIds.length;
  let nextLogs = logs;

  for (let i = 0; i < players.length; i++) {
    if (i === attackerIdx) continue;
    const defender = players[i];
    const hits = defender.pieces.filter(
      (pc) => toGlobalRingIndex(defender.color, pc.progress) === ringIdx,
    );
    if (hits.length === 0) continue;

    if (stackingEnabled && hits.length > attackerSize) {
      // Smaller stack bounces off fortified stack
      for (const id of attackerStackIds) {
        const piece = attacker.pieces.find((p) => p.id === id);
        if (piece) piece.progress = -2;
      }
      defender.captures += attackerSize;
      nextLogs = appendLog(
        nextLogs,
        defender,
        'capture',
        `${LUDO_COLOR_META[defender.color].name}编队防守反击，弹回了${LUDO_COLOR_META[attacker.color].name}`,
        turnCount,
      );
      return { bouncedAttacker: true, logs: nextLogs };
    }

    for (const hit of hits) {
      hit.progress = -2;
    }
    attacker.captures += hits.length;
    nextLogs = appendLog(
      nextLogs,
      attacker,
      'capture',
      `${LUDO_COLOR_META[attacker.color].name}撞击${LUDO_COLOR_META[defender.color].name}${hits.length > 1 ? ` ${hits.length} 架飞机` : ''}回基地！`,
      turnCount,
    );
  }

  return { bouncedAttacker: false, logs: nextLogs };
}

function resolveShortcutCrossCapture(
  players: LudoPlayerState[],
  attackerIdx: number,
  attackerSize: number,
  logs: LudoEventLog[],
  turnCount: number,
): LudoEventLog[] {
  const attacker = players[attackerIdx];
  const crossColor = SHORTCUT_CROSS_COLOR[attacker.color];
  let nextLogs = logs;
  void attackerSize;

  for (let i = 0; i < players.length; i++) {
    if (i === attackerIdx) continue;
    const target = players[i];
    if (target.color !== crossColor) continue;
    const hits = target.pieces.filter((pc) => pc.progress === SHORTCUT_CROSS_HOME_PROGRESS);
    if (hits.length === 0) continue;
    for (const hit of hits) {
      hit.progress = -2;
    }
    attacker.captures += hits.length;
    nextLogs = appendLog(
      nextLogs,
      attacker,
      'capture',
      `${LUDO_COLOR_META[attacker.color].name}飞跃航线击落${LUDO_COLOR_META[target.color].name}！`,
      turnCount,
    );
  }
  return nextLogs;
}

function nextTurnIndex(players: LudoPlayerState[], fromIdx: number): number {
  const count = players.length;
  for (let offset = 1; offset <= count; offset++) {
    const idx = (fromIdx + offset) % count;
    if (!isPlayerFinished(players[idx])) return idx;
  }
  return fromIdx;
}

function computeRankings(players: LudoPlayerState[]): LudoPlayerState[] {
  const sorted = [...players].sort((a, b) => {
    if (a.finishedRank !== null && b.finishedRank !== null) {
      return a.finishedRank - b.finishedRank;
    }
    if (a.finishedRank !== null) return -1;
    if (b.finishedRank !== null) return 1;

    const aDone = a.pieces.filter((p) => p.progress === GOAL_PROGRESS).length;
    const bDone = b.pieces.filter((p) => p.progress === GOAL_PROGRESS).length;
    if (aDone !== bDone) return bDone - aDone;

    const aProgress = a.pieces.reduce((sum, p) => sum + Math.max(p.progress, 0), 0);
    const bProgress = b.pieces.reduce((sum, p) => sum + Math.max(p.progress, 0), 0);
    if (aProgress !== bProgress) return bProgress - aProgress;

    return b.captures - a.captures;
  });
  return sorted;
}

function simulateMoveScore(
  state: LudoState,
  seatIndex: number,
  pieceId: number,
): number {
  const playerIdx = state.players.findIndex((p) => p.seatIndex === seatIndex);
  const player = state.players[playerIdx];
  const piece = player.pieces.find((p) => p.id === pieceId);
  const roll = state.lastRoll;
  if (!piece || roll === null) return -999;

  if (piece.progress === -2) {
    // Takeoff from hangar is high priority early on
    const activeCount = player.pieces.filter((p) => p.progress >= -1 && p.progress < GOAL_PROGRESS).length;
    return activeCount === 0 ? 120 : 65;
  }

  const nextState = ludoEngine.applyAction(state, seatIndex, { type: 'move', pieceId }).state;
  const nextPlayer = nextState.players[playerIdx];
  const movedPiece = nextPlayer.pieces.find((p) => p.id === pieceId)!;

  let score = 0;
  if (movedPiece.progress === -2) {
    // Bounced by a bigger stack
    return -500;
  }
  if (movedPiece.progress === GOAL_PROGRESS) {
    score += 300;
  }
  const captureDelta = nextPlayer.captures - player.captures;
  score += captureDelta * 180;
  const flightDelta = nextPlayer.flights - player.flights;
  score += flightDelta * 90;

  if (movedPiece.progress >= HOME_LANE_START && piece.progress < HOME_LANE_START) {
    score += 110;
  }
  if (movedPiece.progress > piece.progress) {
    score += movedPiece.progress - piece.progress;
  } else {
    // Bounce back penalty
    score -= 20;
  }
  return score;
}

export const ludoEngine: GameEngine<LudoState, LudoAction, LudoConfig, LudoState> = {
  gameType: 'ludo',

  getDefaultConfig: getDefaultLudoConfig,
  normalizeConfig: normalizeLudoConfig,

  createInitialState(seats: RoomSeat[], config: LudoConfig): LudoState {
    const colors = assignLudoColors(seats.length);
    const players: LudoPlayerState[] = seats.map((seat, idx) => ({
      seatIndex: seat.seatIndex,
      userId: seat.userId,
      nickname: seat.nickname,
      avatarId: seat.avatarId,
      isBot: seat.isBot,
      color: colors[idx],
      pieces: [0, 1, 2, 3].map((id) => ({ id, progress: -2 })),
      captures: 0,
      flights: 0,
      finishedRank: null,
    }));

    return {
      config: normalizeLudoConfig(config),
      players,
      currentTurnIdx: 0,
      phase: 'roll',
      lastRoll: null,
      consecutiveSixes: 0,
      turnCount: 1,
      winnerSeatIndex: null,
      logs: [
        {
          id: 'init',
          seatIndex: players[0].seatIndex,
          color: players[0].color,
          kind: 'roll',
          text: `对局开始！轮到${LUDO_COLOR_META[players[0].color].name}（${players[0].nickname}）掷骰子`,
        },
      ],
      startedAt: Date.now(),
    };
  },

  getCurrentTurnSeat(state: LudoState): number | null {
    if (state.phase === 'finished') return null;
    return state.players[state.currentTurnIdx]?.seatIndex ?? null;
  },

  getLegalActions(state: LudoState, seatIndex: number): LudoAction[] {
    if (state.phase === 'finished') return [];
    const current = state.players[state.currentTurnIdx];
    if (!current || current.seatIndex !== seatIndex) return [];

    if (state.phase === 'roll') {
      return [{ type: 'roll' }];
    }

    if (state.phase === 'move' && state.lastRoll !== null) {
      return findMovablePieceIds(current, state.lastRoll, state.config).map((pieceId) => ({
        type: 'move',
        pieceId,
      }));
    }

    return [];
  },

  applyAction(
    state: LudoState,
    seatIndex: number,
    action: LudoAction,
    rng: () => number = Math.random,
  ) {
    if (state.phase === 'finished') {
      throw new Error('对局已结束');
    }

    const currentIdx = state.currentTurnIdx;
    const players = clonePlayers(state.players);
    const current = players[currentIdx];

    if (!current || current.seatIndex !== seatIndex) {
      throw new Error('尚未轮到你的回合');
    }

    let logs = [...state.logs];
    let turnCount = state.turnCount;

    if (action.type === 'roll') {
      if (state.phase !== 'roll') {
        throw new Error('当前需要先选择要移动的棋子');
      }

      const roll = Math.min(6, Math.max(1, Math.floor(rng() * 6) + 1));
      const nextConsecutiveSixes = roll === 6 ? state.consecutiveSixes + 1 : 0;

      // Check three-sixes penalty
      if (state.config.threeSixesPenalty && nextConsecutiveSixes >= 3) {
        const activePieces = current.pieces
          .filter((p) => p.progress >= -1 && p.progress < GOAL_PROGRESS)
          .sort((a, b) => b.progress - a.progress);
        let penaltyMsg = `${LUDO_COLOR_META[current.color].name}连续掷出三个 6！`;
        if (activePieces.length > 0) {
          activePieces[0].progress = -2;
          penaltyMsg += '最靠前的一架飞机返回基地，回合结束。';
        } else {
          penaltyMsg += '本回合跳过。';
        }
        logs = appendLog(logs, current, 'penalty', penaltyMsg, turnCount);
        const nextIdx = nextTurnIndex(players, currentIdx);
        return {
          finished: false,
          state: {
            ...state,
            players,
            currentTurnIdx: nextIdx,
            phase: 'roll',
            lastRoll: roll,
            consecutiveSixes: 0,
            turnCount: turnCount + 1,
            logs,
          },
        };
      }

      const movable = findMovablePieceIds(current, roll, state.config);
      if (movable.length === 0) {
        logs = appendLog(
          logs,
          current,
          'pass',
          `${LUDO_COLOR_META[current.color].name}掷出了 ${roll} 点，暂无可移动棋子`,
          turnCount,
        );
        const nextIdx = nextTurnIndex(players, currentIdx);
        return {
          finished: false,
          state: {
            ...state,
            players,
            currentTurnIdx: nextIdx,
            phase: 'roll',
            lastRoll: roll,
            consecutiveSixes: 0,
            turnCount: turnCount + 1,
            logs,
          },
        };
      }

      logs = appendLog(
        logs,
        current,
        'roll',
        `${LUDO_COLOR_META[current.color].name}掷出了 ${roll} 点`,
        turnCount,
      );

      return {
        finished: false,
        state: {
          ...state,
          players,
          phase: 'move',
          lastRoll: roll,
          consecutiveSixes: nextConsecutiveSixes,
          logs,
        },
      };
    }

    // action.type === 'move'
    if (state.phase !== 'move' || state.lastRoll === null) {
      throw new Error('请先掷骰子');
    }

    const roll = state.lastRoll;
    const movable = findMovablePieceIds(current, roll, state.config);
    if (!movable.includes(action.pieceId)) {
      throw new Error('该棋子当前无法移动');
    }

    const piece = current.pieces.find((p) => p.id === action.pieceId)!;

    if (piece.progress === -2) {
      piece.progress = -1;
      logs = appendLog(
        logs,
        current,
        'takeoff',
        `${LUDO_COLOR_META[current.color].name}飞机起飞进入停机坪！`,
        turnCount,
      );
    } else {
      // Determine stacked piece IDs if on outer ring and stacking is enabled
      let movingIds = [piece.id];
      if (
        state.config.stackingEnabled &&
        piece.progress >= 1 &&
        piece.progress <= RING_STEPS
      ) {
        const sameTile = current.pieces
          .filter((p) => p.progress === piece.progress)
          .map((p) => p.id);
        if (sameTile.length > 0) {
          movingIds = sameTile;
        }
      }

      const startProgress = piece.progress;
      let targetProgress = advanceProgress(startProgress, roll);
      let bounced = false;

      const setGroupProgress = (val: number) => {
        for (const id of movingIds) {
          const pc = current.pieces.find((p) => p.id === id);
          if (pc) pc.progress = val;
        }
      };

      setGroupProgress(targetProgress);

      if (movingIds.length > 1) {
        logs = appendLog(
          logs,
          current,
          'move',
          `${LUDO_COLOR_META[current.color].name}${movingIds.length}机编队前进了 ${roll} 步`,
          turnCount,
        );
      }

      // Outer ring interactions (captures, +4 jumps, +12 shortcut flight)
      if (targetProgress >= 1 && targetProgress <= RING_STEPS) {
        const landRing = toGlobalRingIndex(current.color, targetProgress)!;
        const firstCheck = resolveRingCapture(
          players,
          currentIdx,
          movingIds,
          landRing,
          state.config.stackingEnabled,
          logs,
          turnCount,
        );
        logs = firstCheck.logs;
        bounced = firstCheck.bouncedAttacker;

        if (!bounced) {
          if (targetProgress === SHORTCUT_START_PROGRESS) {
            // Direct hit on shortcut launch tile: +12 flight, then +4 jump
            targetProgress = SHORTCUT_END_PROGRESS;
            setGroupProgress(targetProgress);
            current.flights += 1;
            logs = appendLog(
              logs,
              current,
              'flight',
              `${LUDO_COLOR_META[current.color].name}触发超级飞跃捷径！`,
              turnCount,
            );
            logs = resolveShortcutCrossCapture(players, currentIdx, movingIds.length, logs, turnCount);

            const postFlightRing = toGlobalRingIndex(current.color, targetProgress)!;
            const midCheck = resolveRingCapture(
              players,
              currentIdx,
              movingIds,
              postFlightRing,
              state.config.stackingEnabled,
              logs,
              turnCount,
            );
            logs = midCheck.logs;
            bounced = midCheck.bouncedAttacker;

            if (!bounced) {
              targetProgress += 4;
              setGroupProgress(targetProgress);
              logs = appendLog(
                logs,
                current,
                'jump',
                `${LUDO_COLOR_META[current.color].name}顺势同色连跳 4 格！`,
                turnCount,
              );
              const postJumpRing = toGlobalRingIndex(current.color, targetProgress)!;
              const finalCheck = resolveRingCapture(
                players,
                currentIdx,
                movingIds,
                postJumpRing,
                state.config.stackingEnabled,
                logs,
                turnCount,
              );
              logs = finalCheck.logs;
            }
          } else if (isOwnColorProgress(targetProgress) && targetProgress <= LAST_JUMP_PROGRESS) {
            // Same-color +4 jump
            targetProgress += 4;
            setGroupProgress(targetProgress);
            logs = appendLog(
              logs,
              current,
              'jump',
              `${LUDO_COLOR_META[current.color].name}同色跳格前进 4 格！`,
              turnCount,
            );
            const jumpRing = toGlobalRingIndex(current.color, targetProgress)!;
            const jumpCheck = resolveRingCapture(
              players,
              currentIdx,
              movingIds,
              jumpRing,
              state.config.stackingEnabled,
              logs,
              turnCount,
            );
            logs = jumpCheck.logs;
            bounced = jumpCheck.bouncedAttacker;

            if (!bounced && targetProgress === SHORTCUT_START_PROGRESS) {
              // Landed on 14 -> jumped to 18 -> now fly +12 to 30
              targetProgress = SHORTCUT_END_PROGRESS;
              setGroupProgress(targetProgress);
              current.flights += 1;
              logs = appendLog(
                logs,
                current,
                'flight',
                `${LUDO_COLOR_META[current.color].name}连跳触发飞跃捷径！`,
                turnCount,
              );
              logs = resolveShortcutCrossCapture(
                players,
                currentIdx,
                movingIds.length,
                logs,
                turnCount,
              );
              const endRing = toGlobalRingIndex(current.color, targetProgress)!;
              const endCheck = resolveRingCapture(
                players,
                currentIdx,
                movingIds,
                endRing,
                state.config.stackingEnabled,
                logs,
                turnCount,
              );
              logs = endCheck.logs;
            }
          }
        }
      } else if (targetProgress === GOAL_PROGRESS) {
        logs = appendLog(
          logs,
          current,
          'finish',
          `${LUDO_COLOR_META[current.color].name}一架飞机安全抵达终点！`,
          turnCount,
        );
      }
    }

    // Check victory
    if (isPlayerFinished(current)) {
      current.finishedRank = 1;
      const ranked = computeRankings(players);
      ranked.forEach((pl, idx) => {
        pl.finishedRank = idx + 1;
      });
      logs = appendLog(
        logs,
        current,
        'finish',
        `恭喜${LUDO_COLOR_META[current.color].name}（${current.nickname}）全部飞机抵达终点，赢得胜利！`,
        turnCount,
      );
      return {
        finished: true,
        state: {
          ...state,
          players,
          phase: 'finished',
          winnerSeatIndex: current.seatIndex,
          logs,
        },
      };
    }

    // Bonus turn on 6
    if (roll === 6) {
      logs = appendLog(
        logs,
        current,
        'roll',
        `${LUDO_COLOR_META[current.color].name}掷出 6 点，获得额外一回合！`,
        turnCount,
      );
      return {
        finished: false,
        state: {
          ...state,
          players,
          phase: 'roll',
          turnCount: turnCount + 1,
          logs,
        },
      };
    }

    const nextIdx = nextTurnIndex(players, currentIdx);
    return {
      finished: false,
      state: {
        ...state,
        players,
        currentTurnIdx: nextIdx,
        phase: 'roll',
        consecutiveSixes: 0,
        turnCount: turnCount + 1,
        logs,
      },
    };
  },

  chooseBotAction(state: LudoState, seatIndex: number, rng: () => number = Math.random): LudoAction | null {
    const legal = ludoEngine.getLegalActions(state, seatIndex);
    if (legal.length === 0) return null;
    if (legal.length === 1) return legal[0];

    let bestAction = legal[0];
    let bestScore = -Infinity;
    for (const action of legal) {
      if (action.type !== 'move') continue;
      const score = simulateMoveScore(state, seatIndex, action.pieceId) + rng() * 2;
      if (score > bestScore) {
        bestScore = score;
        bestAction = action;
      }
    }
    return bestAction;
  },

  projectStateForViewer(state: LudoState): LudoState {
    // Ludo has open information for all players & spectators
    return state;
  },

  extractMatchResult(state: LudoState): {
    winnerSeatIndex: number;
    participants: MatchParticipantResult[];
  } {
    const ranked = computeRankings(state.players);
    const winnerSeatIndex = ranked[0]?.seatIndex ?? 0;
    const participants: MatchParticipantResult[] = ranked.map((pl, idx) => {
      const finishedPieces = pl.pieces.filter((p) => p.progress === GOAL_PROGRESS).length;
      const progressScore = pl.pieces.reduce((sum, p) => sum + Math.max(p.progress, 0), 0);
      return {
        seatIndex: pl.seatIndex,
        userId: pl.userId,
        nickname: pl.nickname,
        avatarId: pl.avatarId,
        isBot: pl.isBot,
        rank: pl.finishedRank ?? idx + 1,
        score: finishedPieces * 100 + progressScore,
        stats: {
          finishedPieces,
          captures: pl.captures,
          flights: pl.flights,
        },
      };
    });

    return { winnerSeatIndex, participants };
  },
};
