/** 《方舟动物园》(Ark Nova): faithful 1–4 player base-game types. Rules: docs/arknova/RULES.md */
import type { RoomSeat } from '../../types/common.js';

export type ArkContinent = 'africa' | 'americas' | 'asia' | 'australia' | 'europe';
export type ArkAnimalCategory = 'bird' | 'herbivore' | 'predator' | 'primate' | 'reptile' | 'bear' | 'pet';
export type ArkIcon = ArkContinent | ArkAnimalCategory | 'science' | 'rock' | 'water';
export type ArkActionId = 'animals' | 'build' | 'cards' | 'association' | 'sponsors';
export type ArkUniversityId = 'hand' | 'science2' | 'science_rep';
export type ArkBonusTileId =
  | 'money10'
  | 'xtoken3'
  | 'reputation2'
  | 'university'
  | 'partner_zoo'
  | 'enclosure3'
  | 'cards3'
  | 'multiplier'
  | 'sponsor';

export type ArkMapId =
  | 'map0'
  | 'mapA'
  | 'plan1'
  | 'plan2'
  | 'plan3'
  | 'plan4'
  | 'plan5'
  | 'plan6'
  | 'plan7'
  | 'plan8';

export type ArkMapPreset = 'map0' | 'mapA' | 'same_random' | 'asymmetric';

export interface ArkConfig {
  mapPreset: ArkMapPreset;
  /** When true, interactive abilities (Venom, Constriction, Hypnosis, Pilfering) use solo/peaceful blue bonuses instead. */
  peacefulMode: boolean;
}

export type ArkPhase = 'opening_draft' | 'playing' | 'break_discard' | 'cp10_discard' | 'finished';

export type ArkBuildingKind =
  | 'enclosure'
  | 'kiosk'
  | 'pavilion'
  | 'petting_zoo'
  | 'reptile_house'
  | 'aviary'
  | 'unique';

export interface ArkHexCoord {
  q: number;
  r: number;
}

export type ArkTerrain = 'plain' | 'rock' | 'water';

export interface ArkMapCellDef {
  q: number;
  r: number;
  terrain: ArkTerrain;
  bonus?: string | null;
  build2Only?: boolean;
}

export type ArkEffectTuple = [string, number];

export interface ArkMapDef {
  id: ArkMapId;
  name: string;
  ruleDesc: string;
  cells: ArkMapCellDef[];
  partnerZooSlots: ArkEffectTuple[][];
  universitySlots: ArkEffectTuple[][];
  lastWorker: ArkEffectTuple[];
  tokens: Array<{ effects: ArkEffectTuple[]; repeats: boolean }>;
  specialSpaces: Record<string, Array<[number, number]>>;
  prebuilt: Array<{ kind: ArkBuildingKind; size: number; cells: string[] }>;
}

export interface ArkPlacedBuilding {
  id: number;
  kind: ArkBuildingKind;
  size: number;
  cells: string[]; // "q,r" keys sorted
  occupied: boolean;
  used: number;
  extraSize: number;
  sponsorCardId?: string;
}

export interface ArkAnimalAbilityDef {
  keyword: string;
  name: string;
  value: number | string | null;
  text: string;
}

export interface ArkAnimalCardDef {
  id: string;
  type: 'animal';
  name: string;
  latinName: string;
  cost: number;
  size: number;
  standardSize: number | null;
  rock: number;
  water: number;
  specialEnclosures: Array<{ type: 'petting_zoo' | 'reptile_house' | 'aviary'; size: number }>;
  tags: ArkIcon[];
  continents: ArkContinent[];
  requirements: string[];
  abilities: ArkAnimalAbilityDef[];
  appeal: number;
  conservation: number;
  reputation: number;
}

export interface ArkSponsorBuildingSpec {
  size: number;
  rock: number;
  water: number;
  minBorder: number;
  needsAdjacency: boolean;
  shape: Array<[number, number]>;
}

