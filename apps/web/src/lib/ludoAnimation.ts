import {
  BOARD_CENTER,
  getPieceBoardCoord,
  GOAL_PROGRESS,
  isOwnColorProgress,
  LAST_JUMP_PROGRESS,
  LUDO_COLOR_META,
  RING_COORDS,
  RING_STEPS,
  SHORTCUT_END_PROGRESS,
  SHORTCUT_START_PROGRESS,
  toGlobalRingIndex,
  type GridCoord,
  type LudoColor,
  type LudoState,
} from '@partygame/shared';

/**
 * Turns two consecutive server states into a short client-side animation script:
 * the dice tumble, the mover walking tile by tile, same-color jumps, shortcut flights,
 * and pieces knocked back to their hangar.
 */

export type SegmentKind = 'step' | 'takeoff' | 'jump' | 'flight' | 'knockback' | 'hold';

export interface Segment {
  kind: SegmentKind;
  from: GridCoord;
  to: GridCoord;
  t0: number;
  t1: number;
  /** Peak height of the hop arc in board units. */
  lift: number;
}

export interface Track {
  id: string;
  color: LudoColor;
  pieceIds: number[];
  segments: Segment[];
}

export interface BurstEffect {
  id: string;
  at: GridCoord;
  color: string;
  t: number;
}

export type SoundCue = 'dice' | 'diceHit' | 'step' | 'jump' | 'flight' | 'capture' | 'takeoff' | 'finish';

export interface Transition {
  to: LudoState;
  duration: number;
  dice: { value: number; t1: number } | null;
  tracks: Track[];
  bursts: BurstEffect[];
  sounds: Array<{ t: number; cue: SoundCue }>;
}

export interface PieceOverride {
  x: number;
  y: number;
  lift: number;
  heading: number;
  spin: number;
  scale: number;
  kind: SegmentKind;
  trailFrom?: GridCoord;
}

/** Length of one dice throw (drop, two bounces, roll, settle). */
export const DICE_ROLL_MS = 1150;
/** Fractions of a throw at which the dice touches the board. */
export const DICE_IMPACTS = [0.34, 0.54, 0.66] as const;
const STEP_MS = 165;
const TAKEOFF_MS = 420;
const JUMP_MS = 420;
const FLIGHT_MS = 760;
/** Knocked back to the hangar: slow enough to follow where the plane goes. */
const KNOCKBACK_MS = 1300;

const CENTER: GridCoord = { x: BOARD_CENTER, y: BOARD_CENTER };

