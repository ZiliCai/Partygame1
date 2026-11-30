import type { IsleDev, IsleHand, IsleRes } from '@partygame/shared';
import { ISLE_DEV_NAMES, ISLE_RES, ISLE_RES_NAMES } from '@partygame/shared';
import { RuleText, type RuleTerm } from '../RuleText';

/** Player piece colours by seat. */
export const ISLE_COLORS = ['#D5442B', '#2C68BF', '#F2ECDD', '#7A47A8'];
export const ISLE_EDGE_COLORS = ['#7A1F10', '#173A70', '#6B5A3E', '#3E1F5E'];
export const isleColor = (seat: number) => ISLE_COLORS[seat % 4];
export const isleEdge = (seat: number) => ISLE_EDGE_COLORS[seat % 4];

export const RES_TINT: Record<IsleRes, string> = {
  wood: '#2F6B3A',
  brick: '#B4462B',
  cotton: '#8BAF7A',
  wheat: '#D9A21E',
  ore: '#55657E',
};

export const resIcon = (r: IsleRes) => `/assets/isle/res-${r}.webp`;
export const devArt = (d: IsleDev) => `/assets/isle/dev-${d}.webp`;

export function ResIcon({ r, size = 20, className = '' }: { r: IsleRes; size?: number; className?: string }) {
  return <img src={resIcon(r)} alt={ISLE_RES_NAMES[r]} width={size} height={size} className={'isle-res-icon ' + className} draggable={false} />;
}

/** Compact "icon×n" list of a hand, e.g. for trade offers and log lines. */
export function HandChips({ hand, size = 18, empty = '—' }: { hand: IsleHand; size?: number; empty?: string }) {
  const parts = ISLE_RES.filter((r) => hand[r] > 0);
  if (!parts.length) return <span className="isle-hand-empty">{empty}</span>;
  return (
    <span className="isle-hand-chips">
      {parts.map((r) => (
        <span key={r} className="isle-hand-chip" title={ISLE_RES_NAMES[r] + ' ×' + hand[r]}>
          <ResIcon r={r} size={size} />
          {hand[r] > 1 && <b>×{hand[r]}</b>}
        </span>
      ))}
    </span>
  );
}

/** Small house / town / road glyph in a player's colour (for buttons and the log). */
export function PieceGlyph({ kind, seat, size = 16 }: { kind: 'settlement' | 'city' | 'road'; seat: number; size?: number }) {
  const box = kind === 'city' ? '-25 -36 50 56' : kind === 'road' ? '-32 -32 64 64' : '-15 -19 34 36';
  return (
    <svg width={size} height={size} viewBox={box} aria-hidden>
      {kind === 'road' ? (
        <g transform="rotate(-30)">
          <RoadPiece seat={seat} />
        </g>
      ) : kind === 'city' ? (
        <CityPiece seat={seat} />
      ) : (
        <SettlementPiece seat={seat} />
      )}
    </svg>
  );
}

/** Darker wall and roof tones for the little 3D models (ivory gets a slate roof). */
const SHADE = ['#A9341F', '#21529C', '#CDBF9E', '#5B3386'];
const ROOF = ['#8A2716', '#163E7A', '#5E6672', '#46246C'];
const LINE = { strokeWidth: 1.8, strokeLinejoin: 'round' as const };

/** Settlement model centred on its corner (board units), base at y≈14. */
export function SettlementPiece({ seat }: { seat: number }) {
  const s = seat % 4;
  const edge = isleEdge(seat);
  return (
    <g stroke={edge} {...LINE}>
      <ellipse cx="3" cy="15" rx="17" ry="4.5" fill="rgba(15,25,15,0.38)" stroke="none" />
      <path d="M6 14V1l10-5v10z" fill={SHADE[s]} />
      <path d="M-3-11l10-5 10 11-11 6z" fill={ROOF[s]} />
      <path d="M-12 14V1l9-12 9 12v13z" fill={isleColor(seat)} />
      <path d="M-3-11l10-5" stroke="rgba(255,255,255,0.45)" strokeWidth="1.4" />
      <rect x="-5.5" y="6" width="5" height="8" rx="1.2" fill={edge} stroke="none" opacity="0.75" />
      <path d="M9.5 4.5l3-1.5v3.5l-3 1.5z" fill="#FFE9A8" stroke="none" opacity="0.9" />
    </g>
  );
}

