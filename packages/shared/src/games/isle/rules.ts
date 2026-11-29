import { ISLE_EDGES, ISLE_RES, ISLE_VERTICES } from './data.js';
import type { IsleHand, IslePlayer, IsleState } from './types.js';

// Rules helpers shared by the engine, the bots and the client.

export const isleSeat = <P extends { seatIndex: number }>(s: { players: P[] }, seat: number) => s.players.find((p) => p.seatIndex === seat);
export const setupSeat = (s: Pick<IsleState, 'order' | 'setup'>) => {
  const n = s.order.length;
  const k = s.setup.step;
  return k < n ? s.order[k] : s.order[2 * n - 1 - k];
};
export const canAfford = (h: IsleHand, cost: IsleHand) => ISLE_RES.every((r) => h[r] >= cost[r]);

type Board = Pick<IsleState, 'buildings' | 'roads'>;

/** Distance rule, plus (outside setup) a road of your own leading there. */
export function canSettleAt(s: Board, seat: number, v: number, setup: boolean) {
  if (s.buildings[v]) return false;
  const geo = ISLE_VERTICES[v];
  if (geo.adj.some((o) => s.buildings[o])) return false;
  return setup || geo.edges.some((e) => s.roads[e] === seat);
}

/** A free edge touching your building, or your road at a corner not taken by someone else's building. */
export function canRoadAt(s: Board, seat: number, e: number, setupVertex: number | null = null) {
  if (s.roads[e] !== null) return false;
  const { a, b } = ISLE_EDGES[e];
  if (setupVertex !== null) return a === setupVertex || b === setupVertex;
  return [a, b].some((x) => {
    const bld = s.buildings[x];
    if (bld) return bld.seat === seat;
    return ISLE_VERTICES[x].edges.some((o) => o !== e && s.roads[o] === seat);
  });
}

export const canCityAt = (s: Board, seat: number, v: number) => {
  const b = s.buildings[v];
  return !!b && b.seat === seat && b.kind === 'settlement';
};

export function settleSpots(s: Board, seat: number, setup = false) {
  const out: number[] = [];
  for (let v = 0; v < ISLE_VERTICES.length; v++) if (canSettleAt(s, seat, v, setup)) out.push(v);
  return out;
}
export function roadSpots(s: Board, seat: number, setupVertex: number | null = null) {
  const out: number[] = [];
  for (let e = 0; e < ISLE_EDGES.length; e++) if (canRoadAt(s, seat, e, setupVertex)) out.push(e);
  return out;
}

/** Best bank rate for each resource: 4, 3 with a generic harbour, 2 with the matching one. */
export function isleRates(s: Pick<IsleState, 'buildings' | 'board'>, seat: number): IsleHand {
  const rates: IsleHand = { wood: 4, brick: 4, cotton: 4, wheat: 4, ore: 4 };
  for (const port of s.board.ports) {
    const { a, b } = ISLE_EDGES[port.edge];
    if (s.buildings[a]?.seat !== seat && s.buildings[b]?.seat !== seat) continue;
    if (port.kind === 'any') for (const r of ISLE_RES) rates[r] = Math.min(rates[r], 3);
    else rates[port.kind] = 2;
  }
  return rates;
}

/** Longest trail of one player's roads; another player's building cuts it. */
export function isleRoadLength(s: Board, seat: number) {
  let best = 0;
  const used = new Set<number>();
  const blocked = (v: number) => {
    const b = s.buildings[v];
    return !!b && b.seat !== seat;
  };
  const walk = (v: number, len: number) => {
    if (len > best) best = len;
    if (len > 0 && blocked(v)) return;
    for (const e of ISLE_VERTICES[v].edges) {
      if (s.roads[e] !== seat || used.has(e)) continue;
      used.add(e);
      const { a, b } = ISLE_EDGES[e];
      walk(a === v ? b : a, len + 1);
      used.delete(e);
    }
  };
  for (let v = 0; v < ISLE_VERTICES.length; v++) if (ISLE_VERTICES[v].edges.some((e) => s.roads[e] === seat)) walk(v, 0);
  return best;
}

export function islePublicPoints(s: Pick<IsleState, 'buildings' | 'longestRoad' | 'largestArmy'>, seat: number) {
  let n = 0;
  for (const b of s.buildings) if (b?.seat === seat) n += b.kind === 'city' ? 2 : 1;
  if (s.longestRoad === seat) n += 2;
  if (s.largestArmy === seat) n += 2;
  return n;
}
export const isleHiddenPoints = (p: Pick<IslePlayer, 'dev' | 'fresh'>) =>
  [...p.dev, ...p.fresh].filter((d) => d === 'point').length;
