import {
  arkAnimal,
  arkAnimalContinents,
  arkCard,
  arkEndgame,
  arkIsLargeAnimal,
  arkIsSmallAnimal,
  arkProject,
  arkSponsor,
  arkUnmetRequirements,
  arkZooIcons,
} from './cards.js';
import {
  arkAllSpecialCovered,
  arkBuildingAdjacentTerrain,
  arkConnectedEmptyBorders,
  arkConnectedTerrain,
  arkEffectiveCapacity,
  arkIsFullyCovered,
  arkLegalPlacements,
  arkMapHasCoveredSpecial,
  arkBonusSpacesInfo,
  arkEmptyPlainSpaces,
} from './maps.js';
import {
  ARK_ANIMAL_CATEGORIES,
  ARK_CONTINENTS,
  ARK_DONATION_COSTS,
  ARK_DONATION_FINAL_COST,
  ARK_MAX_PARTNER_ZOOS,
  ARK_MAX_WORKERS,
  ARK_PARTNER_ZOO_DISCOUNT,
  ARK_REPUTATION_MAX,
  ARK_REPUTATION_CAP_I,
  ARK_TASK_VALUES,
  ARK_UNIVERSITIES,
  arkFinalScore,
  arkNetCrossover,
  arkReputationMaxFolder,
  arkTargetAppeal,
} from './tracks.js';
import type {
  ArkActionId,
  ArkBuildingKind,
  ArkContinent,
  ArkPlacedBuilding,
  ArkPlayerState,
  ArkPublicPlayer,
  ArkScoreBreakdown,
  ArkState,
  ArkUniversityId,
  ArkView,
} from './types.js';

export const ARK_IMMUNITY_SPONSOR = '225'; // Quarantine Lab
export const ARK_DIVERSITY_RESEARCHER = '219';
export const ARK_ENGINEER = '217';
export const ARK_VETERINARIAN = '203';
export const ARK_BREEDING_SPONSORS = ['215', '218'] as const;
export const ARK_MIGRATION_RECORDING = '224';
export const ARK_WAZA_CHOICE = '227';
export const ARK_WAZA_SMALL = '228';
export const ARK_EXPERT_SMALL = '229';
export const ARK_EXPERT_LARGE = '230';
export const ARK_OKAPI_STABLE = '253';
export const ARK_WAZA_LARGE = '263';

export type PlayerLike = ArkPlayerState | ArkPublicPlayer;
export type StateOrView = Pick<
  ArkState | ArkView,
  | 'playerCount'
  | 'players'
  | 'display'
  | 'baseProjects'
  | 'projects'
  | 'projectTokens'
  | 'donations'
  | 'partnerZoosAvailable'
  | 'universitiesAvailable'
  | 'config'
>;

export function arkIsPeaceful(state: Pick<ArkState | ArkView, 'playerCount' | 'config'>): boolean {
  return state.playerCount === 1 || state.config.peacefulMode;
}

export function arkCardStrength(player: PlayerLike, action: ArkActionId): number {
  const base = player.slots.indexOf(action) + 1;
  const penalty = player.actionTokens[action]?.includes('constriction') ? 2 : 0;
  return base - penalty;
}

export function arkHasVenom(player: PlayerLike): boolean {
  return Object.values(player.actionTokens).some((toks) => toks?.includes('venom'));
}

export function arkEffectiveRepGainCap(player: PlayerLike): number {
  return player.upgraded.includes('cards') ? ARK_REPUTATION_MAX : ARK_REPUTATION_CAP_I;
}

export function arkDisplayFoldersInRange(
  state: Pick<ArkState | ArkView, 'display'>,
  player: PlayerLike,
): number[] {
  const maxFolders = arkReputationMaxFolder(player.reputation);
  const out: number[] = [];
  for (let i = 0; i < maxFolders; i++) {
    if (state.display[i] != null) out.push(i);
  }
  return out;
}

export function arkAnimalCostDiscount(player: PlayerLike, cardId: string): number {
  let discount =
    ARK_PARTNER_ZOO_DISCOUNT *
    arkAnimalContinents(cardId).filter((c) => player.partnerZoos.includes(c)).length;
  if (arkIsSmallAnimal(cardId) && player.zooCards.includes(ARK_EXPERT_SMALL)) {
    discount += 3;
  }
  if (arkIsLargeAnimal(cardId) && player.zooCards.includes(ARK_EXPERT_LARGE)) {
    discount += 4;
  }
  return discount;
}

