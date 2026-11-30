export type MonoMode = 'fast30' | 'classic';

export const MONO_STARTING_CASH = [1000, 1500, 2000, 2500, 3000] as const;

export interface MonoConfig {
  mapId: string;
  fastRounds: number;
  freeParkingPot: boolean;
  mode: MonoMode;
  startingCash: (typeof MONO_STARTING_CASH)[number];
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
  | 'utility'
  | 'station'
  | 'chance'
  | 'fate'
  | 'tax'
  | 'jail'
  | 'sight'
  | 'free'
  | 'gotojail';

export interface MonoTileDef {
  index: number;
  name: string;
  kind: MonoTileKind;
  group?: string;
  price?: number;
  buildCost?: number;
  /** [base, 1h, 2h, 3h, 4h, hotel]; monopoly base without houses = 2 * rents[0]. */
  rents?: readonly [number, number, number, number, number, number];
  taxAmount?: number;
  taxOnPass?: boolean;
}

export interface MonoNode extends MonoTileDef {
  x: number;
  y: number;
  next: number[];
  side?: 'n' | 'e' | 's' | 'w';
}

export interface MonoMapDef {
  id: string;
  name: string;
  summary: string;
  tagline: string;
  intro?: string;
  currency: '¥' | '€' | '£' | '$';
  regions: { name: string; color: string; nodes: number[]; labelX: number; labelY: number }[];
  shape: 'loop' | 'network';
  cols: number;
  rows: number;
  nodes: MonoNode[];
  start: number;
  jail: number;
  banks: number[];
  salary: number;
  sightBonus?: number;
  groups: Record<string, { name: string; color: string; bg: string }>;
  houseSupply?: MonoSupply;
  utilityMultipliers?: [number, number];
  stationRents: readonly number[];
  countMortgagedStations?: boolean;
  chance: readonly MonoCardDef[];
  fate: readonly MonoCardDef[];
  defaultFastRounds: number;
  /** `painted`: the map has a full art set under /assets/monopoly/<id>/ (base map, title, tile models). */
  art?: { center?: string; painted?: boolean; emblems?: boolean };
  /** Map-only rules; maps without it play the original rules. */
  features?: MonoFeatureConfig;
}

export type MonoFeatureId = 'gate' | 'festival' | 'metro' | 'wind' | 'portFee' | 'fog' | 'congestion';

export interface MonoFeatureConfig {
  /** A city gate on one edge, open on odd rounds only. */
  gate?: { from: number; to: number; name: string };
  /** One colour group at a time has boosted rent; rotates every `every` rounds. */
  festival?: { name: string; every: number; multiplier: number };
  /** Landing on a listed station may ride to another one for a fare. */
  metro?: { stations: number[]; fare: number };
  /** Rolled each round; a gale closes `closes`, a breeze adds a step to moves that use a sea edge. */
  wind?: { closes: [number, number]; seaEdges: [number, number][] };
  /** Moves that use a sea edge and touch a port pay its owner once. */
  portFee?: { ports: number[]; fee: number; feeMany: number };
  /** Rolled each round; in fog a roll with several landing choices takes a random one. */
  fog?: { chance: number };
  /** A dice move that enters the zone from outside pays the fee to the bank (or the pot), once. */
  congestion?: { name: string; zone: number[]; fee: number };
}

export type MonoWind = 'calm' | 'breeze' | 'gale';

/** Live state of the map features, all public. */
export interface MonoFeatureState {
  /** Round these values were last rolled for. */
  round: number;
  festival: { group: string; until: number } | null;
  wind: MonoWind | null;
  /** Missing on games saved before London existed. */
  fog?: boolean;
  /** Landing to settle after a metro choice. */
  metro: { depth: number; rent?: 'double_station' | 'utility_10' } | null;
}

export interface MonoSupply { houses: number; hotels: number }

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
  | { type: 'nearest_station'; double?: boolean }
  | { type: 'nearest_utility' }
  | { type: 'pay_each'; amount: number }
  | { type: 'repairs'; houseCost: number; hotelCost: number }
  | { type: 'bail_card' }
  | { type: 'go_jail' }
  | { type: 'collect_each'; amount: number; inFull?: boolean };

export interface MonoCardDef {
  id: string;
  deck: 'chance' | 'fate';
  title: string;
  text: string;
  effect: MonoCardEffect;
}

export type MonoPhase = 'route' | 'metro' | 'roll' | 'buy' | 'auction' | 'manage' | 'debt' | 'trade' | 'finished';

export interface MonoAuction {
  tile: number;
  amount: number;
  leader: number | null;
  bidder: number;
  eligible: number[];
}

export interface MonoDebt {
  debtor: number;
  /** Null means owed to the city bank. */
  creditor: number | null;
  amount: number;
  reason: string;
  remainingTransfers?: { from: number; to: number }[];
  cardPayment?: boolean;
  toPot?: boolean;
  pendingLanding?: { depth: number; rent?: 'double_station' | 'utility_10' };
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
  trail: number[];
  inJail: boolean;
  jailTries: number;
  bailCards: number;
  bankrupt: boolean;
  bankruptOrder: number;
  stats: MonoPlayerStats;
}

export type MonoPlayerView = MonoPlayerState;

export type MonoEvent =
  | { seq: number; round: number; kind: 'roll'; seat: number; d1: number; d2: number; from: number; to: number; path: number[]; passedGo: boolean }
  | { seq: number; round: number; kind: 'auction'; tile: number; winner: number | null; amount: number }
  | { seq: number; round: number; kind: 'buy'; seat: number; tile: number; price: number }
  | { seq: number; round: number; kind: 'rent'; from: number; to: number; tile: number; amount: number }
  | { seq: number; round: number; kind: 'card'; seat: number; card: MonoCardDef }
  | { seq: number; round: number; kind: 'tax'; seat: number; amount: number }
  | { seq: number; round: number; kind: 'jail'; seat: number; action: 'enter' | 'escape' | 'stay' }
  | { seq: number; round: number; kind: 'build'; seat: number; tile: number; houses: number; sold?: boolean }
  | { seq: number; round: number; kind: 'mortgage'; seat: number; tile: number; mortgaged: boolean }
  | { seq: number; round: number; kind: 'trade'; from: number; to: number; accepted: boolean }
  | { seq: number; round: number; kind: 'bankrupt'; seat: number; creditor: number | null }
  | { seq: number; round: number; kind: 'game_end'; winners: number[] }
  | { seq: number; round: number; kind: 'metro'; seat: number; from: number; to: number; fare: number }
  | { seq: number; round: number; kind: 'port_fee'; from: number; to: number; tile: number; amount: number }
  /** A map feature changed (gate, festival, sea conditions); `text` is ready to show. */
  | { seq: number; round: number; kind: 'note'; feature: MonoFeatureId; text: string };

export type MonoAction =
  | { type: 'choose_route'; to: number }
  | { type: 'ride_metro'; to: number }
  /** Stay and settle the station the move landed on. */
  | { type: 'skip_metro' }
  | { type: 'roll' }
  | { type: 'buy' }
  | { type: 'decline_buy' }
  | { type: 'bid'; amount: number }
  | { type: 'pass_bid' }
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
  mapId: string;
  pot: number;
  bank: MonoSupply | null;
  auction: MonoAuction | null;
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
  /** Missing on games saved before map features existed. */
  feat?: MonoFeatureState;
}

export interface MonoView {
  phase: MonoPhase;
  mapId: string;
  pot: number;
  bank: MonoSupply | null;
  auction: MonoAuction | null;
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
  feat: MonoFeatureState | null;
}
