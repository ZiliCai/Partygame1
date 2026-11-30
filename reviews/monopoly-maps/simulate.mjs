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

for (const mapId of ['classic40', 'quick28']) {
  for (const count of [3, 4]) {
    const map = monoGetMap(mapId);
    const levels = count === 3 ? ['hard', 'normal', 'easy'] : ['hard', 'normal', 'easy', 'normal'];
    const seats = levels.map((_, i) => ({ seatIndex: i, userId: 'u' + i, nickname: '玩家 ' + i,
      avatarId: 'a01', isBot: i > 0, isHost: i === 0, ready: true, connected: true }));
    const halves = Array.from({ length: 2 }, () => ({ hard: 0, normal: 0, easy: 0 }));
    let maxMs = 0, totalSteps = 0;
    for (let match = 0; match < 300; match++) {
      const rng = random(20261129 + match + count * 1000 + map.nodes.length * 10000);
      const level = seat => levels[(seat + match) % count];
      let state = game.createInitialState(seats, { mapId, startingCash: 1500, mode: 'fast30', freeParkingPot: match % 2 === 1 }, rng);
      for (let step = 0; state.phase !== 'finished'; step++) {
        assert(step < 5000, JSON.stringify({ mapId, count, match, log: state.log }));
        const seat = game.getCurrentTurnSeat(state);
        const t = performance.now();
        const action = game.chooseBotAction(state, seat, rng, level(seat));
        maxMs = Math.max(maxMs, performance.now() - t);
        assert(action);
        state = game.applyAction(state, seat, action, rng).state;
        assert(state.players.every(p => Number.isSafeInteger(p.cash) && p.cash >= 0));
        if (state.bank) {
          const houses = state.tiles.reduce((n, t) => n + (t.houses === 5 ? 0 : t.houses), 0);
          assert.equal(houses + state.bank.houses, map.houseSupply.houses);
          assert.equal(state.tiles.filter(t => t.houses === 5).length + state.bank.hotels, map.houseSupply.hotels);
        }
        totalSteps++;
      }
      for (const winner of state.winners) halves[Math.floor(match / 150)][level(winner)] += 1 / state.winners.length;
    }
    console.log(JSON.stringify({ mapId, count, matches: 300, totalSteps, maxMs, halves }));
    assert(maxMs < 50);
    for (const h of halves) {
      const normal = h.normal / levels.filter(l => l === 'normal').length;
      assert(h.hard > normal && normal > h.easy);
    }
  }
}
