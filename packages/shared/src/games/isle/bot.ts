import type { BotLevel } from '../../types/common.js';
import { emptyHand, handSize, ISLE_COST, ISLE_EDGES, ISLE_HEXES, ISLE_RES, ISLE_VERTICES, islePips } from './data.js';
import { canAfford, isleRates, isleSeat, roadSpots, settleSpots, setupSeat } from './rules.js';
import type { IsleAction, IsleHand, IsleRes, IsleView } from './types.js';

type Goal = 'city' | 'settlement' | 'road' | 'dev';

/** Hard-bot tuning (picked with the scratch arena; most knobs barely matter, offers do). */
const ISLE_HARD = { div: true, port: true, growth: true, army: true, longest: true, robber: true, steal: true, cap: true, margin: true, knight: true, offers: true, give2: true };
const H = (c: { level: BotLevel }, k: keyof typeof ISLE_HARD) => c.level === 'hard' && ISLE_HARD[k];
const ISLE_TUNE = { growth: 0.3, city: 2.3, settle: 2.2, dev: 1.05, margin: 0.25, cap: 7, offers: 2, race: 0 };
const GROWTH = ISLE_TUNE.growth;

interface Ctx {
  v: IsleView;
  me: number;
  hand: IsleHand;
  level: BotLevel;
  rng: () => number;
  /** My production in dice pips per resource (cities count double, the robber's hex is skipped). */
  prod: IsleHand;
  weight: Record<IsleRes, number>;
  rates: IsleHand;
  points: number;
}

function production(v: IsleView, seat: number): IsleHand {
  const out = emptyHand();
  v.buildings.forEach((b, vtx) => {
    if (b?.seat !== seat) return;
    for (const h of ISLE_VERTICES[vtx].hexes) {
      const t = v.board.terrain[h];
      if (t === 'desert' || h === v.robber) continue;
      out[t] += islePips(v.board.numbers[h]) * (b.kind === 'city' ? 2 : 1);
    }
  });
  return out;
}

/** Rarer resources on this island are worth more; early on wood and brick matter, later wheat and ore. */
function weights(v: IsleView, level: BotLevel, points: number): Record<IsleRes, number> {
  const total = emptyHand();
  ISLE_HEXES.forEach((h) => {
    const t = v.board.terrain[h.id];
    if (t !== 'desert') total[t] += islePips(v.board.numbers[h.id]);
  });
  const avg = ISLE_RES.reduce((n, r) => n + total[r], 0) / 5;
  const early = points <= 4;
  const phase: Record<IsleRes, number> =
    level === 'easy'
      ? { wood: 1, brick: 1, cotton: 1, wheat: 1, ore: 1 }
      : early
        ? { wood: 1.15, brick: 1.15, cotton: 0.95, wheat: 1.1, ore: 0.9 }
        : { wood: 0.9, brick: 0.9, cotton: 0.95, wheat: 1.15, ore: 1.2 };
  const out = {} as Record<IsleRes, number>;
  for (const r of ISLE_RES) {
    const scarce = level === 'easy' ? 1 : Math.max(0.75, Math.min(1.5, avg / Math.max(1, total[r])));
    out[r] = scarce * phase[r];
  }
  return out;
}

function context(v: IsleView, level: BotLevel, rng: () => number): Ctx {
  const me = v.viewer!;
  const points = v.myPoints ?? 0;
  return {
    v,
    me,
    hand: v.hand!,
    level,
    rng,
    prod: production(v, me),
    weight: weights(v, level, points),
    rates: isleRates(v, me),
    points,
  };
}

const portAt = (v: IsleView, vtx: number) => v.board.ports.find((p) => ISLE_VERTICES[vtx].edges.includes(p.edge)) ?? null;

/** Raw production value of a corner (no diversity or harbour bonus). */
function rawSite(c: Ctx, vtx: number) {
  let val = 0;
  for (const h of ISLE_VERTICES[vtx].hexes) {
    const t = c.v.board.terrain[h];
    if (t !== 'desert' && h !== c.v.robber) val += islePips(c.v.board.numbers[h]) * c.weight[t];
  }
  return val;
}

