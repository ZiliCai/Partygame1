import { gdBeats, gdIsBomb, gdIsWild, gdOrder, gdPick, gdSortHand, gdValue } from './combos.js';
import { GD_LEVEL_NAMES, type GdAction, type GdCard, type GdConfig, type GdPlayer, type GdState } from './types.js';

const LOG_MAX = 80;
/** Safety stop: a match that runs this many hands goes to the team with the higher level. */
export const GD_MAX_HANDS = 40;
/** Highest value a returned card may have: '10'. */
const GIVE_BACK_MAX = 8;

export function normalizeGdConfig(raw: unknown): GdConfig {
  const cfg = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Partial<GdConfig>) : {};
  return { target: cfg.target === 6 || cfg.target === 8 || cfg.target === 12 ? cfg.target : 12 };
}

export function pushGdLog(s: GdState, line: string): void {
  s.log.push(line);
  if (s.log.length > LOG_MAX) s.log.splice(0, s.log.length - LOG_MAX);
}

export function gdPlayer(s: GdState, seat: number): GdPlayer | undefined {
  return s.players.find((p) => p.seatIndex === seat);
}

function order(s: GdState): number[] {
  return s.players.map((p) => p.seatIndex).sort((a, b) => a - b);
}

/** Next seat round the table that is still holding cards. */
export function gdNextActive(s: GdState, from: number): number {
  const seats = order(s);
  let i = seats.indexOf(from);
  for (let k = 0; k < seats.length; k++) {
    i = (i + 1) % seats.length;
    const p = gdPlayer(s, seats[i])!;
    if (p.place === null) return p.seatIndex;
  }
  return from;
}

export function gdPartner(s: GdState, seat: number): GdPlayer {
  const me = gdPlayer(s, seat)!;
  return s.players.find((p) => p.team === me.team && p.seatIndex !== seat)!;
}

function shuffled108(rng: () => number): GdCard[] {
  const d = Array.from({ length: 108 }, (_, i) => i);
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}

/** Best card a player must hand over as tribute: the highest, never a wild. */
function tributeCard(hand: readonly GdCard[], level: number): GdCard {
  return [...hand].filter((c) => !gdIsWild(c, level)).sort((a, b) => gdValue(b, level) - gdValue(a, level) || b - a)[0];
}

/** Deals a hand. After the first, the losers pay tribute (unless they hold both big jokers). */
export function startGdHand(s: GdState, rng: () => number): void {
  const prev = s.lastHand;
  s.handNumber += 1;
  s.level = s.levels[s.levelTeam];
  const deck = shuffled108(rng);
  s.players.forEach((p, i) => {
    p.hand = gdSortHand(deck.slice(i * 27, i * 27 + 27), s.level);
    p.place = null;
    p.lastAction = null;
  });
  s.trick = null;
  s.passed = [];
  s.finishOrder = [];
  s.tributes = [];
  s.resisted = false;
  s.lastPlay = null;
  s.discards = [];
  s.readyNext = [];
  s.seq += 1;
  const lv = GD_LEVEL_NAMES[s.level];
  pushGdLog(s, `第 ${s.handNumber} 副，打 ${lv}`);

  if (!prev) {
    s.phase = 'playing';
    s.currentSeat = order(s)[Math.floor(rng() * 4)];
    return;
  }

  const places = prev.places;
  const first = places[0];
  const doubleWin = gdPlayer(s, places[1])!.team === gdPlayer(s, first)!.team;
  const payers = doubleWin ? [places[2], places[3]] : [places[3]];
  const receivers = doubleWin ? [places[0], places[1]] : [places[0]];
  const bigJokers = payers.reduce((a, seat) => a + gdPlayer(s, seat)!.hand.filter((c) => gdOrder(c) === 14).length, 0);
  if (bigJokers >= 2) {
    s.resisted = true;
    s.phase = 'playing';
    s.currentSeat = first;
    pushGdLog(s, '输家手握两张大王，抗贡！头游先出');
    return;
  }

  const gifts = payers
    .map((seat) => ({ seat, card: tributeCard(gdPlayer(s, seat)!.hand, s.level) }))
    .sort((a, b) => gdValue(b.card, s.level) - gdValue(a.card, s.level));
  gifts.forEach((g, i) => {
    const from = gdPlayer(s, g.seat)!;
    const to = gdPlayer(s, receivers[i])!;
    from.hand = from.hand.filter((c) => c !== g.card);
    to.hand = gdSortHand([...to.hand, g.card], s.level);
    from.tributesPaid += 1;
    s.tributes.push({ from: from.seatIndex, to: to.seatIndex, card: g.card, back: null });
    pushGdLog(s, `${from.nickname} 向 ${to.nickname} 进贡`);
  });
  s.phase = 'tribute';
  s.currentSeat = s.tributes[0].to;
}

