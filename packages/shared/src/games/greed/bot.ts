import type { BotLevel } from '../../types/common.js';
import {
  greedPathGems,
  greedRelicValue,
  greedRemainingDeckStats,
  greedSeenHazardCounts,
  greedUnclaimedRelics,
} from './rules.js';
import type { GreedAction, GreedPlayerView, GreedView } from './types.js';

function binomialDistribution(probs: number[]): number[] {
  let dist = [1];
  for (const p of probs) {
    const q = Math.max(0, Math.min(1, p));
    const next = new Array<number>(dist.length + 1).fill(0);
    for (let k = 0; k < dist.length; k++) {
      next[k] += dist[k] * (1 - q);
      next[k + 1] += dist[k] * q;
    }
    dist = next;
  }
  return dist;
}

function unclaimedRelicSum(view: GreedView): number {
  const unclaimed = greedUnclaimedRelics(view.path);
  let total = 0;
  for (let i = 0; i < unclaimed.length; i++) {
    total += greedRelicValue(view.relicsClaimedTotal + i, view.totalRounds);
  }
  return total;
}

function estimateOpponentRetreatProb(
  opp: GreedPlayerView,
  bustProb: number,
  pathGems: number,
  activeCount: number,
  relicTotal: number,
): number {
  if (bustProb <= 0) {
    if (relicTotal >= 10 && activeCount >= 2 && opp.pocket >= 8) return 0.14;
    if (relicTotal >= 5 && activeCount === 2 && opp.pocket >= 7) return 0.08;
    return 0.015;
  }
  const pathShare = pathGems / Math.max(1, activeCount);
  const relicBait = activeCount <= 2 ? relicTotal * 0.55 : relicTotal * 0.22;
  const stake = opp.pocket + pathShare + relicBait;
  const riskValue = stake * bustProb;
  const logistic = 1 / (1 + Math.exp(-(riskValue - 1.9) * 1.35));
  return Math.max(0.02, Math.min(0.94, logistic));
}

function chooseEasyBot(view: GreedView, me: GreedPlayerView, rng: () => number): GreedAction {
  const seen = greedSeenHazardCounts(view.path);
  const hazardTypes = Object.values(seen).filter((c) => c > 0).length;
  const pathGems = greedPathGems(view.path);

  // Easy bot is over-greedy on traps unless the path looks totally empty.
  if (pathGems === 0 && me.pocket <= 3 && hazardTypes === 1 && rng() < 0.25) {
    return { type: 'decide', go: false };
  }
  if (hazardTypes >= 4) {
    return { type: 'decide', go: rng() < 0.55 };
  }
  if (hazardTypes >= 3) {
    return { type: 'decide', go: rng() < 0.72 };
  }
  if (hazardTypes >= 2 && me.pocket >= 12) {
    return { type: 'decide', go: rng() < 0.6 };
  }
  return { type: 'decide', go: true };
}

function chooseNormalBot(view: GreedView, me: GreedPlayerView): GreedAction {
  const active = view.players.filter((p) => p.inTemple);
  const activeCount = Math.max(1, active.length);
  const seen = greedSeenHazardCounts(view.path);
  const hazardTypes = Object.values(seen).filter((c) => c > 0).length;
  const pathGems = greedPathGems(view.path);
  const relicTotal = unclaimedRelicSum(view);

  if (hazardTypes === 0) {
    return { type: 'decide', go: true };
  }

  const stake = me.pocket + Math.floor(pathGems / activeCount) + (activeCount === 1 ? relicTotal : 0);
  const crowdAdj = activeCount >= 5 ? 2 : 0;
  if (hazardTypes >= 4 && stake >= 2) return { type: 'decide', go: false };
  if (hazardTypes >= 3 && stake >= Math.max(3, 6 - crowdAdj)) return { type: 'decide', go: false };
  if (hazardTypes >= 2 && stake >= Math.max(5, 10 - crowdAdj)) return { type: 'decide', go: false };
  if (hazardTypes >= 1 && stake >= 16 - crowdAdj) return { type: 'decide', go: false };
  if (relicTotal >= 5 && activeCount <= 2 && hazardTypes >= 2 && stake >= 5) {
    return { type: 'decide', go: false };
  }
  return { type: 'decide', go: true };
}