export interface ArkSponsorEffectDesc {
  timing: 'immediate' | 'passive' | 'income' | 'endgame';
  text: string;
  iconOnly: boolean;
}

export interface ArkSponsorCardDef {
  id: string;
  type: 'sponsor';
  name: string;
  level: number;
  human: boolean;
  rock: number;
  water: number;
  tags: ArkIcon[];
  continents: ArkContinent[];
  requirements: string[];
  minReputation?: number;
  maxAppeal?: number;
  effects: ArkSponsorEffectDesc[];
  building?: ArkSponsorBuildingSpec;
  appeal: number;
  conservation: number;
  reputation: number;
}

export interface ArkProjectSlotDef {
  position: 1 | 2 | 3;
  required: number | null;
  animalSize?: { min?: number; max?: number };
  rewards: Array<{ reward: string; amount: number }>;
}

export interface ArkProjectCardDef {
  id: string;
  type: 'project';
  name: string;
  category: 'base' | 'normal' | 'breed' | 'release';
  icon: string;
  slots: ArkProjectSlotDef[];
  playBonus: Array<[string, number]>;
  text: string;
}

export interface ArkEndgameTier {
  threshold: number;
  conservation: number;
}

export interface ArkEndgameCardDef {
  id: string;
  type: 'endgame';
  name: string;
  text: string;
  scoring: ArkEndgameTier[];
  rules?: string[];
}

export type ArkCardDef = ArkAnimalCardDef | ArkSponsorCardDef | ArkProjectCardDef | ArkEndgameCardDef;

export type ArkActionToken = 'venom' | 'constriction' | 'multiplier';

export interface ArkPlayerStats {
  won: number;
  score: number;
  appeal: number;
  cp: number;
  animals: number;
  sponsors: number;
  projects: number;
  buildings: number;
}

export interface ArkPlayerState
  extends Pick<RoomSeat, 'seatIndex' | 'userId' | 'nickname' | 'avatarId' | 'isBot'> {
  mapId: ArkMapId;
  slots: ArkActionId[]; // index 0 = slot 1 (strength 1) ... index 4 = slot 5 (strength 5)
  upgraded: ArkActionId[];
  actionTokens: Partial<Record<ArkActionId, ArkActionToken[]>>;
  appeal: number;
  money: number;
  conservation: number;
  reputation: number;
  xtokens: number;
  workers: number;
  workersOut: Partial<Record<'reputation' | 'partner_zoo' | 'university' | 'project', number>>;
  partnerZoos: ArkContinent[];
  universities: ArkUniversityId[];
  leftTokens: boolean[]; // 7 tokens on left edge, true = still unclaimed on board
  hand: string[];
  publicHand: string[];
  zooCards: string[]; // animals and sponsors in zoo (excluding released animals)
  finalCards: string[];
  buildings: ArkPlacedBuilding[];
  housing: Record<string, { buildingId: number; spaces: number }>; // animal cardId -> housing info
  cardTokens: Record<string, number | string>; // e.g. breeding tokens, okapi tokens, waza choice ('small'|'large')
  tucked: string[];
  fullCoverScored: boolean;
  lastAction: ArkActionId | 'xtoken' | null;
  releasedCount: number;
  keptOpening: boolean;
  discardedFinal: boolean;
  stats: ArkPlayerStats;
}

export interface ArkPublicPlayer
  extends Pick<RoomSeat, 'seatIndex' | 'userId' | 'nickname' | 'avatarId' | 'isBot'> {
  mapId: ArkMapId;
  slots: ArkActionId[];
  upgraded: ArkActionId[];
  actionTokens: Partial<Record<ArkActionId, ArkActionToken[]>>;
  appeal: number;
  money: number;
  conservation: number;
  reputation: number;
  xtokens: number;
  workers: number;
  workersOut: Partial<Record<'reputation' | 'partner_zoo' | 'university' | 'project', number>>;
  partnerZoos: ArkContinent[];
  universities: ArkUniversityId[];
  leftTokens: boolean[];
  handCount: number;
  publicHand: string[];
  zooCards: string[];
  finalCardCount: number;
  revealedFinalCards?: string[]; // only when finished
  buildings: ArkPlacedBuilding[];
  housing: Record<string, { buildingId: number; spaces: number }>;
  cardTokens: Record<string, number | string>;
  tuckedCount: number;
  releasedCount: number;
  lastAction: ArkActionId | 'xtoken' | null;
  keptOpening: boolean;
  discardedFinal: boolean;
  scoreBreakdown?: ArkScoreBreakdown;
  stats: ArkPlayerStats;
}