export function arkAnimalCost(player: PlayerLike, cardId: string): number {
  return Math.max(0, arkAnimal(cardId).cost - arkAnimalCostDiscount(player, cardId));
}

export function arkSponsorLevel(player: PlayerLike, cardId: string): number {
  let lvl = arkSponsor(cardId).level;
  if (
    player.mapId === 'plan8' &&
    arkAllSpecialCovered('plan8', player.buildings, 'H')
  ) {
    lvl = Math.max(0, lvl - 1);
  }
  return lvl;
}

export function arkConditionAllowance(player: PlayerLike, cardId: string): number {
  let allow = 0;
  if (player.zooCards.includes(ARK_WAZA_LARGE) && arkIsLargeAnimal(cardId)) {
    allow += 1;
  }
  if (
    arkCard(cardId).type === 'animal' &&
    player.mapId === 'plan6' &&
    arkMapHasCoveredSpecial('plan6', player.buildings, 'institute_connecting_building_space')
  ) {
    allow += 1;
  }
  return allow;
}

export function arkRequirementsOk(player: PlayerLike, cardId: string): boolean {
  const unmet = arkUnmetRequirements(player, cardId);
  if (unmet === 0) return true;
  return unmet <= arkConditionAllowance(player, cardId);
}

export function arkWazaAllowedAnimal(player: PlayerLike, cardId: string): boolean {
  if (!player.zooCards.includes(ARK_WAZA_CHOICE)) return true;
  const kind = player.cardTokens[ARK_WAZA_CHOICE];
  if (kind === 'small') return !arkIsLargeAnimal(cardId);
  if (kind === 'large') return !arkIsSmallAnimal(cardId);
  return true;
}

export function arkIgnoresTerrain(player: PlayerLike): boolean {
  return player.zooCards.includes(ARK_DIVERSITY_RESEARCHER);
}

export function arkTerrainOkForBuilding(
  player: PlayerLike,
  building: ArkPlacedBuilding,
  reqRock: number,
  reqWater: number,
): boolean {
  if (arkIgnoresTerrain(player)) return true;
  return (
    arkBuildingAdjacentTerrain(player.mapId, building.cells, 'rock') >= reqRock &&
    arkBuildingAdjacentTerrain(player.mapId, building.cells, 'water') >= reqWater
  );
}

/** Building IDs + special capacity spaces where an animal card may be housed. */
export function arkLegalHousings(
  player: PlayerLike,
  cardId: string,
): Array<{ buildingId: number; spaces: number }> {
  const a = arkAnimal(cardId);
  const out: Array<{ buildingId: number; spaces: number }> = [];

  if (a.standardSize !== null) {
    for (const b of player.buildings) {
      if (
        b.kind === 'enclosure' &&
        !b.occupied &&
        arkEffectiveCapacity(player.mapId, b) >= a.standardSize &&
        arkTerrainOkForBuilding(player, b, a.rock, a.water)
      ) {
        out.push({ buildingId: b.id, spaces: 0 });
      }
    }
    const flockVal = a.abilities.find((ab) => ab.keyword === 'FLOCK_ANIMAL')?.value;
    if (typeof flockVal === 'number') {
      for (const b of player.buildings) {
        if (
          b.kind === 'enclosure' &&
          b.occupied &&
          arkEffectiveCapacity(player.mapId, b) >= flockVal &&
          arkTerrainOkForBuilding(player, b, a.rock, a.water)
        ) {
          const hasHerbivore = Object.entries(player.housing).some(([otherId, h]) => {
            if (h.buildingId !== b.id) return false;
            return arkAnimal(otherId).tags.includes('herbivore');
          });
          if (hasHerbivore) out.push({ buildingId: b.id, spaces: 0 });
        }
      }
    }
  }

  for (const se of a.specialEnclosures) {
    for (const b of player.buildings) {
      if (
        b.kind === se.type &&
        b.size - b.used >= se.size &&
        arkTerrainOkForBuilding(player, b, a.rock, a.water)
      ) {
        out.push({ buildingId: b.id, spaces: se.size });
      }
    }
  }

  return out;
}

