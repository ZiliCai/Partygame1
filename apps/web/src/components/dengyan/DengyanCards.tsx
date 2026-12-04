import { useState } from 'react';
import {
  DENGYAN_SUIT_SYMBOLS,
  JOKER_BIG,
  JOKER_SMALL,
  dyCardOrder,
  dyCardSuit,
  dyIsJoker,
  dyOrderLabel,
  type DengyanCard,
} from '@partygame/shared';
import type { RuleTerm } from '../RuleText';

export function DyCard({
  card,
  size = 'md',
  faceDown = false,
  selected = false,
  highlight = false,
  disabled = false,
  animate = false,
  delayMs = 0,
  onClick,
  className = '',
  jokerTag = '百搭',
  tag,
}: {
  card?: DengyanCard | null;
  /** Pill on a joker's face; 干瞪眼 jokers are wild. Pass null for games where they are not. */
  jokerTag?: string | null;
  /** Small pill on any card, e.g. 掼蛋's wild level card. */
  tag?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  faceDown?: boolean;
  selected?: boolean;
  highlight?: boolean;
  disabled?: boolean;
  animate?: boolean;
  delayMs?: number;
  onClick?: () => void;
  className?: string;
}) {
  const [imgErr, setImgErr] = useState(false);

  if (faceDown || card === null || card === undefined) {
    return (
      <span
        className={`dy-card dy-card-${size} dy-card-back ${className}`}
        style={animate ? { animationDelay: `${delayMs}ms` } : undefined}
        aria-label="暗牌"
      >
        {!imgErr ? (
          <img
            src="/assets/dengyan/card-back.webp"
            alt=""
            draggable={false}
            onError={() => setImgErr(true)}
            className="h-full w-full rounded-[inherit] object-cover select-none"
          />
        ) : (
          <span className="dy-card-back-fallback" />
        )}
      </span>
    );
  }

  const joker = dyIsJoker(card);
  const isBigJoker = card === JOKER_BIG;
  const suit = joker ? 0 : dyCardSuit(card);
  const order = dyCardOrder(card);
  const label = dyOrderLabel(order);
  const sym = joker ? '' : DENGYAN_SUIT_SYMBOLS[suit];
  const isRed = joker ? isBigJoker : suit === 1 || suit === 3;
  const isTwo = !joker && order === 12;

  const Tag = onClick ? 'button' : 'span';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      disabled={onClick ? disabled : undefined}
      onClick={onClick}
      className={`dy-card dy-card-${size} dy-card-face ${isRed ? 'is-red' : 'is-black'} ${joker ? (isBigJoker ? 'is-joker-big' : 'is-joker-small') : ''} ${isTwo ? 'is-two' : ''} ${selected ? 'is-selected' : ''} ${highlight ? 'is-highlight' : ''} ${animate ? 'dy-card-pop' : ''} ${className}`}
      style={animate ? { animationDelay: `${delayMs}ms` } : undefined}
      aria-label={joker ? label : `${sym}${label}`}
      aria-pressed={onClick ? selected : undefined}
    >
      {joker ? (
        <>
          {!imgErr && (
            <img
              src={isBigJoker ? '/assets/dengyan/joker-big.webp' : '/assets/dengyan/joker-small.webp'}
              alt=""
              draggable={false}
              onError={() => setImgErr(true)}
              className="pointer-events-none absolute inset-0 h-full w-full rounded-[inherit] object-cover select-none"
            />
          )}
          <span className="dy-joker-corner">
            <span>{isBigJoker ? '大' : '小'}</span>
            <span>王</span>
          </span>
          {size !== 'xs' && jokerTag && <span className="dy-wild-pill">{jokerTag}</span>}
        </>
      ) : (
        <>
          <span className="dy-card-corner">
            <span className="dy-card-rank">{label}</span>
            <span className="dy-card-suit-sm">{sym}</span>
          </span>
          <span className="dy-card-center" aria-hidden="true">
            {sym}
          </span>
          {tag && size !== 'xs' && <span className="dy-wild-pill">{tag}</span>}
        </>
      )}
    </Tag>
  );
}

/** Mini card-back deck icon for RuleText and RoomPage badges. */
export function DyDeckIcon({ size = 18 }: { size?: number }) {
  return (
    <span
      className="relative inline-block shrink-0 overflow-hidden rounded-[3px] border border-[#D4AF37]/70 bg-[#173B52] shadow-sm"
      style={{ width: Math.round(size * 0.74), height: size }}
      aria-hidden="true"
    >
      <img
        src="/assets/dengyan/card-back.webp"
        alt=""
        draggable={false}
        className="h-full w-full object-cover select-none"
      />
    </span>
  );
}

export function DyJokerBadge({ big = true, size = 18 }: { big?: boolean; size?: number }) {
  return (
    <span
      className="relative inline-block shrink-0 overflow-hidden rounded-[3px] border border-[#D5C7B2] bg-[#FFFDF7] shadow-sm"
      style={{ width: Math.round(size * 0.74), height: size }}
      aria-hidden="true"
    >
      <img
        src={big ? '/assets/dengyan/joker-big.webp' : '/assets/dengyan/joker-small.webp'}
        alt=""
        draggable={false}
        className="h-full w-full object-cover select-none"
      />
    </span>
  );
}

export const DENGYAN_RULE_TERMS: readonly RuleTerm[] = [
  { match: '王炸', icon: <DyJokerBadge big size={14} />, bg: '#FEE2E2', fg: '#991B1B' },
  { match: ['四张炸', '硬炸'], bg: '#FCE7F3', fg: '#9D174D' },
  { match: ['三张炸', '软炸', '炸弹'], bg: '#FEF3C7', fg: '#92400E' },
  { match: ['大王', '小王', '大小王', '百搭', '癞子'], icon: <DyJokerBadge big={false} size={14} />, bg: '#E0E7FF', fg: '#3730A3' },
  { match: '连对', bg: '#EDE9FE', fg: '#5B21B6' },
  { match: '顺子', bg: '#DCFCE7', fg: '#166534' },
  { match: ['对子', '单张'], bg: '#F3EDE2', fg: '#5C4F42' },
  { match: ['关门', '干瞪眼'], bg: '#FEE2E2', fg: '#B91C1C' },
  { match: '摸牌堆', icon: <DyDeckIcon size={14} />, bg: '#E0F2FE', fg: '#075985' },
];

export const JOKER_IDS = { JOKER_SMALL, JOKER_BIG };
