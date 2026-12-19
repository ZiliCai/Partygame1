/**
 * 出包魔法师 v0.2 — see docs/talisman/DESIGN.md.
 * Everyone sees the other players' talismans but not their own; cast a number you think you hold.
 */

/** Talisman numbers 1–8; there are as many copies of each as its number. */
export type SpellId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface SpellDef {
  id: SpellId;
  name: string;
  /** One-line effect. */
  desc: string;
  /** HP lost when you call it and don't have it. */
  failLoss: number;
}

export interface TalismanConfig {
  /** 符数表 (counting helper) on the cast buttons. The host can switch it off. */
  helper: boolean;
}

/**
 * One slot on a rack. `spell` is 0 when the viewer can't see it (their own unknown talismans).
 * `known` marks a talisman its owner has seen through 照架; only the owner sees the mark.
 */
export interface RackSlot {
  id: string;
  spell: SpellId | 0;
  known: boolean;
  /** Public: talismans this slot is known not to be (its owner called them and missed). */
  ruled: SpellId[];
}

export interface TalismanPlayerState {
  seatIndex: number;
  userId: string;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  hp: number;
  score: number;
  /** Fixed slots; null is an empty slot waiting for a refill. */
  rack: Array<RackSlot | null>;
  /** Lifetime counters for match stats. */
  casts: number;
  misses: number;
  finishes: number;
}

export interface TalismanAction {
  type: 'cast' | 'stop';
  /** For 'cast'. */
  spell?: SpellId;
}

/** The last cast, so clients can play the reveal. */
export interface CastResult {
  seq: number;
  seatIndex: number;
  spell: SpellId;
  success: boolean;
  /** 雷霆's 1–3 roll. */
  roll?: number;
  /** HP change per seat (negative = damage). */
  deltas: Record<number, number>;
  /** 照架: which slot of the caster's rack got revealed to them. */
  peekSlot?: number;
}

export type RoundEndKind = 'ko' | 'empty' | 'backfire';

/** Shown between rounds: who ended it, the points, and every hidden talisman revealed. */
export interface RoundSummary {
  seq: number;
  round: number;
  kind: RoundEndKind;
  /** Seat that ended the round (the finisher, or the player who knocked themselves out). */
  endedBy: number;
  /** Seat that scored the finish; null when someone knocked themselves out. */
  finisher: number | null;
  points: Record<number, number>;
  secret: SpellId[];
  racks: Record<number, SpellId[]>;
  /** turnCount when the round ended, so bots and clients can pause for the reveal. */
  atTurn: number;
}

export interface TalismanEventLog {
  id: string;
  seatIndex: number;
  kind: 'cast' | 'miss' | 'stop' | 'round' | 'finish';
  text: string;
}

export interface TalismanState {
  config: TalismanConfig;
  players: TalismanPlayerState[];
  currentTurnIdx: number;
  phase: 'cast' | 'finished';
  round: number;
  /** Successful casts so far this turn; the next call must be ≥ minNext. */
  turnCasts: number;
  minNext: SpellId;
  turnCount: number;
  /** Hidden: the draw pile (top = end). Only its size reaches clients. */
  deck: SpellId[];
  deckCount: number;
  /** Hidden: the 4 set aside face down each round. */
  secret: SpellId[];
  secretCount: number;
  /** Removed face up at the start of 2–3 player rounds. */
  removed: SpellId[];
  /** Cast talismans this round. */
  discard: SpellId[];
  targetScore: number;
  lastCast: CastResult | null;
  lastRound: RoundSummary | null;
  winnerSeatIndices: number[];
  logs: TalismanEventLog[];
  /** Id counter for rack slots (ids never encode the talisman). */
  slotSeq: number;
  seq: number;
  startedAt: number;
}
