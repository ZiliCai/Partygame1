import type { BotLevel } from '../../types/common.js';
import type {
  FoundryCard,
  FoundryCityDef,
  FoundryEdgeDef,
  FoundryIndustry,
  FoundryMerchantDef,
  FoundryMerchantGood,
  FoundryTileDef,
} from './types.js';

export const FOUNDRY_CANVAS_W = 1200;
export const FOUNDRY_CANVAS_H = 840;

export const FOUNDRY_INDUSTRIES: FoundryIndustry[] = [
  'coal',
  'iron',
  'brewery',
  'cotton',
  'goods',
  'pottery',
];

export const FOUNDRY_INDUSTRY_META: Record<
  FoundryIndustry,
  { name: string; short: string; color: string; bg: string; sellable: boolean }
> = {
  coal: { name: '煤矿', short: '煤', color: '#292524', bg: '#E7E5E4', sellable: false },
  iron: { name: '铁厂', short: '铁', color: '#C2410C', bg: '#FFEDD5', sellable: false },
  brewery: { name: '酒厂', short: '酒', color: '#A16207', bg: '#FEF3C7', sellable: false },
  cotton: { name: '棉纺', short: '棉', color: '#0369A1', bg: '#E0F2FE', sellable: true },
  goods: { name: '工艺', short: '工', color: '#9D174D', bg: '#FCE7F3', sellable: true },
  pottery: { name: '陶器', short: '陶', color: '#0F766E', bg: '#CCFBF1', sellable: true },
};

export const FOUNDRY_MERCHANT_BONUS_LABEL: Record<string, string> = {
  develop: '免费研发 1 次',
  income2: '收入 +2 格',
  vp4: '立刻 +4 分',
  cash5: '立刻 +£5',
  vp3: '立刻 +3 分',
};

export const FOUNDRY_BOT_DESCRIPTIONS: Record<BotLevel, string> = {
  easy: '偏好直白建厂和铺路，顺手卖货得分。',
  normal: '懂得搭运河/铁路网络、趁商埠首卖拿奖励，并留钱省顺位。',
  hard: '统筹双时代节奏、算清煤铁成本、抢高连线分与少花抢先手。',
};

/**
 * 18 industrial cities + 2 brewery farms arranged across a 1000x760 Midlands canvas.
 * Kept generously spaced so multi-slot tiles stay legible without overlap.
 */
