import type { GameEngine } from '../../engine/types.js';
import type { BotLevel, MatchParticipantResult, RoomSeat } from '../../types/common.js';
import {
  arkAnimal,
  arkBaseProjectIds,
  arkCard,
  arkCardIcons,
  arkEndgameIds,
  arkIsLargeAnimal,
  arkIsSmallAnimal,
  arkProject,
  arkSponsor,
  arkZooDeckIds,
  arkZooIcons,
} from './cards.js';
import {
  ARK_BUILDING_NAMES,
  ARK_MAP_BONUS_NAMES,
  ARK_MAP_DEFS,
  arkAdjacentBuildings,
  arkAllSpecialCovered,
  arkBuildingAdjacentTerrain,
  arkCellsAdjacentSpecial,
  arkEmptyPlainSpaces,
  arkIsFullyCovered,
  arkKioskIncome,
  arkLegalPlacements,
  arkMapHasCoveredSpecial,
  cellKey,
  hexNeighbors,
  parseCellKey,
} from './maps.js';
import {
  ARK_BREEDING_SPONSORS,
  ARK_DIVERSITY_RESEARCHER,
  ARK_IMMUNITY_SPONSOR,
  ARK_MIGRATION_RECORDING,
  ARK_OKAPI_STABLE,
  ARK_VETERINARIAN,
  ARK_WAZA_CHOICE,
  ARK_WAZA_LARGE,
  ARK_WAZA_SMALL,
  arkActiveWorkers,
  arkBuildActionFeasible,
  arkCanPlaySponsorCard,
  arkCanTakePartnerZoo,
  arkCanTakeUniversity,
  arkCardStrength,
  arkComputeScoreBreakdown,
  arkDisplayFoldersInRange,
  arkDonationCost,
  arkEngineerCandidates,
  arkHasVenom,
  arkIsPeaceful,
  arkLegalProjectSupports,
  arkMovableSpecialAnimals,
  arkPlayableAnimals,
  arkPlayableSponsors,
  arkSponsorBuildingSpots,
  arkSponsorLevel,
  arkTaskValue,
  arkWorkersNeeded,
  arkAnimalCost,
} from './rules.js';
import {
  ARK_ACTION_NAMES,
  ARK_ACTIONS,
  ARK_ALL_ADVANCED_MAPS,
  ARK_ANIMALS_TABLE,
  ARK_ANIMAL_CATEGORIES,
  ARK_BASE_PROJECTS_COUNT,
  ARK_BONUS_TILE_INFO,
  ARK_BREAK_TRACK,
  ARK_CARDS_TABLE,
  ARK_CONTINENTS,
  ARK_CONTINENT_NAMES,
  ARK_DISPLAY_SIZE,
  ARK_FULL_COVER_APPEAL,
  ARK_HAND_LIMIT,
  ARK_HAND_LIMIT_UNIVERSITY,
  ARK_MAX_APPEAL,
  ARK_MAX_CP,
  ARK_MAX_WORKERS,
  ARK_MAX_XTOKENS,
  ARK_PLACEMENT_BONUSES,
  ARK_PROJECTS_ABOVE_BOARD,
  ARK_REPUTATION_BONUS,
  ARK_REPUTATION_CAP_I,
  ARK_REPUTATION_MAX,
  ARK_SOLO_ROUNDS,
  ARK_START_MONEY,
  ARK_UNIVERSITIES,
  ARK_UNIVERSITY_INFO,
  arkAppealIncome,
  arkNetCrossover,
} from './tracks.js';
import type {
  ArkAction,
  ArkActionId,
  ArkActionToken,
  ArkBonusTileId,
  ArkBuildingKind,
  ArkConfig,
  ArkContinent,
  ArkEvent,
  ArkMapId,
  ArkMapPreset,
  ArkPendingStep,
  ArkPlacedBuilding,
  ArkPlayerState,
  ArkPublicPlayer,
  ArkState,
  ArkTurnContext,
  ArkUniversityId,
  ArkView,
} from './types.js';
import { arkChooseBotAction } from './bot.js';

const ALL_BONUS_TILES: ArkBonusTileId[] = [
  'money10',
  'xtoken3',
  'reputation2',
  'university',
  'partner_zoo',
  'enclosure3',
  'cards3',
  'multiplier',
  'sponsor',
];

const INITIAL_SLOTS: ArkActionId[] = ['animals', 'cards', 'build', 'association', 'sponsors'];

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function addEvent(
  state: ArkState,
  kind: ArkEvent['kind'],
  text: string,
  seat?: number,
): void {
  const seq = (state.events.at(-1)?.seq ?? 0) + 1;
  state.events.push({ seq, round: state.round, seat, kind, text });
  if (state.events.length > 80) state.events = state.events.slice(-80);
}

function cloneState(state: ArkState): ArkState {
  return structuredClone(state);
}

function pName(state: ArkState, seat: number): string {
  return state.players[seat]?.nickname ?? `玩家 ${seat + 1}`;
}

function handLimitOf(player: ArkPlayerState): number {
  return player.universities.includes('hand') ? ARK_HAND_LIMIT_UNIVERSITY : ARK_HAND_LIMIT;
}

function drawFromDeck(state: ArkState, rng: () => number): string | null {
  if (state.deck.length === 0) {
    if (state.discard.length === 0) return null;
    state.deck = shuffle(state.discard, rng);
    state.discard = [];
  }
  return state.deck.pop() ?? null;
}

function refillDisplay(state: ArkState, rng: () => number): void {
  const kept = state.display.filter((c): c is string => c !== null);
  while (kept.length < ARK_DISPLAY_SIZE) {
    const c = drawFromDeck(state, rng);
    if (!c) break;
    kept.push(c);
  }
  state.display = Array.from({ length: ARK_DISPLAY_SIZE }, (_, i) => kept[i] ?? null);
}

function addToHand(player: ArkPlayerState, cardId: string, publicCard: boolean): void {
  player.hand.push(cardId);
  if (publicCard && !player.publicHand.includes(cardId)) {
    player.publicHand.push(cardId);
  }
}

function takeFromDisplay(state: ArkState, folderIdx: number): string {
  const cid = state.display[folderIdx];
  if (!cid) throw new Error(`展示区文件夹 ${folderIdx + 1} 为空`);
  state.display[folderIdx] = null;
  return cid;
}

function addActionToken(
  player: ArkPlayerState,
  action: ArkActionId,
  token: ArkActionToken,
): boolean {
  const list = player.actionTokens[action] ?? [];
  if (token !== 'multiplier' && list.includes(token)) return false;
  list.push(token);
  player.actionTokens[action] = list;
  return true;
}

function removeActionToken(
  player: ArkPlayerState,
  action: ArkActionId,
  token: ArkActionToken,
): void {
  const list = player.actionTokens[action];
  if (!list) return;
  const idx = list.indexOf(token);
  if (idx !== -1) list.splice(idx, 1);
  if (list.length === 0) delete player.actionTokens[action];
}

function isInteractiveTargetAffected(state: ArkState, targetSeat: number): boolean {
  const p = state.players[targetSeat];
  return p.appeal >= 5 && !p.zooCards.includes(ARK_IMMUNITY_SPONSOR);
}

function advanceBreak(state: ArkState, actorSeat: number, steps: number): void {
  if (state.playerCount === 1 || state.breakBy !== null || steps <= 0) return;
  state.breakPos = Math.min(state.breakLimit, state.breakPos + steps);
  if (state.breakPos >= state.breakLimit) {
    state.breakBy = actorSeat;
    gainEffect(state, actorSeat, 'xtoken', 1, () => 0.5);
    addEvent(state, 'break', `${pName(state, actorSeat)} 触发中场休息（+1 枚 X 标记），本回合结束后执行休息结算`, actorSeat);
  }
}

function gainEffect(
  state: ArkState,
  seat: number,
  kind: string,
  amount: number,
  rng: () => number,
): void {
  if (amount <= 0) return;
  const p = state.players[seat];
  switch (kind) {
    case 'money':
      p.money += amount;
      break;
    case 'appeal':
      p.appeal = Math.min(ARK_MAX_APPEAL, p.appeal + amount);
      break;
    case 'xtoken':
      p.xtokens = Math.min(ARK_MAX_XTOKENS, p.xtokens + amount);
      break;
    case 'reputation': {
      for (let i = 0; i < amount; i++) {
        if (p.reputation >= ARK_REPUTATION_MAX) {
          p.appeal = Math.min(ARK_MAX_APPEAL, p.appeal + 1);
          continue;
        }
        const cap = p.upgraded.includes('cards') ? ARK_REPUTATION_MAX : ARK_REPUTATION_CAP_I;
        if (p.reputation >= cap) break;
        p.reputation += 1;
        const bonus = ARK_REPUTATION_BONUS[p.reputation];
        if (bonus) {
          gainEffect(state, seat, bonus, 1, rng);
        }
      }
      break;
    }
    case 'conservation': {
      const oldCp = p.conservation;
      p.conservation = Math.min(ARK_MAX_CP, p.conservation + amount);
      const newCp = p.conservation;
      if (oldCp < 10 && newCp >= 10 && !state.finalCardDiscarded) {
        triggerCp10DiscardBarrier(state);
      }
      if (oldCp < 8 && newCp >= 8) {
        state.stack.push({ kind: 'conservation_tile', seat, space: 8 });
      }
      if (oldCp < 5 && newCp >= 5) {
        state.stack.push({ kind: 'conservation_tile', seat, space: 5 });
      }
      if (oldCp < 2 && newCp >= 2) {
        state.stack.push({ kind: 'upgrade_or_worker', seat });
      }
      break;
    }
    case 'worker': {
      for (let i = 0; i < amount; i++) {
        if (p.workers < ARK_MAX_WORKERS) {
          p.workers += 1;
          if (p.workers === ARK_MAX_WORKERS) {
            for (const [ek, ev] of ARK_MAP_DEFS[p.mapId].lastWorker) {
              gainEffect(state, seat, ek, ev, rng);
            }
          }
        }
      }
      break;
    }
    case 'upgrade':
      for (let i = 0; i < amount; i++) {
        if (p.upgraded.length < 5) state.stack.push({ kind: 'upgrade', seat });
      }
      break;
    case 'card':
      for (let i = 0; i < amount; i++) {
        state.stack.push({ kind: 'take_card', seat });
      }
      break;
    case 'clever':
      for (let i = 0; i < amount; i++) {
        state.stack.push({ kind: 'clever', seat });
      }
      break;
    case 'enclosure':
      state.stack.push({
        kind: 'free_build',
        seat,
        kinds: [{ kind: 'enclosure', size: amount }],
      });
      break;
    case 'kiosk':
      for (let i = 0; i < amount; i++) {
        state.stack.push({
          kind: 'free_build',
          seat,
          kinds: [{ kind: 'kiosk', size: 1 }],
        });
      }
      break;
    case 'special_enclosure':
      state.stack.push({
        kind: 'free_build',
        seat,
        kinds: [
          { kind: 'reptile_house', size: 5 },
          { kind: 'aviary', size: 5 },
        ],
      });
      break;
    case 'multiplier':
      for (let i = 0; i < amount; i++) {
        state.stack.push({ kind: 'place_multiplier', seat });
      }
      break;
    case 'partner_zoo':
      state.stack.push({ kind: 'gain_partner_zoo', seat });
      break;
    case 'university':
      state.stack.push({ kind: 'gain_university', seat });
      break;
    case 'sponsor_for_money':
      state.stack.push({ kind: 'paid_sponsor', seat });
      break;
    default:
      break;
  }
}

function triggerCp10DiscardBarrier(state: ArkState): void {
  state.finalCardDiscarded = true;
  for (const p of state.players) {
    if (p.finalCards.length <= 1) p.discardedFinal = true;
  }
  if (state.players.some((p) => !p.discardedFinal && p.finalCards.length > 1)) {
    state.phase = 'cp10_discard';
    addEvent(state, 'project', '已有玩家达到 10 点保护点，所有玩家须暗中弃掉 1 张终局计分牌');
  }
}

function iconsPlayed(
  state: ArkState,
  actorSeat: number,
  addedIcons: Record<string, number>,
  beforeIcons: Record<string, number>,
  rng: () => number,
): void {
  if (Object.keys(addedIcons).length === 0) return;
  const newIcons = Object.keys(addedIcons).filter((ic) => !beforeIcons[ic]);

  const mapIconGain = (cardId: string, icon: string, effKind: string, mult: number, ownOnly: boolean) => {
    const cnt = addedIcons[icon] ?? 0;
    if (cnt <= 0) return;
    for (let offset = 0; offset < state.playerCount; offset++) {
      const owner = (actorSeat + offset) % state.playerCount;
      if (ownOnly && owner !== actorSeat) continue;
      if (state.players[owner].zooCards.includes(cardId)) {
        gainEffect(state, owner, effKind, mult * cnt, rng);
      }
    }
  };

  mapIconGain('202', 'science', 'reputation', 1, true);
  mapIconGain('204', 'science', 'conservation', 1, true);
  mapIconGain('208', 'science', 'money', 2, false);
  mapIconGain('236', 'primate', 'money', 3, false);
  mapIconGain('237', 'reptile', 'money', 3, false);
  mapIconGain('238', 'bird', 'money', 3, false);
  mapIconGain('239', 'predator', 'money', 3, false);
  mapIconGain('240', 'herbivore', 'money', 3, false);
  mapIconGain('243', 'herbivore', 'appeal', 2, true);
  mapIconGain('244', 'bird', 'appeal', 2, true);
  mapIconGain('245', 'water', 'appeal', 2, true);
  mapIconGain('246', 'rock', 'appeal', 2, true);
  mapIconGain('247', 'primate', 'appeal', 2, true);
  mapIconGain('248', 'primate', 'xtoken', 1, true);
  mapIconGain('251', 'bear', 'appeal', 2, false);

  const actor = state.players[actorSeat];

  // Free buildings / abilities triggered on own zoo icons
  const triggerOwnCount = (cardId: string, icon: string, fn: (count: number) => void) => {
    const cnt = addedIcons[icon] ?? 0;
    if (cnt > 0 && actor.zooCards.includes(cardId)) fn(cnt);
  };

  triggerOwnCount('210', 'americas', (cnt) => {
    for (let i = 0; i < cnt; i++) {
      state.stack.push({ kind: 'free_build', seat: actorSeat, kinds: [{ kind: 'kiosk', size: 1 }], sourceLabel: '美洲专家' });
    }
  });
  triggerOwnCount('211', 'europe', (cnt) => {
    for (let i = 0; i < cnt; i++) {
      state.stack.push({ kind: 'free_build', seat: actorSeat, kinds: [{ kind: 'enclosure', size: 1 }], sourceLabel: '欧洲专家' });
    }
  });
  triggerOwnCount('213', 'asia', (cnt) => {
    for (let i = 0; i < cnt; i++) {
      state.stack.push({ kind: 'free_build', seat: actorSeat, kinds: [{ kind: 'pavilion', size: 1 }], sourceLabel: '亚洲专家' });
    }
  });
  triggerOwnCount('212', 'australia', (cnt) => {
    for (let i = 0; i < cnt; i++) {
      if (actor.hand.length > 0) {
        state.stack.push({ kind: 'ab_pouch', seat: actorSeat, left: 1, cardId: '212' });
      }
    }
  });
  triggerOwnCount('214', 'africa', (cnt) => {
    for (let i = 0; i < cnt; i++) {
      state.stack.push({ kind: 'clever', seat: actorSeat });
    }
  });
  triggerOwnCount('249', 'bird', (cnt) => {
    for (let i = 0; i < cnt; i++) {
      const revealed = [drawFromDeck(state, rng), drawFromDeck(state, rng)].filter((x): x is string => x !== null);
      if (revealed.length === 1) {
        addToHand(actor, revealed[0], false);
      } else if (revealed.length > 1) {
        state.stack.push({ kind: 'ab_pick', seat: actorSeat, cards: revealed, count: 1, sourceLabel: '猫头鹰棚屋' });
      }
    }
  });
  triggerOwnCount('250', 'reptile', (cnt) => {
    for (let i = 0; i < cnt; i++) {
      if (actor.hand.length > 0) {
        state.stack.push({ kind: 'ab_sun', seat: actorSeat, left: 2, cardId: '250' });
      }
    }
  });
  triggerOwnCount('252', 'predator', (cnt) => {
    const x = arkZooIcons(actor).predator ?? 0;
    for (let i = 0; i < cnt; i++) {
      const drawn = Array.from({ length: x }, () => drawFromDeck(state, rng)).filter(
        (id): id is string => id !== null,
      );
      if (drawn.some((id) => arkCard(id).type === 'animal')) {
        state.stack.push({ kind: 'ab_hunter', seat: actorSeat, cards: drawn, sourceLabel: '斑鬣狗围场' });
      } else {
        state.discard.push(...drawn);
      }
    }
  });
  triggerOwnCount('253', 'herbivore', () => {
    const tok = Number(actor.cardTokens[ARK_OKAPI_STABLE] ?? 0);
    if (tok > 0) {
      const canOkapi = actor.hand.some(
        (c) =>
          arkCard(c).type === 'sponsor' &&
          arkCanPlaySponsorCard(actor, c) &&
          actor.money >= arkSponsorLevel(actor, c),
      );
      if (canOkapi) state.stack.push({ kind: 'okapi_stable', seat: actorSeat });
    }
  });

  if (actor.zooCards.includes('262')) {
    const explorerSet = new Set<string>([...ARK_CONTINENTS, ...ARK_ANIMAL_CATEGORIES]);
    const gainCount = newIcons.filter((ic) => explorerSet.has(ic)).length;
    if (gainCount > 0) {
      gainEffect(state, actorSeat, 'appeal', gainCount, rng);
      gainEffect(state, actorSeat, 'money', 2 * gainCount, rng);
    }
  }
}

