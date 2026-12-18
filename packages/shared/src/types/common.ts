import type { Companion, PartyAction, PartyReport, PartyState, PlayAllowance, Reaction } from './party.js';
import type { PrankItemId } from '../constants/growth.js';
import type { VoicePackId } from '../constants/voice.js';

export type GameType = 'ludo' | 'gems' | 'valley' | 'talisman' | 'fengsheng' | 'luckybox' | 'railway' | 'sixth' | 'isle' | 'avalon' | 'lastcard' | 'citadels' | 'arknova' | 'greed' | 'codenames' | 'monopoly' | 'mosaic' | 'duel' | 'foundry' | 'drift' | 'gomoku' | 'xiangqi' | 'holdem' | 'dengyan' | 'draw' | 'doudizhu' | 'guandan' | import('../games/story/ids.js').StoryId;

export type BotLevel = 'easy' | 'normal' | 'hard';

export const BOT_LEVEL_NAMES: Record<BotLevel, string> = {
  easy: '入门', normal: '普通', hard: '高手',
};

export const BOT_LEVEL_DESCRIPTIONS: Record<BotLevel, string> = {
  easy: '看中哪张便宜牌，就为它攒宝石。',
  normal: '兼顾分数和贵客，按目标收集宝石。',
  hard: '提前规划下一张牌，也会抢走对手的关键牌。',
};

export function isBotLevel(value: unknown): value is BotLevel {
  return value === 'easy' || value === 'normal' || value === 'hard';
}

export type RoomVisibility = 'private' | 'public';

export type RoomStatus = 'waiting' | 'playing' | 'finished';

export type TableThemeId = 'classic' | 'walnut' | 'forest' | 'celadon' | 'twilight' | 'ocean';

export const DEFAULT_FREE_DAILY_FRIEND_MATCHES = 5;

export interface DailyFriendQuota {
  allowance?: PlayAllowance;
  used: number;
  limit: number;
}

export interface UserProfile {
  id: string;
  username: string | null;
  nickname: string;
  avatarId: string;
  isGuest: boolean;
  createdAt: number;
  /** Timestamp (ms) until supporter/member perks stay active; -1 = lifetime founder member. */
  supporterUntil?: number | null;
  /** Selected tabletop visual theme; non-classic themes require active membership status. */
  tableTheme?: TableThemeId;
  /** Total growth experience (see constants/growth.ts). */
  xp?: number;
  /** Equipped growth title and avatar frame; null = none. */
  titleId?: string | null;
  frameId?: string | null;
  /** Kept off the weekly leaderboard. */
  leaderboardHidden?: boolean;
  /** Items held, by id; see constants/growth.ts. */
  items?: Partial<Record<string, number>>;
  /** Coins to spend in the shop; earned by playing only. */
  coins?: number;
  /** Voice packs owned, and the one quick phrases are spoken in (null = text only). */
  voicePacks?: VoicePackId[];
  voicePack?: VoicePackId | null;
  hideAwards?: boolean;
  trialUsed?: boolean;
  entrance?: boolean;
}

export function isSupporter(
  user: Pick<UserProfile, 'supporterUntil'> | null | undefined,
  now = Date.now(),
): boolean {
  if (!user || user.supporterUntil == null) return false;
  return user.supporterUntil === -1 || user.supporterUntil > now;
}

export const isMember = isSupporter;

export interface GameStatsEntry {
  gameType: GameType;
  matches: number;
  wins: number;
  winRate: number;
  highlights: Record<string, number>;
}

export interface MatchHistoryItem {
  matchId: string;
  roomCode: string;
  gameType: GameType;
  rank: number;
  playerCount: number;
  score: number;
  durationSec: number;
  finishedAt: number;
  opponents: Array<{
    nickname: string;
    avatarId: string;
    isBot: boolean;
    rank: number;
  }>;
  details: Record<string, number | string>;
}

/** Free accounts list this many days of matches; members see all of them. Totals always count everything. */
export const FREE_HISTORY_DAYS = 30;

export interface MatchHistoryPage {
  matches: MatchHistoryItem[];
  hasMore: boolean;
  /** Set for free accounts: how many older matches the 30-day window hides. */
  hiddenOlder?: number;
}

export interface TrendPoint {
  /** Beijing month, "2026-12". */
  month: string;
  matches: number;
  wins: number;
}

/** Member only: matches and wins per month, overall and for the most played games. */
export interface PlayTrend {
  overall: TrendPoint[];
  games: Array<{ gameType: GameType; points: TrendPoint[] }>;
}