/** Hard bots also look at the open corners two roads away: room to grow. */
function growth(c: Ctx, vtx: number) {
  let best = 0;
  for (const a of ISLE_VERTICES[vtx].adj)
    for (const b of ISLE_VERTICES[a].adj)
      if (b !== vtx && !ISLE_VERTICES[vtx].adj.includes(b) && openSite(c.v, b)) best = Math.max(best, rawSite(c, b));
  return best;
}

/** How good a corner is for a new settlement. */
function siteValue(c: Ctx, vtx: number, setup = false) {
  const { v } = c;
  let val = 0;
  const here = emptyHand();
  for (const h of ISLE_VERTICES[vtx].hexes) {
    const t = v.board.terrain[h];
    if (t === 'desert') continue;
    let pips = islePips(v.board.numbers[h]);
    if (h === v.robber && c.level !== 'easy') pips *= 0.45;
    here[t] += pips;
    let w = c.weight[t];
    if (c.level !== 'easy' && c.prod[t] === 0) w *= H(c, 'div') ? 1.4 : 1.25;
    val += pips * w;
  }
  const port = portAt(v, vtx);
  if (port && c.level !== 'easy') {
    if (port.kind === 'any') val += H(c, 'port') ? 1.6 : 1;
    else val += 0.3 * (c.prod[port.kind] + here[port.kind]);
  }
  if (setup && H(c, 'growth')) val += GROWTH * growth(c, vtx);
  return val;
}

/** Free corner that satisfies the distance rule (ignoring whether a road reaches it yet). */
const openSite = (v: IsleView, vtx: number) => !v.buildings[vtx] && !ISLE_VERTICES[vtx].adj.some((o) => v.buildings[o]);

/** Value of building a road on `e`: best open site within a few more roads, discounted by distance. */
function roadValue(c: Ctx, e: number, from: number | null = null) {
  const { v, me } = c;
  const { a, b } = ISLE_EDGES[e];
  const ends = from === null ? [a, b] : [a === from ? b : a];
  let best = 0;
  for (const start of ends) {
    const dist = new Map<number, number>([[start, 0]]);
    const queue = [start];
    while (queue.length) {
      const x = queue.shift()!;
      const d = dist.get(x)!;
      if (openSite(v, x)) best = Math.max(best, siteValue(c, x) * Math.pow(0.5, d));
      if (d >= 3) continue;
      const bld = v.buildings[x];
      if (bld && bld.seat !== me) continue;
      for (const oe of ISLE_VERTICES[x].edges) {
        if (oe === e || (v.roads[oe] !== null && v.roads[oe] !== me)) continue;
        const y = ISLE_EDGES[oe].a === x ? ISLE_EDGES[oe].b : ISLE_EDGES[oe].a;
        if (dist.has(y)) continue;
        dist.set(y, d + (v.roads[oe] === me ? 0 : 1));
        queue.push(y);
      }
    }
  }
  return best;
}

function pickRoad(c: Ctx, spots: number[], from: number | null = null) {
  if (!spots.length) return null;
  if (c.level === 'easy' && c.rng() < 0.4) return spots[Math.floor(c.rng() * spots.length)];
  let best = spots[0];
  let bestVal = -1;
  for (const e of spots) {
    const val = roadValue(c, e, from) + c.rng() * 0.01;
    if (val > bestVal) {
      bestVal = val;
      best = e;
    }
  }
  return best;
}

function pickSite(c: Ctx, spots: number[], setup = false) {
  if (!spots.length) return null;
  const ranked = spots.map((x) => ({ x, val: siteValue(c, x, setup) + c.rng() * 0.01 })).sort((p, q) => q.val - p.val);
  if (c.level === 'easy') return ranked[Math.floor(c.rng() * Math.min(6, ranked.length))].x;
  return ranked[0].x;
}

function cityTarget(c: Ctx) {
  let best: number | null = null;
  let bestVal = -1;
  c.v.buildings.forEach((b, vtx) => {
    if (b?.seat !== c.me || b.kind !== 'settlement') return;
    let val = 0;
    for (const h of ISLE_VERTICES[vtx].hexes) {
      const t = c.v.board.terrain[h];
      if (t !== 'desert' && h !== c.v.robber) val += islePips(c.v.board.numbers[h]) * c.weight[t];
    }
    if (val > bestVal) {
      bestVal = val;
      best = vtx;
    }
  });
  return best === null ? null : { vtx: best as number, val: bestVal };
}

