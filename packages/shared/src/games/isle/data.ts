import type { BotLevel } from '../../types/common.js';
import type { IsleDev, IsleHand, IslePortKind, IsleRes, IsleTerrain } from './types.js';

export const ISLE_RES: IsleRes[] = ['wood', 'brick', 'cotton', 'wheat', 'ore'];
export const ISLE_RES_NAMES: Record<IsleRes, string> = { wood: '木材', brick: '砖块', cotton: '棉花', wheat: '小麦', ore: '矿石' };
export const ISLE_TERRAIN_NAMES: Record<IsleTerrain, string> = {
  wood: '林地',
  brick: '陶土坡',
  cotton: '棉田',
  wheat: '麦田',
  ore: '矿山',
  desert: '沙漠',
};
export const ISLE_DEV_NAMES: Record<IsleDev, string> = {
  knight: '护卫',
  road: '修路',
  plenty: '丰收',
  monopoly: '垄断',
  point: '牌坊',
};
export const ISLE_DEV_TEXT: Record<IsleDev, string> = {
  knight: '把山贼挪到别的地块，并从那里的一位玩家手里抽 1 张牌。打出的护卫计入「最强护卫队」。',
  road: '立刻免费修 2 条道路。',
  plenty: '从银行任选 2 张资源牌。',
  monopoly: '说出一种资源，其他所有人把这种资源全部交给你。',
  point: '1 分。一直藏在手里，凑满分数时亮出。',
};

export const ISLE_TARGET = 10;
export const ISLE_BANK_EACH = 19;
export const ISLE_PIECES = { road: 15, settlement: 5, city: 4 } as const;
export const ISLE_EVENTS = 40;

export const emptyHand = (): IsleHand => ({ wood: 0, brick: 0, cotton: 0, wheat: 0, ore: 0 });
export const handOf = (p: Partial<IsleHand>): IsleHand => ({ ...emptyHand(), ...p });
export const handSize = (h: IsleHand) => ISLE_RES.reduce((n, r) => n + h[r], 0);

export const ISLE_COST = {
  road: handOf({ wood: 1, brick: 1 }),
  settlement: handOf({ wood: 1, brick: 1, cotton: 1, wheat: 1 }),
  city: handOf({ wheat: 2, ore: 3 }),
  dev: handOf({ cotton: 1, wheat: 1, ore: 1 }),
} as const;

export const ISLE_DEV_DECK: IsleDev[] = [
  ...Array<IsleDev>(14).fill('knight'),
  ...Array<IsleDev>(2).fill('road'),
  ...Array<IsleDev>(2).fill('plenty'),
  ...Array<IsleDev>(2).fill('monopoly'),
  ...Array<IsleDev>(5).fill('point'),
];

export const ISLE_TERRAIN_DECK: IsleTerrain[] = [
  ...Array<IsleTerrain>(4).fill('wood'),
  ...Array<IsleTerrain>(4).fill('cotton'),
  ...Array<IsleTerrain>(4).fill('wheat'),
  ...Array<IsleTerrain>(3).fill('brick'),
  ...Array<IsleTerrain>(3).fill('ore'),
  'desert',
];
export const ISLE_NUMBER_TOKENS = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];
export const ISLE_PORT_DECK: IslePortKind[] = ['any', 'any', 'any', 'any', 'wood', 'brick', 'cotton', 'wheat', 'ore'];

/** Dots under a number token: how many of the 36 dice outcomes roll it. */
export const islePips = (n: number | null) => (n === null ? 0 : 6 - Math.abs(7 - n));

// ---------------------------------------------------------------------------------------------
// Board geometry: 19 pointy-top hexes (rows of 3-4-5-4-3), hex size 1, island centred at (0,0).

