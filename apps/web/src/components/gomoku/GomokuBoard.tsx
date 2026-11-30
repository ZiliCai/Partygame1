import { memo } from 'react';
import { GOMOKU_STARS } from '@partygame/shared';
import { WoodDefs, WoodSurface, svgPoint } from '../classic/WoodBoard';
import './gomoku.css';

const P = 30; // margin to the first line
const G = 40; // line spacing
const COLS = 'ABCDEFGHJKLMNOP';

interface Props {
  size: number;
  board: number[];
  lastIdx: number | null;
  /** The stone that was just placed: it falls in. Null after an undo or on first load. */
  dropIdx: number | null;
  winLine: number[];
  /** Point picked but not yet confirmed. */
  preview: number | null;
  previewColor: 0 | 1;
  interactive: boolean;
  onTap: (idx: number) => void;
}

export function StoneIcon({ color, size = 16 }: { color: 0 | 1; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-label={color === 0 ? '黑棋' : '白棋'}>
      <defs>
        <radialGradient id={`gm-icon-${color}`} cx="0.36" cy="0.32" r="0.8">
          <stop offset="0" stopColor={color === 0 ? '#6B6B6B' : '#FFFFFF'} />
          <stop offset="1" stopColor={color === 0 ? '#050505' : '#C9C3B6'} />
        </radialGradient>
      </defs>
      <circle cx="10" cy="10" r="8.5" fill={`url(#gm-icon-${color})`} stroke={color === 0 ? '#000' : '#A8A193'} strokeWidth="0.8" />
    </svg>
  );
}

