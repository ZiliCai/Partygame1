// Bot-vs-bot balance check for map features: runs each themed map with and without its features.
// Usage: node reviews/monopoly-map-features/simulate.mjs   (needs `pnpm --filter @partygame/shared build` first)
import { performance } from 'node:perf_hooks';
import assert from 'node:assert/strict';
import { monopolyEngine as game, monoGetMap } from '../../packages/shared/dist/index.js';

function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MATCHES = 300;
let failed = false;

function run(mapId, count, withFeatures) {
  const map = monoGetMap(mapId);
  const saved = map.features;
  if (!withFeatures) map.features = undefined;
  const levels = count === 3 ? ['hard', 'normal', 'easy'] : ['hard', 'normal', 'easy', 'normal'];
  const seats = levels.map((_, i) => ({ seatIndex: i, userId: 'u' + i, nickname: '玩家 ' + i,
    avatarId: 'a01', isBot: true, isHost: i === 0, ready: true, connected: true }));
  const wins = { hard: 0, normal: 0, easy: 0 };
  const forks = Object.fromEntries(map.nodes.filter(n => n.next.length > 1).map(n => [n.index, n.next.map(() => 0)]));
  let maxMs = 0, turns = 0, bankruptcies = 0, metroOffers = 0, metroRides = 0, portFees = 0, portFeeTotal = 0;
  try {
    for (let match = 0; match < MATCHES; match++) {
      const rng = random(20261130 + match + count * 1000);
      const level = seat => levels[(seat + match) % count];
      let state = game.createInitialState(seats, { mapId, startingCash: 1500, mode: 'fast30', freeParkingPot: match % 2 === 1 }, rng);
      for (let step = 0; state.phase !== 'finished'; step++) {
        assert(step < 6000, mapId + ' stuck');
        const seat = game.getCurrentTurnSeat(state);
        const t = performance.now();
        const action = game.chooseBotAction(state, seat, rng, level(seat));
        assert(action, 'no bot action in phase ' + state.phase);
        if (state.phase === 'metro') { metroOffers++; if (action.type === 'ride_metro') metroRides++; }
        const prevSeq = state.seq;
        // Gate-closed rounds remove a branch, so only count fork choices the gate left open.
        const gateClosed = map.features?.gate && state.round % 2 === 0;
        state = game.applyAction(state, seat, action, rng).state;
        maxMs = Math.max(maxMs, performance.now() - t);
        assert(state.players.every(p => Number.isSafeInteger(p.cash) && p.cash >= 0));
        for (const e of state.events) {
          if (e.seq <= prevSeq) continue;
          if (e.kind === 'port_fee') { portFees++; portFeeTotal += e.amount; }
          if (e.kind !== 'roll' || action.type !== 'choose_route') continue;
          let from = e.from;
          for (const to of e.path) {
            const gateEdge = map.features?.gate?.from === from;
            const galeEdge = map.features?.wind?.closes[0] === from && state.feat?.wind === 'gale';
            if (forks[from] && !(gateEdge && gateClosed) && !galeEdge) forks[from][map.nodes[from].next.indexOf(to)]++;
            from = to;
          }
        }
      }
      turns += state.turnCount;
      bankruptcies += state.players.filter(p => p.bankrupt).length;
      for (const w of state.winners) wins[level(w)] += 1 / state.winners.length;
    }
  } finally {
    map.features = saved;
  }
  const normal = wins.normal / levels.filter(l => l === 'normal').length;
  const forkShare = Object.fromEntries(Object.entries(forks).map(([k, v]) => [k, v.map(n => +(n / (v[0] + v[1] || 1)).toFixed(2))]));
  const result = {
    mapId, count, features: withFeatures, wins: { hard: +wins.hard.toFixed(1), normal: +normal.toFixed(1), easy: +wins.easy.toFixed(1) },
    avgTurns: +(turns / MATCHES).toFixed(1), bankruptPerGame: +(bankruptcies / MATCHES).toFixed(2), forkShare, maxMs: +maxMs.toFixed(1),
    ...(withFeatures && map.features?.metro && { metroRideRate: +(metroRides / Math.max(1, metroOffers)).toFixed(2), metroRidesPerGame: +(metroRides / MATCHES).toFixed(2) }),
    ...(withFeatures && map.features?.portFee && { portFeesPerGame: +(portFees / MATCHES).toFixed(2), portFeePerPlayer: +(portFeeTotal / MATCHES / count).toFixed(1) }),
  };
  console.log(JSON.stringify(result));
  if (!(wins.hard > normal && normal > wins.easy)) { failed = true; console.log('  ✗ strength order broken'); }
  if (maxMs >= 50) { failed = true; console.log('  ✗ slow step'); }
  for (const [k, v] of Object.entries(forkShare)) if (v.some(x => x < 0.3 || x > 0.7)) console.log(`  ! fork ${k} share ${v}`);
  return result;
}

for (const mapId of ['nanjing', 'greece', 'london']) {
  for (const count of [3, 4]) {
    const on = run(mapId, count, true);
    const off = run(mapId, count, false);
    const drift = Math.abs(on.avgTurns - off.avgTurns) / off.avgTurns;
    console.log(`  game length with/without features: ${on.avgTurns} / ${off.avgTurns} (${(drift * 100).toFixed(1)}%)`);
    if (drift > 0.15) { failed = true; console.log('  ✗ game length drift > 15%'); }
  }
}
if (failed) process.exitCode = 1;