export interface IsleHexGeo {
  id: number;
  q: number;
  r: number;
  x: number;
  y: number;
  /** Corner vertices clockwise from the top. */
  vertices: number[];
  /** edges[i] joins vertices[i] and vertices[i+1]. */
  edges: number[];
  /** Hexes sharing an edge. */
  neighbors: number[];
}
export interface IsleVertexGeo {
  id: number;
  x: number;
  y: number;
  hexes: number[];
  edges: number[];
  /** Vertices one road away. */
  adj: number[];
}
export interface IsleEdgeGeo {
  id: number;
  a: number;
  b: number;
  hexes: number[];
}

function buildGeometry() {
  const hexes: IsleHexGeo[] = [];
  const vertices: IsleVertexGeo[] = [];
  const edges: IsleEdgeGeo[] = [];
  const vKey = new Map<string, number>();
  const eKey = new Map<string, number>();
  const s3 = Math.sqrt(3);
  for (let r = -2; r <= 2; r++)
    for (let q = -2; q <= 2; q++) {
      if (Math.abs(q + r) > 2) continue;
      hexes.push({ id: hexes.length, q, r, x: s3 * (q + r / 2), y: 1.5 * r, vertices: [], edges: [], neighbors: [] });
    }
  for (const h of hexes) {
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 180) * (60 * i - 90);
      const x = h.x + Math.cos(a);
      const y = h.y + Math.sin(a);
      const k = `${Math.round(x * 1000)},${Math.round(y * 1000)}`;
      let id = vKey.get(k);
      if (id === undefined) {
        id = vertices.length;
        vKey.set(k, id);
        vertices.push({ id, x: Math.round(x * 1e4) / 1e4, y: Math.round(y * 1e4) / 1e4, hexes: [], edges: [], adj: [] });
      }
      vertices[id].hexes.push(h.id);
      h.vertices.push(id);
    }
    for (let i = 0; i < 6; i++) {
      const a = h.vertices[i];
      const b = h.vertices[(i + 1) % 6];
      const k = a < b ? `${a}-${b}` : `${b}-${a}`;
      let id = eKey.get(k);
      if (id === undefined) {
        id = edges.length;
        eKey.set(k, id);
        edges.push({ id, a: Math.min(a, b), b: Math.max(a, b), hexes: [] });
        vertices[a].edges.push(id);
        vertices[b].edges.push(id);
        vertices[a].adj.push(b);
        vertices[b].adj.push(a);
      }
      edges[id].hexes.push(h.id);
      h.edges.push(id);
    }
  }
  for (const e of edges) if (e.hexes.length === 2) {
    hexes[e.hexes[0]].neighbors.push(e.hexes[1]);
    hexes[e.hexes[1]].neighbors.push(e.hexes[0]);
  }
  // Coastal edges clockwise from the top-left; harbours sit on every 3rd/4th one.
  const angle = (e: IsleEdgeGeo) => {
    const x = (vertices[e.a].x + vertices[e.b].x) / 2;
    const y = (vertices[e.a].y + vertices[e.b].y) / 2;
    return (Math.atan2(y, x) + Math.PI * 2.5) % (Math.PI * 2);
  };
  const coast = edges.filter((e) => e.hexes.length === 1).sort((a, b) => angle(a) - angle(b)).map((e) => e.id);
  const portEdges = [0, 3, 7, 10, 13, 17, 20, 23, 27].map((i) => coast[i]);
  return { hexes, vertices, edges, coast, portEdges };
}

const GEO = buildGeometry();
export const ISLE_HEXES: readonly IsleHexGeo[] = GEO.hexes;
export const ISLE_VERTICES: readonly IsleVertexGeo[] = GEO.vertices;
export const ISLE_EDGES: readonly IsleEdgeGeo[] = GEO.edges;
export const ISLE_COAST: readonly number[] = GEO.coast;
export const ISLE_PORT_EDGES: readonly number[] = GEO.portEdges;

export const ISLE_BOT_DESCRIPTIONS: Record<BotLevel, string> = {
  easy: '哪里能建就建哪里，交易很随和。',
  normal: '挑点数好的地方落脚，攒齐资源就升级城镇。',
  hard: '算产量和港口布局，盯着领先者放山贼，交易也更精明。',
};
