// Reference implementation for a public-state policy. No deck order or opponent policy is used.
import { BUILDINGS, BUILDING_BY_KIND, LANDMARK_BY_ID, buildingCost, windmillCost } from './model/data.js';
import { tacticalDice } from './tactical-dice.js';
import { chooseRoute } from './model/routeBot.js';
import type { ValleyState, ValleyAction, ValleyPlayerState } from './model/types.js';

const active = Array.from({ length: 13 }, (_, t) => BUILDINGS.filter(b => b.numbers.includes(t)));
const diceProb = (d: number, t: number) => d === 1 ? 1 / 6 : (6 - Math.abs(7 - t)) / 36;

// Evaluate each roller separately. A hypothetical buyer's coin balance is held at its usual
// spending level, so a one-time payment cannot artificially improve every future restaurant roll.
export function income(players: ValleyPlayerState[], me: number) {
  const n = players.length;
  let total = 0;
  for (let roller = 0; roller < n; roller++) {
    const p = players[roller];
    const self = new Float64Array(13), relative = new Float64Array(13);
    const hasBell = p.landmarks.includes('bell'), hasObs = p.landmarks.includes('observatory');
    const reach = p.landmarks.includes('shrine') ? 2 : 1;
    for (let t = 1; t <= (p.windmill ? 12 : 6); t++) {
      const diff = new Float64Array(n);
      const cash = (i: number) => Math.max(0, 3.5 + .32 * players[i].coins + diff[i]);
      for (let j = 1; j < n; j++) {
        const i = (roller + j) % n;
        for (const b of active[t]) if (b.category === 'food' && players[i].buildings[b.kind]) {
          const take = Math.min(cash(roller), players[i].buildings[b.kind] * (b.payout + Number(players[i].landmarks.includes('lantern'))));
          diff[roller] -= take; diff[i] += take;
        }
      }
      const afterFood = diff[roller];
      for (const b of active[t]) {
        if (b.category === 'field') {
          for (let i = 0; i < n; i++) diff[i] += players[i].buildings[b.kind] * (b.payout + Number(players[i].landmarks.includes('dock')));
        } else if (b.category === 'shop' && p.buildings[b.kind]) {
          const feed = b.combo ? b.combo.reduce((s, k) => s + p.buildings[k], 0) : 1;
          diff[roller] += p.buildings[b.kind] * (b.payout * feed + Number(p.landmarks.includes('teahouse')));
        }
      }
      if (t <= 3 && p.landmarks.includes('bridge')) diff[roller]++;
      for (const b of active[t]) if (b.category === 'estate' && p.buildings[b.kind]) {
        let richest = -1;
        for (let j = 1; j < n; j++) {
          const i = (roller + j) % n;
          if (b.estate === 'each') { const pay = Math.min(b.payout, cash(i)); diff[i] -= pay; diff[roller] += pay; }
          else if (richest < 0 || cash(i) > cash(richest)) richest = i;
        }
        if (richest >= 0) { const pay = Math.min(b.payout, cash(richest)); diff[richest] -= pay; diff[roller] += pay; }
      }
      if (diff[roller] === afterFood) {
        if (p.landmarks.includes('granary')) diff[roller] += 2;
        diff[roller] += .52; // shadow value of recovering a token
      }
      let all = 0;
      for (let i = 0; i < n; i++) all += diff[i];
      self[t] = diff[roller] - (roller === me ? .65 : .08) * (all - diff[roller]) / (n - 1);
      relative[t] = diff[me] - .70 * (all - diff[me]) / (n - 1);
    }
    let bestUtility = -Infinity, chosen = 0;
    for (let d = 1; d <= (p.windmill ? 2 : 1); d++) {
      let utility = 0, ev = 0;
      for (let t = d; t <= 6 * d; t++) {
        let next = t;
        for (let u = Math.max(d, t - reach); u <= Math.min(d * 6, t + reach); u++) {
          if (self[u] - (u === t ? 0 : 1) > self[next] - (next === t ? 0 : 1)) next = u;
        }
        const adj = .48;
        utility += diceProb(d, t) * ((1 - adj) * self[t] + adj * (self[next] - Number(next !== t)));
        ev += diceProb(d, t) * ((1 - adj) * relative[t] + adj * relative[next]);
      }
      if (hasBell) {
        let reroll = 0, relativeReroll = 0;
        for (let t = d; t <= 6 * d; t++) if (self[t] < utility - .7) {
          reroll += diceProb(d, t) * (utility - self[t]);
          relativeReroll += diceProb(d, t) * (ev - relative[t]);
        }
        utility += .78 * reroll; ev += .78 * relativeReroll;
      }
      if (d === 2 && hasObs) { utility = 1.24 * utility + 1; ev = 1.24 * ev + (me === roller ? 1 : -.70 / (n - 1)); }
      if (utility > bestUtility) { bestUtility = utility; chosen = ev; }
    }
    if (p.landmarks.includes('post')) chosen += me === roller ? 1 : -.70 / (n - 1);
    total += chosen;
  }
  return total;
}

