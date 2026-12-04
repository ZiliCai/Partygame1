import type { DrawConfig, DrawState, DrawStroke, DrawStrokeMsg, DrawWord } from './types.js';
import { DRAW_WORDS } from './words.js';

/** 画笔颜色（按序号传），最后一格是纸的颜色，橡皮擦就是用它画。 */
export const DRAW_PALETTE = [
  '#1F1A17', '#7A7470', '#E53935', '#FB8C00', '#FDD835', '#43A047',
  '#1E88E5', '#4FC3F7', '#8E24AA', '#F48FB1', '#8D6E63', '#FFCC99',
] as const;
export const DRAW_PAPER = '#FFFFFF';
/** 粗细：千分之几个画布宽。 */
export const DRAW_SIZES = [4, 9, 18, 34] as const;
/** 画布宽高比（宽 / 高）。 */
export const DRAW_ASPECT = 4 / 3;
/** 归一化坐标的上限。 */
export const DRAW_COORD_MAX = 1000;

export const DRAW_ROUND_OPTIONS = [1, 2, 3] as const;
export const DRAW_SECONDS_OPTIONS = [60, 80, 100, 120] as const;
export const DRAW_DEFAULT_CONFIG: DrawConfig = { rounds: 2, drawSeconds: 80 };

/** 选词时间。 */
export const DRAW_CHOOSE_MS = 15_000;
/** 公布答案停留的时间。 */
export const DRAW_REVEAL_MS = 6_000;
/** 一批最多几个数（x、y 各算一个）。 */
export const DRAW_BATCH_MAX = 120;
/** 一次画画最多几笔、几个点：防止有人把房间刷爆。 */
export const DRAW_MAX_STROKES = 400;
export const DRAW_MAX_INK = 8_000;
/** 猜词最长几个字。 */
export const DRAW_GUESS_MAX = 30;
/** 桌上留多少条话。 */
export const DRAW_MESSAGES_MAX = 80;
/** 画的人：每有一个人猜对得几分。 */
export const DRAW_DRAWER_POINTS = 3;

/** 第 k 个（从 0 数）猜对的人得几分：10、8、7、6、5，之后都是 4。 */
export function drawGuessPoints(k: number): number {
  if (k <= 0) return 10;
  return Math.max(4, 9 - k);
}

export function normalizeDrawConfig(raw: unknown): DrawConfig {
  const cfg = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Partial<DrawConfig>) : {};
  const rounds = (DRAW_ROUND_OPTIONS as readonly unknown[]).includes(cfg.rounds) ? (cfg.rounds as number) : DRAW_DEFAULT_CONFIG.rounds;
  const drawSeconds = (DRAW_SECONDS_OPTIONS as readonly unknown[]).includes(cfg.drawSeconds)
    ? (cfg.drawSeconds as number)
    : DRAW_DEFAULT_CONFIG.drawSeconds;
  return { rounds, drawSeconds };
}

/** 去掉空白和标点、统一全半角和大小写，再比较。 */
export function drawNormalize(text: string): string {
  return text.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
}

/** 答案前后多出这些字也算猜对，比如「是熊猫吗」。 */
const FILLER = new Set([...'是吗吧呢啊呀嘛哦么了的个一只吧']);

