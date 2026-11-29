import type { BotLevel } from '../../types/common.js';
import {
  DUEL_CARD_BY_ID,
  DUEL_WONDER_BY_ID,
} from './cards.js';
import {
  duelCardCost,
  duelComputeScoreBreakdown,
  duelCountSciencePairsTarget,
  duelDiscardGold,
  duelExposedSlots,
  duelFixedProduction,
  duelLegalActions,
  duelScienceSymbols,
  duelTotalWondersBuilt,
  duelWonderCost,
} from './rules.js';
import type {
  DuelAction,
  DuelCardDef,
  DuelPlayerState,
  DuelPyramidNode,
  DuelView,
  DuelWonderDef,
} from './types.js';

function wonderStrategicValue(w: DuelWonderDef, age: 1 | 2 | 3): number {
  let val = (w.vp ?? 0) * 2.15;
  if (w.playAgain) val += 11.5;
  if (w.wildcardRaw) val += age === 1 ? 8.8 : 4.2;
  if (w.wildcardCrafted) val += age === 1 ? 9.5 : 4.5;
  if (w.drawFromReserve) val += 7.8;
  if (w.buildFromDiscard) val += 5.5;
  if (w.destroyColor) val += 5.4;
  if (w.shields) val += w.shields * 3.9;
  if (w.coinsNow) val += w.coinsNow * 0.72;
  if (w.oppLoseCoins) val += w.oppLoseCoins * 0.55;
  return val;
}

function tokenStrategicValue(tokenId: string, me: DuelPlayerState, age: 1 | 2 | 3): number {
  if (tokenId === 'law') return duelScienceSymbols(me).length >= 5 ? 900 : 13.0;
  if (tokenId === 'theology') return 12.0;
  if (tokenId === 'architecture') return 10.0;
  if (tokenId === 'masonry') return age <= 2 ? 9.5 : 5.5;
  if (tokenId === 'economy') return age <= 2 ? 9.8 : 4.5;
  if (tokenId === 'strategy') return 8.6;
  if (tokenId === 'mathematics') return 4.5 + me.tokens.length * 4.8;
  if (tokenId === 'agriculture') return 8.8;
  return 5;
}

function estimateCardValue(
  card: DuelCardDef,
  me: DuelPlayerState,
  opp: DuelPlayerState,
  view: Pick<DuelView, 'age' | 'milPos' | 'publicTokens' | 'players'>,
  seat: number,
): number {
  const ageMult = view.age === 1 ? 1.5 : view.age === 2 ? 1.12 : 0.65;
  let val = (card.vp ?? 0) * 2.25;

  if (card.coinsNow) val += card.coinsNow * 0.8;
  if (card.produces) {
    const prod = duelFixedProduction(me);
    const oppProd = duelFixedProduction(opp);
    for (const [r, cnt] of Object.entries(card.produces)) {
      const owned = prod[r as keyof typeof prod] ?? 0;
      const oppNeedsIt = (oppProd[r as keyof typeof oppProd] ?? 0) === 0 ? 1.2 : 0;
      val += (cnt ?? 0) * ((owned === 0 ? 5.8 : 3.2) + oppNeedsIt) * ageMult;
    }
  }
  if (card.wildcardRaw) val += 6.5 * ageMult;
  if (card.wildcardCrafted) val += 7.2 * ageMult;
  if (card.discountRes) val += card.discountRes.length * 4.0 * ageMult;
  if (card.chainSymbol && view.age < 3) val += 2.6;

  const milDelta = (card.shields ?? 0) + (card.color === 'military' && me.tokens.includes('strategy') ? 1 : 0);
  if (milDelta > 0) {
    const newPos = seat === 0 ? view.milPos + milDelta : view.milPos - milDelta;
    if (Math.abs(newPos) >= 9) return 5000;
    const leadBefore = seat === 0 ? view.milPos : -view.milPos;
    const leadAfter = seat === 0 ? newPos : -newPos;
    val += milDelta * (leadBefore < 0 ? 3.5 : 3.0);
    if (leadAfter >= 6 && leadBefore < 6) val += 5.5;
    if (leadAfter >= 3 && leadBefore < 3) val += 2.5;
  }

  if (card.science) {
    const curSyms = new Set(duelScienceSymbols(me));
    if (!curSyms.has(card.science)) {
      if (curSyms.size + 1 >= 6) return 5000;
      val += curSyms.size >= 4 ? 14.5 : 5.6;
    } else if (duelCountSciencePairsTarget(me, card.science) === 1 && view.publicTokens.length > 0) {
      val += 8.6;
    } else {
      val += 1.5;
    }
  }

  if (card.color === 'guild' && card.guildRule) {
    const { total: myBase } = duelComputeScoreBreakdown(view, seat);
    const dummyCopy = { ...me, builtCards: [...me.builtCards, card.id] };
    const { total: afterVp } = duelComputeScoreBreakdown(
      { ...view, players: view.players.map((p) => (p.seatIndex === seat ? dummyCopy : p)) },
      seat,
    );
    val += Math.max(2, afterVp - myBase) * 2.25;
  }

  if (card.coinsPerColor) {
    let matches = 0;
    for (const id of me.builtCards) if (DUEL_CARD_BY_ID.get(id)?.color === card.coinsPerColor.color) matches += 1;
    if (card.coinsPerColor.bothPlayers) {
      for (const id of opp.builtCards) if (DUEL_CARD_BY_ID.get(id)?.color === card.coinsPerColor.color) matches += 1;
    }
    val += (matches + 1) * card.coinsPerColor.amount * 0.85;
  }

  return val;
}

