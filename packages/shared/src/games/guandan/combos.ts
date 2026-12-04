import { GD_LEVEL_NAMES, type GdCard, type GdCombo, type GdKind } from './types.js';

// ── Card basics ───────────────────────────────────────────────────────────────────────

export function gdFace(c: GdCard): number {
  return c % 54;
}

export function gdIsJoker(c: GdCard): boolean {
  return gdFace(c) >= 52;
}

export function gdSuit(c: GdCard): number {
  return Math.floor(gdFace(c) / 13);
}

/** Natural order: 0 = 3 … 11 = A, 12 = 2; 13 小王, 14 大王. */
export function gdOrder(c: GdCard): number {
  const f = gdFace(c);
  if (f === 52) return 13;
  if (f === 53) return 14;
  return f % 13;
}

/** Natural order of the level card for a level index (0 = '2' … 12 = 'A'). */
export function gdLevelOrder(level: number): number {
  return level === 0 ? 12 : level - 1;
}

/** The two red-heart level cards stand in for any card but a joker (逢人配). */
export function gdIsWild(c: GdCard, level: number): boolean {
  return !gdIsJoker(c) && gdSuit(c) === 1 && gdOrder(c) === gdLevelOrder(level);
}

/** Value for singles, pairs, triples and bombs: '2' = 0 … 'A' = 12, level card 13, 小王 14, 大王 15. */
export function gdValue(c: GdCard, level: number): number {
  const o = gdOrder(c);
  if (o === 13) return 14;
  if (o === 14) return 15;
  if (o === gdLevelOrder(level)) return 13;
  return o === 12 ? 0 : o + 1;
}

/** Positions a card can take in a sequence: A is 1 or 14, 2 is 2, 3 … K are 3 … 13. */
function seqPositions(c: GdCard): number[] {
  const o = gdOrder(c);
  if (o === 11) return [1, 14];
  if (o === 12) return [2];
  return [o + 3];
}

/** Natural order of a sequence position. */
export function gdPosOrder(pos: number): number {
  if (pos === 1 || pos === 14) return 11;
  if (pos === 2) return 12;
  return pos - 3;
}

export function gdValueLabel(v: number, level: number): string {
  if (v === 14) return '小王';
  if (v === 15) return '大王';
  if (v === 13) return GD_LEVEL_NAMES[level];
  return GD_LEVEL_NAMES[v];
}

function posLabel(p: number): string {
  if (p === 1 || p === 14) return 'A';
  if (p === 11) return 'J';
  if (p === 12) return 'Q';
  if (p === 13) return 'K';
  return String(p);
}

export function gdSortHand(cards: readonly GdCard[], level: number): GdCard[] {
  return [...cards].sort((a, b) => gdValue(a, level) - gdValue(b, level) || gdSuit(a) - gdSuit(b) || a - b);
}

// ── Reading a set of cards ────────────────────────────────────────────────────────────

/** Strength tier of bombs: 4 < 5 < straight flush < 6 < 7 < … < 天王炸. Non-bombs are 0. */
export function gdTier(c: GdCombo): number {
  if (c.kind === 'jokers4') return 99;
  if (c.kind === 'sflush') return 3;
  if (c.kind === 'bomb') return c.size <= 5 ? c.size - 3 : c.size - 2;
  return 0;
}

export function gdIsBomb(kind: GdKind): boolean {
  return kind === 'bomb' || kind === 'sflush' || kind === 'jokers4';
}

function make(kind: GdKind, rank: number, size: number, level: number, start = 0): GdCombo {
  const v = gdValueLabel(rank, level);
  const seq = (len: number, times: number) => {
    const parts: string[] = [];
    for (let p = start; p < start + len; p++) parts.push(posLabel(p).repeat(times));
    return parts.join(' ');
  };
  const label: Record<GdKind, string> = {
    single: v,
    pair: `对${v}`,
    triple: `三个${v}`,
    fullhouse: `三带二（${v}）`,
    straight: `顺子 ${seq(5, 1)}`,
    pairs3: `三连对 ${seq(3, 2)}`,
    plates: `钢板 ${seq(2, 3)}`,
    bomb: `${size} 张炸 ${v}`,
    sflush: `同花顺 ${seq(5, 1)}`,
    jokers4: '天王炸',
  };
  return { kind, rank, size, label: label[kind] };
}

