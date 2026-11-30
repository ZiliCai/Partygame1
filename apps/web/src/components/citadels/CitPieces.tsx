import { useState } from 'react';
import {
  CIT_CHARACTERS,
  CIT_COLOR_META,
  CIT_COLORS,
  citDistrict,
  type CitBuiltDistrict,
  type CitCharId,
  type CitColor,
} from '@partygame/shared';
import { RuleText, type RuleTerm } from '../RuleText';

function ArtOrSvg({
  src,
  alt,
  size,
  fallback,
}: {
  src: string;
  alt: string;
  size: number;
  fallback: React.ReactNode;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return <>{fallback}</>;
  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      draggable={false}
      onError={() => setFailed(true)}
      style={{ width: size, height: size, objectFit: 'contain', display: 'inline-block' }}
    />
  );
}

export function CitCrownIcon({ size = 18 }: { size?: number }) {
  return (
    <ArtOrSvg
      src="/assets/citadels/icon-crown.webp"
      alt="皇冠"
      size={size}
      fallback={
        <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
          <path
            d="M6 26L9 11l6 6 3-9 3 9 6-6 3 15z"
            fill="#eab64d"
            stroke="#8a5a10"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M9 22.5h18" stroke="#fff3c4" strokeWidth="2" strokeLinecap="round" />
        </svg>
      }
    />
  );
}

export function CitCoinIcon({ size = 16 }: { size?: number }) {
  return (
    <ArtOrSvg
      src="/assets/citadels/icon-coin.webp"
      alt="金币"
      size={size}
      fallback={
        <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
          <circle cx="16" cy="17" r="12" fill="rgba(0,0,0,0.18)" />
          <circle cx="16" cy="15.5" r="12" fill="#eab64d" stroke="#966110" strokeWidth="2" />
          <circle cx="16" cy="15.5" r="7.5" fill="none" stroke="#fff2bd" strokeWidth="1.4" />
        </svg>
      }
    />
  );
}