function revealUntilCard(
  state: ArkState,
  seat: number,
  predicate: (cardId: string) => boolean,
  rng: () => number,
): string | null {
  const revealed: string[] = [];
  let found: string | null = null;
  let reshuffled = false;
  while (true) {
    if (state.deck.length === 0) {
      if (reshuffled || state.discard.length === 0) break;
      state.deck = shuffle(state.discard, rng);
      state.discard = [];
      reshuffled = true;
    }
    const cid = state.deck.pop()!;
    if (predicate(cid)) {
      found = cid;
      break;
    }
    revealed.push(cid);
  }
  state.discard.push(...revealed);
  if (found) addToHand(state.players[seat], found, true);
  return found;
}

function placeBuildingInternal(
  state: ArkState,
  seat: number,
  kind: ArkBuildingKind,
  size: number,
  cells: string[],
  rng: () => number,
  sponsorCardId?: string,
): ArkPlacedBuilding {
  const p = state.players[seat];
  const sortedCells = [...cells].sort();
  const extraSize =
    p.mapId === 'plan2' &&
    kind === 'enclosure' &&
    arkCellsAdjacentSpecial('plan2', sortedCells, 'outdoor_area')
      ? 2
      : 0;
  const building: ArkPlacedBuilding = {
    id: p.buildings.length,
    kind,
    size,
    cells: sortedCells,
    occupied: false,
    used: 0,
    extraSize,
    ...(sponsorCardId ? { sponsorCardId } : {}),
  };
  p.buildings.push(building);

  const mapDef = ARK_MAP_DEFS[p.mapId];
  const cellMap = new Map(mapDef.cells.map((c) => [cellKey(c.q, c.r), c]));

  // After-build hooks: terrain money sponsors (#241 Hydrologist, #242 Geologist)
  for (const [cid, terr] of [
    ['241', 'water'] as const,
    ['242', 'rock'] as const,
  ]) {
    if (p.zooCards.includes(cid)) {
      let adjCount = 0;
      for (const ck of sortedCells) {
        const [q, r] = parseCellKey(ck);
        if (hexNeighbors(q, r).some(([nq, nr]) => cellMap.get(cellKey(nq, nr))?.terrain === terr)) {
          adjCount += 1;
        }
      }
      gainEffect(state, seat, 'money', adjCount, rng);
    }
  }

  // Archaeologist (#221): gain border bonuses a second time
  if (p.zooCards.includes('221')) {
    for (const ck of sortedCells) {
      const [q, r] = parseCellKey(ck);
      const cell = cellMap.get(ck);
      const isBorder = hexNeighbors(q, r).some(([nq, nr]) => !cellMap.has(cellKey(nq, nr)));
      if (cell?.bonus && isBorder) {
        for (const [ek, ev] of ARK_PLACEMENT_BONUSES[cell.bonus] ?? []) {
          gainEffect(state, seat, ek, ev, rng);
        }
      }
    }
  }

  // Map 8 Hollywood Hills: covering an H reveals deck until a sponsor card
  if (p.mapId === 'plan8') {
    const hSet = new Set((mapDef.specialSpaces.H ?? []).map(([q, r]) => cellKey(q, r)));
    const hCount = sortedCells.filter((ck) => hSet.has(ck)).length;
    for (let i = 0; i < hCount; i++) {
      revealUntilCard(state, seat, (cid) => arkCard(cid).type === 'sponsor', rng);
    }
  }

  // Reptile house / Aviary immediate transfers
  if ((kind === 'reptile_house' || kind === 'aviary') && arkMovableSpecialAnimals(p, building).length > 0) {
    state.stack.push({ kind: 'move_animals', seat, buildingId: building.id });
  }

  if (kind === 'pavilion') {
    gainEffect(state, seat, 'appeal', 1, rng);
  }
  if (!p.fullCoverScored && arkIsFullyCovered(p.mapId, p.buildings)) {
    p.fullCoverScored = true;
    gainEffect(state, seat, 'appeal', ARK_FULL_COVER_APPEAL, rng);
    addEvent(state, 'build', `${pName(state, seat)} 铺满整张动物园地图（+${ARK_FULL_COVER_APPEAL} 魅力）`, seat);
  }

  // Covered hex bonuses
  for (const ck of sortedCells) {
    const bonus = cellMap.get(ck)?.bonus;
    if (bonus) {
      for (const [ek, ev] of ARK_PLACEMENT_BONUSES[bonus] ?? []) {
        gainEffect(state, seat, ek, ev, rng);
      }
    }
  }
  return building;
}

function playSponsorInternal(
  state: ArkState,
  seat: number,
  cardId: string,
  rng: () => number,
): void {
  const p = state.players[seat];
  const sp = arkSponsor(cardId);
  const iconsBefore = arkZooIcons(p);
  p.zooCards.push(cardId);

  if (cardId === '215' || cardId === '218') p.cardTokens[cardId] = 2;
  if (cardId === ARK_OKAPI_STABLE) p.cardTokens[cardId] = 3;

  iconsPlayed(state, seat, arkCardIcons(cardId), iconsBefore, rng);

  // Immediate effects
  const have = arkZooIcons(p);
  const distinctBoth =
    ARK_CONTINENTS.filter((c) => (have[c] ?? 0) > 0).length +
    ARK_ANIMAL_CATEGORIES.filter((c) => (have[c] ?? 0) > 0).length;

  switch (cardId) {
    case '201':
    case '254':
      gainEffect(state, seat, 'card', 1, rng);
      break;
    case '216':
      gainEffect(state, seat, 'worker', 1, rng);
      break;
    case '207': {
      const n = Math.floor(distinctBoth / 2);
      for (let q = 0; q < state.playerCount; q++) {
        if (q !== seat) gainEffect(state, q, 'money', 2 * n, rng);
      }
      gainEffect(state, seat, 'conservation', n, rng);
      break;
    }
    case '219': {
      let sumTerrainReqs = 0;
      for (const cid of p.zooCards) {
        const c = arkCard(cid);
        if (c.type === 'animal' || c.type === 'sponsor') {
          sumTerrainReqs += c.rock + c.water;
        }
      }
      gainEffect(state, seat, 'money', 2 * sumTerrainReqs, rng);
      break;
    }
    case '222': {
      const n = Math.min(3, have.science ?? 0);
      for (let q = 0; q < state.playerCount; q++) {
        if (q !== seat) gainEffect(state, q, 'money', 2 * n, rng);
      }
      gainEffect(state, seat, 'conservation', n, rng);
      break;
    }
    case '208':
      gainEffect(state, seat, 'appeal', have.science ?? 0, rng);
      break;
    case '227':
      state.stack.push({ kind: 'waza_kind', seat });
      break;
    case '231':
      gainEffect(state, seat, 'appeal', have.primate ?? 0, rng);
      break;
    case '232':
      gainEffect(state, seat, 'appeal', have.reptile ?? 0, rng);
      break;
    case '233':
      gainEffect(state, seat, 'appeal', have.bird ?? 0, rng);
      break;
    case '234':
      gainEffect(state, seat, 'appeal', have.predator ?? 0, rng);
      break;
    case '235':
      gainEffect(state, seat, 'appeal', have.herbivore ?? 0, rng);
      break;
    case '241':
      gainEffect(state, seat, 'appeal', have.water ?? 0, rng);
      break;
    case '242':
      gainEffect(state, seat, 'appeal', 3 * Math.floor((have.rock ?? 0) / 2), rng);
      break;
    case '258':
      gainEffect(state, seat, 'appeal', arkAdjacentTerrainCount(p, 'water'), rng);
      break;
    case '259':
      gainEffect(state, seat, 'appeal', arkAdjacentTerrainCount(p, 'rock'), rng);
      break;
    case '260':
      gainEffect(
        state,
        seat,
        'appeal',
        arkEmptyBorderConnectedCount(p),
        rng,
      );
      break;
    case '262':
      gainEffect(state, seat, 'money', 2 * distinctBoth, rng);
      break;
    case '263':
      state.stack.push({ kind: 'free_build', seat, kinds: [{ kind: 'enclosure', size: 5 }], sourceLabel: '大型动物计划' });
      break;
    case '264':
      gainEffect(state, seat, 'appeal', arkUncoveredBonusConnectedCount(p), rng);
      break;
    default:
      break;
  }

  gainEffect(state, seat, 'reputation', sp.reputation, rng);
  gainEffect(state, seat, 'conservation', sp.conservation, rng);
  gainEffect(state, seat, 'appeal', sp.appeal, rng);

  if (sp.building) {
    state.stack.push({ kind: 'sponsor_building', seat, cardId });
  }
}

function arkAdjacentTerrainCount(p: ArkPlayerState, terr: 'rock' | 'water'): number {
  const owner = new Set(p.buildings.flatMap((b) => b.cells));
  return ARK_MAP_DEFS[p.mapId].cells.filter(
    (c) =>
      c.terrain === terr &&
      hexNeighbors(c.q, c.r).some(([nq, nr]) => owner.has(cellKey(nq, nr))),
  ).length;
}

function arkEmptyBorderConnectedCount(p: ArkPlayerState): number {
  const owner = new Set(p.buildings.flatMap((b) => b.cells));
  const mapDef = ARK_MAP_DEFS[p.mapId];
  const cellSet = new Set(mapDef.cells.map((c) => cellKey(c.q, c.r)));
  return arkEmptyPlainSpaces(p.mapId, p.buildings).filter((c) => {
    const isBorder = hexNeighbors(c.q, c.r).some(([nq, nr]) => !cellSet.has(cellKey(nq, nr)));
    return (
      isBorder &&
      hexNeighbors(c.q, c.r).some(([nq, nr]) => owner.has(cellKey(nq, nr)))
    );
  }).length;
}

function arkUncoveredBonusConnectedCount(p: ArkPlayerState): number {
  const owner = new Set(p.buildings.flatMap((b) => b.cells));
  return arkEmptyPlainSpaces(p.mapId, p.buildings).filter(
    (c) =>
      Boolean(c.bonus) &&
      hexNeighbors(c.q, c.r).some(([nq, nr]) => owner.has(cellKey(nq, nr))),
  ).length;
}

