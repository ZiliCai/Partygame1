import type { BotLevel } from '../../types/common.js';
import type { MonoCardDef, MonoColorGroup, MonoTileDef } from './types.js';

export const MONO_BOARD_SIZE = 28;
export const MONO_GO_SALARY = 200;
export const MONO_BAIL_COST = 50;
export const MONO_STATION_RENTS = [25, 50, 100, 200] as const;
export const MONO_FAST_ROUNDS = 30;
export const MONO_CLASSIC_MAX_ROUNDS = 120;
export const MONO_EVENTS_MAX = 45;
export const MONO_LOG_MAX = 35;

export const MONO_COLOR_META: Record<
  MonoColorGroup,
  { name: string; color: string; bg: string }
> = {
  brown: { name: '棕巷街区', color: '#78350F', bg: '#F5E6D3' },
  sky: { name: '晴空街区', color: '#0284C7', bg: '#E0F2FE' },
  magenta: { name: '紫霞街区', color: '#BE185D', bg: '#FCE7F3' },
  orange: { name: '金橘街区', color: '#EA580C', bg: '#FFEDD5' },
  red: { name: '丹枫街区', color: '#DC2626', bg: '#FEE2E2' },
  yellow: { name: '琥珀街区', color: '#CA8A04', bg: '#FEF9C3' },
  green: { name: '翡翠街区', color: '#15803D', bg: '#DCFCE7' },
  blue: { name: '海湾街区', color: '#1D4ED8', bg: '#DBEAFE' },
};

export const MONO_TILES: readonly MonoTileDef[] = [
  { index: 0, name: '起点', kind: 'go' },
  { index: 1, name: '老街胡同', kind: 'property', group: 'brown', price: 60, buildCost: 50, rents: [4, 20, 60, 180, 320, 450] },
  { index: 2, name: '青石巷', kind: 'property', group: 'brown', price: 80, buildCost: 50, rents: [6, 30, 90, 250, 420, 560] },
  { index: 3, name: '东郊车站', kind: 'station', price: 180 },
  { index: 4, name: '梧桐里', kind: 'property', group: 'sky', price: 100, buildCost: 50, rents: [8, 40, 110, 300, 460, 620] },
  { index: 5, name: '机会', kind: 'chance' },
  { index: 6, name: '南湖路', kind: 'property', group: 'sky', price: 120, buildCost: 50, rents: [10, 45, 125, 330, 500, 680] },
  { index: 7, name: '暂留区', kind: 'jail' },
  { index: 8, name: '云锦坊', kind: 'property', group: 'magenta', price: 140, buildCost: 100, rents: [12, 60, 170, 450, 650, 820] },
  { index: 9, name: '绣楼街', kind: 'property', group: 'magenta', price: 160, buildCost: 100, rents: [14, 70, 190, 500, 700, 900] },
  { index: 10, name: '南湾港口', kind: 'station', price: 180 },
  { index: 11, name: '灯火市集', kind: 'property', group: 'orange', price: 180, buildCost: 100, rents: [16, 80, 220, 550, 760, 960] },
  { index: 12, name: '命运', kind: 'fate' },
  { index: 13, name: '东门广场', kind: 'property', group: 'orange', price: 200, buildCost: 100, rents: [18, 90, 240, 600, 820, 1020] },
  { index: 14, name: '街心花园', kind: 'free' },
  { index: 15, name: '红砖艺区', kind: 'property', group: 'red', price: 220, buildCost: 150, rents: [20, 100, 280, 700, 900, 1100] },
  { index: 16, name: '星光大道', kind: 'property', group: 'red', price: 240, buildCost: 150, rents: [22, 110, 300, 740, 950, 1160] },
  { index: 17, name: '西城枢纽', kind: 'station', price: 180 },
  { index: 18, name: '金穗街', kind: 'property', group: 'yellow', price: 260, buildCost: 150, rents: [24, 120, 330, 790, 1010, 1220] },
  { index: 19, name: '机会', kind: 'chance' },
  { index: 20, name: '琥珀湾', kind: 'property', group: 'yellow', price: 280, buildCost: 150, rents: [26, 130, 360, 840, 1060, 1280] },
  { index: 21, name: '违章暂留', kind: 'gotojail' },
  { index: 22, name: '翡翠绿廊', kind: 'property', group: 'green', price: 300, buildCost: 200, rents: [28, 140, 400, 920, 1140, 1380] },
  { index: 23, name: '玉兰公馆', kind: 'property', group: 'green', price: 320, buildCost: 200, rents: [32, 160, 440, 980, 1200, 1450] },
  { index: 24, name: '北境高铁', kind: 'station', price: 180 },
  { index: 25, name: '明珠外滩', kind: 'property', group: 'blue', price: 360, buildCost: 200, rents: [38, 185, 520, 1100, 1340, 1620] },
  { index: 26, name: '城市税', kind: 'tax', taxAmount: 120 },
  { index: 27, name: '天际峰顶', kind: 'property', group: 'blue', price: 400, buildCost: 200, rents: [50, 220, 620, 1280, 1550, 1900] },
] as const;

