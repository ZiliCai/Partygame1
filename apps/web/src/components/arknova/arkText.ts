/**
 * Plain-language labels for Ark Nova UI text.
 * Purely presentational: every sentence here describes what the engine already does.
 */
import {
  ARK_ACTION_NAMES,
  ARK_ICON_NAMES,
  type ArkCardDef,
  type ArkProjectCardDef,
  type ArkProjectSlotDef,
} from '@partygame/shared';

/** One reward / effect from map data, written out in full. */
export function arkEffectText(key: string, n: number): string {
  switch (key) {
    case 'money':
      return `${n} 金`;
    case 'appeal':
      return `魅力 +${n}`;
    case 'conservation':
      return `保护 +${n}`;
    case 'reputation':
      return `声望 +${n}`;
    case 'xtoken':
      return `${n} 枚 X 标记`;
    case 'card':
      return n > 1 ? `拿 ${n} 张牌` : '拿 1 张牌';
    case 'enclosure':
      return `免费建 1 个 ${n} 格围栏`;
    case 'worker':
      return `多 ${n} 名协会事务员`;
    case 'upgrade':
      return n > 1 ? `升级 ${n} 张行动牌` : '升级 1 张行动牌';
    case 'clever':
      return n > 1 ? `机灵 ×${n}（每次把 1 张行动牌移到 1 号位）` : '机灵（把 1 张行动牌移到 1 号位）';
    case 'kiosk':
      return '免费建 1 个售货亭';
    case 'special_enclosure':
      return '免费建 1 座爬行馆或大型鸟舍';
    case 'multiplier':
      return '1 枚倍增标记（放到 1 张行动牌上，下次用它时执行两次）';
    case 'partner_zoo':
      return '免费拿 1 座友好动物园';
    case 'university':
      return '免费拿 1 所合作大学';
    case 'sponsor_for_money':
      return '付金币打出 1 张赞助商（金额等于它的等级）';
    default:
      return `${key} ×${n}`;
  }
}

export function arkEffectsText(effects: Array<[string, number]>): string {
  return effects.length > 0 ? effects.map(([k, v]) => arkEffectText(k, v)).join('、') : '没有奖励';
}

/** Short words for a hex bonus printed on the map (the legend below the map spells them out). */
export const ARK_HEX_BONUS_LABEL: Record<string, string> = {
  money2: '2金',
  money5: '5金',
  money10: '10金',
  xtoken: 'X标记',
  rep1: '声望+1',
  rep2: '声望+2',
  card: '拿1牌',
  clever: '机灵',
  kiosk: '售货亭',
  worker1: '事务员',
  partner_zoo: '友好园',
  university: '大学',
  multiplier: '倍增',
  sponsor_for_money: '赞助',
};

/** Full explanation of each hex bonus, for the map legend. */
export const ARK_HEX_BONUS_HELP: Record<string, string> = {
  money2: '获得 2 金',
  money5: '获得 5 金',
  money10: '获得 10 金',
  xtoken: '获得 1 枚 X 标记',
  rep1: '声望 +1',
  rep2: '声望 +2',
  card: '拿 1 张牌',
  clever: '机灵：把 1 张行动牌移到 1 号位',
  kiosk: '免费建 1 个售货亭',
  worker1: '多 1 名协会事务员',
  partner_zoo: '免费拿 1 座友好动物园',
  university: '免费拿 1 所合作大学',
  multiplier: '1 枚倍增标记',
  sponsor_for_money: '付金币打出 1 张赞助商',
};

const EXTRA_ICON_NAMES: Record<string, string> = {
  'Partner Zoo': '友好动物园',
  animalsII: '动物行动 II',
  sponsorsII: '赞助行动 II',
  appeal: '魅力上限',
  reputation: '声望门槛',
};

export function arkIconName(icon: string): string {
  return ARK_ICON_NAMES[icon] ?? EXTRA_ICON_NAMES[icon] ?? icon;
}

/** Collapse repeated icons into [icon, count] pairs, keeping first-seen order. */
export function arkGroupIcons(list: string[]): Array<[string, number]> {
  const out: Array<[string, number]> = [];
  for (const k of list) {
    const hit = out.find((e) => e[0] === k);
    if (hit) hit[1] += 1;
    else out.push([k, 1]);
  }
  return out;
}

/** One requirement written as a sentence, e.g. "园区里至少 2 个科研图标". */
export function arkRequirementText(card: ArkCardDef, need: string, n: number): string {
  if (need === 'animalsII') return '「动物」行动牌已升级到 II 面';
  if (need === 'sponsorsII') return '「赞助」行动牌已升级到 II 面';
  if (need === 'Partner Zoo') {
    if (card.type === 'animal' && card.continents.length > 0) {
      return `有一座${card.continents.map((c) => ARK_ICON_NAMES[c]).join('或')}友好动物园`;
    }
    return n > 1 ? `至少有 ${n} 座友好动物园` : '至少有 1 座友好动物园';
  }
  if (need === 'reputation') {
    const min = card.type === 'sponsor' ? card.minReputation ?? 0 : 0;
    return `声望至少 ${min}`;
  }
  if (need === 'appeal') {
    const max = card.type === 'sponsor' ? card.maxAppeal ?? 0 : 0;
    return `魅力不超过 ${max}`;
  }
  return `园区里至少 ${n} 个${arkIconName(need)}图标`;
}