export const FOUNDRY_CITIES: FoundryCityDef[] = [
  { id: 'stoke', name: '斯托克', subName: 'Stoke-on-Trent', region: 'blue', minPlayers: 4, x: 445, y: 95, slots: [['cotton', 'goods'], ['pottery', 'iron'], ['goods']] },
  { id: 'leek', name: '利克', subName: 'Leek', region: 'blue', minPlayers: 4, x: 710, y: 90, slots: [['cotton', 'goods'], ['cotton', 'coal']] },
  { id: 'stone', name: '斯通', subName: 'Stone', region: 'blue', minPlayers: 4, x: 430, y: 210, slots: [['cotton', 'brewery'], ['goods', 'coal']] },
  { id: 'uttoxeter', name: '尤托克西特', subName: 'Uttoxeter', region: 'teal', minPlayers: 3, x: 755, y: 200, slots: [['goods', 'brewery'], ['cotton', 'brewery']] },

  { id: 'stafford', name: '斯塔福德', subName: 'Stafford', region: 'teal', minPlayers: 2, x: 355, y: 295, slots: [['goods', 'brewery'], ['pottery']] },
  { id: 'burton', name: '伯顿', subName: 'Burton-on-Trent', region: 'teal', minPlayers: 2, x: 860, y: 315, slots: [['goods', 'coal'], ['brewery']] },
  { id: 'cannock', name: '坎诺克', subName: 'Cannock', region: 'teal', minPlayers: 2, x: 565, y: 345, slots: [['goods', 'coal'], ['coal']] },
  { id: 'farm_cannock', name: '坎诺克农庄', subName: 'Farmstead N.', region: 'farm', minPlayers: 2, x: 645, y: 245, isFarm: true, slots: [['brewery']] },

  { id: 'wolverhampton', name: '伍尔弗汉普顿', subName: 'Wolverhampton', region: 'amber', minPlayers: 2, x: 360, y: 455, slots: [['goods'], ['goods', 'coal']] },
  { id: 'walsall', name: '沃尔索尔', subName: 'Walsall', region: 'amber', minPlayers: 2, x: 575, y: 458, slots: [['iron', 'goods'], ['goods', 'brewery']] },
  { id: 'tamworth', name: '塔姆沃思', subName: 'Tamworth', region: 'teal', minPlayers: 2, x: 825, y: 438, slots: [['cotton', 'coal'], ['cotton', 'coal']] },
  { id: 'derby', name: '德比', subName: 'Derby', region: 'slate', minPlayers: 3, x: 1015, y: 215, slots: [['cotton', 'brewery'], ['cotton', 'goods'], ['iron']] },
  { id: 'belper', name: '贝尔珀', subName: 'Belper', region: 'slate', minPlayers: 3, x: 995, y: 95, slots: [['cotton', 'goods'], ['coal'], ['pottery']] },

  { id: 'coalbrookdale', name: '科尔布鲁克代尔', subName: 'Coalbrookdale', region: 'amber', minPlayers: 2, x: 148, y: 382, slots: [['iron', 'brewery'], ['iron'], ['coal']] },
  { id: 'dudley', name: '达德利', subName: 'Dudley', region: 'amber', minPlayers: 2, x: 300, y: 565, slots: [['coal'], ['iron']] },
  { id: 'birmingham', name: '伯明翰', subName: 'Birmingham', region: 'crimson', minPlayers: 2, x: 605, y: 565, slots: [['cotton', 'goods'], ['goods'], ['iron'], ['goods']] },
  { id: 'nuneaton', name: '纽尼顿', subName: 'Nuneaton', region: 'crimson', minPlayers: 2, x: 1045, y: 492, slots: [['goods', 'brewery'], ['cotton', 'coal']] },

  { id: 'kidderminster', name: '基德明斯特', subName: 'Kidderminster', region: 'amber', minPlayers: 2, x: 140, y: 652, slots: [['cotton', 'coal'], ['cotton']] },
  { id: 'farm_kidder', name: '西南农庄', subName: 'Farmstead S.', region: 'farm', minPlayers: 2, x: 400, y: 662, isFarm: true, slots: [['brewery']] },
  { id: 'coventry', name: '考文垂', subName: 'Coventry', region: 'crimson', minPlayers: 2, x: 885, y: 615, slots: [['pottery'], ['goods', 'iron'], ['goods', 'coal']] },
  { id: 'redditch', name: '雷迪奇', subName: 'Redditch', region: 'crimson', minPlayers: 2, x: 630, y: 695, slots: [['goods', 'coal'], ['iron']] },
  { id: 'worcester', name: '伍斯特', subName: 'Worcester', region: 'amber', minPlayers: 2, x: 145, y: 760, slots: [['cotton'], ['cotton']] },
];

export const FOUNDRY_MERCHANTS: FoundryMerchantDef[] = [
  { id: 'm_warrington', name: '沃灵顿商埠', minPlayers: 4, x: 195, y: 82, bonus: 'cash5', slotCount: 2 },
  { id: 'm_nottingham', name: '诺丁汉商埠', minPlayers: 3, x: 1095, y: 355, bonus: 'vp3', slotCount: 2 },
  { id: 'm_shrewsbury', name: '什鲁斯伯里商埠', minPlayers: 2, x: 105, y: 250, bonus: 'vp4', slotCount: 1 },
  { id: 'm_gloucester', name: '格洛斯特商埠', minPlayers: 2, x: 415, y: 768, bonus: 'develop', slotCount: 2 },
  { id: 'm_oxford', name: '牛津商埠', minPlayers: 2, x: 1050, y: 742, bonus: 'income2', slotCount: 2 },
];

