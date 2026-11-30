import { useState } from 'react';
import {
  BUILDINGS,
  BUILDING_BY_KIND,
  LANDMARK_BY_ID,
  type BuildingKind,
  type LandmarkId,
  type ValleyCategory,
  type ValleyPlayerState,
} from '@partygame/shared';
import { RuleText, type RuleTerm } from '../RuleText';

export const CATEGORY_STYLE: Record<ValleyCategory, { color: string; light: string; label: string; rule: string }> = {
  field: { color: '#4E9A2E', light: '#E3F2D6', label: '田园', rule: '任何人掷出都开工' },
  shop: { color: '#2F6DB5', light: '#DCE8F7', label: '作坊', rule: '只有自己掷出才开工' },
  food: { color: '#D0453A', light: '#F9DEDB', label: '食肆', rule: '别人掷出时向掷骰者收钱' },
  estate: { color: '#7B4FA8', light: '#EBE0F5', label: '庄园', rule: '自己掷出时向别人收钱' },
};

const BUILDING_EMOJI: Record<BuildingKind, string> = {
  rice: '🌾', ranch: '🐑', bamboo: '🎋', pond: '🐟', tea: '🍵', mine: '⛏️',
  bakery: '🥮', grocery: '🏪', weaver: '🧶', carpenter: '🪚', pickle: '🏺',
  teastall: '🫖', tavern: '🏮', noodle: '🍜', fair: '🎎', pawn: '💰', exchange: '🔄',
};

const LANDMARK_EMOJI: Record<LandmarkId, string> = {
  windmill: '🌬️', arch: '🏮', observatory: '🔭', bell: '🔔',
};

/** Landmark paintings (the arch reuses the lantern-archway painting). */
const LANDMARK_ART: Record<LandmarkId, string> = {
  windmill: '/assets/valley/lm-windmill.jpg',
  arch: '/assets/valley/lm-lantern.jpg',
  observatory: '/assets/valley/lm-observatory.jpg',
  bell: '/assets/valley/lm-bell.jpg',
};

export const LANDMARK_COLOR = '#B7791F';

/** Painting with an emoji fallback while the art is missing. */
function Art({ src, emoji, tint, className, style }: { src: string; emoji: string; tint: string; className?: string; style?: React.CSSProperties }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div
        className={`flex items-center justify-center ${className ?? ''}`}
        style={{ background: `linear-gradient(160deg, ${tint}33, ${tint}88)`, ...style }}
      >
        <span style={{ fontSize: '2.2em' }}>{emoji}</span>
      </div>
    );
  }
  return <img src={src} alt="" draggable={false} onError={() => setFailed(true)} className={`object-cover ${className ?? ''}`} style={style} />;
}

export function BuildingArt({ kind, className, style }: { kind: BuildingKind; className?: string; style?: React.CSSProperties }) {
  const def = BUILDING_BY_KIND[kind];
  return <Art src={`/assets/valley/${kind}.jpg`} emoji={BUILDING_EMOJI[kind]} tint={CATEGORY_STYLE[def.category].color} className={className} style={style} />;
}

export function LandmarkArt({ id, className, style }: { id: LandmarkId; className?: string; style?: React.CSSProperties }) {
  return <Art src={LANDMARK_ART[id]} emoji={LANDMARK_EMOJI[id]} tint={LANDMARK_COLOR} className={className} style={style} />;
}

export function WindmillArt({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <Art src="/assets/valley/windmill.jpg" emoji="🌬️" tint="#6B8E23" className={className} style={style} />;
}

/** Old round coin with a square hole. */
export function CoinIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" className="shrink-0 inline-block align-[-0.15em]" aria-hidden>
      <circle cx="10" cy="10" r="9" fill="#F2C12E" stroke="#8A6A06" strokeWidth="1.4" />
      <circle cx="10" cy="10" r="6.4" fill="none" stroke="#C99A12" strokeWidth="0.9" />
      <rect x="7.6" y="7.6" width="4.8" height="4.8" fill="#FFF8E1" stroke="#8A6A06" strokeWidth="1.1" />
    </svg>
  );
}

