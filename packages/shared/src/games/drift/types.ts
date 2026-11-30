/** 雾海孤舟: an original hidden-loyalty survival game on a drifting boat. */

export type DriftCharId = 'helmsman' | 'smith' | 'fisher' | 'medic' | 'teller' | 'merchant';

export type DriftSupplyKind = 'water' | 'ration' | 'oar' | 'harpoon' | 'buoy' | 'medkit' | 'flare' | 'treasure';

export interface DriftCard {
  id: string;
  kind: DriftSupplyKind;
  /** Treasure face value (1–3); 0 for everything else. */
  value: number;
}

export type DriftSeaKind = 'gulls' | 'calm' | 'sun' | 'wave' | 'sharks' | 'current' | 'crate' | 'rain';

export interface DriftSeaCard {
  id: string;
  kind: DriftSeaKind;
}

export type DriftBond = 'love' | 'hate';

export interface DriftConfig {
  /** 'short' lands two sea miles earlier. */
  voyage: 'standard' | 'short';
}

export interface DriftIntel {
  seat: number;
  which: DriftBond;
  target: number;
}

export interface DriftPlayerStats {
  rowed: number;
  grabs: number;
  grabWins: number;
  fed: number;
  damageTaken: number;
}

export interface DriftPlayerState {
  seatIndex: number;
  userId: string;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  char: DriftCharId;
  hp: number;
  maxHp: number;
  alive: boolean;
  diedDay: number | null;
  hand: DriftCard[];
  love: number;
  hate: number;
  intel: DriftIntel[];
  stats: DriftPlayerStats;
}

export type DriftPhase = 'salvage' | 'day' | 'dusk' | 'finished';

export type DriftEndReason = 'landed' | 'adrift' | 'last' | 'wiped';

/** Public record of who helped or hurt whom; bots read it to guess loyalties. */
export interface DriftDeed {
  day: number;
  from: number;
  to: number;
  kind: 'harm' | 'help';
}

export type DriftEvent =
  | { seq: number; day: number; kind: 'pick'; seat: number; card: DriftSupplyKind }
  | { seq: number; day: number; kind: 'row'; seat: number; miles: number }
  | { seq: number; day: number; kind: 'flare'; seat: number; miles: number }
  | { seq: number; day: number; kind: 'heal'; seat: number; target: number; amount: number; via: 'water' | 'ration' | 'medkit' | 'skill' }
  | { seq: number; day: number; kind: 'give'; seat: number; target: number; card: DriftSupplyKind | null }
  | {
      seq: number;
      day: number;
      kind: 'grab';
      seat: number;
      target: number;
      atk: number;
      def: number;
      won: boolean;
      /** Masked to null for viewers other than the two fighters. */
      card: DriftSupplyKind | null;
    }
  | { seq: number; day: number; kind: 'seize'; seat: number; target: number; atk: number; def: number; won: boolean }
  | { seq: number; day: number; kind: 'fish'; seat: number; caught: boolean }
  | { seq: number; day: number; kind: 'peek'; seat: number; target: number; which: DriftBond }
  | { seq: number; day: number; kind: 'wait'; seat: number }
  | { seq: number; day: number; kind: 'sea'; seat: number; card: DriftSeaKind }
  | { seq: number; day: number; kind: 'steer'; seat: number; discarded: DriftSeaKind }
  | {
      seq: number;
      day: number;
      kind: 'sea_resolve';
      card: DriftSeaKind;
      target: number | null;
      damage: number;
      buoyed: boolean;
      gifts: number[];
    }
  | { seq: number; day: number; kind: 'hunger'; seat: number; ate: DriftSupplyKind | null }
  | { seq: number; day: number; kind: 'death'; seat: number }
  | { seq: number; day: number; kind: 'helm'; seat: number }
  | { seq: number; day: number; kind: 'end'; reason: DriftEndReason };

export type DriftAction =
  | { type: 'pick'; cardId: string }
  | { type: 'row' }
  | { type: 'use'; cardId: string; target?: number }
  | { type: 'give'; cardId: string; target: number }
  | { type: 'grab'; target: number; want?: DriftSupplyKind }
  | { type: 'seize' }
  | { type: 'skill'; target?: number; which?: DriftBond }
  | { type: 'wait' }
  | { type: 'steer' }
  | { type: 'resolve'; target?: number; give?: number[] };

export interface DriftScore {
  seat: number;
  alive: boolean;
  survival: number;
  love: number;
  hate: number;
  treasure: number;
  total: number;
}

export interface DriftState {
  phase: DriftPhase;
  config: DriftConfig;
  day: number;
  maxDays: number;
  helm: number;
  progress: number;
  target: number;
  supply: DriftCard[];
  supplyDiscard: DriftCard[];
  sea: DriftSeaCard[];
  seaDiscard: DriftSeaCard[];
  salvage: DriftCard[];
  order: number[];
  turn: number;
  seaCard: DriftSeaCard | null;
  steered: boolean;
  endReason: DriftEndReason | null;
  scores: DriftScore[];
  deeds: DriftDeed[];
  seq: number;
  idSeq: number;
  events: DriftEvent[];
  log: string[];
  players: DriftPlayerState[];
}

export interface DriftPlayerView {
  seatIndex: number;
  userId: string;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  char: DriftCharId;
  hp: number;
  maxHp: number;
  alive: boolean;
  diedDay: number | null;
  handCount: number;
  /** Only the viewer's own hand, or everyone's once the game is over. */
  hand: DriftCard[] | null;
  love: number | null;
  hate: number | null;
  stats: DriftPlayerStats;
}

export interface DriftView {
  phase: DriftPhase;
  config: DriftConfig;
  day: number;
  maxDays: number;
  helm: number;
  progress: number;
  target: number;
  supplyCount: number;
  salvage: DriftCard[];
  order: number[];
  turn: number;
  /** Seat that has to act now, or null. */
  actor: number | null;
  seaCard: DriftSeaCard | null;
  steered: boolean;
  endReason: DriftEndReason | null;
  scores: DriftScore[];
  deeds: DriftDeed[];
  seq: number;
  events: DriftEvent[];
  log: string[];
  viewer: number | null;
  /** What the viewer has learned about other seats (their own bonds excluded). */
  intel: DriftIntel[];
  players: DriftPlayerView[];
}
