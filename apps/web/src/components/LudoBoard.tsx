import { memo, useEffect, useRef, useState } from 'react';
import {
  ALL_LUDO_COLORS,
  BOARD_CENTER,
  COLOR_QUARTER,
  getPieceBoardCoord,
  getRingTileColor,
  GOAL_PROGRESS,
  HANGAR_COORDS,
  HANGAR_RECT_TOP,
  LUDO_COLOR_META,
  QUARTER_RING_COORDS,
  RING_COORDS,
  rotateCoord,
  SHORTCUT_END_PROGRESS,
  SHORTCUT_START_PROGRESS,
  toGlobalRingIndex,
  type LudoColor,
  type LudoState,
} from '@partygame/shared';
import {
  headingTo,
  restingHeading,
  type BurstEffect,
  type PieceOverride,
  type Track,
} from '../lib/ludoAnimation';
import { Dice3D } from './Dice3D';

interface LudoBoardProps {
  state: LudoState;
  movablePieceIds: number[];
  mySeatIndex: number | null;
  onSelectPiece: (pieceId: number) => void;
  /** Animation state from useLudoPlayback (optional). */
  tracks?: Track[];
  overrides?: Map<string, PieceOverride>;
  bursts?: BurstEffect[];
  t?: number;
  /** The dice sits on the board, in the open sky next to the current player's hangar. */
  dice?: {
    value: number | null;
    rollKey: number;
    canRoll: boolean;
    /** Roll sent, waiting for the server's result. */
    pending: boolean;
    onRoll: () => void;
  };
  /** Fixed board size in px (tablets and desktops); phones size the board to the screen width. */
  size?: number;
}

/** Open area beside blue's hangar (top quarter); rotated per color like everything else. */
const DICE_SPOT_TOP = { x: 552, y: 396 };
/** Dice edge length in board units (fits the open L between the home lane and the track). */
const DICE_UNITS = 84;

/**
 * Standard 飞行棋 board. All geometry lives in a 950x950 space (see shared/board.ts).
 * Shapes are drawn for the top quarter (blue) and rotated 90° per color.
 * Narrow track tiles are 50 units wide, so plane tokens stay a bit under that.
 */
const VIEW_MIN = 30;
const VIEW_SIZE = 890;

const TOKEN_R_TRACK = 21;
const TOKEN_R_HANGAR = 27;
const TOKEN_R_GOAL = 19;

/** Tile outlines of the top quarter, index-aligned with QUARTER_RING_COORDS. */
const QUARTER_TILE_PATHS: string[] = [
  'M450,50 H500 V150 H450 Z', // 0 lane tip
  'M500,50 H550 V150 H500 Z',
  'M550,50 H600 V150 H550 Z',
  'M600,50 L700,150 H600 Z', // 3 corner triangle (entry tile)
  'M600,150 H700 V200 H600 Z',
  'M600,200 H700 V250 H600 Z',
  'M600,250 H700 L614.64,335.36 A50,50 0 0 1 600,300 Z', // 6 inner corner, outer half
  'M700,250 V350 H650 A50,50 0 0 1 614.64,335.36 Z', // 7 inner corner, inner half
  'M700,250 H750 V350 H700 Z',
  'M750,250 H800 V350 H750 Z',
  'M800,250 L900,350 H800 Z', // 10 corner triangle
  'M800,350 H900 V400 H800 Z',
  'M800,400 H900 V450 H800 Z',
];

/** Top home lane strip (lane tip -> arrow head at the center). */
const HOME_STRIP_PATH =
  'M450,50 V395.36 L423.24,385.36 L475,475 L526.76,385.36 L500,395.36 V50 Z';
const HOME_LANE_Y = [178.7, 228.7, 278.7, 328.7, 378.7];
const GOAL_Y = 428.7;

/**
 * Launch pad: the outer half of the corner square next to the entry tile,
 * inset 7 units so its dashed outline clears the track outline and the hangar.
 */
const LAUNCH_PAD_POINTS = '617,57 693,57 693,133';

