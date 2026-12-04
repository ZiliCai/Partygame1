import { useState } from 'react';
import {
  arkAnimal,
  arkCard,
  arkCardArtUrl,
  arkEndgame,
  arkProject,
  arkSponsor,
  ARK_ACTION_NAMES,
  ARK_CONTINENT_NAMES,
  ARK_ICON_NAMES,
  type ArkActionId,
  type ArkBuildingKind,
  type ArkCardDef,
  type ArkContinent,
  type ArkUniversityId,
} from '@partygame/shared';
import {
  Award,
  Binoculars,
  BookOpen,
  Coins,
  Coffee,
  Compass,
  FlaskConical,
  Footprints,
  GraduationCap,
  HeartHandshake,
  Home,
  Layers,
  Leaf,
  Search,
  Mountain,
  PawPrint,
  ShieldCheck,
  Sparkles,
  Star,
  Ticket,
  Waves,
  Zap,
} from 'lucide-react';
import { useArkZoom } from './arkZoom';
import { arkEffectText, arkGroupIcons, arkIconName, arkProjectSlotShort, arkRequirementChip } from './arkText';
import { ArkRichText } from './ArkRichText';

export const ARK_ACTION_ART: Record<ArkActionId, string> = {
  cards: '/assets/arknova/action-cards.webp',
  build: '/assets/arknova/action-build.webp',
  animals: '/assets/arknova/action-animals.webp',
  association: '/assets/arknova/action-association.webp',
  sponsors: '/assets/arknova/action-sponsors.webp',
};

/** Art candidates for an action card side (I or II), falling back to the shared action picture. */
export function arkActionArtChain(act: ArkActionId, upgraded: boolean, hi = false): string[] {
  const side = upgraded ? 2 : 1;
  const out: string[] = [];
  // The II side has its own dark, gilded painting so it never looks like the I side.
  if (upgraded) {
    if (hi) out.push(`/assets/arknova/actions/lg/${act}-ii.webp`);
    out.push(`/assets/arknova/actions/${act}-ii.webp`);
  }
  if (hi) out.push(`/assets/arknova/actions/lg/${act}-${side}.webp`);
  out.push(`/assets/arknova/actions/${act}-${side}.webp`, ARK_ACTION_ART[act]);
  return out;
}

export const ARK_HEX_TERRAIN_ART = {
  plain: '/assets/arknova/hex-plain.webp',
  water: '/assets/arknova/hex-water.webp',
  rock: '/assets/arknova/hex-rock.webp',
  build2: '/assets/arknova/hex-build2.webp',
} as const;

export const ARK_HEX_BUILDING_ART = {
  enclosureEmpty: '/assets/arknova/hex-enclosure-empty.webp',
  enclosureOccupied: '/assets/arknova/hex-enclosure-occupied.webp',
  kiosk: '/assets/arknova/hex-kiosk.webp',
  pavilion: '/assets/arknova/hex-pavilion.webp',
  petting_zoo: '/assets/arknova/hex-petting-zoo.webp',
  reptile_house: '/assets/arknova/hex-reptile-house.webp',
  aviary: '/assets/arknova/hex-aviary.webp',
  unique: '/assets/arknova/hex-unique.webp',
} as const;

export function arkBuildingTileArt(kind: ArkBuildingKind, occupied = true): string {
  if (kind === 'enclosure') {
    return occupied ? ARK_HEX_BUILDING_ART.enclosureOccupied : ARK_HEX_BUILDING_ART.enclosureEmpty;
  }
  return ARK_HEX_BUILDING_ART[kind];
}

export const ARK_CONTINENT_ART: Record<ArkContinent, string> = {
  africa: '/assets/arknova/continent-africa.webp',
  americas: '/assets/arknova/continent-americas.webp',
  asia: '/assets/arknova/continent-asia.webp',
  australia: '/assets/arknova/continent-australia.webp',
  europe: '/assets/arknova/continent-europe.webp',
};

export const ARK_UNIVERSITY_ART: Record<ArkUniversityId, string> = {
  hand: '/assets/arknova/uni-hand.webp',
  science2: '/assets/arknova/uni-science2.webp',
  science_rep: '/assets/arknova/uni-science-rep.webp',
};

