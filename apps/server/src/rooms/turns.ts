import type { RoomSeat, RoomState } from '@partygame/shared';
import type { InternalRoom } from './model.js';
import { ENGINES } from './registry.js';

export function activeSeats(room: InternalRoom): RoomSeat[] {
  if (!room.rawGameState || room.status !== 'playing') return [];
  const engine = ENGINES[room.gameType];
  const indexes = engine.getActiveSeats?.(room.rawGameState) ?? [engine.getCurrentTurnSeat(room.rawGameState)];
  return indexes.map((i) => room.seats.find((s) => s.seatIndex === i)).filter((s): s is RoomSeat => !!s);
}

// A simultaneous decision keeps its original clock while the other players respond.
export function advanceClocks(room: InternalRoom, at: number, acted?: number) {
  const previous = room.actingSince ?? {};
  room.actingSince = Object.fromEntries(
    activeSeats(room).map((s) => [s.userId, s.seatIndex === acted ? at : (previous[s.userId] ?? at)]),
  );
}
export function thinkingMs(room: InternalRoom, seat: RoomSeat, now: number) {
  return Math.max(0, now - (room.actingSince?.[seat.userId] ?? room.lastActionAt ?? now));
}

export function dueAt(room: InternalRoom, seat: RoomSeat, awayMs: number, idleMs: number) {
  if (seat.isBot || !room.seats.some((s) => !s.isBot && s.connected && s !== seat)) return Infinity;
  if (!seat.connected) return (seat.disconnectedAt ?? 0) + awayMs;
  return idleMs > 0 ? (room.actingSince?.[seat.userId] ?? room.lastActionAt ?? room.updatedAt) + idleMs : Infinity;
}

export function viewerClock(
  room: InternalRoom,
  seat: RoomSeat | undefined,
  awayMs: number,
  idleMs: number,
): RoomState['turnClock'] {
  if (!seat || !activeSeats(room).includes(seat)) return;
  const now = Date.now();
  const elapsedMs = thinkingMs(room, seat, now);
  const due = dueAt(room, seat, awayMs, idleMs);
  // A timed game moves on by its own clock first and shows it: a second, longer countdown would mislead.
  const engineDue = ENGINES[room.gameType].getNextDeadline?.(room.rawGameState) ?? Infinity;
  const remind = room.party.rules?.remindSeconds;
  return {
    elapsedMs,
    idleInMs: Number.isFinite(due) && due < engineDue ? Math.max(0, due - now) : undefined,
    reminderInMs: remind ? Math.max(0, remind * 1000 - elapsedMs) : undefined,
  };
}
