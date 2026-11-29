/**
 * 山谷集市 hard bot: fixed-route policies ported from the balance review
 * (reviews/valley-balance/strategies.ts), adapted to the shipped v0.2 numbers.
 * Decisions use only the projected (public) state.
 */
import { BUILDINGS, BUILDING_BY_KIND, LANDMARK_BY_ID, LUCK_CAP, SHRINE_LUCK_BONUS, buildingCost, windmillCost } from './data.js';
import type { BuildingDef, BuildingKind, LandmarkId, ValleyAction, ValleyPlayerState, ValleyState } from './types.js';

export type Route = 'single' | 'double' | 'food' | 'weaver' | 'carpenter' | 'pickle' | 'estate' | 'rush' | 'hybrid';
export const routes: Route[] = ['single', 'double', 'food', 'weaver', 'carpenter', 'pickle', 'estate', 'rush', 'hybrid'];

const singleProb = (total: number) => total >= 1 && total <= 6 ? 1 / 6 : 0;
const doubleProb = (total: number) => Math.max(0, 6 - Math.abs(total - 7)) / 36;
const activeAt = Array.from({ length: 13 }, (_, total) => BUILDINGS.filter(def => def.numbers.includes(total)));
const probabilities = Object.fromEntries(BUILDINGS.map(def => [
  def.kind, [def.numbers.reduce((sum, t) => sum + singleProb(t), 0), def.numbers.reduce((sum, t) => sum + doubleProb(t), 0)],
])) as Record<BuildingKind, [number, number]>;
function frequency(kind: BuildingKind, share: number) {
  const [one, two] = probabilities[kind];
  return one + share * (two - one);
}
function millRoute(route: Route) {
  return route === 'double' || route === 'carpenter' || route === 'pickle';
}
function sourceCount(def: BuildingDef, p: ValleyPlayerState) {
  if (!def.combo) return 1;
  let count = 0;
  for (const k of def.combo) count += p.buildings[k];
  return count;
}
function payment(def: BuildingDef, p: ValleyPlayerState, _n: number) {
  const tag = def.category === 'field' ? 'dock' : def.category === 'shop' ? 'teahouse' : 'lantern';
  return def.payout * sourceCount(def, p) + Number(p.landmarks.includes(tag));
}

// Reused scratch for a synchronous decision. Moving to a different action or game
// invalidates all cached roll values. Never stores observations across decisions.
const balances = new Float64Array(4);
const raw = new Float64Array(13);
const blank = new Uint8Array(13);

function rollUtility(state: ValleyState, t: number) {
  if (!Number.isNaN(raw[t])) return raw[t];
  const idx = state.currentTurnIdx;
  const ps = state.players;
  const p = ps[idx];
  const n = ps.length;
  const cards = activeAt[t];
  for (let i = 0; i < n; i++) balances[i] = ps[i].coins;
  for (let step = 1; step < n; step++) {
    const i = (idx + step) % n;
    for (const def of cards) {
      const count = ps[i].buildings[def.kind];
      if (def.category !== 'food' || count === 0) continue;
      const paid = Math.min(balances[idx], count * payment(def, ps[i], n));
      balances[idx] -= paid;
      balances[i] += paid;
    }
  }
  const afterFood = balances[idx];
  for (const def of cards) {
    if (def.category === 'field') {
      for (let i = 0; i < n; i++) {
        const count = ps[i].buildings[def.kind];
        if (count) balances[i] += count * payment(def, ps[i], n);
      }
    } else if (def.category === 'shop' && p.buildings[def.kind]) {
      balances[idx] += p.buildings[def.kind] * payment(def, p, n);
    }
  }
  if (t <= 3 && p.landmarks.includes('bridge')) balances[idx]++;
  for (const def of cards) {
    if (def.category !== 'estate' || !p.buildings[def.kind]) continue;
    let richest = -1;
    for (let step = 1; step < n; step++) {
      const i = (idx + step) % n;
      if (def.estate === 'each') {
        const paid = Math.min(def.payout, balances[i]);
        balances[i] -= paid;
        balances[idx] += paid;
      } else if (richest < 0 || balances[i] > balances[richest]) richest = i;
    }
    if (richest >= 0) {
      const paid = Math.min(def.payout, balances[richest]);
      balances[richest] -= paid;
      balances[idx] += paid;
    }
  }
  blank[t] = Number(balances[idx] === afterFood);
  if (blank[t] && p.landmarks.includes('granary')) balances[idx] += 2;
  let otherGain = 0;
  for (let i = 0; i < n; i++) if (i !== idx) otherGain += balances[i] - ps[i].coins;
  let score = balances[idx] - p.coins - 0.58 * otherGain / (n - 1);
  // If settlement is imminent, crossing a visible purchase threshold is often
  // worth more than an extra coin or an unused token.
  if (state.finalRound) {
    let before = 0, after = 0;
    for (const id of state.landmarkRow) {
      const lm = LANDMARK_BY_ID[id];
      if (p.coins >= lm.cost) before = Math.max(before, lm.fame);
      if (balances[idx] >= lm.cost) after = Math.max(after, lm.fame);
    }
    score += 4 * (after - before);
  }
  raw[t] = score;
  return score;
}

