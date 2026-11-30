import { useState } from 'react';
import {
  FOUNDRY_CITY_MAP,
  FOUNDRY_INDUSTRY_META,
  FOUNDRY_MERCHANT_MAP,
  type FoundryCard,
  type FoundryIndustry,
  type FoundryState,
  type FoundryView,
} from '@partygame/shared';

export function foundryViewAsSimState(view: FoundryView, mySeatIndex: number | null): FoundryState {
  return {
    ...(view as unknown as FoundryState),
    drawDeck: [],
    players: view.players.map((p) => ({
      ...p,
      hand: p.seatIndex === mySeatIndex ? view.myHand : [],
      discards: p.seatIndex === mySeatIndex ? view.myDiscards : [],
    })),
  };
}

export const FOUNDRY_SEAT_META = [
  { name: '深红工坊', color: '#B91C1C', bg: '#FEE2E2', ring: 'rgba(185,28,28,0.28)' },
  { name: '普鲁士蓝', color: '#1D4ED8', bg: '#DBEAFE', ring: 'rgba(29,78,216,0.28)' },
  { name: '琥珀金徽', color: '#B45309', bg: '#FEF3C7', ring: 'rgba(180,83,9,0.28)' },
  { name: '墨绿紫荆', color: '#6D28D9', bg: '#EDE9FE', ring: 'rgba(109,40,217,0.28)' },
];

