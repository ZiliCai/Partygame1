import { storyMap } from '../games/story/ids.js';
import { STORY_LIBRARY } from '../games/story/library.js';
import { GAME_CATALOG, gameAllowsBots, type GameCatalogEntry } from './catalog.js';
import type { GameType } from '../types/common.js';

export const MOODS = {
  fun: '轻松搞笑',
  strategy: '烧脑策略',
  secret: '互相猜疑',
  quick: '快来一局',
  pair: '两人世界',
  family: '家庭聚会',
} as const;
export type Mood = keyof typeof MOODS;

export interface PlayGuide {
  difficulty: 1 | 2 | 3 | 4 | 5;
  best: string;
  moods: Mood[];
  steps: [string, string, string];
  hint: string;
}
function guide(
  difficulty: PlayGuide['difficulty'],
  best: string,
  moods: Mood[],
  first: string,
  next: string,
  goal: string,
  hint: string,
): PlayGuide {
  return { difficulty, best, moods, steps: [first, next, goal], hint };
}

/** Short, player-facing tutorials. Player counts and durations always come from the game catalog. */
export const GUIDES: Record<GameType, PlayGuide> = {
  ...storyMap((id) => STORY_LIBRARY[id].guide),
  ludo: guide(
    1,
    '3–4',
    ['family', 'fun', 'quick'],
    '掷到本桌规定的点数，让飞机起飞。',
    '选一架前进，同色能跳格，撞到对手就送回基地。',
    '最先让所有飞机抵达终点。',
    '先看起飞点数。掷完再点亮起的飞机，不能走时按提示过回合。',
  ),
  gems: guide(
    2,
    '3–4',
    ['strategy', 'pair', 'family'],
    '从供应区拿不同颜色的宝石，或先保留一张想买的牌。',
    '按牌上的价格买卡，卡的颜色永久抵扣同色费用。',
    '累积分数，凑齐颜色还能迎来贵客，终局争取最高分。',
    '先挑底排便宜的卡，再按它左下角的颜色拿宝石。一回合只做一件事。',
  ),
  valley: guide(
    2,
    '3–4',
    ['family', 'pair'],
    '掷骰，看点数触发哪些建筑。',
    '用赚到的钱买新店，或建造地标。',
    '抢先完成自己的四座地标。',
    '先让不同点数都能赚到钱。留意别人掷骰时也能收钱的建筑。',
  ),
  talisman: guide(
    2,
    '4',
    ['fun', 'secret', 'family'],
    '只能看见同桌的符，自己的符背对着你。',
    '从可见的符和废符推断，猜自己架上有哪种符。',
    '念对继续争分，念错会受罚，先达到目标分获胜。',
    '先数数桌面上哪种符出现得少，结合每种符的总量来猜。',
  ),
  fengsheng: guide(
    4,
    '5–8',
    ['secret'],
    '先看自己的阵营、任务和手牌。',
    '传递、截获或拒收情报，留意谁在帮谁。',
    '争取集齐本方情报或完成个人任务，避开三张假情报。',
    '面对情报先看传递方向和能否拒收，不确定时查看卡牌说明。',
  ),
  luckybox: guide(
    1,
    '2–8',
    ['fun', 'family'],
    '看本次翻出的数字，找自己盒子里的同号格。',
    '划掉一格，完成一行或一列就触发奖励。',
    '尽早填满盒子，累计奖励争取最高分。',
    '优先划掉能同时完成一行和一列的数字，别忘了处理连锁奖励。',
  ),
  railway: guide(
    3,
    '3–5',
    ['strategy', 'family'],
    '先看秘密车票，找出要连通的城市。',
    '攒齐同色车厢，按线路长度铺路。',
    '完成车票和线路得分，未完成的车票会扣分。',
    '开局选路线能重合的车票，优先占下没有替代路径的短线。',
  ),
  sixth: guide(
    2,
    '4–8',
    ['fun', 'family', 'quick'],
    '每人同时暗选一张数字牌。',
    '按从小到大接到比它小且最接近的一列。',
    '不做第六张，尽量少收罚点，最后比谁罚点少。',
    '比四列末尾都小时要主动收一列。已经有五张的列尤其危险。',
  ),
  isle: guide(
    3,
    '3–4',
    ['strategy', 'family'],
    '在交点建村，在相邻边铺路，先完成起始布局。',
    '掷骰收资源，交易补缺，再修路建村或升级城镇。',
    '用建筑和奖励累计到 10 分。',
    '先找靠近多个资源的空交点，村庄不能相邻；选路时从自己的村庄往外延伸。',
  ),
  avalon: guide(
    3,
    '6–9',
    ['secret', 'fun'],
    '确认身份和阵营，只看自己能知道的信息。',
    '队长选人，大家投票决定是否出发，队员秘密执行任务。',
    '蓝方力争三次成功并保护梅林，红方争取破坏三次任务或找出梅林。',
    '先记住谁提议了谁、谁投了反对票，再对照每次任务的结果。',
  ),
  lastcard: guide(
    1,
    '3–6',
    ['fun', 'family', 'quick'],
    '按桌面牌的颜色、数字或符号接牌。',
    '没有可出的牌就摸牌，功能牌可以改变局势。',
    '剩最后一张前记得喊 UNO，先出完手牌。',
    '先看桌上当前颜色。变色后按新的颜色接牌，留意出牌方向。',
  ),
  citadels: guide(
    3,
    '4–6',
    ['secret', 'strategy'],
    '每轮秘密选角色，按角色编号依次行动。',
    '拿钱或抽牌，用角色能力和金币建造地区。',
    '有人建满规定数量后结算，比造价和各类奖励的总分。',
    '记住你拿的是角色，不是行动次序。先看手中最便宜的地区需要多少金币。',
  ),
  arknova: guide(
    5,
    '1–3',
    ['strategy', 'pair'],
    '选好起手牌，再从五张行动牌中选一张，越靠右越强。',
    '先建合适的馆舍，再放养满足条件的动物。用协会推进保护项目。',
    '推动魅力和保护两条轨道交汇，终局争取更高得分。',
    '先看动物牌需要的馆舍大小，再用建造行动。用过的行动牌会回到最左边。',
  ),
  greed: guide(
    1,
    '4–8',
    ['fun', 'quick', 'family'],
    '和大家一起探险，平分沿路找到的宝石。',
    '每步暗选继续或撤退，撤退者带走本轮所得并分零头。',
    '赶在同类陷阱再次出现前撤退，结束时比宝石总量。',
    '看清已经出现的陷阱。重复陷阱让还在洞里的人丢掉本轮收益。',
  ),
  codenames: guide(
    2,
    '4–8',
    ['quick', 'family', 'fun'],
    '分成两队，各有一位能看见底图的情报官。',
    '情报官说一个词和一个数字，队友据此选词。',
    '找齐己方的词，千万别点到黑牌。',
    '给提示时想想这个词还会让人联想到哪些牌，猜词时没把握可以停。',
  ),
  monopoly: guide(
    2,
    '3–4',
    ['family', 'fun'],
    '掷骰前进，遇到空地可以购买或拍卖。',
    '集齐同色地块，盖房向路过的玩家收租。',
    '按本桌模式争取最高净资产或坚持到最后。',
    '买地前留点过路钱。轮到拍卖时注意剩余资金和其他人的出价。',
  ),
  mosaic: guide(
    2,
    '2–4',
    ['strategy', 'pair', 'family'],
    '选一个工坊或中央区，拿走其中一种颜色的全部砖。',
    '把砖放进同一条备砖槽，填满后贴上花墙。',
    '横竖相连会加分，掉落扣分，终局总分最高获胜。',
    '先选颜色，再选能容纳这些砖的一行；这一行花墙已经有的颜色不能再放。',
  ),
  duel: guide(
    4,
    '2',
    ['strategy', 'pair'],
    '从牌阵中拿一张没有被压住的牌。',
    '选择建造、换钱或用来修奇观，积累资源。',
    '军势推进或集齐科研符号能提前获胜，否则比三纪总分。',
    '先拿基础资源。拿牌前看看会给对手露出哪张牌。',
  ),
  foundry: guide(
    5,
    '3–4',
    ['strategy'],
    '出牌选择行动，建产业、连路网或开发技术。',
    '利用煤铁和酒，完成销售，让产业翻面。',
    '运河和铁路两个时代都计分，终局总分最高获胜。',
    '先看城市可放的产业和原料来源。选行动前先确认手牌能否支持这个地点。',
  ),
  drift: guide(
    3,
    '5–6',
    ['secret', 'fun'],
    '看清自己牵挂和记恨的目标，别暴露心思。',
    '分配漂流物，选择划桨、抢夺或其他行动。',
    '活着上岸和达成个人目标都能得分，结算比总分。',
    '先看座位顺序，划桨等行动可能让你口渴，尽量留水。',
  ),
  gomoku: guide(
    1,
    '2',
    ['quick', 'pair', 'family'],
    '黑棋先手，点棋盘空交点落子。',
    '双方交替落子，横、竖、斜都能连。',
    '抢先连出五子就赢。',
    '先看对手是否已经连成四子，再考虑延长自己的棋线。',
  ),
  xiangqi: guide(
    3,
    '2',
    ['strategy', 'pair', 'family'],
    '红方先行，先点自己的棋子。',
    '按走法移动或吃子，不能让己方将帅受攻。',
    '将死或困毙对手获胜。',
    '被将军时必须先解将。留意马腿、象眼和将帅不能照面。',
  ),
  holdem: guide(
    3,
    '4–8',
    ['secret', 'strategy'],
    '看自己的两张底牌，选择跟注、加注或弃牌。',
    '公共牌分批亮出，每轮根据牌面做决定。',
    '用七张中最好的五张比牌，或让其他人都弃牌。',
    '先看需要跟多少。能过牌时可以免费等待下一步，弃牌会退出这一手。',
  ),
  dengyan: guide(
    1,
    '3–5',
    ['quick', 'fun', 'family'],
    '领出一手合法牌型，轮流接牌。',
    '通常只能用同型大一点的牌接上，也可按规则使用特殊牌。',
    '接不上就过，争取最先出完。',
    '点手牌选中再出牌，看不清可以怎么接时使用提示。',
  ),
  draw: guide(
    1,
    '4–8',
    ['fun', 'family', 'quick'],
    '画手从三个词中选一个，其他人等画面出现。',
    '画手用线条表达，其他人在输入框抢答。',
    '猜得早、让更多人猜中都能加分，轮流画完比总分。',
    '需要至少三位真人。先画大轮廓，猜词时留意时间过半出现的提示。',
  ),
  doudizhu: guide(
    2,
    '3',
    ['family', 'strategy'],
    '先叫抢地主，地主获得三张底牌。',
    '按牌型轮流压牌或不出，两位农民合作。',
    '地主先出完则地主胜，任一农民先出完则农民方胜。',
    '先看上家是谁。队友领出好牌时可以让过，保留自己的大牌。',
  ),
  guandan: guide(
    3,
    '4',
    ['family', 'strategy'],
    '对家组队，先确认本局级牌和红桃百搭。',
    '按相同牌型压过上一手，或用炸弹接管。',
    '配合队友尽早走完，按本桌晋级规则获胜。',
    '先整理同点数和连牌。红桃级牌可配其他牌，队友领先时不必急着压。',
  ),
};

