import { createShuffled54 } from '../dengyan/rules.js';
import { ddzBeats, ddzIsBomb, ddzPick, ddzSortHand } from './combos.js';
import type { DdzAction, DdzConfig, DdzPlayer, DdzRoundRow, DdzState } from './types.js';

const LOG_MAX = 80;

export function normalizeDdzConfig(raw: unknown): DdzConfig {
  const cfg = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Partial<DdzConfig>) : {};
  const totalRounds = cfg.totalRounds === 3 || cfg.totalRounds === 6 || cfg.totalRounds === 10 ? cfg.totalRounds : 6;
  const maxMultiplier = cfg.maxMultiplier === 16 || cfg.maxMultiplier === 32 || cfg.maxMultiplier === 64 ? cfg.maxMultiplier : 32;
  return { totalRounds, maxMultiplier };
}

export function pushDdzLog(s: DdzState, line: string): void {
  s.log.push(line);
  if (s.log.length > LOG_MAX) s.log.splice(0, s.log.length - LOG_MAX);
}

export function ddzPlayer(s: DdzState, seat: number): DdzPlayer | undefined {
  return s.players.find((p) => p.seatIndex === seat);
}

export function ddzNextSeat(s: DdzState, from: number): number {
  const order = s.players.map((p) => p.seatIndex).sort((a, b) => a - b);
  return order[(order.indexOf(from) + 1) % order.length];
}

/** Deals a new hand: 17 each, 3 at the bottom, and starts the calling round at `firstSeat`. */
export function dealDdzHand(s: DdzState, firstSeat: number, rng: () => number, redeals = 0): void {
  const deck = createShuffled54(rng);
  s.phase = 'bidding';
  s.landlord = null;
  s.bottom = deck.slice(51);
  s.players.forEach((p, i) => {
    p.hand = ddzSortHand(deck.slice(i * 17, i * 17 + 17));
    p.playsThisRound = 0;
    p.lastAction = null;
  });
  s.bidding = { stage: 'call', firstSeat, caller: null, candidate: null, queue: [], declined: [], grabs: 0, redeals };
  s.currentSeat = firstSeat;
  s.trick = null;
  s.passesInRow = 0;
  s.multiplier = 1;
  s.bombsThisRound = 0;
  s.spring = null;
  s.lastPlay = null;
  s.discards = [];
  s.lastRoundRows = [];
  s.lastRoundWinners = [];
  s.readyNext = [];
  s.seq += 1;
}

export function startDdzRound(s: DdzState, firstSeat: number, rng: () => number): void {
  s.roundNumber += 1;
  dealDdzHand(s, firstSeat, rng);
  pushDdzLog(s, `第 ${s.roundNumber} 局开始，${ddzPlayer(s, firstSeat)!.nickname} 先叫`);
}

function becomeLandlord(s: DdzState, seat: number): void {
  const p = ddzPlayer(s, seat)!;
  s.landlord = seat;
  s.bidding = null;
  s.phase = 'playing';
  p.hand = ddzSortHand([...p.hand, ...s.bottom]);
  p.landlordRounds += 1;
  for (const q of s.players) q.lastAction = null;
  s.currentSeat = seat;
  s.trick = null;
  s.passesInRow = 0;
  s.seq += 1;
  pushDdzLog(s, `${p.nickname} 当了地主，底牌亮出，倍数 ×${s.multiplier}`);
}

/** After a decision in the grab round: ask the next player, or settle who is landlord. */
function advanceGrab(s: DdzState): void {
  const b = s.bidding!;
  if (b.queue.length > 0) {
    s.currentSeat = b.queue[0];
    return;
  }
  becomeLandlord(s, b.candidate!);
}

