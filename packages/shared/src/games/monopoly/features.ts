import { monoReach } from './maps/routes.js';
import type { MonoFeatureId, MonoFeatureState, MonoMapDef, MonoTileState, MonoWind } from './types.js';

/** Odd rounds open the gate, so the shortcut is usable every other round and everyone can plan for it. */
export function monoGateOpen(round: number): boolean {
  return round % 2 === 1;
}

export function monoIsSeaEdge(map: MonoMapDef, from: number, to: number): boolean {
  return Boolean(map.features?.wind?.seaEdges.some(([a, b]) => a === from && b === to));
}

/** Edges no roll may use this round. */
export function monoClosedEdges(map: MonoMapDef, feat: MonoFeatureState | null | undefined, round: number): [number, number][] {
  const closed: [number, number][] = [];
  const gate = map.features?.gate;
  if (gate && !monoGateOpen(round)) closed.push([gate.from, gate.to]);
  const wind = map.features?.wind;
  if (wind && feat?.wind === 'gale') closed.push(wind.closes);
  return closed;
}

export interface MonoRollRoute {
  to: number;
  path: number[];
  /** Extra step the breeze added to this route. */
  breeze?: boolean;
}

/**
 * Landing choices for a dice roll, after map features: closed edges are skipped, and in a breeze a route
 * that uses any sea edge travels one extra step. Cards still move with plain `monoReach`.
 */
export function monoRollRoutes(
  map: MonoMapDef,
  feat: MonoFeatureState | null | undefined,
  round: number,
  from: number,
  steps: number,
): MonoRollRoute[] {
  const closed = monoClosedEdges(map, feat, round);
  const breeze = Boolean(map.features?.wind && feat?.wind === 'breeze');
  if (!closed.length && !breeze) return monoReach(map, from, steps);

  const isClosed = (a: number, b: number) => closed.some(([x, y]) => x === a && y === b);
  // Track whether a path has used the sea, because a breeze changes its length.
  let frontier = new Map<string, { at: number; sea: boolean; path: number[] }>([[from + '|0', { at: from, sea: false, path: [] }]]);
  const byLength: Map<string, { at: number; sea: boolean; path: number[] }>[] = [frontier];
  for (let i = 0; i < steps + (breeze ? 1 : 0); i++) {
    const next = new Map<string, { at: number; sea: boolean; path: number[] }>();
    for (const cur of frontier.values()) {
      for (const to of map.nodes[cur.at].next) {
        if (isClosed(cur.at, to)) continue;
        const sea = cur.sea || monoIsSeaEdge(map, cur.at, to);
        const key = to + '|' + (sea ? 1 : 0);
        if (!next.has(key)) next.set(key, { at: to, sea, path: [...cur.path, to] });
      }
    }
    frontier = next;
    byLength.push(next);
  }

  const out: MonoRollRoute[] = [];
  const add = (r: MonoRollRoute) => { if (!out.some(o => o.to === r.to)) out.push(r); };
  for (const r of byLength[steps].values()) if (!breeze || !r.sea) add({ to: r.at, path: r.path });
  if (breeze) for (const r of byLength[steps + 1].values()) if (r.sea) add({ to: r.at, path: r.path, breeze: true });
  // A closed edge never strands a pawn on the current maps; keep the plain route as a guard anyway.
  return out.length ? out : monoReach(map, from, steps);
}

export function monoFestivalMultiplier(map: MonoMapDef, feat: MonoFeatureState | null | undefined, tileIdx: number): number {
  const festival = map.features?.festival;
  const group = map.nodes[tileIdx]?.group;
  return festival && group && feat?.festival?.group === group ? festival.multiplier : 1;
}

/** Name players know the group by: its region on the map, else the group name. */
export function monoGroupPlace(map: MonoMapDef, group: string): string {
  const first = map.nodes.find(n => n.group === group);
  const region = first && map.regions.find(r => r.nodes.includes(first.index));
  return region?.name ?? map.groups[group]?.name ?? group;
}

const WIND_NAMES: Record<MonoWind, string> = { calm: '风平浪静', breeze: '顺风微风', gale: '大风停航' };
export function monoWindName(wind: MonoWind): string {
  return WIND_NAMES[wind];
}