function chooseDice(route: Route, state: ValleyState, legal: ValleyAction[]) {
  const p = state.players[state.currentTurnIdx];
  const dice = state.dice;
  const nudge = p.landmarks.includes('shrine') ? 2 : 1;
  const cap = LUCK_CAP + (nudge === 2 ? SHRINE_LUCK_BONUS : 0);
  const token = state.finalRound ? 0 : p.luck >= cap ? 0.72 : 1.05;
  const extra = p.landmarks.includes('observatory') ? (state.finalRound ? 8 : 4.4) : 0;
  raw.fill(NaN);
  function worth(t: number, used: boolean) {
    const value = rollUtility(state, t);
    return value + (blank[t] && p.luck - Number(used) < cap ? token : 0) - (used ? token : 0);
  }
  // Expected unmodified roll, plus an estimate of the option to nudge on the
  // next roll. Actual nudge choices below use individual legal faces exactly.
  function expected(count: 1 | 2) {
    let value = count === 2 ? extra / 6 : 0;
    const low = count, high = 6 * count;
    for (let t = low; t <= high; t++) {
      const keep = worth(t, false);
      let best = keep;
      if (p.luck) {
        for (let d = 1; d <= nudge; d++) {
          if (t - d >= low) best = Math.max(best, worth(t - d, true));
          if (t + d <= high) best = Math.max(best, worth(t + d, true));
        }
      }
      value += (count === 1 ? singleProb(t) : doubleProb(t)) * (keep + 0.88 * (best - keep));
    }
    return value;
  }
  if (state.phase === 'roll') {
    if (route === 'single') return legal[0];
    const b = p.buildings;
    let policy = 0;
    if (route === 'double') policy = 1.05;
    if ((route === 'carpenter' && b.carpenter) || (route === 'pickle' && b.pickle)) policy = 0.35;
    return expected(2) + policy > expected(1) ? legal[1] : legal[0];
  }
  const faces = dice!;
  const total = faces[0] + (faces[1] ?? 0);
  let best = legal[0], bestScore = -Infinity;
  for (const action of legal) {
    let value: number;
    if (action.type === 'keep') value = worth(total, false) + (faces[0] === faces[1] ? extra : 0);
    else if (action.type === 'reroll') value = expected(faces.length as 1 | 2) - 0.05;
    else if (action.type === 'nudge') {
      value = worth(total + action.delta, true);
      if (faces[action.die] + action.delta === faces[1 - action.die]) value += extra;
    } else continue;
    if (value > bestScore + 1e-8) { best = action; bestScore = value; }
  }
  return best;
}

