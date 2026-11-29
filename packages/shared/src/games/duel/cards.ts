import type { BotLevel } from '../../types/common.js';
import type {
  DuelCardColor,
  DuelCardDef,
  DuelResource,
  DuelScienceSymbol,
  DuelTokenDef,
  DuelWonderDef,
} from './types.js';

export const DUEL_RESOURCES: readonly DuelResource[] = [
  'wood',
  'stone',
  'clay',
  'glass',
  'scroll',
] as const;

export const DUEL_RESOURCE_META: Record<
  DuelResource,
  { name: string; color: string; bg: string; category: 'raw' | 'crafted' }
> = {
  wood: { name: '原木', color: '#78350F', bg: '#F5E6D3', category: 'raw' },
  stone: { name: '石材', color: '#475569', bg: '#E2E8F0', category: 'raw' },
  clay: { name: '黏土', color: '#C2410C', bg: '#FFEDD5', category: 'raw' },
  glass: { name: '琉璃', color: '#0284C7', bg: '#E0F2FE', category: 'crafted' },
  scroll: { name: '典籍', color: '#7C3AED', bg: '#EDE9FE', category: 'crafted' },
};

export const DUEL_COLOR_META: Record<
  DuelCardColor,
  { name: string; color: string; bg: string; border: string }
> = {
  raw: { name: '原料', color: '#78350F', bg: '#FDF3E7', border: '#D6B68C' },
  crafted: { name: '工坊', color: '#475569', bg: '#F1F5F9', border: '#94A3B8' },
  civic: { name: '市政', color: '#1D4ED8', bg: '#EFF6FF', border: '#93C5FD' },
  science: { name: '科研', color: '#15803D', bg: '#F0FDF4', border: '#86EFAC' },
  military: { name: '军备', color: '#B91C1C', bg: '#FEF2F2', border: '#FCA5A5' },
  commerce: { name: '商贸', color: '#B45309', bg: '#FFFBEB', border: '#FCD34D' },
  guild: { name: '行会', color: '#6D28D9', bg: '#F5F3FF', border: '#C4B5FD' },
};

export const DUEL_SCIENCE_META: Record<
  DuelScienceSymbol,
  { name: string; color: string; bg: string }
> = {
  compass: { name: '规矩', color: '#047857', bg: '#D1FAE5' },
  gear: { name: '机枢', color: '#0F766E', bg: '#CCFBF1' },
  tablet: { name: '石碑', color: '#15803D', bg: '#DCFCE7' },
  scale: { name: '天平', color: '#166534', bg: '#BBF7D0' },
  quill: { name: '羽笔', color: '#065F46', bg: '#A7F3D0' },
  astrolabe: { name: '星盘', color: '#0D9488', bg: '#99F6E4' },
  law: { name: '法典', color: '#B45309', bg: '#FEF3C7' },
};

