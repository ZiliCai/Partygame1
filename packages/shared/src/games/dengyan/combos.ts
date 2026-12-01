import {
  dyCardOrder as cardOrder,
  dyIsJoker as isJoker,
  dyOrderLabel as orderLabel,
  sortDengyanHand,
  type DengyanCard,
  type DengyanCombo,
} from './types.js';

export function isBombKind(kind: DengyanCombo['kind']): boolean {
  return kind === 'bomb3' || kind === 'bomb4' || kind === 'rocket';
}

function makeStraightLabel(start: number, len: number): string {
  const parts: string[] = [];
  for (let i = 0; i < len; i++) parts.push(orderLabel(start + i));
  return `顺子 ${parts.join('-')}`;
}

function makePairSeqLabel(start: number, pairCount: number): string {
  const parts: string[] = [];
  for (let i = 0; i < pairCount; i++) {
    const l = orderLabel(start + i);
    parts.push(`${l}${l}`);
  }
  return `连对 ${parts.join('-')}`;
}

/**
 * Checks whether `candidate` legally beats `target` under standard Dengyan rules:
 * - Single / Pair: strictly rank + 1, OR 2 (rank 12) beats any rank < 12.
 * - Straight / Pair-Seq: same length AND strictly start + 1.
 * - Bomb3: beats any non-bomb; beats smaller bomb3 (or same rank soft bomb3 if pure).
 * - Bomb4: beats any non-bomb, any bomb3, and smaller bomb4 (or same rank soft bomb4 if pure).
 * - Rocket (双王): beats everything.
 */
export function canBeatCombo(candidate: DengyanCombo, target: DengyanCombo | null): boolean {
  if (!target) return true;
  if (target.kind === 'rocket') return false;
  if (candidate.kind === 'rocket') return true;

  if (candidate.kind === 'bomb4') {
    if (target.kind !== 'bomb4') return true;
    return candidate.rank > target.rank || (candidate.rank === target.rank && candidate.pure && !target.pure);
  }
  if (target.kind === 'bomb4') return false;

  if (candidate.kind === 'bomb3') {
    if (target.kind !== 'bomb3') return true;
    return candidate.rank > target.rank || (candidate.rank === target.rank && candidate.pure && !target.pure);
  }
  if (target.kind === 'bomb3') return false;

  // Non-bomb vs non-bomb: must match kind and length
  if (candidate.kind !== target.kind || candidate.length !== target.length) return false;

  if (candidate.kind === 'single' || candidate.kind === 'pair') {
    if (target.rank === 12) return false; // 2 / 22 can only be beaten by bombs
    return candidate.rank === target.rank + 1 || candidate.rank === 12;
  }

  // straight / pair_seq: strictly start + 1
  return candidate.rank === target.rank + 1;
}

/**
 * Returns ALL valid combo interpretations of `cards` (with wildcards resolved).
 * If `target` is provided, returns only interpretations that legally beat `target`.
 * Sorted with highest-priority interpretation first.
 */