/** Partner zoos read as continent silhouettes; universities as shield crests (shape, not picture, tells them apart). */
export const ARK_PARTNER_ZOO_SHAPE: Record<ArkContinent, string[]> = {
  africa: ['/assets/arknova/pz-africa.webp', '/assets/arknova/continent-africa.webp'],
  americas: ['/assets/arknova/pz-americas.webp', '/assets/arknova/continent-americas.webp'],
  asia: ['/assets/arknova/pz-asia.webp', '/assets/arknova/continent-asia.webp'],
  australia: ['/assets/arknova/pz-australia.webp', '/assets/arknova/continent-australia.webp'],
  europe: ['/assets/arknova/pz-europe.webp', '/assets/arknova/continent-europe.webp'],
};

export const ARK_UNIVERSITY_CREST: Record<ArkUniversityId, string[]> = {
  hand: ['/assets/arknova/uni-crest-hand.webp', '/assets/arknova/uni-hand.webp'],
  science2: ['/assets/arknova/uni-crest-science2.webp', '/assets/arknova/uni-science2.webp'],
  science_rep: ['/assets/arknova/uni-crest-science-rep.webp', '/assets/arknova/uni-science-rep.webp'],
};

export const ARK_RESEARCH_ART = {
  institute: '/assets/arknova/research-institute.webp',
  icon: '/assets/arknova/icon-research.webp',
} as const;

export const ARK_ICON_THUMB_MAP: Record<string, string> = {
  africa: ARK_CONTINENT_ART.africa,
  americas: ARK_CONTINENT_ART.americas,
  asia: ARK_CONTINENT_ART.asia,
  australia: ARK_CONTINENT_ART.australia,
  europe: ARK_CONTINENT_ART.europe,
  science: '/assets/arknova/ico-science.webp',
  rock: ARK_HEX_TERRAIN_ART.rock,
  water: ARK_HEX_TERRAIN_ART.water,
};

export const ARK_ACTION_SHORT_DESC: Record<ArkActionId, { i: string; ii: string }> = {
  cards: {
    i: '推进休息 2 格；牌库抓牌，强度 5 可快拍 1 张展示区牌。声望上限 9。',
    ii: '可从声望范围内拿牌，强度 3 起可快拍 1 张；解锁声望 10–15。',
  },
  build: {
    i: '建造 1 座 ≤ 强度的标准围栏/售货亭/休憩亭/宠物园（2 金/格）。',
    ii: '可建多种不同建筑（总格 ≤ 强度），解锁建造 II 格与爬行馆/大型鸟舍。',
  },
  animals: {
    i: '1/2/3/4/5 强度分别可打出 0/1/1/1/2 只动物（来自手牌）。',
    ii: '1/2/3/4/5 打出 1/1/2/2/2 只，可额外付编号金从展示区打出，强度 5 +1 声望。',
  },
  association: {
    i: '派协会事务员做 1 项：声望 +2（2）/ 友好动物园（3）/ 合作大学（4）/ 保护项目（5）。',
    ii: '可组合多项不同任务总值 ≤ 强度；可捐款、展示区出项目并解锁第 3、4 座友好动物园。',
  },
  sponsors: {
    i: '打出 1 张等级 ≤ 强度的赞助商；或跳过拿取等同强度的金币并推进休息。',
    ii: '总预算为强度 +1 且可多打、可从展示区打牌；跳过拿取 2× 强度金币并推进休息。',
  },
};

export const ICON_META: Record<string, { label: string; bg: string; fg: string; short: string }> = {
  africa: { label: '非洲', bg: '#F4A236', fg: '#3E2204', short: '非' },
  americas: { label: '美洲', bg: '#C6513A', fg: '#FFF', short: '美' },
  asia: { label: '亚洲', bg: '#2F8F5B', fg: '#FFF', short: '亚' },
  australia: { label: '澳洲', bg: '#B46936', fg: '#FFF', short: '澳' },
  europe: { label: '欧洲', bg: '#2C6CB5', fg: '#FFF', short: '欧' },
  bird: { label: '鸟类', bg: '#4E8FB8', fg: '#FFF', short: '鸟' },
  herbivore: { label: '草食', bg: '#578F3E', fg: '#FFF', short: '草' },
  predator: { label: '食肉', bg: '#B53D32', fg: '#FFF', short: '肉' },
  primate: { label: '灵长', bg: '#7A4F2B', fg: '#FFF', short: '灵' },
  reptile: { label: '爬行', bg: '#387A5C', fg: '#FFF', short: '爬' },
  bear: { label: '熊类', bg: '#475569', fg: '#FFF', short: '熊' },
  pet: { label: '宠物', bg: '#C05B8E', fg: '#FFF', short: '宠' },
  science: { label: '科研', bg: '#0E7490', fg: '#FFF', short: '研' },
  rock: { label: '岩石', bg: '#6B6661', fg: '#FFF', short: '岩' },
  water: { label: '水域', bg: '#0284C7', fg: '#FFF', short: '水' },
};

