/**
 * Room codes: 6 characters from an alphabet without look-alikes (no 0/O, 1/I/L),
 * so they are easy to read out loud and type, and hard to guess (31^6 ≈ 887 million).
 */
export const ROOM_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const ROOM_CODE_LENGTH = 6;

/** Uppercase and drop spaces / dashes / dots people add when sharing a code. */
export function normalizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, ROOM_CODE_LENGTH);
}

/**
 * Accepts the current format and the older 6-digit codes, so rooms created before the
 * switch (and saved links to them) keep working until they expire.
 */
export function isValidRoomCode(code: string): boolean {
  return /^[A-Z0-9]{6}$/.test(code);
}
