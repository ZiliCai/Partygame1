import {
  isSupporter,
  levelForXp,
  type Companion,
  type PlayAllowance,
  type DailyFriendQuota,
  type RoomSeat,
} from '@partygame/shared';
import type { AppDatabase } from '../db/database.js';
import type { PartyPolicy } from '../db/partyStore.js';
import type { InternalRoom } from './model.js';
import { clearVotes } from './party.js';

/** Shared table benefits use the seated players. Private past results are always projected per viewer. */
export class RoomMembership {
  private readonly peers = new WeakMap<InternalRoom, Map<string, Companion[]>>();
  constructor(
    private db: AppDatabase,
    private policy: PartyPolicy,
    private freeDailyFriendMatches: number,
    private hardBotMembersOnly: boolean,
  ) {}
  hardAvailable(room: InternalRoom) {
    return !this.hardBotMembersOnly || room.seats.some((s) => !s.isBot && isSupporter(this.db.getUser(s.userId)));
  }
  companionsFor(room: InternalRoom, seat?: RoomSeat) {
    let companions: Companion[] | undefined;
    if (seat && room.tableHasMember) {
      let cache = this.peers.get(room);
      if (!cache) {
        cache = new Map();
        this.peers.set(room, cache);
      }
      companions = cache.get(seat.userId);
      if (!companions) {
        companions = this.db.parties.companions(
          seat.userId,
          room.seats.filter((s) => !s.isBot).map((s) => s.userId),
        );
        cache.set(seat.userId, companions);
      }
    }
    return companions;
  }
  profileQuota(userId: string): DailyFriendQuota {
    const quota: DailyFriendQuota = {
      used: this.db.getDailyFriendMatchCount(userId),
      limit: this.freeDailyFriendMatches,
    };
    const extra = this.db.parties.allowance(this.policy, userId, [userId], '', Date.now());
    if (extra) quota.allowance = extra;
    return quota;
  }
  tablePass(room: InternalRoom, spend = false): PlayAllowance | undefined {
    const host = room.seats.find((s) => s.isHost);
    if (!host || room.tableHasMember) return;
    const humans = room.seats.filter((s) => !s.isBot).map((s) => s.userId);
    const pass = this.db.parties.allowance(this.policy, host.userId, humans, room.gatheringId, Date.now(), spend);
    if (pass) return pass;
    const limit = this.freeDailyFriendMatches;
    const used = this.db.getDailyFriendMatchCount(host.userId);
    if (spend && used < limit) this.db.consumeDailyFriendMatch(host.userId, limit);
    return { mode: 'daily', limit, remaining: Math.max(0, limit - used) };
  }

  refresh(room: InternalRoom): void {
    this.peers.delete(room);
    clearVotes(room);
    const now = Date.now();
    const hostSeat = room.seats.find((s) => s.isHost && !s.isBot);
    const humanSeats = room.seats.filter((s) => !s.isBot);
    const profiles = new Map(humanSeats.map((s) => [s.userId, this.db.getUser(s.userId)]));
    // Seats wear the player's current growth title and frame.
    for (const s of humanSeats) {
      const u = profiles.get(s.userId);
      s.titleId = u?.titleId ?? null;
      s.frameId = u?.frameId ?? null;
      s.level = levelForXp(u?.xp ?? 0);
      s.isMember = isSupporter(u, now);
      s.entrance = u?.entrance;
      if (u) {
        s.nickname = u.nickname;
        s.avatarId = u.avatarId;
      }
      const record = room.party.report.players.find((p) => p.id === s.userId);
      if (record && u) {
        record.hideAwards = u.hideAwards;
        record.nickname = u.nickname;
        record.avatarId = u.avatarId;
      }
    }
    const tableHasMember = humanSeats.some((s) => s.isMember);

    // A treat stays only while its owner is still the host and still holds a card.
    if (
      room.treat &&
      (room.treat.userId !== hostSeat?.userId || this.db.itemCount(room.treat.userId, 'treat') <= 0)
    ) {
      room.treat = null;
    }
    if (room.treat && hostSeat) room.treat.nickname = hostSeat.nickname;

    room.hostIsMember = !!hostSeat?.isMember;
    // Read the old value too: the membership may have ended since the last refresh.
    if (room.status !== 'playing') delete room.memberKeep;
    else if (tableHasMember || room.tableHasMember) room.memberKeep = true;
    room.tableHasMember = tableHasMember;
    if (!tableHasMember && room.status === 'waiting') delete room.party.rules;
    const owner = humanSeats.find((s) => s.userId === room.themeOwner && s.isMember);
    if (!owner) {
      delete room.roomTheme;
      delete room.themeOwner;
    }
    const provider =
      owner ?? humanSeats.find((s) => s.isMember && profiles.get(s.userId)?.tableTheme !== 'classic');
    room.tableTheme = room.roomTheme ?? (provider && profiles.get(provider.userId)?.tableTheme) ?? 'classic';
    room.party.themeBy = provider?.nickname;
    room.allowance = this.tablePass(room);
    room.hostDailyFriendMatchesUsed =
      room.allowance?.mode === 'daily' ? room.allowance.limit - room.allowance.remaining : 0;

    if (room.status === 'waiting' && this.hardBotMembersOnly && !tableHasMember) {
      for (const s of room.seats) {
        if (s.isBot && s.botLevel === 'hard') s.botLevel = 'normal';
      }
    }
  }
}