/**
 * Fits the natural cards into a sequence window (`len` positions from `start`, `per` cards each);
 * returns how many cards are missing, or -1 if a card doesn't fit.
 */
function fitWindow(nat: readonly GdCard[], start: number, len: number, per: number): number {
  const filled = new Array<number>(len).fill(0);
  for (const c of nat) {
    const options = seqPositions(c).filter((p) => p >= start && p < start + len);
    // Choose the slot with room (an A has at most one in range).
    const slot = options.find((p) => filled[p - start] < per);
    if (slot === undefined) return -1;
    filled[slot - start] += 1;
  }
  return filled.reduce((a, f) => a + (per - f), 0);
}

function readWith(nat: readonly GdCard[], u: number, n: number, level: number, out: GdCombo[]): void {
  const vals = nat.map((c) => gdValue(c, level));
  const jokers = nat.filter(gdIsJoker).length;
  const allSame = vals.every((v) => v === vals[0]);

  if (n === 1 && u === 0) out.push(make('single', vals[0], 1, level));
  if (n === 2 && allSame && (u === 0 || jokers === 0) && nat.length > 0) out.push(make('pair', vals[0], 2, level));
  if (n === 3 && allSame && jokers === 0 && nat.length > 0) out.push(make('triple', vals[0], 3, level));
  if (n >= 4 && allSame && jokers === 0 && nat.length > 0) out.push(make('bomb', vals[0], n, level));
  if (n === 4 && u === 0 && jokers === 4) {
    const small = nat.filter((c) => gdOrder(c) === 13).length;
    if (small === 2) out.push(make('jokers4', 16, 4, level));
  }

  if (n === 5) {
    // Three of one value and a pair of another.
    for (const t of new Set(vals)) {
      if (t >= 14) continue;
      const tc = vals.filter((v) => v === t).length;
      if (tc > 3) continue;
      const rest = vals.filter((v) => v !== t);
      if (rest.length > 2 || !rest.every((v) => v === rest[0])) continue;
      if (rest.length > 0 && rest[0] >= 14 && (u > 0 || rest.length < 2)) continue;
      if (3 - tc + (2 - rest.length) === u) out.push(make('fullhouse', t, 5, level));
    }
  }

  if (jokers > 0) return;
  const seqs: Array<[GdKind, number, number, number]> = [
    ['straight', 5, 1, 10],
    ['pairs3', 3, 2, 12],
    ['plates', 2, 3, 13],
  ];
  for (const [kind, len, per, lastStart] of seqs) {
    if (n !== len * per) continue;
    for (let start = 1; start <= lastStart; start++) {
      if (fitWindow(nat, start, len, per) !== u) continue;
      const top = start + len - 1;
      out.push(make(kind, top, n, level, start));
      if (kind === 'straight' && nat.every((c) => gdSuit(c) === gdSuit(nat[0]))) out.push(make('sflush', top, n, level, start));
    }
  }
}

