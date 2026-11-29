import { BUILDINGS, BUILDING_BY_KIND, LANDMARKS, buildingCost } from './data.js';
import { DIST, has, landmarksLeftCost, payoutFor, tradeableKinds } from './engine.js';
import type { BuildingKind, ValleyAction, ValleyPlayerState, ValleyState } from './types.js';

// An immediately winning result outranks any income swing attainable from the market.
const WIN_VALUE = 10_000;

function incomeTable(player: ValleyPlayerState) {
  const field = Array<number>(13).fill(0);
  const shop = [...field];
  const food = [...field];
  for (const def of BUILDINGS) {
    const copies = player.buildings[def.kind];
    if (!copies || def.category === 'estate') continue;
    const table = def.category === 'field' ? field : def.category === 'shop' ? shop : food;
    const coins = copies * payoutFor(def, player);
    for (const total of def.numbers) table[total] += coins;
  }
  return { field, shop, food };
}
type Income = ReturnType<typeof incomeTable>;

function average(values: number[], dice: 1 | 2): number {
  let sum = 0;
  for (const [total, probability] of DIST[dice]) sum += probability * values[total];
  return sum;
}

/** Public coin swing on my roll, relative to an average opponent. During the build
 * forecast allow for purses refilling; a live roll uses the actual purses. */
function rollValues(players: ValleyPlayerState[], idx: number, tables: Income[], forecast: boolean) {
  const me = players[idx];
  const rivals = players.length - 1;
  const values = Array<number>(13).fill(0);
  const finalPrice = !forecast && me.landmarks.length === LANDMARKS.length - 1 ? landmarksLeftCost(me) : Infinity;
  for (let total = 1; total <= 12; total++) {
    let purse = forecast ? Math.max(3, me.coins) : me.coins;
    let coins = tables[idx].field[total] + tables[idx].shop[total];
    let opponents = 0;
    let richest = 0;
    for (let offset = 1; offset <= rivals; offset++) {
      const other = (idx + offset) % players.length;
      const paid = Math.min(purse, tables[other].food[total]);
      purse -= paid;
      coins -= paid;
      const income = paid + tables[other].field[total];
      opponents += income;
      const cash = (forecast ? Math.max(3, players[other].coins) : players[other].coins) + income;
      const fee = me.buildings.fair && BUILDING_BY_KIND.fair.numbers.includes(total)
        ? Math.min(BUILDING_BY_KIND.fair.payout, cash) : 0;
      coins += fee;
      opponents -= fee;
      richest = Math.max(richest, cash - fee);
    }
    if (me.buildings.pawn && BUILDING_BY_KIND.pawn.numbers.includes(total)) {
      const collected = Math.min(BUILDING_BY_KIND.pawn.payout, richest);
      coins += collected;
      opponents -= collected;
    }
    const swap = me.buildings.exchange && BUILDING_BY_KIND.exchange.numbers.includes(total) ? 2 : 0;
    values[total] = me.coins + coins >= finalPrice ? WIN_VALUE : coins - opponents / rivals + swap;
  }
  return values;
}

function repeatValue(values: number[]): number {
  // A double grants the income and the extra build step of another turn.
  return 2 + Math.max(0, average(values, 2));
}

function diceChoice(player: ValleyPlayerState, values: number[]): 1 | 2 {
  if (!has(player, 'windmill')) return 1;
  const repeat = has(player, 'observatory') ? repeatValue(values) / 6 : 0;
  return average(values, 2) + repeat > average(values, 1) ? 2 : 1;
}

export function hardRoll(state: ValleyState, idx: number): ValleyAction {
  const me = state.players[idx];
  const values = rollValues(state.players, idx, state.players.map(incomeTable), false);
  if (state.phase === 'roll') return { type: 'roll', dice: diceChoice(me, values) };
  const dice = state.dice!;
  const total = dice.reduce((a, b) => a + b, 0);
  if (values[total] === WIN_VALUE) return { type: 'keep' };
  const repeat = dice.length === 2 && has(me, 'observatory') ? repeatValue(values) : 0;
  const current = values[total] + (dice[0] === dice[1] ? repeat : 0);
  return { type: current >= average(values, dice.length as 1 | 2) + repeat / 6 ? 'keep' : 'reroll' };
}

function coinsToFinish(player: ValleyPlayerState): number {
  return Math.max(0, landmarksLeftCost(player) - player.coins);
}

export function chooseHardTarget(state: ValleyState, idx: number): number {
  const me = state.players[idx];
  const last = me.landmarks.length === LANDMARKS.length - 1;
  const score = (other: ValleyPlayerState) => {
    const amount = Math.min(BUILDING_BY_KIND.pawn.payout, other.coins);
    if (last && amount >= coinsToFinish(me)) return Infinity;
    return amount * (1 + 12 / (4 + coinsToFinish(other)));
  };
  const rivals = state.players.filter(other => other !== me && other.coins > 0);
  return rivals.reduce((a, b) => score(b) > score(a) ? b : a).seatIndex;
}