/** 66 balanced original cards: 23 Age I, 23 Age II, 14 Age III + 6 Guilds. */
export const DUEL_CARDS: readonly DuelCardDef[] = [
  // ===== AGE I (23) =====
  { id: 'a1_lumber', age: 1, name: '松木伐场', color: 'raw', produces: { wood: 1 } },
  { id: 'a1_timber', age: 1, name: '林间木作', color: 'raw', costCoins: 1, produces: { wood: 1 } },
  { id: 'a1_quarry', age: 1, name: '北坡采石场', color: 'raw', produces: { stone: 1 } },
  { id: 'a1_stonepit', age: 1, name: '灰岩矿坑', color: 'raw', costCoins: 1, produces: { stone: 1 } },
  { id: 'a1_claypool', age: 1, name: '河畔黏土窑', color: 'raw', produces: { clay: 1 } },
  { id: 'a1_brickyard', age: 1, name: '红土采掘场', color: 'raw', costCoins: 1, produces: { clay: 1 } },
  { id: 'a1_glassworks', age: 1, name: '海砂琉璃窑', color: 'crafted', costCoins: 1, produces: { glass: 1 } },
  { id: 'a1_scriptorium', age: 1, name: '莎草造纸坊', color: 'crafted', costCoins: 1, produces: { scroll: 1 } },

  { id: 'a1_theater', age: 1, name: '露天剧场', color: 'civic', vp: 3, chainSymbol: 'mask' },
  { id: 'a1_altar', age: 1, name: '日晷祭坛', color: 'civic', vp: 3, chainSymbol: 'sun' },
  { id: 'a1_baths', age: 1, name: '石砌浴池', color: 'civic', costRes: { stone: 1 }, vp: 3, chainSymbol: 'drop' },
  { id: 'a1_plaza', age: 1, name: '白石议会坪', color: 'civic', vp: 2, chainSymbol: 'pillar' },

  { id: 'a1_workshop', age: 1, name: '匠心工棚', color: 'science', costRes: { scroll: 1 }, science: 'gear', vp: 1, chainSymbol: 'wheel' },
  { id: 'a1_apothecary', age: 1, name: '草药研室', color: 'science', costRes: { glass: 1 }, science: 'compass', vp: 1, chainSymbol: 'flask' },
  { id: 'a1_academy_i', age: 1, name: '石刻讲堂', color: 'science', costCoins: 2, science: 'tablet', chainSymbol: 'book' },
  { id: 'a1_observatory_i', age: 1, name: '草稿抄本室', color: 'science', costCoins: 2, science: 'quill', chainSymbol: 'ink' },

  { id: 'a1_guardtower', age: 1, name: '木栅哨塔', color: 'military', shields: 1 },
  { id: 'a1_stables', age: 1, name: '边塞马厩', color: 'military', costRes: { wood: 1 }, shields: 1, chainSymbol: 'horse' },
  { id: 'a1_garrison', age: 1, name: '红砖兵营', color: 'military', costRes: { clay: 1 }, shields: 1, chainSymbol: 'sword' },
  { id: 'a1_palisade', age: 1, name: '前沿防线', color: 'military', costCoins: 2, shields: 1, chainSymbol: 'tower' },

  { id: 'a1_tavern', age: 1, name: '海风旅店', color: 'commerce', coinsNow: 4, chainSymbol: 'jug' },
  { id: 'a1_wood_depot', age: 1, name: '原木行栈', color: 'commerce', costCoins: 3, discountRes: ['wood'] },
  { id: 'a1_clay_stone_depot', age: 1, name: '石砖货栈', color: 'commerce', costCoins: 3, discountRes: ['stone', 'clay'] },

  // ===== AGE II (23) =====
  { id: 'a2_sawmill', age: 2, name: '水力锯木厂', color: 'raw', costCoins: 2, produces: { wood: 2 } },
  { id: 'a2_quarry_ii', age: 2, name: '深层采石场', color: 'raw', costCoins: 2, produces: { stone: 2 } },
  { id: 'a2_kiln', age: 2, name: '连窑砖厂', color: 'raw', costCoins: 2, produces: { clay: 2 } },
  { id: 'a2_glassblower', age: 2, name: '彩釉吹制坊', color: 'crafted', produces: { glass: 1 } },
  { id: 'a2_dryingroom', age: 2, name: '卷轴装裱阁', color: 'crafted', produces: { scroll: 1 } },

  { id: 'a2_courthouse', age: 2, name: '石柱法院', color: 'civic', costRes: { wood: 2, glass: 1 }, vp: 5 },
  { id: 'a2_statue', age: 2, name: '青铜雕像', color: 'civic', costRes: { clay: 2 }, vp: 4, chainFrom: 'mask', chainSymbol: 'laurel' },
  { id: 'a2_temple', age: 2, name: '穹顶神殿', color: 'civic', costRes: { wood: 1, scroll: 1 }, vp: 4, chainFrom: 'sun', chainSymbol: 'lyre' },
  { id: 'a2_aqueduct', age: 2, name: '高架渡槽', color: 'civic', costRes: { stone: 3 }, vp: 5, chainFrom: 'drop' },

  { id: 'a2_dispensary', age: 2, name: '炼金药房', color: 'science', costRes: { clay: 2, stone: 1 }, science: 'scale', vp: 2, chainFrom: 'flask' },
  { id: 'a2_laboratory', age: 2, name: '机械实验室', color: 'science', costRes: { wood: 1, glass: 2 }, science: 'gear', vp: 1, chainFrom: 'wheel', chainSymbol: 'lamp' },
  { id: 'a2_school', age: 2, name: '古典书院', color: 'science', costRes: { wood: 1, scroll: 2 }, science: 'quill', vp: 1, chainFrom: 'ink', chainSymbol: 'harp' },
  { id: 'a2_library_ii', age: 2, name: '星象测绘台', color: 'science', costRes: { stone: 1, wood: 1, glass: 1 }, science: 'astrolabe', vp: 2, chainFrom: 'book' },

  { id: 'a2_walls', age: 2, name: '巨石城垣', color: 'military', costRes: { stone: 2 }, shields: 2, chainFrom: 'tower' },
  { id: 'a2_horsebreeders', age: 2, name: '铁甲骑营', color: 'military', costRes: { clay: 1, wood: 1 }, shields: 1, chainFrom: 'horse' },
  { id: 'a2_barracks', age: 2, name: '长矛方阵营', color: 'military', costCoins: 3, shields: 1, chainFrom: 'sword' },
  { id: 'a2_archery', age: 2, name: '长弓靶场', color: 'military', costRes: { stone: 1, wood: 1, scroll: 1 }, shields: 2, chainSymbol: 'bow' },
  { id: 'a2_parade', age: 2, name: '校场阅兵台', color: 'military', costRes: { clay: 2, glass: 1 }, shields: 2, chainSymbol: 'helmet' },

  { id: 'a2_forum', age: 2, name: '四方集市', color: 'commerce', costCoins: 3, costRes: { clay: 1 }, wildcardCrafted: true },
  { id: 'a2_caravansery', age: 2, name: '丝路驼队站', color: 'commerce', costCoins: 2, costRes: { glass: 1, scroll: 1 }, wildcardRaw: true },
  { id: 'a2_customs', age: 2, name: '港口海关', color: 'commerce', costCoins: 4, discountRes: ['glass', 'scroll'] },
  { id: 'a2_brewery', age: 2, name: '金麦酿坊', color: 'commerce', coinsNow: 6 },
  { id: 'a2_rostrum', age: 2, name: '议政讲坛', color: 'civic', costRes: { stone: 1, wood: 1 }, vp: 4, chainFrom: 'pillar', chainSymbol: 'crown' },

  // ===== AGE III BASE (14) + GUILDS (6) = 20 =====
  { id: 'a3_palace', age: 3, name: '城邦总督府', color: 'civic', costRes: { clay: 1, stone: 1, wood: 1, glass: 2 }, vp: 7 },
  { id: 'a3_townhall', age: 3, name: '黄金市政厅', color: 'civic', costRes: { stone: 3, wood: 2 }, vp: 7 },
  { id: 'a3_obelisk', age: 3, name: '晨曦方尖碑', color: 'civic', costRes: { stone: 2, glass: 1 }, vp: 5, chainFrom: 'pillar' },
  { id: 'a3_gardens_c', age: 3, name: '泉水御苑', color: 'civic', costRes: { clay: 2, wood: 2 }, vp: 6, chainFrom: 'laurel' },
  { id: 'a3_pantheon', age: 3, name: '万邦圣殿', color: 'civic', costRes: { clay: 1, wood: 1, scroll: 2 }, vp: 6, chainFrom: 'lyre' },
  { id: 'a3_senate', age: 3, name: '大理石长老院', color: 'civic', costRes: { clay: 2, stone: 1, scroll: 1 }, vp: 5, chainFrom: 'crown' },

  { id: 'a3_academy_iii', age: 3, name: '皇家研究院', color: 'science', costRes: { stone: 1, wood: 1, glass: 2 }, science: 'compass', vp: 3, chainFrom: 'lamp' },
  { id: 'a3_university', age: 3, name: '博雅大学堂', color: 'science', costRes: { clay: 1, glass: 1, scroll: 1 }, science: 'astrolabe', vp: 2, chainFrom: 'harp' },
  { id: 'a3_study', age: 3, name: '天体演算厅', color: 'science', costRes: { wood: 2, glass: 1, scroll: 1 }, science: 'scale', vp: 3 },

  { id: 'a3_fortifications', age: 3, name: '雄关要塞', color: 'military', costRes: { stone: 2, clay: 1, scroll: 1 }, shields: 2, chainFrom: 'tower' },
  { id: 'a3_siege', age: 3, name: '攻城工兵营', color: 'military', costRes: { wood: 3, glass: 1 }, shields: 2, chainFrom: 'bow' },
  { id: 'a3_arsenal', age: 3, name: '青铜兵工厂', color: 'military', costRes: { clay: 3, wood: 2 }, shields: 3 },
  { id: 'a3_arena_m', age: 3, name: '凯旋演武场', color: 'military', costRes: { stone: 2, clay: 1 }, shields: 2, chainFrom: 'helmet' },

  { id: 'a3_lighthouse_c', age: 3, name: '海港贸易总署', color: 'commerce', costRes: { clay: 2, glass: 1, scroll: 1 }, vp: 3, coinsPerColor: { color: 'raw', amount: 1 }, chainFrom: 'jug' },

  // ===== AGE III GUILDS (6) =====
  { id: 'g_builders', age: 3, name: '工匠奇观行会', color: 'guild', costRes: { stone: 2, clay: 1, wood: 1, glass: 1 }, guildRule: 'builders' },
  { id: 'g_moneylenders', age: 3, name: '钱庄银号行会', color: 'guild', costRes: { stone: 2, wood: 2 }, guildRule: 'moneylenders' },
  { id: 'g_merchants', age: 3, name: '金商联会', color: 'guild', costRes: { clay: 1, wood: 1, glass: 1, scroll: 1 }, coinsPerColor: { color: 'commerce', amount: 1 }, guildRule: 'merchants' },
  { id: 'g_magistrates', age: 3, name: '执政官行会', color: 'guild', costRes: { wood: 2, clay: 1, scroll: 1 }, coinsPerColor: { color: 'civic', amount: 1 }, guildRule: 'magistrates' },
  { id: 'g_tacticians', age: 3, name: '参谋统帅行会', color: 'guild', costRes: { stone: 2, clay: 1, scroll: 1 }, coinsPerColor: { color: 'military', amount: 1 }, guildRule: 'tacticians' },
  { id: 'g_scientists', age: 3, name: '格物博物行会', color: 'guild', costRes: { clay: 2, wood: 2 }, coinsPerColor: { color: 'science', amount: 1 }, guildRule: 'scientists' },
] as const;