/** Days a member's table that stopped mid-game waits for the same players. */
export const MEMBER_ROOM_KEEP_DAYS = 7;

/** A table this player sits at that is still mid-game, for the home page. */
export interface OpenTable {
  code: string;
  gameType: GameType;
  updatedAt: number;
  /** The other people at the table. */
  others: string[];
  /** Kept for the players this long because a member sat at the table. */
  keptUntil?: number;
}

export interface UserStats {
  totalMatches: number;
  totalWins: number;
  winRate: number;
  byGame: Record<GameType, GameStatsEntry>;
  recentMatches: MatchHistoryItem[];
  companions?: Companion[];
  parties?: PartyReport[];
  growth: GrowthSummary;
}

/** Account growth shown on the profile page. Counts come from the full match history. */
export interface GrowthSummary {
  xp: number;
  /** Finished matches per game: with 2+ humans, and practice (1 human). */
  games: Partial<Record<GameType, { friend: number; practice: number }>>;
  weekKey: string;
  /** Weekly goals: progress toward the target and whether it has paid out. */
  weekly: Array<{ id: string; progress: number; done: boolean }>;
  badges: Array<{ id: string; progress: number; earned: boolean }>;
}

export interface LeaderboardEntry {
  rank: number;
  nickname: string;
  avatarId: string;
  titleId: string | null;
  frameId: string | null;
  level: number;
  isMember: boolean;
  weekXp: number;
  isMe: boolean;
}

export interface WeeklyLeaderboard {
  weekKey: string;
  entries: LeaderboardEntry[];
  /** Null for guests, who are never ranked. */
  me: { rank: number | null; weekXp: number; hidden: boolean } | null;
}

export interface RoomSeat {
  botLevel?: BotLevel;
  seatIndex: number;
  userId: string;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  isHost: boolean;
  ready: boolean;
  connected: boolean;
  /** When a human seat lost its last connection (ms); absent while connected. */
  disconnectedAt?: number;
  /** A bot has been playing for this disconnected human. Cleared when they come back. */
  autoPlay?: boolean;
  /** Growth title and avatar frame the player wears, and their level. */
  titleId?: string | null;
  frameId?: string | null;
  level?: number;
  /** Holds active 桌友会员. */
  isMember?: boolean;
  entrance?: boolean;
}

export interface RoomSpectator {
  userId: string;
  nickname: string;
  avatarId: string;
}

export interface MatchParticipantResult {
  seatIndex: number;
  userId: string;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  rank: number;
  score: number;
  stats: Record<string, number>;
  /** Growth experience this match gave the player (humans only), including weekly goals. */
  xpGained?: number;
  /** Their total experience after this match. */
  xpTotal?: number;
  /** Practice experience was cut by the daily cap. */
  xpCapped?: boolean;
  /** Weekly goals this match completed. */
  goalsDone?: string[];
  /** Part of xpGained that came from the host's treat card. */
  xpTreat?: number;
  /** Coins this match gave (match, level-ups, weekly goals). */
  coinsGained?: number;
}

export interface MatchResult {
  gameType: GameType;
  winnerSeatIndex: number;
  durationSec: number;
  finishedAt: number;
  participants: MatchParticipantResult[];
  /** Nickname of the host whose treat card this match used. */
  treatBy?: string;
}

export interface RoomState<TGameView = unknown, TConfig = unknown> {
  code: string;
  gameType: GameType;
  visibility: RoomVisibility;
  status: RoomStatus;
  maxSeats: number;
  config: TConfig;
  seats: RoomSeat[];
  spectators: RoomSpectator[];
  game: TGameView | null;
  party?: PartyState;
  myTurn?: boolean;
  /** Relative to the time of dispatch, so the phone need not agree with the server clock. */
  turnClock?: { elapsedMs: number; idleInMs?: number; reminderInMs?: number };
  allowance?: PlayAllowance;
  result: MatchResult | null;
  /** Tabletop theme active for this room (shared from a member host). */
  tableTheme?: TableThemeId;
  /** Whether the current room host has an active membership. */
  hostIsMember?: boolean;
  /** Whether any seated human player in this room has an active membership. */
  tableHasMember?: boolean;
  /** Host's daily friend match count used today when no member is seated. */
  hostDailyFriendMatchesUsed?: number;
  /** The host is treating the next match with a treat card (used when it finishes). */
  treat?: { userId: string; nickname: string } | null;
  /** Users who already threw their free tomato this match. */
  freeTomatoBy?: string[];
  createdAt: number;
  updatedAt: number;
}