function resolveAnimalAbilities(
  state: ArkState,
  seat: number,
  cardId: string,
  rng: () => number,
): void {
  const a = arkAnimal(cardId);
  const p = state.players[seat];
  const peaceful = arkIsPeaceful(state);
  const queueAfter = (step: ArkPendingStep) => {
    if (state.turn) state.turn.after.push(step);
    else state.stack.push(step);
  };

  for (const ab of a.abilities) {
    const kw = ab.keyword;
    const val = ab.value;
    if (kw === 'FLOCK_ANIMAL') continue;

    if (kw === 'SPRINT' && typeof val === 'number') {
      for (let i = 0; i < val; i++) {
        const c = drawFromDeck(state, rng);
        if (c) addToHand(p, c, false);
      }
    } else if (kw === 'JUMPING' && typeof val === 'number') {
      advanceBreak(state, seat, val);
      gainEffect(state, seat, 'money', val, rng);
    } else if (kw === 'INVENTIVE') {
      gainEffect(state, seat, 'xtoken', 1, rng);
    } else if (kw === 'INVENTIVE_BEAR') {
      const bears = state.players.reduce((s, pl) => s + (arkZooIcons(pl).bear ?? 0), 0);
      gainEffect(state, seat, 'xtoken', Math.min(3, bears), rng);
    } else if (kw === 'INVENTIVE_PRIMARY') {
      const pr = arkZooIcons(p).primate ?? 0;
      gainEffect(state, seat, 'xtoken', pr >= 5 ? 3 : pr >= 3 ? 2 : pr >= 1 ? 1 : 0, rng);
    } else if (kw === 'PACK') {
      gainEffect(state, seat, 'appeal', arkZooIcons(p).predator ?? 0, rng);
    } else if (kw === 'PETTING_ZOO_ANIMAL') {
      gainEffect(state, seat, 'appeal', 3 * (arkZooIcons(p).pet ?? 0), rng);
    } else if (kw === 'ICONIC_ANIMAL' && typeof val === 'string') {
      const icon = val.toLowerCase();
      const total = state.players.reduce((s, pl) => s + (arkZooIcons(pl)[icon] ?? 0), 0);
      gainEffect(state, seat, 'appeal', Math.min(8, total), rng);
    } else if (kw === 'FULL_THROATED') {
      gainEffect(state, seat, 'worker', 1, rng);
    } else if (kw === 'PERCEPTION_4') {
      const revealed = Array.from({ length: 4 }, () => drawFromDeck(state, rng)).filter(
        (c): c is string => c !== null,
      );
      if (revealed.length <= 2) {
        revealed.forEach((c) => addToHand(p, c, false));
      } else {
        state.stack.push({ kind: 'ab_pick', seat, cards: revealed, count: 2, sourceLabel: a.name });
      }
    } else if (kw === 'SCAVENGING' && typeof val === 'number') {
      state.discard = shuffle(state.discard, rng);
      const taken: string[] = [];
      for (let i = 0; i < val && state.discard.length > 0; i++) {
        taken.push(state.discard.pop()!);
      }
      if (taken.length === 1) addToHand(p, taken[0], false);
      else if (taken.length > 1) {
        state.stack.push({ kind: 'ab_pick', seat, cards: taken, count: 1, sourceLabel: `${a.name}（食腐）` });
      }
    } else if (kw === 'HUNTER' && typeof val === 'number') {
      const drawn = Array.from({ length: val }, () => drawFromDeck(state, rng)).filter(
        (c): c is string => c !== null,
      );
      if (drawn.some((c) => arkCard(c).type === 'animal')) {
        state.stack.push({ kind: 'ab_hunter', seat, cards: drawn, sourceLabel: `${a.name}（狩猎）` });
      } else {
        state.discard.push(...drawn);
      }
    } else if (kw === 'SNAPPING_1') {
      if (state.display.some(Boolean)) {
        state.stack.push({ kind: 'ab_snap', seat, left: 1, canReplenish: false, replenishBetween: false });
      }
    } else if (kw === 'SNAPPING_2') {
      if (state.display.some(Boolean)) {
        state.stack.push({ kind: 'ab_snap', seat, left: 2, canReplenish: false, replenishBetween: true });
      }
    } else if (kw === 'SPONSOR_MAGNET') {
      for (let i = 0; i < state.display.length; i++) {
        const cid = state.display[i];
        if (cid && arkCard(cid).type === 'sponsor') {
          addToHand(p, takeFromDisplay(state, i), true);
        }
      }
    } else if (kw === 'SUN_BATHING' && typeof val === 'number') {
      if (p.hand.length > 0 && val > 0) {
        state.stack.push({ kind: 'ab_sun', seat, left: val, cardId });
      }
    } else if (kw === 'DIGGING' && typeof val === 'number') {
      if (val > 0) state.stack.push({ kind: 'ab_dig', seat, left: val });
    } else if (kw === 'POUCH' && typeof val === 'number') {
      if (p.hand.length > 0 && val > 0) {
        state.stack.push({ kind: 'ab_pouch', seat, left: val, cardId });
      }
    } else if (kw === 'POSTURING') {
      const count = typeof val === 'number' && val > 0 ? val : 1;
      for (let i = 0; i < count; i++) {
        state.stack.push({
          kind: 'free_build',
          seat,
          kinds: [
            { kind: 'kiosk', size: 1 },
            { kind: 'pavilion', size: 1 },
          ],
          sourceLabel: `${a.name}（炫耀）`,
        });
      }
    } else if (kw === 'PEACOCKING') {
      state.stack.push({
        kind: 'free_build',
        seat,
        kinds: [{ kind: 'aviary', size: 5 }],
        sourceLabel: `${a.name}（开屏）`,
      });
    } else if (kw === 'RESISTANCE') {
      const drawn: string[] = [];
      for (let i = 0; i < 2 && state.finalDeck.length > 0; i++) {
        drawn.push(state.finalDeck.pop()!);
      }
      if (drawn.length === 1) p.finalCards.push(drawn[0]);
      else if (drawn.length > 1) state.stack.push({ kind: 'ab_resist', seat, cards: drawn });
    } else if (kw === 'ASSERTION') {
      if (state.baseProjectDeck.length > 0) {
        state.stack.push({ kind: 'ab_project', seat, only: null });
      }
    } else if (kw === 'DOMINANCE') {
      if (state.baseProjectDeck.includes('108')) {
        state.stack.push({ kind: 'ab_project', seat, only: ['108'] });
      }
    } else if (kw === 'CLEVER') {
      queueAfter({ kind: 'clever', seat });
    } else if (kw.startsWith('BOOST_')) {
      const map: Record<string, ArkActionId> = {
        BOOST_ANIMAL: 'animals',
        BOOST_ASSOCIATION: 'association',
        BOOST_BUILDING: 'build',
        BOOST_CARD: 'cards',
        BOOST_SPONSORS: 'sponsors',
      };
      queueAfter({ kind: 'ab_boost', seat, action: map[kw] });
    } else if (kw.startsWith('MULTIPLIER_')) {
      const map: Record<string, ArkActionId> = {
        MULTIPLIER_ASSOCIATION: 'association',
        MULTIPLIER_BUILDING: 'build',
        MULTIPLIER_CARD: 'cards',
        MULTIPLIER_SPONSORS: 'sponsors',
      };
      addActionToken(p, map[kw], 'multiplier');
    } else if (kw.startsWith('ACTION_')) {
      const map: Record<string, ArkActionId> = {
        ACTION_ASSOCIATION: 'association',
        ACTION_BUILDING: 'build',
        ACTION_CARDS: 'cards',
        ACTION_SPONSORS: 'sponsors',
      };
      queueAfter({
        kind: 'extra_action',
        seat,
        actions: [map[kw]],
        optional: true,
        owner: seat,
        label: `额外行动：${ARK_ACTION_NAMES[map[kw]]}`,
      });
    } else if (kw === 'DETERMINATION') {
      queueAfter({
        kind: 'extra_action',
        seat,
        actions: [...ARK_ACTIONS],
        optional: false,
        owner: seat,
        label: '决心：执行 1 次额外主行动',
      });
    } else if (kw === 'VENOM') {
      const amt = typeof val === 'number' && val > 0 ? val : 1;
      if (peaceful) {
        gainEffect(state, seat, 'xtoken', amt, rng);
      } else {
        for (let q = 0; q < state.playerCount; q++) {
          if (q === seat || state.players[q].appeal <= p.appeal || !isInteractiveTargetAffected(state, q)) {
            continue;
          }
          let left = amt;
          for (const act of state.players[q].slots) {
            if (left <= 0) break;
            if (addActionToken(state.players[q], act, 'venom')) left -= 1;
          }
        }
      }
    } else if (kw === 'CONSTRICTION') {
      if (peaceful) {
        gainEffect(state, seat, 'xtoken', 2, rng);
      } else {
        for (let q = 0; q < state.playerCount; q++) {
          if (q === seat || !isInteractiveTargetAffected(state, q)) continue;
          const victim = state.players[q];
          let left =
            (victim.appeal > p.appeal ? 1 : 0) +
            (victim.conservation > p.conservation ? 1 : 0);
          for (const act of [...victim.slots].reverse()) {
            if (left <= 0) break;
            if (addActionToken(victim, act, 'constriction')) left -= 1;
          }
        }
      }
    } else if (kw === 'HYPNOSIS') {
      const reach = typeof val === 'number' && val > 0 ? val : 3;
      if (peaceful) {
        gainEffect(state, seat, 'appeal', reach >= 4 ? 3 : 2, rng);
      } else {
        const top = Math.max(...state.players.map((pl) => pl.appeal));
        const targets = state.players
          .filter((pl) => pl.appeal === top && pl.seatIndex !== seat && isInteractiveTargetAffected(state, pl.seatIndex))
          .map((pl) => pl.seatIndex);
        if (targets.length === 1) {
          queueAfter({
            kind: 'extra_action',
            seat,
            actions: state.players[targets[0]].slots.slice(0, reach),
            optional: true,
            owner: targets[0],
            label: `催眠：借用 ${pName(state, targets[0])} 的行动牌`,
          });
        } else if (targets.length > 1) {
          state.stack.push({ kind: 'ab_hypnosis_pick', seat, candidates: targets, reach });
        }
      }
    } else if (kw === 'PILFERING_1' || kw === 'PILFERING_2') {
      if (peaceful) {
        gainEffect(state, seat, 'money', 5, rng);
        if (kw === 'PILFERING_2') {
          const c = drawFromDeck(state, rng);
          if (c) addToHand(p, c, false);
        }
      } else {
        const triggerPilfer = (stat: 'appeal' | 'conservation', minimum: number) => {
          const top = Math.max(...state.players.map((pl) => pl[stat]));
          if (top < minimum) return;
          const targets = state.players
            .filter((pl) => pl[stat] === top && pl.seatIndex !== seat && isInteractiveTargetAffected(state, pl.seatIndex))
            .map((pl) => pl.seatIndex);
          if (targets.length === 1) {
            state.stack.push({ kind: 'ab_pilfer', seat: targets[0], thief: seat });
          } else if (targets.length > 1) {
            state.stack.push({ kind: 'ab_pilfer_pick', seat, candidates: targets });
          }
        };
        if (kw === 'PILFERING_2') {
          triggerPilfer('conservation', 1);
          triggerPilfer('appeal', 0);
        } else {
          triggerPilfer('appeal', 0);
        }
      }
    }
  }
}

function releaseAnimalInternal(state: ArkState, seat: number, cardId: string): void {
  const p = state.players[seat];
  const idx = p.zooCards.indexOf(cardId);
  if (idx !== -1) p.zooCards.splice(idx, 1);
  const h = p.housing[cardId];
  delete p.housing[cardId];
  const a = arkAnimal(cardId);
  p.appeal = Math.max(0, p.appeal - a.appeal);
  if (h) {
    const b = p.buildings.find((bld) => bld.id === h.buildingId);
    if (b) {
      if (b.kind === 'enclosure') {
        b.occupied = Object.values(p.housing).some((other) => other.buildingId === b.id);
      } else {
        b.used = Math.max(0, b.used - h.spaces);
      }
    }
  }
  p.releasedCount += 1;
  state.discard.push(cardId);
}

function takePartnerZooInternal(
  state: ArkState,
  seat: number,
  continent: ArkContinent,
  rng: () => number,
): void {
  const p = state.players[seat];
  const slot = p.partnerZoos.length;
  const before = arkZooIcons(p);
  p.partnerZoos.push(continent);
  state.partnerZoosAvailable = state.partnerZoosAvailable.filter((c) => c !== continent);
  iconsPlayed(state, seat, { [continent]: 1 }, before, rng);
  for (const [ek, ev] of ARK_MAP_DEFS[p.mapId].partnerZooSlots[slot] ?? []) {
    gainEffect(state, seat, ek, ev, rng);
  }
}

function takeUniversityInternal(
  state: ArkState,
  seat: number,
  uni: ArkUniversityId,
  rng: () => number,
): void {
  const p = state.players[seat];
  const slot = p.universities.length;
  const before = arkZooIcons(p);
  p.universities.push(uni);
  state.universitiesAvailable = state.universitiesAvailable.filter((u) => u !== uni);
  const sci = uni === 'science2' ? 2 : uni === 'science_rep' ? 1 : 0;
  if (sci > 0) iconsPlayed(state, seat, { science: sci }, before, rng);
  for (const [ek, ev] of ARK_MAP_DEFS[p.mapId].universitySlots[slot] ?? []) {
    gainEffect(state, seat, ek, ev, rng);
  }
  const rep = uni === 'hand' ? 1 : uni === 'science_rep' ? 2 : 0;
  if (rep > 0) gainEffect(state, seat, 'reputation', rep, rng);
}

function checkGameEndTrigger(state: ArkState, duringBreak: boolean): void {
  if (state.endBy !== null) return;
  if (state.playerCount === 1) return; // Solo ends strictly after turn 27
  const candidates = duringBreak ? state.players : [state.players[state.currentSeat]];
  const triggered = candidates.find((p) => arkNetCrossover(p.appeal, p.conservation) >= 0);
  if (triggered) {
    state.endBy = triggered.seatIndex;
    state.finalTurns = duringBreak ? state.playerCount : state.playerCount - 1;
    addEvent(
      state,
      'end_trigger',
      `${triggered.nickname} 率先使魅力轨与保护轨交汇，触发最后一轮`,
      triggered.seatIndex,
    );
  }
}

function runFinalScoringAndFinish(state: ArkState, rng: () => number): void {
  // Barrier first if nobody ever reached 10 CP
  if (!state.finalCardDiscarded && state.players.some((p) => p.finalCards.length > 1)) {
    state.stack.push({ kind: 'final_scoring', seat: state.currentSeat, phase: 1 });
    triggerCp10DiscardBarrier(state);
    return;
  }

  // Evaluate final scores
  const breakdowns = state.players.map((_, s) => arkComputeScoreBreakdown(state, s));
  for (let s = 0; s < state.playerCount; s++) {
    const p = state.players[s];
    const bd = breakdowns[s];
    p.appeal = bd.appeal;
    p.conservation = bd.finalCp;
    p.stats.score = bd.finalScore;
    p.stats.appeal = bd.appeal;
    p.stats.cp = bd.finalCp;
    p.stats.animals = p.zooCards.filter((id) => arkCard(id).type === 'animal').length + p.releasedCount;
    p.stats.sponsors = p.zooCards.filter((id) => arkCard(id).type === 'sponsor').length;
    p.stats.projects = bd.projectsSupported;
    p.stats.buildings = p.buildings.length;
  }

  // Determine winner (higher finalScore, tie-break by conservation projects supported, then finalCp, then money)
  const ranked = [...state.players].sort((a, b) => {
    if (b.stats.score !== a.stats.score) return b.stats.score - a.stats.score;
    if (b.stats.projects !== a.stats.projects) return b.stats.projects - a.stats.projects;
    if (b.stats.cp !== a.stats.cp) return b.stats.cp - a.stats.cp;
    return b.money - a.money;
  });
  state.winnerSeatIndex = ranked[0]?.seatIndex ?? 0;
  for (const p of state.players) {
    p.stats.won = p.seatIndex === state.winnerSeatIndex ? 1 : 0;
  }
  state.phase = 'finished';
  state.stack = [];
  addEvent(
    state,
    'finish',
    `${pName(state, state.winnerSeatIndex)} 以 ${state.players[state.winnerSeatIndex].stats.score} 分获胜`,
    state.winnerSeatIndex,
  );
  void rng;
}

function advanceTurnContext(state: ArkState, prev: ArkActionId): void {
  void prev;
}

function settleState(state: ArkState, rng: () => number): void {
  if (
    state.phase === 'opening_draft' ||
    state.phase === 'break_discard' ||
    state.phase === 'cp10_discard' ||
    state.phase === 'finished'
  ) {
    return;
  }

  while (state.phase === 'playing') {
    const top = state.stack.at(-1);
    if (!top) {
      runFinalScoringAndFinish(state, rng);
      return;
    }

    // Handle auto frames
    if (top.kind === 'turn_end') {
      const p = state.players[top.seat];
      if (top.phase === 0) {
        const ctx = state.turn;
        if (ctx && p.actionTokens[ctx.action]?.includes('multiplier')) {
          removeActionToken(p, ctx.action, 'multiplier');
          state.stack.push({ kind: 'multiplier_repeat', seat: top.seat });
          return;
        }
        top.phase = 1;
        if (ctx) {
          const idx = p.slots.indexOf(ctx.action);
          if (idx !== -1) {
            p.slots.splice(idx, 1);
            p.slots.unshift(ctx.action);
          }
          for (let i = ctx.after.length - 1; i >= 0; i--) {
            state.stack.push(ctx.after[i]);
          }
          ctx.after = [];
        }
        continue;
      }

      // phase === 1: all after-action steps finished
      state.stack.pop();
      refillDisplay(state, rng);
      state.turn = null;
      checkGameEndTrigger(state, false);

      if (state.playerCount === 1) {
        state.soloTurnsLeft = Math.max(0, state.soloTurnsLeft - 1);
        state.soloRoundTurnsLeft = Math.max(0, state.soloRoundTurnsLeft - 1);
        if (state.soloTurnsLeft <= 0) {
          state.stack.push({ kind: 'final_scoring', seat: 0, phase: 0 });
          continue;
        }
        if (state.soloRoundTurnsLeft === 0 && state.round < ARK_SOLO_ROUNDS.length) {
          // Solo Break between rounds: pay donation cost slot automatically, then run Break
          state.donations += 1;
          state.round += 1;
          state.soloRoundTurnsLeft = ARK_SOLO_ROUNDS[state.round - 1];
          state.stack.push({ kind: 'turn', seat: 0 });
          state.stack.push({ kind: 'break', initiator: 0, phase: 0, order: [] });
          continue;
        }
        state.stack.push({ kind: 'turn', seat: 0 });
        continue;
      }

      // Next turn for 2-4p
      if (state.finalTurns !== null) {
        if (state.finalTurns <= 0) {
          state.stack.push({ kind: 'final_scoring', seat: state.currentSeat, phase: 0 });
          if (state.breakBy !== null) {
            state.stack.push({ kind: 'break', initiator: state.breakBy, phase: 0, order: [] });
          }
          continue;
        }
        state.finalTurns -= 1;
      }
      state.currentSeat = (state.currentSeat + 1) % state.playerCount;
      state.harborUsedThisTurn = false;
      state.turnCount += 1;
      state.stack.push({ kind: 'turn', seat: state.currentSeat });
      if (state.breakBy !== null) {
        state.stack.push({ kind: 'break', initiator: state.breakBy, phase: 0, order: [] });
      }
      continue;
    }

    if (top.kind === 'extra_end') {
      if (top.phase === 0) {
        top.phase = 1;
        const ctx = state.turn;
        if (ctx) {
          const ownerSlots = state.players[top.owner].slots;
          const idx = ownerSlots.indexOf(ctx.action);
          if (idx !== -1) {
            ownerSlots.splice(idx, 1);
            ownerSlots.unshift(ctx.action);
          }
          for (let i = ctx.after.length - 1; i >= 0; i--) {
            state.stack.push(ctx.after[i]);
          }
          ctx.after = [];
        }
        continue;
      }
      state.stack.pop();
      state.turn = state.turnStack.pop() ?? null;
      continue;
    }

    if (top.kind === 'break') {
      if (top.phase === 0) {
        top.phase = 1;
        const needDiscard = state.players.some((p) => p.hand.length > handLimitOf(p));
        if (needDiscard) {
          state.phase = 'break_discard';
          addEvent(state, 'break', '中场休息开始：超出牌限的玩家须弃牌至手牌上限');
          return;
        }
      }
      if (top.phase === 1) {
        top.phase = 2;
        for (const p of state.players) {
          p.workersOut = {};
          p.actionTokens = {};
        }
        state.partnerZoosAvailable = [...ARK_CONTINENTS];
        state.universitiesAvailable = [...ARK_UNIVERSITIES];
        for (const idx of [0, 1]) {
          const dropped = state.display[idx];
          if (dropped) {
            state.discard.push(dropped);
            state.display[idx] = null;
          }
        }
        refillDisplay(state, rng);
        if (state.playerCount > 1) state.round += 1;
        top.order = Array.from({ length: state.playerCount }, (_, i) => (top.initiator + i) % state.playerCount);
      }
      if (top.phase === 2) {
        if (top.order.length === 0) {
          top.phase = 3;
        } else {
          const seat = top.order.shift()!;
          const p = state.players[seat];
          const kioskMoney = arkKioskIncome(p.buildings);
          const baseIncome = arkAppealIncome(p.appeal) + kioskMoney;
          gainEffect(state, seat, 'money', baseIncome, rng);

          // Left-edge repeating tokens
          const mapDef = ARK_MAP_DEFS[p.mapId];
          p.leftTokens.forEach((onBoard, idx) => {
            const tok = mapDef.tokens[idx];
            if (!onBoard && tok?.repeats) {
              for (const [ek, ev] of tok.effects) gainEffect(state, seat, ek, ev, rng);
            }
          });

          // Sponsor break incomes
          const have = arkZooIcons(p);
          for (const cid of [...p.zooCards].reverse()) {
            if (cid === '201') gainEffect(state, seat, 'card', 1, rng);
            else if (cid === '206') gainEffect(state, seat, 'conservation', 1, rng);
            else if (cid === '209') gainEffect(state, seat, 'xtoken', 1, rng);
            else if (cid === '220') gainEffect(state, seat, 'money', 3, rng);
            else if (cid === '257') {
              const ent = p.buildings.find((b) => b.sponsorCardId === '257');
              if (ent) {
                const adjPaid = arkAdjacentBuildings(p.buildings, ent).filter(
                  (b) => !(b.kind === 'enclosure' && !b.occupied),
                ).length;
                gainEffect(state, seat, 'money', 2 * adjPaid, rng);
              }
            } else {
              const catMap: Record<string, string> = {
                '231': 'primate',
                '232': 'reptile',
                '233': 'bird',
                '234': 'predator',
                '235': 'herbivore',
              };
              const ic = catMap[cid];
              if (ic) {
                const cnt = have[ic] ?? 0;
                const bonus = cnt >= 5 ? 9 : cnt >= 3 ? 6 : cnt >= 1 ? 3 : 0;
                if (bonus > 0) gainEffect(state, seat, 'money', bonus, rng);
              }
            }
          }

          // Map break income rules: plan5 park restaurant, plan7 ice cream parlors
          if (p.mapId === 'plan5') {
            const rest = mapDef.specialSpaces.park_restaurant ?? [];
            const ownerSet = new Set(p.buildings.flatMap((b) => b.cells));
            const cellSet = new Set(mapDef.cells.map((c) => cellKey(c.q, c.r)));
            let n = 0;
            for (const [rq, rr] of rest) {
              for (const [nq, nr] of hexNeighbors(rq, rr)) {
                const nk = cellKey(nq, nr);
                if (cellSet.has(nk) && ownerSet.has(nk)) n += 1;
              }
            }
            gainEffect(state, seat, 'money', n, rng);
          }
          if (p.mapId === 'plan7' && arkAllSpecialCovered('plan7', p.buildings, 'kiosk_bonus')) {
            gainEffect(state, seat, 'money', p.buildings.filter((b) => b.kind === 'kiosk').length, rng);
          }
          continue; // re-enter loop so any card/bonus choices pushed during income resolve before next player!
        }
      }
      if (top.phase === 3) {
        state.stack.pop();
        state.breakPos = 0;
        state.breakBy = null;
        checkGameEndTrigger(state, true);
        addEvent(state, 'break', '中场休息结束，各自领取收入并重置协会事务员与展示区');
        continue;
      }
    }

    if (top.kind === 'final_scoring') {
      if (top.phase === 0) {
        top.phase = 1;
        if (!state.finalCardDiscarded && state.players.some((p) => p.finalCards.length > 1)) {
          triggerCp10DiscardBarrier(state);
          return;
        }
      }
      state.stack.pop();
      runFinalScoringAndFinish(state, rng);
      return;
    }

    // Choice frames: if 0 legal actions remain, auto-pop so deadlocks are mathematically impossible
    // (Discarding at the harbor is a side action: it is always on offer and never resolves the frame itself.)
    const legal = getLegalActionsForStep(state, top);
    if (legal.every((a) => a.type === 'harbor_discard')) {
      state.stack.pop();
      continue;
    }
    return;
  }
}

