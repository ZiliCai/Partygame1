/** 《谁是牛头王》: faithful replica of the classic 104-card "sixth card takes the row" game. Rules: docs/sixth/RULES.md */
import type { RoomSeat } from '../../types/common.js';

export type SixAction = { type: 'play'; card: number } | { type: 'row'; row: number };

/** One card placed during a turn's resolution. */
export interface SixStep {
  seat: number;
  card: number;
  /** Row the card ended up in. */
  row: number;
  /** Cards collected by this placement (empty if it just joined the row). */
  took: number[];
  /** Why cards were collected: the row was full, or the card was lower than every row. */
  reason: 'sixth' | 'low' | null;
}

/** Recent-takes feed: a row collected, or a round ending. */
export type SixEvent =
  | {
      kind: 'take';
      round: number;
      turn: number;
      seat: number;
      card: number;
      row: number;
      took: number[];
      reason: 'sixth' | 'low';
      gained: number;
    }
  | { kind: 'round'; round: number; gains: { seat: number; gained: number; total: number }[] };

/** Everything a client needs to replay the last resolved turn. */
export interface SixTurn {
  round: number;
  turn: number;
  /** Rows before the first card of this turn was placed. */
  before: number[][];
  /** Revealed cards, ascending. */
  plays: { seat: number; card: number }[];
  steps: SixStep[];
  /** Rows once the turn finished (before a new round was dealt). */
  after: number[][];
  /** Set when this turn ended the round: penalty each seat collected this round. */
  roundEnd: { seat: number; gained: number; total: number }[] | null;
}

interface SixPublicPlayer extends Pick<RoomSeat, 'seatIndex' | 'userId' | 'nickname' | 'avatarId' | 'isBot'> {
  /** Total penalty points so far. */
  score: number;
  /** Penalty collected in the current round. */
  roundGained: number;
  /** Per finished round. */
  history: number[];
  stats: { takes: number; sixths: number; lows: number; cards: number };
}

export interface SixPlayer extends SixPublicPlayer {
  hand: number[];
  chosen: number | null;
}

interface SixTable {
  phase: 'select' | 'pick' | 'finished';
  round: number;
  /** 1–10 within a round. */
  turn: number;
  rows: number[][];
  /** Revealed cards still waiting to be placed this turn (ascending). */
  queue: { seat: number; card: number }[];
  /** Seat that must choose a row to collect (phase 'pick'). */
  pickSeat: number | null;
  /** Steps of the turn being resolved (for the pick phase). */
  pending: SixStep[];
  pendingBefore: number[][] | null;
  last: SixTurn | null;
  /** Every card seen face-up this round (row starters + revealed). */
  seen: number[];
  target: number;
  winners: number[];
  log: string[];
  /** Latest takes and round ends, oldest first (capped). Missing in states saved before it existed. */
  events?: SixEvent[];
}

export interface SixState extends SixTable {
  players: SixPlayer[];
}

export interface SixVisiblePlayer extends SixPublicPlayer {
  handCount: number;
  ready: boolean;
}

export interface SixView extends SixTable {
  players: SixVisiblePlayer[];
  viewer: number | null;
  hand: number[] | null;
  chosen: number | null;
}