export interface EmoteBroadcast {
  id: string;
  roomCode: string;
  userId: string;
  nickname: string;
  avatarId: string;
  emoteId: string;
  emoji: string;
  text: string;
  /** The sender's voice pack: listeners play that clip. */
  voice?: VoicePackId;
  createdAt: number;
}

export interface ConfettiBroadcast {
  id: string;
  roomCode: string;
  userId: string;
  nickname: string;
}

export interface PrankBroadcast {
  id: string;
  roomCode: string;
  item: PrankItemId;
  fromSeat: number;
  fromName: string;
  toSeat: number;
  toName: string;
  /** Pennant line text. */
  line?: string;
  /** The free tomato of this match. */
  free?: boolean;
}

export interface ClientAck<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
  code?: string;
}

export interface ClientToServerEvents {
  'room:create': (
    payload: { gameType: GameType; visibility?: RoomVisibility; config?: unknown; gathering?: boolean; practice?: boolean },
    cb: (ack: ClientAck<{ room: RoomState }>) => void,
  ) => void;
  'room:party': (payload: { code: string; action: PartyAction }, cb?: (ack: ClientAck) => void) => void;
  'room:join': (
    payload: { code: string },
    cb: (ack: ClientAck<{ room: RoomState; role: 'player' | 'spectator' }>) => void,
  ) => void;
  'room:leave': (
    payload: { code: string },
    cb?: (ack: ClientAck) => void,
  ) => void;
  'room:ready': (
    payload: { code: string; ready: boolean },
    cb?: (ack: ClientAck) => void,
  ) => void;
  'room:update_config': (
    payload: { code: string; config: unknown },
    cb?: (ack: ClientAck) => void,
  ) => void;
  'room:add_bot': (
    payload: { code: string; level?: BotLevel },
    cb?: (ack: ClientAck) => void,
  ) => void;
  'room:set_bot_level': (
    payload: { code: string; seatIndex: number; level: BotLevel },
    cb?: (ack: ClientAck) => void,
  ) => void;
  /** Host only, while waiting: open or close seats (min/max from the catalog, never below the seated players). */
  'room:set_seats': (
    payload: { code: string; count: number },
    cb?: (ack: ClientAck) => void,
  ) => void;
  'room:remove_bot': (
    payload: { code: string; seatIndex: number },
    cb?: (ack: ClientAck) => void,
  ) => void;
  'room:start': (
    payload: { code: string },
    cb?: (ack: ClientAck) => void,
  ) => void;
  'room:rematch': (
    payload: { code: string },
    cb?: (ack: ClientAck) => void,
  ) => void;
  'room:sync': (
    payload: { code: string },
    cb: (ack: ClientAck<{ room: RoomState; role: 'player' | 'spectator' }>) => void,
  ) => void;
  'game:action': (
    payload: { code: string; action: unknown },
    cb?: (ack: ClientAck) => void,
  ) => void;
  'room:emote': (
    payload: { code: string; emoteId: string },
    cb?: (ack: ClientAck) => void,
  ) => void;
  /** Host only, while waiting: put a treat card on the next match, or take it back. */
  'room:treat': (
    payload: { code: string; on: boolean },
    cb?: (ack: ClientAck) => void,
  ) => void;
  /** A seated human, after the match: use one confetti for the whole table. Once per match. */
  'room:confetti': (
    payload: { code: string },
    cb?: (ack: ClientAck) => void,
  ) => void;
  /** A seated human: throw something at a seat (`free` = this match's free tomato). `line` is the pennant line id. */
  'room:prank': (
    payload: { code: string; item: PrankItemId; target: number; line?: string; free?: boolean },
    cb?: (ack: ClientAck) => void,
  ) => void;
  /** 你画我猜: the drawer's next batch of stroke points (see DrawStrokeMsg). Relayed to the rest of the table. */
  'game:stroke': (
    payload: { code: string; stroke: unknown },
    cb?: (ack: ClientAck) => void,
  ) => void;
}

export interface ServerToClientEvents {
  'room:reaction': (reaction: Reaction) => void;
  'room:state': (room: RoomState) => void;
  'room:emote': (emote: EmoteBroadcast) => void;
  'room:confetti': (c: ConfettiBroadcast) => void;
  'room:prank': (p: PrankBroadcast) => void;
  'room:closed': (payload: { code: string; reason: string }) => void;
  /** Short text for a toast, e.g. when a bot played a step for someone who was away. */
  'room:notice': (payload: { code: string; text: string }) => void;
  /** 你画我猜: new stroke points from the drawer (everyone but the drawer gets them). */
  'game:stroke': (payload: { code: string; stroke: import('../games/draw/types.js').DrawStrokeMsg }) => void;
}
