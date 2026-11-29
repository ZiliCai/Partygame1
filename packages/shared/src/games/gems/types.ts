/** 宝石工坊 — original gem-trading / workshop-building game. */

export type GemColor = 'ruby' | 'amber' | 'jade' | 'sapphire' | 'amethyst';
export type TokenColor = GemColor | 'gold';

export type GemCounts = Record<GemColor, number>;
export type TokenCounts = Record<TokenColor, number>;

export type CardTier = 1 | 2 | 3;

export interface GemCard {
  id: string;
  tier: CardTier;
  /** Permanent discount this card gives once bought. */
  bonus: GemColor;
  points: number;
  cost: Partial<GemCounts>;
}

/** A card reserved blind from a deck, as seen by other players. */
export interface HiddenCard {
  id: string;
  tier: CardTier;
  hidden: true;
}

export type ReservedCard = (GemCard & { blind?: boolean }) | HiddenCard;

export interface GemPatron {
  id: string;
  name: string;
  /** Short flavour line. */
  quote: string;
  points: number;
  /** Card bonuses needed for this patron to visit. */
  requires: Partial<GemCounts>;
  portrait: number;
}

export interface GemsConfig {
  targetScore: 12 | 15 | 18;
}

export interface GemsPlayerState {
  seatIndex: number;
  userId: string;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  tokens: TokenCounts;
  built: GemCard[];
  reserved: ReservedCard[];
  patrons: GemPatron[];
  points: number;
}

export type GemsAction =
  /** Up to 3 different colors, or 2 of one color (needs ≥4 in the bank). */
  | { type: 'take'; colors: GemColor[] }
  | { type: 'reserve'; cardId: string }
  | { type: 'reserveDeck'; tier: CardTier }
  | { type: 'build'; cardId: string }
  /** Return one token when holding more than the limit. */
  | { type: 'discard'; color: TokenColor }
  | { type: 'pass' };

export interface GemsEventLog {
  id: string;
  seatIndex: number;
  kind: 'take' | 'reserve' | 'build' | 'patron' | 'discard' | 'pass' | 'final' | 'finish';
  text: string;
}

/** What just happened, so clients can animate it. */
export interface GemsLastMove {
  seq: number;
  seatIndex: number;
  kind: 'take' | 'reserve' | 'build' | 'discard' | 'pass';
  colors?: TokenColor[];
  cardId?: string;
  /** Where a built/reserved card came from. */
  from?: 'market' | 'reserve' | 'deck';
  tier?: CardTier;
  patronId?: string;
}

export interface GemsState {
  config: GemsConfig;
  players: GemsPlayerState[];
  currentTurnIdx: number;
  phase: 'action' | 'discard' | 'finished';
  bank: TokenCounts;
  /** Hidden from clients (emptied in the projected view); see deckCounts. */
  decks: Record<CardTier, GemCard[]>;
  deckCounts: Record<CardTier, number>;
  market: Record<CardTier, Array<GemCard | null>>;
  patrons: GemPatron[];
  /** Someone reached the target: the round is played out, then the game ends. */
  finalRound: boolean;
  turnCount: number;
  /** Who moved first (picked at random); the final round ends just before them again. */
  startTurnIdx?: number;
  /** turnCount when anyone last built a card (bots use it to notice a stalled table). */
  lastBuildTurn?: number;
  winnerSeatIndex: number | null;
  logs: GemsEventLog[];
  lastMove: GemsLastMove | null;
  startedAt: number;
}