/** Compact chip text for a requirement on a small card face. */
export function arkRequirementChip(card: ArkCardDef, need: string, n: number): string {
  if (need === 'animalsII') return '动物II';
  if (need === 'sponsorsII') return '赞助II';
  if (need === 'Partner Zoo') {
    if (card.type === 'animal' && card.continents.length > 0) return '对应友好园';
    return '友好园';
  }
  if (need === 'reputation') return `声望≥${card.type === 'sponsor' ? card.minReputation ?? 0 : 0}`;
  if (need === 'appeal') return `魅力≤${card.type === 'sponsor' ? card.maxAppeal ?? 0 : 0}`;
  return n > 1 ? `${arkIconName(need)}×${n}` : arkIconName(need);
}

function projectSubject(icon: string): string {
  if (icon === 'all-animals') return '种不同类别的动物图标';
  if (icon === 'all-continents') return '个不同大洲的图标';
  if (icon === 'animal-size-2') return '只小型动物（≤2 格）';
  if (icon === 'animal-size-4') return '只大型动物（≥4 格）';
  return `个${arkIconName(icon)}图标`;
}

function sizeRange(size: { min?: number; max?: number } | undefined): string {
  const min = size?.min;
  const max = size?.max;
  if (min !== undefined && max !== undefined) return min === max ? `${min} 格` : `${min}–${max} 格`;
  if (min !== undefined) return `≥${min} 格`;
  if (max !== undefined) return `≤${max} 格`;
  return '任意大小';
}

/** Condition of one project slot, e.g. "园区里有 5 个非洲图标" / "放归 1 只 ≥4 格的欧洲动物". */
export function arkProjectSlotCondition(p: ArkProjectCardDef, slot: ArkProjectSlotDef): string {
  if (p.category === 'release') {
    return `把园区里 1 只 ${sizeRange(slot.animalSize)}的${arkIconName(p.icon)}动物放归野外`;
  }
  if (p.category === 'breed') {
    return `园区里有带${arkIconName(p.icon)}图标、且来自你友好动物园所在大洲的动物`;
  }
  if (slot.required !== null) return `园区里有 ${slot.required} ${projectSubject(p.icon)}`;
  return '满足项目条件';
}

/** Compact version for small card faces, still in words: "5 个非洲 → 保护+5". */
export function arkProjectSlotShort(p: ArkProjectCardDef, slot: ArkProjectSlotDef): string {
  const reward = arkSlotRewardText(slot);
  if (p.category === 'release') return `放归${sizeRange(slot.animalSize)}动物 → ${reward}`;
  if (p.category === 'breed') return `繁育 → ${reward}`;
  if (slot.required !== null) {
    const subj =
      p.icon === 'all-animals'
        ? '种类别'
        : p.icon === 'all-continents'
          ? '个大洲'
          : p.icon === 'animal-size-2'
            ? '只小型'
            : p.icon === 'animal-size-4'
              ? '只大型'
              : `个${arkIconName(p.icon)}`;
    return `${slot.required} ${subj} → ${reward}`;
  }
  return reward;
}

export function arkSlotRewardText(slot: ArkProjectSlotDef): string {
  return slot.rewards
    .map((r) => `${r.reward === 'conservation' ? '保护' : r.reward === 'reputation' ? '声望' : r.reward} +${r.amount}`)
    .join('、');
}

export const ARK_PROJECT_CATEGORY_HELP: Record<ArkProjectCardDef['category'], string> = {
  base: '基础项目：园区里攒够对应图标就能支持。',
  normal: '保护项目：园区里攒够对应图标就能支持。',
  release: '放归项目：把园区里符合大小的这类动物放归野外（动物离开园区，围栏变空）。',
  breed: '繁育项目：园区里有这类动物，且它来自你友好动物园所在的大洲。',
};

export const ARK_SPONSOR_TIMING: Record<'immediate' | 'passive' | 'income' | 'endgame', string> = {
  immediate: '打出时',
  passive: '持续效果',
  income: '每次休息',
  endgame: '终局计分',
};

export function arkActionName(a: keyof typeof ARK_ACTION_NAMES): string {
  return ARK_ACTION_NAMES[a];
}

/** Reputation milestone rewards (engine: ARK_REPUTATION_BONUS). */
export const ARK_REP_REWARD_TEXT: Record<string, string> = {
  upgrade: '升级 1 张行动牌',
  worker: '多 1 名协会事务员',
  card: '拿 1 张牌',
  conservation: '保护 +1',
  xtoken: '1 枚 X 标记',
};
