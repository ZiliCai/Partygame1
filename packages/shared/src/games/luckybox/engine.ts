import type { GameEngine } from '../../engine/types.js';
import type { BotLevel, MatchParticipantResult, RoomSeat } from '../../types/common.js';
import { chooseLbBotAction } from './bot.js';
import {
  LB_BOX_POINTS,
  LB_LINES,
  LB_MOON_POINTS,
  LB_NUMBER_CARDS,
  LB_ROUNDS,
  LB_SOLO_MOONS,
  LB_STAR_POINTS,
  LB_START_BOLTS,
  LB_TURNS,
  lbBonusLabel,
  lbCard,
  lbDistance,
} from './data.js';
import type { LbAction, LbBox, LbConfig, LbFinal, LbPending, LbPlayer, LbState } from './types.js';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function copyState(s: LbState): LbState {
  const copy = JSON.parse(JSON.stringify(s)) as LbState;
  // Rooms saved by older versions can contain stars earned beyond the round cap.
  for (const p of copy.players) p.stars = p.stars.map(k => Math.min(3, k));
  return copy;
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function log(s: LbState, seatIndex: number, text: string, tone: 'info' | 'good' | 'round' = 'info') {
  s.seq += 1;
  s.logs.push({ id: s.seq, seatIndex, text, tone });
  if (s.logs.length > 120) s.logs.splice(0, s.logs.length - 120);
}

export const lbCurrent = (s: Pick<LbState, 'revealed'>) => s.revealed.at(-1) ?? null;
export const lbBoxFull = (b: LbBox) => b.marks.every(Boolean);
export const lbStarPoints = (stars: number) => LB_STAR_POINTS[Math.min(3, stars)];

/** Squares this player could cross for the revealed number: [box, cell, bolt cost]. */
export function lbMarkOptions(p: LbPlayer, n: number): Array<[number, number, number]> {
  const out: Array<[number, number, number]> = [];
  p.boxes.forEach((b, bi) => {
    const grid = lbCard(b.cardId).grid;
    b.marks.forEach((m, ci) => {
      if (m) return;
      const cost = lbDistance(grid[ci], n);
      if (cost <= p.bolts) out.push([bi, ci, cost]);
    });
  });
  return out;
}

/** Squares a pending bonus could land on. */
export function lbBonusTargets(p: LbPlayer, pend: LbPending): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  p.boxes.forEach((b, bi) => {
    const grid = lbCard(b.cardId).grid;
    b.marks.forEach((m, ci) => {
      if (!m && (pend.kind === 'wild' || grid[ci] === pend.n)) out.push([bi, ci]);
    });
  });
  return out;
}

/**
 * Cross a square and collect what it unlocks. Pure player-level rule, shared with the bots'
 * look-ahead. `round` is 1-based.
 */
export function lbCross(p: LbPlayer, bi: number, ci: number, round: number): string[] {
  const box = p.boxes[bi];
  const card = lbCard(box.cardId);
  box.marks[ci] = true;
  p.stats.crosses += 1;
  p.lastMarks.push([bi, ci]);
  const gained: string[] = [];
  LB_LINES.forEach((line, li) => {
    if (box.claimed[li] || !line.includes(ci) || !line.every((c) => box.marks[c])) return;
    box.claimed[li] = true;
    const b = card.lines[li];
    if (b.kind === 'star' && p.stars[round - 1] >= 3) return;
    gained.push(lbBonusLabel(b));
    if (b.kind === 'star') p.stars[round - 1] += 1;
    else if (b.kind === 'bolt') p.bolts += b.n;
    else if (b.kind === 'moon') p.moons += 1;
    else if (b.kind === 'num') p.pending.push({ kind: 'num', n: b.n });
    else p.pending.push({ kind: 'wild' });
  });
  if (box.doneRound === null && lbBoxFull(box)) {
    box.doneRound = round;
    p.stats.filled += 1;
    gained.push('划满一盒');
  }
  return gained;
}

/** Drop bonuses that can't land anywhere; auto-place a lone bonus with a single target. */
export function lbSettle(p: LbPlayer, round: number): string[] {
  const gained: string[] = [];
  for (let guard = 0; guard < 40; guard += 1) {
    p.pending = p.pending.filter((pd) => lbBonusTargets(p, pd).length > 0);
    if (p.pending.length !== 1) break;
    const t = lbBonusTargets(p, p.pending[0]);
    if (t.length !== 1) break;
    p.pending = [];
    gained.push(...lbCross(p, t[0][0], t[0][1], round));
  }
  if (p.status !== 'draft') p.status = p.pending.length ? 'bonus' : 'done';
  return gained;
}