/** The state as it will be once venom has been paid: what is left decides whether an action is possible. */
function afterPaying(state: ArkState, seat: number, cost: number): ArkState {
  if (cost === 0) return state;
  return { ...state, players: state.players.map((q, i) => (i === seat ? { ...q, money: Math.max(0, q.money - cost) } : q)) };
}

function getActionFeasibility(state: ArkState, seat: number, action: ArkActionId, strength: number): boolean {
  const p = state.players[seat];
  if (strength < 1) return false;
  switch (action) {
    case 'cards':
      return true;
    case 'sponsors':
      return true;
    case 'build': {
      const upgraded =
        state.turn?.borrowed?.action === 'build'
          ? state.turn.borrowed.upgraded
          : p.upgraded.includes('build');
      return arkBuildActionFeasible(p, strength, [], upgraded).length > 0;
    }
    case 'animals': {
      const upgraded =
        state.turn?.borrowed?.action === 'animals'
          ? state.turn.borrowed.upgraded
          : p.upgraded.includes('animals');
      const count = ARK_ANIMALS_TABLE[upgraded ? 'II' : 'I'][Math.min(strength, 5) - 1];
      if (count <= 0) return false;
      return arkPlayableAnimals({ state, player: p, hand: p.hand, allowDisplay: upgraded }).length > 0;
    }
    case 'association': {
      const side2 =
        state.turn?.borrowed?.action === 'association'
          ? state.turn.borrowed.upgraded
          : p.upgraded.includes('association');
      return associationHasAnyTask(state, seat, strength, [], side2);
    }
  }
}

function associationHasAnyTask(
  state: ArkState,
  seat: number,
  remaining: number,
  used: Array<'reputation' | 'partner_zoo' | 'university' | 'project'>,
  side2: boolean,
): boolean {
  const p = state.players[seat];
  if (!used.includes('reputation') && arkTaskValue(p, 'reputation') <= remaining && arkWorkersNeeded(p, 'reputation') !== null) {
    return true;
  }
  if (!used.includes('partner_zoo') && arkTaskValue(p, 'partner_zoo') <= remaining && arkWorkersNeeded(p, 'partner_zoo') !== null) {
    if (ARK_CONTINENTS.some((c) => arkCanTakePartnerZoo(state, p, c))) return true;
  }
  if (!used.includes('university') && arkTaskValue(p, 'university') <= remaining && arkWorkersNeeded(p, 'university') !== null) {
    if (ARK_UNIVERSITIES.some((u) => arkCanTakeUniversity(state, p, u))) return true;
  }
  if (!used.includes('project') && arkTaskValue(p, 'project') <= remaining && arkWorkersNeeded(p, 'project') !== null) {
    if (arkLegalProjectSupports({ state, player: p, hand: p.hand, side2 }).length > 0) return true;
  }
  return false;
}

function getStepSeat(step: ArkPendingStep): number {
  return 'seat' in step ? step.seat : step.initiator;
}

function getLegalActionsForStep(state: ArkState, step: ArkPendingStep): ArkAction[] {
  if (!('seat' in step)) return [];
  const seat = step.seat;
  const p = state.players[seat];
  const out: ArkAction[] = [];

  // Map 4 Commercial Harbor extra action
  if (
    state.phase === 'playing' &&
    p.seatIndex === state.currentSeat &&
    !state.harborUsedThisTurn &&
    p.mapId === 'plan4' &&
    arkMapHasCoveredSpecial('plan4', p.buildings, 'harbor_connecting_building_space') &&
    step.kind !== 'discard_hand' &&
    step.kind !== 'ab_sun' &&
    step.kind !== 'ab_pouch' &&
    step.kind !== 'act_animals' &&
    step.kind !== 'act_sponsors' &&
    step.kind !== 'act_association'
  ) {
    const seenH = new Set<string>();
    for (const cid of p.hand) {
      if (seenH.has(cid)) continue;
      seenH.add(cid);
      out.push({ type: 'harbor_discard', cardId: cid });
    }
  }

  switch (step.kind) {
    case 'turn': {
      const poisoned = arkHasVenom(p);
      let addedPlay = false;
      for (const act of p.slots) {
        const vCost = poisoned && !p.actionTokens[act]?.includes('venom') ? 2 : 0;
        if (p.money >= vCost) {
          const base = arkCardStrength(p, act);
          const paid = afterPaying(state, seat, vCost);
          for (let x = 0; x <= p.xtokens; x++) {
            if (getActionFeasibility(paid, seat, act, base + x)) {
              out.push({ type: 'play_action', action: act, xTokens: x });
              addedPlay = true;
            }
          }
        }
        if (p.xtokens < ARK_MAX_XTOKENS && p.money >= vCost) {
          out.push({ type: 'play_action', action: act, xTokens: 0, asXToken: true });
        }
      }
      // Fallback if player cannot pay Venom money: allow actions waiving Venom money or X-token
      if (!addedPlay && poisoned) {
        for (const act of p.slots) {
          const base = arkCardStrength(p, act);
          const vCost = p.actionTokens[act]?.includes('venom') ? 0 : 2;
          if (getActionFeasibility(afterPaying(state, seat, vCost), seat, act, base)) {
            out.push({ type: 'play_action', action: act, xTokens: 0 });
          }
          if (p.xtokens < ARK_MAX_XTOKENS) {
            out.push({ type: 'play_action', action: act, xTokens: 0, asXToken: true });
          }
        }
      }
      break;
    }
    case 'act_cards': {
      if (state.deck.length > 0 || state.discard.length > 0) {
        out.push({ type: 'cards_draw_deck' });
      }
      if (step.upgraded) {
        for (const i of arkDisplayFoldersInRange(state, p)) {
          out.push({ type: 'cards_take_display', folderIndex: i });
        }
      }
      if (step.maySnap && step.drawn === 0) {
        for (let i = 0; i < state.display.length; i++) {
          if (state.display[i] !== null) {
            out.push({ type: 'cards_take_display', folderIndex: i, snap: true });
          }
        }
      }
      if (out.length === 0) out.push({ type: 'cards_skip' });
      break;
    }
    case 'act_build': {
      if (!step.normalDone) {
        for (const cand of arkBuildActionFeasible(p, step.budget, step.built, step.upgraded)) {
          for (const cells of cand.placements) {
            out.push({ type: 'build_place', kind: cand.kind, size: cand.size, cells });
          }
        }
      }
      if (!step.engineerUsed) {
        for (const cand of arkEngineerCandidates(p, step.built, step.upgraded)) {
          for (const cells of cand.placements) {
            out.push({ type: 'build_place', kind: cand.kind, size: cand.size, cells, asEngineer: true });
          }
        }
      }
      if (step.built.length > 0 || out.length === 0) {
        out.push({ type: 'build_done' });
      }
      break;
    }
    case 'act_animals': {
      if (step.phase === 'take') {
        for (const idx of arkDisplayFoldersInRange(state, p)) {
          const cid = state.display[idx];
          if (cid && arkCard(cid).type === 'animal' && arkIsSmallAnimal(cid)) {
            out.push({ type: 'animals_take_small', displayIndex: idx });
          }
        }
        if (out.length === 0) out.push({ type: 'animals_done' });
        break;
      }
      const upgraded =
        state.turn?.borrowed?.action === 'animals'
          ? state.turn.borrowed.upgraded
          : p.upgraded.includes('animals');
      const plays = arkPlayableAnimals({
        state,
        player: p,
        hand: p.hand,
        allowDisplay: upgraded && step.phase === 'play',
        smallOnly: step.phase === 'bonus',
      });
      for (const pl of plays) {
        out.push({
          type: 'play_animal',
          cardId: pl.cardId,
          buildingId: pl.buildingId,
          ...(pl.displayIndex !== undefined ? { displayIndex: pl.displayIndex } : {}),
        });
      }
      if (step.played > 0 || step.phase === 'bonus' || out.length === 0) {
        out.push({ type: 'animals_done' });
      }
      break;
    }
    case 'act_association': {
      if (!step.used.includes('reputation') && arkTaskValue(p, 'reputation') <= step.remaining && arkWorkersNeeded(p, 'reputation') !== null) {
        out.push({ type: 'assoc_reputation' });
      }
      if (!step.used.includes('partner_zoo') && arkTaskValue(p, 'partner_zoo') <= step.remaining && arkWorkersNeeded(p, 'partner_zoo') !== null) {
        for (const c of ARK_CONTINENTS) {
          if (arkCanTakePartnerZoo(state, p, c)) out.push({ type: 'assoc_partner_zoo', continent: c });
        }
      }
      if (!step.used.includes('university') && arkTaskValue(p, 'university') <= step.remaining && arkWorkersNeeded(p, 'university') !== null) {
        for (const u of ARK_UNIVERSITIES) {
          if (arkCanTakeUniversity(state, p, u)) out.push({ type: 'assoc_university', university: u });
        }
      }
      if (!step.used.includes('project') && arkTaskValue(p, 'project') <= step.remaining && arkWorkersNeeded(p, 'project') !== null) {
        const supports = arkLegalProjectSupports({ state, player: p, hand: p.hand, side2: step.side2 });
        const tokenIndices = p.leftTokens.map((on, idx) => (on ? idx : -1)).filter((i) => i !== -1);
        for (const sup of supports) {
          for (const tokIdx of tokenIndices) {
            if (sup.releaseOptions) {
              for (const rel of sup.releaseOptions) {
                out.push({
                  type: 'assoc_project',
                  projectId: sup.projectId,
                  position: sup.position,
                  leftTokenIndex: tokIdx,
                  source: sup.source,
                  ...(sup.displayIndex !== undefined ? { displayIndex: sup.displayIndex } : {}),
                  releaseAnimalId: rel,
                });
              }
            } else if (sup.breedingOptions) {
              for (const br of sup.breedingOptions) {
                out.push({
                  type: 'assoc_project',
                  projectId: sup.projectId,
                  position: sup.position,
                  leftTokenIndex: tokIdx,
                  source: sup.source,
                  ...(sup.displayIndex !== undefined ? { displayIndex: sup.displayIndex } : {}),
                  breedingCardId: br,
                });
              }
            } else {
              out.push({
                type: 'assoc_project',
                projectId: sup.projectId,
                position: sup.position,
                leftTokenIndex: tokIdx,
                source: sup.source,
                ...(sup.displayIndex !== undefined ? { displayIndex: sup.displayIndex } : {}),
              });
            }
          }
        }
      }
      const donCost = arkDonationCost(state.playerCount, state.donations);
      if (step.side2 && step.used.length > 0 && !step.donated && p.money >= donCost) {
        out.push({ type: 'assoc_donate' });
      }
      if (step.used.length > 0 || out.length === 0) {
        out.push({ type: 'assoc_done' });
      }
      break;
    }
    case 'act_sponsors': {
      const upgraded =
        state.turn?.borrowed?.action === 'sponsors'
          ? state.turn.borrowed.upgraded
          : p.upgraded.includes('sponsors');
      if (step.played === 0) out.push({ type: 'sponsors_break' });
      for (const sp of arkPlayableSponsors({ state, player: p, hand: p.hand, budget: step.budget, allowDisplay: upgraded })) {
        out.push({
          type: 'play_sponsor',
          cardId: sp.cardId,
          ...(sp.displayIndex !== undefined ? { displayIndex: sp.displayIndex } : {}),
        });
      }
      if (step.played > 0) out.push({ type: 'sponsors_done' });
      break;
    }
    case 'sponsor_building': {
      const spots = arkSponsorBuildingSpots(p, step.cardId) ?? [];
      for (const cells of spots) out.push({ type: 'place_sponsor_building', cells });
      break;
    }
    case 'paid_sponsor': {
      for (const cid of p.hand) {
        if (arkCard(cid).type === 'sponsor' && arkCanPlaySponsorCard(p, cid) && p.money >= arkSponsorLevel(p, cid)) {
          out.push({ type: 'paid_sponsor_play', cardId: cid });
        }
      }
      out.push({ type: 'paid_sponsor_skip' });
      break;
    }
    case 'free_build': {
      for (const k of step.kinds) {
        const spots = arkLegalPlacements({
          mapId: p.mapId,
          buildings: p.buildings,
          kind: k.kind,
          size: k.size,
          build2: p.upgraded.includes('build'),
          anyTerrain: p.zooCards.includes(ARK_DIVERSITY_RESEARCHER),
        });
        for (const cells of spots) {
          out.push({ type: 'free_build_place', kind: k.kind, size: k.size, cells });
        }
      }
      out.push({ type: 'free_build_skip' });
      break;
    }
    case 'move_animals': {
      const b = p.buildings[step.buildingId];
      if (b) {
        for (const m of arkMovableSpecialAnimals(p, b)) {
          out.push({ type: 'move_animal', cardId: m.cardId });
        }
      }
      out.push({ type: 'move_animal_done' });
      break;
    }
    case 'upgrade': {
      for (const a of ARK_ACTIONS) {
        if (!p.upgraded.includes(a)) out.push({ type: 'choose_upgrade', action: a });
      }
      break;
    }
    case 'upgrade_or_worker': {
      for (const a of ARK_ACTIONS) {
        if (!p.upgraded.includes(a)) out.push({ type: 'choose_upgrade', action: a });
      }
      if (p.workers < ARK_MAX_WORKERS) out.push({ type: 'choose_worker' });
      break;
    }
    case 'conservation_tile': {
      out.push({ type: 'choose_cp_tile', tile: 'money5' });
      for (const t of state.bonusTiles[step.space] ?? []) {
        out.push({ type: 'choose_cp_tile', tile: t });
      }
      break;
    }
    case 'take_card': {
      if (state.deck.length > 0 || state.discard.length > 0) out.push({ type: 'take_card_deck' });
      for (const idx of arkDisplayFoldersInRange(state, p)) {
        out.push({ type: 'take_card_display', folderIndex: idx });
      }
      break;
    }
    case 'discard_hand': {
      const seen = new Set<string>();
      for (const cid of p.hand) {
        if (!seen.has(cid)) {
          seen.add(cid);
          out.push({ type: 'discard_hand', cardId: cid });
        }
      }
      break;
    }
    case 'clever': {
      for (const act of p.slots.slice(1)) out.push({ type: 'clever_move', action: act });
      out.push({ type: 'clever_move', action: 'skip' });
      break;
    }
    case 'place_multiplier': {
      for (const act of ARK_ACTIONS) out.push({ type: 'place_multiplier', action: act });
      break;
    }
    case 'gain_partner_zoo': {
      for (const c of ARK_CONTINENTS) {
        if (arkCanTakePartnerZoo(state, p, c)) out.push({ type: 'gain_partner_zoo', continent: c });
      }
      break;
    }
    case 'gain_university': {
      for (const u of ARK_UNIVERSITIES) {
        if (arkCanTakeUniversity(state, p, u)) out.push({ type: 'gain_university', university: u });
      }
      break;
    }
    case 'ab_pick': {
      for (const cid of step.cards) out.push({ type: 'ab_pick_card', cardId: cid });
      break;
    }
    case 'ab_hunter': {
      for (const cid of step.cards) {
        if (arkCard(cid).type === 'animal') out.push({ type: 'ab_hunter_take', cardId: cid });
      }
      out.push({ type: 'ab_hunter_take', cardId: 'skip' });
      break;
    }
    case 'ab_snap': {
      for (let i = 0; i < state.display.length; i++) {
        if (state.display[i] !== null) out.push({ type: 'ab_snap_take', folderIndex: i });
      }
      if (step.canReplenish) out.push({ type: 'ab_snap_replenish' });
      out.push({ type: 'ab_snap_skip' });
      break;
    }
    case 'ab_sun': {
      const seen = new Set<string>();
      for (const cid of p.hand) {
        if (!seen.has(cid)) {
          seen.add(cid);
          out.push({ type: 'ab_sun_sell', cardId: cid });
        }
      }
      out.push({ type: 'ab_sun_sell', cardId: 'done' });
      break;
    }
    case 'ab_dig': {
      for (let i = 0; i < state.display.length; i++) {
        if (state.display[i] !== null) out.push({ type: 'ab_dig_display', folderIndex: i });
      }
      const seen = new Set<string>();
      for (const cid of p.hand) {
        if (!seen.has(cid)) {
          seen.add(cid);
          out.push({ type: 'ab_dig_hand', cardId: cid });
        }
      }
      out.push({ type: 'ab_dig_done' });
      break;
    }
    case 'ab_pouch': {
      const seen = new Set<string>();
      for (const cid of p.hand) {
        if (!seen.has(cid)) {
          seen.add(cid);
          out.push({ type: 'ab_pouch_tuck', cardId: cid });
        }
      }
      out.push({ type: 'ab_pouch_tuck', cardId: 'done' });
      break;
    }
    case 'ab_resist': {
      for (const cid of step.cards) out.push({ type: 'ab_resist_keep', cardId: cid });
      break;
    }
    case 'ab_project': {
      for (const pid of state.baseProjectDeck) {
        if (!step.only || step.only.includes(pid)) out.push({ type: 'ab_project_take', projectId: pid });
      }
      out.push({ type: 'ab_project_take', projectId: 'skip' });
      break;
    }
    case 'ab_boost': {
      out.push({ type: 'ab_boost_place', slot: 1 });
      out.push({ type: 'ab_boost_place', slot: 5 });
      out.push({ type: 'ab_boost_place', slot: 'skip' });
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
      out.push({ type: 'waza_choose_kind', kind: 'small' });
      out.push({ type: 'waza_choose_kind', kind: 'large' });
      break;
    }
    case 'okapi_stable': {
      out.push({ type: 'okapi_respond', use: true });
      out.push({ type: 'okapi_respond', use: false });
      break;
    }
    case 'multiplier_repeat': {
      const ctx = state.turn;
      const can = ctx
        ? ctx.xtoken
          ? p.xtokens < ARK_MAX_XTOKENS
          : getActionFeasibility(state, seat, ctx.action, ctx.strength)
        : false;
      if (can) out.push({ type: 'multiplier_repeat', repeat: true });
      out.push({ type: 'multiplier_repeat', repeat: false });
      break;
    }
    case 'extra_action': {
      for (const act of step.actions) {
        const ownerPlayer = state.players[step.owner];
        const base = arkCardStrength(ownerPlayer, act);
        const borrowedUp = ownerPlayer.upgraded.includes(act);
        const vCost = step.owner === seat && arkHasVenom(p) && !p.actionTokens[act]?.includes('venom') ? 2 : 0;
        // Check feasibility under borrowed card side if needed
        const prevTurn = state.turn;
        state.turn = {
          action: act,
          xtoken: false,
          strength: base,
          after: [],
          borrowed: step.owner !== seat ? { action: act, upgraded: borrowedUp, owner: step.owner } : null,
        };
        try {
          for (let x = 0; x <= p.xtokens; x++) {
            if (getActionFeasibility(afterPaying(state, seat, vCost), seat, act, base + x)) {
              out.push({ type: 'extra_action_play', action: act, xTokens: x });
            }
          }
        } finally {
          state.turn = prevTurn;
        }
      }
      if (step.optional || out.length === 0) {
        out.push({ type: 'extra_action_play', action: 'skip', xTokens: 0 });
      }
      break;
    }
    default:
      break;
  }
  return out;
}

