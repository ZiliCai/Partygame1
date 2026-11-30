import type { BotLevel } from '../../types/common.js';
import { DRIFT_SUPPLIES } from './data.js';
import { driftRowMiles, driftSharkVictims, driftStrengthOf } from './rules.js';
import type { DriftAction, DriftCard, DriftPlayerView, DriftSupplyKind, DriftView } from './types.js';

type Rng = () => number;

interface Ctx {
  v: DriftView;
  me: DriftPlayerView;
  hand: DriftCard[];
  love: number;
  hate: number;
  level: BotLevel;
  rng: Rng;
}

const has = (hand: readonly DriftCard[], kind: DriftSupplyKind) => hand.some((c) => c.kind === kind);
const first = (hand: readonly DriftCard[], kind: DriftSupplyKind) => hand.find((c) => c.kind === kind);
const foodCount = (hand: readonly DriftCard[]) => hand.filter((c) => DRIFT_SUPPLIES[c.kind].food).length;

function seatOf(v: DriftView, seat: number): DriftPlayerView | undefined {
  return v.players.find((p) => p.seatIndex === seat);
}

/** Whether a seat was seen fishing a harpoon out of the salvage: a cautious public guess. */
function seenHarpoon(v: DriftView, seat: number): boolean {
  return v.events.some((e) => e.kind === 'pick' && e.seat === seat && e.card === 'harpoon');
}

function guessStrength(v: DriftView, p: DriftPlayerView): number {
  return driftStrengthOf(p.char, p.hp, seenHarpoon(v, p.seatIndex));
}

function myStrength(c: Ctx): number {
  return driftStrengthOf(c.me.char, c.me.hp, has(c.hand, 'harpoon'));
}

/** How much a seat seems to be working against me or the one I protect (public deeds only). */
function hostility(c: Ctx, seat: number): number {
  let h = 0;
  for (const d of c.v.deeds) {
    if (d.from !== seat) continue;
    const weight = d.kind === 'harm' ? 1 : -0.6;
    if (d.to === c.me.seatIndex) h += weight * 1.2;
    else if (d.to === c.love) h += weight;
    else if (d.to === c.hate) h -= weight * 0.5;
  }
  return h;
}

/** Whether I want the boat to reach land soon. */
function wantLand(c: Ctx): boolean {
  const hate = seatOf(c.v, c.hate);
  const left = c.v.target - c.v.progress;
  if (c.me.hp <= 2 && foodCount(c.hand) === 0) return true;
  if (!hate || !hate.alive) return true;
  if (left <= 2) return true;
  // The one I resent is fading: let the sea finish the job a little longer.
  if (hate.hp <= 2 && c.me.hp >= 3) return false;
  return hate.hp >= 4 || c.v.day >= c.v.maxDays - 2 || c.rng() < 0.6;
}

function pickScore(c: Ctx, card: DriftCard): number {
  const food = foodCount(c.hand);
  switch (card.kind) {
    case 'water':
    case 'ration':
      return 3 + (food === 0 ? 3 : food === 1 ? 1.5 : 0) + (card.kind === 'water' ? 0.2 : 0);
    case 'medkit':
      return 2 + (c.me.hp <= c.me.maxHp - 2 ? 2 : 0);
    case 'harpoon':
      return has(c.hand, 'harpoon') ? 0.4 : 2.6;
    case 'oar':
      return has(c.hand, 'oar') ? 0.3 : wantLand(c) ? 2.2 : 1.1;
    case 'buoy':
      return has(c.hand, 'buoy') ? 0.8 : 2;
    case 'flare':
      return wantLand(c) ? 2.4 : 0.6;
    case 'treasure':
      return card.value * 1.15 + (c.v.day >= 4 ? 0.6 : 0);
  }
}

function salvagePick(c: Ctx): DriftAction | null {
  const cards = c.v.salvage;
  if (cards.length === 0) return null;
  if (c.level === 'easy' && c.rng() < 0.4) return { type: 'pick', cardId: cards[Math.floor(c.rng() * cards.length)].id };
  let best = cards[0];
  let bestScore = -Infinity;
  for (const card of cards) {
    const sc = pickScore(c, card) + c.rng() * 0.3;
    if (sc > bestScore) {
      best = card;
      bestScore = sc;
    }
  }
  return { type: 'pick', cardId: best.id };
}

