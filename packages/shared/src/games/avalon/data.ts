import type { BotLevel } from '../../types/common.js';
import type { AvConfig, AvFaction, AvRole, AvWinReason } from './types.js';

export const AV_MIN_PLAYERS = 5;
export const AV_MAX_PLAYERS = 10;
export const AV_MAX_REJECTS = 5;
export const AV_MISSIONS_TO_WIN = 3;
export const AV_MAX_EVENTS = 60;
export const AV_MAX_LOG = 50;
export const AV_MAX_SPEECHES = 120;
export const AV_MAX_SPEAK_PER_STEP = 4;
export const AV_MAX_TEXT_LEN = 60;
/** Seconds a human speaker holds the floor before the client hands it on automatically. */
export const AV_SPEAK_SECONDS = 90;

/** Faction split [good, evil] by player count (5-10), official Avalon rules. */
export const AV_FACTION_COUNTS: Record<number, readonly [number, number]> = {
  5: [3, 2],
  6: [4, 2],
  7: [4, 3],
  8: [5, 3],
  9: [6, 3],
  10: [6, 4],
};

/** Quest team sizes for Missions 1..5 by player count (5-10), official Avalon rules. */
export const AV_MISSION_SIZES: Record<number, readonly [number, number, number, number, number]> = {
  5: [2, 3, 2, 3, 3],
  6: [2, 3, 4, 3, 4],
  7: [2, 3, 3, 4, 4],
  8: [3, 4, 4, 5, 5],
  9: [3, 4, 4, 5, 5],
  10: [3, 4, 4, 5, 5],
};

export interface AvRoleMeta {
  id: AvRole;
  name: string;
  faction: AvFaction;
  shortDesc: string;
  nightRule: string;
  art: string;
}

export const AV_ROLES: Record<AvRole, AvRoleMeta> = {
  merlin: {
    id: 'merlin',
    name: '梅林',
    faction: 'good',
    shortDesc: '洞悉红方（莫德雷德除外），但切忌暴露身份。',
    nightRule: '开局能看到除莫德雷德以外的所有红方玩家；蓝方 3 胜后若被刺杀则红方反胜。',
    art: '/assets/avalon/role-merlin.webp',
  },
  percival: {
    id: 'percival',
    name: '派西维尔',
    faction: 'good',
    shortDesc: '能看到梅林与莫甘娜，但分不清真假，需帮真梅林挡刀。',
    nightRule: '开局看到梅林与莫甘娜两位候选人，但不知道谁是真梅林。',
    art: '/assets/avalon/role-percival.webp',
  },
  servant: {
    id: 'servant',
    name: '忠臣',
    faction: 'good',
    shortDesc: '亚瑟的忠实骑士，靠票型与任务结果识破潜伏者。',
    nightRule: '无额外开局视野，执行任务时只能投成功。',
    art: '/assets/avalon/role-servant.webp',
  },
  assassin: {
    id: 'assassin',
    name: '刺客',
    faction: 'evil',
    shortDesc: '蓝方先赢 3 轮任务时，负责找出并刺杀梅林翻盘。',
    nightRule: '与红方队友（奥伯伦除外）互认；终局拥有刺杀梅林的权利。',
    art: '/assets/avalon/role-assassin.webp',
  },
  morgana: {
    id: 'morgana',
    name: '莫甘娜',
    faction: 'evil',
    shortDesc: '在派西维尔眼中伪装成梅林，搅乱蓝方判断。',
    nightRule: '与红方队友（奥伯伦除外）互认；在派西维尔视野中显示为梅林候选。',
    art: '/assets/avalon/role-morgana.webp',
  },
  mordred: {
    id: 'mordred',
    name: '莫德雷德',
    faction: 'evil',
    shortDesc: '隐身于暗雾之中，连梅林都看不见这位领主。',
    nightRule: '与红方队友（奥伯伦除外）互认；梅林开局看不到莫德雷德。',
    art: '/assets/avalon/role-mordred.webp',
  },
  oberon: {
    id: 'oberon',
    name: '奥伯伦',
    faction: 'evil',
    shortDesc: '独行暗影，与红方队友互不相认，但会被梅林看见。',
    nightRule: '看不到红方队友，也不被红方队友看见；梅林能看到奥伯伦。',
    art: '/assets/avalon/role-oberon.webp',
  },
  minion: {
    id: 'minion',
    name: '爪牙',
    faction: 'evil',
    shortDesc: '莫德雷德的随从，配合队友破坏任务并追查梅林。',
    nightRule: '与红方队友（奥伯伦除外）互认，执行任务时可投成功或失败。',
    art: '/assets/avalon/role-minion.webp',
  },
};

export const AV_ROLE_ORDER: AvRole[] = [
  'merlin',
  'percival',
  'servant',
  'assassin',
  'morgana',
  'mordred',
  'oberon',
  'minion',
];