// Public holdings give a cheap forecast of opponents' dice, with uncertainty
// for either option. An opponent's intended route is never passed to this bot.
function estimatedDouble(p: ValleyPlayerState) {
  if (!p.windmill) return 0;
  const b = p.buildings;
  const high = b.pond + b.tea + 0.6 * b.mine + b.fair + b.pickle * (b.rice + b.tea)
    + b.carpenter * (b.bamboo + b.mine) + Number(p.landmarks.includes('observatory'));
  const low = 0.5 * b.rice + 0.45 * b.ranch + 0.5 * b.bakery + b.grocery + b.weaver * b.ranch;
  return Math.max(0.12, Math.min(0.93, 0.34 + 0.25 * high - 0.14 * low));
}
function preference(route: Route, def: BuildingDef, p: ValleyPlayerState, earn: number, n: number) {
  if (earn <= 0.0001) return 0;
  const k = def.kind;
  if (route === 'food' && def.category === 'food') return 4.8 / (1 + 0.30 * p.buildings[k]);
  if (route === 'estate' && def.category === 'estate') return 5.7;
  if (route === 'double' && def.category !== 'food' && !probabilities[k][0]) return 3.3;
  if (route === k) return 6 / (1 + 0.45 * p.buildings[k]);
  if ((route === 'weaver' && k === 'ranch') || (route === 'carpenter' && (k === 'bamboo' || k === 'mine'))
       || (route === 'pickle' && (k === 'rice' || k === 'tea'))) return 2.9 / (1 + 0.22 * p.buildings[k]);
  if (route === 'single' && probabilities[k][0] && buildingCost(def, n) <= 2) return 1;
  return 0;
}
function landmarkIncome(id: LandmarkId, p: ValleyPlayerState, own: number, others: number, n: number) {
  if (id === 'post') return 1;
  if (id === 'bridge') return 0.5 * (1 - own) + own / 12;
  if (id === 'observatory') return p.windmill ? 0.75 + own * 0.65 : 0.16;
  if (id === 'bell') return 0.95;
  if (id === 'shrine') return p.luck ? 0.7 : 0.35;
  if (id === 'granary') return Math.max(0.36, 1.22 - 0.1 * (p.buildings.bakery + p.buildings.grocery + p.buildings.ranch));
  const category = id === 'dock' ? 'field' : id === 'teahouse' ? 'shop' : id === 'lantern' ? 'food' : undefined;
  if (!category) return 0;
  let value = 0;
  for (const def of BUILDINGS) {
    const copies = p.buildings[def.kind];
    if (!copies || def.category !== category) continue;
    if (category !== 'food') value += copies * frequency(def.kind, own);
    if (category !== 'shop') value += copies * (n - 1) * frequency(def.kind, others);
  }
  return value;
}

