import type {
  PartyState,
  PlayAllowance,
  GameType,
  RoomVisibility,
  RoomStatus,
  RoomSeat,
  RoomSpectator,
  MatchResult,
  TableThemeId,
} from '@partygame/shared';

export interface InternalRoom {
  party: PartyState;
  allowance?: PlayAllowance;
  themeOwner?: string;
  roomTheme?: TableThemeId;
  activity?: Record<string, { cheers: number; seconds: number; actions: number }>;
  paused?: string[];
  gatheringId: string;
  code: string;
  gameType: GameType;
  visibility: RoomVisibility;
  status: RoomStatus;
  maxSeats: number;
  config: unknown;
  seats: RoomSeat[];
  spectators: RoomSpectator[];
  rawGameState: unknown | null;
  result: MatchResult | null;
  tableTheme?: TableThemeId;
  hostIsMember?: boolean;
  tableHasMember?: boolean;
  /** A member sat at this game while it was running, so it waits 7 days even if the membership ends first. */
  memberKeep?: boolean;
  hostDailyFriendMatchesUsed?: number;
  /** Host's treat card on the next match; used when it finishes. */
  treat?: { userId: string; nickname: string } | null;
  /** Who already threw confetti on this finished match. */
  confettiBy?: string[];
  /** Users who threw their free tomato this match. */
  freeTomatoBy?: string[];
  startedAt: number | null;
  createdAt: number;
  updatedAt: number;
  /** Last time the game itself moved on (start or any accepted action). */
  lastActionAt?: number;
  /** Independent thinking clocks for games in which more than one player may act. */
  actingSince?: Record<string, number>;
}
