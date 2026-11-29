import type { BotLevel } from '../../types/common.js';
import { MOSAIC_COLORS, MOSAIC_FLOOR_PENALTIES } from './data.js';
import {
  mosaicColForColor,
  mosaicEndgameBonuses,
  mosaicFloorPenalty,
  mosaicLegalActions,
  mosaicPlacementPoints,
} from './rules.js';
import type {
  MosaicAction,
  MosaicColor,
  MosaicPatternLine,
  MosaicPlayerState,
  MosaicView,
} from './types.js';

function clonePlayer(p: MosaicPlayerState): MosaicPlayerState {
  return {
    ...p,
    lines: p.lines.map((l) => ({ ...l })),
    wall: p.wall.map((w) => [...w]),
    floor: [...p.floor],
    stats: { ...p.stats },
  };
}

function countPicked(
  factories: readonly (readonly MosaicColor[])[],
  center: readonly MosaicColor[],
  action: MosaicAction,
): number {
  const pool = action.source === 'center' ? center : factories[action.source] ?? [];
  let c = 0;
  for (const t of pool) if (t === action.color) c += 1;
  return c;
}

function applySimAction(
  factories: MosaicColor[][],
  center: MosaicColor[],
  firstInCenter: boolean,
  player: MosaicPlayerState,
  action: MosaicAction,
): { firstInCenter: boolean; tookFirst: boolean; overflow: number } {
  let picked = 0;
  let tookFirst = false;

  if (action.source === 'center') {
    const rest: MosaicColor[] = [];
    for (const t of center) {
      if (t === action.color) picked += 1;
      else rest.push(t);
    }
    center.length = 0;
    center.push(...rest);
    if (firstInCenter) {
      firstInCenter = false;
      tookFirst = true;
      if (player.floor.length < MOSAIC_FLOOR_PENALTIES.length) {
        player.floor.push('first');
      }
    }
  } else {
    const saucer = factories[action.source];
    for (const t of saucer) {
      if (t === action.color) picked += 1;
      else center.push(t);
    }
    factories[action.source] = [];
  }

  let overflow = 0;
  if (action.targetRow === -1) {
    overflow = picked;
    for (let i = 0; i < picked; i++) {
      if (player.floor.length < MOSAIC_FLOOR_PENALTIES.length) player.floor.push(action.color);
    }
  } else {
    const line = player.lines[action.targetRow];
    const cap = action.targetRow + 1;
    const fit = Math.min(picked, cap - line.count);
    overflow = picked - fit;
    line.color = action.color;
    line.count += fit;
    for (let i = 0; i < overflow; i++) {
      if (player.floor.length < MOSAIC_FLOOR_PENALTIES.length) player.floor.push(action.color);
    }
  }

  return { firstInCenter, tookFirst, overflow };
}

function visibleTableCounts(
  factories: readonly (readonly MosaicColor[])[],
  center: readonly MosaicColor[],
): Record<MosaicColor, number> {
  const avail: Record<MosaicColor, number> = {
    cobalt: 0,
    amber: 0,
    crimson: 0,
    jade: 0,
    ink: 0,
  };
  for (const f of factories) for (const c of f) avail[c] += 1;
  for (const c of center) avail[c] += 1;
  return avail;
}

function simulatePlayerRoundEnd(
  player: MosaicPlayerState,
  wallPattern: readonly (readonly MosaicColor[])[],
): {
  wall: boolean[][];
  wallPts: number;
  floorPen: number;
  netDelta: number;
  rowsDone: number;
  triggeredEnd: boolean;
} {
  const wall = player.wall.map((r) => [...r]);
  let wallPts = 0;
  let rowsDone = 0;
  let triggeredEnd = false;

  for (let r = 0; r < 5; r++) {
    const line: MosaicPatternLine = player.lines[r];
    const cap = r + 1;
    if (line.count === cap && line.color) {
      const col = mosaicColForColor(wallPattern, r, line.color);
      wall[r][col] = true;
      wallPts += mosaicPlacementPoints(wall, r, col);
    }
    if (wall[r].every(Boolean)) {
      rowsDone += 1;
      triggeredEnd = true;
    }
  }

  const floorPen = mosaicFloorPenalty(player.floor.length);
  const after = Math.max(0, player.score + wallPts + floorPen);
  return {
    wall,
    wallPts,
    floorPen,
    netDelta: after - player.score,
    rowsDone,
    triggeredEnd,
  };
}

