import type { BotLevel } from '../../types/common.js';
import {
  FOUNDRY_CITIES,
  FOUNDRY_INDUSTRIES,
  FOUNDRY_MERCHANTS,
  foundryActiveEdges,
  foundryCurrentTileDef,
  foundryIncomeLevel,
  foundryIsCityActive,
  foundryIsMerchantActive,
} from './board.js';
import {
  foundryConnectedMap,
  foundryPlayerNetwork,
  foundryPreviewBuild,
  foundryPreviewNetwork,
} from './network.js';
import {
  foundryCanDevelopIndustry,
  foundryPreviewDevelop,
  foundryPreviewSell,
  foundryTileDefByLevel,
} from './rules.js';
import type { FoundryAction, FoundryIndustry, FoundryState } from './types.js';

function scoreBuild(
  state: FoundryState,
  seat: number,
  cityId: string,
  industry: FoundryIndustry,
  cashCost: number,
  isOverbuild: boolean | undefined,
  level: BotLevel,
): number {
  const player = state.players[seat];
  const def = foundryCurrentTileDef(industry, player.mat[industry]);
  if (!def) return -999;

  const eraRemainFactor = state.era === 'canal' && def.level === 1 ? (level === 'hard' ? 0.35 : 0.7) : 1.25;
  let val = def.vp * eraRemainFactor + def.incomeGain * (state.era === 'canal' ? 2.6 : 0.8) + def.linkVp * (level === 'hard' ? 3.2 : 1.8);

  // Immediate resource/market payoff for coal / iron / brewery
  if (industry === 'coal') {
    val += (state.coalMarket < 14 ? 10 : 3) + (state.era === 'canal' ? 4 : 1);
  } else if (industry === 'iron') {
    val += (state.ironMarket < 10 ? 11 : 4) + (state.era === 'canal' ? 4 : 1);
  } else if (industry === 'brewery') {
    val += state.era === 'rail' ? 12 : 8;
  } else {
    // Reward if already connected to a matching merchant; penalize stranded factories for hard AI
    const reached = foundryConnectedMap(state, cityId);
    const hasMerchant = FOUNDRY_MERCHANTS.some(
      (m) =>
        foundryIsMerchantActive(m.id, state.playerCount) &&
        reached.has(m.id) &&
        state.merchants[m.id].slots.some((s) => s.good === industry || s.good === 'any'),
    );
    if (hasMerchant) val += level === 'hard' ? 14 : 6;
    else if (level === 'hard') val -= 7;
  }

  if (isOverbuild) val += 2;
  if (level === 'hard') {
    if (state.era === 'canal' && def.level === 1 && (industry === 'cotton' || industry === 'goods')) {
      val -= 8;
    }
    if (cityId === 'birmingham' || cityId === 'coventry' || cityId === 'coalbrookdale' || cityId === 'wolverhampton') {
      val += 4;
    }
    val -= cashCost * 0.12;
  } else if (level === 'easy') {
    val -= cashCost * 0.25;
  } else {
    val -= cashCost * 0.15;
  }
  return val;
}

function enumerateBuilds(
  state: FoundryState,
  seat: number,
  level: BotLevel,
): Array<{ action: FoundryAction; score: number }> {
  const player = state.players[seat];
  const out: Array<{ action: FoundryAction; score: number }> = [];
  const activeCities = FOUNDRY_CITIES.filter((c) => foundryIsCityActive(c.id, state.playerCount));

  // Single-card builds
  for (let ci = 0; ci < player.hand.length; ci++) {
    const card = player.hand[ci];
    const targetCities =
      card.kind === 'location'
        ? activeCities.filter((c) => c.id === card.cityId)
        : activeCities;

    for (const c of targetCities) {
      for (let si = 0; si < c.slots.length; si++) {
        for (const ind of c.slots[si]) {
          if (card.kind === 'industry' && !card.industries?.includes(ind)) continue;
          const p = foundryPreviewBuild(state, seat, [ci], c.id, si, ind);
          if (p.ok) {
            out.push({
              action: { type: 'build', cardIndices: [ci], cityId: c.id, slotIdx: si, industry: ind },
              score: scoreBuild(state, seat, c.id, ind, p.cashCost, p.isOverbuild, level),
            });
          }
        }
      }
    }
  }

  // Two-card wild build only if single-card builds are scarce (for normal/hard)
  if (out.length === 0 && player.hand.length >= 2) {
    for (const c of activeCities) {
      for (let si = 0; si < c.slots.length; si++) {
        for (const ind of c.slots[si]) {
          const p = foundryPreviewBuild(state, seat, [0, 1], c.id, si, ind);
          if (p.ok) {
            out.push({
              action: { type: 'build', cardIndices: [0, 1], cityId: c.id, slotIdx: si, industry: ind },
              score: scoreBuild(state, seat, c.id, ind, p.cashCost, p.isOverbuild, level) - 4,
            });
            if (out.length >= 6) return out;
          }
        }
      }
    }
  }

  return out;
}

