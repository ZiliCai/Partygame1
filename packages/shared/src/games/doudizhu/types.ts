import type { BotLevel } from '../../types/common.js';

/**
 * 斗地主 cards use the same 54-card encoding as 干瞪眼 (see games/dengyan/types.ts):
 * 0..51 = suit * 13 + order (order 0 = 3 … 11 = A, 12 = 2), 52 = 小王, 53 = 大王.
 * Play order: 0..12, 小王 13, 大王 14.
 */
export type DdzCard = number;

export type DdzKind =
  | 'single'
  | 'pair'
  | 'triple'
  | 'triple1'
  | 'triple2'
  | 'straight'
  | 'pairs'
  | 'plane'
  | 'plane1'
  | 'plane2'
  | 'four2'
  | 'four22'
  | 'bomb'
  | 'rocket';

export interface DdzCombo {
  kind: DdzKind;
  /** Rank that decides who is bigger: the single/pair/triple/four rank, or the lowest rank of a sequence. */
  rank: number;
  /** Groups in the body: straight length, number of pairs, number of triples; 1 otherwise. */
  length: number;
  /** Total cards. */
  size: number;
  label: string;
}

export interface DdzConfig {
  /** Hands in a match. */
  totalRounds: 3 | 6 | 10;
  /** Cap on one hand's multiplier. */
  maxMultiplier: 16 | 32 | 64;
}

export type DdzPhase = 'bidding' | 'playing' | 'round_over' | 'finished';

export interface DdzTrick {
  seatIndex: number;
  cards: DdzCard[];
  combo: DdzCombo;
}

export interface DdzRoundRow {
  seatIndex: number;
  isLandlord: boolean;
  roundDelta: number;
  totalScore: number;
}

export interface DdzPlayer {
  seatIndex: number;
  userId: string;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  hand: DdzCard[];
  totalScore: number;
  lastRoundDelta: number;
  /** Plays this hand (for 春天 / 反春). */
  playsThisRound: number;
  /** What this player last did this trick or this bidding, shown over the seat. */
  lastAction: string | null;
  roundsWon: number;
  landlordRounds: number;
  landlordWins: number;
  bombsPlayed: number;
  springs: number;
  cardsPlayed: number;
}

export interface DdzPublicPlayer extends Omit<DdzPlayer, 'hand'> {
  handCount: number;
  /** Shown to everyone once the hand is over. */
  revealedHand: DdzCard[] | null;
}

export interface DdzBidding {
  /** 'call' = 叫地主 round; 'grab' = 抢地主 round. */
  stage: 'call' | 'grab';
  /** First player asked this hand. */
  firstSeat: number;
  /** Who called the landlord. */
  caller: number | null;
  /** Current landlord candidate (last caller or grabber). */
  candidate: number | null;
  /** Players still to be asked in the grab round, in order. */
  queue: number[];
  /** Players who declined to call; they can't grab later. */
  declined: number[];
  grabs: number;
  /** Hands redealt because nobody called. */
  redeals: number;
}

export interface DdzState {
  phase: DdzPhase;
  config: DdzConfig;
  roundNumber: number;
  currentSeat: number;
  landlord: number | null;
  /** The 3 bottom cards: hidden until the landlord is decided. */
  bottom: DdzCard[];
  bidding: DdzBidding | null;
  trick: DdzTrick | null;
  /** Plays since the last one that took the lead (2 passes → the trick is won). */
  passesInRow: number;
  multiplier: number;
  bombsThisRound: number;
  spring: 'spring' | 'anti' | null;
  lastPlay: { seatIndex: number; cards: DdzCard[]; combo: DdzCombo; seq: number } | null;
  /** Every play this hand, oldest first: the cards stay on the table once a trick is over. */
  discards: Array<{ seatIndex: number; cards: DdzCard[]; seq: number }>;
  lastRoundRows: DdzRoundRow[];
  lastRoundWinners: number[];
  readyNext: number[];
  players: DdzPlayer[];
  seq: number;
  log: string[];
}

export interface DdzView extends Omit<DdzState, 'players' | 'bottom'> {
  players: DdzPublicPlayer[];
  /** Bottom cards once the landlord is decided; empty while bidding. */
  bottom: DdzCard[];
  viewer: number | null;
  myHand: DdzCard[];
}

export type DdzAction =
  | { type: 'bid'; take: boolean }
  | { type: 'play'; cards: DdzCard[] }
  | { type: 'pass' }
  | { type: 'next_round' };

export const DDZ_BOT_DESCRIPTIONS: Record<BotLevel, string> = {
  easy: '牌好就叫，能压就压，常常拆牌，轻松陪练。',
  normal: '会算牌型、留炸弹，做农民时会让队友先走。',
  hard: '盯着报单的人打，算好最后几手牌，炸弹用在要紧处。',
};
