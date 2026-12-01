import { computePots, evaluateBestHand } from './evaluator.js';
import {
  cardText,
  type HoldemAction,
  type HoldemActionBounds,
  type HoldemCard,
  type HoldemConfig,
  type HoldemPlayer,
  type HoldemPotAward,
  type HoldemState,
  type HoldemStreet,
} from './types.js';

const LOG_MAX = 80;

export function normalizeHoldemConfig(raw: unknown): HoldemConfig {
  const cfg = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Partial<HoldemConfig>) : {};
  const mode = cfg.mode === 'sng' ? 'sng' : 'hands';
  const handLimit = cfg.handLimit === 8 || cfg.handLimit === 12 || cfg.handLimit === 16 || cfg.handLimit === 20 ? cfg.handLimit : 12;
  const startingChips = cfg.startingChips === 500 || cfg.startingChips === 1000 || cfg.startingChips === 2000 ? cfg.startingChips : 1000;
  const smallBlind = cfg.smallBlind === 5 || cfg.smallBlind === 10 || cfg.smallBlind === 20 ? cfg.smallBlind : 10;
  return { mode, handLimit, startingChips, smallBlind };
}

export function pushHoldemLog(s: HoldemState, line: string): void {
  s.log.push(line);
  if (s.log.length > LOG_MAX) s.log.splice(0, s.log.length - LOG_MAX);
}

export function createShuffledDeck(rng: () => number): HoldemCard[] {
  const deck: HoldemCard[] = Array.from({ length: 52 }, (_, i) => i);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}

export function getPlayer(s: HoldemState, seatIndex: number): HoldemPlayer | undefined {
  return s.players.find((p) => p.seatIndex === seatIndex);
}

/** Alive players sorted by seatIndex ascending. */
export function alivePlayers(s: HoldemState): HoldemPlayer[] {
  return s.players.filter((p) => !p.eliminated).sort((a, b) => a.seatIndex - b.seatIndex);
}

/** Next seat clockwise strictly after `fromSeat` that satisfies `predicate`. */
export function nextSeatClockwise(
  s: HoldemState,
  fromSeat: number,
  predicate: (p: HoldemPlayer) => boolean,
): number | null {
  const ordered = [...s.players].sort((a, b) => a.seatIndex - b.seatIndex);
  if (ordered.length === 0) return null;
  let startIdx = ordered.findIndex((p) => p.seatIndex > fromSeat);
  if (startIdx === -1) startIdx = 0;
  for (let step = 0; step < ordered.length; step++) {
    const p = ordered[(startIdx + step) % ordered.length];
    if (predicate(p)) return p.seatIndex;
  }
  return null;
}

/** Order of seats starting strictly left (clockwise) of `dealerSeat`. */
export function seatsLeftOfDealer(s: HoldemState): number[] {
  const ordered = [...s.players].sort((a, b) => a.seatIndex - b.seatIndex);
  const idx = ordered.findIndex((p) => p.seatIndex > s.dealerSeat);
  const start = idx === -1 ? 0 : idx;
  const out: number[] = [];
  for (let i = 0; i < ordered.length; i++) {
    out.push(ordered[(start + i) % ordered.length].seatIndex);
  }
  return out;
}

/** Blinds for a given hand number (doubles every 4 hands in SNG mode, capped at 16x). */
export function blindsForHand(config: HoldemConfig, handNumber: number): { sb: number; bb: number } {
  if (config.mode !== 'sng') {
    return { sb: config.smallBlind, bb: config.smallBlind * 2 };
  }
  const level = Math.min(4, Math.floor((Math.max(1, handNumber) - 1) / 4));
  const mult = 2 ** level;
  const sb = config.smallBlind * mult;
  return { sb, bb: sb * 2 };
}

function postChips(p: HoldemPlayer, amount: number): number {
  const actual = Math.min(p.chips, Math.max(0, amount));
  p.chips -= actual;
  p.streetBet += actual;
  p.handBet += actual;
  if (p.chips === 0) p.allIn = true;
  return actual;
}