export function FameIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" className="shrink-0 inline-block align-[-0.15em]" aria-hidden>
      <path
        d="M10 1.6l2.5 5.3 5.8.7-4.3 4 1.1 5.7L10 14.5l-5.1 2.8 1.1-5.7-4.3-4 5.8-.7z"
        fill="#F59E0B"
        stroke="#92400E"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** 好运签: a little red charm. */
export function LuckIcon({ size = 16, empty }: { size?: number; empty?: boolean }) {
  return (
    <svg width={size * 0.75} height={size} viewBox="0 0 15 20" className="shrink-0 inline-block align-[-0.15em]" aria-hidden>
      <path d="M7.5 0.8c-1.6 0-2.4 1.2-2.4 2.3h4.8c0-1.1-.8-2.3-2.4-2.3z" fill="none" stroke={empty ? '#CDBFAE' : '#7E1220'} strokeWidth="1" />
      <rect
        x="1.5"
        y="3"
        width="12"
        height="16"
        rx="2.5"
        fill={empty ? 'transparent' : '#D7263D'}
        stroke={empty ? '#CDBFAE' : '#7E1220'}
        strokeWidth="1.2"
        strokeDasharray={empty ? '2 1.6' : undefined}
      />
      {!empty && <path d="M4.5 8h6M4.5 11h6M4.5 14h4" stroke="#FBE0E3" strokeWidth="1.1" strokeLinecap="round" />}
    </svg>
  );
}

export function numbersLabel(numbers: number[]): string {
  if (numbers.length > 1 && numbers.every((n, i) => i === 0 || n === numbers[i - 1] + 1)) {
    return `${numbers[0]}–${numbers[numbers.length - 1]}`;
  }
  return numbers.join('·');
}

export function NumberBadge({ numbers, color, size = 13 }: { numbers: number[]; color: string; size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-full font-black text-white tabular-nums leading-none shadow-[0_1px_2px_rgba(0,0,0,0.35)]"
      style={{ background: color, fontSize: size, minWidth: size * 1.55, height: size * 1.55, padding: `0 ${size * 0.35}px`, border: '1.5px solid #fff' }}
    >
      {numbersLabel(numbers)}
    </span>
  );
}

/** Market stall / building card: painting, trigger numbers, price and stack size. */
export function BuildingTile({
  kind,
  width,
  cost,
  count,
  status = 'none',
  compact,
}: {
  kind: BuildingKind;
  width: number;
  cost?: number;
  count?: number;
  status?: 'affordable' | 'dim' | 'none';
  compact?: boolean;
}) {
  const def = BUILDING_BY_KIND[kind];
  const style = CATEGORY_STYLE[def.category];
  const artH = Math.round(width * (compact ? 0.72 : 1));
  return (
    <div
      className="relative rounded-[9px] overflow-hidden bg-[#FFFDF9] transition"
      style={{
        width,
        boxShadow: status === 'affordable' ? `0 0 0 2.5px #F8E27A, 0 2px 6px rgba(0,0,0,0.25)` : '0 1px 3px rgba(0,0,0,0.25)',
        opacity: status === 'dim' ? 0.62 : 1,
      }}
    >
      <BuildingArt kind={kind} className="block w-full" style={{ height: artH }} />
      <span className="absolute left-1 top-1">
        <NumberBadge numbers={def.numbers} color={style.color} size={Math.max(11, Math.round(width * 0.14))} />
      </span>
      {count !== undefined && count > 1 && (
        <span className="absolute right-1 top-1 rounded-full bg-black/55 text-white text-[10px] font-bold leading-4 px-1.5 tabular-nums">
          ×{count}
        </span>
      )}
      <div className="flex items-center gap-1 px-1 h-[20px]" style={{ background: style.color }}>
        <span className="flex-1 min-w-0 truncate text-[11px] font-bold text-white leading-none">{def.name}</span>
        {cost !== undefined && (
          <span className="shrink-0 inline-flex items-center gap-[2px] rounded-full bg-white/95 pl-[2px] pr-1 text-[11px] font-black text-[#2C241D] leading-[15px] tabular-nums">
            <CoinIcon size={12} />
            {cost}
          </span>
        )}
      </div>
    </div>
  );
}

