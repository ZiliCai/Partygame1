import type React from 'react';
import {
  sceneOf,
  GEM_COLORS,
  GEM_META,
  GEM_TOKEN_RE,
  TIER_NAMES,
  type CardTier,
  type GemCard,
  type GemPatron,
  type TokenColor,
} from '@partygame/shared';
import { MarkedLog, type LogName } from '../LogText';

/**
 * Flat, quiet visual language:
 * - each gem color has a familiar cut silhouette (round brilliant, classic diamond, emerald cut,
 *   teardrop, hexagon) and gold is a coin; all six fill their box about equally so none looks
 *   smaller, and counts are written inside the shape,
 * - card bonuses (permanent discounts) are small card shapes,
 * - cards are like postcards: a painting and the cost.
 */

/* ------------------------------------------------------------------ */
/* Gems                                                                */
/* ------------------------------------------------------------------ */

interface GemOutline {
  outline: string;
  /** Faint facet lines. */
  facets: string;
  /** Darker facets (the side turned away from the light). */
  shade: string;
  textSize: number;
  /** Vertical center for the count (where the shape is widest). */
  ty: number;
}

/** Outlines in a 40×40 box. */
const GEM_SHAPES: Record<TokenColor, GemOutline> = {
  // Red: round brilliant, seen from above
  ruby: {
    outline: 'M20 1.5 A18.5 18.5 0 1 1 19.99 1.5 Z',
    facets:
      'M16 10.5 L24 10.5 L29.5 16 L29.5 24 L24 29.5 L16 29.5 L10.5 24 L10.5 16 Z M16 10.5 L13 3 M24 10.5 L27 3 M29.5 16 L37 13 M29.5 24 L37 27 M24 29.5 L27 37 M16 29.5 L13 37 M10.5 24 L3 27 M10.5 16 L3 13',
    shade: 'M38.5 20 A18.5 18.5 0 0 1 1.5 20 L10.5 24 L16 29.5 L24 29.5 L29.5 24 Z',
    textSize: 24,
    ty: 20,
  },
  // White: the classic diamond (flat crown, pointed pavilion)
  amber: {
    outline: 'M9 3 L31 3 L39.5 14.5 L20 38.5 L0.5 14.5 Z',
    facets: 'M0.5 14.5 L39.5 14.5 M9 3 L14 14.5 L20 3 L26 14.5 L31 3 M14 14.5 L20 38.5 L26 14.5',
    shade: 'M20 14.5 L39.5 14.5 L20 38.5 Z M26 14.5 L31 3 L39.5 14.5 Z',
    textSize: 23,
    ty: 16.5,
  },
  // Green: emerald cut (step-cut rectangle with clipped corners)
  jade: {
    outline: 'M9 2 L31 2 L37 8 L37 32 L31 38 L9 38 L3 32 L3 8 Z',
    facets:
      'M12.5 8.5 L27.5 8.5 L30.5 11.5 L30.5 28.5 L27.5 31.5 L12.5 31.5 L9.5 28.5 L9.5 11.5 Z M9 2 L12.5 8.5 M31 2 L27.5 8.5 M37 32 L30.5 28.5 M3 32 L9.5 28.5',
    shade: 'M37 8 L37 32 L31 38 L9 38 L3 32 L9.5 28.5 L12.5 31.5 L27.5 31.5 L30.5 28.5 L30.5 11.5 Z',
    textSize: 24,
    ty: 20,
  },
  // Blue: teardrop / pear
  sapphire: {
    outline: 'M20 0.5 C25.5 8.5 38 17 38 26 C38 34 30 39.5 20 39.5 C10 39.5 2 34 2 26 C2 17 14.5 8.5 20 0.5 Z',
    facets:
      'M20 10 C23.5 15 30 19.5 30 25.5 C30 30.5 25.5 33 20 33 C14.5 33 10 30.5 10 25.5 C10 19.5 16.5 15 20 10 Z M20 0.5 L20 10 M2 26 L10 25.5 M38 26 L30 25.5 M20 39.5 L20 33',
    shade: 'M20 39.5 C30 39.5 38 34 38 26 L30 25.5 C30 30.5 25.5 33 20 33 Z',
    textSize: 23,
    ty: 25,
  },
  // Black: hexagonal cut
  amethyst: {
    outline: 'M20 0.5 L37.5 10.5 L37.5 29.5 L20 39.5 L2.5 29.5 L2.5 10.5 Z',
    facets:
      'M20 9.5 L29.5 15 L29.5 25 L20 30.5 L10.5 25 L10.5 15 Z M20 0.5 L20 9.5 M37.5 10.5 L29.5 15 M37.5 29.5 L29.5 25 M20 39.5 L20 30.5 M2.5 29.5 L10.5 25 M2.5 10.5 L10.5 15',
    shade: 'M37.5 29.5 L20 39.5 L2.5 29.5 L10.5 25 L20 30.5 L29.5 25 Z',
    textSize: 24,
    ty: 20,
  },
  // Gold coin
  gold: {
    outline: 'M20 1.5 A18.5 18.5 0 1 1 19.99 1.5 Z',
    facets: 'M20 6 A14 14 0 1 1 19.99 6 Z',
    shade: '',
    textSize: 23,
    ty: 20,
  },
};

