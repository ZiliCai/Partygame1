import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { valleyEngine as engine } from '../../packages/shared/src/games/valley/engine.js';
import { BUILDINGS, LANDMARKS, START_COINS_BY_COUNT, defaultTargetFame, windmillCost, buildingCost, marketRowOf } from '../../packages/shared/src/games/valley/data.js';
import { chooseHard } from '../../packages/shared/src/games/valley/hardBot.js';
import { chooseRoute, routes, type Route } from '../../packages/shared/src/games/valley/routeBot.js';
import type { ValleyAction, ValleyState, BuildingKind, LandmarkId } from '../../packages/shared/src/games/valley/types.js';
import { normalBuild } from './normal.js';
type Group = 'normal' | 'league' | 'hard';
type Policy = Route | 'normal' | 'hard';
export type Options = {
  coins?: number[];
  target?: number;
  windmill?: number;
  copies?: Partial<Record<BuildingKind, number>>;
  payouts?: Partial<Record<BuildingKind, number>>;
  prices?: Partial<Record<BuildingKind, number>>;
  landmarkPrices?: Partial<Record<LandmarkId, number>>;
};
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
const root = new URL('./', import.meta.url);
const baseFile = JSON.parse(readFileSync(new URL('../valley-balance-v3/v03.json', root), 'utf8'));
export function loadRules(n: number, variant: string): Options {
  if (variant === 'base')
    return {};
  if (variant === 'v04') {
    const spec = JSON.parse(readFileSync(new URL('v04.json', root), 'utf8'));
    assert.equal(spec.version, '0.4');
    assert.deepEqual(spec.rowStalls, Object.fromEntries(['low', 'high'].map(row => [row, BUILDINGS.filter(b => marketRowOf(b.kind) === row).length])));
    assert.equal(spec.hardPolicy.entry, 'chooseHard');
    assert.equal(spec.hardPolicy.module, 'packages/shared/src/games/valley/hardBot.ts');
    const options: Options = { coins: spec.startCoins[n], target: spec.targetFame[n], copies: {}, payouts: {}, prices: {}, landmarkPrices: {} };
    options.windmill = spec.windmill[n];
    for (const b of BUILDINGS) {
      const p = spec.buildings[b.kind];
      assert.deepEqual(p.numbers, b.numbers);
      options.payouts![b.kind] = p.payout;
      options.copies![b.kind] = p.copies;
      options.prices![b.kind] = n === 2 ? p.duelCost : p.cost;
    }
    for (const l of LANDMARKS) {
      assert.equal(l.fame, spec.landmarks[l.id].fame);
      options.landmarkPrices![l.id] = spec.landmarks[l.id].cost;
    }
    return options;
  }
  return JSON.parse(variant);
}
function configure(n: number, o: Options) {
  for (const b of BUILDINGS) {
    const old = baseFile.buildings[b.kind];
    assert.deepEqual({ copies: b.copies, numbers: b.numbers, payout: b.payout, cost: b.cost, duelCost: buildingCost(b, 2) }, old);
    if (o.copies?.[b.kind] !== undefined)
      b.copies = o.copies[b.kind]!;
    if (o.payouts?.[b.kind] !== undefined)
      b.payout = o.payouts[b.kind]!;
    if (o.prices?.[b.kind] !== undefined) {
      if (n === 2)
        b.duelCost = o.prices[b.kind];
      else
        b.cost = o.prices[b.kind]!;
    }
  }
  for (const l of LANDMARKS) {
    assert.deepEqual({ cost: l.cost, fame: l.fame }, baseFile.landmarks[l.id]);
    if (o.landmarkPrices?.[l.id] !== undefined)
      l.cost = o.landmarkPrices[l.id]!;
  }
  assert.deepEqual(START_COINS_BY_COUNT[n], baseFile.startCoins[n]);
  assert.equal(defaultTargetFame(n), baseFile.targetFame[n]);
  assert.equal(windmillCost(n), o.windmill ?? baseFile.windmill[n]);
  if (o.coins) {
    assert.equal(o.coins.length, n);
    START_COINS_BY_COUNT[n] = o.coins;
  }
  for (let t = 1; t <= 12; t++)
    assert.ok(BUILDINGS.filter(b => b.category === 'food' && b.numbers.includes(t)).length <= 1);
}
function lineup(n: number, group: Group, g: number, seed: number): Policy[] {
  if (group === 'normal')
    return Array(n).fill('normal');
  if (group === 'hard')
    return Array.from({ length: n }, (_, p) => p === g % n ? 'hard' : 'normal');
  const rng = stream(mix(seed ^ Math.floor(g / 9) ^ 0x3529ac7b)), order = shuffle([...routes], rng);
  return shuffle(routes.map((_, i) => i), rng).slice(0, n).map(i => order[(i + g) % 9]);
}
const suites: Record<string, number> = { align: 0x6ab7e4b2, baseline: 0x16d074fc, screen: 0xc30d6629, refine: 0x7905dc31, calibrate: 0x437f34cd, precision: 0x72ab571f, confirm: 0xeff3a18c };
function observable({ logs, startedAt, ...rules }: ValleyState) { return rules; }
export function run(suite: string, n: number, group: Group, games: number, variant: string, firstGame = 0) {
  assert.ok(Object.hasOwn(suites, suite) && [2, 3, 4].includes(n) && ['normal', 'league', 'hard'].includes(group) && Number.isSafeInteger(games) && games > 0);
  const o = loadRules(n, variant);
  configure(n, o);
  const seed = mix(suites[suite] ^ n * 0x34abf ^ { normal: 0x046141b2, league: 0x9938ac97, hard: 0x77121d09 }[group]);
  const seats = Array.from({ length: n }, (_, i) => ({ seatIndex: i, userId: String(i), nickname: String(i), avatarId: 'fox', isBot: true, isHost: i === 0, ready: true, connected: true }));
  const stats = { suite, n, group, games, firstGame, options: o, seed, rounds: 0, squared: 0, turnCount: 0, positions: Array<number>(n).fill(0), owners: 0, millGames: 0, actions: 0, soldOut: 0, extra: 0,
    policies: Object.fromEntries((group === 'normal' ? ['normal'] : group === 'hard' ? ['hard', 'normal'] : routes).map(k => [k, { entries: 0, wins: 0, rolls: 0, doubles: 0 }])) };
  const times: number[] = [], buildTimes: number[] = [];
  for (let g = firstGame; g < firstGame + games; g++) {
    const key = mix(seed ^ mix(g)), init = mix(key ^ 0xa3512927), play = mix(key ^ 0x79a1320c), choose = mix(key ^ 0x5a0324a6);
    const dice = stream(play), rng = stream(choose);
    const cfg = o.target === undefined ? engine.getDefaultConfig() : { targetFame: o.target as 8 | 10 | 12 };
    let s = engine.createInitialState(seats, cfg, stream(init));
    assert.equal(s.config.targetFame, o.target ?? defaultTargetFame(n));
    const first = s.startTurnIdx, policies = lineup(n, group, g, seed);
    let rounds = 1;
    const parallel = suite === 'align';
    let ref = parallel ? engine.createInitialState(seats, engine.getDefaultConfig(), stream(init)) : undefined;
    const refDice = stream(play), refRng = stream(choose);
    if (ref) {
      assert.deepEqual(observable(s), observable(ref));
      assert.deepEqual(s.market.map(v => [v.kind, v.row, v.count]), [...BUILDINGS].sort((a, b) => Number(marketRowOf(a.kind) === 'high') - Number(marketRowOf(b.kind) === 'high') || a.numbers[0] - b.numbers[0]).map(b => [b.kind, marketRowOf(b.kind), b.copies]));
    }
    for (let step = 0; s.phase !== 'finished'; step++) {
      if (step >= 5000)
        throw Error('5000 actions in game ' + g);
      const i = s.currentTurnIdx, pos = (i - first + n) % n, policy = policies[pos], phase = s.phase;
      const measure = policy === 'hard' && suite !== 'align', start = measure ? performance.now() : 0;
      const view = engine.projectStateForViewer(s, i), legal = engine.getLegalActions(view, i);
      let a: ValleyAction;
      if (policy === 'normal') {
        const native = suite === 'confirm' || suite === 'precision' || process.env.VALLEY_NATIVE === '1';
        a = phase === 'build' && !native ? normalBuild(view, legal) : engine.chooseBotAction(view, i, rng, 'normal')!;
      }
      else if (policy === 'hard')
        a = chooseHard(view, legal, rng);
      else
        a = chooseRoute(policy, view, legal, rng);
      if (measure) {
        const elapsed = performance.now() - start;
        times.push(elapsed);
        if (phase === 'build')
          buildTimes.push(elapsed);
      }
      if (!legal.includes(a) && !legal.some(x => JSON.stringify(x) === JSON.stringify(a)))
        throw Error('Illegal action ' + JSON.stringify(a));
      if (ref) {
        const rv = engine.projectStateForViewer(ref, i), rl = engine.getLegalActions(rv, i);
        assert.deepEqual(observable(view), observable(rv));
        assert.deepEqual(rv.landmarkDeck, []);
        assert.deepEqual(legal, rl);
        const ra = policy === 'normal' || policy === 'hard' ? engine.chooseBotAction(ref, i, refRng, policy) : chooseRoute(policy, rv, rl, refRng);
        assert.deepEqual(a, ra, 'seed ' + key + ' step ' + step);
        ref = engine.applyAction(ref, i, ra!, refDice).state;
      }
      if (a.type === 'roll') {
        stats.policies[policy].rolls++;
        stats.policies[policy].doubles += Number(a.dice === 2);
      }
      const wasFinal = s.finalRound;
      s = engine.applyAction(s, i, a, dice).state;
      if (ref)
        assert.deepEqual(observable(s), observable(ref));
      if (!wasFinal && s.finalRound && s.players[i].fame < s.config.targetFame)
        stats.soldOut++;
      if (phase === 'build' && s.phase !== 'finished') {
        if (i === s.currentTurnIdx)
          stats.extra++;
        else if (s.currentTurnIdx === first)
          rounds++;
      }
      stats.actions++;
    }
    if (ref)
      assert.deepEqual(engine.extractMatchResult(s), engine.extractMatchResult(ref));
    const win = (s.winnerSeatIndex! - first + n) % n, owners = s.players.filter(p => p.windmill).length;
    stats.rounds += rounds;
    stats.squared += rounds ** 2;
    stats.turnCount += s.turnCount;
    stats.positions[win]++;
    stats.owners += owners;
    stats.millGames += Number(owners > 0);
    for (const p of policies)
      stats.policies[p].entries++;
    stats.policies[policies[win]].wins++;
  }
  assert.equal(stats.positions.reduce((s, v) => s + v), games);
  assert.equal(stats.turnCount, stats.rounds * n + stats.extra + games);
  function latency(t: number[]) {
    t.sort((a, b) => a - b);
    const buckets: Record<number, number> = {};
    if (suite === 'confirm')
      for (const ms of t) {
        const us = Math.ceil(ms * 1000);
        buckets[us] = (buckets[us] ?? 0) + 1;
      }
    return { decisions: t.length, p95ms: t[Math.ceil(t.length * .95) - 1], buckets: suite === 'confirm' ? buckets : undefined };
  }
  return { ...stats, timing: times.length ? { all: latency(times), build: latency(buildTimes), node: process.version, platform: process.platform, arch: process.arch } : undefined };
}
const [suite, size, group, count, id, variant, offset] = process.argv.slice(2);
const result = run(suite, Number(size), group as Group, Number(count), variant ?? 'base', Number(offset ?? 0));
const dir = new URL('results/', root);
mkdirSync(dir, { recursive: true });
assert.match(id, /^[a-zA-Z0-9_-]+$/);
const file = new URL([suite, size, group, id].join('-') + '.json', dir), tmp = new URL(file.href + '.' + process.pid);
writeFileSync(tmp, JSON.stringify(result, null, 2) + '\n');
renameSync(tmp, file);
const range = (nums: number[]) => Math.max(...nums) - Math.min(...nums);
const rates = Object.values(result.policies).map(p => 100 * p.wins / p.entries);
console.log([suite, size, group, id, count, (result.rounds / result.games).toFixed(2), result.positions.map(v => (100 * v / result.games).toFixed(1)).join('/'), group === 'league' ? range(rates).toFixed(2) : group === 'hard' ? rates[0].toFixed(1) : ''].join(' '));
