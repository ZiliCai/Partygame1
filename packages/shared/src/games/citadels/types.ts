/** 《富饶之城》(Citadels): faithful replica of the classic 2-7 player city-building & secret character drafting game. Rules: docs/citadels/RULES.md */
import type { RoomSeat } from '../../types/common.js';

export type CitColor = 'noble' | 'religious' | 'trade' | 'military' | 'unique';

/** Classic 8 characters numbered 1..8. */
export type CitCharId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type CitPhase =
  | 'draft'       // Secret character selection (and 2p/3p discard steps)
  | 'turn'        // Active character taking their turn (income -> abilities/build -> end)
  | 'choose_draw' // Active character drew 2 or 3 cards and must choose 1 to keep
  | 'graveyard'   // Someone with Graveyard may pay 1 gold to claim the destroyed district
  | 'finished';

export interface CitConfig {
  /** Number of built districts that triggers the final round (classic 8, fast 7). */
  targetDistricts: 7 | 8;
}

export interface CitDistrictDef {
  id: string;
  name: string;
  color: CitColor;
  cost: number;
  /** Extra VP at game end (e.g. University +2, Dragon Gate +2). */
  bonusPoints?: number;
  copies: number;
  ability?: string;
}

/** One built district in a player's city. */
export interface CitBuiltDistrict {
  cardId: string;
  /** Round number in which it was built (used by Haunted City: cannot change color if built on final round). */
  builtRound: number;
}

export interface CitPlayerStats {
  won: number;
  score: number;
  districts: number;
  goldEarned: number;
  destroyed: number;
  assassinated: number;
}

export interface CitPlayer
  extends Pick<RoomSeat, 'seatIndex' | 'userId' | 'nickname' | 'avatarId' | 'isBot'> {
  gold: number;
  hand: string[];
  city: CitBuiltDistrict[];
  /** Characters chosen by this seat this round (1 char in 4-7p; 2 chars in 2-3p). */
  characters: CitCharId[];
  /** Characters already revealed/played this round. */
  revealedChars: CitCharId[];
  stats: CitPlayerStats;
}

export interface CitPublicPlayer
  extends Pick<RoomSeat, 'seatIndex' | 'userId' | 'nickname' | 'avatarId' | 'isBot'> {
  gold: number;
  handCount: number;
  city: CitBuiltDistrict[];
  /** Only revealed characters are public (or own characters in view.myCharacters). */
  revealedChars: CitCharId[];
  /** How many secret unrevealed characters this player still holds this round. */
  hiddenCharCount: number;
  stats: CitPlayerStats;
}

export interface CitDraftState {
  /** Remaining character cards in the passing deck. */
  pool: CitCharId[];
  /** Characters discarded face-up at round start (public). */
  faceUpDiscards: CitCharId[];
  /** Characters discarded face-down (SECRET!). */
  faceDownDiscards: CitCharId[];
  /** Seat currently picking or discarding. */
  currentSeat: number;
  /** 'pick' = keep a character; 'discard' = 2p blind-discard step. */
  step: 'pick' | 'discard';
  /** How many picks have been made so far this round. */
  picksDone: number;
}

export interface CitTurnState {
  charId: CitCharId;
  seat: number;
  incomeDone: boolean;
  /** Cards offered during 'choose_draw' phase (SECRET to active seat). */
  drawOffer: string[];
  buildsLeft: number;
  /** Whether the character's main active ability (Assassin/Thief/Magician/Warlord) was used. */
  abilityUsed: boolean;
  /** Whether the character's color tax (King/Bishop/Merchant/Warlord) was collected. */
  taxCollected: boolean;
  /** Once-per-turn purple district flags. */
  labUsed: boolean;
  smithyUsed: boolean;
}

export interface CitGraveyardPrompt {
  /** Seat who owns the Graveyard and can pay 1 gold to claim `cardId`. */
  seat: number;
  cardId: string;
  /** Seat whose district was destroyed. */
  fromSeat: number;
}