function simulatePyramidAfterSlot(pyramid: readonly DuelPyramidNode[], pickedSlot: number): DuelPyramidNode[] {
  const next = pyramid.map((n) => ({ ...n, coveredBy: [...n.coveredBy] }));
  next[pickedSlot].taken = true;
  for (const node of next) {
    if (!node.taken && !node.faceUp && node.coveredBy.every((b) => next[b].taken)) {
      node.faceUp = true;
    }
  }
  return next;
}

function bestVisibleReplyValue(
  pyramid: readonly DuelPyramidNode[],
  actor: DuelPlayerState,
  other: DuelPlayerState,
  view: DuelView,
): number {
  const exposed = duelExposedSlots(pyramid);
  if (exposed.length === 0) return 0;

  let best = 0;
  const wondersLeft = duelTotalWondersBuilt(view.players) < 7;
  for (const slot of exposed) {
    const node = pyramid[slot];
    const card = node.cardId ? DUEL_CARD_BY_ID.get(node.cardId) : null;
    if (card) {
      const { cost, freeByChain } = duelCardCost(actor, other, card);
      if (actor.coins >= cost) {
        const v = estimateCardValue(card, actor, other, view, actor.seatIndex) - cost * 0.72 + (freeByChain ? 2.5 : 0);
        if (v > best) best = v;
      }
    }
    const dGold = duelDiscardGold(actor) * 0.78;
    if (dGold > best) best = dGold;

    if (wondersLeft) {
      for (const w of actor.wonders) {
        if (w.built || w.retired) continue;
        const wDef = DUEL_WONDER_BY_ID.get(w.id)!;
        const { cost } = duelWonderCost(actor, other, wDef);
        if (actor.coins >= cost) {
          const wv = wonderStrategicValue(wDef, view.age) - cost * 0.72;
          if (wv > best) best = wv;
        }
      }
    }
  }
  return best;
}