/** Simple UI icons (Astra, reviews/arknova-art-icons). */
export const ARK_ICO = {
  worker: '/assets/arknova/ico-worker.webp',
  xtoken: '/assets/arknova/ico-xtoken.webp',
  conservation: '/assets/arknova/ico-conservation.webp',
  reputation: '/assets/arknova/ico-reputation.webp',
  appeal: '/assets/arknova/ico-appeal.webp',
  money: '/assets/arknova/ico-money.webp',
  card: '/assets/arknova/ico-card.webp',
  upgrade: '/assets/arknova/ico-upgrade.webp',
  break: '/assets/arknova/ico-break.webp',
  projectToken: '/assets/arknova/ico-project-token.webp',
  water: '/assets/arknova/ico-water.webp',
  rock: '/assets/arknova/ico-rock.webp',
  science: '/assets/arknova/ico-science.webp',
  bird: '/assets/arknova/cat-bird.webp',
  herbivore: '/assets/arknova/cat-herbivore.webp',
  predator: '/assets/arknova/cat-predator.webp',
  primate: '/assets/arknova/cat-primate.webp',
  reptile: '/assets/arknova/cat-reptile.webp',
  bear: '/assets/arknova/cat-bear.webp',
  pet: '/assets/arknova/cat-pet.webp',
} as const;

export type ArkIcoName = keyof typeof ARK_ICO;

/** Older pictures to show while a newer icon is missing. */
const ARK_ICO_FALLBACK: Partial<Record<ArkIcoName, string>> = {
  science: ARK_RESEARCH_ART.icon,
};

export const ARK_ICO_LABEL: Record<ArkIcoName, string> = {
  worker: '协会事务员',
  xtoken: 'X 标记',
  conservation: '保护点',
  reputation: '声望',
  appeal: '魅力',
  money: '金币',
  card: '拿 1 张牌',
  upgrade: '升级 1 张行动牌',
  break: '中场休息',
  projectToken: '项目标记',
  water: '水域',
  rock: '岩石',
  science: '科研',
  bird: '鸟类',
  herbivore: '草食',
  predator: '食肉',
  primate: '灵长',
  reptile: '爬行',
  bear: '熊类',
  pet: '宠物',
};

/** One small icon; falls back to a coloured disc with the first character if the image is missing. */
export function ArkIco({
  name,
  size = 16,
  label,
  dim = false,
  className = '',
}: {
  name: ArkIcoName;
  size?: number;
  label?: string;
  dim?: boolean;
  className?: string;
}) {
  // 0 = own icon, 1 = older fallback picture, 2 = lettered disc
  const [stage, setStage] = useState(0);
  const text = label ?? ARK_ICO_LABEL[name];
  const fallbackSrc = ARK_ICO_FALLBACK[name];
  const failed = stage >= 2 || (stage === 1 && !fallbackSrc);
  if (failed) {
    const m = ICON_META[name];
    return (
      <span
        className={`ark-ico ark-ico-fallback ${className}`}
        data-dim={dim || undefined}
        title={text}
        style={{ width: size, height: size, fontSize: Math.max(9, size * 0.55), background: m?.bg ?? '#6b5e4e' }}
      >
        {(m?.short ?? text).slice(0, 1)}
      </span>
    );
  }
  return (
    <img
      src={stage === 1 && fallbackSrc ? fallbackSrc : ARK_ICO[name]}
      alt={text}
      title={text}
      width={size}
      height={size}
      draggable={false}
      onError={() => setStage((n) => n + 1)}
      className={`ark-ico ${className}`}
      data-dim={dim || undefined}
      style={{ width: size, height: size }}
    />
  );
}

