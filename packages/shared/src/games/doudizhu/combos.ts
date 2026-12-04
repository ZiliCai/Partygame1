import { dyCardOrder as orderOf, dyOrderLabel as labelOf } from '../dengyan/types.js';
import type { DdzCard, DdzCombo, DdzKind } from './types.js';

/** Highest rank a sequence may reach: A (2 and jokers never join a sequence). */
const SEQ_TOP = 11;

export function ddzIsBomb(kind: DdzKind): boolean {
  return kind === 'bomb' || kind === 'rocket';
}

export function ddzSortHand(cards: readonly DdzCard[]): DdzCard[] {
  return [...cards].sort((a, b) => orderOf(a) - orderOf(b) || a - b);
}

function countsOf(cards: readonly DdzCard[]): Map<number, number> {
  const m = new Map<number, number>();
  for (const c of cards) m.set(orderOf(c), (m.get(orderOf(c)) ?? 0) + 1);
  return m;
}

function runLabel(start: number, len: number, times: number): string {
  const out: string[] = [];
  for (let i = 0; i < len; i++) out.push(labelOf(start + i).repeat(times));
  return out.join(' ');
}

function combo(kind: DdzKind, rank: number, length: number, size: number): DdzCombo {
  const r = labelOf(rank);
  const label: Record<DdzKind, string> = {
    single: r,
    pair: `对${r}`,
    triple: `三个${r}`,
    triple1: `三带一（${r}）`,
    triple2: `三带二（${r}）`,
    straight: `顺子 ${runLabel(rank, length, 1)}`,
    pairs: `连对 ${runLabel(rank, length, 2)}`,
    plane: `飞机 ${runLabel(rank, length, 3)}`,
    plane1: `飞机带翅膀（${runLabel(rank, length, 1)}）`,
    plane2: `飞机带对（${runLabel(rank, length, 1)}）`,
    four2: `四带二（${r}）`,
    four22: `四带两对（${r}）`,
    bomb: `炸弹 ${r.repeat(4)}`,
    rocket: '王炸',
  };
  return { kind, rank, length, size, label: label[kind] };
}

/** Whether ranks [start, start+len) are all present at least `need` times and within sequence range. */
function runOk(counts: Map<number, number>, start: number, len: number, need: number): boolean {
  if (start + len - 1 > SEQ_TOP) return false;
  for (let r = start; r < start + len; r++) if ((counts.get(r) ?? 0) < need) return false;
  return true;
}

/**
 * Every way `cards` can be read as a legal play (usually one). Planes with wings can sometimes be
 * read two ways; the caller picks the one that fits.
 */