const missing = (hand: IsleHand, cost: IsleHand) => {
  const out = emptyHand();
  for (const r of ISLE_RES) out[r] = Math.max(0, cost[r] - hand[r]);
  return out;
};

interface Plan {
  goal: Goal;
  cost: IsleHand;
  score: number;
}

function plans(c: Ctx): Plan[] {
  const { v, me, hand } = c;
  const p = isleSeat(v, me)!;
  const n = v.players.length;
  const out: Plan[] = [];
  const eta = (cost: IsleHand) => {
    const miss = missing(hand, cost);
    let t = 0;
    for (const r of ISLE_RES) if (miss[r]) t += miss[r] / Math.max(0.1, (c.prod[r] * n) / 36);
    return Math.min(t, 3 + handSize(miss) * 1.5);
  };
  const city = cityTarget(c);
  if (city && p.pieces.city > 0) out.push({ goal: 'city', cost: ISLE_COST.city, score: ((c.level === 'hard' ? ISLE_TUNE.city : 2.3) + city.val * 0.12) / (1 + eta(ISLE_COST.city)) });
  const spots = settleSpots(v, me);
  if (spots.length && p.pieces.settlement > 0) {
    const best = Math.max(...spots.map((x) => siteValue(c, x)));
    out.push({ goal: 'settlement', cost: ISLE_COST.settlement, score: ((c.level === 'hard' ? ISLE_TUNE.settle : 2.2) + best * 0.1) / (1 + eta(ISLE_COST.settlement)) });
  }
  const bestSpot = spots.length ? Math.max(...spots.map((x) => siteValue(c, x))) : 0;
  if (p.pieces.road > 0 && p.pieces.settlement > 0 && (!spots.length || (c.level === 'hard' && ISLE_TUNE.race > 0))) {
    const rs = roadSpots(v, me);
    const best = rs.length ? Math.max(...rs.map((e) => roadValue(c, e))) : 0;
    // Hard bots also race for a clearly better corner before someone else takes it.
    const worth = !spots.length ? best > 0 : best > bestSpot * ISLE_TUNE.race;
    if (worth) out.push({ goal: 'road', cost: ISLE_COST.road, score: (1.1 + best * 0.08) / (1 + eta(ISLE_COST.road)) });
  }
  if (v.devLeft > 0) {
    const holder = v.largestArmy === null ? null : isleSeat(v, v.largestArmy)!;
    const race = H(c, 'army') && v.largestArmy !== me && p.knights + 1 >= 2 && (!holder || holder.knights <= p.knights + 1);
    out.push({ goal: 'dev', cost: ISLE_COST.dev, score: (race ? 1.5 : c.level === 'hard' ? ISLE_TUNE.dev : 1.05) / (1 + eta(ISLE_COST.dev)) });
  }
  // Longest road race: a road that extends my best trail is worth a little more late in the game.
  if (H(c, 'longest') && p.pieces.road > 0 && p.roadLength >= 4 && v.longestRoad !== me) {
    const holder = v.longestRoad === null ? null : isleSeat(v, v.longestRoad)!;
    if (!holder || holder.roadLength - p.roadLength <= 1)
      out.push({ goal: 'road', cost: ISLE_COST.road, score: 1.4 / (1 + eta(ISLE_COST.road)) });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** Bank trades that turn spare cards into exactly what is missing for `cost`; null if they cannot. */
function bankPlan(c: Ctx, cost: IsleHand): { give: IsleRes; get: IsleRes }[] | null {
  const miss = missing(c.hand, cost);
  const spare = emptyHand();
  for (const r of ISLE_RES) spare[r] = Math.max(0, c.hand[r] - cost[r]);
  const trades: { give: IsleRes; get: IsleRes }[] = [];
  const bank = { ...c.v.bank };
  for (const get of ISLE_RES)
    for (let k = 0; k < miss[get]; k++) {
      const give = ISLE_RES.filter((r) => r !== get && spare[r] >= c.rates[r]).sort(
        (a, b) => spare[b] - c.rates[b] - (spare[a] - c.rates[a]) || c.weight[a] - c.weight[b],
      )[0];
      if (!give || bank[get] < 1) return null;
      spare[give] -= c.rates[give];
      bank[get]--;
      trades.push({ give, get });
    }
  return trades;
}

function doGoal(c: Ctx, goal: Goal): IsleAction | null {
  const { v, me } = c;
  const pieces = isleSeat(v, me)!.pieces;
  if ((goal === 'city' && !pieces.city) || (goal === 'settlement' && !pieces.settlement) || (goal === 'road' && !pieces.road)) return null;
  if (goal === 'city') {
    const t = cityTarget(c);
    return t ? { type: 'city', vertex: t.vtx } : null;
  }
  if (goal === 'settlement') {
    const x = pickSite(c, settleSpots(v, me));
    return x === null ? null : { type: 'settle', vertex: x };
  }
  if (goal === 'road') {
    const e = pickRoad(c, roadSpots(v, me));
    return e === null ? null : { type: 'road', edge: e };
  }
  return v.devLeft > 0 ? { type: 'buy' } : null;
}

function robberHex(c: Ctx) {
  const { v, me } = c;
  const options = ISLE_HEXES.filter((h) => h.id !== v.robber);
  const touchesMe = (h: number) => ISLE_HEXES[h].vertices.some((x) => v.buildings[x]?.seat === me);
  if (c.level === 'easy') {
    const pool = options.filter((h) => !touchesMe(h.id));
    const list = pool.length ? pool : options;
    return list[Math.floor(c.rng() * list.length)].id;
  }
  const leader = Math.max(...v.players.map((p) => p.points));
  let best = options[0].id;
  let bestVal = -Infinity;
  for (const h of options) {
    const pips = islePips(v.board.numbers[h.id]);
    let val = c.rng() * 0.01;
    for (const x of h.vertices) {
      const b = v.buildings[x];
      if (!b) continue;
      const mult = b.kind === 'city' ? 2 : 1;
      if (b.seat === me) {
        val -= pips * mult * 3;
        continue;
      }
      const o = isleSeat(v, b.seat)!;
      const lead = H(c, 'robber') ? 1 + 0.3 * o.points + (o.points === leader ? 1 : 0) : 1 + 0.15 * o.points;
      val += pips * mult * lead + (o.handCount > 0 ? 1.5 : 0);
    }
    if (val > bestVal) {
      bestVal = val;
      best = h.id;
    }
  }
  return best;
}

function stealTarget(c: Ctx) {
  const opts = c.v.stealFrom.map((x) => isleSeat(c.v, x)!);
  if (c.level === 'easy') return opts[Math.floor(c.rng() * opts.length)].seatIndex;
  return opts.sort((a, b) =>
    H(c, 'steal') ? b.points - a.points || b.handCount - a.handCount : b.handCount - a.handCount,
  )[0].seatIndex;
}

function discardHand(c: Ctx, need: number): IsleHand {
  const left = { ...c.hand };
  const out = emptyHand();
  const goal = plans(c)[0]?.cost ?? ISLE_COST.city;
  for (let k = 0; k < need; k++) {
    let pick: IsleRes | null = null;
    let low = Infinity;
    for (const r of ISLE_RES) {
      if (!left[r]) continue;
      const keep =
        c.level === 'easy' ? c.rng() : (left[r] <= goal[r] ? 10 : 0) + c.weight[r] - left[r] * 0.6 + c.rng() * 0.01;
      if (keep < low) {
        low = keep;
        pick = r;
      }
    }
    left[pick!]--;
    out[pick!]++;
  }
  return out;
}

/** Should I take someone's offer? I receive `offer.give` and hand over `offer.get`. */
function answer(c: Ctx): boolean {
  const o = c.v.offer!;
  if (!canAfford(c.hand, o.get)) return false;
  const from = isleSeat(c.v, o.from)!;
  const cap = H(c, 'cap') ? ISLE_TUNE.cap : c.level === 'normal' ? 8 : 9;
  if (from.points >= cap) return false;
  const goal = plans(c)[0]?.cost ?? ISLE_COST.city;
  const miss = missing(c.hand, goal);
  let gain = 0;
  let loss = 0;
  for (const r of ISLE_RES) {
    gain += o.give[r] * (miss[r] > 0 ? 1 : 0.3 * c.weight[r]);
    const after = c.hand[r] - o.get[r];
    loss += o.get[r] * (after < goal[r] ? 1.1 : 0.35 * c.weight[r]);
  }
  const margin = H(c, 'margin') ? ISLE_TUNE.margin : c.level === 'normal' ? 0.05 : -0.4;
  return gain - loss > margin + (c.level === 'easy' ? c.rng() * 0.6 - 0.3 : 0);
}

function playDev(c: Ctx, pre: boolean): IsleAction | null {
  const { v, me } = c;
  const dev = v.dev ?? [];
  if (v.devPlayed || !dev.length) return null;
  const p = isleSeat(v, me)!;
  if (dev.includes('knight')) {
    const robbed = ISLE_HEXES[v.robber].vertices.some((x) => v.buildings[x]?.seat === me) && islePips(v.board.numbers[v.robber]) >= 2;
    const holder = v.largestArmy === null ? null : isleSeat(v, v.largestArmy)!;
    const army = v.largestArmy !== me && p.knights + 1 >= 3 && (!holder || p.knights + 1 > holder.knights);
    if (robbed || (c.level !== 'easy' && army) || (!pre && H(c, 'knight') && v.largestArmy === null && p.knights < 2 && c.rng() < 0.35))
      return { type: 'dev', card: 'knight' };
  }
  if (pre) return null;
  const top = plans(c)[0];
  if (dev.includes('road') && p.pieces.road > 0 && roadSpots(v, me).length && (!settleSpots(v, me).length || c.level === 'easy'))
    return { type: 'dev', card: 'road' };
  if (dev.includes('plenty') && top) {
    const miss = missing(c.hand, top.cost);
    const want = ISLE_RES.flatMap((r) => Array<IsleRes>(miss[r]).fill(r));
    const bank = { ...v.bank };
    const res: IsleRes[] = [];
    for (const r of [...want, 'ore', 'wheat', 'cotton', 'wood', 'brick', 'ore', 'wheat'] as IsleRes[])
      if (res.length < 2 && bank[r] > 0) {
        res.push(r);
        bank[r]--;
      }
    if (want.some((r) => v.bank[r] > 0) && res.length === 2) return { type: 'dev', card: 'plenty', res };
  }
  if (dev.includes('monopoly') && c.level !== 'easy' && top) {
    const miss = missing(c.hand, top.cost);
    let best: IsleRes | null = null;
    let bestEst = 0;
    for (const r of ISLE_RES) {
      if (!miss[r] && c.level === 'normal') continue;
      let est = 0;
      for (const o of v.players) {
        if (o.seatIndex === me) continue;
        const prod = production(v, o.seatIndex);
        const tot = ISLE_RES.reduce((n, x) => n + prod[x], 0) || 1;
        est += (o.handCount * prod[r]) / tot;
      }
      est *= miss[r] ? 1.3 : 0.8;
      if (est > bestEst) {
        bestEst = est;
        best = r;
      }
    }
    if (best && bestEst >= 3) return { type: 'dev', card: 'monopoly', res: [best] };
  }
  return null;
}

export function isleBot(v: IsleView, level: BotLevel, rng: () => number): IsleAction | null {
  const me = v.viewer;
  if (me === null || !v.hand || v.phase === 'finished') return null;
  const c = context(v, level, rng);

  if (v.phase === 'setup') {
    if (setupSeat(v) !== me) return null;
    if (v.setup.vertex === null) {
      const x = pickSite(c, settleSpots(v, me, true), true);
      return x === null ? null : { type: 'settle', vertex: x };
    }
    const e = pickRoad(c, roadSpots(v, me, v.setup.vertex), v.setup.vertex);
    return e === null ? null : { type: 'road', edge: e };
  }
  if (v.phase === 'discard') {
    const need = v.discards[me];
    return need ? { type: 'discard', hand: discardHand(c, need) } : null;
  }
  if (v.offer && v.offer.from !== me) return v.offer.answers[me] === undefined ? { type: 'answer', accept: answer(c) } : null;
  if (v.current !== me) return null;

  if (v.offer) {
    const yes = v.players.filter((p) => v.offer!.answers[p.seatIndex] === true).sort((a, b) => a.points - b.points);
    if (yes.length) return { type: 'confirm', seat: yes[0].seatIndex };
    const pending = v.players.some((p) => p.seatIndex !== me && v.offer!.answers[p.seatIndex] === undefined);
    return pending ? null : { type: 'cancel' };
  }
  if (v.freeRoads > 0) {
    const e = pickRoad(c, roadSpots(v, me));
    if (e !== null) return { type: 'road', edge: e };
  }
  if (v.phase === 'robber') return { type: 'robber', hex: robberHex(c) };
  if (v.phase === 'steal') return { type: 'steal', seat: stealTarget(c) };
  if (v.phase === 'roll') return playDev(c, true) ?? { type: 'roll' };

  // ---- main phase
  const dev = playDev(c, false);
  if (dev) return dev;
  const list = plans(c);
  const p = isleSeat(v, me)!;
  for (const [i, plan] of list.entries()) {
    if (canAfford(c.hand, plan.cost)) {
      const act = doGoal(c, plan.goal);
      if (act) return act;
    }
    if (i > 0) continue;
    // Top goal not affordable yet: trade for it, or build something cheaper that leaves it untouched.
    const trades = bankPlan(c, plan.cost);
    if (trades?.length && (level !== 'easy' || trades.every((t) => c.rates[t.give] === 4))) return { type: 'bank', ...trades[0] };
    const miss = missing(c.hand, plan.cost);
    const spare = ISLE_RES.filter((r) => c.hand[r] - plan.cost[r] >= 1).sort((a, b) => c.hand[b] - plan.cost[b] - (c.hand[a] - plan.cost[a]));
    const maxOffers = H(c, 'offers') ? ISLE_TUNE.offers : level === 'normal' ? 1 : c.rng() < 0.3 ? 1 : 0;
    const need = ISLE_RES.filter((r) => miss[r] > 0).sort((a, b) => c.weight[b] - c.weight[a]);
    if (v.offersThisTurn < maxOffers && handSize(miss) <= 2 && spare.length && need.length) {
      const give = emptyHand();
      const get = emptyHand();
      const g = spare[v.offersThisTurn % spare.length];
      give[g] = H(c, 'give2') && v.offersThisTurn > 0 && c.hand[g] - plan.cost[g] >= 3 ? 2 : 1;
      get[need[0]] = 1;
      return { type: 'offer', give, get };
    }
    const rest = list.slice(1).find((q) => canAfford(c.hand, q.cost) && ISLE_RES.every((r) => c.hand[r] - q.cost[r] >= Math.min(c.hand[r], plan.cost[r])));
    if (rest) {
      const act = doGoal(c, rest.goal);
      if (act) return act;
    }
    break;
  }
  // Too many cards to sit on through a 7: spend some.
  if (level !== 'easy' && handSize(c.hand) > 7) {
    for (const g of ['city', 'settlement', 'dev', 'road'] as Goal[]) {
      const cost = ISLE_COST[g === 'settlement' ? 'settlement' : g];
      if (!canAfford(c.hand, cost)) continue;
      if (g === 'road' && (p.pieces.road === 0 || !roadSpots(v, me).length)) continue;
      const act = doGoal(c, g);
      if (act) return act;
    }
    const top = list[0];
    const give = ISLE_RES.filter((r) => c.hand[r] >= c.rates[r] && c.hand[r] - c.rates[r] >= (top?.cost[r] ?? 0)).sort((a, b) => c.hand[b] - c.hand[a])[0];
    const get = top ? ISLE_RES.filter((r) => r !== give && missing(c.hand, top.cost)[r] > 0 && v.bank[r] > 0)[0] : undefined;
    if (give && get) return { type: 'bank', give, get };
  }
  return { type: 'end' };
}