/** Expected immediate payout if we choose to retreat at a state given opponent retreat dist. */
function expectedRetreatPayout(
  pocket: number,
  pathGems: number,
  relicValue: number,
  retreatDist: readonly number[],
): number {
  let ev = pocket;
  for (let r = 0; r < retreatDist.length; r++) {
    ev += retreatDist[r] * (Math.floor(pathGems / (r + 1)) + (r === 0 ? relicValue : 0));
  }
  return ev;
}

/**
 * Multi-step Bellman value from an intermediate post-flip state:
 * compares banking safely at t+1 (using consistent opponent exit dist) vs pushing deeper
 * along a low-risk chain.
 */
function estimateContinuationValue(
  pocket: number,
  pathGems: number,
  relicValue: number,
  bustCards: number,
  safeNewHazardCards: number,
  treasuresLeft: readonly number[],
  deckSize: number,
  explorersLeft: number,
  nextBustProbOverride?: number,
): number {
  const oppCount = Math.max(0, explorersLeft - 1);
  const pBustNext = nextBustProbOverride ?? bustCards / Math.max(1, deckSize);
  // Rough next-step opponent exit rate rises with bust danger and table size.
  const estOppExit =
    pBustNext <= 0 ? 0.02 : Math.max(0.05, Math.min(0.85, 0.12 + pBustNext * 1.65 + (pocket > 9 ? 0.15 : 0)));
  const futureDist = binomialDistribution(new Array(oppCount).fill(estOppExit));
  const safeBankNow = expectedRetreatPayout(pocket, pathGems, relicValue, futureDist);

  if (deckSize <= 1 || treasuresLeft.length === 0 || pBustNext >= 0.34) {
    return safeBankNow;
  }

  // Average net extra EV available from keeping the streak alive when bustProb is still reasonable.
  const avgTreasure = treasuresLeft.reduce((a, b) => a + b, 0) / treasuresLeft.length;
  const pTreasure = treasuresLeft.length / deckSize;
  const pHazard = (bustCards + safeNewHazardCards) / deckSize;
  const nextRelicProb = Math.max(0, 1 - pTreasure - pHazard);

  const avgFutureExplorers = Math.max(1, 1 + oppCount * (1 - estOppExit));
  const expectedNextShare = avgTreasure / avgFutureExplorers;
  const oneMoreFlipEV =
    pTreasure * (pocket + expectedNextShare + pathGems / avgFutureExplorers + (avgFutureExplorers < 1.35 ? relicValue : relicValue * 0.25)) +
    (safeNewHazardCards / deckSize) * safeBankNow +
    nextRelicProb * (safeBankNow + 2.5);

  const deepOptionality = pBustNext < 0.22 ? (0.22 - pBustNext) * 26 : 0;
  return Math.max(safeBankNow, oneMoreFlipEV + deepOptionality);
}