export function ddzCombos(cards: readonly DdzCard[]): DdzCombo[] {
  const n = cards.length;
  if (n === 0 || new Set(cards).size !== n) return [];
  const counts = countsOf(cards);
  const ranks = [...counts.keys()].sort((a, b) => a - b);
  const out: DdzCombo[] = [];

  if (n === 1) return [combo('single', ranks[0], 1, 1)];
  if (n === 2) {
    if (counts.get(13) === 1 && counts.get(14) === 1) return [combo('rocket', 14, 1, 2)];
    if (ranks.length === 1 && ranks[0] < 13) return [combo('pair', ranks[0], 1, 2)];
    return [];
  }
  if (n === 3 && ranks.length === 1) return [combo('triple', ranks[0], 1, 3)];
  if (n === 4 && ranks.length === 1) return [combo('bomb', ranks[0], 1, 4)];

  // Triple with one, triple with a pair.
  if (n === 4 && ranks.length === 2) {
    const t = ranks.find((r) => counts.get(r) === 3);
    if (t !== undefined) out.push(combo('triple1', t, 1, 4));
  }
  if (n === 5 && ranks.length === 2) {
    const t = ranks.find((r) => counts.get(r) === 3);
    const p = ranks.find((r) => counts.get(r) === 2);
    if (t !== undefined && p !== undefined && p < 13) out.push(combo('triple2', t, 1, 5));
  }

  // Straight: 5+ single consecutive ranks up to A.
  if (n >= 5 && ranks.length === n && runOk(counts, ranks[0], n, 1)) out.push(combo('straight', ranks[0], n, n));
  // Pairs: 3+ consecutive pairs.
  if (n >= 6 && n % 2 === 0 && ranks.length === n / 2 && ranks.every((r) => counts.get(r) === 2) && runOk(counts, ranks[0], n / 2, 2)) {
    out.push(combo('pairs', ranks[0], n / 2, n));
  }

  // Four with two singles / two pairs.
  const four = ranks.find((r) => counts.get(r) === 4);
  if (four !== undefined) {
    const rest = cards.filter((c) => orderOf(c) !== four);
    const restCounts = countsOf(rest);
    const rocketInRest = restCounts.get(13) === 1 && restCounts.get(14) === 1;
    if (n === 6 && !rocketInRest) out.push(combo('four2', four, 1, 6));
    if (n === 8 && [...restCounts.entries()].every(([r, c]) => (c === 2 || c === 4) && r < 13)) out.push(combo('four22', four, 1, 8));
  }

  // Planes: k ≥ 2 consecutive triples, alone or with k singles / k pairs as wings.
  for (let k = Math.floor(n / 3); k >= 2; k--) {
    for (const start of ranks) {
      if (!runOk(counts, start, k, 3)) continue;
      const body = new Set(Array.from({ length: k }, (_, i) => start + i));
      const wings = new Map<number, number>();
      for (const [r, c] of counts) {
        const left = body.has(r) ? c - 3 : c;
        if (left > 0) wings.set(r, left);
      }
      const wingCount = [...wings.values()].reduce((a, b) => a + b, 0);
      // Wings may not reuse a body rank (that would be a bomb in disguise).
      const clean = [...wings.keys()].every((r) => !body.has(r));
      if (wingCount === 0 && n === 3 * k) out.push(combo('plane', start, k, n));
      else if (clean && n === 4 * k && wingCount === k && !(wings.get(13) && wings.get(14))) out.push(combo('plane1', start, k, n));
      else if (clean && n === 5 * k && [...wings.entries()].every(([r, c]) => c % 2 === 0 && r < 13) && wingCount === 2 * k) {
        out.push(combo('plane2', start, k, n));
      }
    }
  }
  return out;
}

/** Whether `a` beats `b` (b = what is on the table, null = leading). */
export function ddzBeats(a: DdzCombo, b: DdzCombo | null): boolean {
  if (!b) return true;
  if (b.kind === 'rocket') return false;
  if (a.kind === 'rocket') return true;
  if (a.kind === 'bomb') return b.kind !== 'bomb' || a.rank > b.rank;
  if (b.kind === 'bomb') return false;
  return a.kind === b.kind && a.length === b.length && a.size === b.size && a.rank > b.rank;
}

/** The reading of `cards` to use against `target` (or as a lead), or null if it isn't a legal play. */
export function ddzPick(cards: readonly DdzCard[], target: DdzCombo | null): DdzCombo | null {
  const all = ddzCombos(cards).filter((c) => ddzBeats(c, target));
  if (all.length === 0) return null;
  // Leading: prefer the reading with the longest body (a plain plane over one with wings).
  return all.sort((x, y) => y.length - x.length || y.rank - x.rank)[0];
}

// ── Finding plays in a hand (for bots and hints) ──────────────────────────────────────

export interface DdzPlay {
  cards: DdzCard[];
  combo: DdzCombo;
}

/** Cards of a rank in the hand, lowest card ids first. */
function byRank(hand: readonly DdzCard[]): Map<number, DdzCard[]> {
  const m = new Map<number, DdzCard[]>();
  for (const c of ddzSortHand(hand)) {
    const r = orderOf(c);
    if (!m.has(r)) m.set(r, []);
    m.get(r)!.push(c);
  }
  return m;
}

/**
 * Picks kicker cards: `need` groups of `size` (1 or 2) from ranks not in `exclude`, cheapest first,
 * preferring cards that don't break bigger groups.
 */