export const GomokuBoard = memo(function GomokuBoard({ size, board, lastIdx, dropIdx, winLine, preview, previewColor, interactive, onTap }: Props) {
  const W = P * 2 + (size - 1) * G;
  const pos = (i: number) => ({ x: P + (i % size) * G, y: P + Math.floor(i / size) * G });
  // Stones of the winning line in order along it, for the light sweep and the one-by-one lift.
  const sortedWin = [...winLine].sort((a, b) => a - b);
  const winOrder = new Map(sortedWin.map((idx, k) => [idx, k]));
  const hasWin = sortedWin.length >= 5;
  // When the winning stone is still falling, the celebration waits for it to land.
  const winStart = hasWin && dropIdx !== null && winOrder.has(dropIdx) ? 0.42 : 0.05;

  return (
    <div className="classic-board">
      <svg
        viewBox={`0 0 ${W} ${W}`}
        role="img"
        aria-label="五子棋棋盘"
        onPointerUp={(e) => {
          if (!interactive) return;
          const { x, y } = svgPoint(e, W, W);
          const c = Math.round((x - P) / G);
          const r = Math.round((y - P) / G);
          if (r < 0 || r >= size || c < 0 || c >= size) return;
          onTap(r * size + c);
        }}
        style={{ cursor: interactive ? 'pointer' : 'default' }}
      >
        <WoodDefs id="gm" />
        <defs>
          <radialGradient id="gm-glint">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="1" />
            <stop offset="0.4" stopColor="#FEF3C7" stopOpacity="0.8" />
            <stop offset="1" stopColor="#FCD34D" stopOpacity="0" />
          </radialGradient>
        </defs>
        <WoodSurface id="gm" width={W} height={W} />
        <g stroke="#3B2612" strokeOpacity={0.85}>
          {Array.from({ length: size }, (_, k) => (
            <g key={k}>
              <line x1={P} y1={P + k * G} x2={P + (size - 1) * G} y2={P + k * G} strokeWidth={k === 0 || k === size - 1 ? 2.2 : 1.1} />
              <line x1={P + k * G} y1={P} x2={P + k * G} y2={P + (size - 1) * G} strokeWidth={k === 0 || k === size - 1 ? 2.2 : 1.1} />
            </g>
          ))}
        </g>
        {GOMOKU_STARS.map((i) => {
          const { x, y } = pos(i);
          return <circle key={i} cx={x} cy={y} r={4.2} fill="#3B2612" />;
        })}
        <g fontSize={10} fontWeight={700} fill="#6B4A26" textAnchor="middle" dominantBaseline="central">
          {Array.from({ length: size }, (_, k) => (
            <g key={k}>
              <text x={P + k * G} y={P - 18}>{COLS[k]}</text>
              <text x={P - 19} y={P + k * G}>{size - k}</text>
            </g>
          ))}
        </g>

        {board.map((v, i) => {
          if (v !== 0 && v !== 1) return null;
          const { x, y } = pos(i);
          const drop = i === dropIdx;
          const winAt = winOrder.get(i);
          const dim = hasWin && winAt === undefined;
          return (
            <g key={i} transform={`translate(${x} ${y})`} className={dim ? 'gm-dim' : undefined} style={dim ? { animationDelay: `${winStart + 0.2}s` } : undefined}>
              <circle cx={1.6} cy={2.2} r={18} fill="#000" opacity={0.22} className={drop ? 'gm-drop-shadow' : undefined} />
              {drop && <circle r={18} fill="none" stroke={v === 0 ? '#3B2612' : '#FFF8E7'} strokeWidth={2.4} className="gm-ripple" />}
              <g className={winAt !== undefined ? 'gm-win-pop' : undefined} style={winAt !== undefined ? { animationDelay: `${winStart + winAt * 0.11}s` } : undefined}>
                <g className={drop ? 'gm-drop' : undefined}>
                  <circle r={18} fill={`url(#gm-${v === 0 ? 'black' : 'white'})`} stroke={v === 0 ? '#000' : '#A8A193'} strokeWidth={0.8} />
                  {winAt !== undefined && (
                    <circle r={21} fill="none" stroke="#FBBF24" strokeWidth={3.4} className="gm-win-ring" style={{ animationDelay: `${winStart + winAt * 0.11}s` }} />
                  )}
                  {i === lastIdx && <circle r={5.8} fill="#E11D48" stroke="#fff" strokeWidth={1.8} />}
                </g>
              </g>
            </g>
          );
        })}

        {hasWin && (() => {
          const a = pos(sortedWin[0]);
          const b = pos(sortedWin[sortedWin.length - 1]);
          const len = Math.hypot(b.x - a.x, b.y - a.y);
          const deg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
          return (
            <g transform={`translate(${a.x} ${a.y}) rotate(${deg})`} pointerEvents="none">
              <g className="gm-band" style={{ animationDelay: `${winStart}s` }}>
                <line x1={0} y1={0} x2={len} y2={0} stroke="#FCD34D" strokeWidth={11} strokeLinecap="round" opacity={0.5} />
                <line x1={0} y1={0} x2={len} y2={0} stroke="#FFF7D6" strokeWidth={3.2} strokeLinecap="round" opacity={0.95} />
              </g>
              <g className="gm-glint" style={{ animationDelay: `${winStart + 0.5}s`, ['--len' as string]: `${len}px` }}>
                <circle r={16} fill="url(#gm-glint)" />
              </g>
            </g>
          );
        })()}

        {preview !== null && board[preview] === -1 && (() => {
          const { x, y } = pos(preview);
          return (
            <g pointerEvents="none">
              <line x1={x} y1={P} x2={x} y2={P + (size - 1) * G} stroke="#E11D48" strokeWidth={1.4} strokeDasharray="4 5" opacity={0.7} />
              <line x1={P} y1={y} x2={P + (size - 1) * G} y2={y} stroke="#E11D48" strokeWidth={1.4} strokeDasharray="4 5" opacity={0.7} />
              <circle cx={x} cy={y} r={18} fill={`url(#gm-${previewColor === 0 ? 'black' : 'white'})`} opacity={0.6} />
              <circle cx={x} cy={y} r={21} fill="none" stroke="#E11D48" strokeWidth={2.4} />
            </g>
          );
        })()}
      </svg>
    </div>
  );
});
