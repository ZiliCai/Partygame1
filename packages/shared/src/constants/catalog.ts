import { STORY_IDS } from '../games/story/ids.js';
import { STORY_LIBRARY } from '../games/story/library.js';
import type { GameType, TableThemeId } from '../types/common.js';

export interface TableThemeDefinition {
  id: TableThemeId;
  name: string;
  desc: string;
  swatch: string;
  supporterOnly: boolean;
}

export const TABLE_THEMES: TableThemeDefinition[] = [
  { id: 'classic', name: '暖木经典', desc: '默认暖木聚会桌面', swatch: '#C9A273', supporterOnly: false },
  { id:'twilight', name:'落日流金', desc:'暮色与流动的琥珀光',swatch:'#8F4339',supporterOnly:true },
  { id:'ocean', name:'月光海湾',desc:'深蓝海面与银色波光',swatch:'#185A70',supporterOnly:true },
  { id: 'walnut', name: '深夜胡桃', desc: '深胡桃木酒馆暖灯氛围', swatch: '#4B3222', supporterOnly: true },
  { id: 'forest', name: '苔原松林', desc: '经典桌游墨绿绒布质感', swatch: '#234D3A', supporterOnly: true },
  { id: 'celadon', name: '青瓷茶馆', desc: '清雅东方青灰石釉桌面', swatch: '#526D6B', supporterOnly: true },
];

export function isTableThemeId(v: unknown): v is TableThemeId {
  return v === 'twilight' || v === 'ocean' || v === 'classic' || v === 'walnut' || v === 'forest' || v === 'celadon';
}

export interface GameCatalogEntry {
  id: GameType;
  name: string;
  subtitle: string;
  description: string;
  minPlayers: number;
  maxPlayers: number;
  estimatedMinutes: string;
  status: 'available' | 'coming_soon';
  accentColor: string;
  /** Shows the 「新上线」 tag on the home page; keep it on the latest one or two games only. */
  isNew?: boolean;
}

/** Home-page shelves. Every game sits on exactly one. */
export type GameCategoryId = 'classic' | 'party' | 'strategy' | 'casual' | 'story';

export const GAME_CATEGORIES: ReadonlyArray<{ id: GameCategoryId; name: string }> = [
  { id: 'classic', name: '棋牌' },
  { id: 'party', name: '聚会推理' },
  { id: 'story', name: '剧情冒险' },
  { id: 'strategy', name: '策略经营' },
  { id: 'casual', name: '轻松运气' },
];

export const GAME_CATEGORY: Readonly<Record<GameType, GameCategoryId>> = {
  // The story-engine games sit on the shelf their play belongs to; only the narrative ones are 剧情冒险.
  pilgrim: 'story',
  starlit: 'story',
  duet: 'story',
  skylift: 'party',
  gallery: 'party',
  beacon: 'party',
  archive: 'party',
  rewind: 'party',
  express: 'strategy',
  undertow: 'strategy',
  gomoku: 'classic',
  xiangqi: 'classic',
  holdem: 'classic',
  dengyan: 'classic',
  doudizhu: 'classic',
  guandan: 'classic',
  lastcard: 'classic',
  sixth: 'classic',
  talisman: 'party',
  fengsheng: 'party',
  avalon: 'party',
  codenames: 'party',
  drift: 'party',
  draw: 'party',
  gems: 'strategy',
  valley: 'strategy',
  railway: 'strategy',
  isle: 'strategy',
  citadels: 'strategy',
  arknova: 'strategy',
  mosaic: 'strategy',
  duel: 'strategy',
  foundry: 'strategy',
  ludo: 'casual',
  luckybox: 'casual',
  greed: 'casual',
  monopoly: 'casual',
};