export function resolveCombos(
  cards: readonly DengyanCard[],
  target: DengyanCombo | null = null,
  allowSoloJoker = false,
): DengyanCombo[] {
  const n = cards.length;
  if (n === 0) return [];
  // Ensure distinct cards
  if (new Set(cards).size !== n) return [];

  const jokers = cards.filter(isJoker);
  const normals = cards.filter((c) => !isJoker(c));
  const jCount = jokers.length;
  const pure = jCount === 0;
  const counts = new Map<number, number>();
  for (const c of normals) {
    const r = cardOrder(c);
    counts.set(r, (counts.get(r) ?? 0) + 1);
  }
  const distinctRanks = [...counts.keys()].sort((a, b) => a - b);
  const out: DengyanCombo[] = [];

  // 1. Single (solo joker only allowed when it is the player's very last card to prevent deadlocks)
  if (n === 1 && jCount === 0) {
    const r = distinctRanks[0];
    out.push({ kind: 'single', rank: r, length: 1, pure: true, label: `单张 ${orderLabel(r)}` });
  } else if (n === 1 && jCount === 1 && allowSoloJoker) {
    out.push({ kind: 'single', rank: 12, length: 1, pure: false, label: '单王收尾' });
  }

  // 2. Rocket (双王)
  if (n === 2 && jCount === 2) {
    out.push({ kind: 'rocket', rank: 13, length: 2, pure: true, label: '王炸' });
  }

  // 3. Pair (2 cards, <= 1 joker)
  if (n === 2 && jCount <= 1 && distinctRanks.length === 1) {
    const r = distinctRanks[0];
    out.push({
      kind: 'pair',
      rank: r,
      length: 2,
      pure,
      label: pure ? `对 ${orderLabel(r)}` : `对 ${orderLabel(r)}（百搭）`,
    });
  }

  // 4. Bomb3 (3 cards of same rank, 0..2 jokers, at least 1 normal card)
  if (n === 3 && distinctRanks.length === 1) {
    const r = distinctRanks[0];
    const lbl = orderLabel(r);
    out.push({
      kind: 'bomb3',
      rank: r,
      length: 3,
      pure,
      label: pure ? `三张炸 ${lbl}${lbl}${lbl}` : `软炸 ${lbl}${lbl}${lbl}`,
    });
  }

  // 5. Bomb4 (4 cards of same rank, 0..2 jokers)
  if (n === 4 && distinctRanks.length === 1) {
    const r = distinctRanks[0];
    const lbl = orderLabel(r);
    out.push({
      kind: 'bomb4',
      rank: r,
      length: 4,
      pure,
      label: pure ? `四张炸 ${lbl}${lbl}${lbl}${lbl}` : `四张软炸 ${lbl}${lbl}${lbl}${lbl}`,
    });
  }

  // 6. Straight (length >= 3, ranks in 0..11, no 2s, each normal rank appears at most once)
  if (n >= 3 && n <= 12 && normals.length > 0 && distinctRanks.every((r) => r <= 11 && counts.get(r) === 1)) {
    const minR = distinctRanks[0];
    const maxR = distinctRanks[distinctRanks.length - 1];
    if (maxR - minR <= n - 1) {
      const startLo = Math.max(0, maxR - n + 1);
      const startHi = Math.min(12 - n, minR);
      for (let start = startHi; start >= startLo; start--) {
        // Verify missing slots == jCount
        const missing = n - distinctRanks.length;
        if (missing === jCount) {
          out.push({
            kind: 'straight',
            rank: start,
            length: n,
            pure,
            label: makeStraightLabel(start, n),
          });
        }
      }
    }
  }

  // 7. Pair Sequence (even length >= 4, pairCount >= 2, ranks in 0..11, no 2s, each normal rank count <= 2)
  if (n >= 4 && n % 2 === 0 && normals.length > 0 && distinctRanks.every((r) => r <= 11 && (counts.get(r) ?? 0) <= 2)) {
    const pairCount = n / 2;
    const minR = distinctRanks[0];
    const maxR = distinctRanks[distinctRanks.length - 1];
    if (maxR - minR <= pairCount - 1) {
      const startLo = Math.max(0, maxR - pairCount + 1);
      const startHi = Math.min(12 - pairCount, minR);
      for (let start = startHi; start >= startLo; start--) {
        let needed = 0;
        for (let r = start; r < start + pairCount; r++) {
          needed += 2 - (counts.get(r) ?? 0);
        }
        if (needed === jCount) {
          out.push({
            kind: 'pair_seq',
            rank: start,
            length: n,
            pure,
            label: makePairSeqLabel(start, pairCount),
          });
        }
      }
    }
  }

  const filtered = target ? out.filter((c) => canBeatCombo(c, target)) : out;

  // Prefer bombs over non-bombs only when natural, and higher rank first
  const priority: Record<DengyanCombo['kind'], number> = {
    rocket: 7,
    bomb4: 6,
    bomb3: 5,
    pair_seq: 4,
    straight: 3,
    pair: 2,
    single: 1,
  };
  return filtered.sort((a, b) => priority[b.kind] - priority[a.kind] || b.rank - a.rank);
}

export interface DengyanCandidatePlay {
  cards: DengyanCard[];
  combo: DengyanCombo;
}

/**
 * Generates clean, deduplicated legal plays from `hand` (for both UI 「提示」 button and AI).
 * Ordered from lowest-cost play to highest-cost play (non-bombs first, bombs last).
 */