export interface ArkScoreBreakdown {
  appeal: number;
  targetAppeal: number;
  cpBeforeEndgame: number;
  finalCardCp: number;
  sponsorEndgameCp: number;
  endgameAppealBonus: number;
  finalCp: number;
  finalScore: number; // Revised official scale: 100 + appeal - targetAppeal(finalCp)
  netCrossover: number; // appeal - targetAppeal(finalCp)
  projectsSupported: number;
}

export type ArkPendingStep =
  | { kind: 'turn'; seat: number }
  | {
      kind: 'act_cards';
      seat: number;
      draw: number;
      discard: number;
      maySnap: boolean;
      upgraded: boolean;
      drawn: number;
    }
  | {
      kind: 'act_build';
      seat: number;
      budget: number;
      built: Array<{ kind: ArkBuildingKind; size: number }>;
      upgraded: boolean;
      normalDone: boolean;
      engineerUsed: boolean;
    }
  | {
      kind: 'act_animals';
      seat: number;
      remaining: number;
      played: number;
      phase: 'play' | 'bonus' | 'take';
      allSmall: boolean;
    }
  | {
      kind: 'act_association';
      seat: number;
      strength: number;
      remaining: number;
      used: Array<'reputation' | 'partner_zoo' | 'university' | 'project'>;
      donated: boolean;
      side2: boolean;
    }
  | {
      kind: 'act_sponsors';
      seat: number;
      strength: number;
      budget: number;
      played: number;
    }
  | { kind: 'sponsor_building'; seat: number; cardId: string }
  | { kind: 'paid_sponsor'; seat: number }
  | { kind: 'free_build'; seat: number; kinds: Array<{ kind: ArkBuildingKind; size: number }>; sourceLabel?: string }
  | { kind: 'move_animals'; seat: number; buildingId: number }
  | { kind: 'upgrade'; seat: number; reason?: string }
  | { kind: 'upgrade_or_worker'; seat: number }
  | { kind: 'conservation_tile'; seat: number; space: 5 | 8 }
  | { kind: 'take_card'; seat: number }
  | { kind: 'discard_hand'; seat: number; count: number; limit?: number }
  | { kind: 'clever'; seat: number }
  | { kind: 'place_multiplier'; seat: number }
  | { kind: 'gain_partner_zoo'; seat: number }
  | { kind: 'gain_university'; seat: number }
  | { kind: 'ab_pick'; seat: number; cards: string[]; count: number; sourceLabel: string }
  | { kind: 'ab_hunter'; seat: number; cards: string[]; sourceLabel: string }
  | { kind: 'ab_snap'; seat: number; left: number; canReplenish: boolean; replenishBetween: boolean }
  | { kind: 'ab_sun'; seat: number; left: number; cardId: string }
  | { kind: 'ab_dig'; seat: number; left: number }
  | { kind: 'ab_pouch'; seat: number; left: number; cardId: string }
  | { kind: 'ab_resist'; seat: number; cards: string[] }
  | { kind: 'ab_project'; seat: number; only: string[] | null }
  | { kind: 'ab_boost'; seat: number; action: ArkActionId }
  | { kind: 'ab_pilfer_pick'; seat: number; candidates: number[] }
  | { kind: 'ab_pilfer'; seat: number; thief: number }
  | { kind: 'ab_hypnosis_pick'; seat: number; candidates: number[]; reach: number }
  | { kind: 'waza_kind'; seat: number }
  | { kind: 'okapi_stable'; seat: number }
  | { kind: 'multiplier_repeat'; seat: number }
  | { kind: 'extra_action'; seat: number; actions: ArkActionId[]; optional: boolean; owner: number; label: string }
  | { kind: 'turn_end'; seat: number; phase: 0 | 1 }
  | { kind: 'extra_end'; seat: number; phase: 0 | 1; owner: number }
  | { kind: 'break'; initiator: number; phase: 0 | 1 | 2 | 3; order: number[] }
  | { kind: 'final_scoring'; seat: number; phase: 0 | 1 };