export const FOUNDRY_EDGES: FoundryEdgeDef[] = [
  // North / Blue & Slate regions (4p / 3p)
  { id: 'warr_stoke', a: 'm_warrington', b: 'stoke', canal: true, rail: true },
  { id: 'stoke_leek', a: 'stoke', b: 'leek', canal: true, rail: true },
  { id: 'stoke_stone', a: 'stoke', b: 'stone', canal: true, rail: true },
  { id: 'leek_belper', a: 'leek', b: 'belper', canal: false, rail: true },
  { id: 'belper_derby', a: 'belper', b: 'derby', canal: true, rail: true },
  { id: 'stone_uttox', a: 'stone', b: 'uttoxeter', canal: false, rail: true },
  { id: 'stone_stafford', a: 'stone', b: 'stafford', canal: true, rail: true },
  { id: 'stone_burton', a: 'stone', b: 'burton', canal: true, rail: true, bend: -16 },
  { id: 'uttox_derby', a: 'uttoxeter', b: 'derby', canal: false, rail: true },
  { id: 'uttox_burton', a: 'uttoxeter', b: 'burton', canal: true, rail: true },
  { id: 'derby_nott', a: 'derby', b: 'm_nottingham', canal: true, rail: true },
  { id: 'derby_burton', a: 'derby', b: 'burton', canal: true, rail: true },
  { id: 'burton_nott', a: 'burton', b: 'm_nottingham', canal: true, rail: true, bend: 14 },

  // Central spine & connections reachable at 2p+
  { id: 'shrews_coal', a: 'm_shrewsbury', b: 'coalbrookdale', canal: true, rail: true },
  { id: 'coal_wolv', a: 'coalbrookdale', b: 'wolverhampton', canal: true, rail: true },
  { id: 'coal_kidder', a: 'coalbrookdale', b: 'kidderminster', canal: true, rail: true, bend: -18 },
  { id: 'staff_cannock', a: 'stafford', b: 'cannock', canal: true, rail: true },
  { id: 'cannock_farmn', a: 'cannock', b: 'farm_cannock', canal: true, rail: true },
  { id: 'cannock_wolv', a: 'cannock', b: 'wolverhampton', canal: true, rail: true },
  { id: 'cannock_walsall', a: 'cannock', b: 'walsall', canal: true, rail: true },
  { id: 'cannock_burton', a: 'cannock', b: 'burton', canal: false, rail: true },
  { id: 'burton_tam', a: 'burton', b: 'tamworth', canal: true, rail: true },
  { id: 'wolv_walsall', a: 'wolverhampton', b: 'walsall', canal: true, rail: true },
  { id: 'wolv_dudley', a: 'wolverhampton', b: 'dudley', canal: true, rail: true },
  { id: 'walsall_tam', a: 'walsall', b: 'tamworth', canal: false, rail: true },
  { id: 'walsall_birm', a: 'walsall', b: 'birmingham', canal: true, rail: true },
  { id: 'tam_birm', a: 'tamworth', b: 'birmingham', canal: true, rail: true },
  { id: 'tam_nuneaton', a: 'tamworth', b: 'nuneaton', canal: true, rail: true },

  // South / Black Country & Birmingham hub
  { id: 'dudley_birm', a: 'dudley', b: 'birmingham', canal: true, rail: true },
  { id: 'dudley_kidder', a: 'dudley', b: 'kidderminster', canal: true, rail: true },
  { id: 'kidder_worc', a: 'kidderminster', b: 'worcester', canal: true, rail: true },
  { id: 'kidder_farms', a: 'kidderminster', b: 'farm_kidder', canal: true, rail: true },
  { id: 'worc_birm', a: 'worcester', b: 'birmingham', canal: true, rail: true, bend: 20 },
  { id: 'worc_glouc', a: 'worcester', b: 'm_gloucester', canal: true, rail: true },
  { id: 'glouc_redd', a: 'm_gloucester', b: 'redditch', canal: true, rail: true },
  { id: 'redd_birm', a: 'redditch', b: 'birmingham', canal: false, rail: true },
  { id: 'redd_oxf', a: 'redditch', b: 'm_oxford', canal: true, rail: true, bend: 14 },
  { id: 'birm_cov', a: 'birmingham', b: 'coventry', canal: true, rail: true },
  { id: 'birm_nuneaton', a: 'birmingham', b: 'nuneaton', canal: false, rail: true },
  { id: 'birm_oxf', a: 'birmingham', b: 'm_oxford', canal: true, rail: true, bend: -18 },
  { id: 'nuneaton_cov', a: 'nuneaton', b: 'coventry', canal: true, rail: true },
  { id: 'cov_oxf', a: 'coventry', b: 'm_oxford', canal: false, rail: true },

  // Extra 2p link ensuring Stafford <-> Wolverhampton never strands Stafford in rail/canal
  { id: 'staff_wolv', a: 'stafford', b: 'wolverhampton', canal: true, rail: true, bend: -16 },
];

