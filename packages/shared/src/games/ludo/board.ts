import type { LudoColor } from './types.js';

/**
 * Board geometry of the standard Chinese 飞行棋 board.
 *
 * Coordinates are in board units on a 950 x 950 square (center 475,475), y pointing down.
 * The board has 4-fold rotational symmetry: the top quarter (blue's home lane side) is
 * defined once and rotated 90° clockwise for green, red and yellow.
 *
 * Layout (clockwise from the top):
 *   - yellow hangar top-left, blue top-right, green bottom-right, red bottom-left
 *   - each color's home lane sits on the board edge just anti-clockwise of its hangar
 *     (blue = top, green = right, red = bottom, yellow = left)
 *   - each color takes off from the half-tile next to its hangar and walks 50 ring tiles
 *     clockwise to the tip of its own home lane, then 5 lane tiles, then the goal.
 */
export interface GridCoord {
  x: number;
  y: number;
}

export const BOARD_SIZE = 950;
export const BOARD_CENTER = 475;

/** Progress model (per piece, relative to its own color). */
export const RING_STEPS = 50; // progress 1..50 on the outer ring (50 = tip of own home lane)
export const HOME_LANE_START = 51; // progress 51..55 = home lane
export const GOAL_PROGRESS = 56; // finished
/** Own-color ring tiles are at progress 2, 6, 10, ... 50. */
export const LAST_JUMP_PROGRESS = 46; // 46 -> 50 is the last same-color jump

export const ALL_LUDO_COLORS: LudoColor[] = ['red', 'yellow', 'blue', 'green'];

export const LUDO_COLOR_META: Record<
  LudoColor,
  { name: string; hex: string; lightHex: string; borderHex: string }
> = {
  red: { name: '红方', hex: '#E15241', lightHex: '#FDE8E5', borderHex: '#B93829' },
  yellow: { name: '黄方', hex: '#EAB308', lightHex: '#FEF9C3', borderHex: '#A16207' },
  blue: { name: '蓝方', hex: '#2563EB', lightHex: '#DBEAFE', borderHex: '#1D4ED8' },
  green: { name: '绿方', hex: '#16A34A', lightHex: '#DCFCE7', borderHex: '#15803D' },
};

export function assignLudoColors(playerCount: number): LudoColor[] {
  if (playerCount <= 2) {
    return ['red', 'blue'];
  }
  if (playerCount === 3) {
    return ['red', 'yellow', 'blue'];
  }
  return ['red', 'yellow', 'blue', 'green'];
}

/** How many 90° clockwise turns map the top quarter (blue) onto each color's quarter. */
export const COLOR_QUARTER: Record<LudoColor, number> = {
  blue: 0,
  green: 1,
  red: 2,
  yellow: 3,
};

/** Rotate a point 90° clockwise `turns` times around the board center. */
export function rotateCoord(c: GridCoord, turns: number): GridCoord {
  let { x, y } = c;
  const n = ((turns % 4) + 4) % 4;
  for (let i = 0; i < n; i++) {
    const nx = BOARD_CENTER - (y - BOARD_CENTER);
    const ny = BOARD_CENTER + (x - BOARD_CENTER);
    x = Math.round(nx * 100) / 100;
    y = Math.round(ny * 100) / 100;
  }
  return { x, y };
}

/**
 * Ring tile centers of the top quarter, clockwise, starting at the tip of blue's home lane.
 *  0      : lane tip (top middle)
 *  1, 2   : top edge, right of the tip
 *  3      : corner triangle (shares its square with blue's launch pad)
 *  4, 5   : going down next to the blue hangar
 *  6, 7   : inner corner, split diagonally
 *  8, 9   : going right below the blue hangar
 *  10     : corner triangle
 *  11, 12 : right edge, above the next lane tip
 */
export const QUARTER_RING_COORDS: GridCoord[] = [
  { x: 475, y: 85 },
  { x: 525, y: 100 },
  { x: 575, y: 100 },
  { x: 626.52, y: 123.48 },
  { x: 650, y: 175 },
  { x: 650, y: 225 },
  { x: 630.71, y: 278.7 },
  { x: 671.3, y: 319.29 },
  { x: 725, y: 300 },
  { x: 775, y: 300 },
  { x: 826.52, y: 323.48 },
  { x: 850, y: 375 },
  { x: 850, y: 425 },
];

/** 52 outer ring tile centers, clockwise, index 0 = top lane tip. */
export const RING_COORDS: GridCoord[] = [0, 1, 2, 3].flatMap((turns) =>
  QUARTER_RING_COORDS.map((c) => rotateCoord(c, turns)),
);

