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
  { id: 'walnut', name: '深夜胡桃', desc: '深胡桃木酒馆暖灯氛围', swatch: '#4B3222', supporterOnly: true },
  { id: 'forest', name: '苔原松林', desc: '经典桌游墨绿绒布质感', swatch: '#234D3A', supporterOnly: true },
  { id: 'celadon', name: '青瓷茶馆', desc: '清雅东方青灰石釉桌面', swatch: '#526D6B', supporterOnly: true },
];

export function isTableThemeId(v: unknown): v is TableThemeId {
  return v === 'classic' || v === 'walnut' || v === 'forest' || v === 'celadon';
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

export const GAME_CATALOG: GameCatalogEntry[] = [
  {
    id: 'ludo',
    name: '飞行棋',
    subtitle: '经典四色航线对决',
    description: '支持同色跳格、飞跃捷径、撞机回基地，房主可自定起飞点数与叠机房规。',
    minPlayers: 2,
    maxPlayers: 4,
    estimatedMinutes: '10-20 分钟',
    status: 'available',
    accentColor: '#E15241',
  },
  {
    id: 'gems',
    name: '宝石工坊',
    subtitle: '收集宝石 · 购入风景 · 迎接贵客',
    description: '拿宝石、购入卡牌攒折扣、暗中预留好牌，集齐颜色吸引贵客登门，先到目标分者胜。',
    minPlayers: 2,
    maxPlayers: 4,
    estimatedMinutes: '20-30 分钟',
    status: 'available',
    accentColor: '#1FA37A',
  },
  {
    id: 'valley',
    name: '山谷集市',
    subtitle: '掷骰开工 · 经营小镇 · 建齐地标',
    description: '掷骰决定哪些建筑开工赚钱，用收入扩建小镇，谁先建齐自己的 4 座地标谁就获胜。',
    minPlayers: 2,
    maxPlayers: 4,
    estimatedMinutes: '20-30 分钟',
    status: 'available',
    accentColor: '#5B8C2A',
  },
  {
    id: 'talisman',
    name: '糊涂符师',
    subtitle: '符面朝外 · 看人不见己 · 推理念符',
    description: '别人的符看得一清二楚，自己的一张都看不见。数数同门架上和废符堆里的符，猜自己能念哪道，念错了符纸糊一脸。',
    minPlayers: 2,
    maxPlayers: 4,
    estimatedMinutes: '15-25 分钟',
    status: 'available',
    accentColor: '#C2410C',
  },
  {
    id: 'fengsheng',
    name: '暗电',
    subtitle: '谍战推理 · 传情报',
    description: '潜伏战线与军情处暗中较量，打酱油的各怀任务。传出情报、截获、破译、锁定，集齐三张本方情报获胜，收到三张假情报就会牺牲。',
    minPlayers: 3,
    maxPlayers: 9,
    estimatedMinutes: '20-40 分钟',
    status: 'available',
    accentColor: '#7F1D1D',
  },
  {
    id: 'luckybox',
    name: '幸运九宫',
    subtitle: '翻数字 · 划格子',
    description: '每回合翻一个数字，所有人同时在自己的 3×3 盒子里划掉它。凑满一行一列拿星星、闪电、月亮和连锁奖励，越早划满整盒分越高。',
    minPlayers: 1,
    maxPlayers: 12,
    estimatedMinutes: '15-25 分钟',
    status: 'available',
    accentColor: '#B45309',
  },
  {
    id: 'railway',
    name: '神州铁路',
    subtitle: '集车厢 · 连城市 · 完成车票',
    description: '在 39 座城市间铺设自己的铁路。抢下换乘要道，连通秘密车票上的两站，争夺最长线路。',
    minPlayers: 2,
    maxPlayers: 5,
    estimatedMinutes: '25–50 分钟',
    status: 'available',
    accentColor: '#16665E',
  },
  {
    id: 'sixth',
    name: '第六张',
    subtitle: '同时出牌 · 按大小接龙',
    description: '所有人同时暗出一张数字牌，从小到大接到四列末尾。谁的牌成了某一列的第六张，就得把前五张连同罚点一起收走。有人罚满 66 点时，罚点最少的人获胜。',
    minPlayers: 2,
    maxPlayers: 10,
    estimatedMinutes: '15–30 分钟',
    status: 'available',
    accentColor: '#C2553D',
  },
  {
    id: 'isle',
    name: '丰饶岛',
    subtitle: '掷骰产资源 · 修路建村',
    description: '19 块六边形地块拼成一座海岛。掷骰决定哪些地块产出木材、砖块、棉花、小麦和矿石，用它们修路、建村庄、升级城镇、买锦囊，和其他人讨价还价。先拿到 10 分的人获胜。',
    minPlayers: 3,
    maxPlayers: 4,
    estimatedMinutes: '45–75 分钟',
    status: 'available',
    accentColor: '#C7772B',
  },
  {
    id: 'avalon',
    name: '圆桌暗影',
    subtitle: '隐匿阵营 · 选队表决',
    description: '蓝方忠臣与红方爪牙同坐圆桌，围绕五轮任务展开选队、亮票表决与秘密执行。蓝方需完成三轮任务并藏好关键先知；红方要破坏三轮任务，或在终局刺杀先知反败为胜。',
    minPlayers: 5,
    maxPlayers: 10,
    estimatedMinutes: '20–40 分钟',
    status: 'available',
    accentColor: '#2B4C7E',
  },
  {
    id: 'lastcard',
    name: '喊一张',
    subtitle: '同色同数接牌 · 先出完就赢',
    description: '轮流往牌堆上接一张颜色或数字相同的牌，接不上就摸牌；跳过、反转、加二和万能变色牌随时打乱节奏。手里只剩一张时要喊「喊一张」，忘了喊罚摸两张。先出完手牌的人获胜。',
    minPlayers: 2,
    maxPlayers: 10,
    estimatedMinutes: '10–20 分钟',
    status: 'available',
    accentColor: '#1F7A5A',
  },
  {
    id: 'citadels',
    name: '王冠城邦',
    subtitle: '暗抽角色 · 建造城邦 · 心理博弈',
    description: '每轮暗中轮抽八大角色，按编号依次现身收税、建造地区、刺杀、偷窃、换牌或拆城。先建满目标座数触发终局，地区造价与五色、先手奖励合计最高者获胜。',
    minPlayers: 2,
    maxPlayers: 7,
    estimatedMinutes: '30–50 分钟',
    status: 'available',
    accentColor: '#8B5A2B',
  },
  {
    id: 'arknova',
    name: '自然方舟',
    subtitle: '规划园区 · 引进动物 · 支持保护项目',
    description: '轮流运转抽牌、建造、动物、协会与赞助商五大行动卡，扩建六角形生态园区、结交友好动物园与合作大学、支持保育项目并推进魅力与保护双轨交汇，总分最高者获胜。',
    minPlayers: 1,
    maxPlayers: 4,
    estimatedMinutes: '45–90 分钟',
    status: 'available',
    accentColor: '#2E6F40',
  },
  {
    id: 'greed',
    name: '贪心秘境',
    subtitle: '齐心探险 · 见好就收 · 独吞圣物',
    description: '众人同闯五座远古秘境，每步同时暗选继续深入或携宝撤退。新翻宝石由留守者平分，零头留在通道给撤退者捡走；同一陷阱出现两次便会塌方，未撤者手头宝石归零。五轮结束，宝箱宝石最多者胜。',
    minPlayers: 3,
    maxPlayers: 8,
    estimatedMinutes: '10–15 分钟',
    status: 'available',
    accentColor: '#9E5B14',
  },
  {
    id: 'codenames',
    name: '暗语行动',
    subtitle: '双队对抗 · 暗号联想 · 避开黑牌',
    description: '红蓝两队围绕 5×5 词板展开情报较量。每队 1 位情报官掌握秘密底图，用 1 个关联词加数字向队友传递线索；外勤特工依暗号依次猜词，先找齐己方全部特工即胜，误触黑牌直接落败。',
    minPlayers: 4,
    maxPlayers: 10,
    estimatedMinutes: '10–20 分钟',
    status: 'available',
    accentColor: '#4338CA',
  },
  {
    id: 'monopoly',
    name: '地产强手',
    subtitle: '掷骰买地 · 建屋收租 · 交易博弈',
    description: '在南京、希腊或伦敦地图上掷骰选路、购地、参与拍卖，集齐同色街区盖房收租。速战按净资产决胜，经典模式可通过淘汰对手获胜。',
    minPlayers: 2,
    maxPlayers: 4,
    estimatedMinutes: '20–40 分钟',
    status: 'available',
    accentColor: '#D9822B',
  },
  {
    id: 'mosaic',
    name: '琉璃拼砖',
    subtitle: '轮抽彩釉 · 拼贴花墙 · 连携计分',
    description: '每轮从工坊圆盘或中央余料区取走同色琉璃砖，排入左侧备砖槽；集满一行即可落上 5×5 花墙并按横纵相连块数连携得分。凑齐整行、整列与五枚同色均有丰厚加分，注意避开跌落负分。',
    minPlayers: 2,
    maxPlayers: 4,
    estimatedMinutes: '15–25 分钟',
    status: 'available',
    accentColor: '#0E7490',
  },
  {
    id: 'duel',
    name: '双城对弈',
    subtitle: '双人三纪 · 牌阵轮抽 · 三线决胜',
    description: '二人专属的三纪元城邦博弈。在明暗交错的叠压金字塔牌阵中轮流抽牌、发展资源与贸易连锁、筑造传世奇观。既可凭军势直抵敌城，也可集齐六种科研符号立即封圣，或以三纪积分压倒对手。',
    minPlayers: 2,
    maxPlayers: 2,
    estimatedMinutes: '20–35 分钟',
    status: 'available',
    accentColor: '#9A3412',
  },
  {
    id: 'foundry',
    name: '煤铁纪元',
    subtitle: '运河兴业 · 铁路联网 · 双时代博弈',
    description: '从运河航运到蒸汽铁路，跨越大英格兰中部工业区铺设路网、兴建煤矿铁厂酒坊与织造作坊。精准调度煤铁市场、借商埠抢占首卖红利，同时盘算少花钱抢占下轮先手的精妙博弈。',
    minPlayers: 2,
    maxPlayers: 4,
    estimatedMinutes: '45–90 分钟',
    status: 'available',
    accentColor: '#7C2D12',
  },
  {
    id: 'drift',
    name: '雾海孤舟',
    subtitle: '暗藏牵挂 · 各怀宿怨 · 同舟求生',
    description: '沉船后的几名乘客挤在一条小艇上漂向陆地。每人暗中牵挂一位同伴、记恨另一位：清晨分捞漂流物，白天划桨、喂食、抢夺或夺舵，黄昏由掌舵者应对海况。活着上岸、牵挂之人生还、宿怨之人葬身大海，都能得分。',
    minPlayers: 3,
    maxPlayers: 6,
    estimatedMinutes: '20–30 分钟',
    status: 'available',
    accentColor: '#1E5A7A',
  },
  {
    id: 'gomoku',
    name: '五子棋',
    subtitle: '黑白交替 · 先连五子者胜',
    description: '15×15 棋盘，黑棋先行，横竖斜任意方向先连成五子即获胜（无禁手）。可以和好友对弈，也能找入门、普通、高手三档 AI 练棋；支持悔棋、求和与认输。',
    minPlayers: 2,
    maxPlayers: 2,
    estimatedMinutes: '5–15 分钟',
    status: 'available',
    accentColor: '#1F2937',
    isNew: true,
  },
  {
    id: 'xiangqi',
    name: '中国象棋',
    subtitle: '楚河汉界 · 将军绝杀',
    description: '完整象棋规则：蹩马腿、塞象眼、炮隔子吃、将帅不照面、不能送将，将死与困毙都判负，长将判负。和好友对弈或找三档 AI 练棋，支持悔棋、求和与认输。',
    minPlayers: 2,
    maxPlayers: 2,
    estimatedMinutes: '15–40 分钟',
    status: 'available',
    accentColor: '#B91C1C',
    isNew: true,
  },
];

/**
 * Games whose bots have no difficulty levels. Kept apart from the engines so that pages can ask
 * without pulling every engine into their bundle; a test keeps it in sync with the engines.
 */
const GAMES_WITHOUT_BOT_LEVELS: ReadonlySet<GameType> = new Set<GameType>(['ludo']);

export function gameSupportsBotLevels(gameType: GameType): boolean {
  return !GAMES_WITHOUT_BOT_LEVELS.has(gameType);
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
  { id: 'nice', emoji: '👏', text: '漂亮！' },
  { id: 'luck', emoji: '🎲', text: '借点欧气' },
  { id: 'hurry', emoji: '⏱️', text: '请开始你的表演' },
  { id: 'oops', emoji: '😱', text: '手滑了！' },
  { id: 'boom', emoji: '💥', text: '起飞撞击！' },
  { id: 'laugh', emoji: '😆', text: '哈哈哈' },
  { id: 'cry', emoji: '🥹', text: '求放过' },
  { id: 'gg', emoji: '🤝', text: '承让承让' },
  { id: 'thinking', emoji: '🤔', text: '容我想想' },
  { id: 'fire', emoji: '🔥', text: '稳了稳了' },
];

/** AI player names: playful internet-style nicknames (an "AI" tag is shown next to them). */
export const BOT_NAMES = [
  '我吃柠檬',
  '摸鱼专业户',
  '别催在想了',
  '一把就睡',
  '骰子你听我说',
  '稳住别浪',
  '外卖到了没',
  '熬夜冠军',
  '奶茶续命中',
  '下把一定赢',
  '我真没开挂',
  '隔壁老王的猫',
  '人间清醒',
  '运气守恒定律',
  '菜但爱玩',
  '等我上个厕所',
  '社恐但能打',
  '佛系选手',
];

export function getAvatarById(avatarId: string): AvatarDefinition {
  const id = LEGACY_AVATARS[avatarId] ?? avatarId;
  return AVATARS.find((a) => a.id === id) ?? AVATARS[0];
}
