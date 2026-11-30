import { useId } from 'react';
import {
  DUEL_COLOR_META,
  DUEL_RESOURCE_META,
  DUEL_SCIENCE_META,
  type DuelResource,
  type DuelScienceSymbol,
} from '@partygame/shared';
import { RuleText, type RuleTerm } from '../RuleText';

export function ResourceIcon({ res, size = 15 }: { res: DuelResource; size?: number }) {
  const uid = useId();
  const meta = DUEL_RESOURCE_META[res];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-label={meta.name} className="shrink-0">
      <defs>
        <linearGradient id={`${uid}-r`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={meta.bg} />
          <stop offset="100%" stopColor={meta.color} />
        </linearGradient>
      </defs>
      {res === 'wood' && (
        <g>
          <rect x="4" y="6" width="16" height="12" rx="3" fill="#92400E" stroke="#FDE68A" strokeWidth="1.2" />
          <circle cx="8" cy="12" r="2.2" fill="#D97706" />
          <path d="M12 9H17.5M12 12H17.5M12 15H17.5" stroke="#FDE68A" strokeWidth="1.3" strokeLinecap="round" />
        </g>
      )}
      {res === 'stone' && (
        <polygon points="5,18 4,9 11,4 19,8 20,17 12,20" fill="#64748B" stroke="#F1F5F9" strokeWidth="1.3" />
      )}
      {res === 'clay' && (
        <g>
          <rect x="3.5" y="7" width="8" height="5" rx="1" fill="#EA580C" stroke="#FFEDD5" strokeWidth="1" />
          <rect x="12.5" y="7" width="8" height="5" rx="1" fill="#C2410C" stroke="#FFEDD5" strokeWidth="1" />
          <rect x="7" y="13" width="10" height="5" rx="1" fill="#9A3412" stroke="#FFEDD5" strokeWidth="1" />
        </g>
      )}
      {res === 'glass' && (
        <polygon points="12,3 20,10 12,21 4,10" fill={`url(#${uid}-r)`} stroke="#E0F2FE" strokeWidth="1.3" />
      )}
      {res === 'scroll' && (
        <g>
          <rect x="5.5" y="4.5" width="13" height="15" rx="2" fill="#EDE9FE" stroke="#6D28D9" strokeWidth="1.4" />
          <path d="M8.5 9H15.5M8.5 12H15.5M8.5 15H13" stroke="#6D28D9" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

export function ScienceIcon({ sym, size = 14 }: { sym: DuelScienceSymbol; size?: number }) {
  const meta = DUEL_SCIENCE_META[sym];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-label={meta.name} className="shrink-0">
      <circle cx="12" cy="12" r="10" fill={meta.bg} stroke={meta.color} strokeWidth="1.6" />
      {sym === 'compass' && (
        <path d="M12 5L17 18M12 5L7 18M9 13.5H15" stroke={meta.color} strokeWidth="1.8" strokeLinecap="round" />
      )}
      {sym === 'gear' && (
        <g stroke={meta.color} strokeWidth="1.7" fill="none">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 5V7.5M12 16.5V19M5 12H7.5M16.5 12H19M7.2 7.2L9 9M15 15L16.8 16.8M16.8 7.2L15 9M9 15L7.2 16.8" strokeLinecap="round" />
        </g>
      )}
      {sym === 'tablet' && (
        <path d="M8 7H16V17H8Z M10 10H14 M10 13.5H14" stroke={meta.color} fill="none" strokeWidth="1.6" strokeLinecap="round" />
      )}
      {sym === 'scale' && (
        <path d="M12 6V17M8 17H16M6.5 9.5H17.5M7 9.5L5.5 13.5H8.5ZM17 9.5L15.5 13.5H18.5Z" stroke={meta.color} fill="none" strokeWidth="1.5" strokeLinecap="round" />
      )}
      {sym === 'quill' && (
        <path d="M17.5 6.5C13 7 8 11.5 7 17.5C11 16.5 15.5 12 17.5 6.5ZM7 17.5L12 12.5" stroke={meta.color} fill="none" strokeWidth="1.7" strokeLinecap="round" />
      )}
      {sym === 'astrolabe' && (
        <g stroke={meta.color} fill="none" strokeWidth="1.6">
          <circle cx="12" cy="13" r="5" />
          <path d="M12 5.5V8M9 13H15M12 10V16" strokeLinecap="round" />
        </g>
      )}
      {sym === 'law' && (
        <path d="M8 7.5H16M8 12H16M8 16.5H13.5" stroke={meta.color} strokeWidth="2" strokeLinecap="round" />
      )}
    </svg>
  );
}

export function ShieldIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path d="M12 3L19.5 6V12.2C19.5 16.6 16.3 20.1 12 21.5C7.7 20.1 4.5 16.6 4.5 12.2V6L12 3Z" fill="#DC2626" stroke="#FEE2E2" strokeWidth="1.4" />
      <path d="M12 6.5V17.5M8.5 10.5H15.5" stroke="#FEF2F2" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function CoinIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <circle cx="12" cy="12" r="9.5" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="5.5" fill="none" stroke="#FFFBEB" strokeWidth="1.3" />
    </svg>
  );
}

export function VpIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <polygon points="12,3 20,9.5 17,20 7,20 4,9.5" fill="#2563EB" stroke="#DBEAFE" strokeWidth="1.4" />
      <polygon points="12,7 16,11 14,16.5 10,16.5 8,11" fill="#60A5FA" opacity="0.6" />
    </svg>
  );
}

