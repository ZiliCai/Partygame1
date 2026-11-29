/** 山谷集市 v1.0 — dice-activated town building; first to finish their own landmarks wins. */

/** field: any roll, bank pays · shop: own roll, bank pays · food: others' roll, roller pays · estate: own roll, special. */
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
  | 'pawn'
  | 'exchange';

/** Every player builds their own copy of each landmark; finishing all four wins on the spot. */
export type LandmarkId = 'windmill' | 'arch' | 'observatory' | 'bell';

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
  /** Estates: 'each' takes from every other player, 'choose' from one chosen player, 'swap' trades a building. */
  estate?: 'each' | 'choose' | 'swap';
  /** Copies on sale. */
  copies: number;
  desc: string;
}

export interface LandmarkDef {
  id: LandmarkId;
  name: string;
  cost: number;
  /** Short ability name. */
  title: string;
  desc: string;
}

/** No house rules yet; kept so rooms can store a config object. */
export interface ValleyConfig {
  variant?: 'standard';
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
  /** Landmarks this player has built. */
  landmarks: LandmarkId[];
}

/** The market groups 1–6 and 7–12 buildings for display; every kind is on sale until its pile runs out. */
export type MarketRow = 'low' | 'high';

export interface MarketStall {
  kind: BuildingKind;
  count: number;
  row: MarketRow;
}

export type ValleyAction =
  | { type: 'roll'; dice: 1 | 2 }
  /** 钟楼: reroll once per turn. */
  | { type: 'reroll' }
  /** Resolve the dice as they are. */
  | { type: 'keep' }
  /** 钱庄: take coins from this player. */
  | { type: 'steal'; target: number }
  /** 换铺: trade one of your buildings for one of the target's. */
  | { type: 'swap'; target: number; give: BuildingKind; take: BuildingKind }
  | { type: 'skipSwap' }
  | { type: 'buy'; kind: BuildingKind }
  | { type: 'landmark'; id: LandmarkId }
  | { type: 'pass' };

/** One coin movement, so clients can animate it. 'bank' is -1. */
export interface CoinFlow {
  from: number;
  to: number;
  amount: number;
  source: BuildingKind | LandmarkId | 'bank';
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
  kind: 'roll' | 'income' | 'build' | 'landmark' | 'pass' | 'steal' | 'swap' | 'finish';
  text: string;
}

export interface ValleyState {
  config: ValleyConfig;
  players: ValleyPlayerState[];
  currentTurnIdx: number;
  startTurnIdx: number;
  /**
   * roll → (adjust: 钟楼 reroll) → steal (钱庄) → swap (换铺) → build.
   * steal / swap only happen when the roller's estate fired.
   */
  phase: 'roll' | 'adjust' | 'steal' | 'swap' | 'build' | 'finished';
  dice: number[] | null;
  /** 钟楼 reroll used this turn. */
  rerolled: boolean;
  /** Choices still owed this turn (钱庄 then 换铺). */
  pending: Array<'steal' | 'swap'>;
  market: MarketStall[];
  turnCount: number;
  winnerSeatIndex: number | null;
  logs: ValleyEventLog[];
  lastRoll: ValleyRollResult | null;
  startedAt: number;
}