/** Whether a card may be given back: '10' or lower, unless the hand has nothing that low. */
export function gdCanGiveBack(hand: readonly GdCard[], card: GdCard, level: number): boolean {
  if (!hand.includes(card)) return false;
  const low = hand.filter((c) => gdValue(c, level) <= GIVE_BACK_MAX);
  return low.length === 0 || gdValue(card, level) <= GIVE_BACK_MAX;
}

function teamOut(s: GdState, team: 0 | 1): boolean {
  return s.players.filter((p) => p.team === team).every((p) => p.place !== null);
}

function settleHand(s: GdState): void {
  // Whoever is still holding cards finishes last, in turn order.
  let seat = s.currentSeat;
  for (let k = 0; k < 4 && s.finishOrder.length < 4; k++) {
    const p = gdPlayer(s, seat)!;
    if (p.place === null) {
      p.place = s.finishOrder.length + 1;
      s.finishOrder.push(p.seatIndex);
    }
    seat = order(s)[(order(s).indexOf(seat) + 1) % 4];
  }
  const head = gdPlayer(s, s.finishOrder[0])!;
  const winners = head.team;
  const partnerPlace = gdPartner(s, head.seatIndex).place!;
  const steps = partnerPlace === 2 ? 3 : partnerPlace === 3 ? 2 : 1;
  head.firstOuts += 1;

  const target = s.config.target;
  const atTarget = s.levels[winners] === target && s.levelTeam === winners && s.level === target;
  if (atTarget && steps >= 2) {
    s.winnerTeam = winners;
  } else {
    s.levels[winners] = Math.min(target, s.levels[winners] + steps);
  }
  s.lastHand = { winners, places: [...s.finishOrder], steps, levelsAfter: [...s.levels] as [number, number] };
  s.levelTeam = winners;
  s.seq += 1;
  const names = s.players.filter((p) => p.team === winners).map((p) => p.nickname).join('、');
  if (s.winnerTeam !== null) {
    pushGdLog(s, `${names} 打过 ${GD_LEVEL_NAMES[target]}，赢下整场！`);
    s.phase = 'finished';
    return;
  }
  const how = steps === 3 ? '双上' : steps === 2 ? '一三' : '一四';
  pushGdLog(s, `${names} 赢了这副（${how}，升 ${steps} 级，到 ${GD_LEVEL_NAMES[s.levels[winners]]}）`);
  if (s.handNumber >= GD_MAX_HANDS) {
    s.winnerTeam = s.levels[0] >= s.levels[1] ? 0 : 1;
    s.phase = 'finished';
    return;
  }
  s.phase = 'hand_over';
}

export function gdLegalActions(s: GdState, seat: number): GdAction[] {
  if (s.phase === 'hand_over') return s.readyNext.includes(seat) ? [] : [{ type: 'next_hand' }];
  if (s.currentSeat !== seat) return [];
  if (s.phase === 'playing' && s.trick && s.trick.seatIndex !== seat) return [{ type: 'pass' }];
  return [];
}