export interface DiscoveryFilter {
  count?: number;
  minutes?: number;
  mood?: Mood;
  beginner?: boolean;
  difficulty?: PlayGuide['difficulty'];
  disabled?: readonly GameType[];
}

export function recommendations(filter: DiscoveryFilter, games = GAME_CATALOG): GameCatalogEntry[] {
  const { count, minutes, mood, beginner, disabled } = filter;
  // Duration is an estimate. Match on the low end, display the full range, and rank games that fit comfortably first.
  const duration = (g: GameCatalogEntry) => g.estimatedMinutes.match(/\d+/g)!.map(Number);
  const score = (g: GameCatalogEntry) => {
    const guide = GUIDES[g.id];
    const [min, max = min] = duration(g);
    const [lo, hi = lo] = guide.best.split('–').map(Number);
    return (
      (count && count >= lo && count <= hi ? 3 : 0) +
      (minutes && max <= minutes ? 5 : 0) +
      (beginner ? 3 - guide.difficulty : 0) +
      (mood === 'quick' ? (60 - min) / 10 : 0)
    );
  };
  return games
    .filter(
      (g) =>
        g.status === 'available' &&
        !disabled?.includes(g.id) &&
        (!count || (g.minPlayers <= count && g.maxPlayers >= count)) &&
        (!minutes || duration(g)[0] <= minutes) &&
        (!mood || GUIDES[g.id].moods.includes(mood)) &&
        (!filter.difficulty || GUIDES[g.id].difficulty === filter.difficulty) &&
        (!beginner || GUIDES[g.id].difficulty <= 2),
    )
    .sort((a, b) => score(b) - score(a));
}

export const canPractice = (game: GameType) => gameAllowsBots(game);