/** Starts a fresh hand in-place on `s`. Assumes >= 2 alive players. */
export function startNewHand(s: HoldemState, rng: () => number, isFirstHand = false): void {
  const alive = alivePlayers(s);
  if (alive.length < 2) {
    finalizeMatch(s);
    return;
  }

  s.handNumber += 1;
  const { sb, bb } = blindsForHand(s.config, s.handNumber);
  s.smallBlind = sb;
  s.bigBlind = bb;

  // Rotate dealer button clockwise among alive players (first hand picks dealerSeat already initialized).
  if (!isFirstHand) {
    const nextDealer = nextSeatClockwise(s, s.dealerSeat, (p) => !p.eliminated);
    if (nextDealer !== null) s.dealerSeat = nextDealer;
  }

  s.phase = 'playing';
  s.street = 'preflop';
  s.deck = createShuffledDeck(rng);
  s.community = [];
  s.currentBet = 0;
  s.minRaiseDelta = bb;
  s.raiseLockedSeats = [];
  s.lastAwards = [];
  s.readyNext = [];

  for (const p of s.players) {
    p.streetBet = 0;
    p.handBet = 0;
    p.hole = null;
    p.folded = p.eliminated;
    p.allIn = false;
    p.actedThisStreet = p.eliminated;
    p.revealed = false;
    p.lastAction = null;
    p.showdownHandName = null;
    p.lastHandDelta = 0;
    if (!p.eliminated) {
      p.handsPlayed += 1;
    }
  }

  // Deal 2 hole cards clockwise from left of dealer.
  const dealOrder = seatsLeftOfDealer(s).filter((seat) => !getPlayer(s, seat)!.eliminated);
  const dealt = new Map<number, HoldemCard[]>();
  for (const seat of dealOrder) dealt.set(seat, []);
  for (let round = 0; round < 2; round++) {
    for (const seat of dealOrder) {
      dealt.get(seat)!.push(s.deck.pop()!);
    }
  }
  for (const seat of dealOrder) {
    const cards = dealt.get(seat)!;
    getPlayer(s, seat)!.hole = [cards[0], cards[1]];
  }

  // Assign blinds: Heads-Up => dealer is SB, other is BB. 3+ => left of dealer is SB, next is BB.
  if (alive.length === 2) {
    s.sbSeat = s.dealerSeat;
    s.bbSeat = nextSeatClockwise(s, s.dealerSeat, (p) => !p.eliminated)!;
  } else {
    s.sbSeat = nextSeatClockwise(s, s.dealerSeat, (p) => !p.eliminated)!;
    s.bbSeat = nextSeatClockwise(s, s.sbSeat, (p) => !p.eliminated)!;
  }

  const sbPlayer = getPlayer(s, s.sbSeat)!;
  const bbPlayer = getPlayer(s, s.bbSeat)!;
  const sbPosted = postChips(sbPlayer, sb);
  sbPlayer.lastAction = sbPlayer.allIn ? `小盲全下 ${sbPosted}` : `小盲 ${sbPosted}`;
  const bbPosted = postChips(bbPlayer, bb);
  bbPlayer.lastAction = bbPlayer.allIn ? `大盲全下 ${bbPosted}` : `大盲 ${bbPosted}`;

  if (sbPlayer.allIn) sbPlayer.allIns += 1;
  if (bbPlayer.allIn) bbPlayer.allIns += 1;

  s.currentBet = Math.max(sbPosted, bbPosted);
  s.minRaiseDelta = bb;
  s.pots = computePots(s.players);

  const blindLabel = s.config.mode === 'sng' ? `（盲注 ${sb}/${bb}）` : `（${sb}/${bb}）`;
  pushHoldemLog(s, `—— 第 ${s.handNumber} 手开始${blindLabel} · ${getPlayer(s, s.dealerSeat)!.nickname} 坐庄`);

  // Determine first to act preflop: left of BB (in Heads-Up, that's SB/dealer).
  const firstSeat = findNextActor(s, s.bbSeat);
  if (firstSeat === null || shouldAutoRunout(s)) {
    runoutAndSettle(s);
  } else {
    s.currentSeat = firstSeat;
  }
}

function canAct(p: HoldemPlayer): boolean {
  return !p.eliminated && !p.folded && !p.allIn;
}

function findNextActor(s: HoldemState, afterSeat: number): number | null {
  return nextSeatClockwise(s, afterSeat, (p) => canAct(p) && (!p.actedThisStreet || p.streetBet < s.currentBet));
}