/**
 * Rolls the per-round feature values. Pure apart from `rng`, so a replay with the same seed agrees.
 * Returns the new state and log lines describing what changed.
 */
export function monoRollFeatures(
  map: MonoMapDef,
  prev: MonoFeatureState | undefined,
  round: number,
  rng: () => number,
): { feat: MonoFeatureState; notes: { feature: MonoFeatureId; text: string }[] } {
  const feat: MonoFeatureState = prev
    ? { ...prev, festival: prev.festival ? { ...prev.festival } : null, metro: prev.metro ? { ...prev.metro } : null }
    : { round: 0, festival: null, wind: null, metro: null };
  const notes: { feature: MonoFeatureId; text: string }[] = [];
  if (feat.round === round) return { feat, notes };
  const f = map.features;

  if (f?.gate && (!prev || monoGateOpen(prev.round) !== monoGateOpen(round))) {
    notes.push({ feature: 'gate', text: monoGateOpen(round) ? `${f.gate.name}开启，本回合可以走捷径` : `${f.gate.name}关闭，本回合只能绕行` });
  }
  if (f?.festival && (!feat.festival || round >= feat.festival.until)) {
    const groups = Object.keys(map.groups).filter(g => g !== feat.festival?.group && map.nodes.some(n => n.group === g));
    const group = groups[Math.floor(rng() * groups.length)];
    feat.festival = { group, until: round + f.festival.every };
    notes.push({ feature: 'festival', text: `${f.festival.name}移到「${monoGroupPlace(map, group)}」，${f.festival.every} 回合内租金 ×${f.festival.multiplier}` });
  }
  if (f?.fog) {
    const fog = rng() < f.fog.chance;
    if (fog !== Boolean(feat.fog)) notes.push({ feature: 'fog', text: fog ? '起雾了，本回合看不清岔路，到岔口随机走' : '雾散了，本回合可以自己选路' });
    feat.fog = fog;
  }
  if (f?.wind) {
    const r = rng();
    const wind: MonoWind = r < 0.5 ? 'calm' : r < 0.75 ? 'breeze' : 'gale';
    if (wind !== feat.wind) notes.push({ feature: 'wind', text: `海况：${WIND_NAMES[wind]}` });
    feat.wind = wind;
  }
  feat.round = round;
  return { feat, notes };
}

export function monoMetroTargets(map: MonoMapDef, from: number): number[] {
  const metro = map.features?.metro;
  if (!metro || !metro.stations.includes(from)) return [];
  return metro.stations.filter(i => i !== from);
}

export interface MonoPortCharge {
  tile: number;
  owner: number;
  amount: number;
}

/** Fare owed for a move: at most once, to the first port touched whose owner is someone else. */
export function monoPortCharge(
  map: MonoMapDef,
  tiles: readonly MonoTileState[],
  seat: number,
  from: number,
  path: readonly number[],
): MonoPortCharge | null {
  const portFee = map.features?.portFee;
  if (!portFee || !path.length) return null;
  const nodes = [from, ...path];
  const usesSea = nodes.slice(1).some((to, i) => monoIsSeaEdge(map, nodes[i], to));
  if (!usesSea) return null;
  for (const tile of nodes) {
    if (!portFee.ports.includes(tile)) continue;
    const st = tiles[tile];
    if (st.owner === null || st.owner === seat || st.mortgaged) continue;
    const owned = portFee.ports.filter(p => tiles[p].owner === st.owner).length;
    return { tile, owner: st.owner, amount: owned >= 2 ? portFee.feeMany : portFee.fee };
  }
  return null;
}

/** Fee for a dice move that crosses into the congestion zone from outside; 0 when it does not. */
export function monoCongestionFee(map: MonoMapDef, from: number, path: readonly number[]): number {
  const zone = map.features?.congestion;
  if (!zone) return 0;
  const nodes = [from, ...path];
  const enters = nodes.slice(1).some((to, i) => zone.zone.includes(to) && !zone.zone.includes(nodes[i]));
  return enters ? zone.fee : 0;
}

/** True when this round's fog takes the route choice away from the player. */
export function monoFogHidesRoutes(map: MonoMapDef, feat: MonoFeatureState | null | undefined): boolean {
  return Boolean(map.features?.fog && feat?.fog);
}