/** A player's buildings grouped by kind, ordered by trigger number. */
export function townGroups(p: ValleyPlayerState): Array<{ kind: BuildingKind; count: number }> {
  return (Object.keys(p.buildings) as BuildingKind[])
    .filter((k) => p.buildings[k] > 0)
    .sort((a, b) => BUILDING_BY_KIND[a].numbers[0] - BUILDING_BY_KIND[b].numbers[0] || a.localeCompare(b))
    .map((kind) => ({ kind, count: p.buildings[kind] }));
}

/** Small town tile used in the player panel. */
export function TownChip({ kind, count, size, lit }: { kind: BuildingKind; count: number; size: number; lit?: boolean }) {
  const def = BUILDING_BY_KIND[kind];
  const style = CATEGORY_STYLE[def.category];
  return (
    <div className={`relative shrink-0 ${lit ? 'animate-town-lit' : ''}`} style={{ width: size }}>
      <div className="rounded-[8px] overflow-hidden" style={{ width: size, height: size, boxShadow: `0 0 0 2px ${style.color}` }}>
        <BuildingArt kind={kind} className="w-full h-full" />
      </div>
      <span className="absolute -left-1 -top-1">
        <NumberBadge numbers={def.numbers} color={style.color} size={10} />
      </span>
      {count > 1 && (
        <span className="absolute -right-1 -bottom-1 rounded-full bg-[#2C241D] text-white text-[10px] font-bold leading-4 px-1 tabular-nums border border-white">
          ×{count}
        </span>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Redesigned pieces: monuments on the skyline, stalls on the street   */
/* ------------------------------------------------------------------ */

/** One of my landmarks as an arch-topped monument in a gold frame; unbuilt ones are greyed with their price. */
export function MonumentTile({
  id,
  width,
  built,
  order,
  status = 'none',
  compact,
  danger,
}: {
  id: LandmarkId;
  width: number;
  built: boolean;
  /** 1–4, shown on the seal. */
  order: number;
  status?: 'affordable' | 'dim' | 'none';
  compact?: boolean;
  /** Building this one wins the game. */
  danger?: boolean;
}) {
  const def = LANDMARK_BY_ID[id];
  const h = Math.round(width * (compact ? 0.92 : 1.2));
  const arch = `${width / 2}px ${width / 2}px 8px 8px`;
  return (
    <div className="relative pt-2.5" style={{ width }}>
      <div
        className={`relative p-[2.5px] ${danger ? 'animate-danger-glow' : status === 'affordable' ? 'animate-monument-glow' : ''}`}
        style={{
          borderRadius: arch,
          background: built
            ? 'linear-gradient(160deg, #FFF3B0 0%, #E9BE2A 35%, #A87A12 70%, #F7DC6F 100%)'
            : 'linear-gradient(160deg, #E7DFD1 0%, #B9AD9C 60%, #D8CEBE 100%)',
          boxShadow: built ? '0 3px 8px rgba(60,30,0,0.35)' : '0 2px 5px rgba(60,30,0,0.2)',
        }}
      >
        <div className="relative overflow-hidden" style={{ borderRadius: arch, height: h }}>
          <LandmarkArt
            id={id}
            className="absolute inset-0 w-full h-full transition"
            style={built ? undefined : { filter: status === 'affordable' ? 'saturate(0.7)' : 'grayscale(0.85) brightness(0.92)' }}
          />
          <div className="absolute inset-x-0 bottom-0 pt-4 pb-1 px-1 bg-gradient-to-t from-[#2A1606]/85 via-[#2A1606]/55 to-transparent flex flex-col items-center">
            <span className="text-[12px] font-black text-[#FFE7A3] leading-none tracking-wider drop-shadow whitespace-nowrap">{def.name}</span>
            {built ? (
              <span className="mt-1 rounded-full bg-[#3F7A1F] px-1.5 text-[10px] font-black text-white leading-[15px]">已建成</span>
            ) : (
              <span className="mt-1 inline-flex items-center gap-[2px] rounded-full bg-white/95 pl-[2px] pr-1.5 text-[11px] font-black text-[#2C241D] leading-[15px] tabular-nums">
                <CoinIcon size={12} />
                {def.cost}
              </span>
            )}
          </div>
        </div>
      </div>
      {danger && (
        <span className="absolute -right-1 top-6 z-[2] rotate-12 rounded-md bg-[#B91C1C] px-1 text-[10px] font-black text-white leading-4 shadow animate-matchpoint">
          决胜
        </span>
      )}
      <span
        className="absolute left-1/2 top-0 -translate-x-1/2 flex items-center justify-center rounded-full text-white font-black tabular-nums shadow-md"
        style={{
          width: 26,
          height: 26,
          background: built ? 'radial-gradient(circle at 35% 30%, #E0574B, #9E1F18)' : 'radial-gradient(circle at 35% 30%, #A89A8A, #786B5D)',
          border: '2px solid #FFE7A3',
          fontSize: 13,
        }}
      >
        {built ? '✓' : order}
      </span>
    </div>
  );
}

/** Market stall: striped awning in the category color over the painting, wooden name board. */
export function StallTile({
  kind,
  width,
  cost,
  count,
  status = 'none',
  artRatio = 0.82,
  soldOut,
  lit,
}: {
  kind: BuildingKind;
  width: number;
  cost: number;
  count: number;
  status?: 'affordable' | 'dim' | 'none';
  artRatio?: number;
  soldOut?: boolean;
  /** The dice just landed on one of this building's numbers. */
  lit?: boolean;
}) {
  const def = BUILDING_BY_KIND[kind];
  const style = CATEGORY_STYLE[def.category];
  return (
    <div
      className={`relative transition ${lit ? 'animate-stall-lit z-[2]' : ''}`}
      style={{ width, opacity: lit ? 1 : status === 'dim' ? 0.6 : 1 }}
    >
      {lit && <Sparkles />}
      {/* Awning */}
      <div
        className="relative z-[1] h-[11px] rounded-t-[6px] mx-[-2px]"
        style={{
          background: `repeating-linear-gradient(90deg, ${style.color} 0 9px, #FFF8EC 9px 18px)`,
          boxShadow: '0 2px 3px rgba(0,0,0,0.25)',
          WebkitMaskImage: 'radial-gradient(circle 4.5px at 4.5px 11px, transparent 98%, #000 100%)',
          WebkitMaskSize: '9px 100%',
          maskImage: 'radial-gradient(circle 4.5px at 4.5px 11px, transparent 98%, #000 100%)',
          maskSize: '9px 100%',
        }}
      />
      <div
        className="relative overflow-hidden rounded-b-[8px] -mt-[3px]"
        style={{
          boxShadow: lit
            ? '0 0 0 3px #FFD54A, 0 0 16px 5px rgba(255, 196, 40, 0.85)'
            : status === 'affordable'
              ? `0 0 0 2.5px #F8E27A, 0 3px 8px rgba(0,0,0,0.35)`
              : '0 2px 5px rgba(0,0,0,0.3)',
          transition: 'box-shadow 0.25s',
        }}
      >
        {artRatio > 0 ? (
          <BuildingArt kind={kind} className="block w-full" style={{ height: Math.round(width * artRatio) }} />
        ) : (
          // Short screens: no picture, just a tinted strip carrying the numbers.
          <div className="w-full h-[24px]" style={{ background: style.light }} />
        )}
        {lit && <span className="pointer-events-none absolute inset-0 z-[1] animate-stall-shine" />}
        {/* Corner row: trigger number on the left, stock on the right, on one baseline */}
        <span className={`absolute inset-x-1 z-[2] flex items-center justify-between ${artRatio > 0 ? 'top-1' : 'top-[3px]'}`}>
          <span className={`shrink-0 ${lit ? 'animate-badge-pulse' : ''}`}>
            <NumberBadge numbers={def.numbers} color={style.color} size={Math.max(11, Math.round(width * 0.14))} />
          </span>
          {count > 0 && (
            <span
              className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-black/55 text-white text-[10px] font-bold px-1.5 tabular-nums border-[1.5px] border-transparent"
              style={{ height: Math.max(11, Math.round(width * 0.14)) * 1.55 }}
            >
              余{count}
            </span>
          )}
        </span>
        {soldOut && (
          <span className="absolute inset-0 flex items-center justify-center bg-black/35">
            <span className="-rotate-12 rounded-md border-2 border-white/90 px-1.5 text-[13px] font-black text-white tracking-widest">售罄</span>
          </span>
        )}
        <div className={`flex items-center px-1 h-[20px] bg-[#5B3A22] ${width < 82 ? 'gap-0.5' : 'gap-1'}`} style={{ borderTop: `2px solid ${style.color}` }}>
          <span className={`flex-1 min-w-0 truncate font-bold text-[#FFF3DD] leading-none ${width < 82 ? 'text-[10px] tracking-tight' : 'text-[11px]'}`}>{def.name}</span>
          <span className="shrink-0 inline-flex items-center gap-[1px] rounded-full bg-[#FFF8EC] pl-[1px] pr-[3px] text-[11px] font-black text-[#2C241D] leading-[15px] tabular-nums">
            <CoinIcon size={width < 82 ? 10 : 12} />
            {cost}
          </span>
        </div>
      </div>
    </div>
  );
}

/** Tiny square of a building for the number street. */
export function MiniBuilding({ kind, count, size }: { kind: BuildingKind; count: number; size: number }) {
  const def = BUILDING_BY_KIND[kind];
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      <span className="block w-full h-full rounded-[5px] overflow-hidden" style={{ boxShadow: `0 0 0 1.5px ${CATEGORY_STYLE[def.category].color}` }}>
        <BuildingArt kind={kind} className="w-full h-full" />
      </span>
      {count > 1 && (
        <span className="absolute -right-1 -bottom-1 rounded-full bg-[#2C241D] text-white text-[9px] font-bold leading-[13px] px-[3px] tabular-nums border border-white">
          {count}
        </span>
      )}
    </span>
  );
}

/** A burst of little gold stars around a card that just activated. */
export function Sparkles() {
  const rays = [
    { x: -30, y: -26, d: 0 },
    { x: 30, y: -28, d: 60 },
    { x: -36, y: 6, d: 120 },
    { x: 36, y: 4, d: 30 },
    { x: -16, y: -40, d: 90 },
    { x: 18, y: -42, d: 150 },
  ];
  return (
    <span className="pointer-events-none absolute left-1/2 top-[40%] z-[3]" aria-hidden>
      {rays.map((r, i) => (
        <span
          key={i}
          className="absolute animate-sparkle text-[#FFD54A] drop-shadow-[0_0_3px_rgba(255,200,40,0.9)]"
          style={{ '--sx': `${r.x}px`, '--sy': `${r.y}px`, animationDelay: `${r.d}ms`, fontSize: i % 2 ? 11 : 15 } as React.CSSProperties}
        >
          ✦
        </span>
      ))}
    </span>
  );
}

/** Words in building / landmark text that get an icon or their category colour (RuleText). */
export const VALLEY_TERMS: readonly RuleTerm[] = [
  { match: /\d+金/, icon: <CoinIcon />, bg: '#fdf3cf', fg: '#7a5a04', label: (w) => w.replace('金', '') },
  { match: /掷出\s?\d+(?:–\d+)?/, bg: '#2c241d', fg: '#fbecc8' },
  ...(Object.keys(CATEGORY_STYLE) as ValleyCategory[]).map((c): RuleTerm => ({
    match: [CATEGORY_STYLE[c].label, ...BUILDINGS.filter((b) => b.category === c).map((b) => b.name)],
    bg: CATEGORY_STYLE[c].light,
    fg: CATEGORY_STYLE[c].color,
  })),
];

/** Rule text with amounts as coin + number, dice rolls and building names marked. */
export function CoinText({ text }: { text: string; size?: number }) {
  return <RuleText text={text} terms={VALLEY_TERMS} />;
}