const ICO_FOR_TAG: Partial<Record<string, ArkIcoName>> = {
  science: 'science',
  water: 'water',
  rock: 'rock',
  bird: 'bird',
  herbivore: 'herbivore',
  predator: 'predator',
  primate: 'primate',
  reptile: 'reptile',
  bear: 'bear',
  pet: 'pet',
};

/**
 * Card icon: categories, science and terrain show as a picture only; continents show their
 * silhouette as a free-standing icon followed by a small coloured name chip.
 */
export function ArkIconTag({ icon, count = 1, label }: { icon: string; count?: number; label?: string }) {
  const ico = ICO_FOR_TAG[icon];
  const name = label ?? arkIconName(icon);
  if (ico && !label) {
    return (
      <span className="ark-icon-solo" title={count > 1 ? `${name} ×${count}` : name}>
        <ArkIco name={ico} size={20} label={name} />
        {count > 1 && <b className="ark-icon-count">×{count}</b>}
      </span>
    );
  }
  const m = ICON_META[icon] ?? { label: name, bg: '#6B5E4E', fg: '#FFF', short: icon.slice(0, 1) };
  const thumb = ARK_ICON_THUMB_MAP[icon];
  const shape = ARK_PARTNER_ZOO_SHAPE[icon as ArkContinent];
  if (shape) {
    // Continent: the silhouette stands on its own; only the name gets the coloured chip.
    return (
      <span className="ark-icon-cont" title={count > 1 ? `${name} ×${count}` : name}>
        <ArkArtImg srcs={shape} alt="" className="ark-cont-shape" />
        <span className="ark-cont-name" style={{ background: m.bg, color: m.fg }}>
          {label ?? m.label}
        </span>
        {count > 1 && <b className="ark-icon-count">×{count}</b>}
      </span>
    );
  }
  return (
    <span className="ark-icon-pill" style={{ background: m.bg, color: m.fg }} title={count > 1 ? `${name} ×${count}` : name}>
      {thumb && <img src={thumb} alt="" className="ark-icon-thumb" draggable={false} />}
      <span>{label ?? m.label}</span>
      {count > 1 && <b className="ark-icon-count">×{count}</b>}
    </span>
  );
}

const EFFECT_ICO: Partial<Record<string, ArkIcoName>> = {
  money: 'money',
  appeal: 'appeal',
  conservation: 'conservation',
  reputation: 'reputation',
  xtoken: 'xtoken',
  card: 'card',
  worker: 'worker',
  upgrade: 'upgrade',
};

const EFFECT_SHORT: Record<string, (n: number) => string> = {
  enclosure: (n) => `${n}格围栏`,
  clever: (n) => (n > 1 ? `机灵×${n}` : '机灵'),
  kiosk: () => '售货亭',
  special_enclosure: () => '特殊围栏',
  multiplier: () => '倍增',
  partner_zoo: () => '友好园',
  university: () => '大学',
  sponsor_for_money: () => '付费赞助',
};

/** A reward as icon + number (full sentence in the tooltip). */
export function ArkEffect({ k, n, size = 16 }: { k: string; n: number; size?: number }) {
  const ico = EFFECT_ICO[k];
  const full = arkEffectText(k, n);
  if (ico) {
    const showN = k === 'money' || k === 'appeal' || k === 'conservation' || k === 'reputation' || n > 1;
    return (
      <span className="ark-eff" title={full}>
        <ArkIco name={ico} size={size} label={full} />
        {showN && <b>{k === 'money' ? n : `+${n}`}</b>}
      </span>
    );
  }
  return (
    <span className="ark-eff ark-eff-txt" title={full}>
      {EFFECT_SHORT[k]?.(n) ?? full}
    </span>
  );
}

export function ArkCardBack({ width = 18 }: { width?: number }) {
  const height = Math.round(width * 1.4);
  return (
    <img
      src="/assets/arknova/card-back.webp"
      alt="暗牌"
      width={width}
      height={height}
      className="ark-card-back-img"
      style={{ width, height }}
      draggable={false}
    />
  );
}