// Predict each opponent's dice once for this decision. Their next actual roll
// will use the new board. This keeps comparisons cheap even on a four-player table.
function marketForecast(state: ValleyState, idx: number) {
  const players = [...state.players];
  const tables = players.map(incomeTable);
  const visitorTotals = Array<number>(13).fill(0);
  for (const other of players) {
    if (other.seatIndex === idx) continue;
    const dice = diceChoice(other, rollValues(players, other.seatIndex, tables, true));
    for (const [total, probability] of DIST[dice]) visitorTotals[total] += probability;
  }
  return (candidate: ValleyPlayerState): number => {
    const table = incomeTable(candidate);
    tables[idx] = table;
    players[idx] = candidate;
    const values = rollValues(players, idx, tables, true);
    const dice = diceChoice(candidate, values);
    let expected = average(values, dice);
    if (has(candidate, 'bell')) expected += average(values.map(v => Math.max(expected - v, 0)), dice);
    if (dice === 2 && has(candidate, 'observatory')) expected += (2 + Math.max(0, expected)) / 5;
    for (let total = 1; total <= 12; total++) {
      const foodSwing = Math.min(table.food[total], 4) * players.length / (players.length - 1);
      expected += visitorTotals[total] * (table.field[total] + foodSwing);
    }
    return expected;
  };
}

function exchanged(player: ValleyPlayerState, give: BuildingKind, take: BuildingKind): ValleyPlayerState {
  const buildings = { ...player.buildings };
  buildings[give]--;
  buildings[take]++;
  return { ...player, buildings };
}

function bestTrade(state: ValleyState, idx: number, evaluate = marketForecast(state, idx)) {
  const me = state.players[idx];
  const base = evaluate(me);
  const giveaways = tradeableKinds(me);
  let action: ValleyAction = { type: 'skipSwap' };
  let improvement = 0;
  for (const other of state.players) {
    if (other === me) continue;
    const theirs = marketForecast(state, other.seatIndex);
    const before = theirs(other);
    const urgency = 1 / (state.players.length - 1) + 6 / (3 + coinsToFinish(other));
    for (const take of tradeableKinds(other)) {
      for (const give of giveaways) {
        if (give === take) continue;
        const gain = evaluate(exchanged(me, give, take)) - base;
        const loss = before - theirs(exchanged(other, take, give));
        const score = gain + urgency * loss;
        if (score > improvement + 1e-6) {
          improvement = score;
          action = { type: 'swap', target: other.seatIndex, give, take };
        }
      }
    }
  }
  return { action, improvement };
}

export function chooseHardSwap(state: ValleyState, idx: number): ValleyAction {
  return bestTrade(state, idx).action;
}

export function chooseHardBuild(state: ValleyState, idx: number): ValleyAction {
  const me = state.players[idx];
  const open = LANDMARKS.filter(l => !has(me, l.id));
  if (open.length === 1 && me.coins >= open[0].cost) return { type: 'landmark', id: open[0].id };
  const evaluate = marketForecast(state, idx);
  const base = evaluate(me);
  const rivalNeed = Math.min(...state.players.filter(o => o !== me).map(coinsToFinish));
  const horizon = Math.min(10, coinsToFinish(me) / Math.max(2.5, base), 2 + rivalNeed / 4);
  let best: ValleyAction = { type: 'pass' };
  let bestScore = 0;
  function consider(action: ValleyAction, score: number) {
    if (score > bestScore) {
      best = action;
      bestScore = score;
    }
  }
  const after = { ...me, buildings: { ...me.buildings }, landmarks: [...me.landmarks] };
  for (const landmark of open) {
    if (landmark.cost > me.coins) continue;
    after.landmarks.push(landmark.id);
    const progress = 0.35 + landmark.cost * (0.06 + 0.12 / open.length);
    consider({ type: 'landmark', id: landmark.id }, (evaluate(after) - base) * horizon + progress);
    after.landmarks.pop();
  }
  for (const stall of state.market) {
    const def = BUILDING_BY_KIND[stall.kind];
    const cost = buildingCost(def, state.players.length);
    if (cost > me.coins || (def.category === 'estate' && me.buildings[def.kind])) continue;
    after.buildings[def.kind]++;
    let value = evaluate(after) - base;
    if (!has(me, 'windmill') && (def.combo || def.category === 'field' && def.numbers[0] > 6)) {
      // Compare this building + windmill with the windmill alone.
      after.landmarks.push('windmill');
      const linked = evaluate(after);
      after.buildings[def.kind]--;
      const mill = evaluate(after);
      after.buildings[def.kind]++;
      after.landmarks.pop();
      value = Math.max(value, (linked - Math.max(mill, base)) * 0.75);
    }
    if (def.kind === 'exchange' && horizon >= 2) {
      // The best exposed shop brings income for the turns *after* the first trade.
      const chance = 1 - (5 / 6) ** (horizon / 2);
      value += chance * bestTrade(state, idx, evaluate).improvement;
    }
    consider({ type: 'buy', kind: def.kind }, value * horizon - cost - 0.55);
    after.buildings[def.kind]--;
  }
  return best;
}
