import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { valleyEngine as engine } from '../../packages/shared/src/games/valley/engine.js';
import { BUILDINGS, BUILDING_BY_KIND, LANDMARKS, LANDMARK_BY_ID, START_COINS_BY_COUNT, buildingCost, buildingPrice, marketRowOf, defaultTargetFame, windmillCost } from '../../packages/shared/src/games/valley/data.js';
import { chooseRoute, routes, type Route } from '../../packages/shared/src/games/valley/routeBot.js';
import type { ValleyState, ValleyAction, LandmarkId, BuildingKind } from '../../packages/shared/src/games/valley/types.js';
import { reviewWeights } from './weights.js';
import { normalBuild, weights } from './normal.js';
export type Group = 'normal' | 'league' | 'hard';
type Policy = Route | 'normal' | 'hard';
type Numbers = Partial<Record<LandmarkId, number>>;
export type Options = {
  coins?: number[];
  prices?: Numbers;
  fame?: Numbers;
  buildings?: Partial<Record<BuildingKind, number>>;
  calibrated?: boolean;
  normalGranary?: number;
};
export const stageSeeds = { align: 0x100df110, cross: 0xf774dd19, stress: 0x65cd01a0, lock: 0x8aa98213, baseline: 0x127b11dd, screen: 0x89eb5fa9, refine: 0xbed434d2, calibrate: 0xf5161869, confirm: 0xd360c9fc, precision: 0x57da7162 };
export type Stage = keyof typeof stageSeeds;
const previous = JSON.parse(readFileSync(new URL('../valley-balance-v4/v04.json', import.meta.url), 'utf8'));
export function mix(x: number) {
  x = Math.imul(x ^ (x >>> 16), 0x21f0aaad);
  x = Math.imul(x ^ (x >>> 15), 0x735a2d97);
  return (x ^ (x >>> 15)) >>> 0;
}
export function stream(x: number) { return () => mix(x = (x + 0x9e3779b9) >>> 0) / 2 ** 32; }
function shuffle<T>(items: T[], rng: () => number) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
function lineup(n: number, group: Group, g: number, seed: number): Policy[] {
  if (group === 'normal')
    return Array(n).fill('normal');
  if (group === 'hard')
    return Array.from({ length: n }, (_, i) => i === g % n ? 'hard' : 'normal');
  const rng = stream(mix(seed ^ Math.floor(g / 9) ^ 0x3529ac7b));
  const order = shuffle([...routes], rng), offsets = shuffle(routes.map((_, i) => i), rng);
  return offsets.slice(0, n).map(i => order[(i + g % 9) % 9]);
}
function observable({ logs, startedAt, ...rest }: ValleyState) {
  return { ...rest, logs: logs.map(({ id, ...log }) => log) };
}
export function fromFile(n: number): Options {
  const v = JSON.parse(readFileSync(new URL('./v05.json', import.meta.url), 'utf8'));
  assert.equal(v.version, '0.5');
  for (const k of ['rowStalls', 'windmill', 'targetFame', 'hardRoute', 'hardPolicy'])
    assert.deepEqual(v[k], previous[k]);
  assert.deepEqual(v.abilityParams, { bridgeToll: 1, granaryPass: 2, postDiscount: 1, shrineLuck: 1 });
  const o: Options = { coins: v.startCoins[n], prices: {}, fame: {}, buildings: {} };
  for (const lm of LANDMARKS) {
    o.prices![lm.id] = v.landmarks[lm.id].cost;
    o.fame![lm.id] = v.landmarks[lm.id].fame;
  }
  for (const b of BUILDINGS) {
    const { cost, duelCost, ...rest } = v.buildings[b.kind];
    assert.deepEqual(rest, { copies: b.copies, numbers: b.numbers, payout: b.payout });
    o.buildings![b.kind] = n === 2 ? duelCost : cost;
  }
  return o;
}
function configure(n: number, o: Options) {
  assert.equal(windmillCost(n), previous.windmill[n]);
  assert.equal(defaultTargetFame(n), previous.targetFame[n]);
  for (const lm of LANDMARKS) {
    lm.cost = o.prices?.[lm.id] ?? previous.landmarks[lm.id].cost;
    lm.fame = o.fame?.[lm.id] ?? previous.landmarks[lm.id].fame;
  }
  for (const b of BUILDINGS) {
    b.cost = (n > 2 ? o.buildings?.[b.kind] : undefined) ?? previous.buildings[b.kind].cost;
    b.duelCost = (n === 2 ? o.buildings?.[b.kind] : undefined) ?? previous.buildings[b.kind].duelCost;
  }
  START_COINS_BY_COUNT[n] = o.coins ?? previous.startCoins[n];
  const valuation = reviewWeights(n, o.calibrated === true, o.normalGranary);
  Object.assign(globalThis, { __valleyReview: valuation });
  Object.assign(weights, valuation.normal);
}
function emptyEvents() {
  return { bridgeOthers: 0, toll: 0, granaryTurns: 0, pass: 0, postTurns: 0, saved: 0, shrineTurns: 0, charms: 0, shrineNudges: 0 };
}
export function simulate(stage: Stage, n: number, group: Group, games: number, firstGame: number, o: Options) {
  // For alignment the independent reference uses the live defaults, verified before overrides.
  if (stage === 'align') {
    assert.deepEqual(o, {});
    assert.deepEqual(START_COINS_BY_COUNT[n], previous.startCoins[n]);
    for (const l of LANDMARKS)
      assert.deepEqual({ cost: l.cost, fame: l.fame }, previous.landmarks[l.id]);
    for (const b of BUILDINGS)
      assert.deepEqual({ cost: b.cost, duelCost: buildingCost(b, 2), payout: b.payout, numbers: b.numbers, copies: b.copies }, previous.buildings[b.kind]);
  }
  configure(n, o);
  const seed = mix(stageSeeds[stage] ^ n * 0x34abf ^ { normal: 0x046141b2, league: 0x9938ac97, hard: 0x77121d09 }[group]);
  const seats = Array.from({ length: n }, (_, i) => ({ seatIndex: i, userId: String(i), nickname: String(i), avatarId: 'fox', isBot: true, isHost: i === 0, ready: true, connected: true }));
  const keys = group === 'normal' ? ['normal'] : group === 'hard' ? ['normal', 'hard'] : routes;
  const counts = {
    games: 0, rounds: 0, squares: 0, turns: 0, extra: 0, actions: 0,
    seats: Array(n).fill(0) as number[],
    landmarks: Object.fromEntries(LANDMARKS.map(l => [l.id, { seen: 0, built: 0, won: 0 }])),
    policy: Object.fromEntries(keys.map(k => [k, { entries: 0, wins: 0, rolls: 0, two: 0, seats: Array(n).fill(0) as number[] }])),
    events: Object.fromEntries(keys.map(k => [k, emptyEvents()])),
    latency: {} as Record<number, number>, buildLatency: {} as Record<number, number>,
  };
  for (let g = firstGame; g < firstGame + games; g++) {
    const key = mix(seed ^ mix(g)), init = mix(key ^ 0xa3512927), play = mix(key ^ 0x79a1320c), decide = mix(key ^ 0x5a0324a6);
    const die = stream(play), rng = stream(decide), refDie = stream(play), refRng = stream(decide);
    let s = engine.createInitialState(seats, engine.getDefaultConfig(), stream(init));
    let ref = (stage === 'align' || stage === 'cross') ? engine.createInitialState(seats, engine.getDefaultConfig(), stream(init)) : null;
    if (ref) {
      assert.deepEqual(observable(s), observable(ref));
      assert.equal(s.market.length, 16);
      for (const m of s.market)
        assert.deepEqual([m.count, m.row], [BUILDING_BY_KIND[m.kind].copies, marketRowOf(m.kind)]);
    }
    const first = s.startTurnIdx, policies = lineup(n, group, g, seed);
    const pos = (i: number) => (i - first + n) % n;
    const bySeat = (i: number) => counts.events[policies[pos(i)]];
    let rounds = 1;
    for (let step = 0; s.phase !== 'finished'; step++) {
      assert.ok(step < 5000);
      const i = s.currentTurnIdx, p = s.players[i], pol = policies[pos(i)], phase = s.phase;
      const measure = pol === 'hard' && stage !== 'align';
      const t0 = measure ? performance.now() : 0;
      const v = engine.projectStateForViewer(s, i);
      const legal = engine.getLegalActions(v, i);
      const action: ValleyAction = pol === 'normal' && phase === 'build' && stage !== 'confirm' && stage !== 'precision' ? normalBuild(v, legal)
        : pol === 'normal' || pol === 'hard' ? engine.chooseBotAction(v, i, rng, pol)! : chooseRoute(pol, v, legal, rng);
      if (measure) {
        const us = Math.ceil((performance.now() - t0) * 1000);
        counts.latency[us] = (counts.latency[us] ?? 0) + 1;
        if (phase === 'build')
          counts.buildLatency[us] = (counts.buildLatency[us] ?? 0) + 1;
      }
      if (!legal.includes(action))
        assert.ok(legal.some(a => JSON.stringify(a) === JSON.stringify(action)));
      if (ref) {
        const view = engine.projectStateForViewer(ref, i), actions = engine.getLegalActions(view, i);
        assert.deepEqual(view.landmarkDeck, []);
        assert.deepEqual(observable(v), observable(view));
        assert.deepEqual(legal, actions);
        const native = pol === 'normal' || pol === 'hard' ? engine.chooseBotAction(ref, i, refRng, pol)! : chooseRoute(pol, view, actions, refRng);
        assert.deepEqual(action, native, 'choice ' + [n, group, g, step]);
        ref = engine.applyAction(ref, i, native, refDie).state;
      }
      const next = engine.applyAction(s, i, action, die).state;
      if (ref)
        assert.deepEqual(observable(next), observable(ref));
      const stat = counts.policy[pol], e = bySeat(i);
      if (action.type === 'roll') {
        stat.rolls++;
        stat.two += Number(action.dice === 2);
      }
      if (action.type === 'nudge' && p.landmarks.includes('shrine'))
        e.shrineNudges++;
      if (phase === 'build') {
        if (p.landmarks.includes('granary')) {
          e.granaryTurns++;
          e.pass += Number(action.type === 'pass');
        }
        if (p.landmarks.includes('post')) {
          e.postTurns++;
          if (action.type === 'buy')
            e.saved += buildingCost(BUILDING_BY_KIND[action.kind], n) - buildingPrice(BUILDING_BY_KIND[action.kind], n, p);
        }
        for (const owner of s.players)
          if (owner.seatIndex !== i && owner.landmarks.includes('bridge')) {
            const ev = bySeat(owner.seatIndex);
            ev.bridgeOthers++;
            if (action.type === 'landmark')
              ev.toll += next.players[owner.seatIndex].coins - owner.coins;
          }
        if (next.phase !== 'finished') {
          const j = next.currentTurnIdx, q = next.players[j];
          if (j === i)
            counts.extra++;
          else if (j === first)
            rounds++;
          if (q.landmarks.includes('shrine')) {
            const ev = bySeat(j);
            ev.shrineTurns++;
            ev.charms += q.luck - s.players[j].luck;
          }
        }
      }
      counts.actions++;
      s = next;
    }
    if (ref)
      assert.deepEqual(engine.extractMatchResult(s), engine.extractMatchResult(ref));
    const winner = s.winnerSeatIndex!;
    counts.seats[pos(winner)]++;
    counts.policy[policies[pos(winner)]].wins++;
    for (const [j, pol] of policies.entries()) {
      counts.policy[pol].entries++;
      counts.policy[pol].seats[j]++;
    }
    for (const l of LANDMARKS)
      if (!s.landmarkDeck.includes(l.id))
        counts.landmarks[l.id].seen++;
    for (const p of s.players)
      for (const l of p.landmarks) {
        counts.landmarks[l].built++;
        counts.landmarks[l].won += Number(p.seatIndex === winner);
      }
    counts.rounds += rounds;
    counts.squares += rounds ** 2;
    counts.turns += s.turnCount;
    counts.games++;
  }
  assert.equal(counts.turns, counts.rounds * n + counts.extra + games);
  return { seed, counts };
}
