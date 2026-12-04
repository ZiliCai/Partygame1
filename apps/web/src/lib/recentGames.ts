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