export function findLegalPlays(
  hand: readonly DengyanCard[],
  target: DengyanCombo | null,
): DengyanCandidatePlay[] {
  const sorted = sortDengyanHand(hand);
  const jokers = sorted.filter(isJoker);
  const normals = sorted.filter((c) => !isJoker(c));
  const byRank = new Map<number, DengyanCard[]>();
  for (const c of normals) {
    const r = cardOrder(c);
    const arr = byRank.get(r);
    if (arr) arr.push(c);
    else byRank.set(r, [c]);
  }

  const results: DengyanCandidatePlay[] = [];
  const seen = new Set<string>();

  const allowSoloJoker = sorted.length === 1 && isJoker(sorted[0]);
  const add = (cards: DengyanCard[], preferredRank?: number) => {
    const combos = resolveCombos(cards, target, allowSoloJoker);
    const chosen =
      preferredRank !== undefined ? combos.find((c) => c.rank === preferredRank) ?? combos[0] : combos[0];
    if (!chosen) return;
    const key = `${chosen.kind}:${chosen.rank}:${chosen.length}:${chosen.pure ? 1 : 0}:${cards.filter(isJoker).length}`;
    if (seen.has(key)) return;
    seen.add(key);
    results.push({ cards: sortDengyanHand(cards), combo: chosen });
  };

  if (allowSoloJoker) {
    add([sorted[0]], 12);
    return results;
  }

  // Helper to pick lowest-cost jokers (prefer small joker before big joker)
  const takeJokers = (k: number) => jokers.slice(0, k);

  // 1. Singles
  if (!target || target.kind === 'single') {
    for (const [r, list] of byRank) {
      if (!target || r === target.rank + 1 || (r === 12 && target.rank < 12)) {
        add([list[0]], r);
      }
    }
  }

  // 2. Pairs (pure and 1-joker wildcard)
  if (!target || target.kind === 'pair') {
    for (const [r, list] of byRank) {
      if (target && r !== target.rank + 1 && !(r === 12 && target.rank < 12)) continue;
      if (list.length >= 2) {
        add([list[0], list[1]], r);
      } else if (list.length === 1 && jokers.length >= 1) {
        add([list[0], takeJokers(1)[0]], r);
      }
    }
  }

  // 3. Straights (length 3..min(12, hand.length))
  if (!target || target.kind === 'straight') {
    const minLen = target ? target.length : 3;
    const maxLen = target ? target.length : Math.min(12, sorted.length);
    for (let len = minLen; len <= maxLen; len++) {
      const startLo = target ? target.rank + 1 : 0;
      const startHi = target ? target.rank + 1 : 12 - len;
      for (let start = startLo; start <= startHi && start + len <= 12; start++) {
        const picked: DengyanCard[] = [];
        let missing = 0;
        for (let r = start; r < start + len; r++) {
          const list = byRank.get(r);
          if (list && list.length > 0) picked.push(list[0]);
          else missing++;
        }
        if (missing <= jokers.length && picked.length > 0) {
          add([...picked, ...takeJokers(missing)], start);
        }
      }
    }
  }

  // 4. Pair sequences (2+ consecutive pairs, length 4,6,8...)
  if (!target || target.kind === 'pair_seq') {
    const minPairs = target ? target.length / 2 : 2;
    const maxPairs = target ? target.length / 2 : Math.min(6, Math.floor(sorted.length / 2));
    for (let pc = minPairs; pc <= maxPairs; pc++) {
      const startLo = target ? target.rank + 1 : 0;
      const startHi = target ? target.rank + 1 : 12 - pc;
      for (let start = startLo; start <= startHi && start + pc <= 12; start++) {
        const picked: DengyanCard[] = [];
        let missing = 0;
        for (let r = start; r < start + pc; r++) {
          const list = byRank.get(r);
          const have = Math.min(2, list?.length ?? 0);
          if (list) {
            for (let i = 0; i < have; i++) picked.push(list[i]);
          }
          missing += 2 - have;
        }
        if (missing <= jokers.length && picked.length > 0) {
          add([...picked, ...takeJokers(missing)], start);
        }
      }
    }
  }

  // 5. Bomb3 (3 of a kind, pure or with 1-2 jokers)
  if (!target || target.kind !== 'rocket') {
    for (const [r, list] of byRank) {
      if (list.length >= 3) {
        add([list[0], list[1], list[2]], r);
      } else if (list.length === 2 && jokers.length >= 1) {
        add([list[0], list[1], takeJokers(1)[0]], r);
      } else if (list.length === 1 && jokers.length >= 2) {
        add([list[0], ...takeJokers(2)], r);
      }
    }
  }

  // 6. Bomb4 (4 of a kind, pure or with 1-2 jokers)
  if (!target || target.kind !== 'rocket') {
    for (const [r, list] of byRank) {
      if (list.length >= 4) {
        add([list[0], list[1], list[2], list[3]], r);
      } else if (list.length === 3 && jokers.length >= 1) {
        add([list[0], list[1], list[2], takeJokers(1)[0]], r);
      } else if (list.length === 2 && jokers.length >= 2) {
        add([list[0], list[1], ...takeJokers(2)], r);
      }
    }
  }

  // 7. Rocket (双王)
  if (jokers.length === 2) {
    add([jokers[0], jokers[1]], 13);
  }

  // Sort hints nicely: non-bombs before bombs, fewer wildcards first, lower rank first
  const tier = (k: DengyanCombo['kind']) =>
    k === 'rocket' ? 4 : k === 'bomb4' ? 3 : k === 'bomb3' ? 2 : 1;

  return results.sort(
    (a, b) =>
      tier(a.combo.kind) - tier(b.combo.kind) ||
      (a.combo.pure === b.combo.pure ? 0 : a.combo.pure ? -1 : 1) ||
      a.combo.rank - b.combo.rank ||
      b.combo.length - a.combo.length,
  );
}
