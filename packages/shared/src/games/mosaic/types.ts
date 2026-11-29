export type MosaicColor = 'cobalt' | 'amber' | 'crimson' | 'jade' | 'ink';

export type MosaicWallPreset = 'classic' | 'latin';

export interface MosaicConfig {
  wallPreset: MosaicWallPreset;
}

export interface MosaicPatternLine {
  color: MosaicColor | null;
  count: number;
}

export type MosaicFloorItem = MosaicColor | 'first';

export interface MosaicPlayerStats {
  tilesPlaced: number;
  rowsDone: number;
  colsDone: number;
  setsDone: number;
  floorPenalty: number;
  firstPicks: number;
}

export interface MosaicPlayerState {
  seatIndex: number;
  userId: string;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  score: number;
  lines: MosaicPatternLine[];
  wall: boolean[][];
  floor: MosaicFloorItem[];
  stats: MosaicPlayerStats;
}

export interface MosaicAction {
  type: 'pick';
  source: 'center' | number;
  color: MosaicColor;
  /** Row index 0..4, or -1 to send all picked tiles directly to the floor track. */
  targetRow: number;
}

export interface MosaicRoundDelta {
  wallPts: number;
  floorPts: number;
  bonusPts: number;
}

export type MosaicEvent =
  | { seq: number; round: number; kind: 'pick'; seat: number; source: 'center' | number; color: MosaicColor; count: number; targetRow: number; tookFirst: boolean }
  | { seq: number; round: number; kind: 'round_score'; deltas: Record<number, MosaicRoundDelta> }
  | { seq: number; round: number; kind: 'game_end'; winners: number[] };

export interface MosaicState {
  phase: 'draft' | 'finished';
  config: MosaicConfig;
  round: number;
  turnCount: number;
  seq: number;
  currentSeat: number;
  nextFirstPlayer: number;
  firstPlayerTokenInCenter: boolean;
  wallPattern: MosaicColor[][];
  factories: MosaicColor[][];
  center: MosaicColor[];
  bag: MosaicColor[];
  discard: MosaicColor[];
  lastRoundDeltas: Record<number, MosaicRoundDelta> | null;
  winners: number[];
  events: MosaicEvent[];
  log: string[];
  players: MosaicPlayerState[];
}

export interface MosaicView {
  phase: 'draft' | 'finished';
  config: MosaicConfig;
  round: number;
  turnCount: number;
  seq: number;
  currentSeat: number;
  nextFirstPlayer: number;
  firstPlayerTokenInCenter: boolean;
  wallPattern: MosaicColor[][];
  factories: MosaicColor[][];
  center: MosaicColor[];
  bagCount: number;
  discardCount: number;
  discardCounts: Record<MosaicColor, number>;
  lastRoundDeltas: Record<number, MosaicRoundDelta> | null;
  winners: number[];
  events: MosaicEvent[];
  log: string[];
  players: MosaicPlayerState[];
  viewer: number | null;
}