function liveNotFolded(s: HoldemState): HoldemPlayer[] {
  return s.players.filter((p) => !p.eliminated && !p.folded);
}

/** True when no further betting is possible on this or future streets (<= 1 non-all-in live player and no pending call). */
function shouldAutoRunout(s: HoldemState): boolean {
  const contenders = liveNotFolded(s);
  if (contenders.length <= 1) return true;
  const active = contenders.filter((p) => !p.allIn);
  if (active.length === 0) return true;
  if (active.length === 1) {
    // Only run out if this lone non-all-in player doesn't still owe chips to match currentBet
    return active[0].streetBet >= s.currentBet;
  }
  return false;
}

/** Minimal state slice accepted by `getHoldemActionBounds` so both engine and frontend HoldemView can share it. */
export type HoldemBoundsInput = Pick<
  HoldemState,
  'phase' | 'currentSeat' | 'currentBet' | 'bigBlind' | 'minRaiseDelta' | 'raiseLockedSeats'
> & {
  players: ReadonlyArray<Pick<HoldemPlayer, 'seatIndex' | 'chips' | 'streetBet' | 'folded' | 'allIn' | 'eliminated'>>;
};

/** Computes exact legal action bounds for a given seat during `playing`. */
export function getHoldemActionBounds(s: HoldemBoundsInput, seatIndex: number): HoldemActionBounds {
  const none: HoldemActionBounds = {
    canFold: false,
    canCheck: false,
    canCall: false,
    callAmount: 0,
    canRaise: false,
    minRaiseTo: 0,
    maxRaiseTo: 0,
    isAllInOnlyCall: false,
  };
  if (s.phase !== 'playing' || s.currentSeat !== seatIndex) return none;
  const p = s.players.find((pl) => pl.seatIndex === seatIndex);
  if (!p || p.eliminated || p.folded || p.allIn) return none;

  const toCall = Math.max(0, s.currentBet - p.streetBet);
  const callAmount = Math.min(toCall, p.chips);
  const maxRaiseTo = p.streetBet + p.chips;
  const raiseLocked = s.raiseLockedSeats.includes(seatIndex);

  // Can raise if player has chips beyond matching currentBet AND action is not locked by a short all-in
  // AND there is at least one other live player who is not all-in.
  const othersCanRespond = s.players.some((o) => !o.eliminated && !o.folded && o.seatIndex !== seatIndex && !o.allIn);
  const rawMinRaiseTo = s.currentBet === 0 ? s.bigBlind : s.currentBet + s.minRaiseDelta;
  const minRaiseTo = Math.min(rawMinRaiseTo, maxRaiseTo);
  const canRaise = !raiseLocked && maxRaiseTo > s.currentBet && othersCanRespond && p.chips > callAmount;

  return {
    canFold: true,
    canCheck: toCall === 0,
    canCall: toCall > 0,
    callAmount,
    canRaise,
    minRaiseTo,
    maxRaiseTo,
    isAllInOnlyCall: toCall > 0 && p.chips <= toCall,
  };
}

export function holdemLegalActions(s: HoldemState, seatIndex: number): HoldemAction[] {
  if (s.phase === 'hand_over') {
    const p = getPlayer(s, seatIndex);
    if (p && !p.eliminated && !s.readyNext.includes(seatIndex)) {
      return [{ type: 'next_hand' }];
    }
    return [];
  }
  if (s.phase !== 'playing' || s.currentSeat !== seatIndex) return [];
  const b = getHoldemActionBounds(s, seatIndex);
  const out: HoldemAction[] = [];
  if (b.canCheck) out.push({ type: 'check' });
  if (b.canCall) out.push({ type: 'call' });
  if (b.canFold) out.push({ type: 'fold' });
  if (b.canRaise) {
    out.push({ type: 'raise', to: b.minRaiseTo });
    if (b.maxRaiseTo > b.minRaiseTo) {
      out.push({ type: 'raise', to: b.maxRaiseTo });
    }
  }
  return out;
}