/** Seats I'd happily see hurt, most wanted first. */
function enemies(c: Ctx): DriftPlayerView[] {
  const others = c.v.players.filter((p) => p.alive && p.seatIndex !== c.me.seatIndex && p.seatIndex !== c.love);
  const weight = (p: DriftPlayerView) =>
    (p.seatIndex === c.hate ? 10 : 0) + (c.level === 'hard' ? hostility(c, p.seatIndex) * 2 : 0) - p.hp * 0.3 + c.rng() * 0.5;
  return others.sort((a, b) => weight(b) - weight(a));
}

function dayAction(c: Ctx): DriftAction {
  const { v, me, hand } = c;
  const alive = v.players.filter((p) => p.alive);
  const others = alive.filter((p) => p.seatIndex !== me.seatIndex);
  const love = seatOf(v, c.love);
  const food = foodCount(hand);
  const land = wantLand(c);

  if (c.level === 'easy' && c.rng() < 0.35) {
    const opts: DriftAction[] = [{ type: 'row' }];
    const victim = others.filter((p) => p.handCount > 0);
    if (victim.length) opts.push({ type: 'grab', target: victim[Math.floor(c.rng() * victim.length)].seatIndex });
    const anyFood = hand.find((x) => DRIFT_SUPPLIES[x.kind].food);
    if (anyFood && me.hp < me.maxHp) opts.push({ type: 'use', cardId: anyFood.id, target: me.seatIndex });
    return opts[Math.floor(c.rng() * opts.length)];
  }

  // 1. Stay alive.
  const medkit = first(hand, 'medkit');
  if (me.hp <= 2 && medkit) return { type: 'use', cardId: medkit.id, target: me.seatIndex };
  if (me.char === 'medic' && me.hp <= me.maxHp - 2) return { type: 'skill', target: me.seatIndex };
  if (me.hp <= 1 && food >= 2) {
    const f = hand.find((x) => DRIFT_SUPPLIES[x.kind].food)!;
    return { type: 'use', cardId: f.id, target: me.seatIndex };
  }

  // 2. Keep the one I care about afloat.
  if (love && love.alive && love.hp <= 2) {
    if (medkit) return { type: 'use', cardId: medkit.id, target: love.seatIndex };
    if (me.char === 'medic') return { type: 'skill', target: love.seatIndex };
    if (food >= 2) {
      const f = hand.find((x) => DRIFT_SUPPLIES[x.kind].food)!;
      return { type: 'give', cardId: f.id, target: love.seatIndex };
    }
  }

  // 3. Character skills.
  if (me.char === 'fisher' && food <= 1 && v.supplyCount > 0) return { type: 'skill' };
  if (me.char === 'teller' && v.day <= 4) {
    const unknown = others.filter((p) => !v.intel.some((i) => i.seat === p.seatIndex && i.which === 'hate'));
    if (unknown.length && c.rng() < 0.7) {
      const target = unknown.sort((a, b) => (b.seatIndex === v.helm ? 1 : 0) - (a.seatIndex === v.helm ? 1 : 0))[0];
      return { type: 'skill', target: target.seatIndex, which: 'hate' };
    }
  }

  // Intel from the teller: someone who resents me is an enemy too.
  const resentsMe = new Set(v.intel.filter((i) => i.which === 'hate' && i.target === me.seatIndex).map((i) => i.seat));

  // 4. Strike at the one I resent (or whoever is hostile), when I'm clearly stronger.
  const mine = myStrength(c);
  for (const foe of enemies(c)) {
    if (foe.handCount === 0) continue;
    const isTarget = foe.seatIndex === c.hate || resentsMe.has(foe.seatIndex) || (c.level === 'hard' && hostility(c, foe.seatIndex) >= 1.5);
    const hungry = food === 0 && foe.handCount >= 2;
    if (!isTarget && !hungry) continue;
    const margin = mine - guessStrength(v, foe);
    if (margin >= 1 && me.hp >= 2) {
      const want: DriftSupplyKind | undefined = me.char === 'smith' ? (food <= 1 ? 'water' : 'treasure') : undefined;
      return want ? { type: 'grab', target: foe.seatIndex, want } : { type: 'grab', target: foe.seatIndex };
    }
  }

  // 5. Take the helm from someone working against me.
  if (v.helm !== me.seatIndex && me.hp >= 3) {
    const helm = seatOf(v, v.helm);
    if (helm && helm.alive) {
      const bad = helm.seatIndex === c.hate || resentsMe.has(helm.seatIndex) || (c.level === 'hard' && hostility(c, helm.seatIndex) >= 1);
      if (bad && mine - guessStrength(v, helm) >= 1) return { type: 'seize' };
    }
  }

  // 6. Get to shore (or deliberately drag our feet).
  const flare = first(hand, 'flare');
  if (land) {
    if (flare && v.target - v.progress <= 3) return { type: 'use', cardId: flare.id };
    return { type: 'row' };
  }
  if (me.hp < me.maxHp && food >= 2) {
    const f = hand.find((x) => DRIFT_SUPPLIES[x.kind].food)!;
    return { type: 'use', cardId: f.id, target: me.seatIndex };
  }
  if (love && love.alive && love.hp < love.maxHp && me.char === 'medic') return { type: 'skill', target: love.seatIndex };
  // Rowing while others watch looks innocent; idling too often gives the game away.
  return c.rng() < 0.35 ? { type: 'row' } : { type: 'wait' };
}