export function arkPlayableAnimals(params: {
  state: StateOrView;
  player: PlayerLike;
  hand: string[];
  allowDisplay: boolean;
  smallOnly?: boolean;
}): Array<{ cardId: string; buildingId: number; cost: number; displayIndex?: number }> {
  const { state, player, hand, allowDisplay, smallOnly = false } = params;
  const sources: Array<{ cardId: string; extra: number; displayIndex?: number }> = hand.map(
    (cardId) => ({ cardId, extra: 0 }),
  );
  if (allowDisplay) {
    for (const idx of arkDisplayFoldersInRange(state, player)) {
      const cid = state.display[idx];
      if (cid) sources.push({ cardId: cid, extra: idx + 1, displayIndex: idx });
    }
  }

  const plays: Array<{ cardId: string; buildingId: number; cost: number; displayIndex?: number }> = [];
  for (const src of sources) {
    const def = arkCard(src.cardId);
    if (def.type !== 'animal') continue;
    if (smallOnly && !arkIsSmallAnimal(src.cardId)) continue;
    if (!arkRequirementsOk(player, src.cardId) || !arkWazaAllowedAnimal(player, src.cardId)) continue;
    const cost = arkAnimalCost(player, src.cardId) + src.extra;
    if (cost > player.money) continue;
    for (const h of arkLegalHousings(player, src.cardId)) {
      plays.push({
        cardId: src.cardId,
        buildingId: h.buildingId,
        cost,
        ...(src.displayIndex !== undefined ? { displayIndex: src.displayIndex } : {}),
      });
    }
  }
  return plays;
}

export function arkSponsorBuildingSpots(player: PlayerLike, cardId: string): string[][] | null {
  const sp = arkSponsor(cardId);
  if (!sp.building) return null;
  return arkLegalPlacements({
    mapId: player.mapId,
    buildings: player.buildings,
    kind: 'unique',
    size: sp.building.size,
    build2: player.upgraded.includes('build'),
    shape: sp.building.shape,
    needRock: sp.building.rock,
    needWater: sp.building.water,
    minBorder: sp.building.minBorder,
    adjacent: sp.building.needsAdjacency,
    anyTerrain: arkIgnoresTerrain(player),
  });
}

export function arkCanPlaySponsorCard(player: PlayerLike, cardId: string): boolean {
  const c = arkCard(cardId);
  if (c.type !== 'sponsor') return false;
  if (!arkRequirementsOk(player, cardId)) return false;
  const spots = arkSponsorBuildingSpots(player, cardId);
  if (spots !== null && spots.length === 0) return false;
  return true;
}

export function arkPlayableSponsors(params: {
  state: StateOrView;
  player: PlayerLike;
  hand: string[];
  budget: number;
  allowDisplay: boolean;
}): Array<{ cardId: string; level: number; extraCost: number; displayIndex?: number }> {
  const { state, player, hand, budget, allowDisplay } = params;
  const out: Array<{ cardId: string; level: number; extraCost: number; displayIndex?: number }> = [];
  for (const cardId of hand) {
    if (arkCard(cardId).type !== 'sponsor') continue;
    const level = arkSponsorLevel(player, cardId);
    if (level <= budget && arkCanPlaySponsorCard(player, cardId)) {
      out.push({ cardId, level, extraCost: 0 });
    }
  }
  if (allowDisplay) {
    for (const idx of arkDisplayFoldersInRange(state, player)) {
      const cardId = state.display[idx];
      if (!cardId || arkCard(cardId).type !== 'sponsor') continue;
      const level = arkSponsorLevel(player, cardId);
      const extraCost = idx + 1;
      if (level <= budget && player.money >= extraCost && arkCanPlaySponsorCard(player, cardId)) {
        out.push({ cardId, level, extraCost, displayIndex: idx });
      }
    }
  }
  return out;
}

export function arkActiveWorkers(player: PlayerLike): number {
  const used = Object.values(player.workersOut).reduce((s, v) => s + (v ?? 0), 0);
  return Math.max(0, player.workers - used);
}