/** Top-down plane silhouette centered at (0,0), nose up, roughly 60 units tall / 56 wide. */
const PLANE_PATH =
  'M0,-30 C4,-30 5,-24 5,-18 L5,-6 L28,6 L28,12 L5,6 L4,20 L12,26 L12,30 L0,27 L-12,30 L-12,26 L-4,20 L-5,6 L-28,12 L-28,6 L-5,-6 L-5,-18 C-5,-24 -4,-30 0,-30 Z';

const STAR_PATH =
  'M0,-15 L4.4,-5.4 L14.3,-4.6 L6.8,2.2 L8.8,12.1 L0,7 L-8.8,12.1 L-6.8,2.2 L-14.3,-4.6 L-4.4,-5.4 Z';

const rotate = (color: LudoColor) =>
  `rotate(${COLOR_QUARTER[color] * 90} ${BOARD_CENTER} ${BOARD_CENTER})`;

const BURST_MS = 750;

/* ------------------------------------------------------------------ */
/* Static board art (re-rendered only when the turn / players change)  */
/* ------------------------------------------------------------------ */

const BoardArt = memo(function BoardArt({
  activeKey,
  turnColor,
}: {
  activeKey: string;
  turnColor: LudoColor | null;
}) {
  const activeColors = new Set(activeKey.split(','));
  const hangar = HANGAR_RECT_TOP;
  const topSlots = HANGAR_COORDS.blue;
  const shortcuts = ALL_LUDO_COLORS.map((color) => ({
    color,
    from: RING_COORDS[toGlobalRingIndex(color, SHORTCUT_START_PROGRESS)!],
    to: RING_COORDS[toGlobalRingIndex(color, SHORTCUT_END_PROGRESS)!],
  }));

  return (
    <>
      <defs>
        <clipPath id="ludo-board-clip">
          <rect x={VIEW_MIN} y={VIEW_MIN} width={VIEW_SIZE} height={VIEW_SIZE} rx="24" />
        </clipPath>
        <filter id="ludo-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#3B2A14" floodOpacity="0.22" />
        </filter>
        <filter id="ludo-token-shadow" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="0" dy="2.5" stdDeviation="2" floodColor="#1F160C" floodOpacity="0.38" />
        </filter>
        <filter id="ludo-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <radialGradient id="ludo-vignette" cx="50%" cy="50%" r="70%">
          <stop offset="55%" stopColor="#FFFDF8" stopOpacity="0" />
          <stop offset="100%" stopColor="#E9DCC3" stopOpacity="0.55" />
        </radialGradient>
        {ALL_LUDO_COLORS.map((color) => {
          const meta = LUDO_COLOR_META[color];
          return (
            <g key={color}>
              <marker
                id={`arrow-${color}`}
                viewBox="0 0 10 10"
                refX="6"
                refY="5"
                markerWidth="3.2"
                markerHeight="3.2"
                orient="auto"
              >
                <path d="M0,0 L10,5 L0,10 Z" fill={meta.borderHex} />
              </marker>
              <radialGradient id={`token-${color}`} cx="40%" cy="35%" r="70%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="100%" stopColor={meta.lightHex} />
              </radialGradient>
            </g>
          );
        })}
      </defs>

      {/* Board surface: sky artwork on cream, with a soft frame */}
      <g clipPath="url(#ludo-board-clip)">
        <rect x={VIEW_MIN} y={VIEW_MIN} width={VIEW_SIZE} height={VIEW_SIZE} fill="#FBF4E6" />
        <image
          href="/assets/ludo-board-bg.jpg"
          x={VIEW_MIN}
          y={VIEW_MIN}
          width={VIEW_SIZE}
          height={VIEW_SIZE}
          preserveAspectRatio="xMidYMid slice"
          opacity="0.8"
        />
        <rect x={VIEW_MIN} y={VIEW_MIN} width={VIEW_SIZE} height={VIEW_SIZE} fill="url(#ludo-vignette)" />
      </g>
      {/* Printed double border, like a real folding game board */}
      <rect
        x={VIEW_MIN + 9}
        y={VIEW_MIN + 9}
        width={VIEW_SIZE - 18}
        height={VIEW_SIZE - 18}
        rx="16"
        fill="none"
        stroke="#C79A5B"
        strokeWidth="3"
        opacity="0.75"
      />
      <rect
        x={VIEW_MIN + 15}
        y={VIEW_MIN + 15}
        width={VIEW_SIZE - 30}
        height={VIEW_SIZE - 30}
        rx="12"
        fill="none"
        stroke="#C79A5B"
        strokeWidth="1.2"
        opacity="0.6"
      />

      {/* Track bed: white outline under the ring + home lanes so the route reads as one piece */}
      <g filter="url(#ludo-shadow)">
        {[0, 1, 2, 3].map((quarter) => (
          <g key={`bed-q${quarter}`} transform={`rotate(${quarter * 90} ${BOARD_CENTER} ${BOARD_CENTER})`}>
            {QUARTER_TILE_PATHS.map((d, j) => (
              <path key={j} d={d} fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="10" strokeLinejoin="round" />
            ))}
            <path d={HOME_STRIP_PATH} fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="10" strokeLinejoin="round" />
          </g>
        ))}
      </g>

      {/* Hangars (corners) and launch pads — inset so they clear the track outline */}
      {ALL_LUDO_COLORS.map((color) => {
        const meta = LUDO_COLOR_META[color];
        const inactive = !activeColors.has(color);
        const isTurn = turnColor === color;
        return (
          <g key={`hangar-${color}`} transform={rotate(color)} opacity={inactive ? 0.4 : 1}>
            {isTurn && (
              <rect
                x={hangar.x}
                y={hangar.y}
                width={hangar.size}
                height={hangar.size}
                rx="24"
                fill={meta.hex}
                filter="url(#ludo-glow)"
                className="animate-pulse"
              />
            )}
            <rect
              x={hangar.x}
              y={hangar.y}
              width={hangar.size}
              height={hangar.size}
              rx="24"
              fill={meta.hex}
              filter="url(#ludo-shadow)"
            />
            <rect
              x={hangar.x + 9}
              y={hangar.y + 9}
              width={hangar.size - 18}
              height={hangar.size - 18}
              rx="17"
              fill={meta.lightHex}
            />
            <path
              d={PLANE_PATH}
              transform={`translate(${hangar.x + hangar.size / 2} ${hangar.y + hangar.size / 2}) scale(1)`}
              fill={meta.hex}
              opacity="0.14"
            />
            {topSlots.map((s, i) => (
              <circle
                key={i}
                cx={s.x}
                cy={s.y}
                r="31"
                fill="#FFFFFF"
                stroke={meta.hex}
                strokeWidth="3"
                strokeDasharray="6 5"
                strokeOpacity="0.55"
              />
            ))}
            <polygon
              points={LAUNCH_PAD_POINTS}
              fill="#FFFDF8"
              fillOpacity="0.92"
              stroke={meta.hex}
              strokeWidth="3.5"
              strokeDasharray="7 5"
              strokeLinejoin="round"
            />
            <path
              d="M-8,-10 L5,0 L-8,10"
              transform="translate(672 78) rotate(135)"
              fill="none"
              stroke={meta.hex}
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        );
      })}

      {/* Home lanes: colored strip from the lane tip to the arrow head at the center */}
      {ALL_LUDO_COLORS.map((color) => {
        const meta = LUDO_COLOR_META[color];
        return (
          <g key={`lane-${color}`} transform={rotate(color)}>
            <path d={HOME_STRIP_PATH} fill={meta.hex} />
            <path d="M455,150 V392 M495,150 V392" stroke="#FFFFFF" strokeWidth="2" opacity="0.35" />
            {HOME_LANE_Y.map((y) => (
              <g key={y}>
                <line x1="452" x2="498" y1={y - 25} y2={y - 25} stroke="#FFFFFF" strokeWidth="2.5" opacity="0.55" />
                <path
                  d="M-9,-5 L0,5 L9,-5"
                  transform={`translate(475 ${y})`}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            ))}
            <circle cx="475" cy={GOAL_Y} r="19" fill="#FFFDF8" stroke={meta.borderHex} strokeWidth="2" />
            <path d={PLANE_PATH} transform={`translate(475 ${GOAL_Y}) rotate(180) scale(0.48)`} fill={meta.hex} />
          </g>
        );
      })}

      {/* Outer ring: 52 colored tiles, cycling blue / green / red / yellow */}
      {[0, 1, 2, 3].map((quarter) => (
        <g key={`ring-q${quarter}`} transform={`rotate(${quarter * 90} ${BOARD_CENTER} ${BOARD_CENTER})`}>
          {QUARTER_TILE_PATHS.map((d, j) => {
            const idx = quarter * 13 + j;
            const meta = LUDO_COLOR_META[getRingTileColor(idx)];
            const c = QUARTER_RING_COORDS[j];
            return (
              <g key={`ring-${idx}`}>
                <path d={d} fill={meta.hex} stroke="#FFFFFF" strokeWidth="3" strokeLinejoin="round" />
                <circle cx={c.x} cy={c.y} r="16" fill="#FFFFFF" fillOpacity="0.22" stroke="#FFFFFF" strokeOpacity="0.75" strokeWidth="2" />
              </g>
            );
          })}
        </g>
      ))}

      {/* Shortcut flight routes (dashed, crossing the opposite color's home lane) */}
      {shortcuts.map(({ color, from, to }) => {
        const meta = LUDO_COLOR_META[color];
        const len = Math.hypot(to.x - from.x, to.y - from.y);
        const ux = (to.x - from.x) / len;
        const uy = (to.y - from.y) / len;
        const x1 = from.x + ux * 22;
        const y1 = from.y + uy * 22;
        const x2 = to.x - ux * 27;
        const y2 = to.y - uy * 27;
        return (
          <g key={`flight-${color}`} opacity={activeColors.has(color) ? 1 : 0.4}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#FFFFFF" strokeWidth="10" strokeLinecap="round" opacity="0.8" />
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={meta.borderHex}
              strokeWidth="5.5"
              strokeLinecap="round"
              strokeDasharray="1 10"
              markerEnd={`url(#arrow-${color})`}
            />
            <path
              d={PLANE_PATH}
              transform={`translate(${from.x} ${from.y}) rotate(${headingTo(from, to)}) scale(0.5)`}
              fill="#FFFFFF"
            />
          </g>
        );
      })}

      {/* Center medallion where the four arrow heads meet */}
      <circle cx={BOARD_CENTER} cy={BOARD_CENTER} r="21" fill="#FFFDF8" stroke="#F0C35A" strokeWidth="4" />
      <path
        d={STAR_PATH}
        transform={`translate(${BOARD_CENTER} ${BOARD_CENTER + 1}) scale(0.95)`}
        fill="#F2B90F"
        stroke="#B7791F"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />

      <BoardMaterial />
    </>
  );
});

