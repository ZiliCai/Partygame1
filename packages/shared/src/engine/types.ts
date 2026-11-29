import type { BotLevel, GameType, MatchParticipantResult, RoomSeat } from '../types/common.js';

export interface EngineActionOutcome<TState> {
  state: TState;
  finished: boolean;
}

export interface GameEngine<TState, TAction, TConfig, TView = TState> {
  readonly gameType: GameType;
  readonly supportsBotLevels?: boolean;
  getDefaultConfig(): TConfig;
  normalizeConfig(raw: unknown): TConfig;
  createInitialState(
    seats: RoomSeat[],
    config: TConfig,
    rng?: () => number,
  ): TState;
  getLegalActions(state: TState, seatIndex: number): TAction[];
  applyAction(
    state: TState,
    seatIndex: number,
    action: TAction,
    rng?: () => number,
  ): EngineActionOutcome<TState>;
  chooseBotAction(state: TState, seatIndex: number, rng?: () => number, level?: BotLevel): TAction | null;
  getCurrentTurnSeat(state: TState): number | null;
  /** Simultaneous games: every seat that still has to act. Overrides getCurrentTurnSeat for bot scheduling. */
  getActiveSeats?(state: TState): number[];
  projectStateForViewer(state: TState, viewerSeatIndex: number | null): TView;
  extractMatchResult(state: TState): {
    winnerSeatIndex: number;
    participants: MatchParticipantResult[];
  };
}
