export type MonoMode = 'fast30' | 'classic';

export interface MonoConfig {
  mode: MonoMode;
  startingCash: 1500 | 2000;
}

export type MonoColorGroup =
  | 'brown'
  | 'sky'
  | 'magenta'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'blue';

export type MonoTileKind =
  | 'go'
  | 'property'
  | 'station'
  | 'chance'
  | 'fate'
  | 'tax'
  | 'jail'
  | 'free'
  | 'gotojail';

export interface MonoTileDef {
  index: number;
  name: string;
  kind: MonoTileKind;
  group?: MonoColorGroup;
  price?: number;
  buildCost?: number;
  /** [base, 1h, 2h, 3h, 4h, hotel]; monopoly base without houses = 2 * rents[0]. */
  rents?: readonly [number, number, number, number, number, number];
  taxAmount?: number;
}

export interface MonoTileState {
  owner: number | null;
  /** 0..4 houses, 5 = grand hotel. */
  houses: number;
  mortgaged: boolean;
}

export type MonoCardEffect =
  | { type: 'cash'; delta: number }
  | { type: 'move'; target: number; collectGo: boolean }
  | { type: 'move_rel'; steps: number }
  | { type: 'nearest_station' }
  | { type: 'repairs'; houseCost: number; hotelCost: number }
  | { type: 'bail_card' }
  | { type: 'go_jail' }
  | { type: 'collect_each'; amount: number };

export interface MonoCardDef {
  id: string;
  deck: 'chance' | 'fate';
  title: string;
  text: string;
  effect: MonoCardEffect;
}

export type MonoPhase = 'roll' | 'buy' | 'manage' | 'debt' | 'trade' | 'finished';

export interface MonoDebt {
  debtor: number;
  /** Null means owed to the city bank. */
  creditor: number | null;
  amount: number;
  reason: string;
}

export interface MonoTradeOffer {
  fromSeat: number;
  toSeat: number;
  giveCash: number;
  wantCash: number;
  giveTiles: number[];
  wantTiles: number[];
}

export interface MonoPlayerStats {
  rentCollected: number;
  rentPaid: number;
  propertiesBought: number;
  housesBuilt: number;
  tradesDone: number;
  jailVisits: number;
}

export interface MonoPlayerState {
  seatIndex: number;
  userId: string;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  cash: number;
  pos: number;
  inJail: boolean;
  jailTries: number;
  bailCards: number;
  bankrupt: boolean;
  bankruptOrder: number;
  stats: MonoPlayerStats;
}

export type MonoPlayerView = MonoPlayerState;

export type MonoEvent =
  | { seq: number; round: number; kind: 'roll'; seat: number; d1: number; d2: number; from: number; to: number; passedGo: boolean }
  | { seq: number; round: number; kind: 'buy'; seat: number; tile: number; price: number }
  | { seq: number; round: number; kind: 'rent'; from: number; to: number; tile: number; amount: number }
  | { seq: number; round: number; kind: 'card'; seat: number; card: MonoCardDef }
  | { seq: number; round: number; kind: 'tax'; seat: number; amount: number }
  | { seq: number; round: number; kind: 'jail'; seat: number; action: 'enter' | 'escape' | 'stay' }
  | { seq: number; round: number; kind: 'build'; seat: number; tile: number; houses: number; sold?: boolean }
  | { seq: number; round: number; kind: 'mortgage'; seat: number; tile: number; mortgaged: boolean }
  | { seq: number; round: number; kind: 'trade'; from: number; to: number; accepted: boolean }
  | { seq: number; round: number; kind: 'bankrupt'; seat: number; creditor: number | null }
  | { seq: number; round: number; kind: 'game_end'; winners: number[] };

export type MonoAction =
  | { type: 'roll' }
  | { type: 'buy' }
  | { type: 'decline_buy' }
  | { type: 'build'; tile: number }
  | { type: 'sell_house'; tile: number }
  | { type: 'mortgage'; tile: number }
  | { type: 'unmortgage'; tile: number }
  | { type: 'pay_bail' }
  | { type: 'use_card' }
  | { type: 'pay_debt' }
  | { type: 'bankrupt' }
  | { type: 'offer_trade'; toSeat: number; giveCash: number; wantCash: number; giveTiles: number[]; wantTiles: number[] }
  | { type: 'accept_trade' }
  | { type: 'reject_trade' }
  | { type: 'cancel_trade' }
  | { type: 'end_turn' };

export interface MonoState {
  phase: MonoPhase;
  config: MonoConfig;
  round: number;
  maxRounds: number;
  turnCount: number;
  seq: number;
  currentSeat: number;
  doublesStreak: number;
  extraRollPending: boolean;
  /** Tracks whether a pending debt happened before rolling out of jail on 3rd failed try. */
  pendingJailReleaseMove: boolean;
  tradesThisTurn: number;
  lastDice: [number, number] | null;
  lastCard: MonoCardDef | null;
  tiles: MonoTileState[];
  chanceDeck: string[];
  fateDeck: string[];
  debt: MonoDebt | null;
  trade: MonoTradeOffer | null;
  winners: number[];
  events: MonoEvent[];
  log: string[];
  players: MonoPlayerState[];
}

export interface MonoView {
  phase: MonoPhase;
  config: MonoConfig;
  round: number;
  maxRounds: number;
  turnCount: number;
  seq: number;
  currentSeat: number;
  doublesStreak: number;
  extraRollPending: boolean;
  tradesThisTurn: number;
  lastDice: [number, number] | null;
  lastCard: MonoCardDef | null;
  chanceDeckCount: number;
  fateDeckCount: number;
  tiles: MonoTileState[];
  debt: MonoDebt | null;
  trade: MonoTradeOffer | null;
  winners: number[];
  events: MonoEvent[];
  log: string[];
  players: MonoPlayerView[];
  viewer: number | null;
}
