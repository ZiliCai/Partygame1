// Enumerate legal face changes and one bell reroll. Uses public balances only.
import { BUILDINGS, LANDMARK_BY_ID } from './model/data.js';
import type { ValleyAction, ValleyState } from './model/types.js';

const active = Array.from({ length: 13 }, (_, t) => BUILDINGS.filter(b => b.numbers.includes(t)));
export function tacticalDice(s: ValleyState, legal: ValleyAction[]): ValleyAction {
  if (legal.length === 1) return legal[0];
  const ps = s.players, n = ps.length, me = s.currentTurnIdx, p = ps[me], target = s.config.targetFame;
  const shrine = p.landmarks.includes('shrine'), cap = shrine ? 5 : 3, step = shrine ? 2 : 1;
  const bell = p.landmarks.includes('bell'), obs = p.landmarks.includes('observatory');
  const lead = Math.max(...ps.filter((_, i) => i !== me).map(q => q.fame));
  const late = s.finalRound || lead >= target - 3 || s.landmarkDeckCount + s.landmarkRow.length <= 3;
  const token = s.finalRound ? 0 : p.luck >= cap ? .65 : 1;
  const rolls: number[] = [], blank: boolean[] = [];
  const coin = ps.map(q => q.coins);
  const threat = ps.map(q => 1 + .32 * q.fame + .055 * q.coins);
  const enemies = threat.reduce((sum, v, i) => sum + (i === me ? 0 : v), 0);
  const lmValue = (cash: number) => {
    let value = 0;
    for (const id of s.landmarkRow) {
      const lm = LANDMARK_BY_ID[id];
      if (cash < lm.cost) continue;
      let v = lm.fame * (late ? 2.3 : .65);
      if (p.fame + lm.fame >= target) v += 9;
      if (s.finalRound) v = 40 * lm.fame + Number(p.fame + lm.fame >= lead) * 22;
      value = Math.max(value, v);
    }
    return value;
  };
  const before = lmValue(p.coins);
  for (let t = 1; t <= (p.windmill ? 12 : 6); t++) {
    const cash = coin.slice();
    const pay = (i: number, j: number, amount: number) => {
      const paid = Math.min(cash[i], amount); cash[i] -= paid; cash[j] += paid;
    };
    for (let k = 1; k < n; k++) {
      const i = (me + k) % n;
      for (const b of active[t]) if (b.category === 'food') pay(me, i, ps[i].buildings[b.kind] * (b.payout + Number(ps[i].landmarks.includes('lantern'))));
    }
    const afterTax = cash[me];
    for (const b of active[t]) {
      if (b.category === 'field') for (let i = 0; i < n; i++) cash[i] += ps[i].buildings[b.kind] * (b.payout + Number(ps[i].landmarks.includes('dock')));
      if (b.category === 'shop') {
        const feed = b.combo ? b.combo.reduce((v, k) => v + p.buildings[k], 0) : 1;
        cash[me] += p.buildings[b.kind] * (feed * b.payout + Number(p.landmarks.includes('teahouse')));
      }
    }
    if (t <= 3 && p.landmarks.includes('bridge')) cash[me]++;
    for (const b of active[t]) if (b.category === 'estate' && p.buildings[b.kind]) {
      let richest = (me + 1) % n;
      for (let k = 1; k < n; k++) {
        const i = (me + k) % n;
        if (b.estate === 'each') pay(i, me, b.payout);
        else if (cash[i] > cash[richest]) richest = i;
      }
      if (b.estate !== 'each') pay(richest, me, b.payout);
    }
    blank[t] = cash[me] === afterTax;
    if (blank[t] && p.landmarks.includes('granary')) cash[me] += 2;
    let score = cash[me] - coin[me] + lmValue(cash[me]) - before;
    for (let i = 0; i < n; i++) if (i !== me) score -= .85 * threat[i] / enemies * (cash[i] - coin[i]);
    rolls[t] = score;
  }
  const extra = obs ? (s.finalRound ? 10 : 4.8) : 0;
  const face = (x: number, y: number, spend: boolean) => {
    const t = x + y;
    return rolls[t] + (blank[t] && p.luck - Number(spend) < cap ? token : 0) - (spend ? token : 0) + (x === y ? extra : 0);
  };
  function bestFace(x: number, y: number) {
    let best = face(x, y, false);
    if (p.luck) for (let delta = -step; delta <= step; delta++) if (delta !== 0) {
      if (x + delta >= 1 && x + delta <= 6) best = Math.max(best, face(x + delta, y, true));
      if (y && y + delta >= 1 && y + delta <= 6) best = Math.max(best, face(x, y + delta, true));
    }
    return best;
  }
  function expectation(count: number, canReroll: boolean) {
    const values: number[] = [];
    for (let x = 1; x <= 6; x++) for (let y = count === 1 ? 0 : 1; y <= (count === 1 ? 0 : 6); y++) values.push(bestFace(x, y));
    const ev = values.reduce((a, b) => a + b, 0) / values.length;
    return canReroll ? values.reduce((a, b) => a + Math.max(ev, b), 0) / values.length : ev;
  }
  if (s.phase === 'roll') return expectation(2, bell) > expectation(1, bell) ? legal[1] : legal[0];
  const [x, y = 0] = s.dice!;
  let best = legal[0], high = -Infinity;
  for (const a of legal) {
    let value;
    if (a.type === 'keep') value = face(x, y, false);
    else if (a.type === 'reroll') value = expectation(y ? 2 : 1, false);
    else if (a.type === 'nudge') value = a.die === 0 ? face(x + a.delta, y, true) : face(x, y + a.delta, true);
    else continue;
    if (value > high + 1e-8) { high = value; best = a; }
  }
  return best;
}
