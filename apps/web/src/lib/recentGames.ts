import type { GameType } from '@partygame/shared';

const KEY = 'pg:recent-games';
const KEEP = 6;

/** Games this device entered a room for, newest first. */
export function recentGames(): GameType[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(raw) ? (raw.filter((x) => typeof x === 'string') as GameType[]) : [];
  } catch {
    return [];
  }
}

export function rememberGame(id: GameType): void {
  try {
    const next = [id, ...recentGames().filter((g) => g !== id)].slice(0, KEEP);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode: nothing to remember */
  }
}

const PRACTICE_KEY = 'pg:practice-rooms';

/** 教我玩 rooms close once the learner leaves; remember which game each was, to offer another round. */
export function rememberPracticeRoom(code: string, id: GameType): void {
  try {
    const rooms = { ...practiceRooms(), [code]: id };
    const keep = Object.entries(rooms).slice(-8);
    localStorage.setItem(PRACTICE_KEY, JSON.stringify(Object.fromEntries(keep)));
  } catch {
    /* private mode: nothing to remember */
  }
}

export function practiceGameOf(code: string | undefined): GameType | null {
  return (code && practiceRooms()[code]) || null;
}

function practiceRooms(): Record<string, GameType> {
  try {
    const raw = JSON.parse(localStorage.getItem(PRACTICE_KEY) ?? '{}');
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, GameType>) : {};
  } catch {
    return {};
  }
}