export const GAME_CATALOG: GameCatalogEntry[] = [
  {
    id: 'ludo',
    name: '飞行棋',
    subtitle: '掷骰起飞 · 撞机回基地',
    description: '掷骰让飞机起飞，沿四色航线往家赶，先把飞机全部送到终点就赢。同色能跳格，捷径能飞跃，撞上别人的飞机就把它送回基地。房主可以自定起飞点数和叠机规则。',
    minPlayers: 2,
    maxPlayers: 4,
    estimatedMinutes: '10-20 分钟',
    status: 'available',
    accentColor: '#E15241',
  },
  {
    id: 'gems',
    name: '璀璨宝石',
    subtitle: '收宝石 · 攒卡迎贵客',
    description: '轮流拿宝石买卡牌，买下的卡能抵宝石，越买越省；看中又买不起的，可以暗中先留住。集齐颜色贵客就会登门，先到目标分的人获胜。',
    minPlayers: 2,
    maxPlayers: 4,
    estimatedMinutes: '20-30 分钟',
    status: 'available',
    accentColor: '#1FA37A',
  },
  {
    id: 'valley',
    name: '骰子街',
    subtitle: '掷骰开工 · 建齐地标',
    description: '掷出的点数决定哪些建筑开工赚钱，用收入扩建小镇，谁先建齐自己的 4 座地标就获胜。骰子一落，好几家店一起进账，最是开心。',
    minPlayers: 2,
    maxPlayers: 4,
    estimatedMinutes: '20-30 分钟',
    status: 'available',
    accentColor: '#5B8C2A',
  },
  {
    id: 'talisman',
    name: '出包魔法师',
    subtitle: '看人不见己 · 推理念符',
    description: '别人的符看得一清二楚，自己的一张都看不见。数数同门架上和废符堆里的符，猜自己能念哪一道；念错了，符纸糊一脸，全桌笑翻。',
    minPlayers: 2,
    maxPlayers: 4,
    estimatedMinutes: '15-25 分钟',
    status: 'available',
    accentColor: '#C2410C',
  },
  {
    id: 'fengsheng',
    name: '风声',
    subtitle: '谍战推理 · 暗传情报',
    description: '潜伏战线和军情处暗中较量，打酱油的各怀任务。传情报、截获、破译、锁定，集齐三张本方情报就赢，收到三张假情报就会牺牲。情报递到面前，接不接最揪心。',
    minPlayers: 3,
    maxPlayers: 9,
    estimatedMinutes: '20-40 分钟',
    status: 'available',
    accentColor: '#7F1D1D',
  },
  {
    id: 'luckybox',
    name: '超级幸运盒子',
    subtitle: '翻数字 · 划九宫',
    description: '每回合翻一个数字，所有人同时在自己的 3×3 盒子里划掉它。凑满一行或一列拿星星、闪电、月亮，还可能连锁再划；越早划满整盒，分越高。',
    minPlayers: 1,
    maxPlayers: 12,
    estimatedMinutes: '15-25 分钟',
    status: 'available',
    accentColor: '#B45309',
  },
  {
    id: 'railway',
    name: '车票之旅',
    subtitle: '集车厢 · 抢要道连城',
    description: '攒车厢，在 39 座城市间铺自己的铁路。连通秘密车票上的两座城才算完成车票，还要争一条最长线路。抢先占下对手要走的换乘要道，最解气。',
    minPlayers: 2,
    maxPlayers: 5,
    estimatedMinutes: '25–50 分钟',
    status: 'available',
    accentColor: '#16665E',
  },
  {
    id: 'sixth',
    name: '谁是牛头王',
    subtitle: '同时暗出 · 别当第六张',
    description: '大家同时暗出一张数字牌，从小到大接到四列末尾。谁的牌成了某一列的第六张，就得收走前五张和罚点。有人罚满 66 点时结束，罚点最少的人获胜。',
    minPlayers: 2,
    maxPlayers: 10,
    estimatedMinutes: '15–30 分钟',
    status: 'available',
    accentColor: '#C2553D',
  },
  {
    id: 'isle',
    name: '卡坦岛',
    subtitle: '掷骰产资源 · 交易建城',
    description: '19 块六边形拼成一座海岛，掷骰决定哪里产出木材、砖块、棉花、小麦和矿石。拿它们修路、建村、升级城镇、买锦囊，缺了就找人讨价还价。先拿到 10 分的人获胜。',
    minPlayers: 3,
    maxPlayers: 4,
    estimatedMinutes: '45–75 分钟',
    status: 'available',
    accentColor: '#C7772B',
  },
  {
    id: 'avalon',
    name: '阿瓦隆',
    subtitle: '隐匿阵营 · 选队表决',
    description: '蓝方忠臣与红方爪牙同坐圆桌，五轮任务都要先选队、亮票表决，再秘密执行。蓝方完成三轮并藏好梅林就赢；红方破坏三轮，或终局刺中梅林，也能翻盘。',
    minPlayers: 5,
    maxPlayers: 10,
    estimatedMinutes: '20–40 分钟',
    status: 'available',
    accentColor: '#2B4C7E',
  },
  {
    id: 'lastcard',
    name: 'UNO',
    subtitle: '同色同数 · 先出完就赢',
    description: '按颜色或数字往上接牌，接不上就摸；跳过、反转、加二和万能变色随时搅局。只剩一张时要喊 UNO，忘了罚摸两张。先出完手牌的人获胜。',
    minPlayers: 2,
    maxPlayers: 10,
    estimatedMinutes: '10–20 分钟',
    status: 'available',
    accentColor: '#1F7A5A',
  },
  {
    id: 'citadels',
    name: '富饶之城',
    subtitle: '暗抽角色 · 建城读心',
    description: '每轮暗中轮抽八大角色，按编号现身收税、建造地区，或刺杀、偷窃、换牌、拆城。有人建满目标座数就终局，造价加五色与先手奖励最高者胜。',
    minPlayers: 2,
    maxPlayers: 7,
    estimatedMinutes: '30–50 分钟',
    status: 'available',
    accentColor: '#8B5A2B',
  },
  {
    id: 'arknova',
    name: '方舟动物园',
    subtitle: '扩建园区 · 放养动物',
    description: '轮流运转抽牌、建造、动物、协会、赞助商五张行动牌，扩建六角形园区、放养动物、结交友好动物园和合作大学、支持保护项目。魅力与保护两轨交汇时收局，总分最高者胜。',
    minPlayers: 1,
    maxPlayers: 4,
    estimatedMinutes: '45–90 分钟',
    status: 'available',
    accentColor: '#2E6F40',
  },
  {
    id: 'greed',
    name: '印加宝藏',
    subtitle: '结伴探险 · 见好就收',
    description: '同闯五座秘境，每步同时暗选继续深入还是携宝撤退。新宝石由留下的人平分，零头留给撤退者捡；同一陷阱出现两次就塌方，没撤的人宝石归零。五轮后宝石最多者胜。',
    minPlayers: 3,
    maxPlayers: 8,
    estimatedMinutes: '10–15 分钟',
    status: 'available',
    accentColor: '#9E5B14',
  },
  {
    id: 'codenames',
    name: '行动代号',
    subtitle: '一词暗号 · 避开黑牌',
    description: '红蓝两队围着 5×5 词板。每队情报官看着秘密底图，只说一个词和一个数字；队友照暗号逐个猜，先找齐本方全部特工就赢，碰到黑牌立刻输。队友秒懂的默契最上头。',
    minPlayers: 4,
    maxPlayers: 10,
    estimatedMinutes: '10–20 分钟',
    status: 'available',
    accentColor: '#4338CA',
  },
  {
    id: 'monopoly',
    name: '大富翁',
    subtitle: '掷骰买地 · 盖房收租',
    description: '在南京、希腊或伦敦地图上掷骰前进，买地或参加拍卖，集齐同色街区就能盖房收租。速战比净资产，经典模式可以淘汰对手。看好友一脚踩进自家高价街区，最痛快。',
    minPlayers: 2,
    maxPlayers: 4,
    estimatedMinutes: '20–40 分钟',
    status: 'available',
    accentColor: '#D9822B',
  },
  {
    id: 'mosaic',
    name: '花砖物语',
    subtitle: '取彩砖 · 拼墙计分',
    description: '每轮从工坊圆盘或中央余料区取走同色琉璃砖，排进备砖槽；集满一行就贴上 5×5 花墙，横竖连得越长分越高。整行、整列和五枚同色有加分，掉落的砖要扣分。',
    minPlayers: 2,
    maxPlayers: 4,
    estimatedMinutes: '15–25 分钟',
    status: 'available',
    accentColor: '#0E7490',
  },
  {
    id: 'duel',
    name: '七大奇迹：对决',
    subtitle: '三纪对弈 · 三路可胜',
    description: '二人三个纪元对决。从明暗交错的金字塔牌阵轮流抽牌，攒资源、串贸易、盖奇观。军势直抵敌城或集齐六种科研符号立刻获胜，否则比三纪积分。每抽一张都怕给对手翻出好牌。',
    minPlayers: 2,
    maxPlayers: 2,
    estimatedMinutes: '20–35 分钟',
    status: 'available',
    accentColor: '#9A3412',
  },
  {
    id: 'foundry',
    name: '工业革命：伯明翰',
    subtitle: '修运河铁路 · 建厂争先',
    description: '从运河时代走到蒸汽铁路，在英格兰中部铺路网，开煤矿、铁厂、酒坊和织造作坊。盯紧煤铁价钱、借商埠抢首卖红利，还要少花钱争下一轮先手。两个时代结算后分高者胜。',
    minPlayers: 2,
    maxPlayers: 4,
    estimatedMinutes: '45–90 分钟',
    status: 'available',
    accentColor: '#7C2D12',
  },
  {
    id: 'drift',
    name: '雾海孤舟',
    subtitle: '暗藏心事 · 同舟求生',
    description: '沉船后几人挤上小艇漂向陆地，每人暗中牵挂一位同伴、记恨另一位。分漂流物、划桨、喂食、抢夺、夺舵，再扛过海况。自己和牵挂的人上岸、宿怨的人落海，都能得分。',
    minPlayers: 3,
    maxPlayers: 6,
    estimatedMinutes: '20–30 分钟',
    status: 'available',
    accentColor: '#1E5A7A',
  },
  {
    id: 'gomoku',
    name: '五子棋',
    subtitle: '黑白对弈 · 先连五子',
    description: '15×15 棋盘，黑棋先行，横竖斜先连成五子就赢，没有禁手。每一手既要连自己的，也要堵对方的。可以约好友，也能找三档 AI 练棋，支持悔棋、求和与认输。',
    minPlayers: 2,
    maxPlayers: 2,
    estimatedMinutes: '5–15 分钟',
    status: 'available',
    accentColor: '#1F2937',
  },
  {
    id: 'xiangqi',
    name: '中国象棋',
    subtitle: '楚河汉界 · 将军绝杀',
    description: '完整象棋规则：蹩马腿、塞象眼、炮隔子吃、将帅不照面、不能送将，将死、困毙和长将都判负。可以约好友，也能找三档 AI 练棋，支持悔棋、求和与认输。',
    minPlayers: 2,
    maxPlayers: 2,
    estimatedMinutes: '15–40 分钟',
    status: 'available',
    accentColor: '#B91C1C',
  },
  {
    id: 'holdem',
    name: '德州扑克',
    subtitle: '两张底牌 · 算池博弈',
    description: '每人发两张暗牌，和桌面上陆续翻开的五张公共牌凑出最大五张牌型。过牌、跟注、加注还是全下，拼的是牌力也是心态。支持固定局数赛和升盲淘汰赛，2 到 8 人随时开桌。',
    minPlayers: 2,
    maxPlayers: 8,
    estimatedMinutes: '15–30 分钟',
    status: 'available',
    accentColor: '#166534',
  },
  {
    id: 'dengyan',
    name: '干瞪眼',
    subtitle: '卡点压牌 · 癞子翻倍',
    description: '单张对子顺子连对，都只能用正好大一点的牌或 2 来压，手里握着大牌也常常只能干瞪眼。大小王百搭凑炸弹，赢一轮摸一张，谁先出完就赢，整局没出过牌还会被关门翻倍！',
    minPlayers: 2,
    maxPlayers: 6,
    estimatedMinutes: '5–15 分钟',
    status: 'available',
    accentColor: '#1D4ED8',
  },
  {
    id: 'draw',
    name: '你画我猜',
    subtitle: '一人画 · 大家猜',
    description: '每轮每人轮流当画手，从三个词里挑一个画出来，其他人在输入框里抢答。猜得越快分越多，画得越好猜对的人越多、画手的分也越多。时间过半会提示字数和类别。只能真人玩，3 到 12 人，家庭聚会正合适。',
    minPlayers: 3,
    maxPlayers: 12,
    estimatedMinutes: '10–30 分钟',
    status: 'available',
    accentColor: '#DB2777',
  },
  {
    id: 'doudizhu',
    name: '斗地主',
    subtitle: '一个地主 · 两个农民',
    description: '三人一桌，先叫抢地主，地主拿走三张底牌一打二。顺子、连对、飞机、四带二随便组，炸弹王炸翻倍，春天再翻倍。农民要配合：队友的牌能让就让。打满设定的局数，看谁分最高。',
    minPlayers: 3,
    maxPlayers: 3,
    estimatedMinutes: '15–40 分钟',
    status: 'available',
    accentColor: '#B91C1C',
  },
  {
    id: 'guandan',
    name: '掼蛋',
    subtitle: '两副牌 · 对家搭档',
    description: '四人两队，对家是搭档，两副牌每人二十七张。从 2 打起，当前级牌最大，红桃级牌是百搭。三带二、顺子、三连对、钢板随便打，同花顺和四王是大炸。头游带队友升级，双上一口气升三级，输家下副要进贡。默认打过 A 才算赢，也可以选短局。',
    minPlayers: 4,
    maxPlayers: 4,
    estimatedMinutes: '30–90 分钟',
    status: 'available',
    accentColor: '#0F766E',
  },
  ...STORY_IDS.map((id) => STORY_LIBRARY[id].listing),
];