function drawBoxes(s: LbState, k: number, rng: () => number): number[] {
  const out: number[] = [];
  for (let i = 0; i < k; i += 1) {
    if (s.boxDeck.length === 0) {
      s.boxDeck = shuffle(s.boxDiscard, rng);
      s.boxDiscard = [];
    }
    const id = s.boxDeck.shift();
    if (id !== undefined) out.push(id);
  }
  s.boxDeckCount = s.boxDeck.length;
  return out;
}

const newBox = (cardId: number): LbBox => ({
  cardId,
  marks: Array(9).fill(false),
  claimed: Array(6).fill(false),
  doneRound: null,
});

/* ------------------------------------------------------------------ */
/* Flow                                                                */
/* ------------------------------------------------------------------ */

export function getDefaultLbConfig(): LbConfig {
  return {};
}

function normalizeLbConfig(): LbConfig {
  return {};
}

export function createLbState(seats: RoomSeat[], _config: LbConfig = {}, rng: () => number = Math.random): LbState {
  const sorted = [...seats].sort((a, b) => a.seatIndex - b.seatIndex);
  const boxSets: 1 | 2 = sorted.length > 6 ? 2 : 1;
  const s: LbState = {
    phase: 'draft',
    round: 1,
    revealed: [],
    numberDeck: [],
    numberDeckCount: 0,
    boxDeck: shuffle(
      Array.from({ length: 60 * boxSets }, (_, i) => i),
      rng,
    ),
    boxDeckCount: 0,
    boxDiscard: [],
    boxSets,
    players: sorted.map((seat) => ({
      seatIndex: seat.seatIndex,
      userId: seat.userId,
      nickname: seat.nickname,
      avatarId: seat.avatarId,
      isBot: seat.isBot,
      boxes: [],
      bolts: LB_START_BOLTS,
      moons: 0,
      stars: Array(LB_ROUNDS).fill(0),
      boxPoints: Array(LB_ROUNDS).fill(0),
      status: 'draft',
      pending: [],
      offer: [],
      keep: 3,
      lastMarks: [],
      final: null,
      stats: { filled: 0, crosses: 0, boltsUsed: 0 },
    })),
    logs: [],
    seq: 0,
    startedAt: Date.now(),
    winnerSeatIndices: [],
  };
  for (const p of s.players) p.offer = drawBoxes(s, 5, rng);
  log(s, -1, '每人摸 5 张盒子卡，挑 3 张开局', 'round');
  return s;
}

function startRound(s: LbState, rng: () => number) {
  s.phase = 'play';
  s.numberDeck = shuffle([...LB_NUMBER_CARDS], rng).slice(0, LB_TURNS);
  s.revealed = [];
  log(s, -1, `第 ${s.round} 轮开始`, 'round');
  reveal(s, rng);
}

/** Flip the next number; seats with nothing they could cross sit this one out. */
function reveal(s: LbState, rng: () => number) {
  for (let guard = 0; guard < LB_TURNS + 1; guard += 1) {
    const n = s.numberDeck.shift();
    s.numberDeckCount = s.numberDeck.length;
    if (n === undefined) return endRound(s, rng);
    s.revealed.push(n);
    log(s, -1, `第 ${s.round} 轮第 ${s.revealed.length} 张：${n}`);
    for (const p of s.players) {
      p.lastMarks = [];
      p.status = lbMarkOptions(p, n).length > 0 ? 'mark' : 'done';
    }
    if (s.players.some((p) => p.status !== 'done')) return;
  }
}

function afterAction(s: LbState, rng: () => number) {
  if (s.players.some((p) => p.status !== 'done')) return;
  if (s.phase === 'draft') return startRound(s, rng);
  if (s.revealed.length < LB_TURNS) return reveal(s, rng);
  endRound(s, rng);
}

function endRound(s: LbState, rng: () => number) {
  const r = s.round;
  for (const p of s.players) {
    const done = p.boxes.filter((b) => b.doneRound === r);
    p.boxPoints[r - 1] = done.length * LB_BOX_POINTS[r - 1];
    const starPts = lbStarPoints(p.stars[r - 1]);
    if (done.length || starPts) {
      const parts = [done.length ? `划满 ${done.length} 盒 +${p.boxPoints[r - 1]}` : '', starPts ? `星星 +${starPts}` : ''].filter(Boolean);
      log(s, p.seatIndex, `${p.nickname}：${parts.join('，')}`, 'good');
    }
    s.boxDiscard.push(...done.map((b) => b.cardId));
    p.boxes = p.boxes.filter((b) => b.doneRound !== r);
    p.lastMarks = [];
  }
  if (r >= LB_ROUNDS) return finish(s);
  s.round = r + 1;
  s.phase = 'draft';
  s.revealed = [];
  for (const p of s.players) {
    p.offer = drawBoxes(s, 3, rng);
    p.keep = 1;
    p.status = 'draft';
  }
  log(s, -1, `第 ${r} 轮结束，每人摸 3 张新盒子留 1 张`, 'round');
}

