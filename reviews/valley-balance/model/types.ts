/** 山谷集市 — original dice-activated town-building game (draft). */

/** field: any roll, bank pays · shop: own roll, bank pays · food: others' roll, roller pays · estate: own roll, others pay. */
export type ValleyCategory = 'field' | 'shop' | 'food' | 'estate';

export type BuildingKind =
  | 'rice'
  | 'ranch'
  | 'bamboo'
  | 'pond'
  | 'tea'
  | 'mine'
  | 'bakery'
  | 'grocery'
  | 'weaver'
  | 'carpenter'
  | 'pickle'
  | 'teastall'
  | 'tavern'
  | 'noodle'
  | 'fair'
  | 'pawn';

export type LandmarkId =
  | 'bridge'
  | 'granary'
  | 'bell'
  | 'teahouse'
  | 'lantern'
  | 'dock'
  | 'observatory'
  | 'post'
  | 'shrine'
  | 'gate';

export interface BuildingDef {
  kind: BuildingKind;
  name: string;
  category: ValleyCategory;
  /** Roll totals that activate it. */
  numbers: number[];
  cost: number;
  /** Coins per activation (per linked building when `combo` is set). */
  payout: number;
  /** Shops that pay per owned building of these kinds. */
  combo?: BuildingKind[];
  /** Estates: 'each' takes from every other player, 'richest' from the richest one. */
  estate?: 'each' | 'richest';
  /** Copies in the market deck. */
  copies: number;
  desc: string;
}

export interface LandmarkDef {
  id: LandmarkId;
  name: string;
  cost: number;
  fame: number;
  desc: string;
}

export interface ValleyConfig {
  targetFame: 8 | 10 | 12;
}

export type BuildingCounts = Record<BuildingKind, number>;

export interface ValleyPlayerState {
  seatIndex: number;
  userId: string;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  coins: number;
  buildings: BuildingCounts;
  landmarks: LandmarkId[];
  /** Personal upgrade: may roll 2 dice. */
  windmill: boolean;
  /** 好运签: spend one to nudge a die. */
  luck: number;
  fame: number;
}

export interface MarketStall {
  kind: BuildingKind;
  count: number;
}

export type ValleyAction =
  | { type: 'roll'; dice: 1 | 2 }
  /** 钟楼: reroll once per turn. */
  | { type: 'reroll' }
  /** Spend a 好运签 to change one die, then resolve. */
  | { type: 'nudge'; die: number; delta: number }
  /** Resolve the dice as they are. */
  | { type: 'keep' }
  | { type: 'buy'; kind: BuildingKind }
  | { type: 'landmark'; id: LandmarkId }
  | { type: 'windmill' }
  | { type: 'pass' };

/** One coin movement, so clients can animate it. 'bank' is -1. */
export interface CoinFlow {
  from: number;
  to: number;
  amount: number;
  /** Building or landmark that caused it. */
  source: BuildingKind | LandmarkId | 'luck';
}

export interface ValleyRollResult {
  seq: number;
  seatIndex: number;
  dice: number[];
  total: number;
  flows: CoinFlow[];
}

export interface ValleyEventLog {
  id: string;
  seatIndex: number;
  kind: 'roll' | 'income' | 'build' | 'landmark' | 'luck' | 'pass' | 'final' | 'finish';
  text: string;
}

export interface ValleyState {
  config: ValleyConfig;
  players: ValleyPlayerState[];
  currentTurnIdx: number;
  startTurnIdx: number;
  /** roll → (adjust) → build. adjust only when a reroll or 好运签 is available. */
  phase: 'roll' | 'adjust' | 'build' | 'finished';
  dice: number[] | null;
  /** 钟楼 reroll used this turn. */
  rerolled: boolean;
  /** Hidden from clients; see deckCount. */
  deck: BuildingKind[];
  deckCount: number;
  market: MarketStall[];
  /** Hidden from clients; see landmarkDeckCount. */
  landmarkDeck: LandmarkId[];
  landmarkDeckCount: number;
  landmarkRow: LandmarkId[];
  finalRound: boolean;
  turnCount: number;
  winnerSeatIndex: number | null;
  logs: ValleyEventLog[];
  lastRoll: ValleyRollResult | null;
  startedAt: number;
}
