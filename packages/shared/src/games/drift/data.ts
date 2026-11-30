import type { BotLevel } from '../../types/common.js';
import type { DriftCharId, DriftSeaKind, DriftSupplyKind } from './types.js';

export interface DriftCharDefinition {
  id: DriftCharId;
  name: string;
  strength: number;
  hp: number;
  skill: string;
  skillDesc: string;
  /** Whether the skill is spent as the day action. */
  active: boolean;
  color: string;
}

export const DRIFT_CHARS: Record<DriftCharId, DriftCharDefinition> = {
  helmsman: {
    id: 'helmsman', name: '老舵工', strength: 3, hp: 4, skill: '稳桨', active: false, color: '#1E5A7A',
    skillDesc: '开局掌舵。每次划桨，航程额外 +1。',
  },
  smith: {
    id: 'smith', name: '铁匠', strength: 5, hp: 4, skill: '铁腕', active: false, color: '#5B3A29',
    skillDesc: '力量最大。夺取得手时，可以点名要哪种物资（对方没有就随机拿）。',
  },
  fisher: {
    id: 'fisher', name: '渔家', strength: 3, hp: 4, skill: '垂钓', active: true, color: '#2F6B4F',
    skillDesc: '白天行动：翻开补给堆顶 2 张，留下其中 1 份淡水或干粮，其余弃掉。',
  },
  medic: {
    id: 'medic', name: '船医', strength: 2, hp: 3, skill: '救治', active: true, color: '#9F2D2D',
    skillDesc: '白天行动：令一名乘客（可以是自己）恢复 1 点体力。',
  },
  teller: {
    id: 'teller', name: '说书人', strength: 2, hp: 4, skill: '察言', active: true, color: '#6B4C9A',
    skillDesc: '白天行动：暗中查看一名乘客的牵挂或宿怨（二选一）。',
  },
  merchant: {
    id: 'merchant', name: '行商', strength: 1, hp: 3, skill: '破财消灾', active: false, color: '#A06A12',
    skillDesc: '开局多带 2 件珍宝。被人夺取时，对方只能拿走你面值最小的珍宝（没有珍宝才照常被拿）。',
  },
};

export const DRIFT_CHAR_ORDER: readonly DriftCharId[] = ['helmsman', 'smith', 'fisher', 'medic', 'teller', 'merchant'];

export interface DriftSupplyDefinition {
  kind: DriftSupplyKind;
  name: string;
  desc: string;
  copies: number;
  food: boolean;
}

export const DRIFT_SUPPLIES: Record<DriftSupplyKind, DriftSupplyDefinition> = {
  water: { kind: 'water', name: '淡水', desc: '黄昏口粮；也可白天喝下或喂给别人，恢复 1 点体力。', copies: 11, food: true },
  ration: { kind: 'ration', name: '干粮', desc: '黄昏口粮；也可白天吃下或喂给别人，恢复 1 点体力。', copies: 8, food: true },
  oar: { kind: 'oar', name: '船桨', desc: '握在手里，划桨时航程 +1（多把不叠加）。', copies: 4, food: false },
  harpoon: { kind: 'harpoon', name: '鱼叉', desc: '握在手里，夺取与抢舵时力量 +2（多把不叠加）。', copies: 5, food: false },
  buoy: { kind: 'buoy', name: '救生圈', desc: '被巨浪或鲨群伤到时自动弃掉，免去这次伤害。', copies: 4, food: false },
  medkit: { kind: 'medkit', name: '药箱', desc: '白天用在一名乘客身上，恢复 2 点体力。', copies: 4, food: false },
  flare: { kind: 'flare', name: '信号弹', desc: '白天打出，引来顺风，航程 +2。', copies: 3, food: false },
  treasure: { kind: 'treasure', name: '珍宝', desc: '活着上岸才算分，按面值计。', copies: 10, food: false },
};

export const DRIFT_SUPPLY_ORDER: readonly DriftSupplyKind[] = ['water', 'ration', 'oar', 'harpoon', 'buoy', 'medkit', 'flare', 'treasure'];

/** Face values of the ten treasure cards. */
export const DRIFT_TREASURE_VALUES: readonly number[] = [1, 1, 1, 1, 2, 2, 2, 2, 3, 3];

export interface DriftSeaDefinition {
  kind: DriftSeaKind;
  name: string;
  desc: string;
  copies: number;
}

export const DRIFT_SEAS: Record<DriftSeaKind, DriftSeaDefinition> = {
  gulls: { kind: 'gulls', name: '海鸥盘旋', desc: '陆地不远了，航程 +1。', copies: 5 },
  calm: { kind: 'calm', name: '风平浪静', desc: '无事发生。', copies: 3 },
  sun: { kind: 'sun', name: '烈日当空', desc: '今晚的口粮只能是淡水，干粮咽不下去。', copies: 3 },
  wave: { kind: 'wave', name: '巨浪拍船', desc: '掌舵者指定一名其他乘客，失去 2 点体力。', copies: 3 },
  sharks: { kind: 'sharks', name: '鲨鳍绕船', desc: '体力最低的乘客失去 1 点体力；并列时由掌舵者指定。', copies: 3 },
  current: { kind: 'current', name: '逆流', desc: '小艇被冲回，航程 -1。', copies: 2 },
  crate: { kind: 'crate', name: '漂来木箱', desc: '翻开 2 张补给，掌舵者分给任意乘客（可以给自己）。', copies: 2 },
  rain: { kind: 'rain', name: '夜雨', desc: '每名乘客接到 1 份淡水。', copies: 2 },
};

export const DRIFT_SEA_ORDER: readonly DriftSeaKind[] = ['gulls', 'calm', 'sun', 'wave', 'sharks', 'current', 'crate', 'rain'];

export const DRIFT_SCORE = {
  survival: 5,
  love: 4,
  hate: 4,
} as const;

export const DRIFT_MAX_DAYS = 12;
export const DRIFT_EVENTS_MAX = 80;
export const DRIFT_LOG_MAX = 60;

export function driftTargetFor(players: number, voyage: 'standard' | 'short'): number {
  return 2 * players + (voyage === 'short' ? 2 : 4);
}

export const DRIFT_BOT_DESCRIPTIONS: Record<BotLevel, string> = {
  easy: '随手划桨、见什么拿什么，偶尔也会莫名其妙地抢一把。',
  normal: '护着自己的牵挂、盯着自己的宿怨，口粮不够时会动手抢。',
  hard: '记下每个人帮过谁、害过谁，推测谁在暗中对付自己，掌舵时下手更准。',
};