/** Income valuation used for construction. A crowded table has an additional opportunity cost per purchase. */
export function chooseEconomy(state: ValleyState, legal: ValleyAction[], rng: () => number, conserve = false): ValleyAction {
  if (legal.length === 1 || state.phase !== 'build') return chooseRoute('hybrid', state, legal, rng);
  const me = state.currentTurnIdx;
  const players = state.players;
  const n = players.length, p = players[me];
  const prices = state.landmarkRow.map(id => LANDMARK_BY_ID[id].cost);
  const lead = Math.max(...players.map(q => q.fame)), target = state.config.targetFame;
  const horizon = Math.min(15, Math.max(2, 2 + 1.35 * (target - lead)),
    2.6 + 1.6 * (state.landmarkDeckCount + state.landmarkRow.length));
  const base = income(players, me), mill = windmillCost(n);
  let best: ValleyAction = legal[0], bestValue = 0, millValue: number | undefined;
  function after(edit: (buyer: ValleyPlayerState) => void) {
    const buyer = { ...p, buildings: { ...p.buildings }, landmarks: [...p.landmarks] };
    edit(buyer);
    const next = players.slice();
    next[me] = buyer;
    return income(next, me);
  }
  for (const action of legal) {
    let value: number;
    if (action.type === 'landmark') {
      const landmark = LANDMARK_BY_ID[action.id];
      const gain = after(q => q.landmarks.push(action.id)) - base;
      value = gain * horizon + landmark.fame * (4.1 + 3 / horizon) - landmark.cost + 1.6;
      if (action.id === 'bell') value += .35 * horizon;
      if (action.id === 'shrine') value += .15 * horizon;
      if (p.fame + landmark.fame >= target) value += 120;
      if (players.some((q, i) => i !== me && q.fame + landmark.fame >= target && q.coins + 2 >= landmark.cost)) value += 6;
      if (state.finalRound) value = 100 * landmark.fame - landmark.cost;
    } else if (action.type === 'buy' && !state.finalRound) {
      const def = BUILDING_BY_KIND[action.kind], cost = buildingCost(def, n);
      value = (after(q => q.buildings[action.kind]++) - base) * horizon - cost;
      if (!p.windmill && def.numbers.some(t => t >= 7)) {
        millValue ??= after(q => q.windmill = true);
        const pair = after(q => { q.buildings[action.kind]++; q.windmill = true; });
        value = Math.max(value, (pair - Math.max(base, millValue)) * (horizon - 2) - cost - mill * .9 - 1);
      }
      if (conserve) {
        const purchased = Object.values(p.buildings).reduce((sum, count) => sum + count, 0) - 2;
        value -= .65 * cost + 1.1 * Math.min(6, purchased);
      }
      if (p.coins - cost < 3 && prices.some(c => c > p.coins && c <= p.coins + 3)) value -= 1.3;
    } else if (action.type === 'windmill' && !state.finalRound) {
      millValue ??= after(q => q.windmill = true);
      value = (millValue - base) * horizon - mill;
    } else continue;
    if (value > bestValue) { best = action; bestValue = value; }
  }
  return best;
}

/** Shipped-policy reference. All decisions receive the acting player's public view. */
export function chooseHard(state: ValleyState, legal: ValleyAction[], rng: () => number): ValleyAction {
  const fourPlayers = state.players.length === 4;
  if (fourPlayers && state.phase !== 'build') return tacticalDice(state, legal);
  return chooseEconomy(state, legal, rng, fourPlayers);
}
