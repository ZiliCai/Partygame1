// Reference implementation for a public-state policy. No deck order or opponent policy is used.
import { BUILDINGS, BUILDING_BY_KIND, LANDMARK_BY_ID, buildingCost, windmillCost } from './model/data.js';
import { valleyEngine } from './model/engine.js';
import { chooseRoute } from './model/routeBot.js';
import type { ValleyState, ValleyAction, ValleyPlayerState } from './model/types.js';

import { income } from './hard-bot.js';

// Screening controls for alternative construction policies.
export type ExpertStyle = 'expert' | 'invest' | 'tempo' | 'reserve' | 'market' | 'cash' | 'broker' | 'banker' | 'saver' | 'pivot' | 'pivot4' | 'wait' | 'option';
export const expertStyles: ExpertStyle[] = ['expert', 'invest', 'tempo', 'reserve', 'market', 'cash', 'broker', 'banker', 'saver', 'pivot', 'pivot4', 'wait', 'option'];
export function chooseExpert(state: ValleyState, legal: ValleyAction[], rng: () => number, style: ExpertStyle = 'expert'): ValleyAction {
  if (legal.length === 1 || state.phase !== 'build') return chooseRoute('hybrid', state, legal, rng);
  const me = state.currentTurnIdx, ps = state.players, n = ps.length, p = ps[me];
  const installed = Object.values(p.buildings).reduce((a, b) => a + b, 0) - 2;
  if ((style === 'pivot' && installed < 2 || style === 'pivot4' && installed < 4) && !state.finalRound && p.fame === 0) {
    return valleyEngine.chooseBotAction(state, me, rng, 'normal')!;
  }
  const prices = state.landmarkRow.map(id => LANDMARK_BY_ID[id].cost);
  const lead = Math.max(...ps.map(q => q.fame));
  const target = state.config.targetFame;
  const H = (style === 'invest' ? 1.8 : style === 'tempo' ? .58 : 1) * Math.min(15, Math.max(2, 2.0 + 1.35 * (target - lead)), 2.6 + 1.6 * (state.landmarkDeckCount + state.landmarkRow.length));
  const base = income(ps, me);
  let best: ValleyAction = legal[0], score = 0;
  const after = (edit: (q: ValleyPlayerState) => void) => {
    const q = { ...p, buildings: { ...p.buildings }, landmarks: [...p.landmarks] };
    edit(q);
    const players = ps.slice(); players[me] = q;
    return income(players, me);
  };
  const mill = windmillCost(n);
  let millEV: number | undefined;
  const options: { cost: number, score: number }[] = [];
  const perRound = 2.2 + installed * .8 + Number(p.windmill);
  if (style === 'option' || style === 'wait' || style === 'pivot' || style === 'pivot4') {
    for (const id of state.landmarkRow) {
      const l = LANDMARK_BY_ID[id];
      const score = (after(q => q.landmarks.push(id)) - base) * H + l.fame * 4.8 - l.cost + 2;
      options.push({ cost: l.cost, score: score + (p.fame + l.fame >= target ? 20 : 0) });
    }
  }
  function future(cash: number) {
    let value = 0;
    for (const o of options) {
      const delay = Math.max(1, Math.ceil((o.cost - cash) / perRound));
      value = Math.max(value, Math.max(0, o.score) * (.69 ** delay));
    }
    return value;
  }
  const saving = future(p.coins);

  for (const a of legal) {
    let value = 0;
    if (a.type === 'landmark') {
      const l = LANDMARK_BY_ID[a.id];
      const bonus = after(q => q.landmarks.push(a.id)) - base;
      value = bonus * H + l.fame * (4.1 + 3 / H) - l.cost + 1.6;
      if (style === 'reserve') value += l.fame - .9;
      if (style === 'cash' || style === 'saver') value += 2 * l.fame;
      if (style === 'banker') value += l.fame * 2.5 + (a.id === 'granary' ? 2 : 0);
      if (a.id === 'bell') value += .35 * H;
      if (a.id === 'shrine') value += .15 * H;
      if (p.fame + l.fame >= target) value += 120;
      if (ps.some((q, i) => i !== me && q.fame + l.fame >= target && q.coins + 2 >= l.cost)) value += 6;
      if (state.finalRound) value = 100 * l.fame - l.cost;
    } else if (a.type === 'buy' && !state.finalRound) {
      const b = BUILDING_BY_KIND[a.kind], cost = buildingCost(b, n);
      value = (after(q => q.buildings[a.kind]++) - base) * H - cost;
      if (!p.windmill && b.numbers.some(t => t >= 7)) {
        millEV ??= after(q => q.windmill = true);
        const paired = after(q => { q.buildings[a.kind]++; q.windmill = true; });
        value = Math.max(value, (paired - Math.max(base, millEV)) * (H - 2) - cost - mill * .9 - 1);
      }
      if (style === 'market') {
        if (b.kind === 'teastall') value += Math.min(7, H * .55) / (1 + p.buildings.teastall);
        if (b.category === 'field') value += Math.min(3, H * .24) / (1 + p.buildings[b.kind] * .2);
      }
      if (['cash', 'broker', 'banker', 'saver'].includes(style)) {
        const invested = Object.values(p.buildings).reduce((a, b) => a + b, 0) - 2;
        const needs = prices.filter(c => c > p.coins);
        const gap = needs.length ? Math.min(...needs) - p.coins : Infinity;
        if (style === 'cash') value -= 2.2 * Math.max(0, 5 - (p.coins - cost));
        else if (style === 'broker') value -= cost * .65 + Math.min(6, invested) * 1.1;
        else if (style === 'saver') value -= cost * .55 + Math.min(6, invested) * .8 + (gap <= 5 && invested ? 3 : 0);
        else value -= Math.min(7, invested) * 1.2 + (gap <= 5 && invested ? 4 : 0);
      }
      if (style === 'reserve') value -= Math.max(0, 5 - (p.coins - cost)) * .65;
      if (options.length) {
        value -= saving - future(p.coins - cost);
        if (style !== 'option') value -= .8 * Math.min(8, installed) + .35 * cost;
      }
      if (p.coins - cost < 3 && prices.some(c => c > p.coins && c <= p.coins + 3)) value -= 1.3;
    } else if (a.type === 'windmill' && !state.finalRound) {
      millEV ??= after(q => q.windmill = true);
      value = (millEV - base) * H - mill;
    } else continue;
    if (value > score) { best = a; score = value; }
  }
  return best;
}