export function arkWorkersNeeded(
  player: PlayerLike,
  task: 'reputation' | 'partner_zoo' | 'university' | 'project',
): number | null {
  const out = player.workersOut[task] ?? 0;
  const need = out === 0 ? 1 : out < 3 ? 2 : 99;
  if (need > 2) return null;
  return arkActiveWorkers(player) >= need ? need : null;
}

export function arkTaskValue(
  player: PlayerLike,
  task: 'reputation' | 'partner_zoo' | 'university' | 'project',
): number {
  let v: number = ARK_TASK_VALUES[task];
  if (task === 'project' && player.zooCards.includes(ARK_VETERINARIAN)) {
    v = Math.min(v, 4);
  }
  return v;
}

export function arkCanTakePartnerZoo(
  state: Pick<ArkState | ArkView, 'partnerZoosAvailable'>,
  player: PlayerLike,
  continent: ArkContinent,
): boolean {
  const slot = player.partnerZoos.length;
  return (
    state.partnerZoosAvailable.includes(continent) &&
    !player.partnerZoos.includes(continent) &&
    slot < ARK_MAX_PARTNER_ZOOS &&
    (slot < 2 || player.upgraded.includes('association'))
  );
}

export function arkCanTakeUniversity(
  state: Pick<ArkState | ArkView, 'universitiesAvailable'>,
  player: PlayerLike,
  uni: ArkUniversityId,
): boolean {
  return (
    state.universitiesAvailable.includes(uni) &&
    !player.universities.includes(uni) &&
    player.universities.length < 3
  );
}

export function arkDonationCost(playerCount: number, donationsMade: number): number {
  const list = ARK_DONATION_COSTS[playerCount] ?? ARK_DONATION_COSTS[2];
  return donationsMade < list.length ? list[donationsMade] : ARK_DONATION_FINAL_COST;
}

export function arkBreedingCardsWithTokens(player: PlayerLike): string[] {
  return ARK_BREEDING_SPONSORS.filter(
    (cid) => player.zooCards.includes(cid) && Number(player.cardTokens[cid] ?? 0) > 0,
  );
}

function projectIconCount(player: PlayerLike, icon: string): number {
  const have = arkZooIcons(player);
  if (icon === 'all-animals') {
    return ARK_ANIMAL_CATEGORIES.filter((cat) => (have[cat] ?? 0) > 0).length;
  }
  if (icon === 'all-continents') {
    return ARK_CONTINENTS.filter((c) => (have[c] ?? 0) > 0).length;
  }
  if (icon === 'animal-size-2' || icon === 'animal-size-4') {
    let count = 0;
    for (const cid of player.zooCards) {
      const c = arkCard(cid);
      if (c.type !== 'animal') continue;
      if (icon === 'animal-size-2' && c.size <= 2) count += 1;
      if (icon === 'animal-size-4' && c.size >= 4) count += 1;
    }
    return count;
  }
  return have[icon] ?? 0;
}

function breedProjectOk(player: PlayerLike, icon: string): boolean {
  for (const cid of player.zooCards) {
    const c = arkCard(cid);
    if (
      c.type === 'animal' &&
      c.tags.includes(icon as never) &&
      c.continents.some((cont) => player.partnerZoos.includes(cont))
    ) {
      return true;
    }
  }
  return false;
}

export function arkReleasableAnimals(
  player: PlayerLike,
  projectIcon: string,
  animalSize?: { min?: number; max?: number },
): string[] {
  const min = animalSize?.min ?? 0;
  const max = animalSize?.max ?? 99;
  const out: string[] = [];
  for (const cid of player.zooCards) {
    const c = arkCard(cid);
    if (
      c.type === 'animal' &&
      c.tags.includes(projectIcon as never) &&
      c.size >= min &&
      c.size <= max
    ) {
      out.push(cid);
    }
  }
  return out;
}

export interface ProjectSupportChoice {
  projectId: string;
  position: 1 | 2 | 3;
  source: 'board' | 'hand' | 'display';
  displayIndex?: number;
  releaseOptions?: string[];
  breedingOptions?: string[];
}