function bid(s: DdzState, seat: number, take: boolean, rng: () => number): void {
  const b = s.bidding!;
  const p = ddzPlayer(s, seat)!;
  s.seq += 1;
  if (b.stage === 'call') {
    if (take) {
      p.lastAction = '叫地主';
      pushDdzLog(s, `${p.nickname} 叫地主`);
      b.caller = seat;
      b.candidate = seat;
      b.stage = 'grab';
      // Everyone after the caller who hasn't already declined may grab once.
      const order: number[] = [];
      for (let x = ddzNextSeat(s, seat); x !== seat; x = ddzNextSeat(s, x)) if (!b.declined.includes(x)) order.push(x);
      b.queue = order;
      if (order.length === 0) becomeLandlord(s, seat);
      else s.currentSeat = order[0];
      return;
    }
    p.lastAction = '不叫';
    pushDdzLog(s, `${p.nickname} 不叫`);
    b.declined.push(seat);
    const next = ddzNextSeat(s, seat);
    if (next === b.firstSeat && b.redeals >= 2) {
      // Third time nobody wants it: whoever was asked first this time has to take it.
      pushDdzLog(s, `连续三次没人叫，${ddzPlayer(s, b.firstSeat)!.nickname} 直接当地主`);
      becomeLandlord(s, b.firstSeat);
      return;
    }
    if (next === b.firstSeat) {
      // Nobody wanted it: redeal, next player starts.
      pushDdzLog(s, '没人叫地主，重新发牌');
      dealDdzHand(s, ddzNextSeat(s, b.firstSeat), rng, b.redeals + 1);
      return;
    }
    s.currentSeat = next;
    return;
  }

  // Grab round.
  b.queue = b.queue.filter((x) => x !== seat);
  if (take) {
    b.grabs += 1;
    b.candidate = seat;
    s.multiplier = Math.min(s.config.maxMultiplier, s.multiplier * 2);
    p.lastAction = '抢地主';
    pushDdzLog(s, `${p.nickname} 抢地主（×${s.multiplier}）`);
    // The caller gets the last word if someone grabbed from them.
    if (seat !== b.caller && !b.queue.includes(b.caller!) && b.queue.length === 0) b.queue.push(b.caller!);
  } else {
    p.lastAction = '不抢';
    pushDdzLog(s, `${p.nickname} 不抢`);
    if (b.queue.length === 0 && b.candidate !== b.caller && seat !== b.caller && !b.declined.includes(b.caller!)) {
      // The last of the others declined after someone grabbed: the caller decides.
      b.queue.push(b.caller!);
    }
  }
  if (seat === b.caller) b.queue = [];
  advanceGrab(s);
}

function settle(s: DdzState, winnerSeat: number): void {
  const landlord = s.landlord!;
  const landlordWon = winnerSeat === landlord;
  const lord = ddzPlayer(s, landlord)!;
  const farmers = s.players.filter((p) => p.seatIndex !== landlord);
  if (landlordWon && farmers.every((f) => f.playsThisRound === 0)) s.spring = 'spring';
  if (!landlordWon && lord.playsThisRound === 1) s.spring = 'anti';
  if (s.spring) s.multiplier = Math.min(s.config.maxMultiplier, s.multiplier * 2);
  const m = s.multiplier;

  const rows: DdzRoundRow[] = [];
  for (const p of s.players) {
    const isLord = p.seatIndex === landlord;
    const delta = isLord ? (landlordWon ? 2 * m : -2 * m) : landlordWon ? -m : m;
    p.totalScore += delta;
    p.lastRoundDelta = delta;
    const won = isLord === landlordWon;
    if (won) p.roundsWon += 1;
    if (isLord && won) p.landlordWins += 1;
    if (won && s.spring) p.springs += 1;
    rows.push({ seatIndex: p.seatIndex, isLandlord: isLord, roundDelta: delta, totalScore: p.totalScore });
  }
  s.lastRoundRows = rows;
  // The one who went out comes first: they call first next hand.
  s.lastRoundWinners = landlordWon ? [landlord] : [winnerSeat, ...farmers.map((f) => f.seatIndex).filter((x) => x !== winnerSeat)];
  s.seq += 1;
  const who = landlordWon ? `地主 ${lord.nickname}` : '农民';
  const spring = s.spring === 'spring' ? '，春天！' : s.spring === 'anti' ? '，反春！' : '';
  pushDdzLog(s, `${who} 赢了第 ${s.roundNumber} 局${spring}（×${m}）`);
  s.phase = s.roundNumber >= s.config.totalRounds ? 'finished' : 'round_over';
}