/**
 * Games whose bots have no difficulty levels. Kept apart from the engines so that pages can ask
 * without pulling every engine into their bundle; a test keeps it in sync with the engines.
 */
const GAMES_WITHOUT_BOT_LEVELS: ReadonlySet<GameType> = new Set<GameType>(['ludo', 'draw']);

export function gameSupportsBotLevels(gameType: GameType): boolean {
  return !GAMES_WITHOUT_BOT_LEVELS.has(gameType);
}

/** Games only people can play (a computer cannot draw in 你画我猜): no 「加电脑」 button, and the server refuses bots. */
const GAMES_WITHOUT_BOTS: ReadonlySet<GameType> = new Set<GameType>(['draw']);

export function gameAllowsBots(gameType: GameType): boolean {
  return !GAMES_WITHOUT_BOTS.has(gameType);
}

export interface AvatarDefinition {
  id: string;
  label: string;
  /** Portrait (public/assets/avatars). */
  img: string;
  /** Background behind the portrait. */
  bg: string;
}

/** Default portrait pool (original illustrations, see reviews/avatars-art). */
export const AVATARS: AvatarDefinition[] = [
  { id: 'a01', label: '阿杰', img: '/assets/avatars/a01.jpg', bg: '#FDE68A' },
  { id: 'a02', label: '小雨', img: '/assets/avatars/a02.jpg', bg: '#BBF7D0' },
  { id: 'a03', label: '曼曼', img: '/assets/avatars/a03.jpg', bg: '#FECACA' },
  { id: 'a04', label: '老周', img: '/assets/avatars/a04.jpg', bg: '#E5E7EB' },
  { id: 'a05', label: '外婆', img: '/assets/avatars/a05.jpg', bg: '#FBCFE8' },
  { id: 'a06', label: '老爷子', img: '/assets/avatars/a06.jpg', bg: '#FED7AA' },
  { id: 'a07', label: '大壮', img: '/assets/avatars/a07.jpg', bg: '#BFDBFE' },
  { id: 'a08', label: '豆豆', img: '/assets/avatars/a08.jpg', bg: '#DDD6FE' },
  { id: 'a09', label: '阿厨', img: '/assets/avatars/a09.jpg', bg: '#FEF3C7' },
  { id: 'a10', label: '耳机妹', img: '/assets/avatars/a10.jpg', bg: '#E9D5FF' },
  { id: 'a11', label: '小不点', img: '/assets/avatars/a11.jpg', bg: '#A7F3D0' },
  { id: 'a12', label: '打工人', img: '/assets/avatars/a12.jpg', bg: '#CBD5E1' },
  { id: 'a13', label: '婉君', img: '/assets/avatars/a13.jpg', bg: '#99F6E4' },
  { id: 'a14', label: '先生', img: '/assets/avatars/a14.jpg', bg: '#D6D3D1' },
  { id: 'a15', label: '报童', img: '/assets/avatars/a15.jpg', bg: '#FDBA74' },
  { id: 'a16', label: '绅士', img: '/assets/avatars/a16.jpg', bg: '#A5B4FC' },
  { id: 'a17', label: '盖碗茶', img: '/assets/avatars/a17.jpg', bg: '#FDE7C8' },
  { id: 'a18', label: '红灯笼', img: '/assets/avatars/a18.jpg', bg: '#FECACA' },
  { id: 'a19', label: '方头仔', img: '/assets/avatars/a19.jpg', bg: '#BAE6FD' },
  { id: 'a20', label: '星航盔', img: '/assets/avatars/a20.jpg', bg: '#1E293B' },
  { id: 'a21', label: '黑胶唱机', img: '/assets/avatars/a21.jpg', bg: '#FDE68A' },
  { id: 'a22', label: '月下松', img: '/assets/avatars/a22.jpg', bg: '#CBD5E1' },
  { id: 'a23', label: '霓虹骰', img: '/assets/avatars/a23.jpg', bg: '#312E81' },
  { id: 'a24', label: '仙人掌', img: '/assets/avatars/a24.jpg', bg: '#D9F99D' },
  { id: 'a25', label: '热气球', img: '/assets/avatars/a25.jpg', bg: '#BFDBFE' },
  { id: 'a26', label: '墨镜侧影', img: '/assets/avatars/a26.jpg', bg: '#FBCFE8' },
  { id: 'a27', label: '草莓蛋糕', img: '/assets/avatars/a27.jpg', bg: '#FCE7F3' },
  { id: 'a28', label: '纸飞机', img: '/assets/avatars/a28.jpg', bg: '#E0F2FE' },
  { id: 'a29', label: '魔术帽', img: '/assets/avatars/a29.jpg', bg: '#E7E5E4' },
  { id: 'a30', label: '赤羽盔', img: '/assets/avatars/a30.jpg', bg: '#FEF3C7' },
  { id: 'a31', label: '电光', img: '/assets/avatars/a31.jpg', bg: '#0F172A' },
  { id: 'a32', label: '戏曲脸谱', img: '/assets/avatars/a32.jpg', bg: '#FEE2E2' },
];