function scoreHardPlayAction(
  view: DuelView,
  me: DuelPlayerState,
  opp: DuelPlayerState,
  action: Extract<DuelAction, { type: 'build' | 'discard' | 'wonder' }>,
  baseOppReply: number,
): number {
  const seat = me.seatIndex;
  const oppSeat = opp.seatIndex;
  const node = view.pyramid[action.slot];
  const card = node?.cardId ? DUEL_CARD_BY_ID.get(node.cardId) : null;

  const meAfter: DuelPlayerState = {
    ...me,
    builtCards: [...me.builtCards],
    wonders: me.wonders.map((w) => ({ ...w })),
    tokens: [...me.tokens],
  };
  let milAfter = view.milPos;
  let myGain = 0;
  let extraTurn = false;

  if (action.type === 'build' && card) {
    const { cost, tradeFee, freeByChain } = duelCardCost(me, opp, card);
    myGain = estimateCardValue(card, me, opp, view, seat) - cost * 0.74 + (freeByChain ? 2.8 : 0);
    if (tradeFee > 0 && opp.tokens.includes('economy')) myGain -= tradeFee * 0.85;
    if (myGain >= 4000) return 10000;
    meAfter.coins -= cost;
    meAfter.builtCards.push(card.id);
    const shields = (card.shields ?? 0) + (card.color === 'military' && me.tokens.includes('strategy') ? 1 : 0);
    milAfter = seat === 0 ? milAfter + shields : milAfter - shields;
  } else if (action.type === 'discard') {
    const gainGold = duelDiscardGold(me);
    const denial = card ? estimateCardValue(card, opp, me, view, oppSeat) : 0;
    myGain = gainGold * 0.82 + (denial >= 4000 ? 1800 : 0);
    meAfter.coins += gainGold;
  } else if (action.type === 'wonder') {
    const wDef = DUEL_WONDER_BY_ID.get(action.wonderId)!;
    const { cost, tradeFee } = duelWonderCost(me, opp, wDef);
    extraTurn = Boolean(wDef.playAgain) || me.tokens.includes('theology');
    myGain = wonderStrategicValue(wDef, view.age) - cost * 0.74;
    if (tradeFee > 0 && opp.tokens.includes('economy')) myGain -= tradeFee * 0.85;
    meAfter.coins -= cost + (wDef.coinsNow ?? 0);
    const wIdx = meAfter.wonders.findIndex((w) => w.id === action.wonderId);
    if (wIdx >= 0) meAfter.wonders[wIdx].built = true;
    if (wDef.shields) {
      milAfter = seat === 0 ? milAfter + wDef.shields : milAfter - wDef.shields;
      if (Math.abs(milAfter) >= 9) return 10000;
    }
    if (card) {
      const oppVal = estimateCardValue(card, opp, me, view, oppSeat);
      if (oppVal >= 4000) myGain += 1900;
    }
  }

  const nextPyramid = simulatePyramidAfterSlot(view.pyramid, action.slot);
  const viewAfter = { ...view, milPos: milAfter };

  if (extraTurn) {
    const myFollow = bestVisibleReplyValue(nextPyramid, meAfter, opp, viewAfter);
    return myGain + myFollow * 0.85;
  }

  const oppReplyAfter = bestVisibleReplyValue(nextPyramid, opp, meAfter, viewAfter);
  if (oppReplyAfter >= 4000) return myGain - 3000;
  // Penalize creating better opp moves and reward denying existing good opp moves
  return myGain - (oppReplyAfter - baseOppReply) * 0.78;
}

