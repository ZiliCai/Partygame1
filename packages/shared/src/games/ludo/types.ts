export type LudoColor = 'red' | 'yellow' | 'blue' | 'green';

export interface LudoConfig {
  takeoffRule: 'six_only' | 'five_or_six';
  stackingEnabled: boolean;
  threeSixesPenalty: boolean;
}

export interface LudoPiece {
  id: number; // 0..3
  /**
   * -2 = hangar (base)
   * -1 = launch pad (ready to enter ring)
   * 1..50 = outer ring relative to player's entry (50 = tip of own home lane)
   * 51..55 = home lane
   * 56 = finished at the goal (arrow head)
   */
  progress: number;
}

export interface LudoPlayerState {
  seatIndex: number;
  userId: string;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  color: LudoColor;
  pieces: LudoPiece[];
  captures: number;
  flights: number;
  finishedRank: number | null;
}

export type LudoAction =
  | { type: 'roll' }
  | { type: 'move'; pieceId: number };

export interface LudoEventLog {
  id: string;
  seatIndex: number;
  color: LudoColor;
  text: string;
  kind: 'roll' | 'takeoff' | 'move' | 'jump' | 'flight' | 'capture' | 'penalty' | 'finish' | 'pass';
}

export interface LudoState {
  config: LudoConfig;
  players: LudoPlayerState[];
  currentTurnIdx: number; // index into players[]
  phase: 'roll' | 'move' | 'finished';
  lastRoll: number | null;
  consecutiveSixes: number;
  turnCount: number;
  winnerSeatIndex: number | null;
  logs: LudoEventLog[];
  startedAt: number;
}
