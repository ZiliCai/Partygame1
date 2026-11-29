import {
  GREED_COPIES_PER_HAZARD,
  GREED_HAZARDS,
  GREED_TREASURE_VALUES,
} from './data.js';
import type { GreedHazardKind, GreedPathCard, GreedView } from './types.js';

/** Relic gem payout depends on how many relics were already claimed earlier in the match. */
export function greedRelicValue(claimedBefore: number, totalRounds: number): number {
  const threshold = totalRounds <= 3 ? 2 : 3;
  return claimedBefore < threshold ? 5 : 10;
}

export function greedPathGems(path: readonly GreedPathCard[]): number {
  let sum = 0;
  for (const item of path) sum += item.gemsLeft;
  return sum;
}

export function greedUnclaimedRelics(path: readonly GreedPathCard[]): GreedPathCard[] {
  return path.filter((item) => item.card.kind === 'relic' && item.claimedBy === null);
}

export function greedSeenHazardCounts(
  path: readonly GreedPathCard[],
): Record<GreedHazardKind, number> {
  const counts: Record<GreedHazardKind, number> = {
    boulder: 0,
    arrows: 0,
    lava: 0,
    mist: 0,
    abyss: 0,
  };
  for (const item of path) {
    if (item.card.kind === 'hazard') {
      counts[item.card.hazard] += 1;
    }
  }
  return counts;
}

export interface GreedRemainingDeckStats {
  deckCount: number;
  remainingTreasures: number[];
  remainingHazards: Record<GreedHazardKind, number>;
  bustCards: number;
  safeNewHazardCards: number;
  relicCards: number;
  bustProb: number;
  avgTreasureValue: number;
}

/** Computes exact remaining card composition strictly from public GreedView information. */
export function greedRemainingDeckStats(
  view: Pick<GreedView, 'path' | 'deckCount' | 'removedHazards' | 'relicsInDeckCount'>,
): GreedRemainingDeckStats {
  const seenTreasures = new Map<number, number>();
  const seenHazards = greedSeenHazardCounts(view.path);

  for (const item of view.path) {
    if (item.card.kind === 'treasure') {
      seenTreasures.set(item.card.value, (seenTreasures.get(item.card.value) ?? 0) + 1);
    }
  }

  const remainingTreasures: number[] = [];
  const usedCounts = new Map<number, number>();
  for (const v of GREED_TREASURE_VALUES) {
    const used = usedCounts.get(v) ?? 0;
    const totalSeenOfV = seenTreasures.get(v) ?? 0;
    if (used < totalSeenOfV) {
      usedCounts.set(v, used + 1);
    } else {
      remainingTreasures.push(v);
    }
  }

  const remainingHazards: Record<GreedHazardKind, number> = {
    boulder: 0,
    arrows: 0,
    lava: 0,
    mist: 0,
    abyss: 0,
  };
  let bustCards = 0;
  let safeNewHazardCards = 0;

  for (const h of GREED_HAZARDS) {
    const rem = Math.max(
      0,
      GREED_COPIES_PER_HAZARD - (view.removedHazards[h] ?? 0) - seenHazards[h],
    );
    remainingHazards[h] = rem;
    if (seenHazards[h] >= 1) bustCards += rem;
    else safeNewHazardCards += rem;
  }

  const relicCards = Math.max(0, view.relicsInDeckCount);
  const totalCount =
    remainingTreasures.length + bustCards + safeNewHazardCards + relicCards;
  const denom = Math.max(1, totalCount);
  const treasureSum = remainingTreasures.reduce((a, b) => a + b, 0);

  return {
    deckCount: totalCount,
    remainingTreasures,
    remainingHazards,
    bustCards,
    safeNewHazardCards,
    relicCards,
    bustProb: bustCards / denom,
    avgTreasureValue: remainingTreasures.length > 0 ? treasureSum / remainingTreasures.length : 0,
  };
}