export function ArkResIcons() {
  return {
    appeal: <Ticket className="w-3.5 h-3.5 text-[#D97706]" />,
    cp: <ShieldCheck className="w-3.5 h-3.5 text-[#15803D]" />,
    rep: <GraduationCap className="w-3.5 h-3.5 text-[#1D4ED8]" />,
    money: <Coins className="w-3.5 h-3.5 text-[#B45309]" />,
    x: <Zap className="w-3.5 h-3.5 text-[#7C3AED]" />,
    coffee: <Coffee className="w-3.5 h-3.5 text-[#9A3412]" />,
    rock: <Mountain className="w-3.5 h-3.5 text-[#57534E]" />,
    water: <Waves className="w-3.5 h-3.5 text-[#0284C7]" />,
    science: <FlaskConical className="w-3.5 h-3.5 text-[#0E7490]" />,
    paw: <PawPrint className="w-3.5 h-3.5 text-[#78350F]" />,
    zoo: <HeartHandshake className="w-3.5 h-3.5 text-[#2E6F40]" />,
    home: <Home className="w-3.5 h-3.5 text-[#8B5A2B]" />,
    star: <Star className="w-3.5 h-3.5 text-[#D97706]" />,
    award: <Award className="w-3.5 h-3.5 text-[#B45309]" />,
    leaf: <Leaf className="w-3.5 h-3.5 text-[#15803D]" />,
    book: <BookOpen className="w-3.5 h-3.5 text-[#4338CA]" />,
    layers: <Layers className="w-3.5 h-3.5 text-[#374151]" />,
    sparkles: <Sparkles className="w-3.5 h-3.5 text-[#D97706]" />,
    compass: <Compass className="w-3.5 h-3.5 text-[#1B3B2B]" />,
    steps: <Footprints className="w-3.5 h-3.5 text-[#78350F]" />,
    scope: <Binoculars className="w-3.5 h-3.5 text-[#2E6F40]" />,
  };
}

export function arkContinentColor(c: ArkContinent): string {
  return ICON_META[c]?.bg ?? '#6B5E4E';
}

export function arkCardTypeLabel(c: ArkCardDef): string {
  if (c.type === 'animal') return '动物';
  if (c.type === 'sponsor') return '赞助商';
  if (c.type === 'project') return c.category === 'base' ? '基础项目' : '保护项目';
  return '终局计分';
}

export function arkBuildingLabel(kind: ArkBuildingKind, size: number): string {
  if (kind === 'enclosure') return `${size} 格围栏`;
  if (kind === 'kiosk') return '售货亭';
  if (kind === 'pavilion') return '休憩亭';
  if (kind === 'petting_zoo') return '宠物园 (3)';
  if (kind === 'reptile_house') return '爬行馆 (5)';
  if (kind === 'aviary') return '大型鸟舍 (5)';
  return `独特建筑 (${size})`;
}

/**
 * Art candidates for a card, best first: its own picture (assets/arknova/cards/),
 * then the shared category picture as a fallback.
 */
export function arkCardArtChain(cardId: string, hi = false): string[] {
  const base =
    cardId === '209' || cardId === '239' ? ARK_RESEARCH_ART.institute : arkCardArtUrl(cardId);
  const out: string[] = [];
  if (hi) out.push(`/assets/arknova/cards/lg/${cardId}.webp`);
  out.push(`/assets/arknova/cards/${cardId}.webp`);
  if (hi) out.push(base.replace('/assets/arknova/', '/assets/arknova/lg/'));
  out.push(base);
  return out;
}

/** <img> that walks down a list of candidate URLs when one fails to load. */
export function ArkArtImg({
  srcs,
  alt,
  lazy = true,
  className,
}: {
  srcs: string[];
  alt: string;
  lazy?: boolean;
  className?: string;
}) {
  const [i, setI] = useState(0);
  const key = srcs.join('|');
  const [seen, setSeen] = useState(key);
  if (seen !== key) {
    setSeen(key);
    setI(0);
  }
  return (
    <img
      src={srcs[Math.min(i, srcs.length - 1)]}
      alt={alt}
      className={className}
      loading={lazy ? 'lazy' : undefined}
      decoding="async"
      draggable={false}
      onError={() => setI((n) => (n < srcs.length - 1 ? n + 1 : n))}
    />
  );
}

const SPECIAL_HOME: Record<'petting_zoo' | 'reptile_house' | 'aviary', string> = {
  petting_zoo: '宠物园',
  reptile_house: '爬行馆',
  aviary: '大型鸟舍',
};

