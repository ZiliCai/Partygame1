import { DRIFT_CHARS, DRIFT_SCORE } from './data.js';
import type { DriftCard, DriftCharId, DriftScore } from './types.js';

/** Fighting strength: the passenger's base, +2 with a harpoon in hand, -1 when down to 1 stamina. */
export function driftStrengthOf(char: DriftCharId, hp: number, hasHarpoon: boolean): number {
  return Math.max(0, DRIFT_CHARS[char].strength + (hasHarpoon ? 2 : 0) - (hp <= 1 ? 1 : 0));
}

export function driftStrength(p: { char: DriftCharId; hp: number; hand: readonly DriftCard[] }): number {
  return driftStrengthOf(p.char, p.hp, p.hand.some((c) => c.kind === 'harpoon'));
}

/** Sea miles one stroke of rowing gains. */
export function driftRowMiles(p: { char: DriftCharId; hand: readonly DriftCard[] }): number {
  return 1 + (p.hand.some((c) => c.kind === 'oar') ? 1 : 0) + (p.char === 'helmsman' ? 1 : 0);
}

/** Living seats tied for the lowest stamina: the sharks' choice. */
export function driftSharkVictims(s: { players: ReadonlyArray<{ seatIndex: number; alive: boolean; hp: number }> }): number[] {
  const alive = s.players.filter((p) => p.alive);
  if (alive.length === 0) return [];
  const min = Math.min(...alive.map((p) => p.hp));
  return alive.filter((p) => p.hp === min).map((p) => p.seatIndex);
}

export function driftScores(s: {
  players: ReadonlyArray<{ seatIndex: number; alive: boolean; love: number; hate: number; hand: readonly DriftCard[] }>;
}): DriftScore[] {
  const bySeat = new Map(s.players.map((p) => [p.seatIndex, p]));
  return s.players.map((p) => {
    const survival = p.alive ? DRIFT_SCORE.survival : 0;
    const love = bySeat.get(p.love)?.alive ? DRIFT_SCORE.love : 0;
    const hate = bySeat.get(p.hate)?.alive === false ? DRIFT_SCORE.hate : 0;
    const treasure = p.alive ? p.hand.filter((c) => c.kind === 'treasure').reduce((a, c) => a + c.value, 0) : 0;
    return { seat: p.seatIndex, alive: p.alive, survival, love, hate, treasure, total: survival + love + hate + treasure };
  });
}