export const FOUNDRY_CITY_MAP = new Map(FOUNDRY_CITIES.map((c) => [c.id, c]));
export const FOUNDRY_MERCHANT_MAP = new Map(FOUNDRY_MERCHANTS.map((m) => [m.id, m]));
export const FOUNDRY_EDGE_MAP = new Map(FOUNDRY_EDGES.map((e) => [e.id, e]));

export function foundryIsCityActive(cityId: string, playerCount: number): boolean {
  const c = FOUNDRY_CITY_MAP.get(cityId);
  return Boolean(c && c.minPlayers <= playerCount);
}

export function foundryIsMerchantActive(merchantId: string, playerCount: number): boolean {
  const m = FOUNDRY_MERCHANT_MAP.get(merchantId);
  return Boolean(m && m.minPlayers <= playerCount);
}

export function foundryIsNodeActive(nodeId: string, playerCount: number): boolean {
  return foundryIsCityActive(nodeId, playerCount) || foundryIsMerchantActive(nodeId, playerCount);
}

export function foundryActiveEdges(playerCount: number): FoundryEdgeDef[] {
  return FOUNDRY_EDGES.filter(
    (e) => foundryIsNodeActive(e.a, playerCount) && foundryIsNodeActive(e.b, playerCount),
  );
}

/** Player mat industry stacks ordered from lowest level to highest level. */
export const FOUNDRY_MAT_STACKS: Record<FoundryIndustry, FoundryTileDef[]> = {
  coal: [
    { industry: 'coal', level: 1, cost: 5, coalCost: 0, ironCost: 0, vp: 1, incomeGain: 4, linkVp: 2, canalOnly: false, count: 1, outputCanal: 2, outputRail: 2 },
    { industry: 'coal', level: 2, cost: 7, coalCost: 0, ironCost: 0, vp: 2, incomeGain: 7, linkVp: 1, count: 2, outputCanal: 3, outputRail: 3 },
    { industry: 'coal', level: 3, cost: 8, coalCost: 0, ironCost: 1, vp: 3, incomeGain: 6, linkVp: 1, count: 2, outputCanal: 4, outputRail: 4 },
    { industry: 'coal', level: 4, cost: 10, coalCost: 0, ironCost: 1, vp: 4, incomeGain: 5, linkVp: 1, railOnly: true, count: 2, outputCanal: 5, outputRail: 5 },
  ],
  iron: [
    { industry: 'iron', level: 1, cost: 5, coalCost: 1, ironCost: 0, vp: 3, incomeGain: 3, linkVp: 1, count: 1, outputCanal: 4, outputRail: 4 },
    { industry: 'iron', level: 2, cost: 7, coalCost: 1, ironCost: 0, vp: 5, incomeGain: 3, linkVp: 1, count: 1, outputCanal: 4, outputRail: 4 },
    { industry: 'iron', level: 3, cost: 9, coalCost: 1, ironCost: 0, vp: 7, incomeGain: 2, linkVp: 1, count: 1, outputCanal: 5, outputRail: 5 },
    { industry: 'iron', level: 4, cost: 12, coalCost: 1, ironCost: 0, vp: 9, incomeGain: 1, linkVp: 1, railOnly: true, count: 1, outputCanal: 6, outputRail: 6 },
  ],
  brewery: [
    { industry: 'brewery', level: 1, cost: 5, coalCost: 0, ironCost: 1, vp: 4, incomeGain: 4, linkVp: 2, canalOnly: true, count: 2, outputCanal: 1, outputRail: 1 },
    { industry: 'brewery', level: 2, cost: 7, coalCost: 0, ironCost: 1, vp: 5, incomeGain: 5, linkVp: 2, count: 2, outputCanal: 1, outputRail: 2 },
    { industry: 'brewery', level: 3, cost: 9, coalCost: 0, ironCost: 1, vp: 7, incomeGain: 5, linkVp: 2, count: 2, outputCanal: 1, outputRail: 2 },
    { industry: 'brewery', level: 4, cost: 9, coalCost: 0, ironCost: 1, vp: 10, incomeGain: 5, linkVp: 2, railOnly: true, count: 1, outputCanal: 2, outputRail: 2 },
  ],
  cotton: [
    { industry: 'cotton', level: 1, cost: 12, coalCost: 0, ironCost: 0, vp: 5, incomeGain: 5, linkVp: 1, beerCost: 1, count: 3 },
    { industry: 'cotton', level: 2, cost: 14, coalCost: 1, ironCost: 0, vp: 5, incomeGain: 4, linkVp: 2, beerCost: 1, count: 2 },
    { industry: 'cotton', level: 3, cost: 16, coalCost: 1, ironCost: 1, vp: 9, incomeGain: 3, linkVp: 1, beerCost: 1, count: 3 },
    { industry: 'cotton', level: 4, cost: 18, coalCost: 1, ironCost: 1, vp: 12, incomeGain: 2, linkVp: 1, beerCost: 1, railOnly: true, count: 3 },
  ],
  goods: [
    { industry: 'goods', level: 1, cost: 8, coalCost: 1, ironCost: 0, vp: 3, incomeGain: 5, linkVp: 2, beerCost: 1, count: 1 },
    { industry: 'goods', level: 2, cost: 5, coalCost: 0, ironCost: 1, vp: 5, incomeGain: 1, linkVp: 1, beerCost: 1, count: 2 },
    { industry: 'goods', level: 3, cost: 12, coalCost: 2, ironCost: 0, vp: 4, incomeGain: 4, linkVp: 0, beerCost: 0, count: 1 },
    { industry: 'goods', level: 4, cost: 8, coalCost: 0, ironCost: 1, vp: 3, incomeGain: 6, linkVp: 1, beerCost: 1, count: 1 },
    { industry: 'goods', level: 5, cost: 16, coalCost: 1, ironCost: 0, vp: 8, incomeGain: 2, linkVp: 2, beerCost: 2, count: 2 },
    { industry: 'goods', level: 6, cost: 20, coalCost: 0, ironCost: 0, vp: 7, incomeGain: 6, linkVp: 1, beerCost: 0, count: 1 },
    { industry: 'goods', level: 7, cost: 16, coalCost: 1, ironCost: 1, vp: 9, incomeGain: 4, linkVp: 1, beerCost: 0, count: 1 },
    { industry: 'goods', level: 8, cost: 20, coalCost: 0, ironCost: 2, vp: 11, incomeGain: 1, linkVp: 1, beerCost: 1, railOnly: true, count: 2 },
  ],
  pottery: [
    { industry: 'pottery', level: 1, cost: 17, coalCost: 0, ironCost: 1, vp: 10, incomeGain: 5, linkVp: 1, beerCost: 1, noDevelop: true, count: 1 },
    { industry: 'pottery', level: 2, cost: 0, coalCost: 1, ironCost: 0, vp: 1, incomeGain: 1, linkVp: 1, beerCost: 1, count: 1 },
    { industry: 'pottery', level: 3, cost: 22, coalCost: 2, ironCost: 0, vp: 11, incomeGain: 5, linkVp: 1, beerCost: 2, noDevelop: true, count: 1 },
    { industry: 'pottery', level: 4, cost: 0, coalCost: 1, ironCost: 0, vp: 1, incomeGain: 1, linkVp: 1, beerCost: 1, count: 1 },
    { industry: 'pottery', level: 5, cost: 24, coalCost: 2, ironCost: 0, vp: 20, incomeGain: 5, linkVp: 1, beerCost: 2, railOnly: true, count: 1 },
  ],
};