function kickers(groups: Map<number, DdzCard[]>, exclude: Set<number>, need: number, size: 1 | 2): DdzCard[] | null {
  const opts = [...groups.entries()]
    .filter(([r, cs]) => !exclude.has(r) && cs.length >= size && !(size === 2 && r >= 13))
    .sort(([ra, a], [rb, b]) => {
      // Exact-size groups first (no breaking), then by rank; never jokers as kickers when avoidable.
      const ea = a.length === size ? 0 : 1;
      const eb = b.length === size ? 0 : 1;
      return ea - eb || (ra >= 13 ? 1 : 0) - (rb >= 13 ? 1 : 0) || ra - rb;
    });
  if (opts.length < need) return null;
  const picked = opts.slice(0, need);
  // Single wings may not be the two jokers together.
  if (size === 1 && picked.some(([r]) => r === 13) && picked.some(([r]) => r === 14)) return null;
  return picked.flatMap(([, cs]) => cs.slice(0, size));
}

/** Every play in `hand` that beats `target` (or can lead), one representative per shape and rank. */
export function ddzFindPlays(hand: readonly DdzCard[], target: DdzCombo | null): DdzPlay[] {
  const g = byRank(hand);
  const ranks = [...g.keys()].sort((a, b) => a - b);
  const out: DdzPlay[] = [];
  const push = (cards: DdzCard[] | null) => {
    if (!cards) return;
    const c = ddzPick(cards, target);
    if (c) out.push({ cards, combo: c });
  };
  const want = (k: DdzKind) => !target || target.kind === k;

  for (const r of ranks) {
    const cs = g.get(r)!;
    if (want('single')) push([cs[0]]);
    if (want('pair') && cs.length >= 2 && r < 13) push(cs.slice(0, 2));
    if (cs.length >= 3) {
      const t = cs.slice(0, 3);
      if (want('triple')) push(t);
      if (want('triple1')) {
        const k = kickers(g, new Set([r]), 1, 1);
        if (k) push([...t, ...k]);
      }
      if (want('triple2')) {
        const k = kickers(g, new Set([r]), 1, 2);
        if (k) push([...t, ...k]);
      }
    }
    if (cs.length === 4) {
      if (want('four2')) {
        const k = kickers(g, new Set([r]), 2, 1);
        if (k) push([...cs, ...k]);
      }
      if (want('four22')) {
        const k = kickers(g, new Set([r]), 2, 2);
        if (k) push([...cs, ...k]);
      }
    }
  }

  const seq = (need: number, minLen: number, kind: DdzKind) => {
    if (!want(kind) && !(kind === 'plane' && target && (target.kind === 'plane1' || target.kind === 'plane2'))) return;
    const lens = target ? [target.length] : Array.from({ length: 12 }, (_, i) => i + minLen).filter((l) => l <= 12);
    for (const len of lens) {
      if (len < minLen) continue;
      for (let start = 0; start + len - 1 <= SEQ_TOP; start++) {
        let ok = true;
        for (let r = start; r < start + len; r++) if ((g.get(r)?.length ?? 0) < need) ok = false;
        if (!ok) continue;
        const body: DdzCard[] = [];
        for (let r = start; r < start + len; r++) body.push(...g.get(r)!.slice(0, need));
        if (kind === 'plane') {
          const exclude = new Set(Array.from({ length: len }, (_, i) => start + i));
          if (want('plane')) push(body);
          if (want('plane1')) push((() => { const k = kickers(g, exclude, len, 1); return k ? [...body, ...k] : null; })());
          if (want('plane2')) push((() => { const k = kickers(g, exclude, len, 2); return k ? [...body, ...k] : null; })());
        } else {
          push(body);
        }
      }
    }
  };
  seq(1, 5, 'straight');
  seq(2, 3, 'pairs');
  seq(3, 2, 'plane');

  // Bombs and the rocket beat anything (smaller bombs aside).
  for (const r of ranks) if (g.get(r)!.length === 4) push(g.get(r)!.slice());
  if (g.has(13) && g.has(14)) push([g.get(13)![0], g.get(14)![0]]);

  // One representative per shape + rank + size.
  const seen = new Set<string>();
  return out.filter((p) => {
    const key = `${p.combo.kind}:${p.combo.rank}:${p.combo.length}:${p.combo.size}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