export function arkLegalProjectSupports(params: {
  state: StateOrView;
  player: PlayerLike;
  hand: string[];
  side2: boolean;
}): ProjectSupportChoice[] {
  const { state, player, hand, side2 } = params;
  const hasAnyLeftToken = player.leftTokens.some(Boolean);
  if (!hasAnyLeftToken) return [];

  const choices: ProjectSupportChoice[] = [];
  const multiRelease = player.zooCards.includes(ARK_MIGRATION_RECORDING);

  const inspectProject = (
    projectId: string,
    source: 'board' | 'hand' | 'display',
    displayIndex?: number,
  ) => {
    const proj = arkProject(projectId);
    const taken = source === 'board' ? (state.projectTokens[projectId] ?? {}) : {};
    if (
      Object.values(taken).includes(player.seatIndex) &&
      !(proj.category === 'release' && multiRelease)
    ) {
      return;
    }
    for (const slot of proj.slots) {
      if (taken[slot.position] !== undefined) continue;
      if (proj.category === 'release') {
        const rel = arkReleasableAnimals(player, proj.icon, slot.animalSize);
        if (rel.length > 0) {
          choices.push({
            projectId,
            position: slot.position,
            source,
            displayIndex,
            releaseOptions: rel,
          });
        }
      } else if (proj.category === 'breed') {
        if (breedProjectOk(player, proj.icon)) {
          choices.push({ projectId, position: slot.position, source, displayIndex });
        }
      } else if (slot.required !== null) {
        const cnt = projectIconCount(player, proj.icon);
        if (cnt >= slot.required) {
          choices.push({ projectId, position: slot.position, source, displayIndex });
        } else if (proj.category === 'base' && cnt + 1 >= slot.required) {
          const breedToks = arkBreedingCardsWithTokens(player);
          if (breedToks.length > 0) {
            choices.push({
              projectId,
              position: slot.position,
              source,
              displayIndex,
              breedingOptions: breedToks,
            });
          }
        }
      }
    }
  };

  for (const pid of [...state.baseProjects, ...state.projects]) {
    inspectProject(pid, 'board');
  }
  for (const cid of hand) {
    if (arkCard(cid).type === 'project') inspectProject(cid, 'hand');
  }
  if (side2) {
    for (const idx of arkDisplayFoldersInRange(state, player)) {
      const cid = state.display[idx];
      if (cid && arkCard(cid).type === 'project' && player.money >= idx + 1) {
        inspectProject(cid, 'display', idx);
      }
    }
  }
  return choices;
}

export function arkMovableSpecialAnimals(
  player: PlayerLike,
  building: ArkPlacedBuilding,
): Array<{ cardId: string; spaces: number }> {
  if (building.kind !== 'reptile_house' && building.kind !== 'aviary') return [];
  const out: Array<{ cardId: string; spaces: number }> = [];
  for (const [cardId, h] of Object.entries(player.housing)) {
    const curB = player.buildings.find((b) => b.id === h.buildingId);
    if (!curB || curB.kind !== 'enclosure') continue;
    const a = arkAnimal(cardId);
    for (const se of a.specialEnclosures) {
      if (
        se.type === building.kind &&
        building.size - building.used >= se.size &&
        arkTerrainOkForBuilding(player, building, a.rock, a.water)
      ) {
        out.push({ cardId, spaces: se.size });
      }
    }
  }
  return out;
}

export function arkThresholdPoints(cardId: string, count: number): number {
  const c = arkEndgame(cardId);
  let pts = 0;
  for (const tier of [...c.scoring].sort((a, b) => a.threshold - b.threshold)) {
    if (count >= tier.threshold) pts = tier.conservation;
  }
  return Math.min(4, pts);
}