/** Flattened per-tile progression for each industry mat stack. */
export const FOUNDRY_FLAT_MAT: Record<FoundryIndustry, FoundryTileDef[]> = Object.fromEntries(
  FOUNDRY_INDUSTRIES.map((ind) => [
    ind,
    FOUNDRY_MAT_STACKS[ind].flatMap((def) => Array.from({ length: def.count }, () => def)),
  ]),
) as Record<FoundryIndustry, FoundryTileDef[]>;

export function foundryCurrentTileDef(ind: FoundryIndustry, consumed: number): FoundryTileDef | null {
  return FOUNDRY_FLAT_MAT[ind][consumed] ?? null;
}

/**
 * Brass-faithful income track (positions 0..99).
 * Positions 0..10 map 1:1 to -10..0, 11..30 map 2 per level (1..10),
 * 31..60 map 3 per level (11..20), 61..99 map 4 per level (21..30).
 */
export const FOUNDRY_MAX_INCOME_POS = 99;
export const FOUNDRY_START_INCOME_POS = 10; // income level 0

export function foundryIncomeLevel(pos: number): number {
  const p = Math.max(0, Math.min(FOUNDRY_MAX_INCOME_POS, Math.floor(pos)));
  if (p <= 10) return p - 10;
  if (p <= 30) return Math.ceil((p - 10) / 2);
  if (p <= 60) return 10 + Math.ceil((p - 30) / 3);
  return 20 + Math.ceil((p - 60) / 4);
}

