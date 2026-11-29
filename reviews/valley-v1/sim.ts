// node --import tsx reviews/valley-v1/sim.ts <games per cell> <seed> [cases] [sizes] [output.json]
import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { valleyEngine } from '../../packages/shared/src/games/valley/engine.ts';
import { BUILDINGS, BUILDING_BY_KIND, LANDMARK_BY_ID, buildingCost } from '../../packages/shared/src/games/valley/data.ts';
import type { BuildingKind, LandmarkId, ValleyAction, ValleyState } from '../../packages/shared/src/games/valley/types.ts';

type Item = BuildingKind | LandmarkId;
const finish: Item[] = ['arch', 'windmill', 'observatory', 'bell'];
// A shopping list counts purchases above the starting grant. Skip sold-out piles;
// save for the next item, and restore the engine if a shop was traded away.
const plans = {
  rush: ['grocery', 'teastall', 'grocery', 'teastall', 'arch', 'bakery', ...finish],
  factory: ['ranch', 'windmill', 'weaver', 'ranch', 'weaver', 'ranch', ...finish],
  fields: ['pond', 'windmill', 'tea', 'pond', 'tea', 'mine', ...finish],
  estate: ['grocery', 'pawn', 'exchange', 'teastall', 'grocery', ...finish],
} satisfies Record<string, Item[]>;
type Scenario = 'normal' | 'hard' | keyof typeof plans;
function seeded(seed: number) {
  // Mulberry32, with a separate stream per game for dice and bot tie-breaking.
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 0x100000000;
  };
}
function route(s: ValleyState, id: keyof typeof plans, rng: () => number): ValleyAction {
  const idx = s.currentTurnIdx;
  const p = s.players[idx];
  if (s.phase === 'roll') {
    const active = id === 'factory' ? p.buildings.weaver > 0 : id === 'fields';
    return { type: 'roll', dice: active && p.landmarks.includes('windmill') ? 2 : 1 };
  }
  if (s.phase !== 'build') return valleyEngine.chooseBotAction(s, idx, rng, 'normal')!;
  const needed: Partial<Record<BuildingKind, number>> = {};
  for (const item of plans[id]) {
    if (item in LANDMARK_BY_ID) {
      const lm = LANDMARK_BY_ID[item as LandmarkId];
      if (p.landmarks.includes(lm.id)) continue;
      return p.coins >= lm.cost ? { type: 'landmark', id: lm.id } : { type: 'pass' };
    }
    const k = item as BuildingKind;
    needed[k] = (needed[k] ?? Number(k === 'rice' || k === 'bakery')) + 1;
    if (p.buildings[k] >= needed[k]! || !s.market.some(m => m.kind === k)) continue;
    return p.coins >= buildingCost(BUILDING_BY_KIND[k], s.players.length) ? { type: 'buy', kind: k } : { type: 'pass' };
  }
  throw Error('unfinished route has no remaining landmark');
}
function simulate(n: number, games: number, seed: number, scenario: Scenario) {
  const seats = Array.from({ length: n }, (_, seatIndex) => ({
    seatIndex, userId: String(seatIndex), nickname: String(seatIndex), avatarId: 'fox',
    isBot: true, isHost: seatIndex === 0, ready: true, connected: true,
  }));
  const bought = Object.fromEntries(BUILDINGS.map(b => [b.kind, 0]));
  const gamesBought = { ...bought };
  const focusBought = { ...bought };
  const use = { fair: 0, steal: 0, swap: 0, skipSwap: 0 };
  const focusUse = { ...use };
  const focusReceipts = { ...bought };
  const focusLandmarks = { windmill: 0, arch: 0, observatory: 0, bell: 0 };
  const order: number[] = Array(n).fill(0);
  const timings: Record<string, number[]> = {};
  let rounds = 0, wins = 0, rolls = 0, doublesDice = 0;
  for (let i = 0; i < games; i++) {
    const gameSeed = (seed ^ Math.imul(n, 0x632be5ab) ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0;
    const dice = seeded(gameSeed);
    const choices = seeded(gameSeed ^ 0xa341316c);
    let s = valleyEngine.createInitialState(seats, {}, dice);
    const focus = (s.startTurnIdx + i % n) % n;
    const seen = new Set<string>();
    while (s.phase !== 'finished') {
      if (s.turnCount > 1000) throw Error('unfinished game ' + gameSeed);
      const idx = s.currentTurnIdx;
      const phase = s.phase;
      const level = idx === focus && scenario === 'hard' ? 'hard' : 'normal';
      const measure = idx === focus && (scenario === 'hard' || scenario === 'normal');
      const start = measure ? performance.now() : 0;
      const a = idx === focus && scenario !== 'normal' && scenario !== 'hard' ? route(s, scenario, choices)
        : valleyEngine.chooseBotAction(s, idx, choices, level)!;
      if (measure) (timings[phase] ??= []).push(performance.now() - start);
      if (a.type === 'buy') {
        bought[a.kind]++;
        seen.add(a.kind);
        if (idx === focus) focusBought[a.kind]++;
      }
      if (a.type === 'landmark' && idx === focus) focusLandmarks[a.id]++;
      if (a.type === 'roll' && idx === focus) {
        rolls++;
        doublesDice += Number(a.dice === 2);
      }
      if (a.type === 'swap' || a.type === 'steal' || a.type === 'skipSwap') {
        use[a.type]++;
        if (idx === focus) focusUse[a.type]++;
      }
      s = valleyEngine.applyAction(s, idx, a, dice).state;
      const settled = (phase === 'roll' || phase === 'adjust') && s.phase !== 'adjust';
      if (settled || phase === 'steal') {
        const flows = s.lastRoll!.flows;
        for (const flow of flows) {
          if (flow.to === focus && flow.source in focusReceipts) focusReceipts[flow.source] += flow.amount;
        }
        if (flows.some(flow => flow.source === 'fair')) {
          use.fair++;
          if (idx === focus) focusUse.fair++;
        }
      }
    }
    for (const k of seen) gamesBought[k]++;
    rounds += s.turnCount / n;
    wins += Number(focus === s.winnerSeatIndex);
    order[(s.winnerSeatIndex! - s.startTurnIdx + n) % n]++;
  }
  function p95(ms: number[]) {
    ms.sort((a, b) => a - b);
    return ms[Math.ceil(ms.length * 0.95) - 1];
  }
  const all = Object.values(timings).flat();
  const latency = Object.fromEntries(Object.entries(timings).map(([k, v]) => [k, { n: v.length, p95: p95(v) }]));
  if (all.length) latency.all = { n: all.length, p95: p95(all) };
  return {
    scenario, n, games, seed, rounds: rounds / games, order, wins, bought, gamesBought,
    focusBought, focusLandmarks, use, focusUse, focusReceipts, rolls, doublesDice, latency,
  };
}
const [games='200', seed='13001', cases='normal,hard,rush,factory,fields,estate', sizes='2,3,4', output] = process.argv.slice(2);
const results = [];
if (!Number.isSafeInteger(+games) || +games <= 0 || !Number.isSafeInteger(+seed)) throw Error('invalid games or seed');
for (const n of sizes.split(',').map(Number)) {
  if (![2, 3, 4].includes(n)) throw Error('unsupported table size');
  for (const scenario of cases.split(',') as Scenario[]) {
    if (scenario !== 'normal' && scenario !== 'hard' && !(scenario in plans)) throw Error('unknown scenario');
    const r = simulate(n, +games, +seed, scenario);
    results.push(r);
    console.log(scenario, n, 'rounds', r.rounds.toFixed(2), 'win%', (100*r.wins/r.games).toFixed(1), 'order%', r.order.map(x=>(100*x/r.games).toFixed(1)).join('/'));
    if (scenario === 'normal') console.log('  purchases/game', Object.entries(r.bought).map(([k,v])=>k+' '+(v/r.games).toFixed(2)).join(', '));
  }
}
if (output) writeFileSync(output, JSON.stringify(results, null, 2)+'\n');