/** Square character portrait (top of the art), with a numbered fallback. */
export function CitCharThumb({ charId, size = 34, className = '' }: { charId: CitCharId; size?: number; className?: string }) {
  const [failed, setFailed] = useState(false);
  const meta = CIT_CHARACTERS[charId];
  const color = meta.taxColor ? CIT_COLOR_META[meta.taxColor].hex : '#5B4636';
  if (failed) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-lg font-black text-white cit-serif shrink-0 ${className}`}
        style={{ width: size, height: size, background: color, fontSize: Math.max(12, size * 0.45) }}
      >
        {charId}
      </span>
    );
  }
  return (
    <img
      src={meta.art}
      alt={meta.name}
      draggable={false}
      onError={() => setFailed(true)}
      className={`rounded-lg object-cover object-top shrink-0 ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

/** Number disc in the character's tax colour (dark for characters without one). */
export function CitCharNum({ charId, className = '' }: { charId: CitCharId; className?: string }) {
  const meta = CIT_CHARACTERS[charId];
  return (
    <span
      className={`cit-num ${className}`}
      style={{ background: meta.taxColor ? CIT_COLOR_META[meta.taxColor].hex : '#3d3124' }}
    >
      {charId}
    </span>
  );
}

/** The shared card back, used for characters still hidden this round. */
export function CitCardBack({ w = 18 }: { w?: number }) {
  return (
    <img
      src="/assets/citadels/card-back.webp"
      alt="暗置角色"
      draggable={false}
      className="cit-back"
      style={{ width: w, height: w * 1.5 }}
    />
  );
}

export function CitColorDots({ city }: { city: CitBuiltDistrict[] }) {
  const present = new Set<CitColor>(city.map((d) => citDistrict(d.cardId).color));
  return (
    <span className="inline-flex items-center gap-[3px]" title="五色收集进度（集齐 5 色 +3 分）">
      {CIT_COLORS.map((c) => {
        const has = present.has(c);
        return (
          <span
            key={c}
            className="inline-block w-2 h-2 rounded-full border"
            style={{
              background: has ? CIT_COLOR_META[c].hex : 'transparent',
              borderColor: CIT_COLOR_META[c].hex,
              opacity: has ? 1 : 0.4,
            }}
          />
        );
      })}
    </span>
  );
}

/** One built district in a city. Becomes a button when the Warlord can raze it. */
export function CitDistrictChip({
  cardId,
  destroyCost,
  picked,
  onClick,
}: {
  cardId: string;
  /** Set while the Warlord can afford to raze this district. */
  destroyCost?: number | null;
  picked?: boolean;
  onClick?: () => void;
}) {
  const def = citDistrict(cardId);
  const cm = CIT_COLOR_META[def.color];
  const target = destroyCost !== undefined && destroyCost !== null;
  const style = {
    ['--dc-hex' as string]: cm.hex,
    ['--dc-soft' as string]: cm.soft,
    ['--dc-border' as string]: cm.border,
  } as React.CSSProperties;
  const title = def.ability ? `${def.name}（${def.cost}金）：${def.ability}` : `${def.name}（${cm.name} · ${def.cost}金）`;
  const body = (
    <>
      <span className="cit-chip-cost">{def.cost}</span>
      <span className="cit-chip-name">{def.name}</span>
      {target && <span className="cit-chip-raze">拆 {destroyCost}</span>}
    </>
  );
  if (!target) {
    return (
      <span className="cit-chip" data-unique={def.color === 'unique' || undefined} style={style} title={title}>
        {body}
      </span>
    );
  }
  return (
    <button
      type="button"
      className="cit-chip"
      data-target
      data-picked={picked || undefined}
      style={style}
      title={`花 ${destroyCost} 金拆掉【${def.name}】`}
      onClick={onClick}
    >
      {body}
    </button>
  );
}

export function CitHandCard({
  cardId,
  playable,
  selected,
  dim,
  badge,
  onClick,
}: {
  cardId: string;
  playable?: boolean;
  selected?: boolean;
  dim?: boolean;
  badge?: string;
  onClick?: () => void;
}) {
  const [imgErr, setImgErr] = useState(false);
  const def = citDistrict(cardId);
  const cm = CIT_COLOR_META[def.color];

  return (
    <button
      type="button"
      onClick={onClick}
      className="cit-hand-card"
      data-playable={playable || undefined}
      data-selected={selected || undefined}
      data-dim={dim || undefined}
      style={
        {
          ['--dc-hex' as string]: cm.hex,
          ['--dc-soft' as string]: cm.soft,
          ['--dc-border' as string]: cm.border,
        } as React.CSSProperties
      }
      title={def.ability ? `${def.name}（${def.cost}金）：${def.ability}` : `${def.name}（${cm.name} · ${def.cost}金）`}
    >
      <div className="cit-hand-art">
        {!imgErr && <img src={cm.art} alt="" draggable={false} onError={() => setImgErr(true)} />}
        <span className="cit-hand-cost" style={{ background: cm.hex }}>
          {def.cost}
        </span>
        {badge && <span className="cit-hand-badge">{badge}</span>}
      </div>
      <div className="cit-hand-body">
        <div className="flex items-baseline justify-between gap-1">
          <span className="text-[12px] font-extrabold text-[#2c241d] leading-tight">{def.name}</span>
          <span className="text-[9.5px] font-bold shrink-0" style={{ color: cm.hex }}>
            {cm.name}
          </span>
        </div>
        {def.ability && <p className="text-[9.5px] leading-snug text-[#6f5f4d] line-clamp-2 pg-rt-flat"><CitText text={def.ability} /></p>}
      </div>
    </button>
  );
}


/** Words in character / district text that get their icon or district colour (RuleText). */
export const CIT_TERMS: readonly RuleTerm[] = [
  { match: /\d+\s?(?:枚)?金币?/, label: (w) => w.replace(/\s?(?:枚)?金币?/, ''), icon: <CitCoinIcon />, bg: '#fdf1d2', fg: '#7a4b06' },
  { match: /金币|(?<=」\s?)金/, icon: <CitCoinIcon />, bg: '#fdf1d2', fg: '#7a4b06' },
  { match: '皇冠', icon: <CitCrownIcon />, bg: '#fdf1d2', fg: '#7a4b06' },
  ...CIT_COLORS.map((c): RuleTerm => {
    const m = CIT_COLOR_META[c];
    return { match: new RegExp(`${m.name}(?:（[黄蓝绿红紫]）)?`), bg: m.soft, fg: m.hex };
  }),
  { match: Object.values(CIT_CHARACTERS).map((c) => c.name), bg: '#3d3124', fg: '#f6e7c1' },
  { match: ['地区牌', '手牌'], bg: '#ece4d6', fg: '#4f3f2c' },
];
export const CitText = ({ text }: { text: string }) => <RuleText text={text} terms={CIT_TERMS} />;