/** Stepping down by `levels` places the marker on the highest space of the target income level. */
export function foundryDropIncomeLevels(pos: number, levels: number): number {
  const curLevel = foundryIncomeLevel(pos);
  const target = Math.max(-10, curLevel - levels);
  if (target <= 0) return target + 10;
  if (target <= 10) return 10 + target * 2;
  if (target <= 20) return 30 + (target - 10) * 3;
  return Math.min(FOUNDRY_MAX_INCOME_POS, 60 + (target - 20) * 4);
}

/** Coal market has 14 spaces (2 cubes per price £1..£7, unlimited £8 overflow). */
export const FOUNDRY_COAL_MAX = 14;
export function foundryCoalPrice(cubesInMarket: number): number {
  if (cubesInMarket <= 0) return 8;
  return Math.max(1, 8 - Math.ceil(cubesInMarket / 2));
}

/** Iron market has 10 spaces (2 cubes per price £1..£5, unlimited £6 overflow). */
export const FOUNDRY_IRON_MAX = 10;
export function foundryIronPrice(cubesInMarket: number): number {
  if (cubesInMarket <= 0) return 6;
  return Math.max(1, 6 - Math.ceil(cubesInMarket / 2));
}

export function foundryBuildDeck(playerCount: number, mode: 'standard' | 'quick', rng: () => number): FoundryCard[] {
  const locationCounts: Array<[string, number]> = [
    ['stafford', 2],
    ['burton', 2],
    ['cannock', 2],
    ['wolverhampton', 2],
    ['walsall', 1],
    ['tamworth', 1],
    ['coalbrookdale', 3],
    ['dudley', 2],
    ['birmingham', 3],
    ['nuneaton', 1],
    ['kidderminster', 2],
    ['coventry', 3],
    ['redditch', 1],
    ['worcester', 2],
    ...(playerCount >= 3 ? ([['uttoxeter', 2], ['derby', 3], ['belper', 2]] as Array<[string, number]>) : []),
    ...(playerCount >= 4 ? ([['stoke', 3], ['leek', 2], ['stone', 2]] as Array<[string, number]>) : []),
  ];

  const industryCounts: Array<[FoundryIndustry[], number]> = [
    [['coal'], playerCount >= 4 ? 3 : 2],
    [['iron'], 4],
    [['brewery'], 5],
    [['pottery'], playerCount >= 4 ? 3 : 2],
    [['cotton', 'goods'], playerCount >= 3 ? 8 : 6],
  ];

  const cards: FoundryCard[] = [];
  let seq = 0;
  for (const [cityId, count] of locationCounts) {
    const n = mode === 'quick' ? Math.max(1, Math.round(count * 0.65)) : count;
    for (let i = 0; i < n; i++) {
      cards.push({ id: `loc-${cityId}-${seq++}`, kind: 'location', cityId });
    }
  }
  for (const [industries, count] of industryCounts) {
    const n = mode === 'quick' ? Math.max(1, Math.round(count * 0.65)) : count;
    for (let i = 0; i < n; i++) {
      cards.push({ id: `ind-${industries.join('_')}-${seq++}`, kind: 'industry', industries });
    }
  }

  // Shuffle
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

export function foundryMerchantPool(playerCount: number, rng: () => number): FoundryMerchantGood[] {
  const pool: FoundryMerchantGood[] = [
    'cotton',
    'cotton',
    'goods',
    'pottery',
    'any',
    'blank',
    'blank',
  ];
  if (playerCount >= 3) pool.push('goods', 'blank');
  if (playerCount >= 4) pool.push('cotton', 'pottery');
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}