function editDistance(a: string, b: string): number {
  const x = [...a];
  const y = [...b];
  let prev = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    const cur = [i];
    for (let j = 1; j <= y.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[y.length];
}

/**
 * 判一句猜词：
 * - correct：猜对；
 * - hidden：带着答案但不算对（比如「熊猫眼」），不给别人看，以免泄底；
 * - close：差一个字（四个字以上差两个字），猜的人会收到「接近了」；
 * - wrong：猜错。
 */
export function drawJudge(text: string, word: string): 'correct' | 'hidden' | 'close' | 'wrong' {
  const g = drawNormalize(text);
  const a = drawNormalize(word);
  if (!g || !a) return 'wrong';
  if (g === a) return 'correct';
  if (g.includes(a)) {
    const rest = g.replace(a, '');
    return [...rest].every((ch) => FILLER.has(ch)) ? 'correct' : 'hidden';
  }
  const len = [...a].length;
  if (len < 2) return 'wrong';
  const d = editDistance(g, a);
  if (d === 1 || (len >= 4 && d === 2)) return 'close';
  return 'wrong';
}

/** 挑 3 个这局还没出过的词，尽量来自不同类别。 */
export function drawPickWords(used: readonly string[], rng: () => number, count = 3): DrawWord[] {
  const usedSet = new Set(used);
  let pool = DRAW_WORDS.filter((x) => !usedSet.has(x.w));
  if (pool.length < count) pool = [...DRAW_WORDS];
  const picked: DrawWord[] = [];
  const cats = new Set<string>();
  for (let guard = 0; picked.length < count && guard < 200; guard++) {
    const cand = pool[Math.floor(rng() * pool.length) % pool.length];
    if (!cand || picked.some((p) => p.w === cand.w)) continue;
    if (cats.has(cand.c) && guard < 60) continue;
    picked.push(cand);
    cats.add(cand.c);
  }
  for (const cand of pool) {
    if (picked.length >= count) break;
    if (!picked.some((p) => p.w === cand.w)) picked.push(cand);
  }
  return picked;
}

/** 服务端下一次要发 tick 的时间；没有要等的就是 null。 */
export function drawNextDeadline(s: DrawState): number | null {
  if (s.phase === 'finished') return null;
  if (s.phase === 'draw' && !s.hinted) return Math.min(s.hintAt, s.phaseEndsAt);
  return s.phaseEndsAt;
}

const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

/**
 * 收下一批笔画点：检查是不是画的人、是不是这一次、点接不接得上，然后**直接改** `s`
 * （画画时每秒好几批，整份状态拷贝太浪费；服务端只在检查通过后才改）。
 * 返回整理好的一批，原样转给全桌；不合规就抛出给画的人看的错误。
 */
export function drawApplyStroke(s: DrawState, seat: number, raw: unknown): DrawStrokeMsg {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('笔画格式不对');
  const m = raw as Record<string, unknown>;
  if (s.phase !== 'draw') throw new Error('现在不是画画的时候');
  if (seat !== s.drawerSeat) throw new Error('这次不是你画');
  if (!isInt(m.turn, 0, 10_000) || m.turn !== s.turnNo) throw new Error('这次画画已经结束了');
  const pts = m.pts;
  if (
    !Array.isArray(pts) || pts.length < 2 || pts.length > DRAW_BATCH_MAX || pts.length % 2 !== 0 ||
    !pts.every((v) => isInt(v, 0, DRAW_COORD_MAX))
  ) {
    throw new Error('笔画格式不对');
  }
  if (!isInt(m.id, 0, DRAW_MAX_STROKES) || !isInt(m.from, 0, DRAW_MAX_INK)) throw new Error('笔画格式不对');
  const added = pts.length / 2;
  if (s.inkPoints + added > DRAW_MAX_INK) throw new Error('画得太满了，清空或撤销几笔再画');

  if (m.from === 0) {
    if (m.id !== s.strokes.length) throw new Error('笔画没接上');
    if (s.strokes.length >= DRAW_MAX_STROKES) throw new Error('笔画太多了，清空或撤销几笔再画');
    if (!isInt(m.c, 0, DRAW_PALETTE.length - 1)) throw new Error('没有这种颜色');
    if (!(DRAW_SIZES as readonly unknown[]).includes(m.w)) throw new Error('没有这种粗细');
    if (m.e !== undefined && m.e !== null && typeof m.e !== 'boolean') throw new Error('笔画格式不对');
    const stroke: DrawStroke = { c: m.c, w: m.w as number, p: [...(pts as number[])] };
    if (m.e === true) stroke.e = true;
    s.strokes.push(stroke);
    s.inkPoints += added;
    return { turn: s.turnNo, id: m.id, from: 0, pts: stroke.p.slice(), c: stroke.c, w: stroke.w, ...(stroke.e ? { e: true } : {}) };
  }

  const last = s.strokes[s.strokes.length - 1];
  if (!last || m.id !== s.strokes.length - 1 || m.from !== last.p.length / 2) throw new Error('笔画没接上');
  last.p.push(...(pts as number[]));
  s.inkPoints += added;
  return { turn: s.turnNo, id: m.id, from: m.from, pts: [...(pts as number[])] };
}
