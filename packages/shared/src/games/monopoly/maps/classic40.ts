import type { MonoCardDef, MonoCardEffect, MonoColorGroup, MonoMapDef, MonoTileDef } from '../types.js';
import { MONO_COLOR_META, MONO_STATION_RENTS } from '../board.js';
import { cash, move, repairs, bailCard, goToJail } from './cardEffects.js';
import { loopNodes } from './routes.js';

function street(name: string, group: MonoColorGroup, price: number, buildCost: number, rents: NonNullable<MonoTileDef['rents']>) {
  return { kind: 'property' as const, name, group, price, buildCost, rents };
}
const station = (name: string) => ({ kind: 'station' as const, name, price: 200 });
const utility = (name: string) => ({ kind: 'utility' as const, name, price: 150 });
const tiles: Omit<MonoTileDef, 'index'>[] = [
  { kind: 'go', name: '起点' },
  street('老街胡同', 'brown', 60, 50, [2, 10, 30, 90, 160, 250]),
  { kind: 'fate', name: '命运' },
  street('青石巷', 'brown', 60, 50, [4, 20, 60, 180, 320, 450]),
  { kind: 'tax', name: '个人所得税', taxAmount: 200 },
  station('东郊车站'),
  street('梧桐里', 'sky', 100, 50, [6, 30, 90, 270, 400, 550]),
  { kind: 'chance', name: '机会' },
  street('南湖路', 'sky', 100, 50, [6, 30, 90, 270, 400, 550]),
  street('柳岸街', 'sky', 120, 50, [8, 40, 100, 300, 450, 600]),
  { kind: 'jail', name: '暂留区' },
  street('云锦坊', 'magenta', 140, 100, [10, 50, 150, 450, 625, 750]),
  utility('电力公司'),
  street('绣楼街', 'magenta', 140, 100, [10, 50, 150, 450, 625, 750]),
  street('丝绸巷', 'magenta', 160, 100, [12, 60, 180, 500, 700, 900]),
  station('南湾港口'),
  street('灯火市集', 'orange', 180, 100, [14, 70, 200, 550, 750, 950]),
  { kind: 'fate', name: '命运' },
  street('东门广场', 'orange', 180, 100, [14, 70, 200, 550, 750, 950]),
  street('钟楼大街', 'orange', 200, 100, [16, 80, 220, 600, 800, 1000]),
  { kind: 'free', name: '街心花园' },
  street('红砖艺区', 'red', 220, 150, [18, 90, 250, 700, 875, 1050]),
  { kind: 'chance', name: '机会' },
  street('剧院街', 'red', 220, 150, [18, 90, 250, 700, 875, 1050]),
  street('星光大道', 'red', 240, 150, [20, 100, 300, 750, 925, 1100]),
  station('西城枢纽'),
  street('金穗街', 'yellow', 260, 150, [22, 110, 330, 800, 975, 1150]),
  street('琥珀湾', 'yellow', 260, 150, [22, 110, 330, 800, 975, 1150]),
  utility('自来水厂'),
  street('香樟花园', 'yellow', 280, 150, [24, 120, 360, 850, 1025, 1200]),
  { kind: 'gotojail', name: '违章暂留' },
  street('翡翠绿廊', 'green', 300, 200, [26, 130, 390, 900, 1100, 1275]),
  street('玉兰公馆', 'green', 300, 200, [26, 130, 390, 900, 1100, 1275]),
  { kind: 'fate', name: '命运' },
  street('湖畔书院', 'green', 320, 200, [28, 150, 450, 1000, 1200, 1400]),
  station('北境高铁'),
  { kind: 'chance', name: '机会' },
  street('明珠外滩', 'blue', 350, 200, [35, 175, 500, 1100, 1300, 1500]),
  { kind: 'tax', name: '奢侈品税', taxAmount: 100 },
  street('天际峰顶', 'blue', 400, 200, [50, 200, 600, 1400, 1700, 2000]),
];

function deck(deck: MonoCardDef['deck'], rows: [string, string, MonoCardEffect][]): MonoCardDef[] {
  return rows.map(([title, text, effect], i) => ({ id: deck + (i + 1), deck, title, text, effect }));
}

