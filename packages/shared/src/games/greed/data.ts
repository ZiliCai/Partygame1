import type { BotLevel } from '../../types/common.js';
import type { GreedHazardKind } from './types.js';

export const GREED_TREASURE_VALUES = [
  1, 2, 3, 4, 5, 5, 7, 7, 9, 11, 11, 13, 14, 15, 17,
] as const;

export const GREED_HAZARDS: readonly GreedHazardKind[] = [
  'boulder',
  'arrows',
  'lava',
  'mist',
  'abyss',
] as const;

export const GREED_COPIES_PER_HAZARD = 3;

export interface GreedHazardMeta {
  kind: GreedHazardKind;
  name: string;
  shortDesc: string;
  color: string;
  bg: string;
  border: string;
  asset: string;
}

export const GREED_HAZARD_META: Record<GreedHazardKind, GreedHazardMeta> = {
  boulder: {
    kind: 'boulder',
    name: '滚石崩塌',
    shortDesc: '巨石封道，再遇一次整段垮塌',
    color: '#9A4B1B',
    bg: '#FEF0E1',
    border: '#E5B488',
    asset: '/assets/greed/hazard-boulder.webp',
  },
  arrows: {
    kind: 'arrows',
    name: '暗箭机关',
    shortDesc: '墙缝弩箭齐发，切忌再触动第二次',
    color: '#B91C1C',
    bg: '#FEE2E2',
    border: '#FCA5A5',
    asset: '/assets/greed/hazard-arrows.webp',
  },
  lava: {
    kind: 'lava',
    name: '熔岩裂隙',
    shortDesc: '地底炎浆喷涌，二次涌现必阻去路',
    color: '#C2410C',
    bg: '#FFEDD5',
    border: '#FDBA74',
    asset: '/assets/greed/hazard-lava.webp',
  },
  mist: {
    kind: 'mist',
    name: '幽冥瘴气',
    shortDesc: '紫雾弥漫廊道，连逢两回难再深入',
    color: '#6D28D9',
    bg: '#F3E8FF',
    border: '#C4B5FD',
    asset: '/assets/greed/hazard-mist.webp',
  },
  abyss: {
    kind: 'abyss',
    name: '塌陷深渊',
    shortDesc: '石桥断落深谷，复现即被迫弃宝逃生',
    color: '#1D4ED8',
    bg: '#DBEAFE',
    border: '#93C5FD',
    asset: '/assets/greed/hazard-abyss.webp',
  },
};

export interface GreedRelicDefinition {
  relicId: number;
  name: string;
  desc: string;
}

export const GREED_RELICS: readonly GreedRelicDefinition[] = [
  { relicId: 1, name: '青铜日晷', desc: '刻满古老星象纹路的祭坛日晷' },
  { relicId: 2, name: '翡翠玉璧', desc: '温润透光的秘境传世双环玉璧' },
  { relicId: 3, name: '鎏金星盘', desc: '嵌着青金石碎晶的引路星盘' },
  { relicId: 4, name: '琉璃龙樽', desc: '流光溢彩的双耳古铜琉璃樽' },
  { relicId: 5, name: '天机玉玺', desc: '秘境最深处供奉的传国重器' },
] as const;

export const GREED_EVENTS_MAX = 40;
export const GREED_LOG_MAX = 30;

export const GREED_BOT_DESCRIPTIONS: Record<BotLevel, string> = {
  easy: '胆大贪心，总想再多翻几张，常在连出陷阱后才想起撤退。',
  normal: '盯紧已出现的陷阱数量和手头宝石，见好就收不轻易冒险。',
  hard: '精算余牌里的宝石与致命陷阱概率，权衡撤退分账、独吞圣物与终轮追分。',
};