const RING_CYCLE: LudoColor[] = ['blue', 'green', 'red', 'yellow'];

export function getRingTileColor(ringIdx: number): LudoColor {
  const normalized = ((ringIdx % 52) + 52) % 52;
  return RING_CYCLE[normalized % 4];
}

/** Ring index of each color's first step after leaving the launch pad. */
export const ENTRY_RING_INDEX: Record<LudoColor, number> = {
  blue: 3,
  green: 16,
  red: 29,
  yellow: 42,
};

export const NEXT_CLOCKWISE_COLOR: Record<LudoColor, LudoColor> = {
  red: 'yellow',
  yellow: 'blue',
  blue: 'green',
  green: 'red',
};

/**
 * The shortcut flight of each color crosses the home lane of the opposite color.
 */
export const SHORTCUT_CROSS_COLOR: Record<LudoColor, LudoColor> = {
  red: 'blue',
  yellow: 'green',
  blue: 'red',
  green: 'yellow',
};

/**
 * Shortcut flight takes off at progress 18 (an own-color tile on the inner corner),
 * lands at progress 30 (the opposite inner corner), crossing the opposite color's
 * home lane at its 3rd lane tile (progress 53).
 */
export const SHORTCUT_START_PROGRESS = 18;
export const SHORTCUT_END_PROGRESS = 30;
export const SHORTCUT_CROSS_HOME_PROGRESS = 53;

/**
 * Blue's hangar (top-right corner); other colors are rotations of it.
 * Inset 8 units from the 700..900 x 50..250 cell so it keeps a gap from the track outline.
 */
export const HANGAR_RECT_TOP = { x: 708, y: 58, size: 184 };

const TOP_HANGAR_SLOTS: GridCoord[] = [
  { x: 750, y: 100 },
  { x: 850, y: 100 },
  { x: 750, y: 200 },
  { x: 850, y: 200 },
];

export const HANGAR_COORDS: Record<LudoColor, GridCoord[]> = Object.fromEntries(
  ALL_LUDO_COLORS.map((color) => [
    color,
    TOP_HANGAR_SLOTS.map((c) => rotateCoord(c, COLOR_QUARTER[color])),
  ]),
) as Record<LudoColor, GridCoord[]>;

/** Launch pad: the outer half of the corner square whose inner half is the entry tile. */
export const LAUNCH_PAD_TRIANGLE_TOP: GridCoord[] = [
  { x: 600, y: 50 },
  { x: 700, y: 50 },
  { x: 700, y: 150 },
];

export const LAUNCH_PAD_COORDS: Record<LudoColor, GridCoord> = Object.fromEntries(
  ALL_LUDO_COLORS.map((color) => [color, rotateCoord({ x: 668, y: 82 }, COLOR_QUARTER[color])]),
) as Record<LudoColor, GridCoord>;

/** Blue's home lane (top), progress 51..55, then 56 = goal at the arrow head. */
const TOP_HOME_STRETCH: GridCoord[] = [
  { x: 475, y: 178.7 },
  { x: 475, y: 228.7 },
  { x: 475, y: 278.7 },
  { x: 475, y: 328.7 },
  { x: 475, y: 378.7 },
  { x: 475, y: 428.7 },
];

export const HOME_STRETCH_COORDS: Record<LudoColor, GridCoord[]> = Object.fromEntries(
  ALL_LUDO_COLORS.map((color) => [
    color,
    TOP_HOME_STRETCH.map((c) => rotateCoord(c, COLOR_QUARTER[color])),
  ]),
) as Record<LudoColor, GridCoord[]>;

export function toGlobalRingIndex(color: LudoColor, progress: number): number | null {
  if (progress < 1 || progress > RING_STEPS) return null;
  return (ENTRY_RING_INDEX[color] + progress - 1) % 52;
}

/** True when the ring tile at this progress has the piece's own color (jump tile). */
export function isOwnColorProgress(progress: number): boolean {
  return progress >= 1 && progress <= RING_STEPS && progress % 4 === 2;
}

export function getPieceBoardCoord(
  color: LudoColor,
  pieceId: number,
  progress: number,
): GridCoord {
  if (progress === -2) {
    return HANGAR_COORDS[color][pieceId] ?? HANGAR_COORDS[color][0];
  }
  if (progress === -1) {
    return LAUNCH_PAD_COORDS[color];
  }
  if (progress >= 1 && progress <= RING_STEPS) {
    const idx = toGlobalRingIndex(color, progress)!;
    return RING_COORDS[idx];
  }
  const stretchIdx = Math.min(Math.max(progress - HOME_LANE_START, 0), 5);
  return HOME_STRETCH_COORDS[color][stretchIdx];
}