function advanceStreetOrSettle(s: HoldemState): void {
  const contenders = liveNotFolded(s);
  if (contenders.length <= 1) {
    settleHand(s);
    return;
  }

  const nextMap: Record<HoldemStreet, HoldemStreet | null> = {
    preflop: 'flop',
    flop: 'turn',
    turn: 'river',
    river: null,
  };
  const nextStreet = nextMap[s.street];
  if (!nextStreet) {
    settleHand(s);
    return;
  }

  // Deal community cards
  s.street = nextStreet;
  if (nextStreet === 'flop') {
    s.community.push(s.deck.pop()!, s.deck.pop()!, s.deck.pop()!);
    pushHoldemLog(s, `翻牌：${s.community.map(cardText).join(' ')}`);
  } else if (nextStreet === 'turn') {
    const c = s.deck.pop()!;
    s.community.push(c);
    pushHoldemLog(s, `转牌：${cardText(c)}`);
  } else if (nextStreet === 'river') {
    const c = s.deck.pop()!;
    s.community.push(c);
    pushHoldemLog(s, `河牌：${cardText(c)}`);
  }

  // Reset street bets and action flags
  s.currentBet = 0;
  s.minRaiseDelta = s.bigBlind;
  s.raiseLockedSeats = [];
  for (const p of s.players) {
    p.streetBet = 0;
    p.actedThisStreet = p.eliminated || p.folded || p.allIn;
    if (!p.folded && !p.allIn && !p.eliminated) {
      p.lastAction = null;
    }
  }

  if (shouldAutoRunout(s)) {
    runoutAndSettle(s);
    return;
  }

  // Postflop: first to act is left of dealer (works for both Heads-Up and 3+ players!)
  const firstSeat = findNextActor(s, s.dealerSeat);
  if (firstSeat === null) {
    runoutAndSettle(s);
  } else {
    s.currentSeat = firstSeat;
  }
}

function runoutAndSettle(s: HoldemState): void {
  const contenders = liveNotFolded(s);
  if (contenders.length > 1) {
    // Reveal all remaining contenders immediately during all-in runout
    for (const p of contenders) p.revealed = true;
    while (s.community.length < 5) {
      if (s.community.length === 0) {
        s.street = 'flop';
        s.community.push(s.deck.pop()!, s.deck.pop()!, s.deck.pop()!);
        pushHoldemLog(s, `翻牌：${s.community.map(cardText).join(' ')}`);
      } else if (s.community.length === 3) {
        s.street = 'turn';
        const c = s.deck.pop()!;
        s.community.push(c);
        pushHoldemLog(s, `转牌：${cardText(c)}`);
      } else {
        s.street = 'river';
        const c = s.deck.pop()!;
        s.community.push(c);
        pushHoldemLog(s, `河牌：${cardText(c)}`);
      }
    }
  }
  settleHand(s);
}

