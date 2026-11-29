/** 《喊一张》: the public-domain "match colour or number, empty your hand first" shedding game. Rules: docs/lastcard/RULES.md */
import type { RoomSeat } from '../../types/common.js';

export type LcColor = 'red' | 'yellow' | 'green' | 'blue';
export type LcKind = 'num' | 'skip' | 'reverse' | 'draw2' | 'wild' | 'wild4';

export interface LcCard {
  id: number;
  /** null for the two wild kinds. */
  color: LcColor | null;
  kind: LcKind;
  /** 0–9 for number cards, -1 otherwise. */
  value: number;
}

export interface LcConfig {
  /** +2 on +2, +4 on +2/+4: the penalty passes on and grows. */
  stack: boolean;
  /** Going down to one card without calling costs 2 cards. */
  callRule: boolean;
}

export type LcAction =
  /** `color` is required for wild cards; `call` = shout "一张" while playing the second-to-last card. */
  | { type: 'play'; card: number; color?: LcColor; call?: boolean }
  /** Draw one card, or take the stacked penalty when one is pending. */
  | { type: 'draw' }
  /** After drawing a playable card: keep it and end the turn. */
  | { type: 'pass' }
  /** Accuse the player of a wild +4 of holding the colour it replaced. */
  | { type: 'challenge' };

export type LcEvent =
  | { seq: number; kind: 'play'; seat: number; card: number; color: LcColor; call: boolean; left: number }
  /** `cards` only reaches the drawer's own view. */
  | { seq: number; kind: 'draw'; seat: number; count: number; reason: 'draw' | 'penalty' | 'forgot'; cards?: number[] }
  | { seq: number; kind: 'skip'; seat: number }
  | { seq: number; kind: 'reverse'; dir: 1 | -1 }
  | { seq: number; kind: 'pass'; seat: number }
  /** `hand` (the accused's cards before drawing) only reaches the challenger and the accused. */
  | { seq: number; kind: 'challenge'; seat: number; target: number; color: LcColor; guilty: boolean; count: number; hand?: number[] }
  | { seq: number; kind: 'shuffle'; count: number }
  | { seq: number; kind: 'win'; seat: number };

interface LcPublicPlayer extends Pick<RoomSeat, 'seatIndex' | 'userId' | 'nickname' | 'avatarId' | 'isBot'> {
  /** Called "一张" and still holding exactly one card. */
  called: boolean;
  /** Colours this player drew on instead of playing (public: everyone saw it). Cleared when they play that colour. */
  missed: LcColor[];
  stats: { played: number; drawn: number; actions: number; forgot: number };
}

export interface LcPlayer extends LcPublicPlayer {
  hand: number[];
}

interface LcTable {
  config: LcConfig;
  phase: 'play' | 'drawn' | 'finished';
  turn: number;
  dir: 1 | -1;
  /** Discard pile, top card last. */
  discard: number[];
  /** Colour to follow (a wild's chosen colour, or the top card's). */
  color: LcColor;
  /** Cards the current player must take unless they stack. */
  pending: number;
  /** The card just drawn this turn, playable right away (phase 'drawn'). */
  drawn: number | null;
  winner: number | null;
  turns: number;
  seq: number;
  events: LcEvent[];
  log: string[];
}

export interface LcState extends LcTable {
  /** Set right after a wild +4 played on a clean pile: the next player may challenge it. */
  challenge: { offender: number; color: LcColor; guilty: boolean } | null;
  deck: number[];
  players: LcPlayer[];
}

export interface LcVisiblePlayer extends LcPublicPlayer {
  handCount: number;
  /** Revealed at the end only. */
  hand: number[] | null;
}

export interface LcView extends Omit<LcTable, 'discard'> {
  /** Whether the last wild +4 can be challenged, and which colour it replaced (guilt stays hidden). */
  challenge: { offender: number; color: LcColor } | null;
  /** Top few discards, top card last. */
  discard: number[];
  deckCount: number;
  players: LcVisiblePlayer[];
  viewer: number | null;
  hand: number[] | null;
}
