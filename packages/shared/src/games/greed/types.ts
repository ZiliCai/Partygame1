export type GreedHazardKind = 'boulder' | 'arrows' | 'lava' | 'mist' | 'abyss';

export type GreedChoice = 'explore' | 'retreat';

export interface GreedConfig {
  rounds: 5 | 3;
  hideBank: boolean;
}

export type GreedCard =
  | { id: string; kind: 'treasure'; value: number }
  | { id: string; kind: 'hazard'; hazard: GreedHazardKind }
  | { id: string; kind: 'relic'; relicId: number; name: string };

export interface GreedPathCard {
  card: GreedCard;
  gemsLeft: number;
  claimedBy: number | null;
  bust?: boolean;
  step: number;
}

export interface GreedPlayerStats {
  relicsClaimed: number;
  relicGems: number;
  pathGemsTaken: number;
  safeRetreats: number;
  busts: number;
  lostGems: number;
  maxSingleBank: number;
}

export interface GreedRoundPlayerRecord {
  gained: number;
  busted: boolean;
  relics: number;
}

export interface GreedPlayerState {
  seatIndex: number;
  userId: string;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  bank: number;
  pocket: number;
  inTemple: boolean;
  choice: GreedChoice | null;
  roundGained: number;
  roundRelics: number;
  bustedThisRound: boolean;
  history: GreedRoundPlayerRecord[];
  stats: GreedPlayerStats;
}

export interface GreedPlayerView {
  seatIndex: number;
  userId: string;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  /** Masked as null for opponents/spectators when hideBank is enabled before game end. */
  bank: number | null;
  pocket: number;
  inTemple: boolean;
  decided: boolean;
  bustedThisRound: boolean;
  relicsClaimed: number;
  history: Array<{ gained: number | null; busted: boolean; relics: number }>;
  stats: GreedPlayerStats;
}

export type GreedRoundEndReason = 'bust' | 'all_retreated' | 'deck_empty';

export interface GreedRoundSummary {
  round: number;
  endReason: GreedRoundEndReason;
  bustHazard: GreedHazardKind | null;
  pathLength: number;
  results: Array<{
    seat: number;
    gained: number | null;
    lost: number;
    relics: number;
    busted: boolean;
  }>;
}

export interface GreedRetreatOutcome {
  seat: number;
  pocket: number;
  pathShare: number;
  relicGems: number;
  relicsClaimed: string[];
  /** Masked as null when hideBank hides this seat's total. */
  totalBanked: number | null;
}

export interface GreedStepReveal {
  seq: number;
  round: number;
  step: number;
  choices: Array<{ seat: number; go: boolean }>;
  retreaters: GreedRetreatOutcome[];
  flipped: GreedPathCard | null;
  explorerShare: number;
  explorerRemainder: number;
  bustHazard: GreedHazardKind | null;
  bustedSeats: Array<{ seat: number; lost: number }>;
  roundEnd: GreedRoundSummary | null;
  pathSnapshot: GreedPathCard[];
}

export type GreedEvent =
  | {
      seq: number;
      round: number;
      step: number;
      kind: 'round_start';
      openingCard: GreedPathCard;
      share: number;
      remainder: number;
    }
  | {
      seq: number;
      round: number;
      step: number;
      kind: 'resolve';
      retreaters: Array<{ seat: number; haul: number; relics: number }>;
      exploringSeats: number[];
      flipped: GreedPathCard | null;
      explorerShare: number;
      bustHazard: GreedHazardKind | null;
    }
  | {
      seq: number;
      round: number;
      step: number;
      kind: 'round_end';
      endReason: GreedRoundEndReason;
      bustHazard: GreedHazardKind | null;
    }
  | {
      seq: number;
      round: number;
      step: number;
      kind: 'game_end';
      winners: number[];
    };

export type GreedAction = { type: 'decide'; go: boolean };

export interface GreedState {
  phase: 'decide' | 'finished';
  config: GreedConfig;
  round: number;
  step: number;
  seq: number;
  deck: GreedCard[];
  path: GreedPathCard[];
  removedHazards: Record<GreedHazardKind, number>;
  relicsClaimedTotal: number;
  lastStep: GreedStepReveal | null;
  roundHistory: GreedRoundSummary[];
  winners: number[];
  events: GreedEvent[];
  log: string[];
  players: GreedPlayerState[];
}

export interface GreedView {
  phase: 'decide' | 'finished';
  config: GreedConfig;
  round: number;
  totalRounds: number;
  step: number;
  seq: number;
  path: GreedPathCard[];
  deckCount: number;
  removedHazards: Record<GreedHazardKind, number>;
  relicsInDeckCount: number;
  relicsClaimedTotal: number;
  nextRelicValue: number;
  lastStep: GreedStepReveal | null;
  roundHistory: GreedRoundSummary[];
  winners: number[];
  events: GreedEvent[];
  log: string[];
  viewer: number | null;
  myChoice: GreedChoice | null;
  myBank: number | null;
  players: GreedPlayerView[];
}
