import { MOSAIC_COLORS, MOSAIC_FLOOR_PENALTIES } from './data.js';
import type { MosaicAction, MosaicColor, MosaicPlayerState, MosaicState, MosaicView } from './types.js';

export function mosaicColForColor(
  wallPattern: readonly (readonly MosaicColor[])[],
  row: number,
  color: MosaicColor,
): number {
  return wallPattern[row]?.indexOf(color) ?? -1;
}

export function mosaicCanPlaceOnRow(
  player: Pick<MosaicPlayerState, 'lines' | 'wall'>,
  wallPattern: readonly (readonly MosaicColor[])[],
  color: MosaicColor,
  row: number,
): string | null {
  if (!Number.isInteger(row) || row < -1 || row > 4) {
    return '目标备砖行无效';
  }
  if (row === -1) return null;

  const col = mosaicColForColor(wallPattern, row, color);
  if (col < 0) return '花墙格子布局异常';
  if (player.wall[row][col]) {
    return `第 ${row + 1} 行花墙已贴有同色瓷砖`;
  }
  const line = player.lines[row];
  const capacity = row + 1;
  if (line.color !== null && line.color !== color) {
    return `第 ${row + 1} 行备砖槽已摆放其他颜色`;
  }
  if (line.count >= capacity) {
    return `第 ${row + 1} 行备砖槽已满`;
  }
  return null;
}

/**
 * Compute score earned when placing a tile onto `(row, col)` of an already-updated wall (`wall[row][col] === true`).
 * Isolated tile scores 1; horizontal-only or vertical-only scores contiguous run length;
 * intersection of both scores `horizontalRun + verticalRun`.
 */
export function mosaicPlacementPoints(wall: readonly (readonly boolean[])[], row: number, col: number): number {
  let h = 1;
  for (let c = col - 1; c >= 0 && wall[row][c]; c--) h += 1;
  for (let c = col + 1; c < 5 && wall[row][c]; c++) h += 1;

  let v = 1;
  for (let r = row - 1; r >= 0 && wall[r][col]; r--) v += 1;
  for (let r = row + 1; r < 5 && wall[r][col]; r++) v += 1;

  if (h > 1 && v > 1) return h + v;
  if (h > 1) return h;
  if (v > 1) return v;
  return 1;
}

export function mosaicFloorPenalty(floorCount: number): number {
  const n = Math.min(MOSAIC_FLOOR_PENALTIES.length, Math.max(0, floorCount));
  let sum = 0;
  for (let i = 0; i < n; i++) sum += MOSAIC_FLOOR_PENALTIES[i];
  return sum;
}

export function mosaicEndgameBonuses(
  wall: readonly (readonly boolean[])[],
  wallPattern: readonly (readonly MosaicColor[])[],
): { rowsDone: number; colsDone: number; setsDone: number; bonus: number } {
  let rowsDone = 0;
  let colsDone = 0;
  const colorCounts: Record<MosaicColor, number> = {
    cobalt: 0,
    amber: 0,
    crimson: 0,
    jade: 0,
    ink: 0,
  };

  for (let r = 0; r < 5; r++) {
    if (wall[r].every(Boolean)) rowsDone += 1;
    for (let c = 0; c < 5; c++) {
      if (wall[r][c]) {
        const clr = wallPattern[r][c];
        colorCounts[clr] += 1;
      }
    }
  }

  for (let c = 0; c < 5; c++) {
    let full = true;
    for (let r = 0; r < 5; r++) {
      if (!wall[r][c]) {
        full = false;
        break;
      }
    }
    if (full) colsDone += 1;
  }

  let setsDone = 0;
  for (const clr of MOSAIC_COLORS) {
    if (colorCounts[clr] >= 5) setsDone += 1;
  }

  return {
    rowsDone,
    colsDone,
    setsDone,
    bonus: rowsDone * 2 + colsDone * 7 + setsDone * 10,
  };
}

export function mosaicLegalActions(
  state: Pick<MosaicState | MosaicView, 'phase' | 'currentSeat' | 'factories' | 'center' | 'wallPattern' | 'players'>,
  seat: number,
): MosaicAction[] {
  if (state.phase !== 'draft' || seat !== state.currentSeat) return [];
  const actor = state.players.find((p) => p.seatIndex === seat);
  if (!actor) return [];

  const sources: Array<{ source: 'center' | number; tiles: MosaicColor[] }> = [];
  for (let f = 0; f < state.factories.length; f++) {
    if (state.factories[f].length > 0) {
      sources.push({ source: f, tiles: state.factories[f] });
    }
  }
  if (state.center.length > 0) {
    sources.push({ source: 'center', tiles: state.center });
  }

  const actions: MosaicAction[] = [];
  for (const { source, tiles } of sources) {
    const seen = new Set<MosaicColor>(tiles);
    for (const color of seen) {
      for (let row = 0; row < 5; row++) {
        if (mosaicCanPlaceOnRow(actor, state.wallPattern, color, row) === null) {
          actions.push({ type: 'pick', source, color, targetRow: row });
        }
      }
      actions.push({ type: 'pick', source, color, targetRow: -1 });
    }
  }
  return actions;
}
