import type { BotLevel } from '../../types/common.js';
import type { MonoColorGroup } from './types.js';

export const MONO_BID_STEPS = [10, 50, 100] as const;
export const MONO_BAIL_COST = 50;
export const MONO_STATION_RENTS = [25, 50, 100, 200] as const;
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

export const MONO_BOT_DESCRIPTIONS: Record<BotLevel, string> = {
  easy: '见空地就买不留备用金，很少主动盖房，交易也常吃亏。',
  normal: '留好安全现金再买地，凑齐同色街区后稳步加盖房屋。',
  hard: '精算地段收益与现金流安全垫，善用抵押杠杆与交易凑齐垄断高租。',
};
