import type { BotLevel } from '../../types/common.js';
import {
  arkAnimal,
  arkCard,
  arkCardIcons,
  arkIsLargeAnimal,
  arkIsSmallAnimal,
  arkProject,
  arkSponsor,
  arkUnmetRequirements,
  arkZooIcons,
} from './cards.js';
import {
  ARK_MAP_DEFS,
  arkBuildingAdjacentTerrain,
  arkLegalPlacements,
  cellKey,
  hexNeighbors,
  parseCellKey,
} from './maps.js';
import {
  arkAnimalCost,
  arkBuildActionFeasible,
  arkCardStrength,
  arkComputeScoreBreakdown,
  arkEngineerCandidates,
  arkEvaluateFinalCardCp,
  arkLegalHousings,
  arkLegalProjectSupports,
  arkMovableSpecialAnimals,
  arkPlayableAnimals,
  arkPlayableSponsors,
  arkCanPlaySponsorCard,
  arkSponsorBuildingSpots,
  arkSponsorLevel,
  arkTaskValue,
  arkWorkersNeeded,
} from './rules.js';
import {
  ARK_ACTION_NAMES,
  ARK_ANIMAL_CATEGORIES,
  ARK_ANIMALS_TABLE,
  ARK_CONTINENTS,
  ARK_HAND_LIMIT,
  ARK_HAND_LIMIT_UNIVERSITY,
  ARK_MAX_XTOKENS,
  arkAppealIncome,
  arkTargetAppeal,
} from './tracks.js';
import type {
  ArkAction,
  ArkActionId,
  ArkBonusTileId,
  ArkBuildingKind,
  ArkContinent,
  ArkPendingStep,
  ArkPlayerState,
  ArkState,
  ArkUniversityId,
} from './types.js';

export const ARK_BOT_DESCRIPTIONS: Record<BotLevel, string> = {
  easy: '随机与近视策略，按手头资源随便建造或抽牌。',
  normal: '会配对围栏与动物、适时升级卡牌并支持保护项目。',
  hard: '综合计算魅力/保护/终局计分牌协同、邻接售货亭收益、升级节奏与 X 标记爆发。',
};

function pickRandom<T>(arr: T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)];
}

function scoreCardUtility(state: ArkState, p: ArkPlayerState, cid: string, level: BotLevel): number {
  const c = arkCard(cid);
  const have = arkZooIcons(p);
  let val = 0;

  if (c.type === 'animal') {
    const cost = arkAnimalCost(p, cid);
    const unmet = arkUnmetRequirements(p, cid);
    const canHouseNow = arkLegalHousings(p, cid).length > 0;
    const rawPts = c.appeal * 1.1 + c.conservation * 2.7 + c.reputation * 1.3;
    const abBonus = c.abilities.length * 1.8;
    val = rawPts + abBonus - cost * 0.28 - unmet * 3.8 + (canHouseNow ? 4.2 : 0);
    if (level === 'hard') {
      // Synergy with base conservation projects
      for (const bp of state.baseProjects) {
        const proj = arkProject(bp);
        if (c.tags.includes(proj.icon as never)) val += 2.2;
      }
      if (p.finalCards.includes('001') && arkIsLargeAnimal(cid)) val += 2.0;
      if (p.finalCards.includes('002') && arkIsSmallAnimal(cid)) val += 2.0;
    }
  } else if (c.type === 'sponsor') {
    const lvl = arkSponsorLevel(p, cid);
    const unmet = arkUnmetRequirements(p, cid);
    val =
      4.5 +
      c.appeal * 1.1 +
      c.conservation * 2.7 +
      c.reputation * 1.4 +
      c.effects.length * 1.6 -
      lvl * 0.55 -
      unmet * 4.0;
    if (['201', '203', '209', '217', '220', '221', '225', '257'].includes(cid)) val += 2.8;
    if (p.finalCards.includes('008')) val += 1.8;
  } else if (c.type === 'project') {
    val = 3.2;
    if (c.category === 'normal') {
      const cnt = have[c.icon] ?? 0;
      val += cnt * 1.5;
    }
    if (p.finalCards.includes('005')) val += 1.8;
  }
  return val;
}

function chooseOpeningDraft(
  state: ArkState,
  seat: number,
  rng: () => number,
  level: BotLevel,
): ArkAction {
  const p = state.players[seat];
  const hand = p.hand;
  if (hand.length <= 4) return { type: 'keep_opening', cards: [...hand] };
  if (level === 'easy') {
    const shuffled = [...hand].sort(() => rng() - 0.5);
    return { type: 'keep_opening', cards: shuffled.slice(0, 4) };
  }

  let bestKeep = hand.slice(0, 4);
  let bestScore = -Infinity;

  for (let a = 0; a < hand.length; a++) {
    for (let b = a + 1; b < hand.length; b++) {
      for (let c = b + 1; c < hand.length; c++) {
        for (let d = c + 1; d < hand.length; d++) {
          const subset = [hand[a], hand[b], hand[c], hand[d]];
          let sc = 0;
          let affordableAnimal = 0;
          let earlySponsor = 0;
          const iconSet = new Set<string>();
          for (const cid of subset) {
            const def = arkCard(cid);
            sc += scoreCardUtility(state, p, cid, level);
            if (def.type === 'animal' && def.cost <= 18 && arkUnmetRequirements(p, cid) === 0) {
              affordableAnimal += 1;
            }
            if (def.type === 'sponsor' && arkUnmetRequirements(p, cid) === 0 && def.level <= 5) {
              earlySponsor += 1;
            }
            for (const ic of Object.keys(arkCardIcons(cid))) iconSet.add(ic);
          }
          if (affordableAnimal === 0) sc -= 6;
          if (earlySponsor > 0) sc += 2.5;
          if (level === 'hard') sc += iconSet.size * 0.9;
          if (sc > bestScore) {
            bestScore = sc;
            bestKeep = subset;
          }
        }
      }
    }
  }
  return { type: 'keep_opening', cards: bestKeep };
}

