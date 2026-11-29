import { useState } from 'react';
import { lbBonusLabel, type LbBonus } from '@partygame/shared';

/** One colour per number, so the same digit is easy to spot across boxes. */
export const LB_DIGIT_HEX = ['', '#C92A2A', '#E67700', '#A07800', '#2B8A3E', '#0B7285', '#1864AB', '#5F3DC4', '#A61E4D', '#6B4226'];
const ICON_SRC: Record<Exclude<LbBonus['kind'], 'num'>, string> = {
  star: '/assets/luckybox/icon-star.png',
  moon: '/assets/luckybox/icon-moon.png',
  bolt: '/assets/luckybox/icon-bolt.png',
  wild: '/assets/luckybox/icon-wild.png',
};
const ICON_FALLBACK: Record<Exclude<LbBonus['kind'], 'num'>, [string, string]> = {
  star: ['★', '#E0A100'],
  moon: ['☾', '#4C3BA8'],
  bolt: ['⚡', '#F08C00'],
  wild: ['?', '#C92A2A'],
};

/** Picture for a bonus kind, with a glyph until the art is in. */
export function KindIcon({ kind, size }: { kind: Exclude<LbBonus['kind'], 'num'>; size: number }) {
  const [broken, setBroken] = useState(false);
  if (broken) {
    const [g, c] = ICON_FALLBACK[kind];
    return (
      <span className="inline-flex shrink-0 items-center justify-center font-black leading-none" style={{ width: size, height: size, color: c, fontSize: size * 0.85 }}>
        {g}
      </span>
    );
  }
  return <img src={ICON_SRC[kind]} alt="" draggable={false} onError={() => setBroken(true)} className="shrink-0 select-none" style={{ width: size, height: size }} />;
}

/** A line bonus as printed on a box card. */
export function BonusIcon({ b, size = 18, faded }: { b: LbBonus; size?: number; faded?: boolean }) {
  const body =
    b.kind === 'num' ? (
      <span
        className="inline-flex shrink-0 items-center justify-center rounded-full font-black leading-none"
        style={{ width: size, height: size, fontSize: size * 0.62, color: LB_DIGIT_HEX[b.n], background: '#FFF6E0', boxShadow: `inset 0 0 0 1.5px ${LB_DIGIT_HEX[b.n]}` }}
      >
        {b.n}
      </span>
    ) : (
      <span className="relative inline-flex shrink-0">
        <KindIcon kind={b.kind} size={size} />
        {b.kind === 'bolt' && b.n === 2 && (
          <span className="absolute -bottom-0.5 -right-1 rounded-full bg-white px-[2px] text-[8px] font-black leading-[10px] text-[#B45309] shadow-xs">×2</span>
        )}
      </span>
    );
  return (
    <span className={`inline-flex shrink-0 transition ${faded ? 'opacity-30 grayscale' : ''}`} title={lbBonusLabel(b)} aria-label={lbBonusLabel(b)}>
      {body}
    </span>
  );
}