/** The old animal avatars, mapped onto the new pool so saved profiles keep a stable face. */
const LEGACY_AVATARS: Record<string, string> = {
  fox: 'a03', cat: 'a02', panda: 'a04', frog: 'a07', owl: 'a14', bunny: 'a05', bear: 'a06', whale: 'a10',
};

export interface QuickEmoteDefinition {
  id: string;
  emoji: string;
  text: string;
}

export const QUICK_EMOTES: QuickEmoteDefinition[] = [
  { id: 'nice', emoji: '👏', text: '干得漂亮！' },
  { id: 'sorry', emoji: '😅', text: '抱歉' },
  { id: 'smirk', emoji: '🙃', text: '呵呵，不错哦' },
  { id: 'boss', emoji: '🫡', text: '谢谢老板' },
  { id: 'luck', emoji: '🍋', text: '运气真好啊' },
  { id: 'onpurpose', emoji: '😇', text: '我是故意的' },
  { id: 'thatsit', emoji: '🤨', text: '就这？' },
  { id: 'hurry', emoji: '⏳', text: '快点吧' },
  { id: 'thinking', emoji: '🤯', text: '别催，在想了' },
  { id: 'fire', emoji: '😎', text: '这把稳了！' },
  { id: 'laugh', emoji: '😆', text: '哈哈哈' },
  { id: 'again', emoji: '🔄', text: '再来一局！' },
];