function scorePlacementCells(
  state: ArkState,
  p: ArkPlayerState,
  kind: ArkBuildingKind,
  size: number,
  cells: string[],
  level: BotLevel,
): number {
  const mapDef = ARK_MAP_DEFS[p.mapId];
  const cellMap = new Map(mapDef.cells.map((c) => [cellKey(c.q, c.r), c]));
  let score = size * 0.6;

  // Hex placement bonuses
  for (const ck of cells) {
    const bonus = cellMap.get(ck)?.bonus;
    if (bonus === 'worker1') score += 9;
    else if (bonus === 'partner_zoo' || bonus === 'university') score += 8.5;
    else if (bonus === 'multiplier') score += 7.5;
    else if (bonus === 'money10') score += 5.5;
    else if (bonus === 'sponsor_for_money') score += 5.0;
    else if (bonus === 'rep2') score += 4.5;
    else if (bonus === 'clever') score += 4.2;
    else if (bonus === 'xtoken') score += 3.2;
    else if (bonus === 'card' || bonus === 'money5') score += 2.8;
    else if (bonus === 'kiosk') score += 3.5;
    else if (bonus === 'rep1' || bonus === 'money2') score += 1.6;
  }

  if (level === 'easy') return score * 0.2;

  // Adjacent terrain & kiosk adjacency bonuses
  const rocks = arkBuildingAdjacentTerrain(p.mapId, cells, 'rock');
  const waters = arkBuildingAdjacentTerrain(p.mapId, cells, 'water');
  if (kind === 'enclosure' || kind === 'reptile_house' || kind === 'aviary') {
    // Check if an animal in hand needs rock/water
    for (const cid of p.hand) {
      const def = arkCard(cid);
      if (def.type === 'animal') {
        if (def.rock > 0 && rocks >= def.rock) score += 2.4;
        if (def.water > 0 && waters >= def.water) score += 2.4;
      }
    }
  }

  if (kind === 'kiosk') {
    const owner = new Map<string, number>();
    p.buildings.forEach((b) => b.cells.forEach((ck) => owner.set(ck, b.id)));
    const adjIds = new Set<number>();
    for (const ck of cells) {
      const [q, r] = parseCellKey(ck);
      for (const [nq, nr] of hexNeighbors(q, r)) {
        const bid = owner.get(cellKey(nq, nr));
        if (bid !== undefined) adjIds.add(bid);
      }
    }
    score += adjIds.size * 2.2;
  }

  if (kind === 'pavilion') score += 2.6;
  if (p.mapId === 'plan8') {
    const hSet = new Set((mapDef.specialSpaces.H ?? []).map(([q, r]) => cellKey(q, r)));
    score += cells.filter((ck) => hSet.has(ck)).length * 2.4;
  }
  void state;
  return score;
}

function desiredEnclosureSizes(p: ArkPlayerState): Map<number, number> {
  const needs = new Map<number, number>();
  for (const cid of p.hand) {
    const c = arkCard(cid);
    if (c.type !== 'animal') continue;
    if (arkLegalHousings(p, cid).length === 0) {
      needs.set(c.size, (needs.get(c.size) ?? 0) + 1);
    }
  }
  return needs;
}

function upgradePriority(p: ArkPlayerState, level: BotLevel): ArkActionId[] {
  if (level === 'easy') return ['build', 'sponsors', 'animals', 'cards', 'association'];
  if (level === 'hard') {
    const hasBigCards = p.hand.some((c) => arkCard(c).type === 'animal' && arkAnimal(c).size >= 4);
    const hasHighRep = p.reputation >= 8;
    if (hasHighRep) return ['cards', 'association', 'animals', 'build', 'sponsors'];
    return hasBigCards
      ? ['cards', 'animals', 'association', 'build', 'sponsors']
      : ['cards', 'association', 'build', 'animals', 'sponsors'];
  }
  return ['cards', 'build', 'association', 'animals', 'sponsors'];
}

function chooseBestProjectSupport(
  state: ArkState,
  p: ArkPlayerState,
  side2: boolean,
  level: BotLevel,
) {
  const supports = arkLegalProjectSupports({ state, player: p, hand: p.hand, side2 });
  if (supports.length === 0) return null;
  const freeLeftIdx = p.leftTokens
    .map((on, i) => ({ on, i }))
    .filter((x) => x.on)
    .map((x) => x.i);

  let best = supports[0];
  let bestVal = -Infinity;
  for (const s of supports) {
    const proj = arkProject(s.projectId);
    const slot = proj.slots.find((sl) => sl.position === s.position)!;
    let cpVal = 0;
    for (const rw of slot.rewards) {
      if (rw.reward === 'conservation') cpVal += rw.amount * 3.0;
      else if (rw.reward === 'reputation') cpVal += rw.amount * 1.6;
    }
    if (s.releaseOptions) cpVal -= 1.0; // releasing reduces appeal slightly
    if (s.breedingOptions) cpVal -= 0.4;
    if (s.source === 'display') cpVal -= ((s.displayIndex ?? 0) + 1) * 0.35;
    if (level === 'easy') cpVal *= 0.2;
    if (cpVal > bestVal) {
      bestVal = cpVal;
      best = s;
    }
  }

  // Pick highest-value left token (prefer repeating tokens earlier!)
  const mapTokens = ARK_MAP_DEFS[p.mapId].tokens;
  let bestTok = freeLeftIdx[0];
  let bestTokScore = -Infinity;
  for (const idx of freeLeftIdx) {
    const t = mapTokens[idx];
    let sc = t.repeats ? 4.5 : 3.0;
    for (const [ek, ev] of t.effects) {
      if (ek === 'worker') sc += 8.0;
      else if (ek === 'conservation') sc += ev * 3.5;
      else if (ek === 'reputation') sc += ev * 2.0;
      else if (ek === 'money') sc += ev * 0.4;
      else if (ek === 'enclosure') sc += 4.2;
      else if (ek === 'card') sc += 3.2;
      else if (ek === 'xtoken') sc += ev * 1.4;
    }
    if (sc > bestTokScore) {
      bestTokScore = sc;
      bestTok = idx;
    }
  }

  const releaseId = best.releaseOptions
    ? [...best.releaseOptions].sort((a, b) => arkAnimal(a).appeal - arkAnimal(b).appeal)[0]
    : undefined;

  return {
    type: 'assoc_project' as const,
    projectId: best.projectId,
    position: best.position,
    leftTokenIndex: bestTok,
    source: best.source,
    ...(best.displayIndex !== undefined ? { displayIndex: best.displayIndex } : {}),
    ...(releaseId ? { releaseAnimalId: releaseId } : {}),
    ...(best.breedingOptions ? { breedingCardId: best.breedingOptions[0] } : {}),
  };
}