function enumerateSales(
  state: FoundryState,
  seat: number,
  level: BotLevel,
): Array<{ action: FoundryAction; score: number }> {
  const player = state.players[seat];
  if (player.hand.length === 0) return [];
  const sellableTiles: Array<{ cityId: string; slotIdx: number; merchantId: string; vp: number; bonusScore: number }> = [];

  for (const [cityId, cs] of Object.entries(state.cities)) {
    if (!foundryIsCityActive(cityId, state.playerCount)) continue;
    const reached = foundryConnectedMap(state, cityId);
    cs.slots.forEach((tile, slotIdx) => {
      if (!tile || tile.owner !== seat || tile.flipped) return;
      if (tile.industry !== 'cotton' && tile.industry !== 'goods' && tile.industry !== 'pottery') return;
      const def = foundryTileDefByLevel(tile.industry, tile.level);

      for (const m of FOUNDRY_MERCHANTS) {
        if (!foundryIsMerchantActive(m.id, state.playerCount) || !reached.has(m.id)) continue;
        const ms = state.merchants[m.id];
        const canAccept = ms.slots.some((s) => s.good === tile.industry || s.good === 'any');
        if (!canAccept) continue;
        const hasMerchantBeer = ms.slots.some((s) => s.hasBeer && (s.good === tile.industry || s.good === 'any'));
        const bonusScore = hasMerchantBeer ? (level === 'hard' ? 6 : 4) : 0;
        sellableTiles.push({
          cityId,
          slotIdx,
          merchantId: m.id,
          vp: def.vp + def.incomeGain * (state.era === 'canal' ? 2 : 0.7),
          bonusScore,
        });
      }
    });
  }

  if (sellableTiles.length === 0) return [];
  // Pick least-valuable card to discard for selling (prefer discarding location cards we don't need)
  const cardIndex = 0;

  // Try selling greedy batch up to 3 tiles if valid, plus single top tile
  sellableTiles.sort((a, b) => b.vp + b.bonusScore - (a.vp + a.bonusScore));
  const out: Array<{ action: FoundryAction; score: number }> = [];

  // Single sells
  for (const s of sellableTiles.slice(0, 6)) {
    const sales = [{ cityId: s.cityId, slotIdx: s.slotIdx, merchantId: s.merchantId }];
    const p = foundryPreviewSell(state, seat, sales);
    if (p.ok) {
      out.push({
        action: { type: 'sell', cardIndex, sales },
        score: s.vp + s.bonusScore + 4,
      });
    }
  }

  // Multi-sell combo (normal & hard only)
  if (level !== 'easy') {
    const multiSales: Array<{ cityId: string; slotIdx: number; merchantId: string }> = [];
    const usedSlots = new Set<string>();
    let multiScore = 10;
    for (const s of sellableTiles) {
      const key = `${s.cityId}:${s.slotIdx}`;
      if (usedSlots.has(key)) continue;
      const trial = [...multiSales, { cityId: s.cityId, slotIdx: s.slotIdx, merchantId: s.merchantId }];
      if (foundryPreviewSell(state, seat, trial).ok) {
        multiSales.push({ cityId: s.cityId, slotIdx: s.slotIdx, merchantId: s.merchantId });
        usedSlots.add(key);
        multiScore += s.vp + s.bonusScore;
        if (multiSales.length >= 4) break;
      }
    }
    if (multiSales.length >= 2) {
      out.push({
        action: { type: 'sell', cardIndex, sales: multiSales },
        score: multiScore + multiSales.length * (level === 'hard' ? 7 : 4),
      });
    }
  }

  return out;
}