/** AI player names: everyday nicknames that read like real friends (the AI mark is shown next to them). */
export const BOT_NAMES = [
  '别催在想了',
  '一把就睡',
  '骰子你听我说',
  '下把一定赢',
  '菜但爱玩',
  '外卖到了没',
  '运气守恒定律',
  '等我上个厕所',
  '先看说明书',
  '差点就赢了',
  '洗牌没洗匀',
  '嗯？到我了',
  '手气借我用下',
  '再想一秒',
  '等下！',
  '骰子给点面子',
  '还没坐稳',
  '就差一步',
  '半熟荷包蛋',
  '热乎烤红薯',
  '西瓜最中间',
  '多放点香菜',
  '两勺辣椒油',
  '粥还烫嘴',
  '汽水没气了',
  '茶凉了正好',
  '钥匙呢',
  '拖鞋跑哪去',
  '袜子不成对',
  '手机剩一格',
  '电梯歌好耳熟',
  '出门忘关灯',
  '午睡睡过头',
  '窗台晒太阳',
  '打盹的橘猫',
  '雨停再出门',
];

export function getAvatarById(avatarId: string): AvatarDefinition {
  const id = LEGACY_AVATARS[avatarId] ?? avatarId;
  return AVATARS.find((a) => a.id === id) ?? AVATARS[0];
}