export function lbMoonPoints(s: Pick<LbState, 'players'>, p: Pick<LbPlayer, 'moons'>): number {
  if (s.players.length === 1) return LB_SOLO_MOONS[Math.min(6, p.moons)];
  const all = s.players.map((x) => x.moons);
  const max = Math.max(...all);
  const min = Math.min(...all);
  let pts = 0;
  if (p.moons === max) pts += LB_MOON_POINTS;
  if (p.moons === min && s.players.length > 2) pts -= LB_MOON_POINTS;
  return pts;
}

/** Score as if the game ended now (live preview and final result). */
export function lbScore(s: Pick<LbState, 'players'>, p: LbPlayer): LbFinal {
  const stars = p.stars.reduce((t, k) => t + lbStarPoints(k), 0);
  // Boxes filled this round are still on the table until the round is scored.
  const boxes =
    p.boxPoints.reduce((t, k) => t + k, 0) +
    p.boxes.reduce((t, b) => t + (b.doneRound !== null ? LB_BOX_POINTS[b.doneRound - 1] : 0), 0);
  const crossed = p.boxes.filter((b) => !lbBoxFull(b)).reduce((t, b) => t + b.marks.filter(Boolean).length, 0);
  const leftover = Math.floor(crossed / 2);
  const moons = lbMoonPoints(s, p);
  return { stars, boxes, leftover, moons, total: stars + boxes + leftover + moons };
}

function finish(s: LbState) {
  s.phase = 'finished';
  s.revealed = [];
  for (const p of s.players) {
    p.final = lbScore(s, p);
    p.status = 'done';
    p.pending = [];
  }
  const ranked = rankPlayers(s);
  const top = ranked[0];
  s.winnerSeatIndices = ranked
    .filter((p) => p.final!.total === top.final!.total && p.moons === top.moons)
    .map((p) => p.seatIndex);
  log(s, -1, `终局：${ranked.map((p) => `${p.nickname} ${p.final!.total}`).join('，')}`, 'round');
}

function rankPlayers(s: LbState): LbPlayer[] {
  return [...s.players].sort(
    (a, b) => (b.final?.total ?? 0) - (a.final?.total ?? 0) || b.moons - a.moons || a.seatIndex - b.seatIndex,
  );
}

/* ------------------------------------------------------------------ */
/* Actions                                                             */
/* ------------------------------------------------------------------ */

const idxOfSeat = (s: LbState, seatIndex: number) => s.players.findIndex((p) => p.seatIndex === seatIndex);

export function lbLegalActions(s: LbState, idx: number): LbAction[] {
  const p = s.players[idx];
  if (!p || s.phase === 'finished') return [];
  if (p.status === 'draft') {
    // All keep-sets of the offer (C(5,3)=10 or 3).
    const out: LbAction[] = [];
    const pick = (start: number, cur: number[]) => {
      if (cur.length === p.keep) return void out.push({ type: 'draft', keep: [...cur] });
      for (let i = start; i < p.offer.length; i += 1) pick(i + 1, [...cur, p.offer[i]]);
    };
    pick(0, []);
    return out;
  }
  const n = lbCurrent(s);
  if (p.status === 'mark' && n !== null) {
    const opts = lbMarkOptions(p, n);
    const out: LbAction[] = opts.map(([box, cell]) => ({ type: 'mark', box, cell }));
    if (!opts.some(([, , c]) => c === 0)) out.push({ type: 'skip' });
    return out;
  }
  if (p.status === 'bonus') {
    return p.pending.flatMap((pd, i) => lbBonusTargets(p, pd).map(([box, cell]) => ({ type: 'bonus' as const, pending: i, box, cell })));
  }
  return [];
}