export type CitAction =
  | { type: 'draft_pick'; charId: CitCharId }
  | { type: 'draft_discard'; charId: CitCharId }
  | { type: 'income_gold' }
  | { type: 'income_cards' }
  | { type: 'keep_card'; cardId: string }
  | { type: 'collect_tax' }
  | { type: 'assassinate'; targetChar: CitCharId }
  | { type: 'steal'; targetChar: CitCharId }
  | { type: 'magician_swap'; targetSeat: number }
  | { type: 'magician_redraw'; cardIds: string[] }
  | { type: 'build'; cardId: string }
  | { type: 'warlord_destroy'; targetSeat: number; cardId: string }
  | { type: 'use_lab'; cardId: string }
  | { type: 'use_smithy' }
  | { type: 'graveyard_buy'; buy: boolean }
  | { type: 'end_turn' };

export type CitEvent = { seq: number; round: number } & (
  | { kind: 'round_start'; crownSeat: number; faceUp: CitCharId[] }
  | { kind: 'call_char'; charId: CitCharId; seat: number | null; killed?: boolean }
  | { kind: 'income'; seat: number; mode: 'gold' | 'cards'; amount: number }
  | { kind: 'tax'; seat: number; charId: CitCharId; gold: number }
  | { kind: 'assassinate'; by: number; targetChar: CitCharId }
  | { kind: 'steal_declare'; by: number; targetChar: CitCharId }
  | { kind: 'steal_trigger'; thief: number; victim: number; gold: number }
  | { kind: 'magician'; seat: number; mode: 'swap' | 'redraw'; targetSeat?: number; count?: number }
  | { kind: 'build'; seat: number; cardId: string; cost: number }
  | { kind: 'destroy'; by: number; targetSeat: number; cardId: string; paid: number }
  | { kind: 'graveyard'; seat: number; cardId: string; bought: boolean }
  | { kind: 'lab'; seat: number }
  | { kind: 'smithy'; seat: number }
  | { kind: 'crown'; seat: number }
  | { kind: 'finish'; winnerSeat: number }
);

export interface CitScoreBreakdown {
  seat: number;
  districtPoints: number;
  uniqueBonus: number;
  allColorsBonus: number;
  firstFinishBonus: number;
  otherFinishBonus: number;
  total: number;
}

export interface CitState {
  config: CitConfig;
  phase: CitPhase;
  round: number;
  players: CitPlayer[];
  order: number[];
  crownSeat: number;
  deck: string[];
  draft: CitDraftState | null;
  /** This round's face-up character discards (public). Kept after the draft so the action phase still knows them. */
  roundFaceUp: CitCharId[];
  /** Current character number being called (1..8) during action phase. */
  callingChar: number;
  killedChar: CitCharId | null;
  robbedChar: CitCharId | null;
  thiefSeat: number | null;
  turn: CitTurnState | null;
  graveyard: CitGraveyardPrompt | null;
  /** First seat to reach targetDistricts (gets +4 bonus and triggers final round). */
  firstFinisher: number | null;
  /** Round in which firstFinisher completed their city. */
  finalRound: number | null;
  /** Final score breakdowns (populated when finished). */
  scores: CitScoreBreakdown[] | null;
  winnerSeat: number | null;
  seq: number;
  events: CitEvent[];
  log: string[];
}

export interface CitView
  extends Omit<CitState, 'players' | 'deck' | 'draft' | 'turn'> {
  players: CitPublicPlayer[];
  deckCount: number;
  /** Projected draft info: `pool` is ONLY populated for `draft.currentSeat`! */
  draft: {
    faceUpDiscards: CitCharId[];
    currentSeat: number;
    step: 'pick' | 'discard';
    picksDone: number;
    poolCount: number;
    myPool: CitCharId[] | null;
  } | null;
  /** Projected turn info: `drawOffer` is ONLY populated for `turn.seat`! */
  turn: (Omit<CitTurnState, 'drawOffer'> & { drawOffer: string[] | null }) | null;
  viewer: number | null;
  myHand: string[] | null;
  myCharacters: CitCharId[] | null;
}