function chooseTurnAction(
  state: ArkState,
  seat: number,
  legal: ArkAction[],
  rng: () => number,
  level: BotLevel,
): ArkAction {
  const p = state.players[seat];
  if (level === 'easy') {
    const nonX = legal.filter((a) => a.type === 'play_action' && !a.asXToken && a.xTokens <= 1);
    return pickRandom(nonX.length > 0 ? nonX : legal, rng);
  }

  const playActions = legal.filter((a): a is Extract<ArkAction, { type: 'play_action' }> => a.type === 'play_action');
  let best = playActions[0] ?? legal[0];
  let bestScore = -Infinity;

  const emptyEnclosures = p.buildings.filter((b) => b.kind === 'enclosure' && !b.occupied).length;
  const handLimit = p.universities.includes('hand') ? ARK_HAND_LIMIT_UNIVERSITY : ARK_HAND_LIMIT;
  const desired = desiredEnclosureSizes(p);

  for (const act of playActions) {
    if (act.asXToken) {
      // Only take X-token when hand needs time or card is stuck at slot 1 with low impact
      const slotIdx = p.slots.indexOf(act.action);
      const sc = slotIdx === 0 && p.xtokens < 3 ? 2.5 : -4.0;
      if (sc > bestScore) {
        bestScore = sc;
        best = act;
      }
      continue;
    }

    const baseStr = arkCardStrength(p, act.action);
    const str = baseStr + act.xTokens;
    const xPenalty = act.xTokens * (level === 'hard' ? 2.9 : 2.2);
    let sc = 0;

    if (act.action === 'animals') {
      const up = p.upgraded.includes('animals');
      const maxPlay = ARK_ANIMALS_TABLE[up ? 'II' : 'I'][Math.min(str, 5) - 1];
      const playable = arkPlayableAnimals({ state, player: p, hand: p.hand, allowDisplay: up });
      if (playable.length === 0) sc = -50;
      else {
        const sorted = [...playable].sort(
          (a, b) => scoreCardUtility(state, p, b.cardId, level) - scoreCardUtility(state, p, a.cardId, level),
        );
        const topVal = scoreCardUtility(state, p, sorted[0].cardId, level);
        const secondVal =
          maxPlay >= 2 && sorted.some((x) => x.cardId !== sorted[0].cardId && x.cost + sorted[0].cost <= p.money)
            ? 6.5
            : 0;
        const repBonus = up && str >= 5 ? 2.4 : 0;
        sc = 5.0 + topVal + secondVal + repBonus;
      }
    } else if (act.action === 'association') {
      const side2 = p.upgraded.includes('association');
      const supports = arkLegalProjectSupports({ state, player: p, hand: p.hand, side2 });
      const canProj =
        supports.length > 0 &&
        str >= arkTaskValue(p, 'project') &&
        arkWorkersNeeded(p, 'project') !== null;
      const canUni =
        p.universities.length < 3 &&
        str >= arkTaskValue(p, 'university') &&
        arkWorkersNeeded(p, 'university') !== null &&
        state.universitiesAvailable.length > 0;
      const canZoo =
        p.partnerZoos.length < 4 &&
        str >= arkTaskValue(p, 'partner_zoo') &&
        arkWorkersNeeded(p, 'partner_zoo') !== null &&
        (p.partnerZoos.length < 2 || side2) &&
        state.partnerZoosAvailable.length > 0;
      const canRep = str >= 2 && arkWorkersNeeded(p, 'reputation') !== null;

      if (canProj) sc += 16.5;
      else if (canUni) sc += 11.5;
      else if (canZoo) sc += 10.5;
      else if (canRep) sc += 5.5;
      if (side2 && canProj && canZoo && str >= 8) sc += 7.0;
    } else if (act.action === 'build') {
      const up = p.upgraded.includes('build');
      const feas = arkBuildActionFeasible(p, str, [], up);
      const usefulSize = feas.some((f) => desired.has(f.size) || f.kind === 'kiosk' || f.kind === 'pavilion');
      sc = emptyEnclosures === 0 && desired.size > 0 ? 11.5 : usefulSize ? 7.8 : 4.0;
      if (p.money >= str * 2 && desired.has(str)) sc += 3.5;
    } else if (act.action === 'sponsors') {
      const up = p.upgraded.includes('sponsors');
      const budget = up ? str + 1 : str;
      const playable = arkPlayableSponsors({ state, player: p, hand: p.hand, budget, allowDisplay: up });
      if (playable.length > 0) {
        const topSp = Math.max(...playable.map((s) => scoreCardUtility(state, p, s.cardId, level)));
        sc = 5.5 + topSp;
      } else {
        // Take money & push break
        const willBreak = state.breakPos + str >= state.breakLimit;
        const discardRisk = willBreak && p.hand.length > handLimit ? (p.hand.length - handLimit) * 3.0 : 0;
        sc = (p.money < 12 ? 7.5 : 4.2) + str * 0.7 - discardRisk;
      }
    } else if (act.action === 'cards') {
      const needCards = p.hand.length <= 2 ? 9.5 : p.hand.length < 4 ? 5.8 : 2.5;
      const snapBoost = str >= 5 || (p.upgraded.includes('cards') && str >= 3) ? 4.2 : 0;
      sc = needCards + snapBoost;
    }

    // Slot movement bonus: firing cards at slots 4-5 frees slot 1 & accelerates rotation
    sc += baseStr * 0.45 - xPenalty;
    if (level === 'hard' && state.endBy !== null && (act.action === 'animals' || act.action === 'association')) {
      sc += 2.5; // Last round prioritize pure VP actions
    }
    if (level === 'normal') sc += (rng() - 0.5) * 1.8;

    if (sc > bestScore) {
      bestScore = sc;
      best = act;
    }
  }
  return best;
}