export function WonderCrownIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path d="M4 17.5L5.5 8.5L10.5 12.5L12 6.5L13.5 12.5L18.5 8.5L20 17.5H4Z" fill="#D97706" stroke="#FEF3C7" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

/** Per-wonder painting; falls back to the shared backdrop until a wonder has its own art. */
export function WonderArt({ id, className = '' }: { id: string; className?: string }) {
  return (
    <img
      src={`/assets/duel/wonder-${id}.webp`}
      alt=""
      draggable={false}
      className={`block w-full aspect-[2/1] object-cover select-none ${className}`}
      onError={(e) => {
        const img = e.currentTarget;
        if (!img.src.endsWith('/wonder-bg.webp')) img.src = '/assets/duel/wonder-bg.webp';
      }}
    />
  );
}

/** Round bronze medallion for a progress token. */
export function TokenBadge({ id, size = 28, className = '' }: { id: string; size?: number; className?: string }) {
  return (
    <img
      src={`/assets/duel/token-${id}.webp`}
      alt=""
      width={size}
      height={size}
      draggable={false}
      className={`inline-block shrink-0 rounded-full object-contain select-none ${className}`}
      style={{ width: size, height: size }}
      onError={(e) => {
        e.currentTarget.style.visibility = 'hidden';
      }}
    />
  );
}


/** Words in wonder / development-token text that get their icon or card colour (RuleText). */
const C = DUEL_COLOR_META;
export const DUEL_TERMS: readonly RuleTerm[] = [
  { match: /\d+\s?盾/, label: (w) => w.replace(/\s?盾/, ''), icon: <ShieldIcon />, bg: '#fee2e2', fg: '#991b1b' },
  { match: /\d+\s?金/, label: (w) => w.replace(/\s?金/, ''), icon: <CoinIcon />, bg: '#fef3c7', fg: '#854d0e' },
  { match: /\d+\s?分/, label: (w) => w.replace(/\s?分/, ''), icon: <VpIcon />, bg: '#dbeafe', fg: '#1e40af' },
  { match: '奇观', icon: <WonderCrownIcon />, bg: '#fef9c3', fg: '#713f12' },
  { match: ['再行动', '连续行动'], bg: '#ede9fe', fg: '#5b21b6' },
  { match: '发展印记', bg: C.science.bg, fg: C.science.color },
  { match: /科研符号(?:「[^」]+」)?/, bg: C.science.bg, fg: C.science.color },
  { match: ['红色军备卡', '军备卡'], bg: C.military.bg, fg: C.military.color },
  { match: ['蓝色市政卡', '市政卡'], bg: C.civic.bg, fg: C.civic.color },
  { match: ['棕色原料', '原料'], bg: C.raw.bg, fg: C.raw.color },
  { match: ['灰色工坊', '工艺', '工坊'], bg: C.crafted.bg, fg: C.crafted.color },
];
export const DuelText = ({ text }: { text: string }) => <RuleText text={text} terms={DUEL_TERMS} />;