export function headingTo(from: GridCoord, to: GridCoord): number {
  if (from.x === to.x && from.y === to.y) return 0;
  return (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI + 90;
}

/** Which way a resting piece's nose points: along its route, toward where it goes next. */
export function restingHeading(color: LudoColor, progress: number, at: GridCoord): number {
  if (progress === -2) return headingTo(at, CENTER);
  if (progress === -1) return headingTo(at, RING_COORDS[toGlobalRingIndex(color, 1)!]);
  if (progress >= 1 && progress < RING_STEPS) {
    const idx = toGlobalRingIndex(color, progress)!;
    return headingTo(at, RING_COORDS[(idx + 1) % 52]);
  }
  if (progress === RING_STEPS) return headingTo(at, getPieceBoardCoord(color, 0, RING_STEPS + 1));
  return headingTo(at, CENTER);
}

const coordOf = (color: LudoColor, pieceId: number, progress: number) =>
  getPieceBoardCoord(color, pieceId, progress);

function sameGame(a: LudoState, b: LudoState): boolean {
  if (a.startedAt !== b.startedAt) return false;
  if (a.players.length !== b.players.length) return false;
  const dt = b.turnCount - a.turnCount;
  return dt === 0 || dt === 1;
}

/** Tile-by-tile progress values for a roll, bouncing back off the goal. */
function walkPath(start: number, roll: number): number[] {
  const path: number[] = [];
  let cur = start === -1 ? 0 : start;
  let dir = 1;
  for (let i = 0; i < roll; i++) {
    if (cur + dir > GOAL_PROGRESS) dir = -1;
    cur += dir;
    path.push(cur);
  }
  return path;
}

/** Jump / flight chain the engine applies after landing (assuming nothing bounces the mover). */
function specialChain(landing: number): Array<{ kind: 'jump' | 'flight'; to: number }> {
  if (landing < 1 || landing > RING_STEPS) return [];
  if (landing === SHORTCUT_START_PROGRESS) {
    return [
      { kind: 'flight', to: SHORTCUT_END_PROGRESS },
      { kind: 'jump', to: SHORTCUT_END_PROGRESS + 4 },
    ];
  }
  if (isOwnColorProgress(landing) && landing <= LAST_JUMP_PROGRESS) {
    const chain: Array<{ kind: 'jump' | 'flight'; to: number }> = [{ kind: 'jump', to: landing + 4 }];
    if (landing + 4 === SHORTCUT_START_PROGRESS) chain.push({ kind: 'flight', to: SHORTCUT_END_PROGRESS });
    return chain;
  }
  return [];
}

function knockbackSegment(from: GridCoord, to: GridCoord, t0: number): Segment {
  // Arc height follows the distance, so short hops home don't fly off the top of the board
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const lift = Math.max(45, Math.min(130, dist * 0.45));
  return { kind: 'knockback', from, to, t0, t1: t0 + KNOCKBACK_MS, lift };
}

function distToSegment(p: GridCoord, a: GridCoord, b: GridCoord): { d: number; u: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const u = len2 === 0 ? 1 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return { d: Math.hypot(a.x + dx * u - p.x, a.y + dy * u - p.y), u };
}

export function buildTransition(prev: LudoState, next: LudoState): Transition | null {
  if (!sameGame(prev, next)) return null;

  const tracks: Track[] = [];
  const bursts: BurstEffect[] = [];
  const sounds: Transition['sounds'] = [];
  let t = 0;
  let dice: Transition['dice'] = null;

  const actorIdx = prev.currentTurnIdx;
  const actorPrev = prev.players[actorIdx];
  const actorNext = next.players[actorIdx];
  if (!actorPrev || !actorNext) return null;

  if (prev.phase === 'roll') {
    // A roll: tumble the dice. A third six may also send the lead plane home.
    if (next.lastRoll === null) return null;
    dice = { value: next.lastRoll, t1: DICE_ROLL_MS };
    sounds.push({ t: DICE_IMPACTS[0] * DICE_ROLL_MS, cue: 'dice' });
    sounds.push({ t: DICE_IMPACTS[1] * DICE_ROLL_MS, cue: 'diceHit' });
    t = DICE_ROLL_MS;
    const sent = actorPrev.pieces.filter((p, i) => p.progress !== actorNext.pieces[i].progress);
    for (const piece of sent) {
      const from = coordOf(actorPrev.color, piece.id, piece.progress);
      const to = coordOf(actorPrev.color, piece.id, -2);
      tracks.push({
        id: `pen-${piece.id}`,
        color: actorPrev.color,
        pieceIds: [piece.id],
        segments: [knockbackSegment(from, to, t)],
      });
      bursts.push({ id: `pen-${piece.id}`, at: from, color: LUDO_COLOR_META[actorPrev.color].hex, t });
      sounds.push({ t, cue: 'capture' });
    }
    const duration = t + (sent.length ? KNOCKBACK_MS : 0);
    return { to: next, duration, dice, tracks, bursts, sounds };
  }

  if (prev.phase !== 'move' || prev.lastRoll === null) return null;
  const roll = prev.lastRoll;

  const changed = actorPrev.pieces.filter((p, i) => p.progress !== actorNext.pieces[i].progress);
  if (changed.length === 0) return { to: next, duration: 0, dice: null, tracks, bursts, sounds };

  const p0 = changed[0].progress;
  const p1 = actorNext.pieces.find((p) => p.id === changed[0].id)!.progress;
  const pieceIds = changed.map((p) => p.id);
  const color = actorPrev.color;
  const segments: Segment[] = [];

  if (p0 === -2) {
    // Takeoff: hangar -> launch pad
    const from = coordOf(color, pieceIds[0], -2);
    const to = coordOf(color, pieceIds[0], -1);
    segments.push({ kind: 'takeoff', from, to, t0: 0, t1: TAKEOFF_MS, lift: 70 });
    sounds.push({ t: 0, cue: 'takeoff' });
    t = TAKEOFF_MS;
  } else {
    let cur = p0;
    for (const step of walkPath(p0, roll)) {
      const from = coordOf(color, pieceIds[0], cur);
      const to = coordOf(color, pieceIds[0], step);
      segments.push({ kind: 'step', from, to, t0: t, t1: t + STEP_MS, lift: 16 });
      sounds.push({ t, cue: 'step' });
      t += STEP_MS;
      cur = step;
    }

    // Same-color jumps / shortcut flight (stop early if the mover was bounced home).
    const chain = specialChain(cur);
    const bouncedHome = p1 === -2;
    for (const link of chain) {
      if (!bouncedHome && cur === p1) break;
      if (bouncedHome && stackBlocks(next, actorIdx, color, cur, pieceIds.length)) break;
      const from = coordOf(color, pieceIds[0], cur);
      const to = coordOf(color, pieceIds[0], link.to);
      const ms = link.kind === 'flight' ? FLIGHT_MS : JUMP_MS;
      segments.push({ kind: link.kind, from, to, t0: t, t1: t + ms, lift: link.kind === 'flight' ? 46 : 58 });
      sounds.push({ t, cue: link.kind === 'flight' ? 'flight' : 'jump' });
      t += ms;
      cur = link.to;
    }

    if (bouncedHome) {
      const from = coordOf(color, pieceIds[0], cur);
      bursts.push({ id: 'bounce', at: from, color: LUDO_COLOR_META[color].hex, t });
      sounds.push({ t, cue: 'capture' });
      segments.push(knockbackSegment(from, coordOf(color, pieceIds[0], -2), t));
      t += KNOCKBACK_MS;
    } else if (cur !== p1) {
      // Unexpected route: hop straight to the final tile.
      const from = coordOf(color, pieceIds[0], cur);
      segments.push({ kind: 'jump', from, to: coordOf(color, pieceIds[0], p1), t0: t, t1: t + JUMP_MS, lift: 40 });
      t += JUMP_MS;
    }
    if (p1 === GOAL_PROGRESS) sounds.push({ t: t - STEP_MS, cue: 'finish' });
  }

  tracks.push({ id: `mv-${color}-${pieceIds.join('')}`, color, pieceIds, segments });
  let duration = t;

  // Opponents sent home: they get hit when the mover passes over / lands on them.
  next.players.forEach((pl, idx) => {
    if (idx === actorIdx) return;
    const before = prev.players[idx];
    const victims = before.pieces.filter(
      (p, i) => p.progress >= 1 && pl.pieces[i].progress === -2,
    );
    for (const victim of victims) {
      const at = coordOf(pl.color, victim.id, victim.progress);
      let hitT = t;
      for (const seg of segments) {
        if (seg.kind === 'knockback') continue;
        const { d, u } = distToSegment(at, seg.from, seg.to);
        const onPath = seg.kind === 'flight' ? d < 26 : d < 4 && u > 0.5;
        if (onPath) {
          hitT = seg.t0 + (seg.t1 - seg.t0) * u;
          break;
        }
      }
      tracks.push({
        id: `hit-${pl.color}-${victim.id}`,
        color: pl.color,
        pieceIds: [victim.id],
        segments: [
          { kind: 'hold', from: at, to: at, t0: 0, t1: hitT, lift: 0 },
          knockbackSegment(at, coordOf(pl.color, victim.id, -2), hitT),
        ],
      });
      bursts.push({ id: `hit-${pl.color}-${victim.id}`, at, color: LUDO_COLOR_META[actor(prev).color].hex, t: hitT });
      sounds.push({ t: hitT, cue: 'capture' });
      duration = Math.max(duration, hitT + KNOCKBACK_MS);
    }
  });

  return { to: next, duration, dice: null, tracks, bursts, sounds };
}

const actor = (s: LudoState) => s.players[s.currentTurnIdx];

/** True if an opponent stack bigger than the mover sits on this progress tile in `next`. */
function stackBlocks(
  next: LudoState,
  actorIdx: number,
  color: LudoColor,
  progress: number,
  size: number,
): boolean {
  const ring = toGlobalRingIndex(color, progress);
  if (ring === null) return false;
  return next.players.some(
    (pl, idx) =>
      idx !== actorIdx &&
      pl.pieces.filter((p) => toGlobalRingIndex(pl.color, p.progress) === ring).length > size,
  );
}

const easeInOut = (u: number) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);