function evaluateHardBoard(
  player: MosaicPlayerState,
  wallPattern: readonly (readonly MosaicColor[])[],
  availAfter: Record<MosaicColor, number>,
  tookFirst: boolean,
  maxOppScore: number,
  round: number,
): number {
  const baseBonus = mosaicEndgameBonuses(player.wall, wallPattern).bonus;
  const sim = simulatePlayerRoundEnd(player, wallPattern);
  const afterBonus = mosaicEndgameBonuses(sim.wall, wallPattern).bonus;

  // Primary objective: real points earned this round + real unlocked endgame bonus
  let value = (sim.netDelta + (afterBonus - baseBonus)) * 2.2;

  const colorCount: Record<MosaicColor, number> = { cobalt: 0, amber: 0, crimson: 0, jade: 0, ink: 0 };
  const colCounts = [0, 0, 0, 0, 0];
  let clusterScore = 0;

  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if (!sim.wall[r][c]) continue;
      colCounts[c] += 1;
      colorCount[wallPattern[r][c]] += 1;
      clusterScore += (2 - Math.abs(c - 2)) * 0.45 + (2 - Math.abs(r - 2)) * 0.22;
      if (c > 0 && sim.wall[r][c - 1]) clusterScore += 0.55;
      if (r > 0 && sim.wall[r - 1][c]) clusterScore += 0.65;
    }
  }

  // Smooth fractional potential toward +7 cols and +10 color sets (strictly subordinate to real points)
  for (let c = 0; c < 5; c++) {
    const n = colCounts[c];
    if (n === 4) value += 3.2;
    else if (n === 3) value += 1.3;
    else if (n === 2) value += 0.4;
  }
  for (const clr of MOSAIC_COLORS) {
    const n = colorCount[clr];
    if (n === 4) value += 4.2;
    else if (n === 3) value += 1.5;
    else if (n === 2) value += 0.45;
  }
  value += clusterScore;

  // Unfinished pattern lines: value is strictly smaller than completing a line, and late orphan tiles are penalized
  for (let r = 0; r < 5; r++) {
    const line = player.lines[r];
    const cap = r + 1;
    if (line.count > 0 && line.count < cap && line.color) {
      const need = cap - line.count;
      const col = mosaicColForColor(wallPattern, r, line.color);
      let futurePts = 1;
      if (col > 0 && sim.wall[r][col - 1]) futurePts += 0.8;
      if (col < 4 && sim.wall[r][col + 1]) futurePts += 0.8;
      if (r > 0 && sim.wall[r - 1][col]) futurePts += 0.9;
      if (r < 4 && sim.wall[r + 1][col]) futurePts += 0.9;

      const ratio = line.count / cap;
      if ((availAfter[line.color] ?? 0) >= need) {
        value += ratio * (1.2 + futurePts * 0.45);
      } else if (round >= 4 && cap >= 4) {
        value -= 1.1;
      } else {
        value += ratio * 0.65;
      }
    }
  }

  // Endgame tempo check
  if (sim.triggeredEnd) {
    const projectedTotal = player.score + sim.netDelta + afterBonus;
    if (projectedTotal >= maxOppScore + 2) value += 4.0;
    else if (projectedTotal + 3 < maxOppScore) value -= 3.5;
  }

  if (tookFirst) value += 0.9;
  return value;
}

function scoreEasy(view: MosaicView, player: MosaicPlayerState, action: MosaicAction): number {
  const count = countPicked(view.factories, view.center, action);
  if (action.targetRow === -1) return -25 - count * 4;
  const line = player.lines[action.targetRow];
  const space = action.targetRow + 1 - line.count;
  const overflow = Math.max(0, count - space);
  return count * 3.5 - overflow * 2.5 - action.targetRow * 0.4;
}

