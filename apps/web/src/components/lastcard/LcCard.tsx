import './lastcard.css'; // the lobby shows a card before the game screen is loaded
import type { CSSProperties } from 'react';
import { ArrowLeftRight, Ban } from 'lucide-react';
import { lcCard, lcCardName, type LcCard } from '@partygame/shared';

function Glyph({ card, corner }: { card: LcCard; corner?: boolean }) {
  if (card.kind === 'num') {
    return <span className={card.value === 6 || card.value === 9 ? 'lc-under' : undefined}>{card.value}</span>;
  }
  if (card.kind === 'skip') return <Ban className="lc-icon" strokeWidth={corner ? 3 : 2.6} />;
  if (card.kind === 'reverse') return <ArrowLeftRight className="lc-icon" strokeWidth={corner ? 3 : 2.6} />;
  if (card.kind === 'draw2') return <span>+2</span>;
  return (
    <span className="lc-wheel-wrap">
      <span className="lc-wheel" />
      {card.kind === 'wild4' && !corner && <span className="lc-wheel-num">+4</span>}
    </span>
  );
}

/** A face-up card drawn with CSS. `w` is the card width in px. */
export function LcCardFace({ id, w, className = '' }: { id: number; w?: number; className?: string }) {
  const card = lcCard(id);
  return (
    <span
      className={`lc-card ${className}`}
      data-color={card.color ?? 'wild'}
      data-kind={card.kind}
      style={w ? ({ '--cw': `${w}px` } as CSSProperties) : undefined}
      role="img"
      aria-label={lcCardName(id)}
    >
      <span className="lc-corner lc-tl" aria-hidden="true">
        <Glyph card={card} corner />
      </span>
      <span className="lc-big" aria-hidden="true">
        <Glyph card={card} />
      </span>
      <span className="lc-corner lc-br" aria-hidden="true">
        <Glyph card={card} corner />
      </span>
    </span>
  );
}

export function LcCardBack({ w, className = '' }: { w?: number; className?: string }) {
  return (
    <span
      className={`lc-back ${className}`}
      style={w ? ({ '--cw': `${w}px` } as CSSProperties) : undefined}
      aria-hidden="true"
    />
  );
}