function chooseHardBot(view: GreedView, me: GreedPlayerView): GreedAction {
  const active = view.players.filter((p) => p.inTemple);
  const activeCount = active.length;
  const opps = active.filter((p) => p.seatIndex !== me.seatIndex);
  const pathGems = greedPathGems(view.path);
  const relicTotal = unclaimedRelicSum(view);
  const stats = greedRemainingDeckStats(view);

  const oppProbs = opps.map((opp) =>
    estimateOpponentRetreatProb(opp, stats.bustProb, pathGems, activeCount, relicTotal),
  );
  const retreatDist = binomialDistribution(oppProbs);

  // 1. Expected immediate value of retreating right now.
  const evRetreat = expectedRetreatPayout(me.pocket, pathGems, relicTotal, retreatDist);

  // 2. Zero bust danger right now: stay unless huge solo snipe beats drawing cleanly.
  if (stats.bustCards === 0) {
    if (stats.deckCount === 0) return { type: 'decide', go: false };
    const pNoneRetreat = retreatDist[0] ?? 0;
    const avgShare =
      (stats.remainingTreasures.reduce((a, b) => a + b, 0) / Math.max(1, stats.deckCount)) /
      Math.max(1, activeCount);
    const soloBait = pNoneRetreat * (relicTotal + pathGems);
    if (relicTotal >= 5 && activeCount >= 2 && soloBait > avgShare + pathGems / activeCount + 4.5) {
      return { type: 'decide', go: false };
    }
    return { type: 'decide', go: true };
  }

  // 3. Evaluate exploring one more flip over exact remaining deck composition.
  const totalDeck = Math.max(1, stats.deckCount);
  const remainingAfter = Math.max(1, totalDeck - 1);
  let evExplore = 0;

  // Outcome A: Remaining treasure cards.
  for (let idx = 0; idx < stats.remainingTreasures.length; idx++) {
    const val = stats.remainingTreasures[idx];
    const probCard = 1 / totalDeck;
    const remTreasuresAfter =
      stats.remainingTreasures.length > 1
        ? stats.remainingTreasures.filter((_, i) => i !== idx)
        : [];
    let cardEV = 0;
    for (let r = 0; r < retreatDist.length; r++) {
      if (retreatDist[r] < 1e-4) continue;
      const explorersLeft = 1 + (opps.length - r);
      const share = Math.floor(val / explorersLeft);
      const rem = val % explorersLeft;
      const newPocket = me.pocket + share;
      const pathRemaining = r > 0 ? pathGems % r : pathGems;
      const newPathGems = pathRemaining + rem;
      const survivingRelic = r === 1 ? 0 : relicTotal;
      const cont = estimateContinuationValue(
        newPocket,
        newPathGems,
        survivingRelic,
        stats.bustCards,
        stats.safeNewHazardCards,
        remTreasuresAfter,
        remainingAfter,
        explorersLeft,
      );
      cardEV += retreatDist[r] * cont;
    }
    evExplore += probCard * cardEV;
  }

  // Outcome B: Drawing a safe unseen hazard (adds ~2 dangerous cards next step).
  if (stats.safeNewHazardCards > 0) {
    const probSafeHazard = stats.safeNewHazardCards / totalDeck;
    let hazEV = 0;
    for (let r = 0; r < retreatDist.length; r++) {
      if (retreatDist[r] < 1e-4) continue;
      const explorersLeft = 1 + (opps.length - r);
      const pathRemaining = r > 0 ? pathGems % r : pathGems;
      const survivingRelic = r === 1 ? 0 : relicTotal;
      const cont = estimateContinuationValue(
        me.pocket,
        pathRemaining,
        survivingRelic,
        stats.bustCards + 2,
        Math.max(0, stats.safeNewHazardCards - 3),
        stats.remainingTreasures,
        remainingAfter,
        explorersLeft,
      );
      hazEV += retreatDist[r] * cont;
    }
    evExplore += probSafeHazard * hazEV;
  }

  // Outcome C: Drawing an unflipped relic from the deck.
  if (stats.relicCards > 0) {
    const probRelic = stats.relicCards / totalDeck;
    const newRelicVal = greedRelicValue(
      view.relicsClaimedTotal + greedUnclaimedRelics(view.path).length,
      view.totalRounds,
    );
    let relEV = 0;
    for (let r = 0; r < retreatDist.length; r++) {
      if (retreatDist[r] < 1e-4) continue;
      const explorersLeft = 1 + (opps.length - r);
      const pathRemaining = r > 0 ? pathGems % r : pathGems;
      const survivingRelic = (r === 1 ? 0 : relicTotal) + newRelicVal;
      const cont = estimateContinuationValue(
        me.pocket,
        pathRemaining,
        survivingRelic,
        stats.bustCards,
        stats.safeNewHazardCards,
        stats.remainingTreasures,
        remainingAfter,
        explorersLeft,
      );
      relEV += retreatDist[r] * cont;
    }
    evExplore += probRelic * relEV;
  }

  let decisionDelta = evExplore - evRetreat;

  if (view.round === view.totalRounds && !view.config.hideBank) {
    const myCurrentBank = me.bank ?? 0;
    const bestOtherBank = Math.max(
      ...view.players
        .filter((p) => p.seatIndex !== me.seatIndex)
        .map((p) => p.bank ?? 0),
    );
    const maxSafeRetreatBank = myCurrentBank + me.pocket + pathGems + relicTotal;
    if (maxSafeRetreatBank <= bestOtherBank) {
      decisionDelta += 5.0;
    } else if (myCurrentBank + evRetreat > bestOtherBank + 6) {
      decisionDelta -= 2.5;
    }
  }

  return { type: 'decide', go: decisionDelta > 0.0 };
}

export function greedBot(
  view: GreedView,
  level: BotLevel,
  rng: () => number = Math.random,
): GreedAction | null {
  if (view.phase !== 'decide' || view.viewer === null) return null;
  const me = view.players.find((p) => p.seatIndex === view.viewer);
  if (!me || !me.inTemple || view.myChoice !== null) return null;

  if (level === 'easy') return chooseEasyBot(view, me, rng);
  if (level === 'normal') return chooseNormalBot(view, me);
  return chooseHardBot(view, me);
}
