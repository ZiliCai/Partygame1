import { GEM_COLORS, TOKEN_COLORS } from './data.js';
import type { GemCard, GemCounts, GemsPlayerState, ReservedCard, TokenCounts } from './types.js';

export function emptyGems(): GemCounts {
  return { ruby: 0, amber: 0, jade: 0, sapphire: 0, amethyst: 0 };
}

export function emptyTokens(): TokenCounts {
  return { ...emptyGems(), gold: 0 };
}

export function tokenTotal(t: TokenCounts): number {
  return TOKEN_COLORS.reduce((sum, c) => sum + t[c], 0);
}

export function bonusesOf(player: Pick<GemsPlayerState, 'built'>): GemCounts {
  const b = emptyGems();
  for (const card of player.built) b[card.bonus] += 1;
  return b;
}

export function isHiddenCard(card: ReservedCard): card is Extract<ReservedCard, { hidden: true }> {
  return 'hidden' in card && card.hidden === true;
}

/** Tokens still missing per color after card discounts, and gold needed to cover them. */
export function paymentFor(
  player: Pick<GemsPlayerState, 'built' | 'tokens'>,
  card: GemCard,
): { pay: TokenCounts; goldNeeded: number; affordable: boolean } {
  const bonus = bonusesOf(player);
  const pay = emptyTokens();
  let goldNeeded = 0;
  for (const c of GEM_COLORS) {
    const need = Math.max(0, (card.cost[c] ?? 0) - bonus[c]);
    const fromGems = Math.min(need, player.tokens[c]);
    pay[c] = fromGems;
    goldNeeded += need - fromGems;
  }
  pay.gold = goldNeeded;
  return { pay, goldNeeded, affordable: goldNeeded <= player.tokens.gold };
}
