import type { BotLevel } from '../../types/common.js';

/**
 * 54-card deck encoding:
 * 0..51: standard cards. suit = Math.floor(c / 13) (0=♠,1=♥,2=♣,3=♦),
 *        order = c % 13 -> 0=3, 1=4, ..., 10=K, 11=A, 12=2 (highest normal card).
 * 52: Small Joker (小王, wildcard)
 * 53: Big Joker   (大王, wildcard)
 */
export type DengyanCard = number;

export const JOKER_SMALL: DengyanCard = 52;
export const JOKER_BIG: DengyanCard = 53;

export type DengyanComboKind =
  | 'single'
  | 'pair'
  | 'straight'
  | 'pair_seq'
  | 'bomb3'
  | 'bomb4'
  | 'rocket';

export interface DengyanCombo {
  kind: DengyanComboKind;
  /** Starting order (0=3 .. 11=A, 12=2; 13 for rocket). */
  rank: number;
  /** Number of cards in the combo. */
  length: number;
  /** True if no jokers were used as wildcards (or rocket). */
  pure: boolean;
  /** Readable Chinese description, e.g. '对5', '顺子 4-5-6', '三张炸 888', '王炸'. */
  label: string;
}

export interface DengyanConfig {
  /** Number of rounds in a match: 1 (quick single), 3 (default), or 5. */
  totalRounds: 1 | 3 | 5;
  /** Max bomb multiplier per round (prevents runaway scores). */
  maxMultiplier: 8 | 16 | 32;
}

export type DengyanPhase = 'playing' | 'round_over' | 'finished';

export interface DengyanTrick {
  seatIndex: number;
  cards: DengyanCard[];
  combo: DengyanCombo;
}

export interface DengyanRoundRow {
  seatIndex: number;
  cardsLeft: number;
  shutout: boolean;
  roundDelta: number;
  totalScore: number;
}

export interface DengyanPlayer {
  seatIndex: number;
  userId: string;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  hand: DengyanCard[];
  totalScore: number;
  lastRoundDelta: number;
  /** Plays made in the current round (0 at end of round => 干瞪眼关门 ×2). */
  playsThisRound: number;
  passedThisTrick: boolean;
  lastAction: string | null;
  // Lifetime match stats
  roundsWon: number;
  bombsPlayed: number;
  shutoutsGiven: number;
  shutoutsTaken: number;
  cardsPlayed: number;
}

export interface DengyanPublicPlayer extends Omit<DengyanPlayer, 'hand'> {
  handCount: number;
  /** Revealed only at round_over / finished so everyone sees what losers were stuck holding! */
  revealedHand: DengyanCard[] | null;
}

export interface DengyanState {
  phase: DengyanPhase;
  config: DengyanConfig;
  roundNumber: number;
  dealerSeat: number;
  currentSeat: number;
  drawPile: DengyanCard[];
  trick: DengyanTrick | null;
  /** Current round score multiplier (starts at 1, doubles on each bomb up to maxMultiplier). */
  multiplier: number;
  bombsThisRound: number;
  /** Latest card draw info for UI draw-flight animation. */
  lastDraw: { seatIndex: number; seq: number } | null;
  /** Latest played cards for table flight animation. */
  lastPlay: { seatIndex: number; cards: DengyanCard[]; combo: DengyanCombo; seq: number } | null;
  /** Every play this round, oldest first: the cards stay on the table once a trick is over. */
  discards: Array<{ seatIndex: number; cards: DengyanCard[]; seq: number }>;
  /** Round settlement breakdown shown during round_over / finished. */
  lastRoundWinner: number | null;
  lastRoundRows: DengyanRoundRow[];
  readyNext: number[];
  players: DengyanPlayer[];
  winners: number[];
  seq: number;
  log: string[];
}

export interface DengyanView extends Omit<DengyanState, 'drawPile' | 'players'> {
  drawPileCount: number;
  players: DengyanPublicPlayer[];
  viewer: number | null;
  myHand: DengyanCard[];
}

export type DengyanAction =
  | { type: 'play'; cards: DengyanCard[]; rank?: number }
  | { type: 'pass' }
  | { type: 'next_round' };

export const DENGYAN_BOT_DESCRIPTIONS: Record<BotLevel, string> = {
  easy: '有能压的牌就随手出，不太留 2 和百搭王，轻松欢乐。',
  normal: '会留 2 和王抢出牌权，优先甩顺子孤张，打法稳健。',
  hard: '盯紧报单对手及时截胡，善用炸弹与清仓规划压制全场。',
};

export const DENGYAN_SUIT_SYMBOLS = ['♠', '♥', '♣', '♦'] as const;
export const DENGYAN_RANK_LABELS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'] as const;

export function dyIsJoker(card: DengyanCard): boolean {
  return card === JOKER_SMALL || card === JOKER_BIG;
}

export function dyCardSuit(card: DengyanCard): 0 | 1 | 2 | 3 {
  return Math.floor(card / 13) as 0 | 1 | 2 | 3;
}

/** Play order: 0=3 .. 11=A, 12=2, 13=小王, 14=大王. */
export function dyCardOrder(card: DengyanCard): number {
  if (card === JOKER_SMALL) return 13;
  if (card === JOKER_BIG) return 14;
  return card % 13;
}

export function dyOrderLabel(order: number): string {
  if (order === 13) return '小王';
  if (order === 14) return '大王';
  return DENGYAN_RANK_LABELS[order] ?? '?';
}

export function dyCardShortText(card: DengyanCard): string {
  if (card === JOKER_SMALL) return '小王';
  if (card === JOKER_BIG) return '大王';
  return `${DENGYAN_SUIT_SYMBOLS[dyCardSuit(card)]}${dyOrderLabel(dyCardOrder(card))}`;
}

/** Sorts hand ascending by play order (3 -> 2 -> 小王 -> 大王). */
export function sortDengyanHand(cards: readonly DengyanCard[]): DengyanCard[] {
  return [...cards].sort((a, b) => dyCardOrder(a) - dyCardOrder(b) || a - b);
}