export interface ArkTurnContext {
  action: ArkActionId;
  xtoken: boolean;
  strength: number;
  after: Array<ArkPendingStep>;
  borrowed?: { action: ArkActionId; upgraded: boolean; owner: number } | null;
}

export interface ArkEvent {
  seq: number;
  round: number;
  seat?: number;
  kind:
    | 'start'
    | 'draft'
    | 'action'
    | 'build'
    | 'animal'
    | 'sponsor'
    | 'project'
    | 'upgrade'
    | 'break'
    | 'attack'
    | 'end_trigger'
    | 'finish';
  text: string;
}

export interface ArkState {
  config: ArkConfig;
  playerCount: number;
  players: ArkPlayerState[];
  phase: ArkPhase;
  currentSeat: number;
  round: number; // Break count + 1 (or Solo round 1..6)
  turnCount: number;
  soloTurnsLeft: number; // 27 total in solo mode
  soloRoundTurnsLeft: number;
  deck: string[];
  discard: string[];
  display: Array<string | null>; // 6 folders (0..5)
  finalDeck: string[];
  baseProjects: string[];
  baseProjectDeck: string[];
  projects: string[];
  projectTokens: Record<string, Partial<Record<1 | 2 | 3, number | 'blocked'>>>;
  donations: number;
  partnerZoosAvailable: ArkContinent[];
  universitiesAvailable: ArkUniversityId[];
  bonusTiles: Record<5 | 8, ArkBonusTileId[]>;
  breakPos: number;
  breakLimit: number;
  breakBy: number | null;
  finalCardDiscarded: boolean;
  endBy: number | null;
  finalTurns: number | null;
  winnerSeatIndex: number | null;
  turn: ArkTurnContext | null;
  turnStack: ArkTurnContext[];
  harborUsedThisTurn: boolean;
  stack: ArkPendingStep[];
  events: ArkEvent[];
  /** The state just before the current player chose an action; set only while nothing of it has happened yet. */
  actionUndo?: ArkState | null;
}

export interface ArkView {
  config: ArkConfig;
  playerCount: number;
  phase: ArkPhase;
  currentSeat: number;
  activeSeats: number[];
  round: number;
  turnCount: number;
  soloTurnsLeft: number;
  soloRoundTurnsLeft: number;
  deckCount: number;
  discardCount: number;
  display: Array<string | null>;
  baseProjects: string[];
  baseProjectDeckCount: number;
  projects: string[];
  projectTokens: Record<string, Partial<Record<1 | 2 | 3, number | 'blocked'>>>;
  donations: number;
  nextDonationCost: number;
  partnerZoosAvailable: ArkContinent[];
  universitiesAvailable: ArkUniversityId[];
  bonusTiles: Record<5 | 8, ArkBonusTileId[]>;
  breakPos: number;
  breakLimit: number;
  breakBy: number | null;
  finalCardDiscarded: boolean;
  endBy: number | null;
  finalTurns: number | null;
  winnerSeatIndex: number | null;
  harborAvailable: boolean;
  harborUsedThisTurn: boolean;
  players: ArkPublicPlayer[];
  mySeatIndex: number | null;
  myHand: string[];
  myFinalCards: string[];
  myTucked: string[];
  /** Current top pending prompt if this viewer or everyone acts on it. */
  pending: ArkPendingStep | null;
  turn: { action: ArkActionId; xtoken: boolean; strength: number; borrowedOwner: number | null } | null;
  /** True when this viewer may take back the action they just chose (nothing of it has happened yet). */
  canCancelAction: boolean;
  events: ArkEvent[];
}