function settleHand(s: HoldemState): void {
  s.pots = computePots(s.players);
  s.currentSeat = null;

  const contenders = liveNotFolded(s);
  const isShowdown = contenders.length > 1;
  const evals = new Map<number, ReturnType<typeof evaluateBestHand>>();

  if (isShowdown) {
    for (const p of contenders) {
      p.revealed = true;
      if (p.hole && s.community.length === 5) {
        const ev = evaluateBestHand([...p.hole, ...s.community]);
        evals.set(p.seatIndex, ev);
        p.showdownHandName = ev.name;
      }
    }
  }

  const awards: HoldemPotAward[] = [];
  const wonBySeat = new Map<number, number>();
  const leftOrder = seatsLeftOfDealer(s);

  s.pots.forEach((pot, potIndex) => {
    if (pot.amount <= 0 || pot.eligibleSeats.length === 0) return;

    let winners: number[] = [];
    let handName: string | null = null;
    let bestFive: HoldemCard[] = [];

    if (!isShowdown || pot.eligibleSeats.length === 1) {
      winners = [pot.eligibleSeats[0]];
      const ev = evals.get(winners[0]);
      if (isShowdown && ev) {
        handName = ev.name;
        bestFive = ev.bestFive;
      }
    } else {
      let bestScore = -1;
      for (const seat of pot.eligibleSeats) {
        const ev = evals.get(seat);
        if (!ev) continue;
        if (ev.score > bestScore) {
          bestScore = ev.score;
          winners = [seat];
          handName = ev.name;
          bestFive = ev.bestFive;
        } else if (ev.score === bestScore) {
          winners.push(seat);
        }
      }
    }

    // Order winners clockwise from left of dealer for odd-chip distribution
    winners.sort((a, b) => leftOrder.indexOf(a) - leftOrder.indexOf(b));
    const share = Math.floor(pot.amount / winners.length);
    let rem = pot.amount - share * winners.length;

    for (const seat of winners) {
      const gain = share + (rem > 0 ? 1 : 0);
      if (rem > 0) rem -= 1;
      const p = getPlayer(s, seat)!;
      p.chips += gain;
      wonBySeat.set(seat, (wonBySeat.get(seat) ?? 0) + gain);
    }

    awards.push({ potIndex, amount: pot.amount, winners, handName, bestFive });

    const potLabel = potIndex === 0 ? '主池' : `边池${potIndex}`;
    const names = winners.map((seat) => getPlayer(s, seat)!.nickname).join('、');
    if (handName) {
      pushHoldemLog(s, `${names} 以「${handName}」赢得${potLabel} ${pot.amount}`);
    } else {
      pushHoldemLog(s, `${names} 赢得${potLabel} ${pot.amount}（对手全员弃牌）`);
    }
  });

  // Update per-player net deltas & match stats
  for (const p of s.players) {
    if (p.eliminated) continue;
    const won = wonBySeat.get(p.seatIndex) ?? 0;
    p.lastHandDelta = won - p.handBet;
    if (won > 0) {
      p.handsWon += 1;
      if (isShowdown) p.showdownsWon += 1;
      if (won > p.biggestPotWon) p.biggestPotWon = won;
    }
  }

  // Mark bustouts (assign elimination order; if multiple bust same hand, larger starting stack this hand ranks higher)
  const busted = s.players
    .filter((p) => !p.eliminated && p.chips <= 0)
    .sort((a, b) => a.handBet - b.handBet || a.seatIndex - b.seatIndex);
  for (const p of busted) {
    p.chips = 0;
    p.eliminated = true;
    p.eliminatedOrder = s.nextEliminatedOrder++;
    pushHoldemLog(s, `${p.nickname} 筹码耗尽出局`);
  }

  s.lastAwards = awards;
  s.readyNext = [];

  const remaining = alivePlayers(s);
  const reachedLimit = s.config.mode === 'hands' && s.handNumber >= s.config.handLimit;
  if (remaining.length <= 1 || reachedLimit) {
    finalizeMatch(s);
  } else {
    s.phase = 'hand_over';
  }
}

export function finalizeMatch(s: HoldemState): void {
  s.phase = 'finished';
  s.currentSeat = null;
  const ranked = [...s.players].sort((a, b) => {
    if (b.chips !== a.chips) return b.chips - a.chips;
    // Both 0 chips: later eliminated ranks higher
    if (a.eliminated && b.eliminated && b.eliminatedOrder !== a.eliminatedOrder) {
      return b.eliminatedOrder - a.eliminatedOrder;
    }
    if (b.handsWon !== a.handsWon) return b.handsWon - a.handsWon;
    return a.seatIndex - b.seatIndex;
  });
  const topChips = ranked[0]?.chips ?? 0;
  s.winners = ranked.filter((p) => p.chips === topChips && !p.eliminated).map((p) => p.seatIndex);
  if (s.winners.length === 0 && ranked[0]) s.winners = [ranked[0].seatIndex];
  const champNames = s.winners.map((seat) => getPlayer(s, seat)!.nickname).join('、');
  pushHoldemLog(s, `牌局结束，${champNames} 以 ${topChips} 筹码登顶！`);
}

