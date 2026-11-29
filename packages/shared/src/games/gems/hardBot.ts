import { GEM_COLORS, MAX_RESERVED, TOKEN_LIMIT } from './data.js';
import { bonusesOf, emptyGems, isHiddenCard, paymentFor, tokenTotal } from './economy.js';
import type { GemCard, GemColor, GemCounts, GemPatron, GemsAction, GemsPlayerState, GemsState, TokenCounts } from './types.js';

function patronOutlook(patrons: GemPatron[], bonus: GemCounts) {
  const progress = emptyGems();
  const visit: Partial<Record<GemColor, GemPatron>> = {};
  for (const patron of patrons) {
    const missing = GEM_COLORS.reduce((n, c) => n + Math.max(0, (patron.requires[c] ?? 0) - bonus[c]), 0);
    for (const c of GEM_COLORS) {
      if (missing === 0 || (patron.requires[c] ?? 0) > bonus[c]) {
        // The engine awards the first qualifying patron only.
        if (missing <= 1) visit[c] ??= patron;
        else progress[c] += 1.5 / missing;
      }
    }
  }
  return { progress, visit };
}

/** Preparation turns before purchase, assuming visible stock and room for future reserves. */
function preparation(card: GemCard, bonus: GemCounts, tokens: TokenCounts, bank: TokenCounts, slots: number) {
  const missing = emptyGems();
  let price = 0;
  let total = 0;
  for (const c of GEM_COLORS) {
    const cost = Math.max(0, (card.cost[c] ?? 0) - bonus[c]);
    price += cost;
    missing[c] = Math.max(0, cost - tokens[c]);
    total += missing[c];
  }
  if (price > TOKEN_LIMIT) return Infinity;
  if (total <= tokens.gold) return 0;
  for (let i = 0; i < tokens.gold; i++) {
    let worst: GemColor = GEM_COLORS[0];
    let high = -1;
    for (const c of GEM_COLORS) {
      const priority = missing[c] + 10 * Math.max(0, missing[c] - bank[c]);
      if (priority > high) {
        high = priority;
        worst = c;
      }
    }
    missing[worst]--;
  }
  let shortage = 0;
  let available = 0;
  let slowest = 0;
  for (const c of GEM_COLORS) {
    const take = Math.min(missing[c], bank[c]);
    shortage += missing[c] - take;
    available += take;
    const doubles = Math.min(Math.floor(take / 2), Math.max(0, Math.floor((bank[c] - 2) / 2)));
    slowest = Math.max(slowest, take - doubles);
  }
  const turns = Math.max(Math.ceil(available / 3), slowest);
  return turns + shortage + 2 * Math.max(0, shortage - Math.min(slots, bank.gold));
}

function marketThreats(state: GemsState, player: GemsPlayerState, market: GemCard[]) {
  const threats = new Map<string, number>();
  for (let offset = 1; offset < state.players.length; offset++) {
    const idx = (state.currentTurnIdx + offset) % state.players.length;
    if (state.finalRound && idx === (state.startTurnIdx ?? 0)) break;
    const other = state.players[idx];
    const { visit } = patronOutlook(state.patrons, bonusesOf(other));
    // A substitute the opponent can buy limits the value of blocking one card.
    const options = [...market, ...other.reserved.filter((r): r is GemCard => !isHiddenCard(r))];
    const available = options.filter((card) => paymentFor(other, card).affordable).map((card) => {
      const gain = card.points + (visit[card.bonus]?.points ?? 0);
      const endsGame = other.points + gain >= state.config.targetScore && other.points + gain >= player.points;
      return { card, value: gain + (endsGame ? 6 : 0) };
    }).sort((a, b) => b.value - a.value);
    for (const option of available) {
      const alternative = available[0] === option ? available[1]?.value ?? 0 : available[0].value;
      const threat = (option.value * 0.12 + Math.max(0, option.value - alternative) * 0.68) / offset;
      threats.set(option.card.id, Math.max(threats.get(option.card.id) ?? 0, threat));
    }
  }
  return threats;
}

function followupValue(
  state: GemsState, player: GemsPlayerState, cards: GemCard[], first: GemCard,
  bonus: GemCounts, claimed: GemPatron | undefined, slots: number,
) {
  const discounts = { ...bonus, [first.bonus]: bonus[first.bonus] + 1 };
  const remaining = { ...player.tokens };
  const bank = { ...state.bank };
  const { pay } = paymentFor(player, first);
  for (const c of GEM_COLORS) {
    remaining[c] -= pay[c];
    bank[c] += pay[c];
  }
  const spentGold = Math.min(remaining.gold, pay.gold);
  remaining.gold -= spentGold;
  bank.gold += spentGold;
  const nextPatrons = patronOutlook(state.patrons.filter((p) => p !== claimed), discounts);
  let nextBest = 0;
  for (const next of cards) {
    if (next === first) continue;
    const nextPrep = preparation(next, discounts, remaining, bank, slots);
    const gain = next.points + (nextPatrons.visit[next.bonus]?.points ?? 0) + nextPatrons.progress[next.bonus];
    nextBest = Math.max(nextBest, gain / (1 + nextPrep));
  }
  return nextBest;
}

