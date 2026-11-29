import type { BotLevel } from '../../types/common.js';
import type { FsCard, FsColor, FsFaction, FsFunc, FsMode, FsRoleId } from './types.js';

export const FS_FUNC_NAMES: Record<FsFunc, string> = {
  intercept: '截获',
  return: '退回',
  counter: '识破',
  probe: '试探',
  decode: '破译',
  burn: '烧毁',
  chaos: '真伪莫辨',
  lock: '锁定',
  divert: '调虎离山',
};

export const FS_FUNC_DESC: Record<FsFunc, string> = {
  intercept: '他人回合、情报传递时：直接获得传递中的情报',
  return: '情报传到你时：情报反向传递（被锁定或自己传出的不能用）',
  counter: '有人使用卡牌时：使那张牌无效（识破也能被识破）',
  probe: '自己回合：面朝下交给一人，对方按自己的身份照牌上执行',
  decode: '情报传到你时：先偷看这份情报，再决定接不接收',
  burn: '任何时候：烧掉任意一人面前的一张黑色情报',
  chaos: '自己回合：从牌库翻出存活人数张牌，从你开始每人随机获得一张作情报',
  lock: '自己回合：指定一人，本回合情报传到他时必须接收',
  divert: '情报传递时：指定一人不参与本次传递（不能指定传出者或被锁定的人）',
};

export const FS_MODE_NAMES: Record<FsMode, string> = { secret: '密电', direct: '直达', text: '文本' };
export const FS_COLOR_NAMES: Record<FsColor, string> = { red: '红', blue: '蓝', black: '黑' };
export const FS_FACTION_NAMES: Record<FsFaction, string> = { red: '潜伏战线', blue: '军情处', grey: '打酱油的' };

/** [func, mode, red, blue, black] — 标准版 81 张 [S1]. */
const DECK_SPEC: Array<[FsFunc, FsMode, number, number, number]> = [
  ['intercept', 'secret', 1, 1, 6],
  ['return', 'text', 3, 3, 2],
  ['counter', 'direct', 5, 5, 4],
  ['probe', 'secret', 6, 6, 6],
  ['decode', 'secret', 2, 2, 2],
  ['burn', 'direct', 2, 2, 2],
  ['chaos', 'text', 1, 1, 1],
  ['lock', 'direct', 3, 3, 6],
  ['divert', 'text', 2, 2, 2],
];

function buildCards(): FsCard[] {
  const cards: FsCard[] = [];
  for (const [func, mode, r, b, k] of DECK_SPEC) {
    const colors: FsColor[] = [...Array<FsColor>(r).fill('red'), ...Array<FsColor>(b).fill('blue'), ...Array<FsColor>(k).fill('black')];
    if (func === 'probe') {
      // Each identity gets 6: per colour one 抽二张 and one 弃一张.
      const bets: FsFaction[] = ['red', 'blue', 'grey'];
      for (const color of ['red', 'blue', 'black'] as FsColor[]) {
        for (const bet of bets) {
          for (const effect of ['draw2', 'discard1'] as const) {
            cards.push({ id: cards.length, func, mode, color, probe: { bet, effect } });
          }
        }
      }
      continue;
    }
    for (const color of colors) cards.push({ id: cards.length, func, mode, color });
  }
  return cards;
}

export const FS_CARDS: readonly FsCard[] = buildCards();
export const FS_DECK_SIZE = FS_CARDS.length; // 81
export const fsCard = (id: number): FsCard => FS_CARDS[id];

export const FS_START_HAND = 3;
export const FS_DRAW = 2;
export const FS_WIN_COUNT = 3;
export const FS_DEATH_BLACKS = 3;
/** Safety valve: a game this long ends in a draw. */
export const FS_MAX_TURNS = 240;

/** [潜伏战线, 军情处, 打酱油的] by player count. */
export function fsFactionTable(n: number, simple: boolean): [number, number, number] {
  if (simple && n === 4) return [2, 2, 0];
  if (simple && n === 6) return [3, 3, 0];
  const table: Record<number, [number, number, number]> = {
    3: [1, 1, 1],
    4: [1, 1, 2],
    5: [2, 2, 1],
    6: [2, 2, 2],
    7: [3, 3, 1],
    8: [3, 3, 2],
    9: [3, 3, 3],
  };
  return table[n] ?? table[Math.max(3, Math.min(9, n))];
}

export interface FsRoleDef {
  id: FsRoleId;
  /** 代号 (original character for this replica; the id keeps the original role slot). */
  name: string;
  /** Real name. */
  alias: string;
  /** Public cover job. */
  job: string;
  latent: boolean;
  gender: 'm' | 'f' | 'x';
  mission: string;
}