export function ArkCardFace({
  cardId,
  variant = 'hand',
  selected = false,
  playable = false,
  dim = false,
  extraBadge,
  discountText,
  onClick,
}: {
  cardId: string;
  variant?: 'hand' | 'market' | 'peek' | 'mini';
  selected?: boolean;
  playable?: boolean;
  dim?: boolean;
  extraBadge?: string;
  discountText?: string;
  onClick?: () => void;
}) {
  const zoom = useArkZoom();
  const c = arkCard(cardId);

  const tone =
    c.type === 'animal'
      ? 'animal'
      : c.type === 'sponsor'
        ? 'sponsor'
        : c.type === 'project'
          ? 'project'
          : 'endgame';

  const a = c.type === 'animal' ? arkAnimal(cardId) : null;
  const s = c.type === 'sponsor' ? arkSponsor(cardId) : null;
  const p = c.type === 'project' ? arkProject(cardId) : null;

  const costLabel = a ? `${a.cost} 金` : s ? `等级 ${s.level}` : p ? '保护项目' : '终局计分';
  const tags = arkGroupIcons(a ? a.tags : s ? s.tags : []);
  const reqs = arkGroupIcons(a ? a.requirements : s ? s.requirements : []);
  const terrain: Array<[string, number]> = [];
  if (a?.rock) terrain.push(['rock', a.rock]);
  if (a?.water) terrain.push(['water', a.water]);

  const homeLabel = a
    ? a.standardSize !== null
      ? `${a.standardSize} 格围栏`
      : a.specialEnclosures.map((se) => SPECIAL_HOME[se.type]).join('/')
    : null;

  const summary = a
    ? [
        a.abilities.length > 0 ? `能力：${a.abilities.map((ab) => ab.name).join('、')}` : '',
        a.standardSize !== null && a.specialEnclosures.length > 0
          ? `也可住${a.specialEnclosures.map((se) => SPECIAL_HOME[se.type]).join('或')}`
          : '',
      ]
        .filter(Boolean)
        .join('；')
    : s
      ? s.effects.map((e) => e.text).filter(Boolean).join(' ')
      : p
        ? ''
        : arkEndgame(cardId).text;

  const body = (
    <>
      <div className="ark-card-art">
        <ArkArtImg srcs={arkCardArtChain(cardId)} alt={c.name} />
        <span className="ark-card-cost">{costLabel}</span>
        {discountText && <span className="ark-card-discount">{discountText}</span>}
        {extraBadge && <span className="ark-card-badge">{extraBadge}</span>}
        {homeLabel && <span className="ark-card-enc">{homeLabel}</span>}
      </div>
      <div className="ark-card-body">
        <div className="ark-card-head">
          <span className="ark-card-title">{c.name}</span>
        </div>

        {tags.length > 0 && (
          <div className="ark-card-icons" title="这张牌提供的图标">
            {tags.map(([t, n]) => (
              <ArkIconTag key={t} icon={t} count={n} />
            ))}
          </div>
        )}

        {(reqs.length > 0 || terrain.length > 0) && (
          <div className="ark-card-reqs" title="打出条件">
            <span className="ark-card-reqs-lbl">需</span>
            {terrain.map(([t, n]) => (
              <span key={t} className="ark-req-terrain" title={`围栏紧挨 ${n} 个${t === 'rock' ? '岩石' : '水域'}格`}>
                <ArkIco name={t === 'rock' ? 'rock' : 'water'} size={19} />
                {n > 1 && <b className="ark-icon-count">×{n}</b>}
              </span>
            ))}
            {reqs.map(([r, n]) =>
              ARK_ICON_NAMES[r] ? (
                <ArkIconTag key={r} icon={r} count={n} />
              ) : (
                <span key={r} className="ark-req-chip">
                  {arkRequirementChip(c, r, n)}
                </span>
              ),
            )}
          </div>
        )}

        {(a || s) && (
          <div className="ark-card-rewards">
            {(a?.appeal ?? s?.appeal ?? 0) > 0 && <ArkEffect k="appeal" n={a?.appeal ?? s?.appeal ?? 0} size={17} />}
            {(a?.conservation ?? s?.conservation ?? 0) > 0 && (
              <ArkEffect k="conservation" n={a?.conservation ?? s?.conservation ?? 0} size={17} />
            )}
            {(a?.reputation ?? s?.reputation ?? 0) > 0 && (
              <ArkEffect k="reputation" n={a?.reputation ?? s?.reputation ?? 0} size={17} />
            )}
          </div>
        )}

        {p && (
          <div className="ark-proj-slots">
            {p.slots.map((sl) => (
              <span key={sl.position} className="ark-proj-slot-chip">
                {arkProjectSlotShort(p, sl)}
              </span>
            ))}
          </div>
        )}

        {summary && (
          <p className="ark-card-text">
            <ArkRichText text={summary} />
          </p>
        )}
      </div>
    </>
  );

  const zoomBtn = zoom && variant !== 'peek' && (
    <button
      type="button"
      className="ark-card-zoom"
      aria-label={`放大查看【${c.name}】`}
      onClick={(e) => {
        e.stopPropagation();
        zoom(cardId);
      }}
    >
      <Search className="w-3.5 h-3.5" />
    </button>
  );

  const common = {
    className: `ark-card ark-card-${variant}`,
    'data-tone': tone,
    'data-selected': selected || undefined,
    'data-playable': playable || undefined,
    'data-dim': dim || undefined,
  };

  // Clickable cards: a full-size hit button underneath, plus a separate zoom button on top
  // (buttons cannot be nested).
  if (onClick) {
    return (
      <div {...common} data-click>
        <button type="button" className="ark-card-hit" onClick={onClick} aria-label={c.name} />
        {body}
        {zoomBtn}
      </div>
    );
  }
  if (zoom && variant !== 'peek') {
    return (
      <div {...common} data-click>
        <button type="button" className="ark-card-hit" onClick={() => zoom(cardId)} aria-label={`放大查看【${c.name}】`} />
        {body}
        {zoomBtn}
      </div>
    );
  }
  return <div {...common}>{body}</div>;
}