/** Multi-layered crisp Victorian SVG industry emblems used when WebP asset is absent. */
function FallbackIndustrySvg({ industry, size }: { industry: FoundryIndustry; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <defs>
        <linearGradient id={`f-bg-${industry}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFDF7" />
          <stop offset="100%" stopColor={FOUNDRY_INDUSTRY_META[industry].bg} />
        </linearGradient>
      </defs>
      <rect
        x="1.5"
        y="1.5"
        width="29"
        height="29"
        rx="7"
        fill={`url(#f-bg-${industry})`}
        stroke={FOUNDRY_INDUSTRY_META[industry].color}
        strokeWidth="1.8"
      />
      {industry === 'coal' && (
        <g>
          {/* Headgear wheel + dark faceted coal heap */}
          <path d="M9 19L13 8L17 19M13 8V20M10.5 14H15.5" stroke="#57534E" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          <circle cx="13" cy="9" r="3" fill="none" stroke="#292524" strokeWidth="1.5" />
          <path d="M8 24.5L11.5 18L16 19.5L19.5 16.5L24.5 24.5Z" fill="#292524" stroke="#1C1917" strokeWidth="1" />
          <path d="M16 19.5L19.5 16.5L21 21L17 22Z" fill="#57534E" />
        </g>
      )}
      {industry === 'iron' && (
        <g>
          {/* Molten furnace stream + blacksmith anvil */}
          <path d="M7 9H15L14 13H8Z" fill="#7C2D12" />
          <path d="M11 13V17" stroke="#F97316" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="11" cy="17.5" r="2" fill="#FBBF24" />
          <path d="M7 18.5H25L21.5 22H18V24.5H22V26.5H10V24.5H13.5V22H9.5Z" fill="#9A3412" stroke="#431407" strokeWidth="1" />
        </g>
      )}
      {industry === 'brewery' && (
        <g>
          {/* Riveted oak barrel + foamy tankard */}
          <rect x="6" y="8" width="12" height="16" rx="4.5" fill="#92400E" stroke="#451A03" strokeWidth="1.2" />
          <path d="M6.5 13H17.5M6.5 19H17.5" stroke="#FDE68A" strokeWidth="1.5" />
          <rect x="17" y="13" width="8" height="10.5" rx="1.5" fill="#F59E0B" stroke="#78350F" strokeWidth="1.1" />
          <path d="M16.5 13C16.5 10.5 25.5 10.5 25.5 13Z" fill="#FFFBEB" />
          <path d="M25 15.5H27.2V20.5H25" fill="none" stroke="#78350F" strokeWidth="1.3" />
        </g>
      )}
      {industry === 'cotton' && (
        <g>
          {/* Cotton boll clouds + brass loom shuttle */}
          <circle cx="16" cy="11.5" r="4" fill="#FFFFFF" stroke="#0369A1" strokeWidth="1.3" />
          <circle cx="11.5" cy="16" r="4" fill="#F0F9FF" stroke="#0369A1" strokeWidth="1.3" />
          <circle cx="20.5" cy="16" r="4" fill="#E0F2FE" stroke="#0369A1" strokeWidth="1.3" />
          <path d="M7 22.5Q16 19 25 22.5Q16 26 7 22.5Z" fill="#B45309" stroke="#451A03" strokeWidth="1.1" />
          <circle cx="16" cy="22.5" r="1.7" fill="#FEF3C7" />
        </g>
      )}
      {industry === 'goods' && (
        <g>
          {/* Interlocking precision brass & crimson cogwheels */}
          <circle cx="13" cy="17.5" r="5.2" fill="#BE185D" stroke="#831843" strokeWidth="1.2" />
          <circle cx="13" cy="17.5" r="2" fill="#FFF1F2" />
          <path
            d="M13 10.5V12.2M13 22.8V24.5M6 17.5H7.7M18.3 17.5H20M8 12.5L9.3 13.8M16.7 21.2L18 22.5M18 12.5L16.7 13.8M9.3 21.2L8 22.5"
            stroke="#831843"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="21" cy="11.5" r="3.6" fill="#D97706" stroke="#78350F" strokeWidth="1.1" />
          <circle cx="21" cy="11.5" r="1.4" fill="#FFFBEB" />
        </g>
      )}
      {industry === 'pottery' && (
        <g>
          {/* Glazed teal ceramic vase + flared rim */}
          <path
            d="M12.5 7H19.5L18.2 10.2C21.5 12.2 22.2 17.5 19.2 24H12.8C9.8 17.5 10.5 12.2 13.8 10.2Z"
            fill="#0F766E"
            stroke="#134E4A"
            strokeWidth="1.3"
          />
          <path d="M11.5 16.5H20.5" stroke="#99F6E4" strokeWidth="1.4" />
          <path d="M12 19.5H20" stroke="#FDE68A" strokeWidth="1.1" />
        </g>
      )}
    </svg>
  );
}

/** Strong, well-separated colours so industries read apart even at a glance. */
export const FOUNDRY_TOKEN_COLOR: Record<FoundryIndustry, string> = {
  coal: '#3A3430',
  iron: '#D9480F',
  brewery: '#C98A06',
  cotton: '#2F7BC8',
  goods: '#B4236A',
  pottery: '#0E8A7E',
};

/** White silhouette for each industry, drawn in a 24-unit box. */
function IndustryGlyph({ industry, tint }: { industry: FoundryIndustry; tint: string }) {
  switch (industry) {
    case 'coal': // mine cart heaped with coal
      return (
        <g fill="#fff">
          <path d="M7.4 10.3c0-1.4 1.1-2.3 2.3-2.1.5-1 1.4-1.6 2.4-1.5 1.1.1 1.9.8 2.2 1.8 1.2-.1 2.3.8 2.3 1.8z" opacity=".8" />
          <path d="M5.3 10.9h13.4l-1.7 6.1H7z" />
          <circle cx="9" cy="18.4" r="1.4" />
          <circle cx="15" cy="18.4" r="1.4" />
        </g>
      );
    case 'iron': // anvil
      return (
        <g fill="#fff">
          <path d="M4.3 8.2h11.8c.4 1.7 1.9 2.7 4 2.9v1.4c-2.4.1-3.9.8-4.7 2.1H8.9c-.6-1.6-2.1-2.7-4.6-3.2z" />
          <path d="M9.6 15.1h5v1.7h1.9v2.1H7.7v-2.1h1.9z" />
        </g>
      );
    case 'brewery': // barrel
      return (
        <g>
          <path d="M8 4.8h8c1.6 2.1 2.4 4.5 2.4 7.2s-.8 5.1-2.4 7.2H8c-1.6-2.1-2.4-4.5-2.4-7.2S6.4 6.9 8 4.8z" fill="#fff" />
          <path d="M6 9.1h12M6 14.9h12" stroke={tint} strokeWidth="1.5" />
        </g>
      );
    case 'cotton': // spool of thread
      return (
        <g>
          <path d="M6.3 4.8h11.4v2.3H6.3zM6.3 16.9h11.4v2.3H6.3z" fill="#fff" />
          <path d="M8.2 7.1h7.6v9.8H8.2z" fill="#fff" opacity=".85" />
          <path d="M8.2 9.6h7.6M8.2 12h7.6M8.2 14.4h7.6" stroke={tint} strokeWidth=".9" />
        </g>
      );
    case 'goods': // gear
      return (
        <g>
          {[0, 45, 90, 135, 180, 225, 270, 315].map((r) => (
            <rect key={r} x="10.6" y="4.2" width="2.8" height="3.4" rx=".5" fill="#fff" transform={`rotate(${r} 12 12)`} />
          ))}
          <circle cx="12" cy="12" r="5" fill="#fff" />
          <circle cx="12" cy="12" r="1.9" fill={tint} />
        </g>
      );
    case 'pottery': // vase
      return (
        <g>
          <path d="M9.3 4.4h5.4v1.4l-.9 1.4c2.6 1.3 4 3.5 4 6.2 0 2.5-1.2 4.6-2.7 6.1H8.9c-1.5-1.5-2.7-3.6-2.7-6.1 0-2.7 1.4-4.9 4-6.2l-.9-1.4z" fill="#fff" />
          <path d="M6.6 12.8h10.8" stroke={tint} strokeWidth="1.1" />
        </g>
      );
  }
}

/**
 * Industry token: a white silhouette on a disc of the industry's own colour,
 * crisp and easy to tell apart at any size. Very large sizes keep the painted emblem.
 */
export function IndustryIcon({
  industry,
  size = 18,
  className = '',
}: {
  industry: FoundryIndustry;
  size?: number;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);
  const name = FOUNDRY_INDUSTRY_META[industry].name;
  if (size >= 30) {
    if (broken) {
      return (
        <span className={`inline-flex shrink-0 ${className}`} title={name}>
          <FallbackIndustrySvg industry={industry} size={size} />
        </span>
      );
    }
    return (
      <img
        src={`/assets/foundry/ind-${industry}.webp`}
        alt={name}
        title={name}
        width={size}
        height={size}
        draggable={false}
        onError={() => setBroken(true)}
        className={`inline-block shrink-0 rounded-md object-cover select-none ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }
  const tint = FOUNDRY_TOKEN_COLOR[industry];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      role="img"
      aria-label={name}
      className={`foundry-ind-token inline-block shrink-0 ${className}`}
    >
      <title>{name}</title>
      <circle cx="12" cy="12" r="11.3" fill={tint} />
      <circle cx="12" cy="12" r="10.2" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth=".8" />
      <IndustryGlyph industry={industry} tint={tint} />
    </svg>
  );
}

export type FoundryResourceKind = 'coal' | 'iron' | 'beer';

/** Coal and iron as cubes of their own colour, beer as a barrel: flat and crisp. */
export function ResourceIcon({ kind, size = 14 }: { kind: FoundryResourceKind; size?: number }) {
  const label = kind === 'coal' ? '煤' : kind === 'iron' ? '铁' : '啤酒';
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" role="img" aria-label={label} className="inline-block shrink-0">
      <title>{label}</title>
      {kind === 'beer' ? (
        <g>
          <path d="M6 2.5h8c1.5 2.2 2.2 4.7 2.2 7.5s-.7 5.3-2.2 7.5H6C4.5 15.3 3.8 12.8 3.8 10S4.5 4.7 6 2.5z" fill="#C98A06" stroke="#7A4F04" strokeWidth="1.1" />
          <path d="M4.3 6.8h11.4M4.3 13.2h11.4" stroke="#FDE68A" strokeWidth="1.4" />
        </g>
      ) : (
        <g strokeLinejoin="round" strokeWidth="1">
          <path d="M10 2.2 17.4 6v8L10 17.8 2.6 14V6z" fill={kind === 'coal' ? '#2B2724' : '#C2410C'} stroke={kind === 'coal' ? '#0f0d0c' : '#7C2D12'} />
          <path d="M10 2.2 17.4 6 10 9.8 2.6 6z" fill={kind === 'coal' ? '#6B625B' : '#FDBA74'} />
          <path d="M10 9.8v8L2.6 14V6z" fill={kind === 'coal' ? '#443d38' : '#EA580C'} />
        </g>
      )}
    </svg>
  );
}

export function CoalCube({ size = 13 }: { size?: number }) {
  return <ResourceIcon kind="coal" size={size} />;
}

export function IronCube({ size = 13 }: { size?: number }) {
  return <ResourceIcon kind="iron" size={size} />;
}

export function BeerBarrel({ size = 14 }: { size?: number }) {
  return <ResourceIcon kind="beer" size={size} />;
}

const REGION_PALETTE: Record<string, { skyTop: string; skyBot: string; hill: string; river: string; wall: string }> = {
  crimson: { skyTop: '#FDE68A', skyBot: '#FCA5A5', hill: '#7C2D12', river: '#0369A1', wall: '#991B1B' },
  amber: { skyTop: '#FDE68A', skyBot: '#FED7AA', hill: '#78350F', river: '#0F766E', wall: '#B45309' },
  teal: { skyTop: '#CCFBF1', skyBot: '#E0F2FE', hill: '#134E4A', river: '#0284C7', wall: '#0F766E' },
  blue: { skyTop: '#DBEAFE', skyBot: '#FEF3C7', hill: '#1E3A8A', river: '#0369A1', wall: '#1D4ED8' },
  slate: { skyTop: '#E2E8F0', skyBot: '#FDE68A', hill: '#334155', river: '#0EA5E9', wall: '#475569' },
  farm: { skyTop: '#FEF9C3', skyBot: '#DCFCE7', hill: '#3F6212', river: '#0EA5E9', wall: '#854D0E' },
  merchant: { skyTop: '#E0F2FE', skyBot: '#CCFBF1', hill: '#115E59', river: '#0284C7', wall: '#0F766E' },
};

function hashSeed(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * Distinct Victorian architectural landscape fallback per city or merchant port,
 * ensuring every location modal & location card looks rich and recognizable.
 */
function CitySceneFallback({ id, className = '' }: { id: string; className?: string }) {
  const city = FOUNDRY_CITY_MAP.get(id);
  const merchant = FOUNDRY_MERCHANT_MAP.get(id);
  const region = city?.region ?? (merchant ? 'merchant' : 'amber');
  const pal = REGION_PALETTE[region] ?? REGION_PALETTE.amber;
  const seed = hashSeed(id);
  const isMerchant = Boolean(merchant);
  const isFarm = Boolean(city?.isFarm);
  const primaryInd = city?.slots[0]?.[0] ?? 'cotton';
  const sunX = 48 + (seed % 220);

  return (
    <svg
      viewBox="0 0 320 180"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={`block w-full h-full select-none ${className}`}
    >
      <defs>
        <linearGradient id={`sky-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={pal.skyTop} />
          <stop offset="100%" stopColor={pal.skyBot} />
        </linearGradient>
      </defs>
      <rect width="320" height="180" fill={`url(#sky-${id})`} />
      {/* Warm industrial sun */}
      <circle cx={sunX} cy="48" r="24" fill="#FFFBEB" opacity="0.65" />
      <circle cx={sunX} cy="48" r="14" fill="#FEF3C7" opacity="0.9" />

      {/* Rolling Midlands hills */}
      <path d={`M0 120 Q80 ${86 + (seed % 16)} 170 112 T320 105 L320 180 L0 180 Z`} fill={pal.hill} opacity="0.28" />
      <path d={`M0 132 Q110 ${106 + (seed % 12)} 220 124 T320 118 L320 180 L0 180 Z`} fill={pal.hill} opacity="0.45" />

      {/* Foreground canal / port water */}
      <path d="M0 144 Q110 136 220 148 T320 142 L320 180 L0 180 Z" fill={pal.river} opacity="0.72" />
      <path d="M18 156H118M170 162H285" stroke="#E0F2FE" strokeWidth="1.6" strokeLinecap="round" opacity="0.6" />

      {/* Architecture silhouettes keyed to city role / main industry */}
      {isMerchant ? (
        <g>
          {/* Harbor warehouse + crane + arched quay + cargo sail barge */}
          <rect x="34" y="88" width="96" height="54" fill={pal.wall} rx="2" />
          <polygon points="30,88 82,66 134,88" fill="#1E293B" />
          <path d="M52 142V114A10 10 0 0 1 72 114V142Z" fill="#FEF3C7" opacity="0.85" />
          <path d="M90 142V114A10 10 0 0 1 110 114V142Z" fill="#FEF3C7" opacity="0.85" />
          <path d="M196 142V76L238 96M206 142L218 104" stroke="#451A03" strokeWidth="4" fill="none" />
          <path d="M214 148L232 138H288L278 148Z" fill="#78350F" />
          <polygon points="244,138 244,96 276,128" fill="#FFFBEB" stroke="#92400E" strokeWidth="1.2" />
        </g>
      ) : isFarm ? (
        <g>
          {/* Countryside brick brewery barn + stone waterwheel + oak casks */}
          <rect x="64" y="96" width="112" height="48" fill="#92400E" rx="2" />
          <polygon points="56,96 120,66 184,96" fill="#78350F" />
          <rect x="192" y="86" width="38" height="58" fill="#B45309" />
          <polygon points="188,86 211,64 234,86" fill="#451A03" />
          <circle cx="88" cy="126" r="14" fill="none" stroke="#FDE68A" strokeWidth="3" />
          <circle cx="256" cy="134" r="9" fill="#92400E" stroke="#FDE68A" strokeWidth="1.6" />
          <circle cx="278" cy="136" r="9" fill="#78350F" stroke="#FDE68A" strokeWidth="1.6" />
        </g>
      ) : (
        <g>
          {/* Industrial brick mills, tall chimneys & stone viaduct bridge */}
          <rect x="42" y="54" width="12" height="86" fill="#451A03" />
          <rect x="74" y="42" width="13" height="98" fill="#292524" />
          {primaryInd === 'iron' || primaryInd === 'coal' ? (
            <rect x="242" y="48" width="15" height="92" fill="#431407" />
          ) : (
            <rect x="236" y="56" width="12" height="84" fill="#451A03" />
          )}
          {/* Smoke / steam plumes */}
          <ellipse cx="86" cy="34" rx="18" ry="8" fill="#FFFBEB" opacity="0.6" />
          <ellipse cx="52" cy="46" rx="14" ry="7" fill="#FFFBEB" opacity="0.5" />
          <ellipse cx="254" cy="42" rx="18" ry="8" fill="#FFFBEB" opacity="0.55" />
          {/* Main sawtooth-roof Victorian brick factory */}
          <rect x="48" y="98" width="134" height="44" fill={pal.wall} />
          <polygon points="48,98 78,80 78,98 112,80 112,98 148,80 148,98 182,80 182,98" fill="#292524" opacity="0.85" />
          {/* Glowing warm arched factory windows */}
          {[62, 86, 110, 134, 158].map((wx) => (
            <rect key={wx} x={wx} y="108" width="11" height="16" rx="3" fill="#FDE68A" opacity="0.88" />
          ))}
          {/* Right stone viaduct / kiln */}
          <path d="M192 142V112H292V142H272V126A10 10 0 0 0 252 126V142H232V126A10 10 0 0 0 212 126V142Z" fill="#57534E" />
        </g>
      )}
    </svg>
  );
}

/** Shared enlarged city/merchant artwork used by both the City Modal and Location Cards. */
export function CityArt({ id, className = '' }: { id: string; className?: string }) {
  const [broken, setBroken] = useState(false);
  if (broken) return <CitySceneFallback id={id} className={className} />;
  return (
    <img
      src={`/assets/foundry/city-${id}.webp`}
      alt={FOUNDRY_CITY_MAP.get(id)?.name ?? FOUNDRY_MERCHANT_MAP.get(id)?.name ?? id}
      draggable={false}
      onError={() => setBroken(true)}
      className={`block w-full h-full object-cover select-none ${className}`}
    />
  );
}

/** Painted scene for an industry card; a tinted panel with the big icon until the artwork exists. */
function IndustryScene({ industry }: { industry: FoundryIndustry }) {
  const [broken, setBroken] = useState(false);
  const meta = FOUNDRY_INDUSTRY_META[industry];
  if (broken) {
    return (
      <span className="foundry-card-ind-fallback" style={{ background: `linear-gradient(160deg, ${meta.bg}, #e9dcc2)` }}>
        <IndustryIcon industry={industry} size={34} />
      </span>
    );
  }
  return (
    <img src={`/assets/foundry/card-${industry}.webp`} alt="" draggable={false} onError={() => setBroken(true)}
      className="block w-full h-full object-cover select-none" />
  );
}

export function FoundryCardFace({
  card,
  selected,
  highlighted,
  dimmed,
  onClick,
}: {
  card: FoundryCard;
  selected: boolean;
  highlighted: boolean;
  dimmed: boolean;
  onClick: () => void;
}) {
  const city = card.cityId ? FOUNDRY_CITY_MAP.get(card.cityId) : null;
  const isWildLoc = card.kind === 'wild_location';
  const isWildInd = card.kind === 'wild_industry';
  const isLoc = card.kind === 'location';

  if (isLoc && city) {
    return (
      <button
        type="button"
        onClick={onClick}
        data-selected={selected || undefined}
        data-highlighted={highlighted || undefined}
        data-dimmed={dimmed || undefined}
        className="foundry-card foundry-card-loc border-[#C2A87E] bg-[#FAF4E6] text-[#2C241D]"
      >
        <div className="foundry-card-art">
          <CityArt id={city.id} />
          <span className="foundry-card-badge">地点</span>
          <div className="foundry-card-titlebar">
            <strong>{city.name}</strong>
          </div>
        </div>
        <div className="foundry-card-slots">
          {city.slots.map((allowed, slotIdx) => (
            <span key={slotIdx} className="foundry-card-slot-pill">
              {allowed.map((ind) => (
                <IndustryIcon key={ind} industry={ind} size={17} />
              ))}
            </span>
          ))}
        </div>
      </button>
    );
  }

  if (card.kind === 'industry' && card.industries) {
    // Same layout as a location card: a painted scene (two halves for a two-industry card), then the icons.
    return (
      <button
        type="button"
        onClick={onClick}
        data-selected={selected || undefined}
        data-highlighted={highlighted || undefined}
        data-dimmed={dimmed || undefined}
        className="foundry-card foundry-card-loc foundry-card-ind border-[#B69B78] bg-[#FAF4E6] text-[#2C241D]"
      >
        <div className="foundry-card-art">
          <div className="foundry-card-ind-scenes">
            {card.industries.map((ind) => <IndustryScene key={ind} industry={ind} />)}
          </div>
          <span className="foundry-card-badge">工业</span>
          <div className="foundry-card-titlebar">
            <strong>{card.industries.map((ind) => FOUNDRY_INDUSTRY_META[ind].name).join(' / ')}</strong>
          </div>
        </div>
        <div className="foundry-card-slots">
          <span className="foundry-card-slot-pill">
            {card.industries.map((ind) => <IndustryIcon key={ind} industry={ind} size={17} />)}
          </span>
        </div>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      data-selected={selected || undefined}
      data-highlighted={highlighted || undefined}
      data-dimmed={dimmed || undefined}
      className={`foundry-card ${
        isWildLoc
          ? 'border-amber-600 bg-gradient-to-b from-amber-50 to-amber-100 text-amber-950'
          : 'border-teal-700 bg-gradient-to-b from-teal-50 to-teal-100 text-teal-950'
      }`}
    >
      <span className="foundry-card-kicker">{isWildLoc ? '万能地点' : '万能工业'}</span>
      <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true" className="my-auto">
        <circle cx="18" cy="18" r="15" fill="#FFFBEB" stroke={isWildLoc ? '#B45309' : '#0F766E'} strokeWidth="2" />
        <polygon
          points="18,6 21,15 30,18 21,21 18,30 15,21 6,18 15,15"
          fill={isWildLoc ? '#D97706' : '#0F766E'}
        />
        <circle cx="18" cy="18" r="3.5" fill="#FFFBEB" />
      </svg>
      <strong className="foundry-card-title">{isWildLoc ? '任意城市' : '任意工业'}</strong>
      <span className="foundry-card-sub">{isWildLoc ? '免连通直建' : '限己方网络'}</span>
    </button>
  );
}