export const MONO_CHANCE_CARDS: readonly MonoCardDef[] = [
  { id: 'c1', deck: 'chance', title: '市政分红', text: '城市季度建设分红到账，领取 $150', effect: { type: 'cash', delta: 150 } },
  { id: 'c2', deck: 'chance', title: '直达起点', text: '快步返回起点并领取工薪 $200', effect: { type: 'move', target: 0, collectGo: true } },
  { id: 'c3', deck: 'chance', title: '考察天际峰顶', text: '前往天际峰顶考察地段（经过起点领 $200）', effect: { type: 'move', target: 27, collectGo: true } },
  { id: 'c4', deck: 'chance', title: '交通补贴', text: '直达最近一座交通枢纽；若已归属别人需照常付租', effect: { type: 'nearest_station' } },
  { id: 'c5', deck: 'chance', title: '通行豁免券', text: '获颁免拘通行证 1 张，可抵消暂留区滞留', effect: { type: 'bail_card' } },
  { id: 'c6', deck: 'chance', title: '道路修缮令', text: '每栋小屋出资 $25，每座大酒店出资 $100', effect: { type: 'repairs', houseCost: 25, hotelCost: 100 } },
  { id: 'c7', deck: 'chance', title: '违章停车罚单', text: '上缴交通整顿罚款 $80', effect: { type: 'cash', delta: -80 } },
  { id: 'c8', deck: 'chance', title: '前移三格', text: '沿街漫步向前多走 3 格', effect: { type: 'move_rel', steps: 3 } },
  { id: 'c9', deck: 'chance', title: '返修误工费', text: '临时退后 3 格检查街区设施', effect: { type: 'move_rel', steps: -3 } },
  { id: 'c10', deck: 'chance', title: '违章带离', text: '直接前往暂留区，不领起点工薪', effect: { type: 'go_jail' } },
  { id: 'c11', deck: 'chance', title: '漫步星光大道', text: '前往星光大道参观（经过起点领 $200）', effect: { type: 'move', target: 16, collectGo: true } },
  { id: 'c12', deck: 'chance', title: '商铺开业礼', text: '每位尚未破产的对手向你致贺礼 $40', effect: { type: 'collect_each', amount: 40 } },
] as const;

export const MONO_FATE_CARDS: readonly MonoCardDef[] = [
  { id: 'f1', deck: 'fate', title: '旧城改造补贴', text: '名下商圈获得市财政补贴 $120', effect: { type: 'cash', delta: 120 } },
  { id: 'f2', deck: 'fate', title: '退税入账', text: '季度税务核减退回现金 $75', effect: { type: 'cash', delta: 75 } },
  { id: 'f3', deck: 'fate', title: '紧急医疗账单', text: '支付体检与理疗账单 $100', effect: { type: 'cash', delta: -100 } },
  { id: 'f4', deck: 'fate', title: '地产评审获奖', text: '评为年度示范物业，每位对手付你 $35', effect: { type: 'collect_each', amount: 35 } },
  { id: 'f5', deck: 'fate', title: '免拘通行券', text: '留存 1 张免拘通行证备用', effect: { type: 'bail_card' } },
  { id: 'f6', deck: 'fate', title: '返回街心花园', text: '前往街心花园歇息（经过起点领 $200）', effect: { type: 'move', target: 14, collectGo: true } },
  { id: 'f7', deck: 'fate', title: '安全巡检', text: '按每栋小屋 $30、每座大酒店 $90 缴纳巡检费', effect: { type: 'repairs', houseCost: 30, hotelCost: 90 } },
  { id: 'f8', deck: 'fate', title: '暂留传唤', text: '直接前往暂留区配合登记，不领起点工薪', effect: { type: 'go_jail' } },
  { id: 'f9', deck: 'fate', title: '老街文艺基金', text: '前往老街胡同采风（经过起点领 $200）', effect: { type: 'move', target: 1, collectGo: true } },
  { id: 'f10', deck: 'fate', title: '物业年终分红', text: '商户联合会兑付年终股息 $100', effect: { type: 'cash', delta: 100 } },
  { id: 'f11', deck: 'fate', title: '外墙翻新费', text: '支付街区外墙维护工程费 $60', effect: { type: 'cash', delta: -60 } },
  { id: 'f12', deck: 'fate', title: '归返起点', text: '回到起点结算工薪并领取 $200', effect: { type: 'move', target: 0, collectGo: true } },
] as const;

export const MONO_CARD_BY_ID: ReadonlyMap<string, MonoCardDef> = new Map(
  [...MONO_CHANCE_CARDS, ...MONO_FATE_CARDS].map((c) => [c.id, c]),
);

export const MONO_BOT_DESCRIPTIONS: Record<BotLevel, string> = {
  easy: '见空地就买不留备用金，很少主动盖房，交易也常吃亏。',
  normal: '留好安全现金再买地，凑齐同色街区后稳步加盖房屋。',
  hard: '精算地段收益与现金流安全垫，善用抵押杠杆与交易凑齐垄断高租。',
};
