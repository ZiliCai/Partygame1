import type { BotLevel } from '../../types/common.js';

/**
 * Playing card encoded as integer 0..51:
 * suit = Math.floor(card / 13) -> 0: ♠, 1: ♥, 2: ♣, 3: ♦
 * rank = (card % 13) + 2       -> 2..14 (11=J, 12=Q, 13=K, 14=A)
 */
export type HoldemCard = number;

export type HoldemSuit = 0 | 1 | 2 | 3;

export type HoldemMode = 'hands' | 'sng';

export type HoldemStreet = 'preflop' | 'flop' | 'turn' | 'river';

export type HoldemPhase = 'playing' | 'hand_over' | 'finished';

export interface HoldemConfig {
  /** 'hands': fixed number of hands; 'sng': blind-escalating elimination tournament. */
  mode: HoldemMode;
  /** Used when mode === 'hands'. */
  handLimit: 8 | 12 | 16 | 20;
  /** Starting chip stack for each player. */
  startingChips: 500 | 1000 | 2000;
  /** Base small blind (big blind is always 2x). */
  smallBlind: 5 | 10 | 20;
}

export interface HoldemPot {
  amount: number;
  eligibleSeats: number[];
}

export interface HoldemHandEval {
  /** 0=高牌, 1=一对, 2=两对, 3=三条, 4=顺子, 5=同花, 6=葫芦, 7=四条, 8=同花顺, 9=皇家同花顺 */
  category: number;
  name: string;
  /** Comparable numeric score (strictly higher beats lower). */
  score: number;
  /** The 5 card IDs forming the best hand, ordered by importance. */
  bestFive: HoldemCard[];
}

export interface HoldemPotAward {
  potIndex: number;
  amount: number;
  winners: number[];
  /** Winning hand name if resolved by showdown; null if won uncontested by folds. */
  handName: string | null;
  /** Winning 5 cards (for first winner) to highlight on board/hole. */
  bestFive: HoldemCard[];
}

export interface HoldemPlayer {
  seatIndex: number;
  userId: string;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  chips: number;
  /** Chips put in during the current betting street. */
  streetBet: number;
  /** Total chips put in during the current hand (for side-pot calculation). */
  handBet: number;
  /** Two private hole cards for the current hand; null if eliminated before hand started. */
  hole: [HoldemCard, HoldemCard] | null;
  folded: boolean;
  allIn: boolean;
  eliminated: boolean;
  /** 0 while alive; 1 = first eliminated, 2 = second, etc. Higher survives longer. */
  eliminatedOrder: number;
  actedThisStreet: boolean;
  /** True when the player's hole cards are public at showdown. */
  revealed: boolean;
  /** Short badge of the latest action in this hand (e.g. '跟注 40', '加注至 120', '弃牌'). */
  lastAction: string | null;
  /** Evaluated hand name at showdown (if revealed). */
  showdownHandName: string | null;
  /** Net chip delta in the latest settled hand (for hand_over badge). */
  lastHandDelta: number;
  // Match stats
  handsPlayed: number;
  handsWon: number;
  showdownsWon: number;
  biggestPotWon: number;
  allIns: number;
}

export interface HoldemPublicPlayer extends Omit<HoldemPlayer, 'hole'> {
  /** Visible only to the owner, or to everyone once `revealed` is true. */
  hole: [HoldemCard, HoldemCard] | null;
  /** True when the player currently holds two cards (even if face-down to viewer). */
  hasCards: boolean;
}

export interface HoldemState {
  phase: HoldemPhase;
  config: HoldemConfig;
  handNumber: number;
  /** Current blinds for this hand (doubles every 4 hands in SNG mode). */
  smallBlind: number;
  bigBlind: number;
  street: HoldemStreet;
  /** Remaining undealt cards in the shoe (private, never projected). */
  deck: HoldemCard[];
  /** 0, 3, 4, or 5 shared community cards. */
  community: HoldemCard[];
  dealerSeat: number;
  sbSeat: number;
  bbSeat: number;
  /** Seat currently required to act during `playing`; null otherwise. */
  currentSeat: number | null;
  /** Highest streetBet in the current street. */
  currentBet: number;
  /** Minimum raise increment for the current street (starts at bigBlind). */
  minRaiseDelta: number;
  /** Seats locked from re-raising this street due to a short all-in not reopening action. */
  raiseLockedSeats: number[];
  /** Current pot breakdown (main + side pots) for display. */
  pots: HoldemPot[];
  /** Settlement awards for the most recently finished hand (shown during hand_over / finished). */
  lastAwards: HoldemPotAward[];
  /** Seats that have clicked 'next_hand' during hand_over. */
  readyNext: number[];
  players: HoldemPlayer[];
  nextEliminatedOrder: number;
  winners: number[];
  seq: number;
  log: string[];
}

export interface HoldemView extends Omit<HoldemState, 'deck' | 'players'> {
  players: HoldemPublicPlayer[];
  viewer: number | null;
  /** Total chips currently in all pots + current street bets. */
  totalPot: number;
  /** Viewer's own current best hand preview (if alive and holding cards). */
  myHandLabel: string | null;
  myBestFive: HoldemCard[];
}

export type HoldemAction =
  | { type: 'fold' }
  | { type: 'check' }
  | { type: 'call' }
  | { type: 'raise'; to: number }
  | { type: 'next_hand' };

export interface HoldemActionBounds {
  canFold: boolean;
  canCheck: boolean;
  canCall: boolean;
  callAmount: number;
  canRaise: boolean;
  minRaiseTo: number;
  maxRaiseTo: number;
  isAllInOnlyCall: boolean;
}

export const HOLDEM_BOT_DESCRIPTIONS: Record<BotLevel, string> = {
  easy: '爱看翻牌、较少弃牌，适合轻松体验牌局节奏。',
  normal: '会看起手牌与听牌赔率，攻守有章法，牌风稳健。',
  hard: '结合位置、筹码深度与半诈唬施压，擅长抓破绽与控池。',
};

export const HOLDEM_HAND_NAMES: readonly string[] = [
  '高牌',
  '一对',
  '两对',
  '三条',
  '顺子',
  '同花',
  '葫芦',
  '四条',
  '同花顺',
  '皇家同花顺',
];

export const HOLDEM_SUIT_SYMBOLS = ['♠', '♥', '♣', '♦'] as const;

export function cardSuit(card: HoldemCard): HoldemSuit {
  return Math.floor(card / 13) as HoldemSuit;
}

export function cardRank(card: HoldemCard): number {
  return (card % 13) + 2;
}

export function rankText(rank: number): string {
  if (rank === 14) return 'A';
  if (rank === 13) return 'K';
  if (rank === 12) return 'Q';
  if (rank === 11) return 'J';
  return String(rank);
}

export function cardText(card: HoldemCard): string {
  return `${HOLDEM_SUIT_SYMBOLS[cardSuit(card)]}${rankText(cardRank(card))}`;
}