/** Evaluate Final Scoring card CP without mutating state. */
export function arkEvaluateFinalCardCp(
  state: Pick<ArkState, 'players'>,
  seat: number,
  cardId: string,
): number {
  const player = state.players[seat];
  const have = arkZooIcons(player);
  switch (cardId) {
    case '001':
      return arkThresholdPoints(
        cardId,
        player.zooCards.filter((id) => arkIsLargeAnimal(id)).length,
      );
    case '002':
      return arkThresholdPoints(
        cardId,
        player.zooCards.filter((id) => arkIsSmallAnimal(id)).length,
      );
    case '003':
      return arkThresholdPoints(cardId, have.science ?? 0);
    case '004': {
      const w = arkConnectedTerrain(player.mapId, player.buildings, 'water').unconnected === 0 ? 1 : 0;
      const r = arkConnectedTerrain(player.mapId, player.buildings, 'rock').unconnected === 0 ? 1 : 0;
      const b = arkConnectedEmptyBorders(player.mapId, player.buildings).allConnected ? 1 : 0;
      const f = arkIsFullyCovered(player.mapId, player.buildings) ? 1 : 0;
      return w + r + b + f;
    }
    case '005':
      return arkThresholdPoints(
        cardId,
        player.leftTokens.filter((onMap) => !onMap).length,
      );
    case '006':
      return arkThresholdPoints(
        cardId,
        arkEmptyPlainSpaces(player.mapId, player.buildings).length,
      );
    case '007':
      return arkThresholdPoints(cardId, player.reputation);
    case '008':
      return arkThresholdPoints(
        cardId,
        player.zooCards.filter((id) => arkCard(id).type === 'sponsor').length,
      );
    case '009': {
      const rightIdx = (seat - 1 + state.players.length) % state.players.length;
      if (rightIdx === seat) return 0; // solo: no right opponent
      const theirs = arkZooIcons(state.players[rightIdx]);
      const more = ARK_ANIMAL_CATEGORIES.filter(
        (cat) => (have[cat] ?? 0) > (theirs[cat] ?? 0),
      ).length;
      return Math.min(4, more);
    }
    case '010':
      return arkThresholdPoints(cardId, have.rock ?? 0);
    case '011':
      return arkThresholdPoints(cardId, have.water ?? 0);
    default:
      return 0;
  }
}

/** Evaluate brown Endgame effects on played Sponsor cards. */
export function arkEvaluateSponsorEndgame(player: PlayerLike): {
  cp: number;
  appeal: number;
} {
  const have = arkZooIcons(player);
  let cp = 0;
  let appeal = 0;
  const distinctAnimals = ARK_ANIMAL_CATEGORIES.filter((cat) => (have[cat] ?? 0) > 0).length;
  const distinctContinents = ARK_CONTINENTS.filter((c) => (have[c] ?? 0) > 0).length;
  const projectsSupported = player.leftTokens.filter((onMap) => !onMap).length;

  for (const cid of player.zooCards) {
    switch (cid) {
      case '201':
        cp += (have.science ?? 0) >= 6 ? 2 : (have.science ?? 0) >= 3 ? 1 : 0;
        break;
      case '208':
      case '261':
        if (distinctAnimals >= 5) cp += 1;
        break;
      case '215':
      case '218':
        if (projectsSupported >= 5) cp += 1;
        break;
      case '225':
      case '226':
        if (distinctContinents >= 5) cp += 1;
        break;
      case '241':
        if (arkConnectedTerrain(player.mapId, player.buildings, 'water').unconnected === 0) cp += 1;
        break;
      case '242':
        if (arkConnectedTerrain(player.mapId, player.buildings, 'rock').unconnected === 0) cp += 1;
        break;
      case '243':
        if ((have.herbivore ?? 0) >= 6) cp += 1;
        break;
      case '244':
        if ((have.bird ?? 0) >= 6) cp += 1;
        break;
      case '245':
        if ((have.water ?? 0) >= 6) cp += 1;
        break;
      case '246':
        if ((have.rock ?? 0) >= 6) cp += 1;
        break;
      case '247':
        if ((have.primate ?? 0) >= 6) cp += 1;
        break;
      case '251':
        cp += (have.bear ?? 0) >= 6 ? 2 : (have.bear ?? 0) >= 3 ? 1 : 0;
        break;
      case '257':
        if (arkIsFullyCovered(player.mapId, player.buildings)) appeal += 5;
        break;
      case '258':
        cp += Math.floor(arkConnectedTerrain(player.mapId, player.buildings, 'water').unconnected / 2);
        break;
      case '259':
        cp += Math.floor(arkConnectedTerrain(player.mapId, player.buildings, 'rock').unconnected / 2);
        break;
      case '260':
        cp += Math.floor(arkEmptyPlainSpaces(player.mapId, player.buildings).length / 6);
        break;
      case '264':
        cp += Math.floor(arkBonusSpacesInfo(player.mapId, player.buildings).unconnected / 2);
        break;
      default:
        break;
    }
  }
  return { cp, appeal };
}