export function chooseHardBot(
  state: GemsState, player: GemsPlayerState, cards: GemCard[], legal: GemsAction[], stalled: boolean, rng: () => number,
): GemsAction {
  const bonus = bonusesOf(player);
  const held = tokenTotal(player.tokens);
  const slots = MAX_RESERVED - player.reserved.length;
  const own = new Set(player.reserved.map((r) => r.id));
  const market = cards.filter((card) => !own.has(card.id));
  const threats = marketThreats(state, player, market);
  const { progress, visit } = patronOutlook(state.patrons, bonus);
  const opponents = state.players.filter((p) => p !== player);
  const lead = Math.max(...opponents.map((p) => p.points));
  const close = Math.max(lead, player.points) >= state.config.targetScore - 4;
  const engineWeight = close ? 0.45 : player.built.length < 7 ? 1.55 : 0.9;
  const plans = cards.map((card) => {
    const gain = card.points + (visit[card.bonus]?.points ?? 0);
    const prep = preparation(card, bonus, player.tokens, state.bank, slots);
    const engine = engineWeight / (1 + 0.55 * bonus[card.bonus]);
    const overtakes = close && prep === 0 && player.points <= lead && player.points + gain > lead;
    const value = gain + engine + progress[card.bonus] + (threats.get(card.id) ?? 0) * 0.35 + Number(overtakes);
    return { card, prep, gain, value, rank: value / (1 + prep) };
  }).sort((a, b) => b.rank - a.rank);
  if (!plans.length) return legal[0];

  const buys = plans.filter((p) => p.prep === 0);
  if (state.phase === 'action' && buys.length) {
    // Obey the same points / fewest cards / seat tiebreak as the settlement.
    const best = [...buys].sort((a, b) => b.gain - a.gain || b.value - a.value)[0];
    const score = player.points + best.gain;
    const leads = opponents.every((p) => score > p.points || (score === p.points &&
      (player.built.length + 1 < p.built.length ||
        (player.built.length + 1 === p.built.length && player.seatIndex < p.seatIndex))));
    const takesLead = close && player.points <= lead && score > lead;
    if (best.gain > 0 && ((score >= state.config.targetScore && leads) || state.finalRound || takesLead)) {
      return { type: 'build', cardId: best.card.id };
    }
    if (stalled && !state.finalRound) return { type: 'build', cardId: buys[0].card.id };
  }

  if (state.finalRound && state.phase === 'action') {
    // No scoring buy: deny a remaining opponent's best card without adding a tiebreak card.
    const blocks = legal.filter((a) => a.type === 'reserve');
    const best = blocks.sort((a, b) => (threats.get(b.cardId) ?? 0) - (threats.get(a.cardId) ?? 0))[0];
    if (best && threats.has(best.cardId)) return best;
    return legal.find((a) => a.type !== 'build') ?? legal[0];
  }

  // Price a second visible purchase for each shortlisted first card. Keep leftover
  // tokens, return payments to stock, apply the new discount and remove a claimed patron.
  const candidates = plans.slice(0, 5);
  for (const plan of candidates) {
    const nextBest = followupValue(state, player, cards, plan.card, bonus, visit[plan.card.bonus],
      slots + Number(own.has(plan.card.id)));
    plan.rank = (plan.value + 0.65 * nextBest) / (1 + plan.prep);
  }
  candidates.sort((a, b) => b.rank - a.rank);
  const route = candidates[0];
  const goal = route.card;
  const need = (c: GemColor) => Math.max(0, (goal.cost[c] ?? 0) - bonus[c]);
  if (state.phase === 'discard') {
    let best = legal[0];
    let high = -Infinity;
    for (const a of legal) {
      if (a.type !== 'discard') continue;
      const excess = a.color === 'gold' ? -100 : player.tokens[a.color] - need(a.color);
      const score = excess + rng() * 0.05;
      if (score > high) {
        high = score;
        best = a;
      }
    }
    return best;
  }

  if (!Number.isFinite(route.prep)) {
    // No visible card fits the hand limit. Refresh a market slot if possible.
    return legal.find((a) => a.type === 'reserve') ?? legal[Math.floor(rng() * legal.length)];
  }
  let best: GemsAction = legal[0];
  let high = -Infinity;
  if (route.prep === 0) {
    best = { type: 'build', cardId: goal.id };
    high = route.rank;
  }
  for (const a of legal) {
    if (a.type !== 'take' && a.type !== 'reserve') continue;
    const tokens = { ...player.tokens };
    const bank = { ...state.bank };
    let value = 0;
    if (a.type === 'take') {
      for (const c of a.colors) {
        if (tokens[c] < need(c)) value += 0.18 + 0.08 / bank[c];
        value += 0.12 / (1 + tokens[c] + bonus[c]);
        tokens[c]++;
        bank[c]--;
      }
    } else {
      if (bank.gold > 0) {
        tokens.gold++;
        bank.gold--;
      }
      value += (threats.get(a.cardId) ?? 0) * (close ? 0.9 : 0.45);
      value += a.cardId === goal.id ? 0.18 : 0;
      value -= bank.gold === state.bank.gold ? 1.4 : 0.24;
    }
    const prep = preparation(goal, bonus, tokens, bank, slots - Number(a.type === 'reserve'));
    // Compare a preparation move to buying now, charging a full turn for waiting.
    value += route.rank * (1 + route.prep) / (2 + prep);
    value -= Math.max(0, tokenTotal(tokens) - TOKEN_LIMIT) * 0.22;
    value += rng() * 0.025;
    if (value > high) {
      high = value;
      best = a;
    }
  }
  if (stalled && best.type === 'take' && held >= TOKEN_LIMIT && slots > 0) {
    return legal.find((a) => a.type === 'reserve' && a.cardId === goal.id)
      ?? legal.find((a) => a.type === 'reserve') ?? best;
  }
  return best;
}