/**
 * Physical finish over the printed artwork (but under the pieces): cardboard grain,
 * the fold creases of a board that folds in four, and a soft laminated sheen.
 */
function BoardMaterial() {
  const min = VIEW_MIN;
  const max = VIEW_MIN + VIEW_SIZE;
  const c = BOARD_CENTER;
  return (
    // No wrapping <g clipPath>: a clipped group is isolated, and the texture's multiply
    // blend would then have nothing underneath to blend with. Each layer clips itself.
    <g pointerEvents="none">
      <defs>
        <linearGradient id="ludo-sheen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.32" />
          <stop offset="38%" stopColor="#FFFFFF" stopOpacity="0.04" />
          <stop offset="62%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="100%" stopColor="#3B2A14" stopOpacity="0.1" />
        </linearGradient>
        <linearGradient id="ludo-crease-v" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#3B2A14" stopOpacity="0" />
          <stop offset="46%" stopColor="#3B2A14" stopOpacity="0.1" />
          <stop offset="50%" stopColor="#3B2A14" stopOpacity="0.2" />
          <stop offset="54%" stopColor="#FFFFFF" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="ludo-crease-h" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3B2A14" stopOpacity="0" />
          <stop offset="46%" stopColor="#3B2A14" stopOpacity="0.08" />
          <stop offset="50%" stopColor="#3B2A14" stopOpacity="0.16" />
          <stop offset="54%" stopColor="#FFFFFF" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="ludo-bevel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#3B2A14" stopOpacity="0.35" />
        </linearGradient>
      </defs>

      {/* Cardboard / linen grain */}
      <image
        href="/assets/board-texture.jpg"
        x={min}
        y={min}
        width={VIEW_SIZE}
        height={VIEW_SIZE}
        preserveAspectRatio="xMidYMid slice"
        clipPath="url(#ludo-board-clip)"
        style={{ mixBlendMode: 'multiply' }}
        opacity="0.85"
      />

      {/* Fold creases (board folds in four) */}
      <rect x={c - 7} y={min} width="14" height={VIEW_SIZE} fill="url(#ludo-crease-v)" clipPath="url(#ludo-board-clip)" />
      <rect x={min} y={c - 7} width={VIEW_SIZE} height="14" fill="url(#ludo-crease-h)" clipPath="url(#ludo-board-clip)" />

      {/* Laminated sheen + cut-edge bevel */}
      <rect x={min} y={min} width={VIEW_SIZE} height={VIEW_SIZE} rx="24" fill="url(#ludo-sheen)" />
      <rect
        x={min + 1.5}
        y={min + 1.5}
        width={max - min - 3}
        height={max - min - 3}
        rx="23"
        fill="none"
        stroke="url(#ludo-bevel)"
        strokeWidth="3"
      />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Tokens and effects                                                  */
/* ------------------------------------------------------------------ */

interface TokenView {
  key: string;
  color: LudoColor;
  x: number;
  y: number;
  r: number;
  heading: number;
  lift: number;
  scale: number;
  spin: number;
  count: number;
  isMovable: boolean;
  target: number;
  trailFrom?: { x: number; y: number };
  airborne: boolean;
}

/**
 * A flat plane piece (white disc, colored rim, plane on top). Pieces sharing a tile are drawn
 * as a flat stack: the lower discs peek out below the top one, so it reads as stacked upward
 * without any 3D shading.
 */
function PlaneToken({ v, onSelect }: { v: TokenView; onSelect: (id: number) => void }) {
  const meta = LUDO_COLOR_META[v.color];
  const r = v.r * v.scale;
  const layers = Math.max(1, Math.min(4, v.count));
  const step = r * 0.3; // how much each lower disc peeks out
  const planeScale = (r * 1.55) / 60;
  const ty = v.y - v.lift;
  // Keep the whole stack centred on the tile: the top disc rises as layers are added
  const topY = ty - ((layers - 1) * step) / 2;
  const hit = Math.max(v.r + 12, 34);

  const disc = (cy: number, key: string | number, withShadow: boolean) => (
    <g key={key} filter={withShadow && !v.airborne ? 'url(#ludo-token-shadow)' : undefined}>
      <circle cx={v.x} cy={cy} r={r} fill={`url(#token-${v.color})`} stroke={meta.borderHex} strokeWidth={r * 0.13} />
    </g>
  );

  return (
    <g
      className={v.isMovable ? 'cursor-pointer' : undefined}
      onClick={() => v.isMovable && onSelect(v.target)}
      role={v.isMovable ? 'button' : undefined}
      aria-label={
        v.isMovable ? `${meta.name}${layers > 1 ? `${layers}架叠放的` : ''}飞机，点击移动` : undefined
      }
    >
      {v.trailFrom && (
        <line
          x1={v.trailFrom.x}
          y1={v.trailFrom.y}
          x2={v.x}
          y2={v.y}
          stroke={meta.hex}
          strokeWidth="9"
          strokeLinecap="round"
          opacity="0.35"
        />
      )}
      {v.airborne && (
        <ellipse
          cx={v.x}
          cy={v.y + v.r * 0.35}
          rx={v.r * Math.max(0.45, 0.95 - v.lift / 220)}
          ry={v.r * Math.max(0.18, 0.36 - v.lift / 600)}
          fill="#1F160C"
          opacity={Math.max(0.1, 0.3 - v.lift / 600)}
        />
      )}
      {v.isMovable && (
        <circle cx={v.x} cy={v.y} r={v.r + 9} fill={meta.hex} opacity="0.22" className="animate-piece-pulse" />
      )}
      <g className={v.isMovable ? 'animate-token-bob' : undefined}>
        <g transform={`rotate(${v.spin} ${v.x} ${topY})`}>
          {/* Lower discs, bottom first; only the bottom one casts the drop shadow */}
          {Array.from({ length: layers - 1 }, (_, i) => {
            const depth = layers - 1 - i; // bottom-most first
            return disc(topY + depth * step, `under-${i}`, i === 0);
          })}
          {disc(topY, 'top', layers === 1)}
          <path
            d={PLANE_PATH}
            transform={`translate(${v.x} ${topY}) rotate(${v.heading}) scale(${planeScale})`}
            fill={meta.hex}
            stroke={meta.borderHex}
            strokeWidth={1.2 / planeScale}
            strokeLinejoin="round"
          />
        </g>
      </g>
      {v.isMovable && (
        <>
          <circle cx={v.x} cy={v.y} r={v.r + 5} fill="none" stroke="#2C241D" strokeWidth="3.5" className="animate-piece-pulse" />
          <circle cx={v.x} cy={v.y} r={v.r + 5} fill="none" stroke="#FFFFFF" strokeWidth="1.5" className="animate-piece-pulse" />
          {/* Tap target covers the whole stack */}
          <rect
            x={v.x - hit}
            y={topY - hit}
            width={hit * 2}
            height={(layers - 1) * step + hit * 2}
            rx={hit}
            fill="transparent"
          />
        </>
      )}
    </g>
  );
}

function Burst({ b, t }: { b: BurstEffect; t: number }) {
  const u = (t - b.t) / BURST_MS;
  if (u < 0 || u > 1) return null;
  const ease = 1 - Math.pow(1 - u, 2);
  return (
    <g pointerEvents="none">
      <circle cx={b.at.x} cy={b.at.y} r={18 + 46 * ease} fill="none" stroke={b.color} strokeWidth={8 * (1 - u) + 1} opacity={1 - u} />
      <circle cx={b.at.x} cy={b.at.y} r={14 + 26 * ease} fill="#FFFFFF" opacity={0.75 * (1 - u)} />
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2 + 0.3;
        const r1 = 20 + 34 * ease;
        const r2 = 30 + 52 * ease;
        return (
          <line
            key={i}
            x1={b.at.x + Math.cos(a) * r1}
            y1={b.at.y + Math.sin(a) * r1}
            x2={b.at.x + Math.cos(a) * r2}
            y2={b.at.y + Math.sin(a) * r2}
            stroke={i % 2 ? '#F2B90F' : b.color}
            strokeWidth="6"
            strokeLinecap="round"
            opacity={1 - u}
          />
        );
      })}
    </g>
  );
}