/** City model: a tower with a pennant beside a gabled hall. */
export function CityPiece({ seat }: { seat: number }) {
  const s = seat % 4;
  const edge = isleEdge(seat);
  const base = isleColor(seat);
  return (
    <g stroke={edge} {...LINE}>
      <ellipse cx="2" cy="17" rx="26" ry="5.5" fill="rgba(15,25,15,0.38)" stroke="none" />
      {/* hall */}
      <path d="M13 16V3l10-5v13z" fill={SHADE[s]} />
      <path d="M4.5-7l10-5 8.5 10-10 5z" fill={ROOF[s]} />
      <path d="M-4 16V3l8.5-10L13 3v13z" fill={base} />
      <rect x="2" y="8" width="5" height="8" rx="1.2" fill={edge} stroke="none" opacity="0.75" />
      <path d="M16 5l3-1.5V7l-3 1.5z" fill="#FFE9A8" stroke="none" opacity="0.9" />
      {/* tower */}
      <path d="M-6 17V-9l5-2.5v26z" fill={SHADE[s]} />
      <path d="M-19 17V-9h13v26z" fill={base} />
      <path d="M-4-9l-8.5-17L1-11.5z" fill={edge} />
      <path d="M-21-9l8.5-17L-4-9z" fill={ROOF[s]} />
      <path d="M-15 1a2.5 2.5 0 015 0v6h-5z" fill="#FFE9A8" stroke="none" opacity="0.9" />
      <path d="M-12.5-26v-8" fill="none" />
      <path d="M-12.5-34l7 2-7 2.5z" fill={base} strokeWidth="1.2" />
    </g>
  );
}

/** Road model along the x axis, centred on the edge midpoint (rotate into place). */
export function RoadPiece({ seat }: { seat: number }) {
  const L = 58;
  const edge = isleEdge(seat);
  return (
    <g>
      <rect x={-L / 2} y={-4} width={L} height={14} rx="5" fill="rgba(15,25,15,0.3)" />
      <rect x={-L / 2} y={-7} width={L} height={14} rx="5" fill={isleColor(seat)} stroke={edge} strokeWidth="2.6" />
      <rect x={-L / 2 + 4} y={-5} width={L - 8} height={3.5} rx="1.75" fill="#fff" opacity="0.35" />
      {[-1, 0, 1].map((k) => (
        <line key={k} x1={(k * L) / 4} y1={-6} x2={(k * L) / 4} y2={6} stroke={edge} strokeWidth="1.6" opacity="0.4" />
      ))}
    </g>
  );
}


/** Resources, pieces, cards and the robber in rule / card text (RuleText). */
export const ISLE_TERMS: readonly RuleTerm[] = [
  ...ISLE_RES.map((r): RuleTerm => ({ match: ISLE_RES_NAMES[r], icon: <img src={resIcon(r)} alt="" />, bg: '#f3eee2', fg: RES_TINT[r] })),
  { match: '村庄', icon: <PieceGlyph kind="settlement" seat={0} />, bg: '#f3eee2', fg: '#4a3a22' },
  { match: '城镇', icon: <PieceGlyph kind="city" seat={0} />, bg: '#f3eee2', fg: '#4a3a22' },
  { match: /「最长道路」|道路|路(?![口上])/, icon: <PieceGlyph kind="road" seat={0} />, bg: '#f3eee2', fg: '#4a3a22', label: (w) => w.replace(/[「」]/g, '') },
  { match: '山贼', bg: '#2c241d', fg: '#f3e6c8' },
  { match: '资源牌', bg: '#ece4d4', fg: '#4a3a22' },
  { match: ['锦囊', '「最强护卫队」', ...Object.values(ISLE_DEV_NAMES)], bg: '#ede4f6', fg: '#5b2d8a', label: (w) => w.replace(/[「」]/g, '') },
  { match: /\d+\s?分/, bg: '#fdf1d2', fg: '#7a4b06' },
];
export const IsleText = ({ text }: { text: string }) => <RuleText text={text} terms={ISLE_TERMS} />;
