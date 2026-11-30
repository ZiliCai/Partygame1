import type { MonoMapDef, MonoNode, MonoTileDef } from '../types.js';

export function loopNodes(tiles: readonly MonoTileDef[], edge: number): MonoNode[] {
  if (tiles.length !== edge * 4) throw new Error('环线格数与边长不符');
  return tiles.map((tile, i) => {
    const side = (['s', 'w', 'n', 'e'] as const)[Math.floor(i / edge)];
    const offset = i % edge;
    const x = side === 's' ? edge - offset : side === 'w' ? 0 : side === 'n' ? offset : edge;
    const y = side === 's' ? edge : side === 'w' ? edge - offset : side === 'n' ? 0 : offset;
    return { ...tile, x, y, side, next: [(i + 1) % tiles.length] };
  });
}

export function monoReach(map: MonoMapDef, from: number, steps: number) {
  let paths = new Map<number, number[]>([[from, []]]);
  for (let i = 0; i < steps; i++) {
    const next = new Map<number, number[]>();
    for (const [at, path] of paths) {
      for (const to of map.nodes[at].next) {
        if (!next.has(to)) next.set(to, [...path, to]);
      }
    }
    paths = next;
  }
  return Array.from(paths, ([to, path]) => ({ to, path }));
}

export function monoPassTolls(map: MonoMapDef, path: readonly number[]): number {
  let total = 0;
  // Landing taxes are settled separately, including a roll ending on the toll itself.
  for (let i = 0; i < path.length - 1; i++) {
    const node = map.nodes[path[i]];
    if (node.taxOnPass) total += node.taxAmount!;
  }
  return total;
}

export function forwardPath(map: MonoMapDef, from: number, match: (n: MonoNode) => boolean): number[] {
  const queue = [[from]];
  const seen = new Set([from]);
  for (let i = 0; i < queue.length; i++) {
    const path = queue[i];
    for (const to of map.nodes[path[path.length - 1]].next) {
      if (match(map.nodes[to])) return [...path.slice(1), to];
      if (!seen.has(to)) {
        seen.add(to);
        queue.push([...path, to]);
      }
    }
  }
  throw new Error('地图上没有可达目的地');
}

export function validateMonoMap(map: MonoMapDef): void {
  const { nodes } = map;
  const fail = (message: string): never => { throw new Error(map.id + '：' + message); };
  const exists = (i: number) => Number.isInteger(i) && i >= 0 && i < nodes.length;
  if (nodes[map.start]?.kind !== 'go' || nodes[map.jail]?.kind !== 'jail' ||
      !map.banks.length || !map.banks.every(exists)) fail('起点、暂留区或银行无效');
  if (map.sightBonus !== undefined && (!Number.isSafeInteger(map.sightBonus) || map.sightBonus < 0)) fail('游览补贴无效');
  const cells = new Set<string>();
  for (const [i, n] of nodes.entries()) {
    const cell = n.x + ',' + n.y;
    if (cells.has(cell) || !Number.isInteger(n.x) || !Number.isInteger(n.y) ||
        n.x < 0 || n.x >= map.cols || n.y < 0 || n.y >= map.rows) fail('坐标无效');
    cells.add(cell);
    if (n.index !== i || !n.next.length || !n.next.every(exists)) fail('出口无效');
    if (n.taxOnPass && (n.kind !== 'tax' || !Number.isSafeInteger(n.taxAmount) || n.taxAmount! <= 0)) fail('通行税格无效');
    if (n.kind === 'sight' && (n.price !== undefined || n.group !== undefined || n.buildCost !== undefined || n.rents !== undefined)) fail('游览格不能定价、分组或建房');
    if (n.kind === 'gotojail' && n.next.length !== 1) fail('违章暂留格不能分岔');
    if (['property', 'station', 'utility'].includes(n.kind) && !(Number.isSafeInteger(n.price) && n.price! > 0)) fail('缺少有效售价');
    if (n.kind === 'property' && (!n.group || !Object.hasOwn(map.groups, n.group) || !Number.isSafeInteger(n.buildCost) || n.buildCost! <= 0 ||
        n.rents?.length !== 6 || !n.rents.every(v => Number.isFinite(v) && v >= 0))) fail('地产数据缺失');
  }
  const seen = new Set<number>();
  function visit(at: number) {
    if (seen.has(at)) return;
    seen.add(at);
    nodes[at].next.forEach(visit);
  }
  visit(map.start);
  if (seen.size !== nodes.length) fail('存在不可达的格子');

  // Removing the banks must break every directed cycle.
  const done = new Set(map.banks);
  const visiting = new Set<number>();
  function checkCycle(at: number) {
    if (done.has(at)) return;
    if (visiting.has(at)) fail('存在不经过银行的环路');
    visiting.add(at);
    nodes[at].next.forEach(checkCycle);
    visiting.delete(at);
    done.add(at);
  }
  nodes.forEach(n => checkCycle(n.index));
  const cards = [...map.chance, ...map.fate];
  for (const card of cards) {
    const e = card.effect;
    if (e.type === 'move' && !exists(e.target)) fail('卡牌目的地无效');
    if (e.type === 'nearest_utility' && !nodes.some(n => n.kind === 'utility')) fail('没有公共事业');
    if (e.type === 'nearest_station' && !nodes.some(n => n.kind === 'station')) fail('没有车站');
  }
  const reverse = cards.some(c => c.effect.type === 'move_rel' && c.effect.steps < 0);
  for (const n of nodes) {
    if (reverse && map.shape === 'loop' && nodes.filter(p => p.next.includes(n.index)).length !== 1) fail('倒退路线不唯一');
    if (n.group) {
      const size = nodes.filter(p => p.group === n.group).length;
      if (size < 2 || size > 3) fail('街区应有 2–3 块地产');
    }
    for (let steps = 2; steps <= 12; steps++) {
      if (monoReach(map, n.index, steps).length > 6) fail('候选落点超过 6 个');
    }
  }
}
