import { memo } from 'react';
import { GOMOKU_STARS } from '@partygame/shared';
import { WoodDefs, WoodSurface, svgPoint } from '../classic/WoodBoard';

const P = 30; // margin to the first line
const G = 40; // line spacing
const COLS = 'ABCDEFGHJKLMNOP';

interface Props {
  size: number;
  board: number[];
  lastIdx: number | null;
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

export const GomokuBoard = memo(function GomokuBoard({ size, board, lastIdx, winLine, preview, previewColor, interactive, onTap }: Props) {
  const W = P * 2 + (size - 1) * G;
  const pos = (i: number) => ({ x: P + (i % size) * G, y: P + Math.floor(i / size) * G });
  const winSet = new Set(winLine);
  const sortedWin = [...winLine].sort((a, b) => a - b);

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
          return (
            <g key={i} className={i === lastIdx ? 'gm-stone-new' : undefined}>
              <circle cx={x + 1.6} cy={y + 2.2} r={18} fill="#000" opacity={0.22} />
              <circle cx={x} cy={y} r={18} fill={`url(#gm-${v === 0 ? 'black' : 'white'})`} stroke={v === 0 ? '#000' : '#A8A193'} strokeWidth={0.8} />
              {winSet.has(i) && <circle cx={x} cy={y} r={20.5} fill="none" stroke="#F59E0B" strokeWidth={3} />}
              {i === lastIdx && <circle cx={x} cy={y} r={5} fill="#E11D48" stroke="#fff" strokeWidth={1.2} />}
            </g>
          );
        })}

        {sortedWin.length >= 5 && (() => {
          const a = pos(sortedWin[0]);
          const b = pos(sortedWin[sortedWin.length - 1]);
          return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#F59E0B" strokeWidth={5} strokeLinecap="round" opacity={0.75} />;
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