export function arkChooseBotAction(
  state: ArkState,
  seat: number,
  rng: () => number,
  level: BotLevel,
): ArkAction | null {
  const p = state.players[seat];
  if (!p || state.phase === 'finished') return null;

  if (state.phase === 'opening_draft') {
    if (p.keptOpening) return null;
    return chooseOpeningDraft(state, seat, rng, level);
  }

  if (state.phase === 'break_discard') {
    const limit = p.universities.includes('hand') ? ARK_HAND_LIMIT_UNIVERSITY : ARK_HAND_LIMIT;
    if (p.hand.length <= limit) return null;
    if (level === 'easy') return { type: 'discard_hand', cardId: pickRandom(p.hand, rng) };
    const worst = [...p.hand].sort(
      (a, b) => scoreCardUtility(state, p, a, level) - scoreCardUtility(state, p, b, level),
    )[0];
    return { type: 'discard_hand', cardId: worst };
  }

  if (state.phase === 'cp10_discard') {
    if (p.discardedFinal || p.finalCards.length <= 1) return null;
    if (level === 'easy') return { type: 'discard_final', cardId: pickRandom(p.finalCards, rng) };
    const sorted = [...p.finalCards].sort(
      (a, b) => arkEvaluateFinalCardCp(state, seat, a) - arkEvaluateFinalCardCp(state, seat, b),
    );
    return { type: 'discard_final', cardId: sorted[0] };
  }

  const step: ArkPendingStep | undefined = state.stack.at(-1);
  if (!step || !('seat' in step) || step.seat !== seat) return null;

  // Build legal actions once and avoid infinite harbor_discard loops for bots
  const rawLegal = getStepOnlyActions(state, seat, step);
  if (rawLegal.length === 0) return null;
  if (rawLegal.length === 1) return rawLegal[0];

  if (step.kind === 'turn') {
    return chooseTurnAction(state, seat, rawLegal, rng, level);
  }

  if (level === 'easy') return pickRandom(rawLegal, rng);

  switch (step.kind) {
    case 'act_build':
    case 'free_build':
    case 'sponsor_building': {
      const placeActs = rawLegal.filter(
        (a): a is Extract<ArkAction, { type: 'build_place' | 'free_build_place' | 'place_sponsor_building' }> =>
          a.type === 'build_place' || a.type === 'free_build_place' || a.type === 'place_sponsor_building',
      );
      if (placeActs.length === 0) return rawLegal[0];

      const desired = desiredEnclosureSizes(p);
      let bestAct = placeActs[0];
      let bestScore = -Infinity;

      // Sample up to 60 candidates for fast deterministic evaluation
      const sample = placeActs.length > 60 ? placeActs.filter((_, idx) => idx % Math.ceil(placeActs.length / 60) === 0) : placeActs;
      for (const act of sample) {
        const kind: ArkBuildingKind = act.type === 'place_sponsor_building' ? 'unique' : act.kind;
        const size = act.type === 'place_sponsor_building' ? act.cells.length : act.size;
        let sc = scorePlacementCells(state, p, kind, size, act.cells, level);
        if (kind === 'enclosure') {
          if (desired.has(size)) sc += 7.0;
          else if (size >= 3) sc += 2.0;
        }
        if (act.type === 'build_place' && act.asEngineer) sc += 1.5;
        if (sc > bestScore) {
          bestScore = sc;
          bestAct = act;
        }
      }
      return bestAct;
    }

    case 'act_animals': {
      const plays = rawLegal.filter((a): a is Extract<ArkAction, { type: 'play_animal' }> => a.type === 'play_animal');
      if (plays.length > 0) {
        return plays.sort((a, b) => {
          const sa = scoreCardUtility(state, p, a.cardId, level) - (a.displayIndex !== undefined ? (a.displayIndex + 1) * 0.35 : 0);
          const sb = scoreCardUtility(state, p, b.cardId, level) - (b.displayIndex !== undefined ? (b.displayIndex + 1) * 0.35 : 0);
          return sb - sa;
        })[0];
      }
      const takes = rawLegal.filter((a): a is Extract<ArkAction, { type: 'animals_take_small' }> => a.type === 'animals_take_small');
      if (takes.length > 0) return takes[0];
      return rawLegal[0];
    }

    case 'act_sponsors': {
      const plays = rawLegal.filter((a): a is Extract<ArkAction, { type: 'play_sponsor' }> => a.type === 'play_sponsor');
      if (plays.length > 0) {
        return plays.sort((a, b) => {
          const sa = scoreCardUtility(state, p, a.cardId, level) - (a.displayIndex !== undefined ? (a.displayIndex + 1) * 0.35 : 0);
          const sb = scoreCardUtility(state, p, b.cardId, level) - (b.displayIndex !== undefined ? (b.displayIndex + 1) * 0.35 : 0);
          return sb - sa;
        })[0];
      }
      return rawLegal.find((a) => a.type === 'sponsors_done') ?? rawLegal[0];
    }

    case 'act_association': {
      const projAct = rawLegal.find((a) => a.type === 'assoc_project');
      if (projAct) {
        const chosen = chooseBestProjectSupport(state, p, step.side2, level);
        if (chosen) return chosen;
      }
      const uniActs = rawLegal.filter((a): a is Extract<ArkAction, { type: 'assoc_university' }> => a.type === 'assoc_university');
      if (uniActs.length > 0) {
        const pref: ArkUniversityId[] = p.hand.length >= 3 ? ['hand', 'science2', 'science_rep'] : ['science2', 'science_rep', 'hand'];
        for (const u of pref) {
          const m = uniActs.find((a) => a.university === u);
          if (m) return m;
        }
        return uniActs[0];
      }
      const zooActs = rawLegal.filter((a): a is Extract<ArkAction, { type: 'assoc_partner_zoo' }> => a.type === 'assoc_partner_zoo');
      if (zooActs.length > 0) {
        return zooActs.sort((a, b) => {
          const countCont = (cont: ArkContinent) =>
            p.hand.filter((c) => arkCard(c).type === 'animal' && arkAnimal(c).continents.includes(cont)).length;
          return countCont(b.continent) - countCont(a.continent);
        })[0];
      }
      const repAct = rawLegal.find((a) => a.type === 'assoc_reputation');
      if (repAct) return repAct;
      const donAct = rawLegal.find((a) => a.type === 'assoc_donate');
      if (donAct && p.money >= 10) return donAct;
      return rawLegal.find((a) => a.type === 'assoc_done') ?? rawLegal[0];
    }

    case 'act_cards': {
      const snaps = rawLegal.filter(
        (a): a is Extract<ArkAction, { type: 'cards_take_display' }> => a.type === 'cards_take_display' && Boolean(a.snap),
      );
      if (snaps.length > 0) {
        const bestSnap = snaps.sort(
          (a, b) =>
            scoreCardUtility(state, p, state.display[b.folderIndex]!, level) -
            scoreCardUtility(state, p, state.display[a.folderIndex]!, level),
        )[0];
        if (scoreCardUtility(state, p, state.display[bestSnap.folderIndex]!, level) > 8.5) {
          return bestSnap;
        }
      }
      const dispTakes = rawLegal.filter(
        (a): a is Extract<ArkAction, { type: 'cards_take_display' }> => a.type === 'cards_take_display' && !a.snap,
      );
      if (dispTakes.length > 0) {
        const bestDisp = dispTakes.sort(
          (a, b) =>
            scoreCardUtility(state, p, state.display[b.folderIndex]!, level) -
            scoreCardUtility(state, p, state.display[a.folderIndex]!, level),
        )[0];
        if (scoreCardUtility(state, p, state.display[bestDisp.folderIndex]!, level) > 6.5) {
          return bestDisp;
        }
      }
      return rawLegal.find((a) => a.type === 'cards_draw_deck') ?? rawLegal[0];
    }

    case 'upgrade':
    case 'upgrade_or_worker': {
      if (step.kind === 'upgrade_or_worker' && level === 'hard' && rawLegal.some((a) => a.type === 'choose_worker')) {
        if (!p.upgraded.includes('cards')) return { type: 'choose_upgrade', action: 'cards' };
        return { type: 'choose_worker' };
      }
      for (const pref of upgradePriority(p, level)) {
        const m = rawLegal.find((a) => a.type === 'choose_upgrade' && a.action === pref);
        if (m) return m;
      }
      return rawLegal[0];
    }

    case 'conservation_tile': {
      const tilePref: Array<ArkBonusTileId | 'money5'> = [
        'partner_zoo',
        'university',
        'multiplier',
        'enclosure3',
        'money10',
        'xtoken3',
        'cards3',
        'reputation2',
        'sponsor',
        'money5',
      ];
      for (const t of tilePref) {
        const m = rawLegal.find((a) => a.type === 'choose_cp_tile' && a.tile === t);
        if (m) return m;
      }
      return rawLegal[0];
    }

    case 'take_card':
    case 'ab_pick':
    case 'ab_hunter':
    case 'ab_snap': {
      const scored = rawLegal
        .map((act) => {
          let cid: string | null = null;
          if (act.type === 'take_card_display') cid = state.display[act.folderIndex];
          else if (act.type === 'ab_pick_card') cid = act.cardId;
          else if (act.type === 'ab_hunter_take' && act.cardId !== 'skip') cid = act.cardId;
          else if (act.type === 'ab_snap_take') cid = state.display[act.folderIndex];
          const val = cid ? scoreCardUtility(state, p, cid, level) : 4.2;
          return { act, val };
        })
        .sort((a, b) => b.val - a.val);
      return scored[0].act;
    }

    case 'discard_hand': {
      return rawLegal.sort((a, b) => {
        const ca = a.type === 'discard_hand' ? a.cardId : '';
        const cb = b.type === 'discard_hand' ? b.cardId : '';
        return scoreCardUtility(state, p, ca, level) - scoreCardUtility(state, p, cb, level);
      })[0];
    }

    case 'clever': {
      const candidates = rawLegal.filter((a): a is Extract<ArkAction, { type: 'clever_move' }> => a.type === 'clever_move' && a.action !== 'skip');
      if (candidates.length > 0) {
        return candidates.sort((a, b) => p.slots.indexOf(b.action as ArkActionId) - p.slots.indexOf(a.action as ArkActionId))[0];
      }
      return { type: 'clever_move', action: 'skip' };
    }

    case 'place_multiplier': {
      for (const act of ['association', 'animals', 'build', 'cards', 'sponsors'] as ArkActionId[]) {
        const m = rawLegal.find((a) => a.type === 'place_multiplier' && a.action === act);
        if (m) return m;
      }
      return rawLegal[0];
    }

    case 'multiplier_repeat': {
      return rawLegal.find((a) => a.type === 'multiplier_repeat' && a.repeat) ?? rawLegal[0];
    }

    case 'extra_action': {
      const plays = rawLegal.filter((a): a is Extract<ArkAction, { type: 'extra_action_play' }> => a.type === 'extra_action_play' && a.action !== 'skip');
      if (plays.length > 0) {
        return plays.sort((a, b) => a.xTokens - b.xTokens)[0];
      }
      return rawLegal[0];
    }

    case 'ab_resist': {
      return rawLegal.sort((a, b) => {
        const ca = a.type === 'ab_resist_keep' ? a.cardId : '';
        const cb = b.type === 'ab_resist_keep' ? b.cardId : '';
        return arkEvaluateFinalCardCp(state, seat, cb) - arkEvaluateFinalCardCp(state, seat, ca);
      })[0];
    }

    case 'ab_pilfer': {
      return p.hand.length >= 4 && p.money >= 5
        ? { type: 'ab_pilfer_respond', mode: 'card' }
        : { type: 'ab_pilfer_respond', mode: 'money' };
    }

    case 'ab_sun': {
      if (p.hand.length <= 2) return { type: 'ab_sun_sell', cardId: 'done' };
      const worst = rawLegal
        .filter((a): a is Extract<ArkAction, { type: 'ab_sun_sell' }> => a.type === 'ab_sun_sell' && a.cardId !== 'done')
        .sort((a, b) => scoreCardUtility(state, p, a.cardId, level) - scoreCardUtility(state, p, b.cardId, level))[0];
      if (worst && scoreCardUtility(state, p, worst.cardId, level) < 4.0) return worst;
      return { type: 'ab_sun_sell', cardId: 'done' };
    }

    case 'ab_pouch': {
      if (p.hand.length <= 2) return { type: 'ab_pouch_tuck', cardId: 'done' };
      const worst = rawLegal
        .filter((a): a is Extract<ArkAction, { type: 'ab_pouch_tuck' }> => a.type === 'ab_pouch_tuck' && a.cardId !== 'done')
        .sort((a, b) => scoreCardUtility(state, p, a.cardId, level) - scoreCardUtility(state, p, b.cardId, level))[0];
      if (worst && scoreCardUtility(state, p, worst.cardId, level) < 5.5) return worst;
      return { type: 'ab_pouch_tuck', cardId: 'done' };
    }

    case 'ab_dig': {
      return rawLegal.find((a) => a.type === 'ab_dig_done') ?? rawLegal[0];
    }

    default:
      return rawLegal[0];
  }
}

