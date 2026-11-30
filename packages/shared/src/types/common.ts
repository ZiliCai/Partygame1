export type GameType = 'ludo' | 'gems' | 'valley' | 'talisman' | 'fengsheng' | 'luckybox' | 'railway' | 'sixth' | 'isle' | 'avalon' | 'lastcard' | 'citadels' | 'arknova' | 'greed' | 'codenames' | 'monopoly' | 'mosaic' | 'duel' | 'foundry' | 'drift';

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

export type TableThemeId = 'classic' | 'walnut' | 'forest' | 'celadon';

export const DEFAULT_FREE_DAILY_FRIEND_MATCHES = 2;

export interface DailyFriendQuota {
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

export interface UserStats {
  totalMatches: number;
  totalWins: number;
  winRate: number;
  byGame: Record<GameType, GameStatsEntry>;
  recentMatches: MatchHistoryItem[];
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
}

export interface MatchResult {
  gameType: GameType;
  winnerSeatIndex: number;
  durationSec: number;
  finishedAt: number;
  participants: MatchParticipantResult[];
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
  result: MatchResult | null;
  /** Tabletop theme active for this room (shared from a member host). */
  tableTheme?: TableThemeId;
  /** Whether the current room host has an active membership. */
  hostIsMember?: boolean;
  /** Whether any seated human player in this room has an active membership. */
  tableHasMember?: boolean;
  /** Host's daily friend match count used today when no member is seated. */
  hostDailyFriendMatchesUsed?: number;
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
  createdAt: number;
}

export interface ClientAck<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
  code?: string;
}

export interface ClientToServerEvents {
  'room:create': (
    payload: { gameType: GameType; visibility?: RoomVisibility; config?: unknown },
    cb: (ack: ClientAck<{ room: RoomState }>) => void,
  ) => void;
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
}

export interface ServerToClientEvents {
  'room:state': (room: RoomState) => void;
  'room:emote': (emote: EmoteBroadcast) => void;
  'room:closed': (payload: { code: string; reason: string }) => void;
  /** Short text for a toast, e.g. when a bot played a step for someone who was away. */
  'room:notice': (payload: { code: string; text: string }) => void;
}