function harmsMe(c: Ctx): boolean {
  const sea = c.v.seaCard;
  if (!sea) return false;
  const land = wantLand(c);
  switch (sea.kind) {
    case 'sharks': {
      const victims = driftSharkVictims(c.v);
      return victims.length === 1 && victims[0] === c.me.seatIndex && !has(c.hand, 'buoy');
    }
    case 'sun':
      return !has(c.hand, 'water') && c.me.hp <= 2;
    case 'current':
      return land && c.v.target - c.v.progress <= 2;
    case 'gulls':
      return !land && c.v.target - c.v.progress <= 1;
    default:
      return false;
  }
}

function duskAction(c: Ctx): DriftAction {
  const { v, me } = c;
  const sea = v.seaCard!;
  if (!v.steered && me.hp >= 3 && harmsMe(c) && c.level !== 'easy') return { type: 'steer' };
  const alive = v.players.filter((p) => p.alive);
  const others = alive.filter((p) => p.seatIndex !== me.seatIndex);

  if (sea.kind === 'wave') {
    if (others.length === 0) return { type: 'resolve' };
    const pool = enemies(c);
    const target = (c.level === 'easy' ? others[Math.floor(c.rng() * others.length)] : pool[0]) ?? others[0];
    return { type: 'resolve', target: target.seatIndex };
  }
  if (sea.kind === 'sharks') {
    const victims = driftSharkVictims(v);
    if (victims.length <= 1) return { type: 'resolve' };
    const rank = (seat: number) =>
      seat === c.hate ? 0 : seat === me.seatIndex ? 9 : seat === c.love ? 8 : 4 - (c.level === 'hard' ? hostility(c, seat) : 0);
    return { type: 'resolve', target: [...victims].sort((a, b) => rank(a) - rank(b))[0] };
  }
  if (sea.kind === 'crate') {
    const love = seatOf(v, c.love);
    const second = love && love.alive && love.hp <= me.hp ? love.seatIndex : me.seatIndex;
    return { type: 'resolve', give: [me.seatIndex, second] };
  }
  return { type: 'resolve' };
}

export function driftBot(v: DriftView, level: BotLevel, rng: Rng = Math.random): DriftAction | null {
  const seat = v.viewer;
  if (seat === null || v.actor !== seat) return null;
  const me = seatOf(v, seat);
  if (!me || !me.alive || !me.hand || me.love === null || me.hate === null) return null;
  const c: Ctx = { v, me, hand: me.hand, love: me.love, hate: me.hate, level, rng };
  if (v.phase === 'salvage') return salvagePick(c);
  if (v.phase === 'day') return dayAction(c);
  if (v.phase === 'dusk' && v.seaCard) return duskAction(c);
  return null;
}

/** Exposed for the UI hint: miles my next stroke would row. */
export function driftMyRowMiles(me: DriftPlayerView): number {
  return me.hand ? driftRowMiles({ char: me.char, hand: me.hand }) : 1 + (me.char === 'helmsman' ? 1 : 0);
}
