// Same one-round estimates as engine.chooseBuild, reusing the board between hypothetical purchases.
import { BUILDINGS, BUILDING_BY_KIND, LANDMARK_BY_ID, buildingPrice, windmillCost } from '../../packages/shared/src/games/valley/data.js';
import type { ValleyState, ValleyAction, ValleyPlayerState } from '../../packages/shared/src/games/valley/types.js';
const probability = [[], Array(7).fill(1 / 6), Array.from({ length: 13 }, (_, t) => (6 - Math.abs(7 - t)) / 36)];
function expected(gains: Float64Array, dice: number) {
  let ev = 0;
  for (let t = dice; t <= 6 * dice; t++)
    ev += probability[dice][t] * gains[t];
  return ev;
}
function bestDice(gains: Float64Array, mill: boolean) {
  return mill && expected(gains, 2) > expected(gains, 1) ? 2 : 1;
}
function payout(b: typeof BUILDINGS[number], p: ValleyPlayerState) {
  const feed = b.combo ? b.combo.reduce((s, k) => s + p.buildings[k], 0) : 1;
  const landmark = b.category === 'field' ? 'dock' : b.category === 'shop' ? 'teahouse' : 'lantern';
  return b.payout * feed + Number(p.landmarks.includes(landmark));
}
function yieldTable(p: ValleyPlayerState, state: ValleyState) {
  const own = new Float64Array(13), field = new Float64Array(13), food = new Float64Array(13);
  for (const b of BUILDINGS) {
    const count = p.buildings[b.kind];
    if (!count)
      continue;
    const amount = count * payout(b, p);
    for (const t of b.numbers) {
      if (b.category === 'field') {
        field[t] += amount;
        own[t] += amount;
      }
      else if (b.category === 'shop')
        own[t] += amount;
      // Shipped food cards have disjoint trigger totals.
      else if (b.category === 'food')
        food[t] = amount;
      else {
        const balances = state.players.filter(q => q.seatIndex !== p.seatIndex).map(q => Math.min(q.coins, b.payout));
        own[t] += b.estate === 'each' ? balances.reduce((s, x) => s + x, 0) : Math.max(...balances);
      }
    }
  }
  return { own, field, food };
}
export const weights = { post: .45, granary: .5, bridge: .12, shrine: .7 };
export function normalBuild(state: ValleyState, legal: ValleyAction[]): ValleyAction {
  const ps = state.players, n = ps.length, me = state.currentTurnIdx, buyer = ps[me];
  const tables = ps.map(p => yieldTable(p, state));
  const baseline = tables.map((v, i) => {
    const own = v.own.slice();
    for (let j = 0; j < n; j++)
      if (j !== i) {
        for (let t = 1; t <= 12; t++)
          own[t] -= Math.min(ps[i].coins, tables[j].food[t]);
      }
    return own;
  });
  const baseDice = ps.map((p, i) => bestDice(baseline[i], p.windmill));
  const cash = buyer.coins;
  function roundEV(p: ValleyPlayerState, tab: typeof tables[number], changedFood: boolean) {
    const own = tab.own.slice();
    for (let t = 1; t <= 12; t++)
      own[t] += baseline[me][t] - tables[me].own[t];
    const myDice = bestDice(own, p.windmill), ownEV = expected(own, myDice);
    let ev = 0;
    for (let i = 0; i < n; i++) {
      if (i === me) {
        ev += ownEV;
        continue;
      }
      let dice = baseDice[i];
      if (changedFood && ps[i].windmill) {
        const gains = baseline[i].slice();
        for (let t = 1; t <= 12; t++)
          gains[t] += Math.min(tables[me].food[t], ps[i].coins) - Math.min(tab.food[t], ps[i].coins);
        dice = bestDice(gains, true);
      }
      let foreignEV = 0;
      for (let t = dice; t <= 6 * dice; t++)
        foreignEV += probability[dice][t] * (tab.field[t] + Math.min(tab.food[t], ps[i].coins));
      ev += foreignEV;
    }
    if (p.landmarks.includes('bell'))
      ev += 0.2 * Math.max(ownEV, 0.5);
    if (p.windmill && p.landmarks.includes('observatory'))
      ev += ownEV / 6;
    if (p.landmarks.includes('post')) ev += weights.post;
    if (p.landmarks.includes('granary')) ev += weights.granary;
    if (p.landmarks.includes('bridge')) ev += weights.bridge * (n - 1);
    if (p.landmarks.includes('shrine')) ev += weights.shrine;
    return ev;
  }
  const H = Math.max(2, Math.min(18, (state.config.targetFame - Math.max(...ps.map(p => p.fame))) * 1.8 + 2));
  const mill = { ...buyer, windmill: true }, price = windmillCost(n);
  const base = roundEV(buyer, tables[me], false), millEV = buyer.windmill ? base : roundEV(mill, tables[me], false);
  let best = legal[0], high = buyer.landmarks.includes('granary') ? 2 : 0;
  function consider(action: ValleyAction, value: number) {
    if (value > high) {
      best = action;
      high = value;
    }
  }
  for (const a of legal)
    if (a.type === 'landmark') {
      const p = { ...buyer, landmarks: [...buyer.landmarks, a.id] }, def = LANDMARK_BY_ID[a.id];
      let v = def.fame * 5 + (roundEV(p, yieldTable(p, state), a.id === 'lantern') - base) * H - def.cost;
      if (p.fame + def.fame >= state.config.targetFame)
        v += 100;
      consider(a, v + 3);
    }
  const millAction = legal.find(a => a.type === 'windmill');
  if (millAction)
    consider(millAction, (millEV - base) * H - price);
  for (const a of legal)
    if (a.type === 'buy') {
      const b = BUILDING_BY_KIND[a.kind], cost = buildingPrice(b, n, buyer);
      const p = { ...buyer, buildings: { ...buyer.buildings, [a.kind]: buyer.buildings[a.kind] + 1 } };
      const tab = yieldTable(p, state), food = b.category === 'food';
      let v = (roundEV(p, tab, food) - base) * H - cost;
      if (!p.windmill && b.numbers.some(t => t >= 7)) {
        p.windmill = true;
        v = Math.max(v, (roundEV(p, tab, food) - millEV) * (H - 1) - cost - price * 0.5);
      }
      consider(a, v);
    }
  if (best.type === 'buy') {
    const gap = Math.min(...state.landmarkRow.map(id => LANDMARK_BY_ID[id].cost).filter(c => c > cash)) - cash;
    if (gap <= base && high < buildingPrice(BUILDING_BY_KIND[best.kind], n, buyer))
      return legal[0];
  }
  return best;
}