export const DUEL_CARD_BY_ID: ReadonlyMap<string, DuelCardDef> = new Map(
  DUEL_CARDS.map((c) => [c.id, c]),
);

/** 10 unique Monument Wonders. */
export const DUEL_WONDERS: readonly DuelWonderDef[] = [
  { id: 'lighthouse', name: '海岸大灯塔', summary: '产出任意原料×1 · 4 分', costRes: { wood: 2, stone: 1, glass: 1 }, wildcardRaw: true, vp: 4 },
  { id: 'gardens', name: '云台空中苑', summary: '直得 6 金 · 再行动 · 3 分', costRes: { wood: 2, glass: 1, scroll: 1 }, coinsNow: 6, playAgain: true, vp: 3 },
  { id: 'colossus', name: '青铜巨像门', summary: '2 盾 · 3 分', costRes: { clay: 3, glass: 1 }, shields: 2, vp: 3 },
  { id: 'citadel', name: '狮心山巅堡', summary: '1 盾 · 3 金 · 再行动 · 3 分', costRes: { stone: 2, clay: 1, scroll: 1 }, shields: 1, coinsNow: 3, playAgain: true, vp: 3 },
  { id: 'library', name: '万卷大书库', summary: '从保留 3 枚发展印记选 1 · 4 分', costRes: { wood: 3, glass: 1, scroll: 1 }, drawFromReserve: true, vp: 4 },
  { id: 'mausoleum', name: '白玉纪念堂', summary: '从弃牌堆免费建 1 张 · 2 分', costRes: { clay: 2, glass: 2, scroll: 1 }, buildFromDiscard: true, vp: 2 },
  { id: 'sphinx', name: '风沙狮身台', summary: '再行动 · 6 分', costRes: { stone: 1, clay: 1, glass: 2 }, playAgain: true, vp: 6 },
  { id: 'circus', name: '大竞技圆场', summary: '拆对手 1 张灰色工坊 · 1 盾 · 3 分', costRes: { clay: 2, stone: 2 }, destroyColor: 'crafted', shields: 1, vp: 3 },
  { id: 'harbor', name: '千帆黄金港', summary: '产出任意工艺×1 · 对手失 3 金 · 3 分', costRes: { wood: 1, stone: 1, clay: 1, scroll: 1 }, wildcardCrafted: true, oppLoseCoins: 3, vp: 3 },
  { id: 'statue', name: '铁铸凯旋门', summary: '拆对手 1 张棕色原料 · 对手失 3 金 · 3 分', costRes: { stone: 2, wood: 1, clay: 1 }, destroyColor: 'raw', oppLoseCoins: 3, vp: 3 },
] as const;