function getStepOnlyActions(state: ArkState, seat: number, step: ArkPendingStep): ArkAction[] {
  // Recompute directly through engine legal rules without harbor_discard distraction for bots
  const p = state.players[seat];
  const savedHarbor = state.harborUsedThisTurn;
  state.harborUsedThisTurn = true;
  try {
    void p;
    return getLegalActionsInternalForBot(state, seat, step);
  } finally {
    state.harborUsedThisTurn = savedHarbor;
  }
}

function getLegalActionsInternalForBot(state: ArkState, seat: number, step: ArkPendingStep): ArkAction[] {
  // Reuse the same deterministic rules helper logic cleanly without importing engine.ts cycle
  const p = state.players[seat];
  const out: ArkAction[] = [];
  switch (step.kind) {
    case 'turn': {
      for (const act of p.slots) {
        const base = arkCardStrength(p, act);
        for (let x = 0; x <= p.xtokens; x++) {
          const s = base + x;
          if (s < 1) continue;
          let ok = act === 'cards' || act === 'sponsors';
          if (act === 'build') ok = arkBuildActionFeasible(p, s, [], p.upgraded.includes('build')).length > 0;
          if (act === 'animals') {
            const up = p.upgraded.includes('animals');
            const cnt = ARK_ANIMALS_TABLE[up ? 'II' : 'I'][Math.min(s, 5) - 1];
            ok = cnt > 0 && arkPlayableAnimals({ state, player: p, hand: p.hand, allowDisplay: up }).length > 0;
          }
          if (act === 'association') {
            const side2 = p.upgraded.includes('association');
            ok =
              (arkTaskValue(p, 'reputation') <= s && arkWorkersNeeded(p, 'reputation') !== null) ||
              (arkTaskValue(p, 'partner_zoo') <= s && arkWorkersNeeded(p, 'partner_zoo') !== null && state.partnerZoosAvailable.some((c) => p.partnerZoos.length < 4 && !p.partnerZoos.includes(c) && (p.partnerZoos.length < 2 || side2))) ||
              (arkTaskValue(p, 'university') <= s && arkWorkersNeeded(p, 'university') !== null && state.universitiesAvailable.some((u) => p.universities.length < 3 && !p.universities.includes(u))) ||
              (arkTaskValue(p, 'project') <= s && arkWorkersNeeded(p, 'project') !== null && arkLegalProjectSupports({ state, player: p, hand: p.hand, side2 }).length > 0);
          }
          if (ok) out.push({ type: 'play_action', action: act, xTokens: x });
        }
        if (p.xtokens < ARK_MAX_XTOKENS) out.push({ type: 'play_action', action: act, xTokens: 0, asXToken: true });
      }
      if (out.length === 0) out.push({ type: 'play_action', action: p.slots[0], xTokens: 0, asXToken: true });
      break;
    }
    case 'act_cards': {
      if (state.deck.length > 0 || state.discard.length > 0) out.push({ type: 'cards_draw_deck' });
      if (step.upgraded) {
        const tops = [1, 3, 6, 9, 12, 15];
        const maxF = tops.findIndex((t) => p.reputation <= t) + 1 || 6;
        for (let i = 0; i < maxF; i++) if (state.display[i]) out.push({ type: 'cards_take_display', folderIndex: i });
      }
      if (step.maySnap && step.drawn === 0) {
        for (let i = 0; i < state.display.length; i++) if (state.display[i]) out.push({ type: 'cards_take_display', folderIndex: i, snap: true });
      }
      if (out.length === 0) out.push({ type: 'cards_skip' });
      break;
    }
    case 'act_build': {
      if (!step.normalDone) {
        for (const c of arkBuildActionFeasible(p, step.budget, step.built, step.upgraded)) {
          for (const cells of c.placements) out.push({ type: 'build_place', kind: c.kind, size: c.size, cells });
        }
      }
      if (!step.engineerUsed) {
        for (const c of arkEngineerCandidates(p, step.built, step.upgraded)) {
          for (const cells of c.placements) out.push({ type: 'build_place', kind: c.kind, size: c.size, cells, asEngineer: true });
        }
      }
      if (step.built.length > 0 || out.length === 0) out.push({ type: 'build_done' });
      break;
    }
    case 'act_animals': {
      if (step.phase === 'take') {
        const tops = [1, 3, 6, 9, 12, 15];
        const maxF = tops.findIndex((t) => p.reputation <= t) + 1 || 6;
        for (let i = 0; i < maxF; i++) {
          const cid = state.display[i];
          if (cid && arkCard(cid).type === 'animal' && arkIsSmallAnimal(cid)) out.push({ type: 'animals_take_small', displayIndex: i });
        }
        if (out.length === 0) out.push({ type: 'animals_done' });
        break;
      }
      const allowDisplay =
        (state.turn?.borrowed?.action === 'animals' ? state.turn.borrowed.upgraded : p.upgraded.includes('animals')) &&
        step.phase === 'play';
      for (const pl of arkPlayableAnimals({ state, player: p, hand: p.hand, allowDisplay, smallOnly: step.phase === 'bonus' })) {
        out.push({ type: 'play_animal', cardId: pl.cardId, buildingId: pl.buildingId, ...(pl.displayIndex !== undefined ? { displayIndex: pl.displayIndex } : {}) });
      }
      if (step.played > 0 || step.phase === 'bonus' || out.length === 0) out.push({ type: 'animals_done' });
      break;
    }
    case 'act_association': {
      if (!step.used.includes('reputation') && arkTaskValue(p, 'reputation') <= step.remaining && arkWorkersNeeded(p, 'reputation') !== null) {
        out.push({ type: 'assoc_reputation' });
      }
      if (!step.used.includes('partner_zoo') && arkTaskValue(p, 'partner_zoo') <= step.remaining && arkWorkersNeeded(p, 'partner_zoo') !== null) {
        for (const c of state.partnerZoosAvailable) {
          if (!p.partnerZoos.includes(c) && p.partnerZoos.length < 4 && (p.partnerZoos.length < 2 || p.upgraded.includes('association'))) {
            out.push({ type: 'assoc_partner_zoo', continent: c });
          }
        }
      }
      if (!step.used.includes('university') && arkTaskValue(p, 'university') <= step.remaining && arkWorkersNeeded(p, 'university') !== null) {
        for (const u of state.universitiesAvailable) {
          if (!p.universities.includes(u) && p.universities.length < 3) out.push({ type: 'assoc_university', university: u });
        }
      }
      if (!step.used.includes('project') && arkTaskValue(p, 'project') <= step.remaining && arkWorkersNeeded(p, 'project') !== null) {
        const chosen = chooseBestProjectSupport(state, p, step.side2, 'normal');
        if (chosen) out.push(chosen);
      }
      if (step.used.length > 0 || out.length === 0) out.push({ type: 'assoc_done' });
      break;
    }
    case 'act_sponsors': {
      const up = state.turn?.borrowed?.action === 'sponsors' ? state.turn.borrowed.upgraded : p.upgraded.includes('sponsors');
      if (step.played === 0) out.push({ type: 'sponsors_break' });
      for (const sp of arkPlayableSponsors({ state, player: p, hand: p.hand, budget: step.budget, allowDisplay: up })) {
        out.push({ type: 'play_sponsor', cardId: sp.cardId, ...(sp.displayIndex !== undefined ? { displayIndex: sp.displayIndex } : {}) });
      }
      if (step.played > 0) out.push({ type: 'sponsors_done' });
      break;
    }
    case 'sponsor_building': {
      for (const cells of arkSponsorBuildingSpots(p, step.cardId) ?? []) out.push({ type: 'place_sponsor_building', cells });
      break;
    }
    case 'paid_sponsor': {
      for (const cid of p.hand) {
        if (arkCanPlaySponsorCard(p, cid) && p.money >= arkSponsorLevel(p, cid)) {
          out.push({ type: 'paid_sponsor_play', cardId: cid });
        }
      }
      out.push({ type: 'paid_sponsor_skip' });
      break;
    }
    case 'free_build': {
      for (const k of step.kinds) {
        for (const cells of arkLegalPlacements({ mapId: p.mapId, buildings: p.buildings, kind: k.kind, size: k.size, build2: p.upgraded.includes('build'), anyTerrain: p.zooCards.includes('219') })) {
          out.push({ type: 'free_build_place', kind: k.kind, size: k.size, cells });
        }
      }
      out.push({ type: 'free_build_skip' });
      break;
    }
    case 'move_animals': {
      const b = p.buildings[step.buildingId];
      if (b) for (const m of arkMovableSpecialAnimals(p, b)) out.push({ type: 'move_animal', cardId: m.cardId });
      out.push({ type: 'move_animal_done' });
      break;
    }
    case 'upgrade':
    case 'upgrade_or_worker': {
      for (const a of ['animals', 'cards', 'build', 'association', 'sponsors'] as ArkActionId[]) {
        if (!p.upgraded.includes(a)) out.push({ type: 'choose_upgrade', action: a });
      }
      if (step.kind === 'upgrade_or_worker' && p.workers < 4) out.push({ type: 'choose_worker' });
      break;
    }
    case 'conservation_tile': {
      out.push({ type: 'choose_cp_tile', tile: 'money5' });
      for (const t of state.bonusTiles[step.space] ?? []) out.push({ type: 'choose_cp_tile', tile: t });
      break;
    }
    case 'take_card': {
      if (state.deck.length > 0 || state.discard.length > 0) out.push({ type: 'take_card_deck' });
      const tops = [1, 3, 6, 9, 12, 15];
      const maxF = tops.findIndex((t) => p.reputation <= t) + 1 || 6;
      for (let i = 0; i < maxF; i++) if (state.display[i]) out.push({ type: 'take_card_display', folderIndex: i });
      break;
    }
    case 'discard_hand': {
      for (const cid of new Set(p.hand)) out.push({ type: 'discard_hand', cardId: cid });
      break;
    }
    case 'clever': {
      for (const act of p.slots.slice(1)) out.push({ type: 'clever_move', action: act });
      out.push({ type: 'clever_move', action: 'skip' });
      break;
    }
    case 'place_multiplier': {
      for (const act of ['animals', 'cards', 'build', 'association', 'sponsors'] as ArkActionId[]) out.push({ type: 'place_multiplier', action: act });
      break;
    }
    case 'gain_partner_zoo': {
      for (const c of state.partnerZoosAvailable) {
        if (!p.partnerZoos.includes(c) && p.partnerZoos.length < 4 && (p.partnerZoos.length < 2 || p.upgraded.includes('association'))) {
          out.push({ type: 'gain_partner_zoo', continent: c });
        }
      }
      break;
    }
    case 'gain_university': {
      for (const u of state.universitiesAvailable) if (!p.universities.includes(u) && p.universities.length < 3) out.push({ type: 'gain_university', university: u });
      break;
    }
    case 'ab_pick': {
      for (const cid of step.cards) out.push({ type: 'ab_pick_card', cardId: cid });
      break;
    }
    case 'ab_hunter': {
      for (const cid of step.cards) if (arkCard(cid).type === 'animal') out.push({ type: 'ab_hunter_take', cardId: cid });
      out.push({ type: 'ab_hunter_take', cardId: 'skip' });
      break;
    }
    case 'ab_snap': {
      for (let i = 0; i < state.display.length; i++) if (state.display[i]) out.push({ type: 'ab_snap_take', folderIndex: i });
      if (step.canReplenish) out.push({ type: 'ab_snap_replenish' });
      out.push({ type: 'ab_snap_skip' });
      break;
    }
    case 'ab_sun': {
      for (const cid of new Set(p.hand)) out.push({ type: 'ab_sun_sell', cardId: cid });
      out.push({ type: 'ab_sun_sell', cardId: 'done' });
      break;
    }
    case 'ab_dig': {
      out.push({ type: 'ab_dig_done' });
      break;
    }
    case 'ab_pouch': {
      for (const cid of new Set(p.hand)) out.push({ type: 'ab_pouch_tuck', cardId: cid });
      out.push({ type: 'ab_pouch_tuck', cardId: 'done' });
      break;
    }
    case 'ab_resist': {
      for (const cid of step.cards) out.push({ type: 'ab_resist_keep', cardId: cid });
      break;
    }
    case 'ab_project': {
      for (const pid of state.baseProjectDeck) if (!step.only || step.only.includes(pid)) out.push({ type: 'ab_project_take', projectId: pid });
      out.push({ type: 'ab_project_take', projectId: 'skip' });
      break;
    }
    case 'ab_boost': {
      out.push({ type: 'ab_boost_place', slot: 1 }, { type: 'ab_boost_place', slot: 5 }, { type: 'ab_boost_place', slot: 'skip' });
      break;
    }
    case 'ab_pilfer_pick':
    case 'ab_hypnosis_pick': {
      for (const s of step.candidates) out.push({ type: 'ab_pick_target', targetSeat: s });
      break;
    }
    case 'ab_pilfer': {
      if (p.hand.length > 0) out.push({ type: 'ab_pilfer_respond', mode: 'card' });
      out.push({ type: 'ab_pilfer_respond', mode: 'money' });
      break;
    }
    case 'waza_kind': {
      out.push({ type: 'waza_choose_kind', kind: 'small' }, { type: 'waza_choose_kind', kind: 'large' });
      break;
    }
    case 'okapi_stable': {
      out.push({ type: 'okapi_respond', use: true }, { type: 'okapi_respond', use: false });
      break;
    }
    case 'multiplier_repeat': {
      const ctx = state.turn;
      if (ctx) {
        if (ctx.xtoken && p.xtokens < ARK_MAX_XTOKENS) out.push({ type: 'multiplier_repeat', repeat: true });
        else if (!ctx.xtoken) out.push({ type: 'multiplier_repeat', repeat: true });
      }
      out.push({ type: 'multiplier_repeat', repeat: false });
      break;
    }
    case 'extra_action': {
      if (step.optional) out.push({ type: 'extra_action_play', action: 'skip', xTokens: 0 });
      else {
        const ownerPlayer = state.players[step.owner];
        for (const act of step.actions) {
          const s = arkCardStrength(ownerPlayer, act);
          if (s >= 1 && (act === 'cards' || act === 'sponsors')) {
            out.push({ type: 'extra_action_play', action: act, xTokens: 0 });
          }
        }
        if (out.length === 0) out.push({ type: 'extra_action_play', action: 'skip', xTokens: 0 });
      }
      break;
    }
  }
  return out;
}

void ARK_ACTION_NAMES;
void ARK_ANIMAL_CATEGORIES;
void ARK_CONTINENTS;
void arkAppealIncome;
void arkComputeScoreBreakdown;
void arkTargetAppeal;