function getBarrierLegalActions(state: ArkState, seat: number): ArkAction[] {
  const p = state.players[seat];
  if (!p) return [];
  if (state.phase === 'opening_draft') {
    if (p.keptOpening) return [];
    // Representative action shape (actual UI & validator accepts any 4-card subset of p.hand)
    return p.hand.length >= 4 ? [{ type: 'keep_opening', cards: p.hand.slice(0, 4) }] : [];
  }
  if (state.phase === 'break_discard') {
    if (p.hand.length <= handLimitOf(p)) return [];
    const seen = new Set<string>();
    const out: ArkAction[] = [];
    for (const cid of p.hand) {
      if (!seen.has(cid)) {
        seen.add(cid);
        out.push({ type: 'discard_hand', cardId: cid });
      }
    }
    return out;
  }
  if (state.phase === 'cp10_discard') {
    if (p.discardedFinal || p.finalCards.length <= 1) return [];
    return p.finalCards.map((cid) => ({ type: 'discard_final', cardId: cid }));
  }
  return [];
}

/** The chosen action's first step is waiting, untouched, and no card was revealed in the meantime. */
function actionStillUntouched(next: ArkState, before: ArkState, seat: number): boolean {
  if (next.phase !== 'playing' || next.currentSeat !== seat) return false;
  if (next.deck.length !== before.deck.length || next.discard.length !== before.discard.length) return false;
  if (next.display.some((c, i) => c !== before.display[i])) return false;
  const top = next.stack.at(-1);
  if (!top || !('seat' in top) || top.seat !== seat) return false;
  switch (top.kind) {
    case 'act_cards':
      return top.drawn === 0;
    case 'act_build':
      return top.built.length === 0 && !top.engineerUsed;
    case 'act_animals':
      return top.played === 0 && top.phase === 'play';
    case 'act_association':
      return top.remaining === top.strength && top.used.length === 0 && !top.donated;
    case 'act_sponsors':
      return top.played === 0;
    default:
      return false;
  }
}

function startActionExecution(
  state: ArkState,
  seat: number,
  action: ArkActionId,
  strength: number,
  rng: () => number,
): void {
  const p = state.players[seat];
  const isUp = (act: ArkActionId) =>
    state.turn?.borrowed?.action === act ? state.turn.borrowed.upgraded : p.upgraded.includes(act);

  switch (action) {
    case 'cards': {
      const side = isUp('cards') ? 'II' : 'I';
      const [draw, discard, maySnap] = ARK_CARDS_TABLE[side][Math.min(strength, 5) - 1];
      state.stack.push({
        kind: 'act_cards',
        seat,
        draw,
        discard,
        maySnap,
        upgraded: side === 'II',
        drawn: 0,
      });
      advanceBreak(state, seat, 2);
      break;
    }
    case 'build': {
      state.stack.push({
        kind: 'act_build',
        seat,
        budget: strength,
        built: [],
        upgraded: isUp('build'),
        normalDone: false,
        engineerUsed: false,
      });
      break;
    }
    case 'animals': {
      const side = isUp('animals') ? 'II' : 'I';
      const count = ARK_ANIMALS_TABLE[side][Math.min(strength, 5) - 1];
      state.stack.push({
        kind: 'act_animals',
        seat,
        remaining: count,
        played: 0,
        phase: 'play',
        allSmall: true,
      });
      if (side === 'II' && strength >= 5) {
        gainEffect(state, seat, 'reputation', 1, rng);
      }
      break;
    }
    case 'association': {
      state.stack.push({
        kind: 'act_association',
        seat,
        strength,
        remaining: strength,
        used: [],
        donated: false,
        side2: isUp('association'),
      });
      break;
    }
    case 'sponsors': {
      const budget = isUp('sponsors') ? strength + 1 : strength;
      state.stack.push({
        kind: 'act_sponsors',
        seat,
        strength,
        budget,
        played: 0,
      });
      break;
    }
  }
}