export function applyGdAction(prev: GdState, seat: number, action: GdAction, rng: () => number = Math.random): GdState {
  if (prev.phase === 'finished') throw new Error('这场已经打完了');
  if (!gdPlayer(prev, seat)) throw new Error('你不在这桌');
  const s: GdState = structuredClone(prev);
  const me = gdPlayer(s, seat)!;

  if (s.phase === 'hand_over') {
    if (action.type !== 'next_hand') throw new Error('这副打完了，点「下一副」继续');
    if (!s.readyNext.includes(seat)) s.readyNext.push(seat);
    s.seq += 1;
    const humans = s.players.filter((p) => !p.isBot);
    if (humans.every((p) => s.readyNext.includes(p.seatIndex)) || s.players.every((p) => s.readyNext.includes(p.seatIndex))) {
      startGdHand(s, rng);
    }
    return s;
  }

  if (s.currentSeat !== seat) throw new Error('还没轮到你');

  if (s.phase === 'tribute') {
    if (action.type !== 'give_back') throw new Error('先还一张牌给进贡的人');
    const t = s.tributes.find((x) => x.to === seat && x.back === null);
    if (!t) throw new Error('你不用还牌');
    if (!gdCanGiveBack(me.hand, action.card, s.level)) throw new Error('还牌要 10 或更小的牌');
    const giver = gdPlayer(s, t.from)!;
    me.hand = me.hand.filter((c) => c !== action.card);
    giver.hand = gdSortHand([...giver.hand, action.card], s.level);
    t.back = action.card;
    s.seq += 1;
    pushGdLog(s, `${me.nickname} 还给 ${giver.nickname} 一张`);
    const pending = s.tributes.find((x) => x.back === null);
    if (pending) {
      s.currentSeat = pending.to;
    } else {
      // The one who paid the bigger tribute leads.
      s.phase = 'playing';
      s.currentSeat = s.tributes[0].from;
    }
    return s;
  }

  if (s.phase !== 'playing') throw new Error('现在不能出牌');

  if (action.type === 'pass') {
    if (!s.trick || s.trick.seatIndex === seat) throw new Error('该你先出牌，不能不要');
    me.lastAction = '不要';
    s.passed.push(seat);
    s.seq += 1;
    const owner = gdPlayer(s, s.trick.seatIndex)!;
    const others = s.players.filter((p) => p.place === null && p.seatIndex !== owner.seatIndex);
    if (others.every((p) => s.passed.includes(p.seatIndex))) {
      // Nobody beat it. The owner leads again; if they are out, their partner takes over (接风).
      let lead = owner.seatIndex;
      if (owner.place !== null) {
        const partner = gdPartner(s, owner.seatIndex);
        lead = partner.place === null ? partner.seatIndex : gdNextActive(s, owner.seatIndex);
        if (partner.place === null) pushGdLog(s, `${partner.nickname} 接风`);
      }
      s.trick = null;
      s.passed = [];
      for (const p of s.players) p.lastAction = null;
      s.currentSeat = lead;
    } else {
      s.currentSeat = gdNextActive(s, seat);
    }
    return s;
  }

  if (action.type === 'play') {
    const cards = action.cards;
    if (!Array.isArray(cards) || cards.length === 0) throw new Error('先选要出的牌');
    const inHand = new Set(me.hand);
    if (new Set(cards).size !== cards.length || cards.some((c) => !inHand.has(c))) throw new Error('你手里没有这些牌');
    const target = s.trick && s.trick.seatIndex !== seat ? s.trick.combo : null;
    const combo = gdPick(cards, target, s.level);
    if (!combo || (target && !gdBeats(combo, target))) throw new Error(target ? '这手牌压不过桌上的牌' : '这几张牌不成牌型');

    const out = new Set(cards);
    me.hand = me.hand.filter((c) => !out.has(c));
    me.cardsPlayed += cards.length;
    for (const p of s.players) p.lastAction = null;
    me.lastAction = combo.label;
    s.passed = [];
    s.seq += 1;
    const sorted = gdSortHand(cards, s.level);
    s.trick = { seatIndex: seat, cards: sorted, combo };
    s.lastPlay = { seatIndex: seat, cards: sorted, combo, seq: s.seq };
    // Rooms saved before this field existed have none yet.
    (s.discards ??= []).push({ seatIndex: seat, cards: sorted, seq: s.seq });
    if (gdIsBomb(combo.kind)) me.bombsPlayed += 1;
    pushGdLog(s, `${me.nickname} 出 ${combo.label}`);

    if (me.hand.length === 0) {
      me.place = s.finishOrder.length + 1;
      s.finishOrder.push(seat);
      const word = ['头游', '二游', '三游'][me.place - 1] ?? '末游';
      me.lastAction = `${combo.label} · ${word}`;
      pushGdLog(s, `${me.nickname} 出完了，${word}`);
      if (teamOut(s, 0) || teamOut(s, 1)) {
        s.currentSeat = gdNextActive(s, seat);
        settleHand(s);
        return s;
      }
    }
    s.currentSeat = gdNextActive(s, seat);
    return s;
  }

  throw new Error('现在不能这样做');
}