export function arkFormatBuildingDesc(kind: ArkBuildingKind, size: number, sponsorId?: string): string {
  if (sponsorId) return arkCard(sponsorId).name;
  return arkBuildingLabel(kind, size);
}

void ARK_ACTION_NAMES;
void ARK_CONTINENT_NAMES;

/** Player colours for placed pieces (association workers, project markers). */
export const ARK_SEAT_COLORS = ['#C8443A', '#2F6FC6', '#E2A72E', '#7D55B8'] as const;
export const ARK_SEAT_COLOR_NAMES = ['红', '蓝', '黄', '紫'] as const;

function mix(hex: string, t: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) =>
    Math.round(t >= 0 ? c + (255 - c) * t : c * (1 + t)),
  );
  return `rgb(${ch.join(',')})`;
}

/** A small 3D wooden cube in a player's colour. */
export function ArkCube({ seat, size = 18, title }: { seat: number; size?: number; title?: string }) {
  const color = ARK_SEAT_COLORS[seat % ARK_SEAT_COLORS.length];
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" className="ark-cube" role="img" aria-label={title}>
      {title && <title>{title}</title>}
      <polygon points="10,1.5 18.5,5.8 10,10.1 1.5,5.8" fill={mix(color, 0.38)} />
      <polygon points="1.5,5.8 10,10.1 10,18.8 1.5,14.5" fill={color} />
      <polygon points="18.5,5.8 10,10.1 10,18.8 18.5,14.5" fill={mix(color, -0.28)} />
      <path
        d="M1.5,5.8 L10,1.5 L18.5,5.8 L18.5,14.5 L10,18.8 L1.5,14.5 Z M1.5,5.8 L10,10.1 L18.5,5.8 M10,10.1 L10,18.8"
        fill="none"
        stroke="rgba(30,20,10,0.45)"
        strokeWidth="0.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A university's reward as icons (shared by the board and the association picker). */
export function ArkUniReward({ u, size = 17 }: { u: ArkUniversityId; size?: number }) {
  if (u === 'hand') {
    return (
      <span className="ark-uni-rw">
        <ArkIco name="card" size={size} label="手牌上限" />
        <b>5</b>
        <ArkEffect k="reputation" n={1} size={size} />
      </span>
    );
  }
  if (u === 'science2') {
    return (
      <span className="ark-uni-rw">
        <ArkIco name="science" size={size + 1} />
        <ArkIco name="science" size={size + 1} />
      </span>
    );
  }
  return (
    <span className="ark-uni-rw">
      <ArkIco name="science" size={size + 1} />
      <ArkEffect k="reputation" n={2} size={size} />
    </span>
  );
}
