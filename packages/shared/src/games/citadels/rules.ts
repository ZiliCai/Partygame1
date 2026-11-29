import { CIT_CHARACTERS, CIT_COLORS, citDistrict } from './data.js';
import type {
  CitBuiltDistrict,
  CitCharId,
  CitColor,
  CitPlayer,
  CitPublicPlayer,
  CitScoreBreakdown,
  CitState,
  CitView,
} from './types.js';

export function citHasDistrict(
  player: Pick<CitPublicPlayer, 'city'>,
  cardId: string,
): boolean {
  return player.city.some((d) => d.cardId === cardId);
}

/** Colors present in a player's city, plus whether Haunted City can fill a missing color. */
export function citCityColors(city: CitBuiltDistrict[], finalRound: number | null): {
  colors: Set<CitColor>;
  hasAllFive: boolean;
} {
  const colors = new Set<CitColor>();
  let wildcard = false;
  for (const d of city) {
    const def = citDistrict(d.cardId);
    if (d.cardId === 'haunted_city' && (finalRound === null || d.builtRound < finalRound)) {
      wildcard = true;
    } else {
      colors.add(def.color);
    }
  }
  if (wildcard) {
    // If Haunted City is a wildcard, it fills one missing color (or stays 'unique' if the other 4 exist).
    const missing = CIT_COLORS.filter((c) => !colors.has(c));
    if (missing.length <= 1) {
      return { colors: new Set(CIT_COLORS), hasAllFive: true };
    }
    colors.add('unique');
  }
  return { colors, hasAllFive: colors.size >= 5 };
}

/** How much color-tax gold a character can collect right now (including School of Magic). */
export function citTaxGold(
  player: Pick<CitPublicPlayer, 'city'>,
  charId: CitCharId,
): number {
  const taxColor = CIT_CHARACTERS[charId].taxColor;
  if (!taxColor) return 0;
  let gold = 0;
  for (const d of player.city) {
    const def = citDistrict(d.cardId);
    if (def.color === taxColor || d.cardId === 'school_of_magic') gold += 1;
  }
  return gold;
}

/** Cards in hand that the player can legally build right now. */
export function citBuildableCards(
  player: { gold: number; city: CitBuiltDistrict[] },
  hand: string[],
  buildsLeft: number,
): string[] {
  if (buildsLeft <= 0) return [];
  const built = new Set(player.city.map((d) => d.cardId));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of hand) {
    if (seen.has(id) || built.has(id)) continue;
    const def = citDistrict(id);
    if (def.cost <= player.gold) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

/**
 * Gold cost for the Warlord to destroy `cardId` in `targetPlayer`'s city,
 * or `null` if it cannot be legally destroyed.
 */
export function citDestroyCost(
  state: Pick<CitState | CitView, 'config' | 'killedChar'>,
  targetPlayer: Pick<CitPublicPlayer, 'city' | 'revealedChars'>,
  cardId: string,
): number | null {
  // Completed cities cannot be targeted by the Warlord.
  if (targetPlayer.city.length >= state.config.targetDistricts) return null;
  // Bishop (5) is immune unless assassinated this round.
  if (targetPlayer.revealedChars.includes(5) && state.killedChar !== 5) return null;
  // Keep cannot be destroyed.
  if (cardId === 'keep') return null;
  if (!citHasDistrict(targetPlayer, cardId)) return null;

  const def = citDistrict(cardId);
  const hasWall = citHasDistrict(targetPlayer, 'great_wall') && cardId !== 'great_wall';
  return Math.max(0, def.cost - 1 + (hasWall ? 1 : 0));
}

/** Legal targets for the Warlord to destroy given current gold. */
export function citWarlordTargets(
  state: Pick<CitState | CitView, 'config' | 'killedChar' | 'players'>,
  warlordSeat: number,
  warlordGold: number,
  /** The rules allow razing your own district; bots and hints usually leave it out. */
  includeSelf = false,
): Array<{ targetSeat: number; cardId: string; cost: number }> {
  const out: Array<{ targetSeat: number; cardId: string; cost: number }> = [];
  for (const p of state.players) {
    if (!includeSelf && p.seatIndex === warlordSeat) continue;
    for (const d of p.city) {
      const cost = citDestroyCost(state, p, d.cardId);
      if (cost !== null && cost <= warlordGold) {
        out.push({ targetSeat: p.seatIndex, cardId: d.cardId, cost });
      }
    }
  }
  return out;
}

/** Legal character targets for Assassin (2..8) or Thief (3..8, excluding killedChar). */
export function citAssassinTargets(): CitCharId[] {
  return [2, 3, 4, 5, 6, 7, 8];
}

export function citThiefTargets(killedChar: CitCharId | null): CitCharId[] {
  const all: CitCharId[] = [3, 4, 5, 6, 7, 8];
  return all.filter((c) => c !== killedChar);
}

export function citScorePlayer(
  player: Pick<CitPublicPlayer, 'seatIndex' | 'city'>,
  targetDistricts: number,
  firstFinisher: number | null,
  finalRound: number | null,
): CitScoreBreakdown {
  let districtPoints = 0;
  let uniqueBonus = 0;
  for (const d of player.city) {
    const def = citDistrict(d.cardId);
    districtPoints += def.cost;
    if (def.bonusPoints) uniqueBonus += def.bonusPoints;
  }
  const { hasAllFive } = citCityColors(player.city, finalRound);
  const allColorsBonus = hasAllFive ? 3 : 0;
  const completed = player.city.length >= targetDistricts;
  const firstFinishBonus = completed && firstFinisher === player.seatIndex ? 4 : 0;
  const otherFinishBonus = completed && firstFinisher !== player.seatIndex ? 2 : 0;
  const total =
    districtPoints + uniqueBonus + allColorsBonus + firstFinishBonus + otherFinishBonus;

  return {
    seat: player.seatIndex,
    districtPoints,
    uniqueBonus,
    allColorsBonus,
    firstFinishBonus,
    otherFinishBonus,
    total,
  };
}

/** Rank all players at game end: total, then the highest character revealed in the final round. */
export function citRankScores(state: CitState): CitScoreBreakdown[] {
  const breakdowns = state.players.map((p) =>
    citScorePlayer(p, state.config.targetDistricts, state.firstFinisher, state.finalRound),
  );
  // Revealed only: an assassinated character never showed up.
  const maxChar = (seat: number) => {
    const p = state.players.find((pl) => pl.seatIndex === seat);
    return p && p.revealedChars.length ? Math.max(...p.revealedChars) : 0;
  };
  breakdowns.sort(
    (a, b) =>
      b.total - a.total ||
      maxChar(b.seat) - maxChar(a.seat) ||
      a.seat - b.seat,
  );
  return breakdowns;
}

/** Quick live score estimate (for UI display & bot evaluation). */
export function citLivePoints(
  player: Pick<CitPublicPlayer, 'seatIndex' | 'city'>,
  targetDistricts: number,
  firstFinisher: number | null,
  finalRound: number | null,
): number {
  return citScorePlayer(player, targetDistricts, firstFinisher, finalRound).total;
}

export function citSeatOrderFrom(order: number[], startSeat: number): number[] {
  const idx = order.indexOf(startSeat);
  if (idx <= 0) return [...order];
  return [...order.slice(idx), ...order.slice(0, idx)];
}

export function citFindPlayer(players: CitPlayer[], seat: number): CitPlayer {
  const p = players.find((pl) => pl.seatIndex === seat);
  if (!p) throw new Error('无效座位');
  return p;
}
