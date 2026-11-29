import { useId } from 'react';
import { MOSAIC_COLOR_META, type MosaicColor } from '@partygame/shared';

export function MosaicTile({
  color,
  size = 28,
  ghost = false,
  selected = false,
}: {
  color: MosaicColor;
  size?: number;
  ghost?: boolean;
  selected?: boolean;
}) {
  const uid = useId();
  const meta = MOSAIC_COLOR_META[color];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      aria-label={meta.name}
      className={`shrink-0 transition-transform ${
        ghost ? 'opacity-30 saturate-75' : 'drop-shadow-[0_2px_2px_rgba(44,36,29,0.28)]'
      } ${selected ? 'scale-110' : ''}`}
    >
      <defs>
        <linearGradient id={`${uid}-glaze`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={meta.light} />
          <stop offset="42%" stopColor={meta.color} />
          <stop offset="100%" stopColor={meta.dark} />
        </linearGradient>
      </defs>
      {/* Kiln clay bisque base bevel */}
      <rect x="2" y="3.5" width="36" height="35" rx="6.5" fill="#D6C5AE" />
      {/* Glazed tile body */}
      <rect
        x="2"
        y="2"
        width="36"
        height="34"
        rx="6.5"
        fill={`url(#${uid}-glaze)`}
        stroke={selected ? '#FEF08A' : 'rgba(255,255,255,0.65)'}
        strokeWidth={selected ? '2.4' : '1.2'}
      />
      {/* Top-left glaze specular sheen */}
      <path d="M8 5.5H28" stroke="rgba(255,255,255,0.55)" strokeWidth="2" strokeLinecap="round" />

      {/* Color-distinctive ceramic relief motif */}
      {color === 'cobalt' && (
        <g stroke="rgba(224,242,254,0.88)" fill="none" strokeWidth="1.9">
          <polygon points="20,8 30,19 20,30 10,19" />
          <polygon points="20,13.5 25,19 20,24.5 15,19" />
        </g>
      )}
      {color === 'amber' && (
        <g stroke="rgba(254,243,199,0.9)" fill="none" strokeWidth="1.9" strokeLinecap="round">
          <path d="M9 28A14 14 0 0 1 28 9" />
          <path d="M14 29A10 10 0 0 1 29 14" />
          <circle cx="25.5" cy="24.5" r="3" fill="rgba(254,243,199,0.85)" stroke="none" />
        </g>
      )}
      {color === 'crimson' && (
        <g stroke="rgba(254,226,226,0.9)" fill="none" strokeWidth="1.9">
          <circle cx="20" cy="19" r="3.5" fill="rgba(254,226,226,0.85)" />
          <path d="M20 8V13M20 25V30M9 19H14M26 19H31" strokeLinecap="round" />
          <circle cx="20" cy="19" r="9.5" strokeDasharray="3.5 3.5" />
        </g>
      )}
      {color === 'jade' && (
        <g stroke="rgba(209,250,229,0.9)" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="8,14 14,10 20,14 26,10 32,14" />
          <polyline points="8,21 14,17 20,21 26,17 32,21" />
          <polyline points="8,28 14,24 20,28 26,24 32,28" />
        </g>
      )}
      {color === 'ink' && (
        <g stroke="rgba(224,231,255,0.9)" fill="none" strokeWidth="1.9">
          <path d="M8 14A7 7 0 0 0 14 8M32 14A7 7 0 0 1 26 8M8 24A7 7 0 0 1 14 30M32 24A7 7 0 0 0 26 30" strokeLinecap="round" />
          <circle cx="20" cy="19" r="4.5" />
        </g>
      )}
    </svg>
  );
}

export function FirstPlayerSeal({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-label="先手标记" className="shrink-0 drop-shadow-sm">
      <rect x="2.5" y="3" width="31" height="31" rx="6" fill="#0F172A" stroke="#FDE68A" strokeWidth="1.8" />
      <text
        x="18"
        y="23.5"
        textAnchor="middle"
        fill="#FEF08A"
        fontSize="16"
        fontWeight="900"
        fontFamily="ui-sans-serif, system-ui"
      >
        1
      </text>
    </svg>
  );
}
