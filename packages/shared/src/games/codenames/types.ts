export type CnTeam = 'red' | 'blue';

export type CnRole = 'spymaster' | 'operative';

export type CnCardRole = 'red' | 'blue' | 'neutral' | 'assassin';

export type CnPhase = 'clue' | 'guess' | 'finished';

export type CnWinReason = 'cleared' | 'opponent_cleared' | 'assassin';

export interface CnConfig {
  hostRole: 'operative' | 'spymaster';
}

export interface CnCardState {
  index: number;
  word: string;
  role: CnCardRole;
  revealed: boolean;
  revealedBy: CnTeam | null;
  markedBy: number[];
}

export interface CnCardView {
  index: number;
  word: string;
  /** Null for operatives/spectators until the card is revealed or the match ends. */
  role: CnCardRole | null;
  revealed: boolean;
  revealedBy: CnTeam | null;
  markedBy: number[];
}

export interface CnPlayerStats {
  cluesGiven: number;
  guessesHit: number;
  guessesMissed: number;
  assassinHit: number;
}

export interface CnPlayerState {
  seatIndex: number;
  userId: string;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  team: CnTeam;
  role: CnRole;
  stats: CnPlayerStats;
}

export type CnPlayerView = CnPlayerState;

export interface CnClueRecord {
  id: number;
  turn: number;
  team: CnTeam;
  seat: number;
  word: string;
  /** -1 means unlimited (∞), 0 means zero-clue unlimited, 1..9 means exact target count. */
  count: number;
  guesses: Array<{
    index: number;
    word: string;
    role: CnCardRole;
    seat: number;
  }>;
}

export interface CnCurrentClue {
  team: CnTeam;
  seat: number;
  word: string;
  count: number;
  guessesMade: number;
  guessesRemaining: number;
}

export type CnEvent =
  | {
      seq: number;
      turn: number;
      kind: 'clue';
      team: CnTeam;
      seat: number;
      word: string;
      count: number;
    }
  | {
      seq: number;
      turn: number;
      kind: 'guess';
      team: CnTeam;
      seat: number;
      index: number;
      word: string;
      role: CnCardRole;
      endedTurn: boolean;
    }
  | {
      seq: number;
      turn: number;
      kind: 'pass';
      team: CnTeam;
      seat: number;
    }
  | {
      seq: number;
      turn: number;
      kind: 'game_end';
      winnerTeam: CnTeam;
      winReason: CnWinReason;
    };

export type CnAction =
  | { type: 'clue'; word: string; count: number }
  | { type: 'guess'; index: number }
  | { type: 'mark'; index: number }
  | { type: 'pass' };

export interface CnState {
  phase: CnPhase;
  config: CnConfig;
  turn: number;
  seq: number;
  firstTeam: CnTeam;
  turnTeam: CnTeam;
  leadOperative: Record<CnTeam, number>;
  remaining: Record<CnTeam, number>;
  currentClue: CnCurrentClue | null;
  cards: CnCardState[];
  clueHistory: CnClueRecord[];
  winnerTeam: CnTeam | null;
  winReason: CnWinReason | null;
  winners: number[];
  events: CnEvent[];
  log: string[];
  players: CnPlayerState[];
}

export interface CnView {
  phase: CnPhase;
  config: CnConfig;
  turn: number;
  seq: number;
  firstTeam: CnTeam;
  turnTeam: CnTeam;
  leadOperative: Record<CnTeam, number>;
  remaining: Record<CnTeam, number>;
  currentClue: CnCurrentClue | null;
  cards: CnCardView[];
  clueHistory: CnClueRecord[];
  winnerTeam: CnTeam | null;
  winReason: CnWinReason | null;
  winners: number[];
  events: CnEvent[];
  log: string[];
  players: CnPlayerView[];
  viewer: number | null;
  myTeam: CnTeam | null;
  myRole: CnRole | null;
}