export function duelBot(view: DuelView, level: BotLevel, rng: () => number): DuelAction | null {
  const actions = duelLegalActions(view, view.currentSeat);
  if (actions.length === 0) return null;
  if (actions.length === 1) return actions[0];

  const me = view.players.find((p) => p.seatIndex === view.currentSeat)!;
  const opp = view.players.find((p) => p.seatIndex !== view.currentSeat)!;

  if (level === 'easy') {
    if (rng() < 0.35) {
      return actions[Math.floor(rng() * actions.length)];
    }
    let best = actions[0];
    let bestVal = -Infinity;
    for (const act of actions) {
      let v = rng() * 3.0;
      if (act.type === 'build') {
        const node = view.pyramid[act.slot];
        const card = node?.cardId ? DUEL_CARD_BY_ID.get(node.cardId) : null;
        v += 5 + (card?.vp ?? 0) * 1.2 + (card?.coinsNow ?? 0) * 0.5;
      } else if (act.type === 'wonder') {
        v += 7;
      } else if (act.type === 'discard') {
        v += 2;
      } else if (act.type === 'draft_wonder') {
        v += DUEL_WONDER_BY_ID.get(act.wonderId)?.vp ?? 3;
      }
      if (v > bestVal) {
        bestVal = v;
        best = act;
      }
    }
    return best;
  }

  if (level === 'normal') {
    let best = actions[0];
    let bestVal = -Infinity;
    for (const act of actions) {
      // Moderate noise & purely 1-ply card heuristic without 2-ply board lookahead or resource denial
      let v = rng() * 4.5;
      if (act.type === 'build') {
        const card = DUEL_CARD_BY_ID.get(view.pyramid[act.slot]?.cardId ?? '');
        if (card) {
          const { cost } = duelCardCost(me, opp, card);
          v += (card.vp ?? 0) * 2.0 + (card.produces ? 5.5 : 0) + (card.shields ?? 0) * 2.5 + (card.science ? 4.0 : 0) + (card.coinsNow ?? 0) * 0.7 - cost * 0.7;
        }
      } else if (act.type === 'wonder') {
        const w = DUEL_WONDER_BY_ID.get(act.wonderId)!;
        const { cost } = duelWonderCost(me, opp, w);
        v += (w.vp ?? 0) * 2.0 + (w.playAgain ? 7 : 0) + (w.shields ?? 0) * 2.5 - cost * 0.7;
      } else if (act.type === 'discard') {
        v += duelDiscardGold(me) * 0.75;
      } else if (act.type === 'draft_wonder') {
        v += (DUEL_WONDER_BY_ID.get(act.wonderId)?.vp ?? 3) * 2 + rng() * 2;
      } else if (act.type === 'pick_token') {
        v += tokenStrategicValue(act.tokenId, me, view.age);
      } else if (act.type === 'destroy_card' || act.type === 'build_discard') {
        const c = DUEL_CARD_BY_ID.get(act.cardId);
        v += c ? (c.vp ?? 0) * 2 + 4 : 4;
      }
      if (v > bestVal) {
        bestVal = v;
        best = act;
      }
    }
    return best;
  }

  // Hard level: full 2-ply board lookahead + exact denial + extra-turn exploitation
  const baseOppReply =
    view.phase === 'play' ? bestVisibleReplyValue(view.pyramid, opp, me, view) : 0;

  let best = actions[0];
  let bestVal = -Infinity;
  for (const act of actions) {
    let v = rng() * 0.02;
    if (act.type === 'build' || act.type === 'discard' || act.type === 'wonder') {
      v += scoreHardPlayAction(view, me, opp, act, baseOppReply);
    } else if (act.type === 'draft_wonder') {
      v += wonderStrategicValue(DUEL_WONDER_BY_ID.get(act.wonderId)!, 1);
    } else if (act.type === 'pick_token') {
      v += tokenStrategicValue(act.tokenId, me, view.age);
    } else if (act.type === 'destroy_card') {
      const def = DUEL_CARD_BY_ID.get(act.cardId);
      v += def ? estimateCardValue(def, opp, me, view, opp.seatIndex) : 5;
    } else if (act.type === 'build_discard') {
      const def = DUEL_CARD_BY_ID.get(act.cardId);
      v += def ? estimateCardValue(def, me, opp, view, me.seatIndex) : 5;
    } else if (act.type === 'choose_starter') {
      const myBest = bestVisibleReplyValue(view.pyramid, me, opp, view);
      const oppBest = bestVisibleReplyValue(view.pyramid, opp, me, view);
      v += act.seat === me.seatIndex ? myBest - oppBest - 1.5 : 0;
    }
    if (v > bestVal) {
      bestVal = v;
      best = act;
    }
  }
  return best;
}
