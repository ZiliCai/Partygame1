/** 《阿瓦隆》: faithful replica of The Resistance: Avalon (5-10 players). Rules: docs/avalon/RULES.md */
import type { RoomSeat } from '../../types/common.js';

export type AvFaction = 'good' | 'evil';

export type AvRole =
  | 'merlin'
  | 'percival'
  | 'servant'
  | 'assassin'
  | 'morgana'
  | 'mordred'
  | 'oberon'
  | 'minion';

export type AvPhase = 'propose' | 'discuss' | 'vote' | 'quest' | 'lady' | 'assassinate' | 'finished';

export type AvWinReason = 'quests_and_safe' | 'assassinated' | 'three_fails' | 'five_rejects';

export interface AvConfig {
  /** 'standard' selects classic roles per player count; 'custom' respects the role toggles. */
  preset: 'standard' | 'custom';
  percival: boolean;
  morgana: boolean;
  mordred: boolean;
  oberon: boolean;
  ladyOfLake: boolean;
  /** After each proposal everyone speaks once in seat order (leader first) before the vote. */
  discussion: boolean;
}

export type AvSayKind = 'trust' | 'suspect' | 'good_team' | 'bad_team' | 'claim_lady' | 'text';

export interface AvSayInput {
  kind: AvSayKind;
  target?: number;
  faction?: AvFaction;
  text?: string;
}

export interface AvSpeech {
  seq: number;
  mission: number;
  seat: number;
  kind: AvSayKind;
  target: number | null;
  faction: AvFaction | null;
  text: string;
}

export type AvAction =
  | { type: 'propose'; team: number[]; say?: AvSayInput }
  | { type: 'vote'; approve: boolean; say?: AvSayInput }
  | { type: 'quest'; success: boolean }
  | { type: 'lady'; target: number; say?: AvSayInput }
  | { type: 'assassinate'; target: number; say?: AvSayInput }
  | { type: 'speak'; say: AvSayInput }
  /** Current speaker hands the floor to the next player during 'discuss'. */
  | { type: 'endSpeech'; say?: AvSayInput };

export interface AvProposalRecord {
  id: number;
  mission: number;
  /** 1..5 within this mission. */
  attempt: number;
  leader: number;
  team: number[];
  /** seatIndex -> approve (revealed once all players voted). */
  votes: Record<number, boolean>;
  approved: boolean;
}

export interface AvMissionRecord {
  index: number;
  size: number;
  failsRequired: number;
  status: 'pending' | 'success' | 'fail';
  leader: number | null;
  team: number[];
  successCount: number;
  failCount: number;
}

export interface AvLadyCheck {
  /** Mission index (1, 2, or 3) after which this inspection happened. */
  mission: number;
  by: number;
  target: number;
  /** Hidden from non-inspector viewers until the game ends. */
  faction: AvFaction | null;
}

export type AvEvent = { seq: number; mission: number } & (
  | { kind: 'start'; roles: AvRole[]; firstLeader: number }
  | { kind: 'propose'; leader: number; team: number[]; attempt: number }
  | { kind: 'floor'; seat: number }
  | {
      kind: 'voteReveal';
      leader: number;
      team: number[];
      votes: Record<number, boolean>;
      approved: boolean;
      rejectTrack: number;
    }
  | { kind: 'questReveal'; team: number[]; successCount: number; failCount: number; passed: boolean }
  | { kind: 'lady'; by: number; target: number; faction: AvFaction | null }
  | { kind: 'assassinate'; assassin: number; target: number; hit: boolean; targetRole: AvRole }
  | { kind: 'speak'; speech: AvSpeech }
  | { kind: 'finish'; winner: AvFaction; reason: AvWinReason }
);

export type AvVisionTag = 'evil' | 'merlin_candidate';

export interface AvVisionInfo {
  role: AvRole;
  faction: AvFaction;
  /** seatIndex -> what this role saw at the start of the game. */
  known: Record<number, AvVisionTag>;
  summary: string;
}

export interface AvPlayerStats {
  won: number;
  questsJoined: number;
  questsPassed: number;
  questsFailed: number;
  approvedEvilTeams: number;
  assassinatedMerlin: number;
}

export interface AvPublicPlayer
  extends Pick<RoomSeat, 'seatIndex' | 'userId' | 'nickname' | 'avatarId' | 'isBot'> {
  role: AvRole | null;
  faction: AvFaction | null;
  acted: boolean;
  stats: AvPlayerStats;
}

export interface AvPlayer
  extends Pick<RoomSeat, 'seatIndex' | 'userId' | 'nickname' | 'avatarId' | 'isBot'> {
  role: AvRole;
  faction: AvFaction;
  stats: AvPlayerStats;
}

export interface AvState {
  config: AvConfig;
  rolesInPlay: AvRole[];
  phase: AvPhase;
  players: AvPlayer[];
  /** Seat indices in clockwise table order. */
  order: number[];
  /** Index inside `order` of the current quest leader. */
  leaderPos: number;
  /** 0..4 */
  missionIndex: number;
  /** Consecutive rejected team proposals for the current mission (0..5). */
  rejectTrack: number;
  missions: AvMissionRecord[];
  proposedTeam: number[];
  /** Remaining speakers during 'discuss'; the first one holds the floor. */
  speakQueue: number[];
  /** Secret during 'vote' phase. */
  votes: Record<number, boolean>;
  /** Secret during 'quest' phase (true = success, false = fail). */
  questPlays: Record<number, boolean>;
  proposals: AvProposalRecord[];
  ladyHolder: number | null;
  ladyHistory: number[];
  ladyChecks: Array<{ mission: number; by: number; target: number; faction: AvFaction }>;
  speeches: AvSpeech[];
  speakCounts: Record<number, number>;
  assassinTarget: number | null;
  winner: AvFaction | null;
  winReason: AvWinReason | null;
  seq: number;
  events: AvEvent[];
  log: string[];
}

export interface AvView
  extends Omit<AvState, 'players' | 'votes' | 'questPlays' | 'ladyChecks' | 'speakCounts'> {
  players: AvPublicPlayer[];
  ladyChecks: AvLadyCheck[];
  viewer: number | null;
  myVision: AvVisionInfo | null;
  myVote: boolean | null;
  myQuest: boolean | null;
  leaderSeat: number;
  /** Revealed only during 'assassinate' and 'finished' phases. */
  assassinSeat: number | null;
  goodWins: number;
  evilWins: number;
}