export function ddzLegalActions(s: DdzState, seat: number): DdzAction[] {
  if (s.phase === 'round_over') return s.readyNext.includes(seat) ? [] : [{ type: 'next_round' }];
  if (s.currentSeat !== seat) return [];
  if (s.phase === 'bidding') return [{ type: 'bid', take: true }, { type: 'bid', take: false }];
  if (s.phase === 'playing') return s.trick && s.trick.seatIndex !== seat ? [{ type: 'pass' }] : [];
  return [];
}

export function applyDdzAction(prev: DdzState, seat: number, action: DdzAction, rng: () => number = Math.random): DdzState {
  if (prev.phase === 'finished') throw new Error('牌局已经结束');
  if (!ddzPlayer(prev, seat)) throw new Error('你不在这桌牌局里');
  const s: DdzState = structuredClone(prev);
  const me = ddzPlayer(s, seat)!;

  if (s.phase === 'round_over') {
    if (action.type !== 'next_round') throw new Error('这局结束了，点「下一局」继续');
    if (!s.readyNext.includes(seat)) s.readyNext.push(seat);
    s.seq += 1;
    const humans = s.players.filter((p) => !p.isBot);
    if (humans.every((p) => s.readyNext.includes(p.seatIndex)) || s.players.every((p) => s.readyNext.includes(p.seatIndex))) {
      // Whoever went out first last hand calls first.
      const first = s.lastRoundWinners[0] ?? ddzNextSeat(s, s.currentSeat);
      startDdzRound(s, first, rng);
    }
    return s;
  }

  if (s.currentSeat !== seat) throw new Error('还没轮到你');

  if (s.phase === 'bidding') {
    if (action.type !== 'bid') throw new Error('现在是叫地主的时候');
    bid(s, seat, action.take === true, rng);
    return s;
  }

  if (action.type === 'pass') {
    if (!s.trick || s.trick.seatIndex === seat) throw new Error('该你先出牌，不能不要');
    me.lastAction = '不要';
    s.passesInRow += 1;
    s.seq += 1;
    pushDdzLog(s, `${me.nickname} 不要`);
    const next = ddzNextSeat(s, seat);
    if (s.passesInRow >= 2) {
      // Both others passed: the trick's owner leads again.
      s.trick = null;
      s.passesInRow = 0;
      for (const p of s.players) p.lastAction = null;
    }
    s.currentSeat = next;
    return s;
  }

  if (action.type === 'play') {
    const cards = action.cards;
    if (!Array.isArray(cards) || cards.length === 0) throw new Error('先选要出的牌');
    const inHand = new Set(me.hand);
    if (new Set(cards).size !== cards.length || cards.some((c) => !inHand.has(c))) throw new Error('你手里没有这些牌');
    const target = s.trick && s.trick.seatIndex !== seat ? s.trick.combo : null;
    const combo = ddzPick(cards, target);
    if (!combo) throw new Error(target ? '这手牌压不过桌上的牌' : '这几张牌不成牌型');
    if (target && !ddzBeats(combo, target)) throw new Error('这手牌压不过桌上的牌');

    const played = new Set(cards);
    me.hand = me.hand.filter((c) => !played.has(c));
    me.playsThisRound += 1;
    me.cardsPlayed += cards.length;
    for (const p of s.players) p.lastAction = null;
    me.lastAction = combo.label;
    s.passesInRow = 0;
    s.seq += 1;
    const sorted = ddzSortHand(cards);
    s.trick = { seatIndex: seat, cards: sorted, combo };
    s.lastPlay = { seatIndex: seat, cards: sorted, combo, seq: s.seq };
    // Rooms saved before this field existed have none yet.
    (s.discards ??= []).push({ seatIndex: seat, cards: sorted, seq: s.seq });
    if (ddzIsBomb(combo.kind)) {
      me.bombsPlayed += 1;
      s.bombsThisRound += 1;
      s.multiplier = Math.min(s.config.maxMultiplier, s.multiplier * 2);
      pushDdzLog(s, `${me.nickname} 打出${combo.label}！倍数 ×${s.multiplier}`);
    } else {
      pushDdzLog(s, `${me.nickname} 出 ${combo.label}`);
    }
    if (me.hand.length === 0) {
      settle(s, seat);
      return s;
    }
    s.currentSeat = ddzNextSeat(s, seat);
    return s;
  }

  throw new Error('现在不能这样做');
}
