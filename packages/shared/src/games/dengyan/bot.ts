import type { BotLevel } from '../../types/common.js';
import { findLegalPlays, isBombKind, type DengyanCandidatePlay } from './combos.js';
import { getDengyanPlayer } from './rules.js';
import {
  dyCardOrder as cardOrder,
  dyIsJoker as isJoker,
  type DengyanAction,
  type DengyanCard,
  type DengyanState,
} from './types.js';

/**
 * Evaluates how strong / close-to-out a remaining hand is (higher is better).
 */
function handScore(hand: readonly DengyanCard[]): number {
  if (hand.length === 0) return 1000;
  let score = -hand.length * 14;
  const counts = new Map<number, number>();
  let jokers = 0;

  for (const c of hand) {
    if (isJoker(c)) {
      jokers++;
      score += 18;
    } else {
      const r = cardOrder(c);
      counts.set(r, (counts.get(r) ?? 0) + 1);
      if (r === 12) score += 16; // 2 is king of tempo
      else if (r >= 10) score += 2.5;
    }
  }

  // Reward pairs, trips, quads, and rocket
  if (jokers === 2) score += 26;
  for (const [r, cnt] of counts) {
    if (cnt === 2) score += 7 + (r === 12 ? 12 : 0);
    else if (cnt === 3) score += 22;
    else if (cnt === 4) score += 34;
  }

  // Reward connected ranks for potential straights
  const ranks = [...counts.keys()].filter((r) => r <= 11).sort((a, b) => a - b);
  let run = 1;
  for (let i = 1; i < ranks.length; i++) {
    if (ranks[i] === ranks[i - 1] + 1) {
      run++;
      if (run >= 3) score += 6;
    } else {
      run = 1;
    }
  }

  // Penalize solo joker as sole remaining card if it's hard to finish with
  if (hand.length === 1 && jokers === 1) score -= 4;

  return score;
}

function remainingAfter(hand: readonly DengyanCard[], played: readonly DengyanCard[]): DengyanCard[] {
  const drop = new Set(played);
  return hand.filter((c) => !drop.has(c));
}

function canClearInOneMorePlay(rem: readonly DengyanCard[]): boolean {
  if (rem.length === 0) return true;
  return findLegalPlays(rem, null).some((pl) => pl.cards.length === rem.length);
}

export function chooseDengyanBotAction(
  s: DengyanState,
  seatIndex: number,
  level: BotLevel,
  rng: () => number,
): DengyanAction | null {
  if (s.phase === 'round_over') {
    return s.readyNext.includes(seatIndex) ? null : { type: 'next_round' };
  }
  if (s.phase !== 'playing' || s.currentSeat !== seatIndex) return null;

  const me = getDengyanPlayer(s, seatIndex);
  if (!me) return null;

  const target = s.trick?.combo ?? null;
  const plays = findLegalPlays(me.hand, target);

  if (plays.length === 0) {
    return target ? { type: 'pass' } : null;
  }

  // Always take an immediate winning play!
  const winningPlay = plays.find((pl) => pl.cards.length === me.hand.length);
  if (winningPlay) {
    return { type: 'play', cards: winningPlay.cards, rank: winningPlay.combo.rank };
  }

  const minOppCards = Math.min(
    ...s.players.filter((p) => p.seatIndex !== seatIndex).map((p) => p.hand.length),
  );
  const danger = minOppCards <= 2;

  if (level === 'easy') {
    // Easy bot plays loosely: when following, sometimes passes or wastes 2/bombs carelessly.
    if (target && rng() < 0.28) return { type: 'pass' };
    const nonBombs = plays.filter((pl) => !isBombKind(pl.combo.kind));
    const pool = nonBombs.length > 0 && rng() < 0.78 ? nonBombs : plays;
    const pick = pool[Math.floor(rng() * Math.min(pool.length, 4))];
    return { type: 'play', cards: pick.cards, rank: pick.combo.rank };
  }

  // Score every legal play for normal & hard
  const scorePlay = (pl: DengyanCandidatePlay, isHard: boolean): number => {
    const rem = remainingAfter(me.hand, pl.cards);
    const usesJokers = pl.cards.filter(isJoker).length;
    const usesTwo = pl.cards.some((c) => !isJoker(c) && cardOrder(c) === 12);
    const bomb = isBombKind(pl.combo.kind);

    let val = handScore(rem) + pl.cards.length * 10;

    // Two-turn lethal: play a control card (2 / bomb / rocket) when remainder can finish in 1 shot!
    if (isHard && canClearInOneMorePlay(rem)) {
      if (bomb || pl.combo.rank === 12) val += 85;
      else val += 35;
    }

    if (!target) {
      // Leading a fresh trick: shed low multi-card runs/pairs first, save 2s, jokers, and bombs
      if (pl.combo.kind === 'straight' || pl.combo.kind === 'pair_seq') val += 14 + pl.cards.length * 2;
      if (pl.combo.kind === 'pair' && pl.combo.rank < 12) val += 6;
      if (pl.combo.kind === 'single') {
        // Avoid feeding opponent single when an opponent has 1 card left
        if (isHard && minOppCards === 1) val -= 24 - pl.combo.rank * 1.5;
        else val += (12 - pl.combo.rank) * 0.9;
      }
      if (usesTwo) val -= isHard ? 26 : 18;
      if (usesJokers > 0) val -= usesJokers * (isHard ? 22 : 15);
      if (bomb) val -= isHard ? 38 : 28;
    } else {
      // Following a trick
      // Prefer cheap +1 step over spending 2 or jokers or bombs unless opponent is close to winning
      if (usesTwo && !danger) val -= isHard ? 14 : 10;
      if (usesJokers > 0 && !danger) val -= usesJokers * (isHard ? 16 : 12);
      if (bomb) {
        if (danger) {
          val += isHard ? 28 : 16; // Intercept opponent about to win!
        } else {
          // Don't waste bombs early on tiny plays
          val -= isHard ? 34 : 24;
        }
      }
      // If we haven't played yet this round (risk of shutout x2!), strongly incentivize getting on board
      if (me.playsThisRound === 0 && minOppCards <= 3) {
        val += isHard ? 22 : 12;
      }
      // Taking control to draw a card when hand is tiny is great
      if (isHard && s.drawPile.length > 0 && me.hand.length <= 3) {
        val += 8;
      }
    }

    // Slight jitter for normal so games feel lively
    if (!isHard) val += (rng() - 0.5) * 4;
    return val;
  };

  const isHard = level === 'hard';
  let best = plays[0];
  let bestVal = scorePlay(best, isHard);
  for (let i = 1; i < plays.length; i++) {
    const v = scorePlay(plays[i], isHard);
    if (v > bestVal) {
      bestVal = v;
      best = plays[i];
    }
  }

  // Decide whether passing beats playing when following
  if (target) {
    const passVal = handScore(me.hand) + (danger ? -28 : 2);
    const bestUsesExpensive =
      isBombKind(best.combo.kind) ||
      best.cards.some(isJoker) ||
      best.cards.some((c) => !isJoker(c) && cardOrder(c) === 12);
    if (!danger && bestUsesExpensive && bestVal < passVal) {
      return { type: 'pass' };
    }
  }

  return { type: 'play', cards: best.cards, rank: best.combo.rank };
}
