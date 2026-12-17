import type { BotLevel } from '../../types/common.js';

/**
 * 掼蛋 uses two 54-card decks: card ids 0..107, face = id % 54 with the 干瞪眼 encoding
 * (0..51 = suit * 13 + order, order 0 = 3 … 11 = A, 12 = 2; 52 小王, 53 大王).
 * Suits: 0 ♠, 1 ♥, 2 ♣, 3 ♦.
 *
 * Levels are written as an index into GD_LEVEL_NAMES: 0 = '2', 1 = '3', … 12 = 'A'.
 */
export type GdCard = number;

export const GD_LEVEL_NAMES = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'] as const;

export type GdKind =
  | 'single'
  | 'pair'
  | 'triple'
  | 'fullhouse'
  | 'straight'
  | 'pairs3'
  | 'plates'
  | 'bomb'
  | 'sflush'
  | 'jokers4';

export interface GdCombo {
  kind: GdKind;
  /** Card value for single/pair/triple/fullhouse/bomb; top position (A low = 1 … A high = 14) for sequences. */
  rank: number;
  size: number;
  label: string;
}

export interface GdConfig {
  /** The level a team has to win at to take the match: 6 = '8', 8 = '10', 12 = 'A'. */
  target: 6 | 8 | 12;
}

export type GdPhase = 'tribute' | 'playing' | 'hand_over' | 'finished';

export interface GdTrick {
  seatIndex: number;
  cards: GdCard[];
  combo: GdCombo;
}

export interface GdTribute {
  from: number;
  to: number;
  card: GdCard;
  /** The card given back, once chosen. */
  back: GdCard | null;
}

export interface GdPlayer {
  seatIndex: number;
  userId: string;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  /** 0 or 1. Partners sit across the table. */
  team: 0 | 1;
  hand: GdCard[];
  lastAction: string | null;
  /** Place this hand (1 = 头游), null while still playing. */
  place: number | null;
  firstOuts: number;
  bombsPlayed: number;
  tributesPaid: number;
  cardsPlayed: number;
}

export interface GdPublicPlayer extends Omit<GdPlayer, 'hand'> {
  handCount: number;
  revealedHand: GdCard[] | null;
}

export interface GdState {
  phase: GdPhase;
  config: GdConfig;
  handNumber: number;
  /** Each team's level (index into GD_LEVEL_NAMES). */
  levels: [number, number];
  /** The level being played this hand, and whose it is. */
  level: number;
  levelTeam: 0 | 1;
  currentSeat: number;
  trick: GdTrick | null;
  /** Seats that passed on the current trick. */
  passed: number[];
  /** Seats in the order they went out this hand. */
  finishOrder: number[];
  tributes: GdTribute[];
  /** True when the losers held both big jokers and kept their cards (抗贡). */
  resisted: boolean;
  lastPlay: { seatIndex: number; cards: GdCard[]; combo: GdCombo; seq: number } | null;
  /** Every play this hand, oldest first: the cards stay on the table once a trick is over. */
  discards: Array<{ seatIndex: number; cards: GdCard[]; seq: number }>;
  /** Result of the hand just finished. */
  lastHand: { winners: 0 | 1; places: number[]; steps: number; levelsAfter: [number, number] } | null;
  winnerTeam: 0 | 1 | null;
  readyNext: number[];
  players: GdPlayer[];
  seq: number;
  log: string[];
}

export interface GdView extends Omit<GdState, 'players'> {
  players: GdPublicPlayer[];
  viewer: number | null;
  myHand: GdCard[];
}

export type GdAction =
  | { type: 'play'; cards: GdCard[] }
  | { type: 'pass' }
  | { type: 'give_back'; card: GdCard }
  | { type: 'next_hand' };

export const GD_BOT_DESCRIPTIONS: Record<BotLevel, string> = {
  easy: '能压就压，不太会配合队友，轻松上手。',
  normal: '会留炸弹、让队友的牌，还贡给小牌。',
  hard: '盯着快出完的对手打，算准接风时机，炸弹压在关键处。',
};