export const arknovaEngine: GameEngine<ArkState, ArkAction, ArkConfig, ArkView> = {
  gameType: 'arknova',
  supportsBotLevels: true,

  getDefaultConfig(): ArkConfig {
    return {
      mapPreset: 'map0',
      peacefulMode: false,
    };
  },

  normalizeConfig(raw: unknown): ArkConfig {
    const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<ArkConfig>;
    const validPresets: ArkMapPreset[] = ['map0', 'mapA', 'same_random', 'asymmetric'];
    return {
      mapPreset: validPresets.includes(r.mapPreset as ArkMapPreset) ? r.mapPreset! : 'map0',
      peacefulMode: Boolean(r.peacefulMode),
    };
  },

  createInitialState(seats: RoomSeat[], config: ArkConfig, rng: () => number = Math.random): ArkState {
    const n = seats.length;
    if (n < 1 || n > 4) throw new Error('《方舟动物园》支持 1–4 人对局');

    const sortedSeats = [...seats].sort((a, b) => a.seatIndex - b.seatIndex);
    const sharedRandomMap =
      ARK_ALL_ADVANCED_MAPS[Math.floor(rng() * ARK_ALL_ADVANCED_MAPS.length)] ?? 'plan1';
    const advPool = shuffle([...ARK_ALL_ADVANCED_MAPS], rng);

    const resolveMap = (idx: number): ArkMapId => {
      if (config.mapPreset === 'mapA') return 'mapA';
      if (config.mapPreset === 'same_random') return sharedRandomMap;
      if (config.mapPreset === 'asymmetric') return advPool[idx % advPool.length];
      return 'map0';
    };

    const deck = shuffle(arkZooDeckIds(), rng);
    const display: Array<string | null> = Array.from({ length: ARK_DISPLAY_SIZE }, () => deck.pop() ?? null);
    const finalDeck = shuffle(arkEndgameIds(), rng);
    const allBaseProj = shuffle(arkBaseProjectIds(), rng);
    const baseCount = ARK_BASE_PROJECTS_COUNT[n] ?? 3;
    const baseProjects = allBaseProj.slice(0, baseCount);
    const baseProjectDeck = allBaseProj.slice(baseCount);
    const projectTokens: ArkState['projectTokens'] = {};
    for (let i = 0; i < baseProjects.length; i++) {
      const pid = baseProjects[i];
      projectTokens[pid] = {};
      if (n === 2) {
        const pos = ((i % 3) + 1) as 1 | 2 | 3;
        projectTokens[pid][pos] = 'blocked';
      }
    }

    const shuffledTiles = shuffle([...ALL_BONUS_TILES], rng);
    const players: ArkPlayerState[] = sortedSeats.map((s, idx) => {
      const mapId = resolveMap(idx);
      const mapDef = ARK_MAP_DEFS[mapId];
      const buildings: ArkPlacedBuilding[] = mapDef.prebuilt.map((pre, bid) => ({
        id: bid,
        kind: pre.kind,
        size: pre.size,
        cells: [...pre.cells].sort(),
        occupied: false,
        used: 0,
        extraSize: 0,
      }));
      const hand: string[] = [];
      for (let k = 0; k < 8; k++) {
        const c = deck.pop();
        if (c) hand.push(c);
      }
      const finalCards: string[] = [];
      for (let k = 0; k < 2; k++) {
        const fc = finalDeck.pop();
        if (fc) finalCards.push(fc);
      }
      return {
        seatIndex: s.seatIndex,
        userId: s.userId,
        nickname: s.nickname,
        avatarId: s.avatarId,
        isBot: s.isBot,
        mapId,
        slots: [...INITIAL_SLOTS],
        upgraded: [],
        actionTokens: {},
        appeal: idx,
        money: ARK_START_MONEY,
        conservation: 0,
        reputation: 1,
        xtokens: 0,
        workers: 1,
        workersOut: {},
        partnerZoos: [],
        universities: [],
        leftTokens: Array<boolean>(7).fill(true),
        hand,
        publicHand: [],
        zooCards: [],
        finalCards,
        buildings,
        housing: {},
        cardTokens: {},
        tucked: [],
        fullCoverScored: false,
        lastAction: null,
        releasedCount: 0,
        keptOpening: false,
        discardedFinal: false,
        stats: { won: 0, score: 0, appeal: idx, cp: 0, animals: 0, sponsors: 0, projects: 0, buildings: buildings.length },
      };
    });

    const state: ArkState = {
      config,
      playerCount: n,
      players,
      phase: 'opening_draft',
      currentSeat: 0,
      round: 1,
      turnCount: 1,
      soloTurnsLeft: n === 1 ? 27 : 0,
      soloRoundTurnsLeft: n === 1 ? ARK_SOLO_ROUNDS[0] : 0,
      deck,
      discard: [],
      display,
      finalDeck,
      baseProjects,
      baseProjectDeck,
      projects: [],
      projectTokens,
      donations: 0,
      partnerZoosAvailable: [...ARK_CONTINENTS],
      universitiesAvailable: [...ARK_UNIVERSITIES],
      bonusTiles: {
        5: shuffledTiles.slice(0, 2),
        8: shuffledTiles.slice(2, 4),
      },
      breakPos: 0,
      breakLimit: ARK_BREAK_TRACK[n] ?? 9,
      breakBy: null,
      finalCardDiscarded: false,
      endBy: null,
      finalTurns: null,
      winnerSeatIndex: null,
      turn: null,
      turnStack: [],
      harborUsedThisTurn: false,
      stack: [{ kind: 'turn', seat: 0 }],
      events: [
        {
          seq: 1,
          round: 1,
          kind: 'start',
          text: `${n === 1 ? '单人挑战模式（27 回合）' : `${n} 人对局`}开局：请各从 8 张起手牌中挑选 4 张保留`,
        },
      ],
    };
    return state;
  },

  getCurrentTurnSeat(state: ArkState): number | null {
    if (state.phase === 'finished') return null;
    if (state.phase === 'opening_draft' || state.phase === 'break_discard' || state.phase === 'cp10_discard') {
      return this.getActiveSeats!(state)[0] ?? null;
    }
    const top = state.stack.at(-1);
    return top ? getStepSeat(top) : state.currentSeat;
  },

  getActiveSeats(state: ArkState): number[] {
    if (state.phase === 'finished') return [];
    if (state.phase === 'opening_draft') {
      return state.players.filter((p) => !p.keptOpening).map((p) => p.seatIndex);
    }
    if (state.phase === 'break_discard') {
      return state.players.filter((p) => p.hand.length > handLimitOf(p)).map((p) => p.seatIndex);
    }
    if (state.phase === 'cp10_discard') {
      return state.players.filter((p) => !p.discardedFinal && p.finalCards.length > 1).map((p) => p.seatIndex);
    }
    const top = state.stack.at(-1);
    return top ? [getStepSeat(top)] : [];
  },

  getLegalActions(state: ArkState, seatIndex: number): ArkAction[] {
    if (state.phase === 'finished') return [];
    if (state.phase === 'opening_draft' || state.phase === 'break_discard' || state.phase === 'cp10_discard') {
      return getBarrierLegalActions(state, seatIndex);
    }
    const top = state.stack.at(-1);
    if (!top || getStepSeat(top) !== seatIndex) return [];
    return getLegalActionsForStep(state, top);
  },

  applyAction(
    state: ArkState,
    seatIndex: number,
    action: ArkAction,
    rng: () => number = Math.random,
  ) {
    // Take back the action just chosen: only while none of it has happened and nothing hidden was revealed.
    if (action.type === 'cancel_action') {
      const snap = state.actionUndo;
      if (!snap || state.phase !== 'playing' || state.currentSeat !== seatIndex) throw new Error('现在不能撤回行动');
      const back = cloneState(snap);
      back.actionUndo = null;
      back.events = [...state.events];
      const name = state.turn ? ARK_ACTION_NAMES[state.turn.action] : '行动';
      addEvent(back, 'action', `${pName(back, seatIndex)} 撤回了「${name}」，重新选择行动`, seatIndex);
      return { state: back, finished: false };
    }

    const next = cloneState(state);
    next.actionUndo = null;
    let undoSnap: ArkState | null = null;
    const isOver = (): boolean => next.phase === 'finished';
    const p = next.players[seatIndex];
    if (!p) throw new Error('无效座位号');

    // ---- Simultaneous Barriers ----
    if (next.phase === 'opening_draft') {
      if (action.type !== 'keep_opening') throw new Error('开局阶段请选择保留 4 张牌');
      if (p.keptOpening) throw new Error('你已完成起手选牌');
      if (action.cards.length !== 4 || new Set(action.cards).size !== 4) {
        throw new Error('必须正好选择 4 张不同的起始手牌');
      }
      for (const cid of action.cards) {
        if (!p.hand.includes(cid)) throw new Error('所选卡牌不在起始手牌中');
      }
      const discarded = p.hand.filter((cid) => !action.cards.includes(cid));
      next.discard.push(...discarded);
      p.hand = [...action.cards];
      p.keptOpening = true;
      if (next.players.every((pl) => pl.keptOpening)) {
        next.phase = 'playing';
        addEvent(next, 'draft', `全员起手 8 选 4 完成，由 ${pName(next, next.currentSeat)} 先手`);
        settleState(next, rng);
      }
      return { state: next, finished: isOver() };
    }

    if (next.phase === 'break_discard') {
      if (action.type !== 'discard_hand') throw new Error('中场休息阶段请先弃牌至手牌上限');
      if (p.hand.length <= handLimitOf(p)) throw new Error('你的手牌已不超过上限');
      const idx = p.hand.indexOf(action.cardId);
      if (idx === -1) throw new Error('手牌中无此卡牌');
      p.hand.splice(idx, 1);
      next.discard.push(action.cardId);
      if (next.players.every((pl) => pl.hand.length <= handLimitOf(pl))) {
        next.phase = 'playing';
        settleState(next, rng);
      }
      return { state: next, finished: isOver() };
    }

    if (next.phase === 'cp10_discard') {
      if (action.type !== 'discard_final') throw new Error('请弃掉 1 张终局计分牌');
      if (p.discardedFinal || p.finalCards.length <= 1) throw new Error('无需弃掉终局计分牌');
      const idx = p.finalCards.indexOf(action.cardId);
      if (idx === -1) throw new Error('终局计分牌不在手中');
      p.finalCards.splice(idx, 1);
      next.finalDeck.unshift(action.cardId);
      p.discardedFinal = true;
      if (next.players.every((pl) => pl.discardedFinal || pl.finalCards.length <= 1)) {
        next.phase = 'playing';
        settleState(next, rng);
      }
      return { state: next, finished: isOver() };
    }

    // ---- Sequential Stack ----
    if (next.phase !== 'playing') throw new Error('当前对局已结束');
    const top = next.stack.at(-1);
    if (!top || getStepSeat(top) !== seatIndex) throw new Error('当前未轮到你行动');

    // Special extra action: Commercial Harbor (Map 4)
    if (action.type === 'harbor_discard') {
      if (
        seatIndex !== next.currentSeat ||
        next.harborUsedThisTurn ||
        p.mapId !== 'plan4' ||
        !arkMapHasCoveredSpecial('plan4', p.buildings, 'harbor_connecting_building_space')
      ) {
        throw new Error('当前无法使用商业港能力');
      }
      const idx = p.hand.indexOf(action.cardId);
      if (idx === -1) throw new Error('手牌中无此卡牌');
      p.hand.splice(idx, 1);
      next.discard.push(action.cardId);
      next.harborUsedThisTurn = true;
      gainEffect(next, seatIndex, 'money', 3, rng);
      addEvent(next, 'action', `${p.nickname} 启动商业港弃掉 1 张手牌换取 3 金`, seatIndex);
      if (top.kind === 'discard_hand' && (p.hand.length === 0 || (top.limit !== undefined && p.hand.length <= top.limit))) {
        next.stack.pop();
      }
      settleState(next, rng);
      return { state: next, finished: isOver() };
    }

    switch (top.kind) {
      case 'turn': {
        if (action.type !== 'play_action') throw new Error('请选择行动牌');
        if (!p.slots.includes(action.action)) throw new Error('无效行动牌');
        const poisoned = arkHasVenom(p);
        const vCost = poisoned && !p.actionTokens[action.action]?.includes('venom') ? 2 : 0;
        p.money -= Math.min(p.money, vCost);
        removeActionToken(p, action.action, 'venom');
        const base = arkCardStrength(p, action.action);
        removeActionToken(p, action.action, 'constriction');

        if (action.asXToken) {
          if (p.xtokens >= ARK_MAX_XTOKENS) throw new Error('X 标记已达上限 5');
          p.lastAction = 'xtoken';
          next.turn = { action: action.action, xtoken: true, strength: base, after: [] };
          next.stack.pop();
          next.stack.push({ kind: 'turn_end', seat: seatIndex, phase: 0 });
          gainEffect(next, seatIndex, 'xtoken', 1, rng);
          addEvent(next, 'action', `${p.nickname} 将「${ARK_ACTION_NAMES[action.action]}」移至 1 号位并获得 1 枚 X 标记`, seatIndex);
          break;
        }

        const x = Math.max(0, Math.floor(action.xTokens));
        if (x > p.xtokens) throw new Error('X 标记不足');
        const strength = base + x;
        if (!getActionFeasibility(next, seatIndex, action.action, strength)) {
          throw new Error(`当前强度 ${strength} 下无法执行「${ARK_ACTION_NAMES[action.action]}」`);
        }
        undoSnap = cloneState({ ...state, actionUndo: null });
        p.xtokens -= x;
        p.lastAction = action.action;
        next.turn = { action: action.action, xtoken: false, strength, after: [] };
        next.stack.pop();
        next.stack.push({ kind: 'turn_end', seat: seatIndex, phase: 0 });
        addEvent(
          next,
          'action',
          `${p.nickname} 发动「${ARK_ACTION_NAMES[action.action]}」（强度 ${strength}${x > 0 ? `，含 +${x} X` : ''}）`,
          seatIndex,
        );
        startActionExecution(next, seatIndex, action.action, strength, rng);
        break;
      }

      case 'act_cards': {
        if (action.type === 'cards_skip') {
          next.stack.pop();
          break;
        }
        if (action.type === 'cards_take_display' && action.snap) {
          if (!top.maySnap || top.drawn > 0) throw new Error('当前强度无法快拍');
          const cid = takeFromDisplay(next, action.folderIndex);
          addToHand(p, cid, true);
          addEvent(next, 'action', `${p.nickname} 快拍拿走展示区【${arkCard(cid).name}】`, seatIndex);
          next.stack.pop();
          break;
        }
        if (action.type === 'cards_draw_deck') {
          if (!top.upgraded) {
            for (let i = 0; i < top.draw; i++) {
              const cid = drawFromDeck(next, rng);
              if (cid) addToHand(p, cid, false);
            }
            top.drawn = top.draw;
          } else {
            const cid = drawFromDeck(next, rng);
            if (cid) addToHand(p, cid, false);
            top.drawn += 1;
          }
        } else if (action.type === 'cards_take_display') {
          if (!top.upgraded) throw new Error('抽牌 I 只能从牌库摸牌');
          const allowed = arkDisplayFoldersInRange(next, p);
          if (!allowed.includes(action.folderIndex)) throw new Error('超出声望范围');
          const cid = takeFromDisplay(next, action.folderIndex);
          addToHand(p, cid, true);
          top.drawn += 1;
        } else {
          throw new Error('无效抽牌操作');
        }
        if (top.drawn >= top.draw) {
          next.stack.pop();
          if (top.discard > 0 && p.hand.length > 0) {
            next.stack.push({ kind: 'discard_hand', seat: seatIndex, count: top.discard });
          }
        }
        break;
      }

      case 'act_build': {
        if (action.type === 'build_done') {
          if (top.built.length === 0 && arkBuildActionFeasible(p, top.budget, top.built, top.upgraded).length > 0) {
            throw new Error('建造至少需要放置 1 座建筑');
          }
          next.stack.pop();
          break;
        }
        if (action.type !== 'build_place') throw new Error('请选择建造位置或结束建造');
        const cands = action.asEngineer
          ? arkEngineerCandidates(p, top.built, top.upgraded)
          : arkBuildActionFeasible(p, top.budget, top.built, top.upgraded);
        const matchCand = cands.find((c) => c.kind === action.kind && c.size === action.size);
        const targetSig = [...action.cells].sort().join('|');
        if (!matchCand || !matchCand.placements.some((pl) => [...pl].sort().join('|') === targetSig)) {
          throw new Error('建筑放置位置不合法');
        }
        const cost = action.size * 2;
        if (p.money < cost) throw new Error('金币不足');
        p.money -= cost;
        if (action.asEngineer) {
          top.engineerUsed = true;
        } else {
          top.budget -= action.size;
          top.built.push({ kind: action.kind, size: action.size });
          if (!top.upgraded || top.budget <= 0) top.normalDone = true;
        }
        const canContinue =
          (!top.normalDone && top.budget > 0) ||
          (p.zooCards.includes('217') && !top.engineerUsed);
        if (!canContinue) next.stack.pop();

        placeBuildingInternal(next, seatIndex, action.kind, action.size, action.cells, rng);
        addEvent(
          next,
          'build',
          `${p.nickname} 花 ${cost} 金建造了 ${action.size} 格${ARK_BUILDING_NAMES[action.kind]}`,
          seatIndex,
        );
        if (
          canContinue &&
          next.stack.at(-1) === top &&
          (top.normalDone || arkBuildActionFeasible(p, top.budget, top.built, top.upgraded).length === 0) &&
          (top.engineerUsed || arkEngineerCandidates(p, top.built, top.upgraded).length === 0)
        ) {
          next.stack.pop();
        }
        break;
      }

      case 'act_animals': {
        const advanceAnimals = () => {
          if (top.phase === 'play') {
            if (top.played > 0 && top.allSmall && p.zooCards.includes(ARK_WAZA_SMALL)) {
              top.phase = 'bonus';
              const hasSmall = arkPlayableAnimals({
                state: next,
                player: p,
                hand: p.hand,
                allowDisplay: false,
                smallOnly: true,
              }).length > 0;
              if (hasSmall) return;
            } else {
              next.stack.pop();
              return;
            }
          }
          if (top.phase === 'bonus') {
            top.phase = 'take';
            const hasDisplaySmall = arkDisplayFoldersInRange(next, p).some((idx) => {
              const cid = next.display[idx];
              return cid && arkCard(cid).type === 'animal' && arkIsSmallAnimal(cid);
            });
            if (hasDisplaySmall) return;
          }
          next.stack.pop();
        };

        if (action.type === 'animals_done') {
          if (top.phase === 'take') next.stack.pop();
          else advanceAnimals();
          break;
        }
        if (action.type === 'animals_take_small') {
          if (top.phase !== 'take') throw new Error('当前不能拿取小型动物');
          const allowed = arkDisplayFoldersInRange(next, p);
          const cid = next.display[action.displayIndex];
          if (!allowed.includes(action.displayIndex) || !cid || arkCard(cid).type !== 'animal' || !arkIsSmallAnimal(cid)) {
            throw new Error('该文件夹不是声望范围内的小型动物');
          }
          addToHand(p, takeFromDisplay(next, action.displayIndex), true);
          next.stack.pop();
          break;
        }
        if (action.type !== 'play_animal') throw new Error('请选择要放养的动物');
        const allowDisplay =
          (next.turn?.borrowed?.action === 'animals' ? next.turn.borrowed.upgraded : p.upgraded.includes('animals')) &&
          top.phase === 'play';
        const playable = arkPlayableAnimals({
          state: next,
          player: p,
          hand: p.hand,
          allowDisplay,
          smallOnly: top.phase === 'bonus',
        }).find(
          (pl) =>
            pl.cardId === action.cardId &&
            pl.buildingId === action.buildingId &&
            pl.displayIndex === action.displayIndex,
        );
        if (!playable) throw new Error('该动物无法按此方式放养');

        p.money -= playable.cost;
        if (playable.displayIndex !== undefined) {
          takeFromDisplay(next, playable.displayIndex);
        } else {
          p.hand.splice(p.hand.indexOf(playable.cardId), 1);
        }

        const building = p.buildings[playable.buildingId];
        const aDef = arkAnimal(playable.cardId);
        const spaces =
          building.kind === 'enclosure'
            ? 0
            : (aDef.specialEnclosures.find((s) => s.type === building.kind)?.size ?? 1);
        const wasEmptyStandard = building.kind === 'enclosure' && !building.occupied;
        if (building.kind === 'enclosure') building.occupied = true;
        else building.used += spaces;

        p.housing[playable.cardId] = { buildingId: building.id, spaces };
        const iconsBefore = arkZooIcons(p);
        p.zooCards.push(playable.cardId);

        top.remaining -= 1;
        top.played += 1;
        const stillPlayPhase = top.phase === 'play';
        top.allSmall = top.allSmall && arkIsSmallAnimal(playable.cardId);

        if (!stillPlayPhase || top.remaining <= 0) {
          advanceAnimals();
        } else if (
          arkPlayableAnimals({ state: next, player: p, hand: p.hand, allowDisplay, smallOnly: false }).length === 0
        ) {
          advanceAnimals();
        }

        gainEffect(next, seatIndex, 'appeal', aDef.appeal, rng);
        gainEffect(next, seatIndex, 'conservation', aDef.conservation, rng);
        gainEffect(next, seatIndex, 'reputation', aDef.reputation, rng);

        // Waza Special Assignment (#227) appeal bonus
        if (p.zooCards.includes(ARK_WAZA_CHOICE)) {
          const wk = p.cardTokens[ARK_WAZA_CHOICE];
          if (wk === 'small' && arkIsSmallAnimal(playable.cardId)) gainEffect(next, seatIndex, 'appeal', 2, rng);
          else if (wk === 'large' && arkIsLargeAnimal(playable.cardId)) gainEffect(next, seatIndex, 'appeal', 4, rng);
        }

        // Map 1 Observation Tower bonus when empty standard enclosure is occupied
        if (
          wasEmptyStandard &&
          p.mapId === 'plan1' &&
          arkCellsAdjacentSpecial('plan1', building.cells, 'observation_tower')
        ) {
          gainEffect(next, seatIndex, 'appeal', 2, rng);
        }

        resolveAnimalAbilities(next, seatIndex, playable.cardId, rng);
        iconsPlayed(next, seatIndex, arkCardIcons(playable.cardId), iconsBefore, rng);
        addEvent(
          next,
          'animal',
          `${p.nickname} 花 ${playable.cost} 金放养【${aDef.name}】`,
          seatIndex,
        );
        break;
      }

      case 'act_association': {
        if (action.type === 'assoc_done') {
          if (top.used.length === 0 && associationHasAnyTask(next, seatIndex, top.remaining, top.used, top.side2)) {
            throw new Error('协会行动至少需执行 1 项任务');
          }
          next.stack.pop();
          break;
        }
        if (action.type === 'assoc_donate') {
          const donCost = arkDonationCost(next.playerCount, next.donations);
          if (!top.side2 || top.used.length === 0 || top.donated || p.money < donCost) {
            throw new Error('当前无法捐款');
          }
          p.money -= donCost;
          next.donations += 1;
          top.donated = true;
          gainEffect(next, seatIndex, 'conservation', 1, rng);
          addEvent(next, 'project', `${p.nickname} 捐款 ${donCost} 金获得 1 保护点`, seatIndex);
          if (next.stack.at(-1) === top && !associationHasAnyTask(next, seatIndex, top.remaining, top.used, top.side2)) {
            next.stack.pop();
          }
          break;
        }

        const runDeferred = (fn: () => void) => {
          if (!top.side2) {
            next.stack.pop();
            fn();
            return;
          }
          fn();
          const donCost = arkDonationCost(next.playerCount, next.donations);
          const canDonate = top.side2 && top.used.length > 0 && !top.donated && p.money >= donCost;
          if (
            next.stack.at(-1) === top &&
            !associationHasAnyTask(next, seatIndex, top.remaining, top.used, top.side2) &&
            !canDonate
          ) {
            next.stack.pop();
          }
        };

        if (action.type === 'assoc_reputation') {
          const val = arkTaskValue(p, 'reputation');
          const needW = arkWorkersNeeded(p, 'reputation');
          if (top.used.includes('reputation') || val > top.remaining || needW === null) {
            throw new Error('无法执行声望任务');
          }
          p.workersOut.reputation = (p.workersOut.reputation ?? 0) + needW;
          top.remaining -= val;
          top.used.push('reputation');
          runDeferred(() => {
            gainEffect(next, seatIndex, 'reputation', 2, rng);
            addEvent(next, 'action', `${p.nickname} 派遣协会事务员提升 2 点声望`, seatIndex);
          });
          break;
        }

        if (action.type === 'assoc_partner_zoo') {
          const val = arkTaskValue(p, 'partner_zoo');
          const needW = arkWorkersNeeded(p, 'partner_zoo');
          if (
            top.used.includes('partner_zoo') ||
            val > top.remaining ||
            needW === null ||
            !arkCanTakePartnerZoo(next, p, action.continent)
          ) {
            throw new Error('无法结交该友好动物园');
          }
          p.workersOut.partner_zoo = (p.workersOut.partner_zoo ?? 0) + needW;
          top.remaining -= val;
          top.used.push('partner_zoo');
          runDeferred(() => {
            takePartnerZooInternal(next, seatIndex, action.continent, rng);
            addEvent(next, 'action', `${p.nickname} 结交【${ARK_CONTINENT_NAMES[action.continent]}友好动物园】`, seatIndex);
          });
          break;
        }

        if (action.type === 'assoc_university') {
          const val = arkTaskValue(p, 'university');
          const needW = arkWorkersNeeded(p, 'university');
          if (
            top.used.includes('university') ||
            val > top.remaining ||
            needW === null ||
            !arkCanTakeUniversity(next, p, action.university)
          ) {
            throw new Error('无法结交该合作大学');
          }
          p.workersOut.university = (p.workersOut.university ?? 0) + needW;
          top.remaining -= val;
          top.used.push('university');
          runDeferred(() => {
            takeUniversityInternal(next, seatIndex, action.university, rng);
            addEvent(next, 'action', `${p.nickname} 结交【${ARK_UNIVERSITY_INFO[action.university].name}】`, seatIndex);
          });
          break;
        }

        if (action.type === 'assoc_project') {
          const val = arkTaskValue(p, 'project');
          const needW = arkWorkersNeeded(p, 'project');
          if (top.used.includes('project') || val > top.remaining || needW === null) {
            throw new Error('无法支持保护项目');
          }
          if (!p.leftTokens[action.leftTokenIndex]) throw new Error('左轨标记已使用');
          const supports = arkLegalProjectSupports({ state: next, player: p, hand: p.hand, side2: top.side2 });
          const match = supports.find(
            (s) =>
              s.projectId === action.projectId &&
              s.position === action.position &&
              s.source === action.source &&
              s.displayIndex === action.displayIndex,
          );
          if (!match) throw new Error('不满足该保护项目槽位条件');
          if (match.releaseOptions && (!action.releaseAnimalId || !match.releaseOptions.includes(action.releaseAnimalId))) {
            throw new Error('请选择要放归野外的合法动物');
          }
          if (match.breedingOptions && (!action.breedingCardId || !match.breedingOptions.includes(action.breedingCardId))) {
            throw new Error('请选择繁育合作标记');
          }

          p.workersOut.project = (p.workersOut.project ?? 0) + needW;
          top.remaining -= val;
          top.used.push('project');

          runDeferred(() => {
            let pid = action.projectId;
            if (action.source === 'hand') {
              p.hand.splice(p.hand.indexOf(pid), 1);
            } else if (action.source === 'display' && action.displayIndex !== undefined) {
              p.money -= action.displayIndex + 1;
              pid = takeFromDisplay(next, action.displayIndex);
            }
            if (action.source === 'hand' || action.source === 'display') {
              next.projects.unshift(pid);
              next.projectTokens[pid] = {};
              const maxProj = ARK_PROJECTS_ABOVE_BOARD[next.playerCount] ?? 2;
              while (next.projects.length > maxProj) {
                const gone = next.projects.pop()!;
                delete next.projectTokens[gone];
                next.discard.push(gone);
              }
            }
            const proj = arkProject(pid);
            const slot = proj.slots.find((s) => s.position === action.position)!;
            if (action.breedingCardId) {
              p.cardTokens[action.breedingCardId] = Math.max(
                0,
                Number(p.cardTokens[action.breedingCardId] ?? 0) - 1,
              );
            }
            if (action.source !== 'board') {
              for (const [ek, ev] of proj.playBonus) gainEffect(next, seatIndex, ek, ev, rng);
            }
            if (action.releaseAnimalId) {
              releaseAnimalInternal(next, seatIndex, action.releaseAnimalId);
            }
            next.projectTokens[pid][action.position] = seatIndex;
            p.leftTokens[action.leftTokenIndex] = false;
            for (const [ek, ev] of ARK_MAP_DEFS[p.mapId].tokens[action.leftTokenIndex]?.effects ?? []) {
              gainEffect(next, seatIndex, ek, ev, rng);
            }
            for (const rw of slot.rewards) {
              gainEffect(next, seatIndex, rw.reward, rw.amount, rng);
            }
            if (proj.category === 'release' && p.zooCards.includes(ARK_MIGRATION_RECORDING)) {
              gainEffect(next, seatIndex, 'conservation', 1, rng);
            }
            addEvent(next, 'project', `${p.nickname} 支持了保护项目【${proj.name}】`, seatIndex);
          });
          break;
        }
        throw new Error('无效协会操作');
      }

      case 'act_sponsors': {
        if (action.type === 'sponsors_break') {
          if (top.played > 0) throw new Error('已打出赞助商，不能再触发休息拿钱');
          const upgraded =
            next.turn?.borrowed?.action === 'sponsors'
              ? next.turn.borrowed.upgraded
              : p.upgraded.includes('sponsors');
          next.stack.pop();
          const money = top.strength * (upgraded ? 2 : 1);
          gainEffect(next, seatIndex, 'money', money, rng);
          advanceBreak(next, seatIndex, top.strength);
          addEvent(next, 'action', `${p.nickname} 跳过赞助商直接领 ${money} 金（休息推进 ${top.strength}）`, seatIndex);
          break;
        }
        if (action.type === 'sponsors_done') {
          next.stack.pop();
          break;
        }
        if (action.type !== 'play_sponsor') throw new Error('请选择赞助商或领钱推进休息');
        const upgraded =
          next.turn?.borrowed?.action === 'sponsors'
            ? next.turn.borrowed.upgraded
            : p.upgraded.includes('sponsors');
        const match = arkPlayableSponsors({
          state: next,
          player: p,
          hand: p.hand,
          budget: top.budget,
          allowDisplay: upgraded,
        }).find((s) => s.cardId === action.cardId && s.displayIndex === action.displayIndex);
        if (!match) throw new Error('无法打出该赞助商牌');
        p.money -= match.extraCost;
        if (match.displayIndex !== undefined) {
          takeFromDisplay(next, match.displayIndex);
        } else {
          p.hand.splice(p.hand.indexOf(match.cardId), 1);
        }
        top.budget -= match.level;
        top.played += 1;
        if (!upgraded) next.stack.pop();
        playSponsorInternal(next, seatIndex, match.cardId, rng);
        addEvent(next, 'sponsor', `${p.nickname} 打出赞助商【${arkCard(match.cardId).name}】`, seatIndex);
        break;
      }

      case 'sponsor_building': {
        if (action.type !== 'place_sponsor_building') throw new Error('请放置赞助商独特建筑');
        const spots = arkSponsorBuildingSpots(p, top.cardId) ?? [];
        const sig = [...action.cells].sort().join('|');
        if (!spots.some((s) => [...s].sort().join('|') === sig)) {
          throw new Error('独特建筑位置不合法');
        }
        const sp = arkSponsor(top.cardId);
        next.stack.pop();
        placeBuildingInternal(next, seatIndex, 'unique', sp.building!.size, action.cells, rng, top.cardId);
        break;
      }

      case 'paid_sponsor': {
        next.stack.pop();
        if (action.type === 'paid_sponsor_play') {
          if (!p.hand.includes(action.cardId) || !arkCanPlaySponsorCard(p, action.cardId)) {
            throw new Error('无法打出该赞助商');
          }
          const lvl = arkSponsorLevel(p, action.cardId);
          if (p.money < lvl) throw new Error('金币不足');
          p.money -= lvl;
          p.hand.splice(p.hand.indexOf(action.cardId), 1);
          playSponsorInternal(next, seatIndex, action.cardId, rng);
          addEvent(next, 'sponsor', `${p.nickname} 付费 ${lvl} 金打出赞助商【${arkCard(action.cardId).name}】`, seatIndex);
        }
        break;
      }

      case 'free_build': {
        next.stack.pop();
        if (action.type === 'free_build_place') {
          const okKind = top.kinds.some((k) => k.kind === action.kind && k.size === action.size);
          const spots = arkLegalPlacements({
            mapId: p.mapId,
            buildings: p.buildings,
            kind: action.kind,
            size: action.size,
            build2: p.upgraded.includes('build'),
            anyTerrain: p.zooCards.includes(ARK_DIVERSITY_RESEARCHER),
          });
          const sig = [...action.cells].sort().join('|');
          if (!okKind || !spots.some((s) => [...s].sort().join('|') === sig)) {
            throw new Error('免费建筑位置不合法');
          }
          placeBuildingInternal(next, seatIndex, action.kind, action.size, action.cells, rng);
          addEvent(next, 'build', `${p.nickname} 免费放置了 ${action.size} 格${ARK_BUILDING_NAMES[action.kind]}`, seatIndex);
        }
        break;
      }

      case 'move_animals': {
        if (action.type === 'move_animal_done') {
          next.stack.pop();
          break;
        }
        if (action.type !== 'move_animal') throw new Error('请选择搬迁动物或完成搬迁');
        const b = p.buildings[top.buildingId];
        const mov = arkMovableSpecialAnimals(p, b).find((m) => m.cardId === action.cardId);
        if (!mov) throw new Error('该动物不能迁入此特殊围栏');
        const oldH = p.housing[action.cardId];
        const oldB = p.buildings[oldH.buildingId];
        if (oldB) oldB.occupied = false;
        b.used += mov.spaces;
        p.housing[action.cardId] = { buildingId: b.id, spaces: mov.spaces };
        if (arkMovableSpecialAnimals(p, b).length === 0) next.stack.pop();
        break;
      }

      case 'upgrade': {
        if (action.type !== 'choose_upgrade' || p.upgraded.includes(action.action)) {
          throw new Error('请选择尚未升级的行动牌');
        }
        next.stack.pop();
        p.upgraded.push(action.action);
        addEvent(next, 'upgrade', `${p.nickname} 将「${ARK_ACTION_NAMES[action.action]}」升级至 II 面`, seatIndex);
        break;
      }

      case 'upgrade_or_worker': {
        next.stack.pop();
        if (action.type === 'choose_worker') {
          gainEffect(next, seatIndex, 'worker', 1, rng);
          addEvent(next, 'upgrade', `${p.nickname} 在 2 点保护里程碑选择了雇佣 1 位协会事务员`, seatIndex);
        } else if (action.type === 'choose_upgrade' && !p.upgraded.includes(action.action)) {
          p.upgraded.push(action.action);
          addEvent(next, 'upgrade', `${p.nickname} 在 2 点保护里程碑将「${ARK_ACTION_NAMES[action.action]}」升级至 II 面`, seatIndex);
        } else {
          throw new Error('请选择升级行动牌或雇佣协会事务员');
        }
        break;
      }

      case 'conservation_tile': {
        if (action.type !== 'choose_cp_tile') throw new Error('请选择保护奖励');
        next.stack.pop();
        if (action.tile === 'money5') {
          gainEffect(next, seatIndex, 'money', 5, rng);
          addEvent(next, 'project', `${p.nickname} 领取了 ${top.space} 保护点奖励：5 金`, seatIndex);
        } else {
          const list = next.bonusTiles[top.space];
          const idx = list.indexOf(action.tile);
          if (idx === -1) throw new Error('该奖励板块已被领走');
          list.splice(idx, 1);
          const effectsMap: Record<ArkBonusTileId, Array<[string, number]>> = {
            money10: [['money', 10]],
            xtoken3: [['xtoken', 3]],
            reputation2: [['reputation', 2]],
            university: [['university', 1]],
            partner_zoo: [['partner_zoo', 1]],
            enclosure3: [['enclosure', 3]],
            cards3: [['card', 3]],
            multiplier: [['multiplier', 1]],
            sponsor: [['sponsor_for_money', 1]],
          };
          for (const [ek, ev] of effectsMap[action.tile]) gainEffect(next, seatIndex, ek, ev, rng);
          addEvent(next, 'project', `${p.nickname} 领取了 ${top.space} 保护点板块：${ARK_BONUS_TILE_INFO[action.tile].name}`, seatIndex);
        }
        break;
      }

      case 'take_card': {
        next.stack.pop();
        if (action.type === 'take_card_deck') {
          const cid = drawFromDeck(next, rng);
          if (cid) addToHand(p, cid, false);
        } else if (action.type === 'take_card_display') {
          const allowed = arkDisplayFoldersInRange(next, p);
          if (!allowed.includes(action.folderIndex)) throw new Error('超出声望范围');
          addToHand(p, takeFromDisplay(next, action.folderIndex), true);
          if (!next.turn) refillDisplay(next, rng);
        } else {
          throw new Error('请选择摸牌或拿展示区牌');
        }
        break;
      }

      case 'discard_hand': {
        if (action.type !== 'discard_hand') throw new Error('请选择要弃掉的手牌');
        const idx = p.hand.indexOf(action.cardId);
        if (idx === -1) throw new Error('手牌中无此卡牌');
        p.hand.splice(idx, 1);
        next.discard.push(action.cardId);
        top.count -= 1;
        if ((top.limit !== undefined && p.hand.length <= top.limit) || (top.limit === undefined && top.count <= 0) || p.hand.length === 0) {
          next.stack.pop();
        }
        break;
      }

      case 'clever': {
        next.stack.pop();
        if (action.type === 'clever_move' && action.action !== 'skip') {
          const idx = p.slots.indexOf(action.action);
          if (idx > 0) {
            p.slots.splice(idx, 1);
            p.slots.unshift(action.action);
            addEvent(next, 'action', `${p.nickname} 发动「机灵」将「${ARK_ACTION_NAMES[action.action]}」放回 1 号位`, seatIndex);
          }
        }
        break;
      }

      case 'place_multiplier': {
        if (action.type !== 'place_multiplier') throw new Error('请选择放置倍增标记的行动牌');
        next.stack.pop();
        addActionToken(p, action.action, 'multiplier');
        addEvent(next, 'upgrade', `${p.nickname} 将倍增标记 ×2 放到「${ARK_ACTION_NAMES[action.action]}」`, seatIndex);
        break;
      }

      case 'gain_partner_zoo': {
        if (action.type !== 'gain_partner_zoo' || !arkCanTakePartnerZoo(next, p, action.continent)) {
          throw new Error('无法选择该友好动物园');
        }
        next.stack.pop();
        takePartnerZooInternal(next, seatIndex, action.continent, rng);
        break;
      }

      case 'gain_university': {
        if (action.type !== 'gain_university' || !arkCanTakeUniversity(next, p, action.university)) {
          throw new Error('无法选择该合作大学');
        }
        next.stack.pop();
        takeUniversityInternal(next, seatIndex, action.university, rng);
        break;
      }

      case 'ab_pick': {
        if (action.type !== 'ab_pick_card' || !top.cards.includes(action.cardId)) {
          throw new Error('请选择提供的卡牌');
        }
        top.cards.splice(top.cards.indexOf(action.cardId), 1);
        addToHand(p, action.cardId, false);
        top.count -= 1;
        if (top.count <= 0 || top.cards.length === 0) {
          next.discard.push(...top.cards);
          next.stack.pop();
        }
        break;
      }

      case 'ab_hunter': {
        if (action.type !== 'ab_hunter_take') throw new Error('请选择狩猎动物或跳过');
        next.stack.pop();
        if (action.cardId !== 'skip') {
          const idx = top.cards.indexOf(action.cardId);
          if (idx === -1 || arkCard(action.cardId).type !== 'animal') throw new Error('该牌不是本次翻出的动物牌');
          top.cards.splice(idx, 1);
          addToHand(p, action.cardId, true);
        }
        next.discard.push(...top.cards);
        break;
      }

      case 'ab_snap': {
        if (action.type === 'ab_snap_skip') {
          next.stack.pop();
          break;
        }
        if (action.type === 'ab_snap_replenish') {
          if (!top.canReplenish) throw new Error('当前不能补充展示区');
          top.canReplenish = false;
          refillDisplay(next, rng);
          break;
        }
        if (action.type !== 'ab_snap_take') throw new Error('请选择展示区卡牌');
        const cid = takeFromDisplay(next, action.folderIndex);
        addToHand(p, cid, true);
        top.left -= 1;
        top.canReplenish = top.replenishBetween && top.left > 0;
        top.replenishBetween = false;
        if (top.left <= 0) next.stack.pop();
        break;
      }

      case 'ab_sun': {
        if (action.type !== 'ab_sun_sell') throw new Error('请选择卖出手牌或结束');
        if (action.cardId === 'done') {
          next.stack.pop();
          break;
        }
        const idx = p.hand.indexOf(action.cardId);
        if (idx === -1) throw new Error('手牌中无此卡牌');
        p.hand.splice(idx, 1);
        next.discard.push(action.cardId);
        gainEffect(next, seatIndex, 'money', 4, rng);
        top.left -= 1;
        if (top.left <= 0 || p.hand.length === 0) next.stack.pop();
        break;
      }

      case 'ab_dig': {
        if (action.type === 'ab_dig_done') {
          next.stack.pop();
          break;
        }
        if (action.type === 'ab_dig_display') {
          const gone = takeFromDisplay(next, action.folderIndex);
          refillDisplay(next, rng);
          next.discard.push(gone);
        } else if (action.type === 'ab_dig_hand') {
          const idx = p.hand.indexOf(action.cardId);
          if (idx === -1) throw new Error('手牌中无此卡牌');
          const drawn = drawFromDeck(next, rng);
          p.hand.splice(idx, 1);
          next.discard.push(action.cardId);
          if (drawn) addToHand(p, drawn, false);
        } else {
          throw new Error('请选择挖掘操作');
        }
        top.left -= 1;
        if (top.left <= 0) next.stack.pop();
        break;
      }

      case 'ab_pouch': {
        if (action.type !== 'ab_pouch_tuck') throw new Error('请选择要压在卡下的手牌');
        if (action.cardId === 'done') {
          next.stack.pop();
          break;
        }
        const idx = p.hand.indexOf(action.cardId);
        if (idx === -1) throw new Error('手牌中无此卡牌');
        p.hand.splice(idx, 1);
        p.tucked.push(action.cardId);
        gainEffect(next, seatIndex, 'appeal', 2, rng);
        top.left -= 1;
        if (top.left <= 0 || p.hand.length === 0) next.stack.pop();
        break;
      }

      case 'ab_resist': {
        if (action.type !== 'ab_resist_keep' || !top.cards.includes(action.cardId)) {
          throw new Error('请选择保留 1 张终局计分牌');
        }
        next.stack.pop();
        p.finalCards.push(action.cardId);
        for (const c of top.cards) {
          if (c !== action.cardId) next.finalDeck.unshift(c);
        }
        break;
      }

      case 'ab_project': {
        if (action.type !== 'ab_project_take') throw new Error('请选择拿取基础保护项目或跳过');
        next.stack.pop();
        if (action.projectId !== 'skip') {
          const idx = next.baseProjectDeck.indexOf(action.projectId);
          if (idx === -1 || (top.only && !top.only.includes(action.projectId))) {
            throw new Error('该基础保护项目不可拿取');
          }
          next.baseProjectDeck.splice(idx, 1);
          addToHand(p, action.projectId, true);
        }
        break;
      }

      case 'ab_boost': {
        if (action.type !== 'ab_boost_place') throw new Error('请选择调整行动牌位置');
        next.stack.pop();
        if (action.slot === 1 || action.slot === 5) {
          const idx = p.slots.indexOf(top.action);
          if (idx !== -1) {
            p.slots.splice(idx, 1);
            p.slots.splice(action.slot === 1 ? 0 : 4, 0, top.action);
          }
        }
        break;
      }

      case 'ab_pilfer_pick': {
        if (action.type !== 'ab_pick_target' || !top.candidates.includes(action.targetSeat)) {
          throw new Error('请选择合法的顺手牵羊目标');
        }
        next.stack.pop();
        next.stack.push({ kind: 'ab_pilfer', seat: action.targetSeat, thief: seatIndex });
        break;
      }

      case 'ab_hypnosis_pick': {
        if (action.type !== 'ab_pick_target' || !top.candidates.includes(action.targetSeat)) {
          throw new Error('请选择合法的催眠目标');
        }
        next.stack.pop();
        const target = next.players[action.targetSeat];
        const step: ArkPendingStep = {
          kind: 'extra_action',
          seat: seatIndex,
          actions: target.slots.slice(0, top.reach),
          optional: true,
          owner: target.seatIndex,
          label: `催眠：借用 ${target.nickname} 的行动牌`,
        };
        if (next.turn) next.turn.after.push(step);
        else next.stack.push(step);
        break;
      }

      case 'ab_pilfer': {
        if (action.type !== 'ab_pilfer_respond') throw new Error('请回应顺手牵羊');
        next.stack.pop();
        const thief = next.players[top.thief];
        if (action.mode === 'card' && p.hand.length > 0) {
          const pickedIdx = Math.floor(rng() * p.hand.length);
          const stolen = p.hand.splice(pickedIdx, 1)[0];
          addToHand(thief, stolen, true);
          addEvent(next, 'attack', `${thief.nickname} 从 ${p.nickname} 手中顺走 1 张牌`, seatIndex);
        } else {
          const paid = Math.min(5, p.money);
          p.money -= paid;
          thief.money += paid;
          addEvent(next, 'attack', `${p.nickname} 向 ${thief.nickname} 交出 ${paid} 金`, seatIndex);
        }
        break;
      }

      case 'waza_kind': {
        if (action.type !== 'waza_choose_kind') throw new Error('请选择小型或大型动物方向');
        next.stack.pop();
        p.cardTokens[ARK_WAZA_CHOICE] = action.kind;
        revealUntilCard(
          next,
          seatIndex,
          action.kind === 'small' ? arkIsSmallAnimal : arkIsLargeAnimal,
          rng,
        );
        break;
      }

      case 'okapi_stable': {
        if (action.type !== 'okapi_respond') throw new Error('请选择是否启用霍加狓棚厩');
        next.stack.pop();
        if (action.use) {
          p.cardTokens[ARK_OKAPI_STABLE] = Math.max(0, Number(p.cardTokens[ARK_OKAPI_STABLE] ?? 0) - 1);
          next.stack.push({ kind: 'paid_sponsor', seat: seatIndex });
        }
        break;
      }

      case 'multiplier_repeat': {
        if (action.type !== 'multiplier_repeat') throw new Error('请选择是否使用倍增标记重复行动');
        next.stack.pop();
        if (action.repeat && next.turn) {
          if (next.turn.xtoken) {
            gainEffect(next, seatIndex, 'xtoken', 1, rng);
            addEvent(next, 'action', `${p.nickname} 消耗 ×2 倍增标记再获 1 枚 X 标记`, seatIndex);
          } else {
            addEvent(
              next,
              'action',
              `${p.nickname} 消耗 ×2 倍增标记再次执行「${ARK_ACTION_NAMES[next.turn.action]}」（强度 ${next.turn.strength}）`,
              seatIndex,
            );
            startActionExecution(next, seatIndex, next.turn.action, next.turn.strength, rng);
          }
        }
        break;
      }

      case 'extra_action': {
        if (action.type !== 'extra_action_play') throw new Error('请选择额外行动');
        next.stack.pop();
        if (action.action === 'skip') break;
        if (!top.actions.includes(action.action)) throw new Error('该行动牌不在可选范围内');

        const ownerPlayer = next.players[top.owner];
        const poisoned = top.owner === seatIndex && arkHasVenom(p);
        const vCost = poisoned && !p.actionTokens[action.action]?.includes('venom') ? 2 : 0;
        p.money -= Math.min(p.money, vCost);
        if (top.owner === seatIndex) removeActionToken(p, action.action, 'venom');

        const base = arkCardStrength(ownerPlayer, action.action);
        removeActionToken(ownerPlayer, action.action, 'constriction');
        const x = Math.max(0, Math.floor(action.xTokens));
        if (x > p.xtokens) throw new Error('X 标记不足');
        const strength = base + x;

        const borrowed =
          top.owner !== seatIndex
            ? { action: action.action, upgraded: ownerPlayer.upgraded.includes(action.action), owner: top.owner }
            : null;
        if (next.turn) next.turnStack.push(next.turn);
        next.turn = { action: action.action, xtoken: false, strength, after: [], borrowed };

        if (!getActionFeasibility(next, seatIndex, action.action, strength)) {
          next.turn = next.turnStack.pop() ?? null;
          throw new Error('该额外行动当前不可执行');
        }

        p.xtokens -= x;
        p.lastAction = action.action;
        next.stack.push({ kind: 'extra_end', seat: seatIndex, phase: 0, owner: top.owner });
        startActionExecution(next, seatIndex, action.action, strength, rng);
        break;
      }

      default:
        break;
    }

    settleState(next, rng);
    advanceTurnContext(next, 'cards');
    if (undoSnap && actionStillUntouched(next, undoSnap, seatIndex)) next.actionUndo = undoSnap;
    return { state: next, finished: isOver() };
  },

  chooseBotAction(state: ArkState, seatIndex: number, rng: () => number = Math.random, level: BotLevel = 'normal') {
    return arkChooseBotAction(state, seatIndex, rng, level);
  },

  projectStateForViewer(state: ArkState, viewerSeatIndex: number | null): ArkView {
    const finished = state.phase === 'finished';
    const activeSeats = this.getActiveSeats!(state);
    const me = viewerSeatIndex !== null ? state.players[viewerSeatIndex] ?? null : null;

    const publicPlayers: ArkPublicPlayer[] = state.players.map((p) => {
      const isMe = p.seatIndex === viewerSeatIndex;
      const showBreakdown = finished;
      return {
        seatIndex: p.seatIndex,
        userId: p.userId,
        nickname: p.nickname,
        avatarId: p.avatarId,
        isBot: p.isBot,
        mapId: p.mapId,
        slots: p.slots,
        upgraded: p.upgraded,
        actionTokens: p.actionTokens,
        appeal: p.appeal,
        money: p.money,
        conservation: p.conservation,
        reputation: p.reputation,
        xtokens: p.xtokens,
        workers: p.workers,
        workersOut: p.workersOut,
        partnerZoos: p.partnerZoos,
        universities: p.universities,
        leftTokens: p.leftTokens,
        handCount: p.hand.length,
        publicHand: isMe || finished ? [...p.hand] : [...p.publicHand],
        zooCards: p.zooCards,
        finalCardCount: p.finalCards.length,
        ...(finished ? { revealedFinalCards: [...p.finalCards] } : {}),
        buildings: p.buildings,
        housing: p.housing,
        cardTokens: p.cardTokens,
        tuckedCount: p.tucked.length,
        releasedCount: p.releasedCount,
        lastAction: p.lastAction,
        keptOpening: p.keptOpening,
        discardedFinal: p.discardedFinal,
        ...(showBreakdown ? { scoreBreakdown: arkComputeScoreBreakdown(state, p.seatIndex) } : {}),
        stats: p.stats,
      };
    });

    const top = state.stack.at(-1) ?? null;
    // Mask secret card lists on pending step if viewer is not the active seat
    let viewerPending: ArkPendingStep | null = null;
    if (state.phase === 'playing' && top && getStepSeat(top) === viewerSeatIndex) {
      viewerPending = top;
    }

    const harborAvailable =
      Boolean(me) &&
      state.phase === 'playing' &&
      me!.seatIndex === state.currentSeat &&
      !state.harborUsedThisTurn &&
      me!.mapId === 'plan4' &&
      arkMapHasCoveredSpecial('plan4', me!.buildings, 'harbor_connecting_building_space') &&
      me!.hand.length > 0;

    return {
      config: state.config,
      playerCount: state.playerCount,
      phase: state.phase,
      currentSeat: state.currentSeat,
      activeSeats,
      round: state.round,
      turnCount: state.turnCount,
      soloTurnsLeft: state.soloTurnsLeft,
      soloRoundTurnsLeft: state.soloRoundTurnsLeft,
      deckCount: state.deck.length,
      discardCount: state.discard.length,
      display: state.display,
      baseProjects: state.baseProjects,
      baseProjectDeckCount: state.baseProjectDeck.length,
      projects: state.projects,
      projectTokens: state.projectTokens,
      donations: state.donations,
      nextDonationCost: arkDonationCost(state.playerCount, state.donations),
      partnerZoosAvailable: state.partnerZoosAvailable,
      universitiesAvailable: state.universitiesAvailable,
      bonusTiles: state.bonusTiles,
      breakPos: state.breakPos,
      breakLimit: state.breakLimit,
      breakBy: state.breakBy,
      finalCardDiscarded: state.finalCardDiscarded,
      endBy: state.endBy,
      finalTurns: state.finalTurns,
      winnerSeatIndex: state.winnerSeatIndex,
      harborAvailable,
      harborUsedThisTurn: state.harborUsedThisTurn,
      players: publicPlayers,
      mySeatIndex: viewerSeatIndex,
      myHand: me ? [...me.hand] : [],
      myFinalCards: me ? [...me.finalCards] : [],
      myTucked: me ? [...me.tucked] : [],
      pending: viewerPending,
      turn: state.turn
        ? {
            action: state.turn.action,
            xtoken: state.turn.xtoken,
            strength: state.turn.strength,
            borrowedOwner: state.turn.borrowed?.owner ?? null,
          }
        : null,
      canCancelAction: Boolean(state.actionUndo) && viewerSeatIndex === state.currentSeat && state.phase === 'playing',
      events: state.events,
    };
  },

  extractMatchResult(state: ArkState): {
    winnerSeatIndex: number;
    participants: MatchParticipantResult[];
  } {
    const ranked = [...state.players].sort((a, b) => {
      if (b.stats.score !== a.stats.score) return b.stats.score - a.stats.score;
      if (b.stats.projects !== a.stats.projects) return b.stats.projects - a.stats.projects;
      if (b.stats.cp !== a.stats.cp) return b.stats.cp - a.stats.cp;
      return b.money - a.money;
    });
    const winnerSeat = state.winnerSeatIndex ?? ranked[0]?.seatIndex ?? 0;
    const participants: MatchParticipantResult[] = ranked.map((p, i) => ({
      seatIndex: p.seatIndex,
      userId: p.userId,
      nickname: p.nickname,
      avatarId: p.avatarId,
      isBot: p.isBot,
      rank: i + 1,
      score: p.stats.score,
      stats: { ...p.stats },
    }));
    return { winnerSeatIndex: winnerSeat, participants };
  },
};