/** Where every animated piece is at time `t` (ms into the transition). */
export function sampleTracks(tracks: Track[], t: number): Map<string, PieceOverride> {
  const out = new Map<string, PieceOverride>();
  for (const track of tracks) {
    const segs = track.segments;
    if (segs.length === 0) continue;
    let seg = segs[segs.length - 1];
    let u = 1;
    if (t <= segs[0].t0) {
      seg = segs[0];
      u = 0;
    } else {
      for (const s of segs) {
        if (t < s.t1) {
          seg = s;
          u = t <= s.t0 ? 0 : (t - s.t0) / (s.t1 - s.t0);
          break;
        }
      }
    }
    const eased = easeInOut(u);
    const x = seg.from.x + (seg.to.x - seg.from.x) * eased;
    const y = seg.from.y + (seg.to.y - seg.from.y) * eased;
    const lift = Math.sin(Math.PI * u) * seg.lift;
    const moving = seg.kind !== 'hold' && !(seg.from.x === seg.to.x && seg.from.y === seg.to.y);
    const heading = moving ? headingTo(seg.from, seg.to) : NaN;
    const spin = seg.kind === 'knockback' ? easeInOut(u) * 360 : 0;
    const scale =
      seg.kind === 'flight' ? 1 + 0.32 * Math.sin(Math.PI * u) : 1 + lift / 260;
    out.set(track.id, {
      x,
      y,
      lift,
      heading,
      spin,
      scale,
      kind: seg.kind,
      trailFrom: seg.kind === 'flight' && u > 0 && u < 1 ? seg.from : undefined,
    });
  }
  return out;
}