/** Every way `cards` can be read as a legal play at this level. */
export function gdCombos(cards: readonly GdCard[], level: number): GdCombo[] {
  const n = cards.length;
  if (n === 0 || new Set(cards).size !== n) return [];
  const wilds = cards.filter((c) => gdIsWild(c, level));
  const out: GdCombo[] = [];
  // Each wild either stands in for a missing card or counts as a plain level card.
  for (let u = 0; u <= wilds.length; u++) {
    const asWild = new Set(wilds.slice(0, u));
    readWith(cards.filter((c) => !asWild.has(c)), u, n, level, out);
  }
  const seen = new Set<string>();
  return out.filter((c) => {
    const k = `${c.kind}:${c.rank}:${c.size}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export function gdBeats(a: GdCombo, b: GdCombo | null): boolean {
  if (!b) return true;
  const ta = gdTier(a);
  const tb = gdTier(b);
  if (ta || tb) return ta > tb || (ta === tb && a.rank > b.rank);
  return a.kind === b.kind && a.rank > b.rank;
}

/** The strongest reading of `cards` that beats `target` (or leads), or null. */
export function gdPick(cards: readonly GdCard[], target: GdCombo | null, level: number): GdCombo | null {
  const ok = gdCombos(cards, level).filter((c) => gdBeats(c, target));
  if (ok.length === 0) return null;
  return ok.sort((x, y) => gdTier(y) - gdTier(x) || y.rank - x.rank)[0];
}

// ── Finding plays in a hand ───────────────────────────────────────────────────────────

export interface GdPlay {
  cards: GdCard[];
  combo: GdCombo;
}

/** Every play in `hand` that beats `target` (or leads): one representative per shape and rank. */
export function gdFindPlays(hand: readonly GdCard[], target: GdCombo | null, level: number): GdPlay[] {
  const wild = hand.filter((c) => gdIsWild(c, level));
  const nat = gdSortHand(hand.filter((c) => !gdIsWild(c, level)), level);
  const byVal = new Map<number, GdCard[]>();
  for (const c of nat) {
    const v = gdValue(c, level);
    if (!byVal.has(v)) byVal.set(v, []);
    byVal.get(v)!.push(c);
  }
  const out: GdPlay[] = [];
  const push = (cards: GdCard[] | null) => {
    if (!cards) return;
    const c = gdPick(cards, target, level);
    if (c) out.push({ cards, combo: c });
  };
  /** `k` cards of value v, topping up with wilds. */
  const take = (v: number, k: number): GdCard[] | null => {
    const have = byVal.get(v) ?? [];
    if (have.length >= k) return have.slice(0, k);
    if (v >= 14 || have.length + wild.length < k || have.length === 0) return null;
    return [...have, ...wild.slice(0, k - have.length)];
  };
  const values = [...byVal.keys()].sort((a, b) => a - b);
  const want = (k: GdKind) => !target || target.kind === k || gdIsBomb(k);

  for (const v of values) {
    if (want('single')) push([byVal.get(v)![0]]);
    if (want('pair')) push(take(v, 2));
    if (want('triple')) push(take(v, 3));
  }
  if (!byVal.has(13) && wild.length && want('single')) push([wild[0]]);
  if (want('fullhouse')) {
    for (const t of values) {
      if (t >= 14) continue;
      const tri = take(t, 3);
      if (!tri) continue;
      const usedWild = tri.filter((c) => wild.includes(c)).length;
      for (const p of values) {
        if (p === t) continue;
        const have = byVal.get(p)!;
        let pair: GdCard[] | null = have.length >= 2 ? have.slice(0, 2) : null;
        if (!pair && p < 14 && wild.length - usedWild >= 1) pair = [have[0], wild[usedWild]];
        if (pair) {
          push([...tri, ...pair]);
          break;
        }
      }
    }
  }
  // Bombs: naturals first, then with wilds added.
  for (const v of values) {
    if (v >= 14) continue;
    const have = byVal.get(v)!;
    for (let k = 4; k <= have.length + wild.length; k++) push(take(v, k));
  }
  const jokers = nat.filter(gdIsJoker);
  if (jokers.length === 4) push(jokers);

  // Sequences: one card per position, the cheapest natural card that fits, wilds for gaps.
  const seq = (kind: GdKind, len: number, per: number, lastStart: number, suit: number | null) => {
    if (!want(kind) && !(kind === 'straight' && suit !== null)) return;
    for (let start = 1; start <= lastStart; start++) {
      const picked: GdCard[] = [];
      let missing = 0;
      for (let p = start; p < start + len; p++) {
        const order = gdPosOrder(p);
        const fits = nat.filter((c) => !gdIsJoker(c) && gdOrder(c) === order && (suit === null || gdSuit(c) === suit) && !picked.includes(c));
        const got = fits.slice(0, per);
        picked.push(...got);
        missing += per - got.length;
      }
      if (missing > wild.length || picked.length === 0) continue;
      push([...picked, ...wild.slice(0, missing)]);
    }
  };
  seq('straight', 5, 1, 10, null);
  for (let s = 0; s < 4; s++) seq('straight', 5, 1, 10, s);
  seq('pairs3', 3, 2, 12, null);
  seq('plates', 2, 3, 13, null);

  const seen = new Set<string>();
  return out.filter((p) => {
    const k = `${p.combo.kind}:${p.combo.rank}:${p.combo.size}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