function chooseBuild(route: Route, state: ValleyState, legal: ValleyAction[], rng: () => number) {
  const idx = state.currentTurnIdx;
  const ps = state.players, n = ps.length, p = ps[idx], b = p.buildings;
  const WINDMILL_COST = windmillCost(n);
  let cheapest = Infinity, leader = 0, potentialOthers = 0;
  for (const id of state.landmarkRow) cheapest = Math.min(cheapest, LANDMARK_BY_ID[id].cost);
  for (const q of ps) {
    leader = Math.max(leader, q.fame);
    if (q !== p) potentialOthers += estimatedDouble(q);
  }
  const others = potentialOthers / (n - 1);
  const round = 1 + Math.floor((state.turnCount - 1) / n);
  const turns = Math.max(1.5, Math.min(9, 12 - 0.36 * round, 1.8 + 0.95 * (state.config.targetFame - leader)));
  const doublePlan = millRoute(route);
  let own = route === 'single' ? 0 : estimatedDouble(p);
  if (doublePlan) own = Math.max(own, p.windmill ? 0.82 : 0.64);
  else if (!p.windmill && route === 'estate' && state.market.some(s => s.kind === 'fair')) own = 0.50;
  let built = -2;
  for (const def of BUILDINGS) built += b[def.kind];
  const hurry = route === 'rush' ? 1.3 + 1.05 * Math.max(0, built - 1) : 0;
  const near = Math.max(0, 3 - Math.max(0, cheapest - p.coins));
  const save = 0.35 + 0.48 * built + near * (built ? 0.65 : 0.15) + hurry;
  const hasHigh = b.pond + b.tea + b.mine + b.fair + b.carpenter * (b.bamboo + b.mine) + b.pickle * (b.rice + b.tea);
  const dormant = b.fair + b.carpenter * (b.bamboo + b.mine) + b.pickle * (b.rice + b.tea);
  let packageKind: BuildingKind | undefined;
  if (route === 'hybrid' && !p.windmill && turns >= 4 && !state.finalRound) {
    let bestPackage = 0;
    for (const stall of state.market) {
      const def = BUILDING_BY_KIND[stall.kind];
      if (probabilities[def.kind][0] || def.category === 'food') continue;
      const expected = def.category === 'estate' ? def.payout * (n - 1) * 0.88
        : payment(def, p, n);
      const gross = expected * frequency(def.kind, 1) * 1.5;
      const foregone = 0.1 * b.bakery + 0.10 * b.rice + 0.18 * b.grocery;
      const value = (gross - foregone) * turns + 1.5 - buildingCost(def, n) - 0.60 * WINDMILL_COST;
      if (value > bestPackage) { bestPackage = value; packageKind = def.kind; }
    }
    if (packageKind) own = Math.max(own, 0.63);
  }
  let best = legal[0], bestScore = 0;
  const constructionScale = Math.min(1, turns / 5);
  for (const action of legal) {
    let value = 0;
    if (action.type === 'landmark') {
      const lm = LANDMARK_BY_ID[action.id];
      value = 2.6 + lm.fame * 3.8 - lm.cost * 0.65 + Math.min(5, turns) * landmarkIncome(action.id, p, own, others, n);
      if (route === 'rush') value += 4;
      if (p.fame + lm.fame >= state.config.targetFame) value += 80 + 4 * lm.fame;
      if (state.finalRound) value = 100 * lm.fame - lm.cost;
      if (!state.finalRound && leader + 3 >= state.config.targetFame) value += 2;
    } else if (action.type === 'windmill' && !state.finalRound && route !== 'single') {
      if (dormant && (doublePlan || route === 'estate' || route === 'hybrid')) {
        value = (16 + Math.min(3, dormant) - WINDMILL_COST) * constructionScale - 0.35 * save;
      } else if (doublePlan) {
        value = (route === 'double' ? 15 : 3.5 + 3 * Math.min(2, hasHigh))
          + (route === 'carpenter' ? 0.9 * b.bamboo : 0) - WINDMILL_COST;
        value *= constructionScale;
        value -= 0.45 * save;
      } else if (hasHigh || packageKind || p.landmarks.includes('observatory') || (route === 'estate' && state.market.some(s => s.kind === 'fair'))) {
        value = (1.2 * Math.min(4, hasHigh) + (p.landmarks.includes('observatory') ? 1.25 : 0)
          + (route === 'estate' && !b.fair ? 0.65 : 0) + (packageKind ? 1.6 : 0)) * turns * 0.45 - WINDMILL_COST - save;
      }
    } else if (action.type === 'buy' && !state.finalRound) {
      const def = BUILDING_BY_KIND[action.kind], k = def.kind;
      const a = frequency(k, own), r = frequency(k, others);
      const rate = payment(def, p, n);
      let earn = 0;
      if (def.category === 'field') earn = rate * (1.13 * a + (n - 1) * r);
      if (def.category === 'shop') earn = rate * 1.35 * a;
      if (def.category === 'food') earn = rate * (n - 1) * r * (1 + 0.55 / (n - 1)) / (1.18 + 0.22 * b[k]);
      if (def.category === 'estate') {
        earn = def.payout * (def.estate === 'each' ? n - 1 : 1) * a * 1.40 * (1 + 0.55 / (n - 1))
          * (def.estate === 'each' ? 0.77 : 0.81);
      }
      // Adding a feedstock increases every matching workshop already in town.
      if (def.category === 'field') {
        for (const shop of linkedShops[k]) earn += b[shop.kind] * shop.payout * 1.28 * frequency(shop.kind, own);
      }
      const focus = preference(route, def, p, earn, n);
      value = earn * turns + focus * constructionScale - buildingCost(def, n) - save;
      if (packageKind === k) value += 2.5 * constructionScale;
      if (!p.windmill && dormant && (doublePlan || route === 'estate' || route === 'hybrid')) value -= 12;
      if (route === 'single' && !probabilities[k][0]) value -= 5;
      if (route === 'double' && !p.windmill && cheapest > p.coins && built >= 1) value -= 5;
      if (doublePlan && !p.windmill && !probabilities[k][0]) value -= WINDMILL_COST * 0.35;
      if (!doublePlan && route !== 'estate' && !p.windmill && def.category !== 'food'
          && !probabilities[k][0] && others > 0.35 && def.category === 'field') value += 0.4;
      if (def.combo && sourceCount(def, p) === 0 && !p.landmarks.includes('teahouse')) value = -1;
    } else continue;
    // A seeded tie break removes market-order preference while keeping all
    // substantive choices deterministic conditional on the public state.
    if (value > 0) value += 0.00001 * rng();
    if (value > bestScore) { bestScore = value; best = action; }
  }
  return best;
}
const linkedShops = Object.fromEntries(BUILDINGS.map(def => [
  def.kind, BUILDINGS.filter(shop => shop.combo?.includes(def.kind)),
])) as Record<BuildingKind, BuildingDef[]>;

export function chooseRoute(route: Route, state: ValleyState, legal: ValleyAction[], rng: () => number): ValleyAction {
  if (!legal.length) throw Error('Active route received no legal actions');
  if (legal.length === 1) return legal[0];
  if (state.phase === 'build') return chooseBuild(route, state, legal, rng);
  return chooseDice(route, state, legal);
}