/**
 * 18 个原创角色，每个占用原作一个角色位（性别、潜伏/公开、机密任务一致）。设定见 docs/fengsheng/CHARACTERS.md。
 * v0 只用机密任务，不实现技能。
 */
export const FS_ROLES: readonly FsRoleDef[] = [
  { id: 'laogui', name: '白露', alias: '苏婉清', job: '报馆校对员', latent: true, gender: 'f', mission: '死亡时手牌中有 4 张或以上红色牌' },
  { id: 'yidianyuan', name: '青鸟', alias: '林知秋', job: '电报局译电员', latent: true, gender: 'f', mission: '获得 3 张或以上蓝色情报' },
  { id: 'laoqiang', name: '铁匠', alias: '赵铁生', job: '码头搬运工头', latent: true, gender: 'm', mission: '获得 3 张或以上红色情报' },
  { id: 'shanling', name: '萤火', alias: '沈曼丽', job: '夜总会歌女', latent: true, gender: 'f', mission: '潜伏战线全灭' },
  { id: 'heimeigui', name: '墨兰', alias: '顾雪棠', job: '绸庄东家遗孀', latent: true, gender: 'f', mission: '军情处全灭' },
  { id: 'emeifeng', name: '山雨', alias: '周临川', job: '茶馆说书先生', latent: true, gender: 'm', mission: '获得 3 张或以上蓝色情报' },
  { id: 'laojin', name: '算盘', alias: '钱守义', job: '当铺掌柜', latent: true, gender: 'm', mission: '手牌中集齐 3 张红色和 3 张蓝色' },
  { id: 'chuzhang', name: '处长', alias: '陆振廷', job: '警务处情报科长', latent: false, gender: 'm', mission: '获得 3 张或以上红色情报' },
  { id: 'shashou', name: '孤鸦', alias: '无名', job: '独行客', latent: false, gender: 'm', mission: '亲手让一人成为第二个或之后死亡的人' },
  { id: 'qibai', name: '七爷', alias: '叶七白', job: '洋行买办', latent: false, gender: 'm', mission: '获得 5 张非黑色情报' },
  { id: 'daofeng', name: '锋', alias: '陈锐', job: '侦缉队长', latent: false, gender: 'm', mission: '潜伏战线全灭' },
  { id: 'liujie', name: '金凤', alias: '杜六娘', job: '麻将馆老板娘', latent: false, gender: 'f', mission: '获得 6 张情报' },
  { id: 'xiaomage', name: '小马', alias: '马骁', job: '送报少年', latent: false, gender: 'm', mission: '军情处全灭' },
  { id: 'aashi', name: '十面', alias: '杜十', job: '游艺场魔术师', latent: false, gender: 'm', mission: '手牌达到 10 张或以上' },
  { id: 'beileimao', name: '画家', alias: '江南星', job: '留洋画家', latent: false, gender: 'm', mission: '游戏只剩你和另一名玩家' },
  { id: 'xiaobai', name: '白鸽', alias: '白小舟', job: '教会学校学生', latent: false, gender: 'x', mission: '你第一个死亡，或潜伏战线、军情处其中一方全灭' },
  { id: 'mengmian', name: '戏面', alias: '程砚秋', job: '戏园名角', latent: false, gender: 'm', mission: '一名女性宣告胜利（v0 未启用）' },
  { id: 'dameinv', name: '月娇', alias: '白月娇', job: '电影明星', latent: false, gender: 'f', mission: '一名男性宣告胜利时你的黑色情报不超过 1 张（v0 未启用）' },
];

/** Portrait for a role; hidden (盖伏) roles show the shared silhouette. */
export const fsRoleArt = (id: FsRoleId | null) => (id ? `/assets/fengsheng/role-${id}.jpg` : '/assets/fengsheng/role-hidden.jpg');

/** The two gender missions need character skills/genders in play; left out of v0. */
export const FS_ACTIVE_ROLES: readonly FsRoleId[] = FS_ROLES.filter((r) => r.id !== 'mengmian' && r.id !== 'dameinv').map((r) => r.id);
export const fsRole = (id: FsRoleId): FsRoleDef => FS_ROLES.find((r) => r.id === id)!;

export const FS_BOT_LEVEL_DESCRIPTIONS: Record<BotLevel, string> = {
  easy: '凭感觉收情报，常常被假情报坑。',
  normal: '看谁在收什么情报，猜队友再送情报。',
  hard: '记住每一次收和不收，会锁定、截获，也会装成对面。',
};