export type ArkAction =
  | { type: 'keep_opening'; cards: string[] }
  | { type: 'discard_final'; cardId: string }
  | { type: 'discard_hand'; cardId: string }
  | { type: 'harbor_discard'; cardId: string }
  | { type: 'play_action'; action: ArkActionId; xTokens: number; asXToken?: boolean }
  | { type: 'cancel_action' }
  | { type: 'cards_draw_deck' }
  | { type: 'cards_take_display'; folderIndex: number; snap?: boolean }
  | { type: 'cards_skip' }
  | { type: 'build_place'; kind: ArkBuildingKind; size: number; cells: string[]; asEngineer?: boolean }
  | { type: 'build_done' }
  | { type: 'play_animal'; cardId: string; buildingId: number; displayIndex?: number }
  | { type: 'animals_take_small'; displayIndex: number }
  | { type: 'animals_done' }
  | { type: 'assoc_reputation' }
  | { type: 'assoc_partner_zoo'; continent: ArkContinent }
  | { type: 'assoc_university'; university: ArkUniversityId }
  | {
      type: 'assoc_project';
      projectId: string;
      position: 1 | 2 | 3;
      leftTokenIndex: number;
      source: 'board' | 'hand' | 'display';
      displayIndex?: number;
      releaseAnimalId?: string;
      breedingCardId?: string;
    }
  | { type: 'assoc_donate' }
  | { type: 'assoc_done' }
  | { type: 'sponsors_break' }
  | { type: 'play_sponsor'; cardId: string; displayIndex?: number }
  | { type: 'sponsors_done' }
  | { type: 'place_sponsor_building'; cells: string[] }
  | { type: 'paid_sponsor_play'; cardId: string }
  | { type: 'paid_sponsor_skip' }
  | { type: 'free_build_place'; kind: ArkBuildingKind; size: number; cells: string[] }
  | { type: 'free_build_skip' }
  | { type: 'move_animal'; cardId: string }
  | { type: 'move_animal_done' }
  | { type: 'choose_upgrade'; action: ArkActionId }
  | { type: 'choose_worker' }
  | { type: 'choose_cp_tile'; tile: ArkBonusTileId | 'money5' }
  | { type: 'take_card_deck' }
  | { type: 'take_card_display'; folderIndex: number }
  | { type: 'clever_move'; action: ArkActionId | 'skip' }
  | { type: 'place_multiplier'; action: ArkActionId }
  | { type: 'gain_partner_zoo'; continent: ArkContinent }
  | { type: 'gain_university'; university: ArkUniversityId }
  | { type: 'ab_pick_card'; cardId: string }
  | { type: 'ab_hunter_take'; cardId: string | 'skip' }
  | { type: 'ab_snap_take'; folderIndex: number }
  | { type: 'ab_snap_replenish' }
  | { type: 'ab_snap_skip' }
  | { type: 'ab_sun_sell'; cardId: string | 'done' }
  | { type: 'ab_dig_display'; folderIndex: number }
  | { type: 'ab_dig_hand'; cardId: string }
  | { type: 'ab_dig_done' }
  | { type: 'ab_pouch_tuck'; cardId: string | 'done' }
  | { type: 'ab_resist_keep'; cardId: string }
  | { type: 'ab_project_take'; projectId: string | 'skip' }
  | { type: 'ab_boost_place'; slot: 1 | 5 | 'skip' }
  | { type: 'ab_pick_target'; targetSeat: number }
  | { type: 'ab_pilfer_respond'; mode: 'card' | 'money' }
  | { type: 'waza_choose_kind'; kind: 'small' | 'large' }
  | { type: 'okapi_respond'; use: boolean }
  | { type: 'multiplier_repeat'; repeat: boolean }
  | { type: 'extra_action_play'; action: ArkActionId | 'skip'; xTokens: number };
