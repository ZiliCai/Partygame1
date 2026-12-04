import { useState } from 'react';
import {
  HOLDEM_SUIT_SYMBOLS,
  cardRank,
  cardSuit,
  rankText,
  type HoldemCard,
} from '@partygame/shared';
import type { RuleTerm } from '../RuleText';

export const HOLDEM_SUIT_COLORS = ['#1F1B17', '#B91C1C', '#1F1B17', '#B91C1C'] as const;

export function PlayingCard({
  card,
  size = 'md',
  faceDown = false,
  highlight = false,
  dim = false,
  animate = false,
  delayMs = 0,
  className = '',
}: {
  card?: HoldemCard | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  faceDown?: boolean;
  highlight?: boolean;
  dim?: boolean;
  /** true / 'flip': 3D back-to-front card flip; 'deal': glide in & flip for dealt hole cards. */
  animate?: boolean | 'flip' | 'deal';
  delayMs?: number;
  className?: string;
}) {
  const [backErr, setBackErr] = useState(false);

  if (faceDown || card === null || card === undefined) {
    return (
      <span
        className={`hm-card hm-card-${size} hm-card-back ${dim ? 'is-dim' : ''} ${className}`}
        style={animate ? { animationDelay: `${delayMs}ms` } : undefined}
        aria-label="暗牌"
      >
        {!backErr ? (
          <img
            src="/assets/holdem/card-back.webp"
            alt=""
            draggable={false}
            onError={() => setBackErr(true)}
            className="h-full w-full rounded-[inherit] object-cover select-none"
          />
        ) : (
          <span className="hm-card-back-fallback" />
        )}
      </span>
    );
  }

  const suit = cardSuit(card);
  const rank = cardRank(card);
  const sym = HOLDEM_SUIT_SYMBOLS[suit];
  const label = rankText(rank);
  const isRed = suit === 1 || suit === 3;
  const animMode = animate === true ? 'flip' : animate;

  const frontInner = (
    <>
      <span className="hm-card-corner">
        <span className="hm-card-rank">{label}</span>
        <span className="hm-card-suit-sm">{sym}</span>
      </span>
      <span className="hm-card-center" aria-hidden="true">
        {sym}
      </span>
    </>
  );

  // 3D two-sided flip container when animating a freshly revealed card
  if (animMode === 'flip' || animMode === 'deal') {
    return (
      <span
        className={`hm-card-scene hm-card-${size} ${highlight ? 'is-highlight' : ''} ${dim ? 'is-dim' : ''} ${className}`}
        aria-label={`${sym}${label}`}
      >
        <span
          className={`hm-card-flipper ${animMode === 'deal' ? 'hm-anim-deal' : 'hm-anim-flip'}`}
          style={{ animationDelay: `${delayMs}ms` }}
        >
          <span className="hm-card-side hm-card-side-back">
            {!backErr ? (
              <img
                src="/assets/holdem/card-back.webp"
                alt=""
                draggable={false}
                onError={() => setBackErr(true)}
                className="h-full w-full rounded-[inherit] object-cover select-none"
              />
            ) : (
              <span className="hm-card-back-fallback" />
            )}
          </span>
          <span className={`hm-card-side hm-card-side-front hm-card-face ${isRed ? 'is-red' : 'is-black'}`}>
            {frontInner}
          </span>
        </span>
      </span>
    );
  }

  return (
    <span
      className={`hm-card hm-card-${size} hm-card-face ${isRed ? 'is-red' : 'is-black'} ${highlight ? 'is-highlight' : ''} ${dim ? 'is-dim' : ''} ${className}`}
      aria-label={`${sym}${label}`}
    >
      {frontInner}
    </span>
  );
}

/** Painted dealer emblem (pure illustration symbol, no letter 'D'). */
export function DealerButton({ size = 22, className = '' }: { size?: number; className?: string }) {
  const [broken, setBroken] = useState(false);
  return (
    <span
      className={`hm-dealer-btn relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full select-none ${className}`}
      style={{ width: size, height: size }}
      title="庄家（本手坐庄）"
      aria-label="庄家"
    >
      {!broken ? (
        <img
          src="/assets/holdem/dealer-mark.webp"
          srcSet="/assets/holdem/dealer-mark.webp 1x, /assets/holdem/dealer-mark@2x.webp 2x"
          alt="庄家"
          width={size}
          height={size}
          draggable={false}
          onError={() => setBroken(true)}
          className="pointer-events-none h-full w-full object-contain select-none drop-shadow-sm"
        />
      ) : (
        <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
          <circle cx="12" cy="12" r="11" fill="#F8F0DC" stroke="#B48A3E" strokeWidth="1.8" />
          <path d="M5 15.5h14v1.8H5zM7.5 15.5l1-8h7l1 8z" fill="#2C241D" />
          <rect x="8.1" y="13" width="7.8" height="2" fill="#B91C1C" />
        </svg>
      )}
    </span>
  );
}

/** Painted clay poker chip icon chosen by chip amount tier. */
export function ChipIcon({ amount = 20, size = 18, className = '' }: { amount?: number; size?: number; className?: string }) {
  const [broken, setBroken] = useState(false);
  const kind = amount >= 200 ? 'gold' : amount >= 50 ? 'blue' : 'red';
  const fallbackColor = kind === 'gold' ? '#D97706' : kind === 'blue' ? '#1D4ED8' : '#B91C1C';
  if (broken) {
    return (
      <span
        className={`inline-block shrink-0 rounded-full border-2 border-dashed border-[#FFF7E6] ${className}`}
        style={{ width: size, height: size, background: fallbackColor }}
        aria-hidden="true"
      />
    );
  }
  return (
    <img
      src={`/assets/holdem/chip-${kind}.webp`}
      alt=""
      width={size}
      height={size}
      draggable={false}
      onError={() => setBroken(true)}
      className={`inline-block shrink-0 object-contain select-none drop-shadow-sm ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

/** Inline RuleText glossary for Hold'em rules and hand-rank guide. */
export const HOLDEM_RULE_TERMS: readonly RuleTerm[] = [
  { match: '皇家同花顺', bg: '#FEF3C7', fg: '#92400E' },
  { match: '同花顺', bg: '#FDE68A', fg: '#92400E' },
  { match: '四条', bg: '#FCE7F3', fg: '#9D174D' },
  { match: '葫芦', bg: '#EDE9FE', fg: '#5B21B6' },
  { match: '同花', bg: '#DBEAFE', fg: '#1E40AF' },
  { match: '顺子', bg: '#DCFCE7', fg: '#166534' },
  { match: '三条', bg: '#E0F2FE', fg: '#075985' },
  { match: '两对', bg: '#F3E8FF', fg: '#6B21A8' },
  { match: '一对', bg: '#F3EDE2', fg: '#5C4F42' },
  { match: '高牌', bg: '#F5F5F4', fg: '#57534E' },
  { match: ['全下', 'All-in'], bg: '#FEE2E2', fg: '#B91C1C' },
  { match: ['主池', '边池', '底池'], icon: <ChipIcon amount={250} size={14} />, bg: '#FEF3C7', fg: '#78350F' },
  { match: ['小盲', '大盲', '盲注'], icon: <ChipIcon amount={20} size={14} />, bg: '#E0E7FF', fg: '#3730A3' },
  { match: ['庄家', '庄位'], icon: <DealerButton size={15} />, bg: '#F7F3EC', fg: '#2C241D' },
];