export const AV_FACTION_NAMES: Record<AvFaction, string> = {
  good: '蓝方',
  evil: '红方',
};

export const AV_WIN_REASON_TEXT: Record<AvWinReason, string> = {
  quests_and_safe: '蓝方完成 3 轮任务，且成功保护梅林',
  assassinated: '刺客精准刺杀梅林，红方反败为胜',
  three_fails: '红方破坏 3 轮任务，赢得胜利',
  five_rejects: '连续 5 次组队被否决，局势失控，红方直接获胜',
};

export const AV_BOT_DESCRIPTIONS: Record<BotLevel, string> = {
  easy: '按直觉选队和投票，不太推敲历史票型，刺杀也多凭感觉。',
  normal: '会记住出过失败票的队伍并避开嫌疑人，坏人也会适当藏身份。',
  hard: '综合全盘投票、任务与查验推演所有阵营组合，红方会控票并顺着票型找梅林。',
};

export function getDefaultAvConfig(): AvConfig {
  return {
    preset: 'standard',
    percival: true,
    morgana: true,
    mordred: false,
    oberon: false,
    ladyOfLake: false,
    discussion: true,
  };
}

export function normalizeAvConfig(raw: unknown): AvConfig {
  const def = getDefaultAvConfig();
  if (!raw || typeof raw !== 'object') return def;
  const o = raw as Record<string, unknown>;
  const preset = o.preset === 'custom' ? 'custom' : 'standard';
  return {
    preset,
    percival: typeof o.percival === 'boolean' ? o.percival : def.percival,
    morgana: typeof o.morgana === 'boolean' ? o.morgana : def.morgana,
    mordred: typeof o.mordred === 'boolean' ? o.mordred : def.mordred,
    oberon: typeof o.oberon === 'boolean' ? o.oberon : def.oberon,
    ladyOfLake: typeof o.ladyOfLake === 'boolean' ? o.ladyOfLake : def.ladyOfLake,
    discussion: typeof o.discussion === 'boolean' ? o.discussion : def.discussion,
  };
}

export function avMissionFailsRequired(playerCount: number, missionIndex: number): number {
  return playerCount >= 7 && missionIndex === 3 ? 2 : 1;
}

/** Standard role toggles for a given player count when preset === 'standard'. */
export function avStandardToggles(playerCount: number): Pick<AvConfig, 'percival' | 'morgana' | 'mordred' | 'oberon'> {
  const n = Math.min(AV_MAX_PLAYERS, Math.max(AV_MIN_PLAYERS, playerCount));
  if (n <= 6) return { percival: true, morgana: true, mordred: false, oberon: false };
  if (n === 7) return { percival: true, morgana: true, mordred: false, oberon: true };
  if (n === 8) return { percival: true, morgana: true, mordred: false, oberon: false };
  if (n === 9) return { percival: true, morgana: true, mordred: true, oberon: false };
  return { percival: true, morgana: true, mordred: true, oberon: true };
}

/** Resolve the exact role lineup for a given player count and config. */
export function resolveAvRoles(playerCount: number, config: AvConfig): AvRole[] {
  const n = Math.min(AV_MAX_PLAYERS, Math.max(AV_MIN_PLAYERS, playerCount));
  const [goodCount, evilCount] = AV_FACTION_COUNTS[n];
  const flags = config.preset === 'standard' ? avStandardToggles(n) : config;

  const good: AvRole[] = ['merlin'];
  if (flags.percival && good.length < goodCount) good.push('percival');
  while (good.length < goodCount) good.push('servant');

  const evil: AvRole[] = ['assassin'];
  if (flags.morgana && evil.length < evilCount) evil.push('morgana');
  if (flags.mordred && evil.length < evilCount) evil.push('mordred');
  if (flags.oberon && evil.length < evilCount) evil.push('oberon');
  while (evil.length < evilCount) evil.push('minion');

  return [...good, ...evil];
}

export function avRoleFaction(role: AvRole): AvFaction {
  return AV_ROLES[role].faction;
}

/** Format a role lineup summary like "梅林 · 派西维尔 · 忠臣×2". */
export function formatAvRoleLineup(roles: AvRole[]): { good: string; evil: string } {
  const summarize = (faction: AvFaction) => {
    const counts = new Map<AvRole, number>();
    for (const r of roles) {
      if (avRoleFaction(r) !== faction) continue;
      counts.set(r, (counts.get(r) ?? 0) + 1);
    }
    return AV_ROLE_ORDER.filter((r) => counts.has(r))
      .map((r) => {
        const c = counts.get(r)!;
        return c > 1 ? `${AV_ROLES[r].name}×${c}` : AV_ROLES[r].name;
      })
      .join(' · ');
  };
  return { good: summarize('good'), evil: summarize('evil') };
}