function edgeLinkPotential(state: FoundryState, seat: number, edgeId: string, level: BotLevel): number {
  const e = foundryActiveEdges(state.playerCount).find((x) => x.id === edgeId);
  if (!e) return 0;
  let score = 2;
  const reachedA = foundryConnectedMap(state, e.a);
  const reachedB = foundryConnectedMap(state, e.b);
  const aHasMerchant = [...reachedA.keys()].some((id) => foundryIsMerchantActive(id, state.playerCount));
  const bHasMerchant = [...reachedB.keys()].some((id) => foundryIsMerchantActive(id, state.playerCount));

  // Massive strategic value when a link newly connects a stranded cluster to a merchant port
  if (aHasMerchant !== bHasMerchant) {
    const stranded = aHasMerchant ? reachedB : reachedA;
    let ownUnflippedSellables = 0;
    for (const nid of stranded.keys()) {
      const cs = state.cities[nid];
      if (!cs) continue;
      for (const t of cs.slots) {
        if (t && t.owner === seat && !t.flipped && (t.industry === 'cotton' || t.industry === 'goods' || t.industry === 'pottery')) {
          ownUnflippedSellables += 1;
        }
      }
    }
    score += level === 'hard' ? 10 + ownUnflippedSellables * 14 : 6 + ownUnflippedSellables * 6;
  }

  for (const nid of [e.a, e.b]) {
    if (foundryIsMerchantActive(nid, state.playerCount)) {
      score += level === 'hard' ? 10 : 5;
    } else {
      const cs = state.cities[nid];
      if (!cs) continue;
      for (const t of cs.slots) {
        if (t) {
          const def = foundryTileDefByLevel(t.industry, t.level);
          score += def.linkVp * (t.flipped ? (level === 'hard' ? 3.5 : 2.5) : 1.2);
          if (level === 'hard' && t.owner === seat && !t.flipped && (t.industry === 'cotton' || t.industry === 'goods' || t.industry === 'pottery')) {
            score += 8;
          }
        }
      }
      score += cs.slots.length * 0.6;
    }
  }
  return score;
}

function enumerateNetworks(
  state: FoundryState,
  seat: number,
  level: BotLevel,
): Array<{ action: FoundryAction; score: number }> {
  const player = state.players[seat];
  if (player.hand.length === 0 || player.linksLeft <= 0) return [];
  const active = foundryActiveEdges(state.playerCount);
  const net = foundryPlayerNetwork(state, seat);
  const out: Array<{ action: FoundryAction; score: number }> = [];

  const singleValid: Array<{ id: string; score: number }> = [];
  for (const e of active) {
    const p = foundryPreviewNetwork(state, seat, [e.id]);
    if (p.ok) {
      const s = edgeLinkPotential(state, seat, e.id, level) - p.cashCost * 0.22 + (net.has(e.a) && net.has(e.b) ? 1 : 2.5);
      singleValid.push({ id: e.id, score: s });
      out.push({ action: { type: 'network', cardIndex: 0, edgeIds: [e.id] }, score: s });
    }
  }

  // Double rail in rail era for normal/hard
  if (state.era === 'rail' && level !== 'easy' && singleValid.length > 0 && player.linksLeft >= 2) {
    singleValid.sort((a, b) => b.score - a.score);
    const first = singleValid[0];
    for (const e of active) {
      if (e.id === first.id) continue;
      const p = foundryPreviewNetwork(state, seat, [first.id, e.id]);
      if (p.ok) {
        out.push({
          action: { type: 'network', cardIndex: 0, edgeIds: [first.id, e.id] },
          score: first.score + edgeLinkPotential(state, seat, e.id, level) - p.cashCost * 0.12 + 6,
        });
        break;
      }
    }
  }

  return out;
}

