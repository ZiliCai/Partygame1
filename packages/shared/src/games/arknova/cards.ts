import { ARK_ANIMALS, ARK_ENDGAMES, ARK_PROJECTS, ARK_SPONSORS } from './cards-data.js';
import type {
  ArkAnimalCardDef,
  ArkCardDef,
  ArkContinent,
  ArkEndgameCardDef,
  ArkPlayerState,
  ArkProjectCardDef,
  ArkPublicPlayer,
  ArkSponsorCardDef,
} from './types.js';

export { ARK_ANIMALS, ARK_ENDGAMES, ARK_PROJECTS, ARK_SPONSORS };

export const ARK_CARD_BY_ID: Record<string, ArkCardDef> = Object.fromEntries(
  [...ARK_ANIMALS, ...ARK_SPONSORS, ...ARK_PROJECTS, ...ARK_ENDGAMES].map((c) => [c.id, c]),
);

export function arkCard(cardId: string): ArkCardDef {
  const c = ARK_CARD_BY_ID[cardId];
  if (!c) throw new Error(`未知方舟动物园卡牌: ${cardId}`);
  return c;
}

export function arkAnimal(cardId: string): ArkAnimalCardDef {
  const c = arkCard(cardId);
  if (c.type !== 'animal') throw new Error(`卡牌 ${cardId} 不是动物牌`);
  return c;
}

export function arkSponsor(cardId: string): ArkSponsorCardDef {
  const c = arkCard(cardId);
  if (c.type !== 'sponsor') throw new Error(`卡牌 ${cardId} 不是赞助商牌`);
  return c;
}

export function arkProject(cardId: string): ArkProjectCardDef {
  const c = arkCard(cardId);
  if (c.type !== 'project') throw new Error(`卡牌 ${cardId} 不是保护项目牌`);
  return c;
}

export function arkEndgame(cardId: string): ArkEndgameCardDef {
  const c = arkCard(cardId);
  if (c.type !== 'endgame') throw new Error(`卡牌 ${cardId} 不是终局计分牌`);
  return c;
}

export function arkZooDeckIds(): string[] {
  return [
    ...ARK_ANIMALS.map((c) => c.id),
    ...ARK_SPONSORS.map((c) => c.id),
    ...ARK_PROJECTS.filter((p) => p.category !== 'base').map((p) => p.id),
  ];
}

export function arkBaseProjectIds(): string[] {
  return ARK_PROJECTS.filter((p) => p.category === 'base').map((p) => p.id);
}

export function arkEndgameIds(): string[] {
  return ARK_ENDGAMES.map((c) => c.id);
}

export function arkIsSmallAnimal(cardId: string): boolean {
  const c = arkCard(cardId);
  return c.type === 'animal' && c.size <= 2;
}

export function arkIsLargeAnimal(cardId: string): boolean {
  const c = arkCard(cardId);
  return c.type === 'animal' && c.size >= 4;
}

export function arkAnimalContinents(cardId: string): ArkContinent[] {
  const c = arkCard(cardId);
  return c.type === 'animal' ? c.continents : [];
}

/** Icons provided by one animal or sponsor card (its tags plus printed rock/water icons if not duplicated in tags). */
export function arkCardIcons(cardId: string): Record<string, number> {
  const c = arkCard(cardId);
  if (c.type !== 'animal' && c.type !== 'sponsor') return {};
  const counts: Record<string, number> = {};
  for (const tag of c.tags) {
    counts[tag] = (counts[tag] ?? 0) + 1;
  }
  if (c.rock > 0 && !c.tags.includes('rock')) {
    counts.rock = (counts.rock ?? 0) + c.rock;
  }
  if (c.water > 0 && !c.tags.includes('water')) {
    counts.water = (counts.water ?? 0) + c.water;
  }
  return counts;
}

const UNI_SCIENCE_MAP: Record<string, number> = {
  hand: 0,
  science2: 2,
  science_rep: 1,
};