export function applyHoldemAction(
  prev: HoldemState,
  seatIndex: number,
  action: HoldemAction,
  rng: () => number = Math.random,
): HoldemState {
  if (prev.phase === 'finished') throw new Error('牌局已经结束');
  const mePrev = getPlayer(prev, seatIndex);
  if (!mePrev) throw new Error('你不在这桌牌局里');

  const s: HoldemState = structuredClone(prev);
  const actor = getPlayer(s, seatIndex)!;

  if (s.phase === 'hand_over') {
    if (action.type !== 'next_hand') throw new Error('本手已结算，请点击下一手继续');
    if (actor.eliminated) throw new Error('已出局玩家无需确认下一手');
    if (!s.readyNext.includes(seatIndex)) {
      s.readyNext.push(seatIndex);
    }
    s.seq += 1;

    const alive = alivePlayers(s);
    const aliveHumans = alive.filter((p) => !p.isBot);
    const allHumansReady = aliveHumans.length > 0 && aliveHumans.every((p) => s.readyNext.includes(p.seatIndex));
    const allAliveReady = alive.every((p) => s.readyNext.includes(p.seatIndex));

    if (allHumansReady || allAliveReady) {
      startNewHand(s, rng, false);
    }
    return s;
  }

  // Playing phase
  if (s.currentSeat !== seatIndex) throw new Error('还没轮到你行动');
  if (!canAct(actor)) throw new Error('当前无法行动');

  const bounds = getHoldemActionBounds(s, seatIndex);

  switch (action.type) {
    case 'fold': {
      actor.folded = true;
      actor.actedThisStreet = true;
      actor.lastAction = '弃牌';
      pushHoldemLog(s, `${actor.nickname} 弃牌`);
      break;
    }
    case 'check': {
      if (!bounds.canCheck) throw new Error('当前需要跟注或加注，不能过牌');
      actor.actedThisStreet = true;
      actor.lastAction = '过牌';
      pushHoldemLog(s, `${actor.nickname} 过牌`);
      break;
    }
    case 'call': {
      if (!bounds.canCall) throw new Error('当前无需跟注，可以直接过牌');
      const paid = postChips(actor, bounds.callAmount);
      actor.actedThisStreet = true;
      if (actor.allIn) {
        actor.allIns += 1;
        actor.lastAction = `全下 ${actor.streetBet}`;
        pushHoldemLog(s, `${actor.nickname} 跟注并全下（投入 ${paid}）`);
      } else {
        actor.lastAction = `跟注 ${paid}`;
        pushHoldemLog(s, `${actor.nickname} 跟注 ${paid}`);
      }
      break;
    }
    case 'raise': {
      if (!bounds.canRaise) throw new Error('当前无法加注');
      const target = action.to;
      if (!Number.isInteger(target) || target < bounds.minRaiseTo || target > bounds.maxRaiseTo) {
        throw new Error(`加注额需在 ${bounds.minRaiseTo} 到 ${bounds.maxRaiseTo} 之间`);
      }
      const prevBet = s.currentBet;
      const needed = target - actor.streetBet;
      postChips(actor, needed);
      const actualNewBet = actor.streetBet;
      const raiseDelta = actualNewBet - prevBet;
      const isFullRaise = prevBet === 0 ? raiseDelta >= s.bigBlind : raiseDelta >= s.minRaiseDelta;

      s.currentBet = actualNewBet;
      actor.actedThisStreet = true;

      if (isFullRaise) {
        s.minRaiseDelta = Math.max(s.bigBlind, raiseDelta);
        s.raiseLockedSeats = [];
        for (const p of s.players) {
          if (p.seatIndex !== seatIndex && canAct(p)) {
            p.actedThisStreet = false;
          }
        }
      } else {
        // Short all-in above currentBet does NOT reopen raising for players who already acted this street
        for (const p of s.players) {
          if (p.seatIndex !== seatIndex && canAct(p) && p.actedThisStreet) {
            if (!s.raiseLockedSeats.includes(p.seatIndex)) {
              s.raiseLockedSeats.push(p.seatIndex);
            }
          }
        }
      }

      if (actor.allIn) {
        actor.allIns += 1;
        actor.lastAction = `全下 ${actualNewBet}`;
        pushHoldemLog(s, `${actor.nickname} 全下至 ${actualNewBet}！`);
      } else if (prevBet === 0) {
        actor.lastAction = `下注 ${actualNewBet}`;
        pushHoldemLog(s, `${actor.nickname} 下注 ${actualNewBet}`);
      } else {
        actor.lastAction = `加注至 ${actualNewBet}`;
        pushHoldemLog(s, `${actor.nickname} 加注至 ${actualNewBet}`);
      }
      break;
    }
    default:
      throw new Error('未知操作');
  }

  s.pots = computePots(s.players);
  s.seq += 1;

  // Check if everyone else folded
  if (liveNotFolded(s).length <= 1) {
    settleHand(s);
    return s;
  }

  // Find next player to act on this street
  const nextActor = findNextActor(s, seatIndex);
  if (nextActor !== null) {
    s.currentSeat = nextActor;
    return s;
  }

  // Street betting complete
  advanceStreetOrSettle(s);
  return s;
}