function enumerateDevelops(
  state: FoundryState,
  seat: number,
  level: BotLevel,
): Array<{ action: FoundryAction; score: number }> {
  const player = state.players[seat];
  if (player.hand.length === 0) return [];
  const out: Array<{ action: FoundryAction; score: number }> = [];
  const devOrder: FoundryIndustry[] =
    state.era === 'canal' ? ['cotton', 'goods', 'pottery', 'brewery', 'coal'] : ['cotton', 'goods', 'pottery', 'coal', 'brewery', 'iron'];

  const picks: FoundryIndustry[] = [];
  const simMat = { ...player.mat };
  for (const ind of devOrder) {
    while (picks.length < 2) {
      const err = foundryCanDevelopIndustry(ind, simMat[ind]);
      if (err) break;
      const cur = foundryCurrentTileDef(ind, simMat[ind]);
      // Don't burn good L2+ tiles unnecessarily unless canal->rail push
      if (cur && cur.level >= 2 && state.era === 'rail') break;
      picks.push(ind);
      simMat[ind] += 1;
      // Only remove 1 pottery L2/L4 at a time unless still valid
      if (picks.length === 2) break;
    }
    if (picks.length === 2) break;
  }

  if (picks.length === 2) {
    const p = foundryPreviewDevelop(state, seat, picks);
    if (p.ok) {
      out.push({
        action: { type: 'develop', cardIndex: 0, industries: picks },
        score: (state.era === 'canal' ? 14 : 9) + (level === 'hard' ? 4 : 0) - p.cost * 0.3,
      });
    }
  }
  if (picks.length >= 1) {
    const p = foundryPreviewDevelop(state, seat, [picks[0]]);
    if (p.ok) {
      out.push({
        action: { type: 'develop', cardIndex: 0, industries: [picks[0]] },
        score: (state.era === 'canal' ? 9 : 6) - p.cost * 0.3,
      });
    }
  }
  return out;
}

export function chooseFoundryBotAction(
  state: FoundryState,
  seat: number,
  rng: () => number,
  level: BotLevel = 'normal',
): FoundryAction | null {
  const player = state.players[seat];
  if (!player) return null;

  if (state.phase === 'bonus_develop') {
    if (state.bonusSeat !== seat) return null;
    for (const ind of ['cotton', 'goods', 'pottery', 'brewery', 'coal', 'iron'] as FoundryIndustry[]) {
      if (foundryCanDevelopIndustry(ind, player.mat[ind]) === null) {
        return { type: 'bonus_develop', industry: ind };
      }
    }
    return { type: 'bonus_develop', industry: null };
  }

  if (state.phase === 'debt') {
    if (state.debtSeat !== seat) return null;
    for (const [cityId, cs] of Object.entries(state.cities)) {
      for (let si = 0; si < cs.slots.length; si++) {
        const t = cs.slots[si];
        if (t && t.owner === seat) {
          return { type: 'liquidate', cityId, slotIdx: si };
        }
      }
    }
    return null;
  }

  if (state.phase !== 'play') return null;
  if (player.hand.length === 0) return { type: 'pass', cardIndex: -1 };

  const candidates: Array<{ action: FoundryAction; score: number }> = [
    ...enumerateBuilds(state, seat, level),
    ...enumerateSales(state, seat, level),
    ...enumerateNetworks(state, seat, level),
    ...enumerateDevelops(state, seat, level),
  ];

  // Evaluate loan when cash is tight, never hard-lock at low income (min level is -10)
  const income = foundryIncomeLevel(player.incomePos);
  if (income > -8) {
    if (player.cash < 5) {
      candidates.push({
        action: { type: 'loan', cardIndex: 0 },
        score: level === 'hard' && income < -2 ? 9 : 18,
      });
    } else if (player.cash < 12) {
      candidates.push({
        action: { type: 'loan', cardIndex: 0 },
        score: level === 'hard' ? (income >= 1 ? 8 : 1) : 9,
      });
    }
  }

  // Evaluate scout when holding >=3 non-wild cards and lacking good location fits
  const hasWild = player.hand.some((c) => c.kind === 'wild_location' || c.kind === 'wild_industry');
  if (!hasWild && player.hand.length >= 3 && state.actionsLeft === 2) {
    candidates.push({
      action: { type: 'scout', cardIndices: [0, 1, 2] },
      score: 2,
    });
  }

  // Always keep pass fallback
  candidates.push({
    action: { type: 'pass', cardIndex: 0 },
    score: -10,
  });

  candidates.sort((a, b) => b.score - a.score);
  if (level === 'easy') {
    const nonPass = candidates.filter((c) => c.action.type !== 'pass');
    const source = nonPass.length >= 2 ? nonPass : candidates;
    const pool = source.slice(0, Math.max(3, Math.ceil(source.length * 0.7)));
    return pool[Math.floor(rng() * pool.length)].action;
  }
  if (level === 'normal' && candidates.length > 1 && rng() < 0.15) {
    return candidates[1].action;
  }
  return candidates[0].action;
}