/** Total icons in a player's zoo (played zooCards + partner zoos + universities). */
export function arkZooIcons(
  player: Pick<ArkPlayerState | ArkPublicPlayer, 'zooCards' | 'partnerZoos' | 'universities'>,
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const cid of player.zooCards) {
    const one = arkCardIcons(cid);
    for (const [k, v] of Object.entries(one)) {
      counts[k] = (counts[k] ?? 0) + v;
    }
  }
  for (const cont of player.partnerZoos) {
    counts[cont] = (counts[cont] ?? 0) + 1;
  }
  for (const uni of player.universities) {
    const sci = UNI_SCIENCE_MAP[uni] ?? 0;
    if (sci > 0) counts.science = (counts.science ?? 0) + sci;
  }
  return counts;
}

/** Number of left-side play conditions on an animal or sponsor card that this player fails. */
export function arkUnmetRequirements(
  player: Pick<
    ArkPlayerState | ArkPublicPlayer,
    'zooCards' | 'partnerZoos' | 'universities' | 'upgraded' | 'reputation' | 'appeal'
  >,
  cardId: string,
): number {
  const c = arkCard(cardId);
  if (c.type !== 'animal' && c.type !== 'sponsor') return 0;

  const have = arkZooIcons(player);
  const needs: Record<string, number> = {};
  for (const r of c.requirements) {
    needs[r] = (needs[r] ?? 0) + 1;
  }

  let unmet = 0;
  for (const [need, n] of Object.entries(needs)) {
    let ok = false;
    if (need === 'animalsII') {
      ok = player.upgraded.includes('animals');
    } else if (need === 'sponsorsII') {
      ok = player.upgraded.includes('sponsors');
    } else if (need === 'Partner Zoo') {
      const continents = c.type === 'animal' ? c.continents : [];
      if (continents.length > 0) {
        ok = continents.some((cont) => player.partnerZoos.includes(cont));
      } else {
        ok = player.partnerZoos.length >= n;
      }
    } else if (need === 'reputation') {
      const minRep = c.type === 'sponsor' ? (c.minReputation ?? 0) : 0;
      ok = player.reputation >= minRep;
    } else if (need === 'appeal') {
      const maxApp = c.type === 'sponsor' ? (c.maxAppeal ?? 999) : 999;
      ok = player.appeal <= maxApp;
    } else {
      ok = (have[need] ?? 0) >= n;
    }
    if (!ok) unmet += 1;
  }
  return unmet;
}

export function arkCardArtUrl(cardId: string): string {
  const c = arkCard(cardId);
  if (c.type === 'project') return '/assets/arknova/project-conservation.webp';
  if (c.type === 'endgame') return '/assets/arknova/scoring-card.webp';
  if (c.type === 'sponsor') {
    if (c.building || c.tags.includes('rock') || c.tags.includes('water')) {
      return '/assets/arknova/sponsor-building.webp';
    }
    if (c.human || c.tags.includes('africa') || c.tags.includes('asia') || c.tags.includes('europe') || c.tags.includes('americas') || c.tags.includes('australia')) {
      return '/assets/arknova/sponsor-keeper.webp';
    }
    return '/assets/arknova/sponsor-science.webp';
  }
  // Animal primary category illustration
  const tags = c.tags;
  if (tags.includes('pet')) return '/assets/arknova/animal-petting.webp';
  if (tags.includes('bear')) return '/assets/arknova/animal-bear.webp';
  if (tags.includes('primate')) return '/assets/arknova/animal-primate.webp';
  if (tags.includes('reptile')) return '/assets/arknova/animal-reptile.webp';
  if (tags.includes('bird')) return '/assets/arknova/animal-bird.webp';
  if (tags.includes('predator')) return '/assets/arknova/animal-predator.webp';
  return '/assets/arknova/animal-herbivore.webp';
}