function scoreNormal(view: MosaicView, me: MosaicPlayerState, action: MosaicAction): number {
  const factories = view.factories.map((f) => [...f]);
  const center = [...view.center];
  const p = clonePlayer(me);
  applySimAction(factories, center, view.firstPlayerTokenInCenter, p, action);
  const sim = simulatePlayerRoundEnd(p, view.wallPattern);

  let val = sim.netDelta * 1.15;
  for (let r = 0; r < 5; r++) {
    const line = p.lines[r];
    if (line.count > 0 && line.count < r + 1) {
      val += (line.count / (r + 1)) * 0.95;
    }
  }
  if (action.targetRow === -1) val -= 2.2;
  return val;
}

function worstFloorDamageIfNext(
  factories: MosaicColor[][],
  center: MosaicColor[],
  firstInCenter: boolean,
  opp: MosaicPlayerState,
  wallPattern: MosaicColor[][],
): number {
  const tempView: Pick<MosaicView, 'phase' | 'currentSeat' | 'factories' | 'center' | 'wallPattern' | 'players'> = {
    phase: 'draft',
    currentSeat: opp.seatIndex,
    factories,
    center,
    wallPattern,
    players: [opp],
  };
  const oppActions = mosaicLegalActions(tempView, opp.seatIndex);
  if (oppActions.length === 0) return 0;

  let bestFloor = -999;
  let bestDelta = -999;
  for (const act of oppActions) {
    const f2 = factories.map((x) => [...x]);
    const c2 = [...center];
    const p2 = clonePlayer(opp);
    applySimAction(f2, c2, firstInCenter, p2, act);
    const sim = simulatePlayerRoundEnd(p2, wallPattern);
    if (sim.netDelta > bestDelta) {
      bestDelta = sim.netDelta;
      bestFloor = sim.floorPen;
    }
  }
  return bestFloor < -2 ? -bestFloor * 0.55 : 0;
}

export function mosaicBot(view: MosaicView, level: BotLevel, rng: () => number): MosaicAction | null {
  const actions = mosaicLegalActions(view, view.currentSeat);
  if (actions.length === 0) return null;
  if (actions.length === 1) return actions[0];

  const me = view.players.find((p) => p.seatIndex === view.currentSeat);
  if (!me) return actions[0];

  if (level === 'easy') {
    if (rng() < 0.35) {
      return actions[Math.floor(rng() * actions.length)];
    }
    let best = actions[0];
    let bestScore = -Infinity;
    for (const act of actions) {
      const s = scoreEasy(view, me, act) + rng() * 0.35;
      if (s > bestScore) {
        bestScore = s;
        best = act;
      }
    }
    return best;
  }

  if (level === 'normal') {
    let best = actions[0];
    let bestScore = -Infinity;
    for (const act of actions) {
      const s = scoreNormal(view, me, act) + rng() * 1.4;
      if (s > bestScore) {
        bestScore = s;
        best = act;
      }
    }
    return best;
  }

  // Hard AI: exact round points + endgame bonuses + cluster + late floor-trap lookahead
  const myIdx = view.players.findIndex((p) => p.seatIndex === view.currentSeat);
  const nextOpp = view.players[(myIdx + 1) % view.players.length];
  let maxOppScore = 0;
  for (const p of view.players) {
    if (p.seatIndex !== view.currentSeat && p.score > maxOppScore) maxOppScore = p.score;
  }

  const distinctPiles =
    view.factories.reduce((acc, f) => acc + new Set(f).size, 0) + new Set(view.center).size;
  const checkEndTrap = distinctPiles <= 6;

  let best = actions[0];
  let bestVal = -Infinity;

  for (const act of actions) {
    const f = view.factories.map((x) => [...x]);
    const c = [...view.center];
    const myCopy = clonePlayer(me);
    const res = applySimAction(f, c, view.firstPlayerTokenInCenter, myCopy, act);
    const availAfter = visibleTableCounts(f, c);

    let val = evaluateHardBoard(
      myCopy,
      view.wallPattern,
      availAfter,
      res.tookFirst,
      maxOppScore,
      view.round,
    );

    if (checkEndTrap && (f.some((x) => x.length > 0) || c.length > 0)) {
      val += worstFloorDamageIfNext(
        f,
        c,
        res.firstInCenter,
        clonePlayer(nextOpp),
        view.wallPattern,
      );
    }

    val += rng() * 0.01;
    if (val > bestVal) {
      bestVal = val;
      best = act;
    }
  }

  return best;
}