export const DUEL_WONDER_BY_ID: ReadonlyMap<string, DuelWonderDef> = new Map(
  DUEL_WONDERS.map((w) => [w.id, w]),
);

/** 8 Progress Seals (5 public + 3 secret reserve). */
export const DUEL_TOKENS: readonly DuelTokenDef[] = [
  { id: 'agriculture', name: '丰登农政', desc: '立即获得 6 金，终局 +4 分' },
  { id: 'architecture', name: '精工巧筑', desc: '此后筑造奇观免除任意 2 份短缺资源' },
  { id: 'economy', name: '银号税权', desc: '对手向银行支付的买资源贸易费改归你收取' },
  { id: 'law', name: '城邦法典', desc: '获得第 7 种唯一科研符号「法典」' },
  { id: 'masonry', name: '石雕市政', desc: '此后建造蓝色市政卡免除任意 2 份短缺资源' },
  { id: 'mathematics', name: '几何算学', desc: '终局按你持有的每枚发展印记 +3 分' },
  { id: 'strategy', name: '用兵谋略', desc: '此后建造红色军备卡额外 +1 盾' },
  { id: 'theology', name: '星象神谕', desc: '此后所有己方奇观额外附带一次连续行动' },
] as const;

export const DUEL_TOKEN_BY_ID: ReadonlyMap<string, DuelTokenDef> = new Map(
  DUEL_TOKENS.map((t) => [t.id, t]),
);