interface GemShapeProps {
  color: TokenColor;
  size?: number;
  /** Count written inside the shape. */
  n?: number;
  /** Pale version (nothing held). */
  muted?: boolean;
  /** White outline so it reads on top of photos. */
  outlined?: boolean;
  /** Selection ring color. */
  ring?: string;
  /** Larger digit (costs on cards, where the shape itself is small). */
  bigDigit?: boolean;
}

/** A gem drawn with its real cut outline, optionally with a count inside. */
export function GemShape({ color, size = 18, n, muted, outlined, ring, bigDigit }: GemShapeProps) {
  const m = GEM_META[color];
  const shape = GEM_SHAPES[color];
  const fill = muted ? m.light : m.hex;
  // Light gems (white, gold) carry a dark number with a white rim; the others a white number
  const lightGem = m.ink !== '#FFFFFF';
  return (
    <svg width={size} height={size} viewBox={outlined || ring ? '-3 -3 46 46' : '-0.5 -0.5 41 41'} className="shrink-0 overflow-visible" aria-hidden>
      {ring && <path d={shape.outline} fill="none" stroke={ring} strokeWidth="9" strokeLinejoin="round" />}
      {/* On paintings: a faint dark edge outside the white rim keeps light gems visible on light art */}
      {outlined && !ring && (
        <path d={shape.outline} fill="none" stroke="rgba(0,0,0,0.35)" strokeWidth="8.5" strokeLinejoin="round" />
      )}
      {(outlined || ring) && (
        <path d={shape.outline} fill="none" stroke="#FFFFFF" strokeWidth={ring ? 5 : 6} strokeLinejoin="round" />
      )}
      <path
        d={shape.outline}
        fill={fill}
        stroke={m.dark}
        strokeOpacity={muted ? 0.35 : 0.9}
        strokeWidth={muted ? 1.5 : 2.2}
        strokeLinejoin="round"
      />
      {!muted && shape.shade && <path d={shape.shade} fill={color === 'amber' ? '#1F2A3A' : m.dark} fillOpacity={color === 'amber' ? 0.16 : 0.28} />}
      {!muted && (
        <path
          d={shape.facets}
          fill="none"
          stroke={m.ink === '#FFFFFF' ? '#FFFFFF' : m.dark}
          strokeOpacity={n === undefined ? 0.4 : 0.22}
          strokeWidth="1.3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
      {n !== undefined && (
        <text
          x="20"
          y={shape.ty}
          dy="0.35em"
          textAnchor="middle"
          fontSize={bigDigit ? 25 : shape.textSize}
          fontWeight="800"
          fill={muted ? m.dark : lightGem ? m.ink : '#FFFFFF'}
          stroke={muted ? 'none' : lightGem ? '#FFFFFF' : m.dark}
          strokeWidth={bigDigit ? 4 : 4}
          strokeLinejoin="round"
          paintOrder="stroke"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {n}
        </text>
      )}
    </svg>
  );
}

/** A gem icon sized and aligned to sit inside a line of text. */
export function InlineGem({ color, size = 15 }: { color: TokenColor; size?: number }) {
  return (
    <span className="inline-flex align-middle -mt-[2px] mx-[1px]" role="img" aria-label={GEM_META[color].name}>
      <GemShape color={color} size={size} />
    </span>
  );
}

/** Text in which `[gem:<color>]` markers are drawn as gem icons. */
/** Text with gem tokens drawn as gems; player names are marked like every other game log when `names` is given. */
export function GemText({ text, size = 15, names }: { text: string; size?: number; names?: readonly LogName[] }) {
  const plain = (t: string, k: number) => (names ? <MarkedLog key={`t${k}`} text={t} names={names} /> : t);
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(GEM_TOKEN_RE)) {
    if (match.index! > last) parts.push(plain(text.slice(last, match.index), last));
    parts.push(<InlineGem key={match.index} color={match[1] as TokenColor} size={size} />);
    last = match.index! + match[0].length;
  }
  if (last < text.length) parts.push(plain(text.slice(last), last));
  return <>{parts}</>;
}

/** Just the gem, no number. */
export function GemIcon({ color, size = 16, outlined }: { color: TokenColor; size?: number; outlined?: boolean }) {
  return <GemShape color={color} size={size} outlined={outlined} />;
}

/** A gem with its count inside (players' hands, costs). */
export function GemCount({
  color,
  n,
  size = 18,
  muted,
}: {
  color: TokenColor;
  n: number;
  size?: number;
  muted?: boolean;
}) {
  return <GemShape color={color} n={n} size={size} muted={muted} />;
}

/** Bank / hand token: a larger gem with the count, selectable. */
export function TokenChip({
  color,
  count,
  size = 36,
  dim,
  selected,
  pulseKey,
  outlined,
}: {
  color: TokenColor;
  count: number;
  size?: number;
  dim?: boolean;
  selected?: number;
  pulseKey?: string | number;
  /** Light rim, for tokens lying on the dark table. */
  outlined?: boolean;
}) {
  return (
    <span
      key={pulseKey}
      className={`relative inline-flex items-center justify-center shrink-0 ${pulseKey ? 'animate-token-pop' : ''}`}
      style={{ width: size, height: size }}
    >
      <GemShape color={color} n={count} size={size} muted={dim} outlined={outlined} ring={selected ? '#2C241D' : undefined} />
      {selected ? (
        <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#2C241D] text-white text-[10px] font-bold leading-[18px] text-center">
          +{selected}
        </span>
      ) : null}
    </span>
  );
}

/** Small gem with a number: card costs. */
export function CostPip({ color, n, size = 16 }: { color: TokenColor; n: number; size?: number }) {
  return <GemShape color={color} n={n} size={size} bigDigit outlined />;
}

/** Card-shaped badge: how many cards of this color you own (= permanent discount). */
export function BonusPip({ color, n, size = 16, muted }: { color: TokenColor; n: number; size?: number; muted?: boolean }) {
  const m = GEM_META[color];
  const faded = muted ?? n === 0;
  return (
    <span
      className="inline-flex items-center justify-center rounded-[3px] font-bold tabular-nums shrink-0"
      style={{
        width: Math.round(size * 0.78),
        height: size,
        fontSize: Math.round(size * 0.6),
        background: faded ? 'transparent' : m.hex,
        color: faded ? m.dark : m.ink,
        boxShadow: faded ? `inset 0 0 0 1px ${m.dark}66` : `inset 0 0 0 1px ${m.dark}55`,
      }}
    >
      {n}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Cards                                                               */
/* ------------------------------------------------------------------ */

/** Card height / width. */
export const CARD_RATIO = 1.32;

interface CardFaceProps {
  card: GemCard;
  width: number;
  /** Highlight state for the viewing player. */
  status?: 'affordable' | 'none';
  selected?: boolean;
  dealKey?: string;
}

/** A card like a postcard: photo, points, bonus color, name and cost. */
export function CardFace({ card, width, status = 'none', selected, dealKey }: CardFaceProps) {
  const m = GEM_META[card.bonus];
  const scene = sceneOf(card);
  const h = width * CARD_RATIO;
  const costs = GEM_COLORS.filter((c) => (card.cost[c] ?? 0) > 0);
  const frame = Math.max(2, Math.round(width * 0.035));
  // Costs: a 2×2 block in the bottom-left corner, filled from the bottom row up
  const gap = 1;
  const pip = Math.max(12, Math.round(width * 0.3));
  return (
    <div
      key={dealKey}
      className={`relative overflow-hidden rounded-[6px] select-none ${dealKey ? 'animate-card-deal' : ''}`}
      style={{
        width,
        height: h,
        background: '#FBF8F2',
        boxShadow: selected
          ? `0 0 0 2px #2C241D`
          : status === 'affordable'
            ? `0 0 0 2px #169B54`
            : '0 1px 2px rgba(40,25,10,0.25)',
        transform: selected ? 'translateY(-2px)' : undefined,
        transition: 'transform 0.15s, box-shadow 0.15s',
      }}
    >
      {/* Painting fills the card inside a thin card-stock frame */}
      <div className="absolute overflow-hidden rounded-[3px]" style={{ inset: frame, background: m.light }}>
        <img
          src={`/assets/gems/scenes-v2/${scene.image}.jpg`}
          alt={scene.name}
          draggable={false}
          className="absolute inset-0 w-full h-full object-cover"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
        {card.points > 0 && (
          <span
            className="absolute font-black leading-none"
            style={{
              left: Math.round(width * 0.06),
              top: Math.round(width * 0.03),
              fontSize: Math.round(width * 0.3),
              color: 'transparent',
              WebkitTextStroke: `${Math.max(1.2, width * 0.022)}px #FFFFFF`,
              filter: 'drop-shadow(0 0 1.5px rgba(0,0,0,0.6))',
            }}
          >
            {card.points}
          </span>
        )}
        <span className="absolute leading-none" style={{ right: Math.round(width * 0.025), top: Math.round(width * 0.025) }}>
          <GemIcon color={card.bonus} size={Math.round(width * 0.23)} outlined />
        </span>
        <div
          className="absolute flex flex-wrap-reverse"
          style={{ left: 1, bottom: 1, width: pip * 2 + gap, gap }}
        >
          {costs.map((c) => (
            <CostPip key={c} color={c} n={card.cost[c]!} size={pip} />
          ))}
        </div>
      </div>
    </div>
  );
}

const TIER_BACK: Record<CardTier, string> = { 1: '#7E927A', 2: '#A88462', 3: '#5F6585' };

/** Card back: a flat colored card with the tier name. */
export function CardBack({
  tier,
  width,
  height,
  count,
}: {
  tier: CardTier;
  width: number;
  /** Defaults to the card ratio; deck piles pass a card height with a narrower width. */
  height?: number;
  count?: number;
}) {
  return (
    <div
      className="gem-back relative rounded-[6px] flex flex-col items-center justify-center gap-0.5 select-none"
      style={{
        width,
        height: height ?? width * CARD_RATIO,
        background: TIER_BACK[tier],
        boxShadow: count ? `0 2px 0 rgba(0,0,0,0.18), 0 4px 0 rgba(0,0,0,0.1)` : undefined,
      }}
    >
      <span className="absolute inset-[4px] rounded-[3px] border border-white/40 pointer-events-none" />
      <span
        className="text-white leading-none whitespace-nowrap"
        style={{ fontSize: Math.max(8, Math.min(13, Math.floor((width - 12) / 3.2))) }}
      >
        {TIER_NAMES[tier]}
      </span>
      {count !== undefined && <span className="text-[10px] text-white/75 tabular-nums">{count}</span>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Patrons                                                             */
/* ------------------------------------------------------------------ */

/** Patron card, in the same postcard style as the market cards: portrait, points, requirements. */
export function PatronTile({ patron, width }: { patron: GemPatron; width: number }) {
  const reqs = GEM_COLORS.filter((c) => (patron.requires[c] ?? 0) > 0);
  const frame = Math.max(2, Math.round(width * 0.035));
  const pip = Math.max(12, Math.min(18, Math.floor((width - frame * 2 - 2 * 2) / 3)));
  const rowH = pip + frame * 2 + 2;
  const photo = width - frame * 2;
  const h = frame + photo + rowH;
  return (
    <div
      className="relative overflow-hidden rounded-[6px] bg-[#FBF8F2] shrink-0 select-none"
      style={{ width, height: h, boxShadow: '0 1px 2px rgba(40,25,10,0.25)' }}
      title={`${patron.name}：${patron.quote}`}
    >
      <div
        className="absolute overflow-hidden rounded-[3px] bg-[#E8E1D4]"
        style={{ left: frame, top: frame, width: photo, height: photo }}
      >
        <img
          src={`/assets/gems/patron-${patron.portrait}.jpg`}
          alt={patron.name}
          draggable={false}
          className="absolute inset-0 w-full h-full object-cover"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
        <span
          className="absolute font-black leading-none"
          style={{
            left: Math.round(width * 0.06),
            top: Math.round(width * 0.03),
            fontSize: Math.round(width * 0.3),
            color: 'transparent',
            WebkitTextStroke: `${Math.max(1.2, width * 0.022)}px #FFFFFF`,
            filter: 'drop-shadow(0 0 1.5px rgba(0,0,0,0.55))',
          }}
        >
          {patron.points}
        </span>
      </div>
      {/* Needed card colors */}
      <div
        className="absolute inset-x-0 bottom-0 flex items-center"
        style={{ height: rowH, paddingLeft: frame + 1, paddingRight: frame, gap: 2 }}
      >
        {reqs.map((c) => (
          <BonusPip key={c} color={c} n={patron.requires[c]!} size={pip} muted={false} />
        ))}
      </div>
    </div>
  );
}
