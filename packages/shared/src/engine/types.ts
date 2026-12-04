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
  /**
   * Timed games: when the server should next send the engine a `{ type: 'tick' }` action (server ms),
   * or null when nothing is waiting on the clock. Clients can never send `tick` (it has no action schema).
   */
  getNextDeadline?(state: TState): number | null;
  projectStateForViewer(state: TState, viewerSeatIndex: number | null): TView;
  extractMatchResult(state: TState): {
    winnerSeatIndex: number;
    participants: MatchParticipantResult[];
  };
}