export function lbApply(state: LbState, seatIndex: number, action: LbAction, rng: () => number = Math.random): LbState {
  const s = copyState(state);
  const idx = idxOfSeat(s, seatIndex);
  const p = s.players[idx];
  if (!p) throw new Error('你不在这局里');
  if (s.phase === 'finished') throw new Error('对局已结束');
  if (!action || typeof action !== 'object') throw new Error('操作无效');

  if (action.type === 'draft') {
    if (p.status !== 'draft') throw new Error('现在不用选盒子');
    const keep = Array.isArray(action.keep) ? action.keep : [];
    if (keep.length !== p.keep || new Set(keep).size !== keep.length || !keep.every((id) => p.offer.includes(id))) {
      throw new Error(`请从摸到的盒子里选 ${p.keep} 张`);
    }
    p.boxes.push(...keep.map(newBox));
    s.boxDiscard.push(...p.offer.filter((id) => !keep.includes(id)));
    p.offer = [];
    p.status = 'done';
    afterAction(s, rng);
    return s;
  }

  const n = lbCurrent(s);
  if (action.type === 'mark') {
    if (p.status !== 'mark' || n === null) throw new Error('现在不能划这个数字');
    const opt = lbMarkOptions(p, n).find(([b, c]) => b === action.box && c === action.cell);
    if (!opt) throw new Error('这一格不能划');
    p.bolts -= opt[2];
    p.stats.boltsUsed += opt[2];
    const gained = lbCross(p, opt[0], opt[1], s.round);
    p.status = 'bonus';
    gained.push(...lbSettle(p, s.round));
    if (gained.length) log(s, p.seatIndex, `${p.nickname} 得到 ${gained.join('、')}`, 'good');
    afterAction(s, rng);
    return s;
  }

  if (action.type === 'bonus') {
    if (p.status !== 'bonus') throw new Error('没有待放的奖励');
    const pd = p.pending[action.pending];
    if (!pd || !lbBonusTargets(p, pd).some(([b, c]) => b === action.box && c === action.cell)) throw new Error('这一格放不了');
    p.pending.splice(action.pending, 1);
    const gained = lbCross(p, action.box, action.cell, s.round);
    gained.push(...lbSettle(p, s.round));
    if (gained.length) log(s, p.seatIndex, `${p.nickname} 连锁得到 ${gained.join('、')}`, 'good');
    afterAction(s, rng);
    return s;
  }

  if (action.type === 'skip') {
    if (p.status !== 'mark' || n === null) throw new Error('现在不能跳过');
    if (lbMarkOptions(p, n).some(([, , c]) => c === 0)) throw new Error('有能划的格子，必须划');
    p.status = 'done';
    afterAction(s, rng);
    return s;
  }
  throw new Error('未知操作');
}

/** Others' draft offers and the number deck are hidden; every sheet is public. */
export function projectLb(s: LbState, viewerSeatIndex: number | null): LbState {
  const v = copyState(s);
  v.numberDeck = [];
  v.boxDeck = [];
  v.boxDiscard = [];
  for (const p of v.players) {
    if (p.seatIndex !== viewerSeatIndex) p.offer = p.offer.map(() => -1);
  }
  return v;
}

export const lbActiveSeats = (s: LbState) => (s.phase === 'finished' ? [] : s.players.filter((p) => p.status !== 'done').map((p) => p.seatIndex));

export const luckyboxEngine: GameEngine<LbState, LbAction, LbConfig> = {
  gameType: 'luckybox',
  supportsBotLevels: true,
  getDefaultConfig: getDefaultLbConfig,
  normalizeConfig: normalizeLbConfig,
  createInitialState: createLbState,
  getLegalActions(state, seatIndex) {
    const idx = idxOfSeat(state, seatIndex);
    return idx < 0 ? [] : lbLegalActions(state, idx);
  },
  applyAction(state, seatIndex, action, rng = Math.random) {
    const next = lbApply(state, seatIndex, action, rng);
    return { state: next, finished: next.phase === 'finished' };
  },
  chooseBotAction(state, seatIndex, rng = Math.random, level: BotLevel = 'normal') {
    const idx = idxOfSeat(state, seatIndex);
    if (idx < 0 || state.players[idx].status === 'done' || state.phase === 'finished') return null;
    return chooseLbBotAction(projectLb(state, seatIndex), idx, rng, level);
  },
  getCurrentTurnSeat(state) {
    return lbActiveSeats(state)[0] ?? null;
  },
  getActiveSeats: lbActiveSeats,
  projectStateForViewer: projectLb,
  extractMatchResult(state) {
    const ranked = rankPlayers(state);
    let rank = 1;
    const participants: MatchParticipantResult[] = ranked.map((p, k) => {
      const previous = ranked[k - 1];
      if (previous && (p.final?.total !== previous.final?.total || p.moons !== previous.moons)) rank = k + 1;
      return {
        seatIndex: p.seatIndex,
        userId: p.userId,
        nickname: p.nickname,
        avatarId: p.avatarId,
        isBot: p.isBot,
        rank,
        score: p.final?.total ?? 0,
        stats: {
          score: p.final?.total ?? 0,
          filled: p.stats.filled,
          moons: p.moons,
          stars: p.final?.stars ?? 0,
        },
      };
    });
    return { winnerSeatIndex: state.winnerSeatIndices[0] ?? ranked[0].seatIndex, participants };
  },
};
