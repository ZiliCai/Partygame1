import { memo, type ReactElement } from 'react';
import { xqPieceName } from '@partygame/shared';
import { WoodDefs, WoodSurface, svgPoint } from '../classic/WoodBoard';

const P = 38;
const G = 58;
const W = P * 2 + 8 * G;
const H = P * 2 + 9 * G;
const R = 25.5;
const FONT = "'Kaiti SC','STKaiti','KaiTi','Songti SC','SimSun',serif";

interface Props {
  board: number[];
  /** Draw black at the bottom. */
  flipped: boolean;
  selected: number | null;
  targets: number[];
  lastMove: { from: number; to: number } | null;
  /** General in check, highlighted. */
  checkedKing: number | null;
  interactive: boolean;
  onTap: (cell: number) => void;
}

/** A single xiangqi piece as a small icon (for player cards and lists). */
export function XqPieceIcon({ cell, size = 22 }: { cell: number; size?: number }) {
  const red = cell > 0;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-label={xqPieceName(cell)}>
      <defs>
        <radialGradient id="xq-icon-face" cx="0.4" cy="0.35" r="0.8">
          <stop offset="0" stopColor="#FCEBC4" />
          <stop offset="1" stopColor="#D2A464" />
        </radialGradient>
      </defs>
      <circle cx="20" cy="21" r="18" fill="#000" opacity="0.2" />
      <circle cx="20" cy="20" r="18" fill="url(#xq-icon-face)" stroke="#8A5A2B" strokeWidth="1.2" />
      <circle cx="20" cy="20" r="14.5" fill="none" stroke={red ? '#B91C1C' : '#1F2937'} strokeWidth="1.4" />
      <text x="20" y="21" fontSize="19" fontWeight="700" fontFamily={FONT} fill={red ? '#B91C1C' : '#1F2937'} textAnchor="middle" dominantBaseline="central">
        {xqPieceName(cell)}
      </text>
    </svg>
  );
}

function Grid() {
  const x = (c: number) => P + c * G;
  const y = (r: number) => P + r * G;
  const lines: ReactElement[] = [];
  for (let r = 0; r < 10; r++) lines.push(<line key={`h${r}`} x1={x(0)} y1={y(r)} x2={x(8)} y2={y(r)} />);
  for (let c = 0; c < 9; c++) {
    if (c === 0 || c === 8) lines.push(<line key={`v${c}`} x1={x(c)} y1={y(0)} x2={x(c)} y2={y(9)} />);
    else {
      lines.push(<line key={`v${c}a`} x1={x(c)} y1={y(0)} x2={x(c)} y2={y(4)} />);
      lines.push(<line key={`v${c}b`} x1={x(c)} y1={y(5)} x2={x(c)} y2={y(9)} />);
    }
  }
  // Palaces.
  for (const [r0, r1] of [[0, 2], [7, 9]]) {
    lines.push(<line key={`p${r0}a`} x1={x(3)} y1={y(r0)} x2={x(5)} y2={y(r1)} />);
    lines.push(<line key={`p${r0}b`} x1={x(5)} y1={y(r0)} x2={x(3)} y2={y(r1)} />);
  }
  // Marks where cannons and soldiers start.
  const marks: Array<[number, number]> = [
    [2, 1], [2, 7], [7, 1], [7, 7],
    [3, 0], [3, 2], [3, 4], [3, 6], [3, 8],
    [6, 0], [6, 2], [6, 4], [6, 6], [6, 8],
  ];
  const d = 5;
  const l = 11;
  for (const [r, c] of marks) {
    for (const sx of [-1, 1]) {
      if ((c === 0 && sx < 0) || (c === 8 && sx > 0)) continue;
      for (const sy of [-1, 1]) {
        const cx = x(c) + sx * d;
        const cy = y(r) + sy * d;
        lines.push(
          <polyline key={`m${r}-${c}-${sx}-${sy}`} points={`${cx + sx * l},${cy} ${cx},${cy} ${cx},${cy + sy * l}`} fill="none" strokeWidth={1.4} />,
        );
      }
    }
  }
  return (
    <g stroke="#4A2C12" strokeWidth={1.5} strokeOpacity={0.9}>
      <rect x={P - 7} y={P - 7} width={8 * G + 14} height={9 * G + 14} fill="none" strokeWidth={3.2} />
      {lines}
    </g>
  );
}