export function arkComputeScoreBreakdown(state: Pick<ArkState, 'players'>, seat: number): ArkScoreBreakdown {
  const player = state.players[seat];
  const cpBeforeEndgame = player.conservation;
  let finalCardCp = 0;
  for (const fc of player.finalCards) {
    finalCardCp += arkEvaluateFinalCardCp(state, seat, fc);
  }
  const spEnd = arkEvaluateSponsorEndgame(player);
  const finalAppeal = Math.min(113, player.appeal + spEnd.appeal);
  const finalCp = Math.min(41, cpBeforeEndgame + finalCardCp + spEnd.cp);
  const targetAppeal = arkTargetAppeal(finalCp);
  const finalScore = arkFinalScore(finalAppeal, finalCp);
  const netCrossover = arkNetCrossover(finalAppeal, finalCp);
  const projectsSupported = player.leftTokens.filter((onMap) => !onMap).length;

  return {
    appeal: finalAppeal,
    targetAppeal,
    cpBeforeEndgame,
    finalCardCp,
    sponsorEndgameCp: spEnd.cp,
    endgameAppealBonus: spEnd.appeal,
    finalCp,
    finalScore,
    netCrossover,
    projectsSupported,
  };
}

export function arkBuildActionFeasible(
  player: PlayerLike,
  budget: number,
  built: Array<{ kind: ArkBuildingKind; size: number }>,
  upgraded: boolean,
): Array<{ kind: ArkBuildingKind; size: number; placements: string[][] }> {
  const sideI: Array<{ kind: ArkBuildingKind; size: number }> = [
    { kind: 'kiosk', size: 1 },
    { kind: 'pavilion', size: 1 },
    { kind: 'enclosure', size: 1 },
    { kind: 'enclosure', size: 2 },
    { kind: 'enclosure', size: 3 },
    { kind: 'enclosure', size: 4 },
    { kind: 'enclosure', size: 5 },
    { kind: 'petting_zoo', size: 3 },
  ];
  const kinds = upgraded
    ? [...sideI, { kind: 'reptile_house' as const, size: 5 }, { kind: 'aviary' as const, size: 5 }]
    : sideI;

  const out: Array<{ kind: ArkBuildingKind; size: number; placements: string[][] }> = [];
  for (const k of kinds) {
    if (k.size > budget) continue;
    if (built.some((b) => b.kind === k.kind && b.size === k.size)) continue;
    if (k.size * 2 > player.money) continue;
    const placements = arkLegalPlacements({
      mapId: player.mapId,
      buildings: player.buildings,
      kind: k.kind,
      size: k.size,
      build2: upgraded,
      anyTerrain: arkIgnoresTerrain(player),
    });
    if (placements.length > 0) {
      out.push({ kind: k.kind, size: k.size, placements });
    }
  }
  return out;
}

export function arkEngineerCandidates(
  player: PlayerLike,
  built: Array<{ kind: ArkBuildingKind; size: number }>,
  upgraded: boolean,
): Array<{ kind: ArkBuildingKind; size: number; placements: string[][] }> {
  if (!player.zooCards.includes(ARK_ENGINEER)) return [];
  const out: Array<{ kind: ArkBuildingKind; size: number; placements: string[][] }> = [];
  const seen = new Set<string>();
  for (const b of built) {
    if (b.kind !== 'kiosk' && b.kind !== 'pavilion' && b.kind !== 'enclosure') continue;
    const key = `${b.kind}:${b.size}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (b.size * 2 > player.money) continue;
    const placements = arkLegalPlacements({
      mapId: player.mapId,
      buildings: player.buildings,
      kind: b.kind,
      size: b.size,
      build2: upgraded,
      anyTerrain: arkIgnoresTerrain(player),
    });
    if (placements.length > 0) {
      out.push({ kind: b.kind, size: b.size, placements });
    }
  }
  return out;
}
