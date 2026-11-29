import type { CSSProperties } from 'react';
import { sixPenalty } from '@partygame/shared';

const FLAME_PATH =
  'M11.1 1c4.6 2.1 6.9 5.5 6.3 9.2 2.6 2.4 3.8 4.5 3.3 7.1-.7 3.7-4 5.8-8.3 5.8-5.4 0-9.3-3.6-9.3-8.5 0-3.4 1.9-6.3 5-8.7-.7 2.3-.8 3.8-.3 5.1 3.6-2.6 5.6-6.5 3.3-10Zm3.3 11.5c-2.5 2-2.3 4.5-5.3 6.4 1.1 1.3 3.4 1.8 5 .9 1.7-.9 2.1-2.7 1.2-4.3-.6-1.1-1.1-1.9-.9-3Z';

export function Flame({ size = 12, className = '', style }: { size?: number; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden className={className} style={style}>
      <path fillRule="evenodd" d={FLAME_PATH} />
    </svg>
  );
}

/** One number card. Tint and flames follow the penalty tier. */
export function NumCard({ n, className = '', back = false }: { n: number; className?: string; back?: boolean }) {
  if (back) return <span className={'six-card six-back ' + className} aria-label="背面朝上的牌" />;
  const p = sixPenalty(n);
  return (
    <span className={'six-card ' + className} data-tier={p} aria-label={`${n}，罚 ${p} 点`}>
      <span className="six-flames" aria-hidden>
        {Array.from({ length: p }, (_, i) => (
          <Flame key={i} size={p > 5 ? 7 : 8} />
        ))}
      </span>
      <b className="six-num">{n}</b>
    </span>
  );
}
