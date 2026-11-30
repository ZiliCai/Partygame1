export type FoundryEra = 'canal' | 'rail';

export type FoundryMode = 'standard' | 'quick';

export type FoundryIndustry = 'coal' | 'iron' | 'brewery' | 'cotton' | 'goods' | 'pottery';

export type FoundryMerchantGood = 'cotton' | 'goods' | 'pottery' | 'any' | 'blank';

export type FoundryMerchantBonus = 'develop' | 'income2' | 'vp4' | 'cash5' | 'vp3';

export type FoundryPhase = 'play' | 'bonus_develop' | 'debt' | 'finished';

export interface FoundryConfig {
  mode: FoundryMode;
}

export interface FoundryCard {
  id: string;
  kind: 'location' | 'industry' | 'wild_location' | 'wild_industry';
  cityId?: string;
  industries?: FoundryIndustry[];
}

export interface FoundryCityDef {
  id: string;
  name: string;
  subName: string;
  region: string;
  minPlayers: 2 | 3 | 4;
  x: number;
  y: number;
  isFarm?: boolean;
  slots: FoundryIndustry[][];
}

export interface FoundryMerchantDef {
  id: string;
  name: string;
  minPlayers: 2 | 3 | 4;
  x: number;
  y: number;
  bonus: FoundryMerchantBonus;
  slotCount: number;
}

export interface FoundryEdgeDef {
  id: string;
  a: string;
  b: string;
  canal: boolean;
  rail: boolean;
  bend?: number;
}

export interface FoundryTileDef {
  industry: FoundryIndustry;
  level: number;
  cost: number;
  coalCost: number;
  ironCost: number;
  vp: number;
  incomeGain: number;
  linkVp: number;
  canalOnly?: boolean;
  railOnly?: boolean;
  noDevelop?: boolean;
  beerCost?: number;
  outputCanal?: number;
  outputRail?: number;
  count: number;
}

export interface FoundryBuiltTile {
  owner: number;
  industry: FoundryIndustry;
  level: number;
  flipped: boolean;
  resources: number;
}

export interface FoundryCityState {
  slots: Array<FoundryBuiltTile | null>;
}

export interface FoundryMerchantSlot {
  good: FoundryMerchantGood;
  hasBeer: boolean;
}

export interface FoundryMerchantState {
  slots: FoundryMerchantSlot[];
}

export interface FoundryEdgeState {
  canalOwner: number | null;
  railOwner: number | null;
}

export interface FoundryPlayerState {
  seatIndex: number;
  userId: string;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  cash: number;
  spent: number;
  vp: number;
  incomePos: number;
  hand: FoundryCard[];
  discards: FoundryCard[];
  /** Number of tiles consumed/developed from the top of each industry stack. */
  mat: Record<FoundryIndustry, number>;
  linksLeft: number;
  soldCount: number;
  builtCount: number;
}

export interface FoundryPublicPlayer {
  seatIndex: number;
  userId: string;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  cash: number;
  spent: number;
  vp: number;
  incomePos: number;
  income: number;
  handCount: number;
  discardsCount: number;
  mat: Record<FoundryIndustry, number>;
  linksLeft: number;
  soldCount: number;
  builtCount: number;
}

export type FoundryEvent =
  | { seq: number; kind: 'era_start'; era: FoundryEra }
  | { seq: number; kind: 'build'; seat: number; cityId: string; industry: FoundryIndustry; level: number; cost: number; marketSold?: number }
  | { seq: number; kind: 'network'; seat: number; edgeIds: string[]; era: FoundryEra; cost: number }
  | { seq: number; kind: 'develop'; seat: number; items: Array<{ industry: FoundryIndustry; level: number }>; cost: number; bonus?: boolean }
  | { seq: number; kind: 'sell'; seat: number; merchantId: string; items: Array<{ cityId: string; industry: FoundryIndustry; level: number; vp: number }>; bonus?: FoundryMerchantBonus }
  | { seq: number; kind: 'loan'; seat: number; cash: number; newIncome: number }
  | { seq: number; kind: 'scout'; seat: number }
  | { seq: number; kind: 'pass'; seat: number }
  | { seq: number; kind: 'round_end'; round: number; incomes: Array<{ seat: number; delta: number }> }
  | { seq: number; kind: 'liquidate'; seat: number; cityId: string; cash: number }
  | { seq: number; kind: 'era_score'; era: FoundryEra; scores: Array<{ seat: number; linkVp: number; tileVp: number }> }
  | { seq: number; kind: 'finish'; winnerSeat: number };

export type FoundryAction =
  | {
      type: 'build';
      cardIndices: number[];
      cityId: string;
      slotIdx: number;
      industry: FoundryIndustry;
    }
  | {
      type: 'network';
      cardIndex: number;
      edgeIds: string[];
    }
  | {
      type: 'develop';
      cardIndex: number;
      industries: FoundryIndustry[];
    }
  | {
      type: 'sell';
      cardIndex: number;
      sales: Array<{ cityId: string; slotIdx: number; merchantId: string }>;
    }
  | {
      type: 'loan';
      cardIndex: number;
    }
  | {
      type: 'scout';
      cardIndices: number[];
    }
  | {
      type: 'pass';
      cardIndex: number;
    }
  | {
      type: 'bonus_develop';
      industry: FoundryIndustry | null;
    }
  | {
      type: 'liquidate';
      cityId: string;
      slotIdx: number;
    };

export interface FoundryState {
  config: FoundryConfig;
  playerCount: number;
  era: FoundryEra;
  round: number;
  maxRounds: number;
  turnOrder: number[];
  turnIdx: number;
  actionsLeft: number;
  phase: FoundryPhase;
  bonusSeat: number | null;
  debtSeat: number | null;
  debtOwed: number;
  coalMarket: number;
  ironMarket: number;
  drawDeck: FoundryCard[];
  cities: Record<string, FoundryCityState>;
  merchants: Record<string, FoundryMerchantState>;
  edges: Record<string, FoundryEdgeState>;
  players: FoundryPlayerState[];
  winnerSeat: number | null;
  seq: number;
  events: FoundryEvent[];
}

export interface FoundryView {
  config: FoundryConfig;
  playerCount: number;
  era: FoundryEra;
  round: number;
  maxRounds: number;
  turnOrder: number[];
  turnIdx: number;
  currentSeat: number | null;
  actionsLeft: number;
  phase: FoundryPhase;
  bonusSeat: number | null;
  debtSeat: number | null;
  debtOwed: number;
  coalMarket: number;
  ironMarket: number;
  drawDeckCount: number;
  cities: Record<string, FoundryCityState>;
  merchants: Record<string, FoundryMerchantState>;
  edges: Record<string, FoundryEdgeState>;
  players: FoundryPublicPlayer[];
  myHand: FoundryCard[];
  myDiscards: FoundryCard[];
  winnerSeat: number | null;
  seq: number;
  events: FoundryEvent[];
}
