import assert from 'node:assert/strict';
import { BUILDINGS, LANDMARKS, MARKET_STALLS, emptyBuildings } from '../../packages/shared/src/games/valley/data.js';
import { valleyEngine } from '../../packages/shared/src/games/valley/engine.js';
import type { BuildingDef, BuildingKind, ValleyState } from '../../packages/shared/src/games/valley/types.js';

function dieOutcomes(dice: 1 | 2): number[][] {
  const faces = [1, 2, 3, 4, 5, 6];
  return dice === 1 ? faces.map(a => [a]) : faces.flatMap(a => faces.map(b => [a, b]));
}

function stateFor(n: number): ValleyState {
  const seats = Array.from({ length: n }, (_, i) => ({
    seatIndex: i, userId: String(i), nickname: String(i), avatarId: 'fox',
    isBot: true, isHost: i === 0, ready: true, connected: true,
  }));
  const s = valleyEngine.createInitialState(seats, { targetFame: 10 }, () => 0.25);
  for (const p of s.players) {
    p.coins = 100;
    p.buildings = emptyBuildings();
    p.windmill = true;
  }
  return s;
}

function roll(s: ValleyState, faces: number[]): ValleyState {
  let i = 0;
  return valleyEngine.applyAction(s, s.currentTurnIdx, { type: 'roll', dice: faces.length as 1 | 2 },
    () => (faces[i++] - 0.5) / 6).state;
}

// Feed one existing input into each linked shop. Check analytical EV against actual flows.
function checkBuilding(def: BuildingDef, n: number, dice: 1 | 2): number {
  const outcomes = dieOutcomes(dice);
  const matchCount = outcomes.filter(faces => def.numbers.includes(faces.reduce((a, b) => a + b))).length;
  let activations = 1;
  if (def.category === 'field') activations = n;
  if (def.category === 'food' || def.estate === 'each') activations = n - 1;
  const expected = activations * def.payout * matchCount / outcomes.length;
  const state = stateFor(n);
  state.players[0].buildings[def.kind] = 1;
  if (def.combo) state.players[0].buildings[def.combo[0]] = 1;
  let income = 0;
  for (let seat = 0; seat < n; seat++) {
    state.currentTurnIdx = seat;
    for (const faces of outcomes) {
      const result = roll(state, faces);
      for (const flow of result.lastRoll!.flows) if (flow.to === 0 && flow.source === def.kind) income += flow.amount;
    }
  }
  assert.equal(income / outcomes.length, expected, def.kind);
  return expected;
}

console.log('| 建筑 | 费 | 2人·单 | 2人·双 | 3人·单 | 3人·双 | 4人·单 | 4人·双 |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|');
for (const def of BUILDINGS) {
  const cells = [2, 3, 4].flatMap(n => ([1, 2] as const).map(dice => {
    const ev = checkBuilding(def, n, dice);
    return ev === 0 ? '0 / ∞' : ev.toFixed(3) + ' / ' + (def.cost / ev).toFixed(1);
  }));
  console.log('| ' + [def.name, def.cost, ...cells].join(' | ') + ' |');
}

// After ignoring cards of types already seen, the next new type is selected in
// proportion to its original card count. Every as-yet-unseen type is still intact.
function marketMasks(stalls: number): Map<number, number> {
  let masks = new Map([[0, 1]]);
  for (let t = 0; t < stalls; t++) {
    const next = new Map<number, number>();
    for (const [mask, prob] of masks) {
      const remaining = BUILDINGS.reduce((sum, b, i) => sum + (mask & (1 << i) ? 0 : b.copies), 0);
      BUILDINGS.forEach((b, i) => {
        const flag = 1 << i;
        if (mask & flag) return;
        const combined = mask | flag;
        next.set(combined, (next.get(combined) ?? 0) + prob * b.copies / remaining);
      });
    }
    masks = next;
  }
  return masks;
}

function openingChance(masks: Map<number, number>, test: (has: (kind: BuildingKind) => boolean) => boolean): number {
  let total = 0;
  for (const [mask, prob] of masks) {
    if (test(kind => Boolean(mask & (1 << BUILDINGS.findIndex(b => b.kind === kind))))) total += prob;
  }
  return total;
}

console.log('\n开市精确可见率');
for (const stalls of [6, MARKET_STALLS, 10, 12]) {
  const masks = marketMasks(stalls);
  const choices = [
    openingChance(masks, has => has('rice')),
    openingChance(masks, has => has('pawn')),
    openingChance(masks, has => has('ranch') && has('weaver')),
    openingChance(masks, has => has('carpenter') && (has('bamboo') || has('mine'))),
    openingChance(masks, has => has('pickle')),
  ];
  console.log(stalls, choices.map(p => (p * 100).toFixed(2)).join(' / '));
}

console.log('\n达 10 声望最低费用（任意公开，忽略对手截走）');
for (const allowGate of [true, false]) {
  const defs = LANDMARKS.filter(l => allowGate || l.id !== 'gate');
  let minCost = Infinity;
  let minActions = Infinity;
  for (let mask = 1; mask < 1 << defs.length; mask++) {
    const chosen = defs.filter((_, i) => mask & (1 << i));
    if (chosen.reduce((sum, l) => sum + l.fame, 0) < 10) continue;
    minCost = Math.min(minCost, chosen.reduce((sum, l) => sum + l.cost, 0));
    minActions = Math.min(minActions, chosen.length);
  }
  console.log({ allowGate, minCost, minActions });
}

// Settlement corner cases used in static.md.
{
  const s = stateFor(3);
  s.currentTurnIdx = 0;
  s.players[0].coins = 1;
  s.players[0].buildings.bakery = 1;
  s.players[0].landmarks = ['granary'];
  s.players[1].buildings.teastall = 1;
  s.players[2].buildings.teastall = 1;
  const after = roll(s, [3]);
  assert.deepEqual(after.players.map(p => p.coins), [1, 101, 100]);
  assert.equal(after.players[0].luck, 0);
}
{
  const s = stateFor(2);
  s.currentTurnIdx = 0;
  s.startTurnIdx = 1;
  s.players[0].fame = 7;
  s.players[0].luck = 1;
  s.players[0].landmarks = ['post'];
  s.landmarkRow = ['observatory'];
  const rolled = roll(s, [3, 4]);
  const nudged = valleyEngine.applyAction(rolled, 0, { type: 'nudge', die: 0, delta: 1 }).state;
  assert.equal(nudged.players[0].luck, 1);
  const bought = valleyEngine.applyAction(nudged, 0, { type: 'landmark', id: 'observatory' }).state;
  assert.equal(bought.finalRound, true);
  assert.equal(bought.currentTurnIdx, 0);
  assert.equal(bought.phase, 'roll');
  assert.equal(bought.players[0].coins, 87);
  assert.equal(bought.lastRoll!.flows.length, 0);
}
console.log('96 个建筑期望和两个结算边界均通过正式引擎校验。');