export const XiangqiBoard = memo(function XiangqiBoard({ board, flipped, selected, targets, lastMove, checkedKing, interactive, onTap }: Props) {
  // Board cell → drawn position (black on the bottom when flipped).
  const pos = (cell: number) => {
    let r = Math.floor(cell / 9);
    let c = cell % 9;
    if (flipped) {
      r = 9 - r;
      c = 8 - c;
    }
    return { x: P + c * G, y: P + r * G };
  };
  const targetSet = new Set(targets);

  return (
    <div className="classic-board">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="象棋棋盘"
        style={{ cursor: interactive ? 'pointer' : 'default' }}
        onPointerUp={(e) => {
          if (!interactive) return;
          const { x, y } = svgPoint(e, W, H);
          let c = Math.round((x - P) / G);
          let r = Math.round((y - P) / G);
          if (r < 0 || r > 9 || c < 0 || c > 8) return;
          if (flipped) {
            r = 9 - r;
            c = 8 - c;
          }
          onTap(r * 9 + c);
        }}
      >
        <WoodDefs id="xq" />
        <WoodSurface id="xq" width={W} height={H} />
        <Grid />
        <g fontFamily={FONT} fontSize={30} fill="#5A3414" opacity={0.75} textAnchor="middle" dominantBaseline="central">
          <text x={P + 1.6 * G} y={P + 4.5 * G}>楚</text>
          <text x={P + 2.6 * G} y={P + 4.5 * G}>河</text>
          <text x={P + 5.4 * G} y={P + 4.5 * G}>汉</text>
          <text x={P + 6.4 * G} y={P + 4.5 * G}>界</text>
        </g>

        {lastMove && (() => {
          const { x, y } = pos(lastMove.from);
          const s = 13;
          const l = 7;
          return (
            <g stroke="#2563EB" strokeWidth={2.4} fill="none" opacity={0.85}>
              {[-1, 1].flatMap((sx) =>
                [-1, 1].map((sy) => (
                  <polyline key={`${sx}${sy}`} points={`${x + sx * s},${y + sy * (s - l)} ${x + sx * s},${y + sy * s} ${x + sx * (s - l)},${y + sy * s}`} />
                )),
              )}
            </g>
          );
        })()}

        {board.map((cell, i) => {
          if (cell === 0) return null;
          const { x, y } = pos(i);
          const red = cell > 0;
          const isSel = i === selected;
          const isLast = lastMove?.to === i;
          const lift = isSel ? -4 : 0;
          return (
            <g key={i} className={`xq-piece ${isSel ? 'is-selected' : ''}`} transform={`translate(0 ${lift})`}>
              {checkedKing === i && <circle cx={x} cy={y} r={R + 8} fill="#EF4444" opacity={0.45} className="xq-hint" />}
              <circle cx={x + 1.5} cy={y + 3 - lift} r={R} fill="#000" opacity={0.25} />
              <circle cx={x} cy={y} r={R} fill="url(#xq-piece)" stroke="#8A5A2B" strokeWidth={1.4} />
              <circle cx={x} cy={y} r={R - 4.5} fill="none" stroke={red ? '#B91C1C' : '#1F2937'} strokeWidth={1.6} />
              <text
                x={x}
                y={y + 1}
                fontSize={27}
                fontWeight={700}
                fontFamily={FONT}
                fill={red ? '#B91C1C' : '#1F2937'}
                textAnchor="middle"
                dominantBaseline="central"
              >
                {xqPieceName(cell)}
              </text>
              {isLast && <circle cx={x} cy={y} r={R + 2.5} fill="none" stroke="#2563EB" strokeWidth={2.6} />}
              {isSel && <circle cx={x} cy={y} r={R + 2.5} fill="none" stroke="#F59E0B" strokeWidth={3.4} />}
            </g>
          );
        })}

        {[...targetSet].map((t) => {
          const { x, y } = pos(t);
          return board[t] === 0 ? (
            <circle key={t} cx={x} cy={y} r={8} fill="#16A34A" stroke="#fff" strokeWidth={2} className="xq-hint" pointerEvents="none" />
          ) : (
            <circle key={t} cx={x} cy={y} r={R + 3} fill="none" stroke="#DC2626" strokeWidth={3.4} strokeDasharray="7 5" className="xq-hint" pointerEvents="none" />
          );
        })}
      </svg>
    </div>
  );
});