export function LudoBoard({
  state,
  movablePieceIds,
  mySeatIndex,
  onSelectPiece,
  tracks = [],
  overrides,
  bursts = [],
  t = 0,
  dice,
  size,
}: LudoBoardProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [boardPx, setBoardPx] = useState(0);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBoardPx(el.clientWidth));
    ro.observe(el);
    setBoardPx(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const currentPlayer = state.players[state.currentTurnIdx];
  const isMyMovePhase =
    state.phase === 'move' && currentPlayer && currentPlayer.seatIndex === mySeatIndex;
  const activeKey = state.players.map((p) => p.color).join(',');
  const turnColor = state.phase !== 'finished' ? (currentPlayer?.color ?? null) : null;

  // Pieces currently driven by an animation track
  const animated = new Map<string, Track>();
  for (const tr of tracks) for (const id of tr.pieceIds) animated.set(`${tr.color}-${id}`, tr);

  const tokens: TokenView[] = [];
  for (const player of state.players) {
    const isCurrentOwner = currentPlayer?.seatIndex === player.seatIndex;
    const byPos = new Map<string, number[]>();
    for (const piece of player.pieces) {
      if (animated.has(`${player.color}-${piece.id}`)) continue;
      const c = getPieceBoardCoord(player.color, piece.id, piece.progress);
      const key =
        piece.progress === -2 ? `h-${player.color}-${piece.id}` : `${player.color}-${c.x}-${c.y}`;
      byPos.set(key, [...(byPos.get(key) ?? []), piece.id]);
    }
    for (const [key, pieceIds] of byPos.entries()) {
      const first = player.pieces.find((p) => p.id === pieceIds[0])!;
      const c = getPieceBoardCoord(player.color, first.id, first.progress);
      const r =
        first.progress === -2 ? TOKEN_R_HANGAR : first.progress === GOAL_PROGRESS ? TOKEN_R_GOAL : TOKEN_R_TRACK;
      tokens.push({
        key,
        color: player.color,
        x: c.x,
        y: c.y,
        r,
        heading: restingHeading(player.color, first.progress, c),
        lift: 0,
        scale: 1,
        spin: 0,
        count: pieceIds.length,
        isMovable:
          Boolean(isMyMovePhase && isCurrentOwner) && pieceIds.some((id) => movablePieceIds.includes(id)),
        target: pieceIds.find((id) => movablePieceIds.includes(id)) ?? pieceIds[0],
        airborne: false,
      });
    }
  }
  // Movable tokens on top of resting ones
  tokens.sort((a, b) => Number(a.isMovable) - Number(b.isMovable));

  // Animated tokens are drawn last, above everything
  for (const tr of tracks) {
    const o = overrides?.get(tr.id);
    const player = state.players.find((p) => p.color === tr.color);
    if (!o || !player) continue;
    const piece = player.pieces.find((p) => p.id === tr.pieceIds[0]);
    const heading = Number.isNaN(o.heading)
      ? piece
        ? restingHeading(tr.color, piece.progress, { x: o.x, y: o.y })
        : 0
      : o.heading;
    tokens.push({
      key: `anim-${tr.id}`,
      color: tr.color,
      x: o.x,
      y: o.y,
      r: TOKEN_R_TRACK,
      heading,
      lift: o.lift,
      scale: o.scale,
      spin: o.spin,
      count: tr.pieceIds.length,
      isMovable: false,
      target: tr.pieceIds[0],
      trailFrom: o.trailFrom,
      airborne: o.kind !== 'hold',
    });
  }

  const diceColor = turnColor;
  const diceSpot = diceColor ? rotateCoord(DICE_SPOT_TOP, COLOR_QUARTER[diceColor]) : null;
  const diceSize = Math.max(28, (boardPx * DICE_UNITS) / VIEW_SIZE);

  return (
    <div
      className={`board-physical mx-auto aspect-square rounded-[26px] p-[7px] ${size ? '' : 'ludo-board-frame w-full'}`}
      style={size ? { width: size } : undefined}
    >
      <div ref={boxRef} className="relative w-full h-full">
        <svg
          viewBox={`${VIEW_MIN} ${VIEW_MIN} ${VIEW_SIZE} ${VIEW_SIZE}`}
          className="w-full h-full rounded-[19px] select-none"
          role="img"
          aria-label="飞行棋棋盘"
        >
          <BoardArt activeKey={activeKey} turnColor={turnColor} />
          {tokens.map((v) => (
            <PlaneToken key={v.key} v={v} onSelect={onSelectPiece} />
          ))}
          {bursts.map((b) => (
            <Burst key={b.id} b={b} t={t} />
          ))}
        </svg>
        {dice && diceSpot && diceColor && boardPx > 0 && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-500 ease-out"
            style={{
              left: `${((diceSpot.x - VIEW_MIN) / VIEW_SIZE) * 100}%`,
              top: `${((diceSpot.y - VIEW_MIN) / VIEW_SIZE) * 100}%`,
            }}
          >
            <Dice3D
                size={diceSize}
              value={dice.value}
              rollKey={dice.rollKey}
              accent={LUDO_COLOR_META[diceColor].hex}
              canRoll={dice.canRoll}
              pending={dice.pending}
              onRoll={dice.onRoll}
            />
          </div>
        )}
      </div>
    </div>
  );
}