export interface DuelPyramidSlotTemplate {
  slot: number;
  row: number;
  col: number;
  faceUp: boolean;
  coveredBy: number[];
}

/**
 * Age I (20): rows 2-3-4-5-6 upright.
 * Age II (20): rows 6-5-4-3-2 inverted.
 * Age III (20): rows 2-3-4-2-4-3-2 double-spire diamond.
 */
export const DUEL_PYRAMID_TEMPLATES: Record<1 | 2 | 3, readonly DuelPyramidSlotTemplate[]> = {
  1: [
    // Row 0 (2): 0,1 covered by row 1 (2,3,4)
    { slot: 0, row: 0, col: 0, faceUp: true, coveredBy: [2, 3] },
    { slot: 1, row: 0, col: 1, faceUp: true, coveredBy: [3, 4] },
    // Row 1 (3): 2,3,4 covered by row 2 (5,6,7,8)
    { slot: 2, row: 1, col: 0, faceUp: false, coveredBy: [5, 6] },
    { slot: 3, row: 1, col: 1, faceUp: false, coveredBy: [6, 7] },
    { slot: 4, row: 1, col: 2, faceUp: false, coveredBy: [7, 8] },
    // Row 2 (4): 5,6,7,8 covered by row 3 (9..13)
    { slot: 5, row: 2, col: 0, faceUp: true, coveredBy: [9, 10] },
    { slot: 6, row: 2, col: 1, faceUp: true, coveredBy: [10, 11] },
    { slot: 7, row: 2, col: 2, faceUp: true, coveredBy: [11, 12] },
    { slot: 8, row: 2, col: 3, faceUp: true, coveredBy: [12, 13] },
    // Row 3 (5): 9..13 covered by row 4 (14..19)
    { slot: 9, row: 3, col: 0, faceUp: false, coveredBy: [14, 15] },
    { slot: 10, row: 3, col: 1, faceUp: false, coveredBy: [15, 16] },
    { slot: 11, row: 3, col: 2, faceUp: false, coveredBy: [16, 17] },
    { slot: 12, row: 3, col: 3, faceUp: false, coveredBy: [17, 18] },
    { slot: 13, row: 3, col: 4, faceUp: false, coveredBy: [18, 19] },
    // Row 4 (6): initially exposed bottom row
    { slot: 14, row: 4, col: 0, faceUp: true, coveredBy: [] },
    { slot: 15, row: 4, col: 1, faceUp: true, coveredBy: [] },
    { slot: 16, row: 4, col: 2, faceUp: true, coveredBy: [] },
    { slot: 17, row: 4, col: 3, faceUp: true, coveredBy: [] },
    { slot: 18, row: 4, col: 4, faceUp: true, coveredBy: [] },
    { slot: 19, row: 4, col: 5, faceUp: true, coveredBy: [] },
  ],
  2: [
    // Row 0 (6): 0..5 covered by row 1 (6..10)
    { slot: 0, row: 0, col: 0, faceUp: true, coveredBy: [6] },
    { slot: 1, row: 0, col: 1, faceUp: true, coveredBy: [6, 7] },
    { slot: 2, row: 0, col: 2, faceUp: true, coveredBy: [7, 8] },
    { slot: 3, row: 0, col: 3, faceUp: true, coveredBy: [8, 9] },
    { slot: 4, row: 0, col: 4, faceUp: true, coveredBy: [9, 10] },
    { slot: 5, row: 0, col: 5, faceUp: true, coveredBy: [10] },
    // Row 1 (5): 6..10 covered by row 2 (11..14)
    { slot: 6, row: 1, col: 0, faceUp: false, coveredBy: [11] },
    { slot: 7, row: 1, col: 1, faceUp: false, coveredBy: [11, 12] },
    { slot: 8, row: 1, col: 2, faceUp: false, coveredBy: [12, 13] },
    { slot: 9, row: 1, col: 3, faceUp: false, coveredBy: [13, 14] },
    { slot: 10, row: 1, col: 4, faceUp: false, coveredBy: [14] },
    // Row 2 (4): 11..14 covered by row 3 (15..17)
    { slot: 11, row: 2, col: 0, faceUp: true, coveredBy: [15] },
    { slot: 12, row: 2, col: 1, faceUp: true, coveredBy: [15, 16] },
    { slot: 13, row: 2, col: 2, faceUp: true, coveredBy: [16, 17] },
    { slot: 14, row: 2, col: 3, faceUp: true, coveredBy: [17] },
    // Row 3 (3): 15..17 covered by row 4 (18,19)
    { slot: 15, row: 3, col: 0, faceUp: false, coveredBy: [18] },
    { slot: 16, row: 3, col: 1, faceUp: false, coveredBy: [18, 19] },
    { slot: 17, row: 3, col: 2, faceUp: false, coveredBy: [19] },
    // Row 4 (2): initially exposed bottom row
    { slot: 18, row: 4, col: 0, faceUp: true, coveredBy: [] },
    { slot: 19, row: 4, col: 1, faceUp: true, coveredBy: [] },
  ],
  3: [
    // Row 0 (2): 0,1 covered by 2,3,4
    { slot: 0, row: 0, col: 0, faceUp: true, coveredBy: [2, 3] },
    { slot: 1, row: 0, col: 1, faceUp: true, coveredBy: [3, 4] },
    // Row 1 (3): 2,3,4 covered by 5..8
    { slot: 2, row: 1, col: 0, faceUp: false, coveredBy: [5, 6] },
    { slot: 3, row: 1, col: 1, faceUp: false, coveredBy: [6, 7] },
    { slot: 4, row: 1, col: 2, faceUp: false, coveredBy: [7, 8] },
    // Row 2 (4): 5,6 covered by 9; 7,8 covered by 10
    { slot: 5, row: 2, col: 0, faceUp: true, coveredBy: [9] },
    { slot: 6, row: 2, col: 1, faceUp: true, coveredBy: [9] },
    { slot: 7, row: 2, col: 2, faceUp: true, coveredBy: [10] },
    { slot: 8, row: 2, col: 3, faceUp: true, coveredBy: [10] },
    // Row 3 (2 bridge): 9 covered by 11,12; 10 covered by 13,14
    { slot: 9, row: 3, col: 0, faceUp: false, coveredBy: [11, 12] },
    { slot: 10, row: 3, col: 1, faceUp: false, coveredBy: [13, 14] },
    // Row 4 (4): 11..14 covered by 15..17
    { slot: 11, row: 4, col: 0, faceUp: true, coveredBy: [15] },
    { slot: 12, row: 4, col: 1, faceUp: true, coveredBy: [15, 16] },
    { slot: 13, row: 4, col: 2, faceUp: true, coveredBy: [16, 17] },
    { slot: 14, row: 4, col: 3, faceUp: true, coveredBy: [17] },
    // Row 5 (3): 15..17 covered by 18,19
    { slot: 15, row: 5, col: 0, faceUp: false, coveredBy: [18] },
    { slot: 16, row: 5, col: 1, faceUp: false, coveredBy: [18, 19] },
    { slot: 17, row: 5, col: 2, faceUp: false, coveredBy: [19] },
    // Row 6 (2): initially exposed bottom row
    { slot: 18, row: 6, col: 0, faceUp: true, coveredBy: [] },
    { slot: 19, row: 6, col: 1, faceUp: true, coveredBy: [] },
  ],
};

export const DUEL_BOT_DESCRIPTIONS: Record<BotLevel, string> = {
  easy: '看到能建的便宜牌就顺手拿，很少防备军势推城或科研压线。',
  normal: '兼顾基建产出、军事与市政收益，能在关键时刻防守绝杀牌。',
  hard: '精确计算资源贸易价与揭牌风险，主动借再行动抢关键奇观并视局势切换三线制胜。',
};