export const classic40: MonoMapDef = {
  intro: '东郊车站的钟刚敲过，青石巷的铺门就一扇扇打开。沿着梧桐的树影往南走，港口潮湿的风里带着一点木头香。午后绕过街心花园，去钟楼下听一支曲子，等红砖墙上的日影移到窗沿，夜市的灯便一路亮回了老街。',
  id: 'classic40', name: '经典环线 · 原版规则', summary: '沿八个街区收地，经营车站与水电设施，争取银行有限的房屋。',
  currency: '$', tagline: '绕一圈经营八个街区，按原版阶梯收租', regions: [], sightBonus: 50,
  shape: 'loop', cols: 11, rows: 11, nodes: loopNodes(tiles.map((t, index) => ({ ...t, index })), 10),
  start: 0, jail: 10, banks: [0], salary: 200, groups: MONO_COLOR_META, stationRents: MONO_STATION_RENTS,
  countMortgagedStations: true, utilityMultipliers: [4, 10], houseSupply: { houses: 32, hotels: 12 }, defaultFastRounds: 35,
  chance: deck('chance', [
    ['山顶观景席', '天际峰顶的观景席留给了你，前往山顶。', move(39)],
    ['回城领薪', '前往起点报到，领取 $200。', move(0)],
    ['星光首映', '沿环线赶往星光大道参加首映。', move(24)],
    ['织坊开张', '云锦坊邀你剪彩，沿街前往。', move(11)],
    ['换乘专线', '前往下一座车站，遇到对方的车站付双倍租金。', { type: 'nearest_station', double: true }],
    ['加班列车', '到前方最近的车站乘夜车，遇到对方的车站付双倍租金。', { type: 'nearest_station', double: true }],
    ['水电巡查', '前往最近的公共事业，如需付租，按本次点数的 10 倍支付。', { type: 'nearest_utility' }],
    ['橱窗借景', '店面借给画社写生，领取 $50。', cash(50)],
    ['夜间通行证', '保留这张证件，可用于离开暂留区。', bailCard],
    ['落下的图纸', '沿来路退回 3 格，取回图纸。', { type: 'move_rel', steps: -3 }],
    ['临时封路', '施工通道封闭，直接前往暂留区。', goToJail],
    ['屋顶排水', '整修排水槽，每栋小屋支付 $25，每座酒店支付 $100。', repairs(25, 100)],
    ['占道告示', '广告牌挡住人行道，缴纳 $15。', cash(-15)],
    ['接站委托', '沿环线前往东郊车站接客。', move(5)],
    ['街坊答谢宴', '你请街坊吃饭，向每位仍在局内的对手支付 $50。', { type: 'pay_each', amount: 50 }],
    ['季度回款', '集市摊位的尾款到账，领取 $150。', cash(150)],
  ]),
  fate: deck('fate', [
    ['早班签到', '回起点登记新一班工时，领取 $200。', move(0)],
    ['摊位结余', '清点联营摊位，分得 $200。', cash(200)],
    ['门窗检修', '临街店面更换门锁，支付 $50。', cash(-50)],
    ['旧货成交', '库房里的旧灯有人收藏，领取 $50。', cash(50)],
    ['街道担保', '保留街道出具的凭证，可用于离开暂留区。', bailCard],
    ['施工问询', '去暂留区核对施工手续，途中不领工薪。', goToJail],
    ['集市分账', '集市散场，领取你的 $100 收益。', cash(100)],
    ['节能奖励', '节能灯改造验收通过，领取 $20。', cash(20)],
    ['街坊拼单', '你代订了街区导览图，每位对手付你 $10。', { type: 'collect_each', amount: 10, inFull: true }],
    ['合约到期', '收回一笔展柜押金 $100。', cash(100)],
    ['楼道清理', '清运堆积的装修材料，支付 $100。', cash(-100)],
    ['夜市清洁', '分摊夜市清洁费用 $50。', cash(-50)],
    ['招牌入选', '街区图册采用你的店招，领取 $25。', cash(25)],
    ['立面翻新', '每栋小屋支付 $40，每座酒店支付 $115，统一修补外墙。', repairs(40, 115)],
    ['花箱评选', '街角花箱获奖，领取 $10。', cash(10)],
    ['旧铺转租', '收取铺面转租收益 $100。', cash(100)],
  ]),
};
