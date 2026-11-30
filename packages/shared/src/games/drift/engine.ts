import type { GameEngine } from '../../engine/types.js';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import {
  DRIFT_BOT_DESCRIPTIONS,
  DRIFT_CHARS,
  DRIFT_CHAR_ORDER,
  DRIFT_EVENTS_MAX,
  DRIFT_LOG_MAX,
  DRIFT_MAX_DAYS,
  DRIFT_SEAS,
  DRIFT_SEA_ORDER,
  DRIFT_SUPPLIES,
  DRIFT_SUPPLY_ORDER,
  DRIFT_TREASURE_VALUES,
  driftTargetFor,
} from './data.js';
import { driftBot } from './bot.js';
import { driftRowMiles, driftScores, driftSharkVictims, driftStrength } from './rules.js';
import type {
  DriftAction,
  DriftBond,
  DriftCard,
  DriftConfig,
  DriftEndReason,
  DriftEvent,
  DriftPlayerState,
  DriftScore,
  DriftSeaCard,
  DriftState,
  DriftSupplyKind,
  DriftView,
} from './types.js';

type Rng = () => number;
type EventInput = DriftEvent extends infer E ? (E extends DriftEvent ? Omit<E, 'seq' | 'day'> : never) : never;

function shuffle<T>(items: T[], rng: Rng): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function cloneState(s: DriftState): DriftState {
  return {
    ...s,
    config: { ...s.config },
    supply: s.supply.map((c) => ({ ...c })),
    supplyDiscard: s.supplyDiscard.map((c) => ({ ...c })),
    sea: s.sea.map((c) => ({ ...c })),
    seaDiscard: s.seaDiscard.map((c) => ({ ...c })),
    salvage: s.salvage.map((c) => ({ ...c })),
    order: [...s.order],
    seaCard: s.seaCard ? { ...s.seaCard } : null,
    scores: s.scores.map((x) => ({ ...x })),
    deeds: s.deeds.map((d) => ({ ...d })),
    events: s.events.map((e) => ({ ...e }) as DriftEvent),
    log: [...s.log],
    players: s.players.map((p) => ({
      ...p,
      hand: p.hand.map((c) => ({ ...c })),
      intel: p.intel.map((i) => ({ ...i })),
      stats: { ...p.stats },
    })),
  };
}

// ---------------------------------------------------------------------------------------------
// Small helpers

function player(s: DriftState, seat: number): DriftPlayerState {
  const p = s.players.find((x) => x.seatIndex === seat);
  if (!p) throw new Error('这个座位不在船上');
  return p;
}

function alivePlayers(s: DriftState): DriftPlayerState[] {
  return s.players.filter((p) => p.alive);
}

/** Living seats in seat order, starting with `from` (or the next living seat after it). */
function aliveFrom(s: DriftState, from: number): number[] {
  const seats = s.players.map((p) => p.seatIndex);
  const start = Math.max(0, seats.indexOf(from));
  const out: number[] = [];
  for (let i = 0; i < seats.length; i++) {
    const p = s.players[(start + i) % seats.length];
    if (p.alive) out.push(p.seatIndex);
  }
  return out;
}

function nameOf(s: DriftState, seat: number): string {
  const p = s.players.find((x) => x.seatIndex === seat);
  return p ? `${p.nickname}（${DRIFT_CHARS[p.char].name}）` : `座位 ${seat + 1}`;
}

function pushEvent(s: DriftState, ev: EventInput): void {
  s.seq += 1;
  s.events = [...s.events, { ...ev, seq: s.seq, day: s.day } as DriftEvent].slice(-DRIFT_EVENTS_MAX);
}

function pushLog(s: DriftState, text: string): void {
  s.log = [...s.log, text].slice(-DRIFT_LOG_MAX);
}

function newCard(s: DriftState, kind: DriftSupplyKind, value = 0): DriftCard {
  s.idSeq += 1;
  return { id: `c${s.idSeq}`, kind, value };
}

function drawSupply(s: DriftState, rng: Rng): DriftCard | null {
  if (s.supply.length === 0 && s.supplyDiscard.length > 0) {
    s.supply = shuffle(s.supplyDiscard, rng);
    s.supplyDiscard = [];
  }
  return s.supply.pop() ?? null;
}

function drawSea(s: DriftState, rng: Rng): DriftSeaCard {
  if (s.sea.length === 0) {
    s.sea = shuffle(s.seaDiscard, rng);
    s.seaDiscard = [];
  }
  const card = s.sea.pop();
  if (!card) throw new Error('海况牌用完了');
  return card;
}

function removeCard(p: DriftPlayerState, cardId: string): DriftCard {
  const idx = p.hand.findIndex((c) => c.id === cardId);
  if (idx < 0) throw new Error('你手里没有这张牌');
  const [card] = p.hand.splice(idx, 1);
  return card;
}

function heal(p: DriftPlayerState, amount: number): number {
  const before = p.hp;
  p.hp = Math.min(p.maxHp, p.hp + amount);
  return p.hp - before;
}

// ---------------------------------------------------------------------------------------------
// Setup

export function normalizeDriftConfig(raw: unknown): DriftConfig {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  return { voyage: obj.voyage === 'short' ? 'short' : 'standard' };
}

function buildSupply(s: DriftState, rng: Rng): DriftCard[] {
  const cards: DriftCard[] = [];
  for (const kind of DRIFT_SUPPLY_ORDER) {
    if (kind === 'treasure') {
      for (const v of DRIFT_TREASURE_VALUES) cards.push(newCard(s, 'treasure', v));
    } else {
      for (let i = 0; i < DRIFT_SUPPLIES[kind].copies; i++) cards.push(newCard(s, kind));
    }
  }
  return shuffle(cards, rng);
}

function buildSea(rng: Rng): DriftSeaCard[] {
  const cards: DriftSeaCard[] = [];
  for (const kind of DRIFT_SEA_ORDER) {
    for (let i = 0; i < DRIFT_SEAS[kind].copies; i++) cards.push({ id: `s-${kind}-${i}`, kind });
  }
  return shuffle(cards, rng);
}

/** Every passenger gets one other seat to protect and a different one to see drown. */
function dealBonds(seats: number[], rng: Rng): Array<{ love: number; hate: number }> {
  return seats.map((seat) => {
    const others = shuffle(seats.filter((x) => x !== seat), rng);
    return { love: others[0], hate: others[1] };
  });
}

export function createDrift(seats: RoomSeat[], rawConfig?: unknown, rng: Rng = Math.random): DriftState {
  if (seats.length < 3 || seats.length > 6) throw new Error('雾海孤舟支持 3–6 人');
  const config = normalizeDriftConfig(rawConfig);
  const ordered = [...seats].sort((a, b) => a.seatIndex - b.seatIndex);
  const chars = shuffle([...DRIFT_CHAR_ORDER], rng).slice(0, ordered.length);
  const bonds = dealBonds(ordered.map((x) => x.seatIndex), rng);

  const s: DriftState = {
    phase: 'salvage',
    config,
    day: 1,
    maxDays: DRIFT_MAX_DAYS,
    helm: ordered[0].seatIndex,
    progress: 0,
    target: driftTargetFor(ordered.length, config.voyage),
    supply: [],
    supplyDiscard: [],
    sea: buildSea(rng),
    seaDiscard: [],
    salvage: [],
    order: [],
    turn: 0,
    seaCard: null,
    steered: false,
    endReason: null,
    scores: [],
    deeds: [],
    seq: 0,
    idSeq: 0,
    events: [],
    log: [],
    players: ordered.map((seat, i) => {
      const def = DRIFT_CHARS[chars[i]];
      return {
        seatIndex: seat.seatIndex,
        userId: seat.userId,
        nickname: seat.nickname,
        avatarId: seat.avatarId,
        isBot: seat.isBot,
        char: def.id,
        hp: def.hp,
        maxHp: def.hp,
        alive: true,
        diedDay: null,
        hand: [],
        love: bonds[i].love,
        hate: bonds[i].hate,
        intel: [],
        stats: { rowed: 0, grabs: 0, grabWins: 0, fed: 0, damageTaken: 0 },
      };
    }),
  };
  s.supply = buildSupply(s, rng);

  // Starting kit: one water and one random piece of gear or treasure from the deck.
  for (const p of s.players) {
    p.hand.push(newCard(s, 'water'));
    const idx = s.supply.findIndex((c) => !DRIFT_SUPPLIES[c.kind].food);
    if (idx >= 0) p.hand.push(s.supply.splice(idx, 1)[0]);
    if (p.char === 'merchant') {
      for (let k = 0; k < 2; k++) {
        const t = s.supply.findIndex((c) => c.kind === 'treasure');
        p.hand.push(t >= 0 ? s.supply.splice(t, 1)[0] : newCard(s, 'treasure', 1));
      }
    }
  }

  const helmsman = s.players.find((p) => p.char === 'helmsman');
  s.helm = helmsman ? helmsman.seatIndex : ordered[Math.floor(rng() * ordered.length)].seatIndex;
  pushLog(s, `小艇在雾海中醒来。航程 0 / ${s.target}，${nameOf(s, s.helm)}掌舵。`);
  startDay(s, rng);
  return s;
}

// ---------------------------------------------------------------------------------------------
// Phase flow

function startDay(s: DriftState, rng: Rng): void {
  s.phase = 'salvage';
  s.order = aliveFrom(s, s.helm);
  s.turn = 0;
  s.salvage = [];
  for (let i = 0; i < s.order.length + 1; i++) {
    const c = drawSupply(s, rng);
    if (c) s.salvage.push(c);
  }
  pushLog(s, `—— 第 ${s.day} 天 · 清晨打捞，捞起 ${s.salvage.length} 件漂流物 ——`);
  if (s.salvage.length === 0) startActions(s, rng);
}

function startActions(s: DriftState, rng: Rng): void {
  if (s.salvage.length > 0) s.supplyDiscard.push(...s.salvage);
  s.salvage = [];
  s.phase = 'day';
  s.order = aliveFrom(s, s.helm);
  s.turn = 0;
  if (s.order.length === 0) startDusk(s, rng);
}

function startDusk(s: DriftState, rng: Rng): void {
  s.phase = 'dusk';
  s.order = [];
  s.turn = 0;
  s.steered = false;
  s.seaCard = drawSea(s, rng);
  pushEvent(s, { kind: 'sea', seat: s.helm, card: s.seaCard.kind });
  pushLog(s, `黄昏，${nameOf(s, s.helm)}望见「${DRIFT_SEAS[s.seaCard.kind].name}」。`);
}

function advanceTurn(s: DriftState, rng: Rng): void {
  if (s.phase === 'finished') return;
  s.turn += 1;
  while (s.turn < s.order.length && !player(s, s.order[s.turn]).alive) s.turn += 1;
  if (s.turn < s.order.length) return;
  if (s.phase === 'salvage') startActions(s, rng);
  else if (s.phase === 'day') startDusk(s, rng);
}

function passHelm(s: DriftState): void {
  const next = aliveFrom(s, s.helm).find((x) => x !== s.helm);
  if (next === undefined) return;
  s.helm = next;
  pushEvent(s, { kind: 'helm', seat: next });
  pushLog(s, `船舵交到了${nameOf(s, next)}手里。`);
}

function hurt(s: DriftState, p: DriftPlayerState, amount: number): void {
  if (!p.alive || amount <= 0) return;
  p.hp = Math.max(0, p.hp - amount);
  p.stats.damageTaken += amount;
  if (p.hp === 0) {
    p.alive = false;
    p.diedDay = s.day;
    s.supplyDiscard.push(...p.hand);
    p.hand = [];
    pushEvent(s, { kind: 'death', seat: p.seatIndex });
    pushLog(s, `${nameOf(s, p.seatIndex)}没能撑住，沉入了雾海。`);
    if (s.helm === p.seatIndex) passHelm(s);
  }
}

/** Ends the game when the boat lands or too few are left; returns true when it did. */
function checkEnd(s: DriftState): boolean {
  if (s.phase === 'finished') return true;
  const alive = alivePlayers(s).length;
  if (s.progress >= s.target) {
    finish(s, 'landed');
    return true;
  }
  if (alive === 0) {
    finish(s, 'wiped');
    return true;
  }
  if (alive === 1) {
    finish(s, 'last');
    return true;
  }
  return false;
}

function finish(s: DriftState, reason: DriftEndReason): void {
  s.phase = 'finished';
  s.endReason = reason;
  s.order = [];
  s.salvage = [];
  s.seaCard = null;
  s.scores = driftScores(s);
  pushEvent(s, { kind: 'end', reason });
  const text: Record<DriftEndReason, string> = {
    landed: '雾散了，前方就是陆地！幸存者踏上了海滩。',
    adrift: `漂到第 ${s.maxDays} 天，一艘路过的货船放下了绳梯。`,
    last: '船上只剩最后一个人，被渔船救起。',
    wiped: '小艇空了，只剩海浪拍打船舷。',
  };
  pushLog(s, text[reason]);
}

// ---------------------------------------------------------------------------------------------
// Legal actions

function actionKey(a: DriftAction): string {
  const r = a as Record<string, unknown>;
  const give = Array.isArray(r.give) ? (r.give as number[]).join(',') : '';
  return [a.type, r.cardId ?? '', r.target ?? '', r.want ?? '', r.which ?? '', give].join('|');
}

export function driftActor(s: DriftState): number | null {
  if (s.phase === 'salvage' || s.phase === 'day') return s.order[s.turn] ?? null;
  if (s.phase === 'dusk') return s.helm;
  return null;
}

export function driftLegalActions(s: DriftState, seat: number): DriftAction[] {
  if (driftActor(s) !== seat) return [];
  const me = player(s, seat);
  if (!me.alive) return [];
  const alive = alivePlayers(s);
  const others = alive.filter((p) => p.seatIndex !== seat);
  const out: DriftAction[] = [];

  if (s.phase === 'salvage') {
    for (const c of s.salvage) out.push({ type: 'pick', cardId: c.id });
    return out;
  }

  if (s.phase === 'day') {
    out.push({ type: 'row' }, { type: 'wait' });
    const seen = new Set<string>();
    for (const c of me.hand) {
      // Cards of one kind behave alike; offer each kind once (treasure differs by value, never used).
      const sig = `${c.kind}:${c.value}`;
      if (seen.has(sig)) continue;
      seen.add(sig);
      if (c.kind === 'water' || c.kind === 'ration' || c.kind === 'medkit') {
        for (const p of alive) out.push({ type: 'use', cardId: c.id, target: p.seatIndex });
      } else if (c.kind === 'flare') {
        out.push({ type: 'use', cardId: c.id });
      }
      for (const p of others) out.push({ type: 'give', cardId: c.id, target: p.seatIndex });
    }
    for (const p of others) {
      if (p.hand.length === 0) continue;
      out.push({ type: 'grab', target: p.seatIndex });
      if (me.char === 'smith') {
        for (const kind of DRIFT_SUPPLY_ORDER) out.push({ type: 'grab', target: p.seatIndex, want: kind });
      }
    }
    if (s.helm !== seat) out.push({ type: 'seize' });
    if (me.char === 'fisher') out.push({ type: 'skill' });
    if (me.char === 'medic') for (const p of alive) out.push({ type: 'skill', target: p.seatIndex });
    if (me.char === 'teller') {
      for (const p of others) {
        out.push({ type: 'skill', target: p.seatIndex, which: 'love' }, { type: 'skill', target: p.seatIndex, which: 'hate' });
      }
    }
    return out;
  }

  if (s.phase === 'dusk' && s.seaCard) {
    if (!s.steered && me.hp >= 2) out.push({ type: 'steer' });
    const kind = s.seaCard.kind;
    if (kind === 'wave') {
      for (const p of others) out.push({ type: 'resolve', target: p.seatIndex });
      if (others.length === 0) out.push({ type: 'resolve' });
    } else if (kind === 'sharks') {
      const victims = driftSharkVictims(s);
      if (victims.length > 1) for (const v of victims) out.push({ type: 'resolve', target: v });
      else out.push({ type: 'resolve' });
    } else if (kind === 'crate') {
      for (const a of alive) for (const b of alive) out.push({ type: 'resolve', give: [a.seatIndex, b.seatIndex] });
    } else {
      out.push({ type: 'resolve' });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Applying actions

function takeFrom(def: DriftPlayerState, want: DriftSupplyKind | undefined, rng: Rng): DriftCard | null {
  if (def.hand.length === 0) return null;
  let idx = -1;
  if (def.char === 'merchant') {
    let best = -1;
    def.hand.forEach((c, i) => {
      if (c.kind === 'treasure' && (best < 0 || c.value < def.hand[best].value)) best = i;
    });
    idx = best;
  }
  if (idx < 0 && want) {
    let best = -1;
    def.hand.forEach((c, i) => {
      if (c.kind === want && (best < 0 || c.value > def.hand[best].value)) best = i;
    });
    idx = best;
  }
  if (idx < 0) idx = Math.floor(rng() * def.hand.length);
  return def.hand.splice(idx, 1)[0];
}

function applyDay(s: DriftState, me: DriftPlayerState, action: DriftAction, rng: Rng): void {
  const seat = me.seatIndex;
  switch (action.type) {
    case 'row': {
      const miles = driftRowMiles(me);
      s.progress = Math.min(s.target, s.progress + miles);
      me.stats.rowed += miles;
      pushEvent(s, { kind: 'row', seat, miles });
      pushLog(s, `${nameOf(s, seat)}划桨，航程 +${miles}（${s.progress} / ${s.target}）。`);
      return;
    }
    case 'wait': {
      pushEvent(s, { kind: 'wait', seat });
      pushLog(s, `${nameOf(s, seat)}靠着船舷，什么也没做。`);
      return;
    }
    case 'use': {
      const card = removeCard(me, action.cardId);
      if (card.kind === 'flare') {
        s.progress = Math.min(s.target, s.progress + 2);
        s.supplyDiscard.push(card);
        pushEvent(s, { kind: 'flare', seat, miles: 2 });
        pushLog(s, `${nameOf(s, seat)}打出信号弹，顺风推船，航程 +2（${s.progress} / ${s.target}）。`);
        return;
      }
      const target = player(s, action.target ?? seat);
      const amount = heal(target, card.kind === 'medkit' ? 2 : 1);
      s.supplyDiscard.push(card);
      const via = card.kind as 'water' | 'ration' | 'medkit';
      pushEvent(s, { kind: 'heal', seat, target: target.seatIndex, amount, via });
      if (target.seatIndex !== seat) {
        me.stats.fed += 1;
        s.deeds.push({ day: s.day, from: seat, to: target.seatIndex, kind: 'help' });
        pushLog(s, `${nameOf(s, seat)}用${DRIFT_SUPPLIES[card.kind].name}照料${nameOf(s, target.seatIndex)}，体力 +${amount}。`);
      } else {
        pushLog(s, `${nameOf(s, seat)}用掉${DRIFT_SUPPLIES[card.kind].name}，体力 +${amount}。`);
      }
      return;
    }
    case 'give': {
      const target = player(s, action.target);
      const card = removeCard(me, action.cardId);
      target.hand.push(card);
      s.deeds.push({ day: s.day, from: seat, to: target.seatIndex, kind: 'help' });
      pushEvent(s, { kind: 'give', seat, target: target.seatIndex, card: card.kind });
      pushLog(s, `${nameOf(s, seat)}悄悄塞给${nameOf(s, target.seatIndex)}一件东西。`);
      return;
    }
    case 'grab': {
      const def = player(s, action.target);
      const atk = driftStrength(me);
      const dfs = driftStrength(def);
      me.stats.grabs += 1;
      s.deeds.push({ day: s.day, from: seat, to: def.seatIndex, kind: 'harm' });
      if (atk > dfs) {
        const card = takeFrom(def, me.char === 'smith' ? action.want : undefined, rng);
        if (card) me.hand.push(card);
        me.stats.grabWins += 1;
        pushEvent(s, { kind: 'grab', seat, target: def.seatIndex, atk, def: dfs, won: true, card: card?.kind ?? null });
        pushLog(s, `${nameOf(s, seat)}扑向${nameOf(s, def.seatIndex)}（力量 ${atk} 对 ${dfs}），抢到一件东西。`);
      } else {
        pushEvent(s, { kind: 'grab', seat, target: def.seatIndex, atk, def: dfs, won: false, card: null });
        pushLog(s, `${nameOf(s, seat)}扑向${nameOf(s, def.seatIndex)}（力量 ${atk} 对 ${dfs}），被推开撞上船舷，体力 -1。`);
        hurt(s, me, 1);
      }
      return;
    }
    case 'seize': {
      const helm = player(s, s.helm);
      const atk = driftStrength(me);
      const dfs = driftStrength(helm);
      s.deeds.push({ day: s.day, from: seat, to: helm.seatIndex, kind: 'harm' });
      if (atk > dfs) {
        pushEvent(s, { kind: 'seize', seat, target: helm.seatIndex, atk, def: dfs, won: true });
        pushLog(s, `${nameOf(s, seat)}夺下了船舵（力量 ${atk} 对 ${dfs}）。`);
        s.helm = seat;
        pushEvent(s, { kind: 'helm', seat });
      } else {
        pushEvent(s, { kind: 'seize', seat, target: helm.seatIndex, atk, def: dfs, won: false });
        pushLog(s, `${nameOf(s, seat)}去抢船舵（力量 ${atk} 对 ${dfs}），没抢动，体力 -1。`);
        hurt(s, me, 1);
      }
      return;
    }
    case 'skill': {
      if (me.char === 'fisher') {
        const caught: DriftCard[] = [];
        for (let i = 0; i < 2; i++) {
          const c = drawSupply(s, rng);
          if (c) caught.push(c);
        }
        const fish = caught.findIndex((c) => DRIFT_SUPPLIES[c.kind].food);
        if (fish >= 0) me.hand.push(caught.splice(fish, 1)[0]);
        s.supplyDiscard.push(...caught);
        pushEvent(s, { kind: 'fish', seat, caught: fish >= 0 });
        pushLog(s, fish >= 0 ? `${nameOf(s, seat)}垂钓，捞到一份口粮。` : `${nameOf(s, seat)}垂钓，一无所获。`);
        return;
      }
      if (me.char === 'medic') {
        const target = player(s, action.target ?? seat);
        const amount = heal(target, 1);
        if (target.seatIndex !== seat) s.deeds.push({ day: s.day, from: seat, to: target.seatIndex, kind: 'help' });
        pushEvent(s, { kind: 'heal', seat, target: target.seatIndex, amount, via: 'skill' });
        pushLog(s, `${nameOf(s, seat)}为${target.seatIndex === seat ? '自己' : nameOf(s, target.seatIndex)}包扎，体力 +${amount}。`);
        return;
      }
      if (me.char === 'teller') {
        const target = player(s, action.target ?? -1);
        const which: DriftBond = action.which === 'hate' ? 'hate' : 'love';
        const known = which === 'love' ? target.love : target.hate;
        me.intel = [...me.intel.filter((i) => !(i.seat === target.seatIndex && i.which === which)), { seat: target.seatIndex, which, target: known }];
        pushEvent(s, { kind: 'peek', seat, target: target.seatIndex, which });
        pushLog(s, `${nameOf(s, seat)}和${nameOf(s, target.seatIndex)}攀谈良久，似乎听出了什么。`);
        return;
      }
      throw new Error('你没有可以主动使用的特技');
    }
    default:
      throw new Error('现在不能这样做');
  }
}

function applyDusk(s: DriftState, me: DriftPlayerState, action: DriftAction, rng: Rng): void {
  const sea = s.seaCard;
  if (!sea) throw new Error('现在没有海况要处理');
  if (action.type === 'steer') {
    hurt(s, me, 1);
    s.seaDiscard.push(sea);
    s.steered = true;
    s.seaCard = drawSea(s, rng);
    pushEvent(s, { kind: 'steer', seat: me.seatIndex, discarded: sea.kind });
    pushEvent(s, { kind: 'sea', seat: me.seatIndex, card: s.seaCard.kind });
    pushLog(s, `${nameOf(s, me.seatIndex)}拼力转舵避开「${DRIFT_SEAS[sea.kind].name}」（体力 -1），却迎来「${DRIFT_SEAS[s.seaCard.kind].name}」。`);
    return;
  }
  if (action.type !== 'resolve') throw new Error('现在不能这样做');

  let target: number | null = null;
  let damage = 0;
  let buoyed = false;
  const gifts: number[] = [];
  const strike = (victim: DriftPlayerState, amount: number) => {
    target = victim.seatIndex;
    const buoy = victim.hand.findIndex((c) => c.kind === 'buoy');
    if (buoy >= 0) {
      s.supplyDiscard.push(victim.hand.splice(buoy, 1)[0]);
      buoyed = true;
      pushLog(s, `${nameOf(s, victim.seatIndex)}抱住救生圈，躲过一劫。`);
    } else {
      damage = amount;
      pushLog(s, `${nameOf(s, victim.seatIndex)}体力 -${amount}。`);
      hurt(s, victim, amount);
    }
  };

  switch (sea.kind) {
    case 'gulls':
      s.progress = Math.min(s.target, s.progress + 1);
      pushLog(s, `海鸥在头顶盘旋，航程 +1（${s.progress} / ${s.target}）。`);
      break;
    case 'current':
      s.progress = Math.max(0, s.progress - 1);
      pushLog(s, `逆流把小艇往回推，航程 -1（${s.progress} / ${s.target}）。`);
      break;
    case 'calm':
    case 'sun':
      break;
    case 'rain':
      for (const p of alivePlayers(s)) p.hand.push(newCard(s, 'water'));
      pushLog(s, '夜雨落下，每人接到一份淡水。');
      break;
    case 'wave': {
      const victim = action.target === undefined ? null : player(s, action.target);
      if (victim) {
        if (!victim.alive || victim.seatIndex === me.seatIndex) throw new Error('只能指定一名其他乘客');
        s.deeds.push({ day: s.day, from: me.seatIndex, to: victim.seatIndex, kind: 'harm' });
        pushLog(s, `巨浪打来，${nameOf(s, me.seatIndex)}把船身一侧让给了${nameOf(s, victim.seatIndex)}。`);
        strike(victim, 2);
      }
      break;
    }
    case 'sharks': {
      const victims = driftSharkVictims(s);
      const pick = victims.length > 1 ? action.target : victims[0];
      if (pick === undefined || !victims.includes(pick)) throw new Error('请在体力最低的乘客里指定一人');
      if (victims.length > 1 && pick !== me.seatIndex) s.deeds.push({ day: s.day, from: me.seatIndex, to: pick, kind: 'harm' });
      pushLog(s, `鲨鳍贴着船舷游过，盯上了${nameOf(s, pick)}。`);
      strike(player(s, pick), 1);
      break;
    }
    case 'crate': {
      const give = action.give ?? [];
      for (let i = 0; i < 2; i++) {
        const c = drawSupply(s, rng);
        if (!c) break;
        const to = player(s, give[i] ?? me.seatIndex);
        if (!to.alive) throw new Error('只能分给活着的乘客');
        to.hand.push(c);
        gifts.push(to.seatIndex);
        if (to.seatIndex !== me.seatIndex) s.deeds.push({ day: s.day, from: me.seatIndex, to: to.seatIndex, kind: 'help' });
        pushLog(s, `木箱里捞出${DRIFT_SUPPLIES[c.kind].name}，分给了${nameOf(s, to.seatIndex)}。`);
      }
      break;
    }
  }
  pushEvent(s, { kind: 'sea_resolve', card: sea.kind, target, damage, buoyed, gifts });
  s.seaDiscard.push(sea);
  s.seaCard = null;
  if (checkEnd(s)) return;

  // Night rations: everyone eats one food card or loses one stamina.
  const sun = sea.kind === 'sun';
  let hungry = 0;
  for (const seat of aliveFrom(s, s.helm)) {
    const p = player(s, seat);
    if (!p.alive) continue;
    const prefer: DriftSupplyKind[] = sun ? ['water'] : ['ration', 'water'];
    let ate: DriftSupplyKind | null = null;
    for (const kind of prefer) {
      const idx = p.hand.findIndex((c) => c.kind === kind);
      if (idx >= 0) {
        s.supplyDiscard.push(p.hand.splice(idx, 1)[0]);
        ate = kind;
        break;
      }
    }
    pushEvent(s, { kind: 'hunger', seat, ate });
    if (!ate) {
      hungry += 1;
      pushLog(s, `${nameOf(s, seat)}${sun ? '没有淡水' : '没有口粮'}，饿着肚子过夜，体力 -1。`);
      hurt(s, p, 1);
    }
  }
  if (hungry === 0) pushLog(s, sun ? '入夜，每人喝下一份淡水。' : '入夜，每人吃下一份口粮。');
  if (checkEnd(s)) return;
  if (s.day >= s.maxDays) {
    finish(s, 'adrift');
    return;
  }
  s.day += 1;
  startDay(s, rng);
}

export function applyDrift(state: DriftState, seat: number, action: DriftAction, rng: Rng = Math.random): DriftState {
  if (state.phase === 'finished') throw new Error('这局已经结束');
  if (driftActor(state) !== seat) throw new Error('还没轮到你');
  if (!action || typeof action !== 'object' || typeof action.type !== 'string') throw new Error('操作格式不对');

  const s = cloneState(state);
  const me = player(s, seat);
  let normalized = action;
  if (action.type === 'use' && action.target === undefined) {
    const card = me.hand.find((c) => c.id === action.cardId);
    if (card && card.kind !== 'flare') normalized = { ...action, target: seat };
  }
  if (action.type === 'skill' && me.char === 'medic' && action.target === undefined) normalized = { ...action, target: seat };
  if (action.type === 'resolve' && s.seaCard?.kind === 'crate' && !action.give) {
    normalized = { ...action, give: [seat, seat] };
  }
  // Cards of one kind and value are interchangeable, so compare by what the card is, not its id.
  const sig = (a: DriftAction): string => {
    if (!('cardId' in a)) return actionKey(a);
    const card = me.hand.find((c) => c.id === a.cardId);
    return actionKey(card ? ({ ...a, cardId: `${card.kind}:${card.value}` } as DriftAction) : a);
  };
  const legal = new Set(driftLegalActions(s, seat).map(sig));
  if (!legal.has(sig(normalized))) throw new Error('现在不能这样做');

  if (s.phase === 'salvage') {
    if (normalized.type !== 'pick') throw new Error('先从漂流物里挑一件');
    const idx = s.salvage.findIndex((c) => c.id === normalized.cardId);
    const [card] = s.salvage.splice(idx, 1);
    me.hand.push(card);
    pushEvent(s, { kind: 'pick', seat, card: card.kind });
    pushLog(s, `${nameOf(s, seat)}捞起了${DRIFT_SUPPLIES[card.kind].name}${card.kind === 'treasure' ? `（${card.value}）` : ''}。`);
    advanceTurn(s, rng);
    return s;
  }

  if (s.phase === 'day') {
    applyDay(s, me, normalized, rng);
    if (checkEnd(s)) return s;
    advanceTurn(s, rng);
    return s;
  }

  applyDusk(s, me, normalized, rng);
  return s;
}

// ---------------------------------------------------------------------------------------------
// Views and results

export function projectDrift(s: DriftState, viewer: number | null): DriftView {
  const done = s.phase === 'finished';
  const me = s.players.find((p) => p.seatIndex === viewer) ?? null;
  const events = s.events.map((e) => {
    if ((e.kind === 'grab' || e.kind === 'give') && !done && viewer !== e.seat && viewer !== e.target) {
      return { ...e, card: null };
    }
    return { ...e };
  }) as DriftEvent[];
  return {
    phase: s.phase,
    config: { ...s.config },
    day: s.day,
    maxDays: s.maxDays,
    helm: s.helm,
    progress: s.progress,
    target: s.target,
    supplyCount: s.supply.length + s.supplyDiscard.length,
    salvage: s.salvage.map((c) => ({ ...c })),
    order: [...s.order],
    turn: s.turn,
    actor: driftActor(s),
    seaCard: s.seaCard ? { ...s.seaCard } : null,
    steered: s.steered,
    endReason: s.endReason,
    scores: s.scores.map((x) => ({ ...x })),
    deeds: s.deeds.map((d) => ({ ...d })),
    seq: s.seq,
    events,
    log: [...s.log],
    viewer,
    intel: done
      ? s.players.flatMap((p) => [
          { seat: p.seatIndex, which: 'love' as const, target: p.love },
          { seat: p.seatIndex, which: 'hate' as const, target: p.hate },
        ]).filter((i) => i.seat !== viewer)
      : me
        ? me.intel.map((i) => ({ ...i }))
        : [],
    players: s.players.map((p) => {
      const open = done || p.seatIndex === viewer;
      return {
        seatIndex: p.seatIndex,
        userId: p.userId,
        nickname: p.nickname,
        avatarId: p.avatarId,
        isBot: p.isBot,
        char: p.char,
        hp: p.hp,
        maxHp: p.maxHp,
        alive: p.alive,
        diedDay: p.diedDay,
        handCount: p.hand.length,
        hand: open ? p.hand.map((c) => ({ ...c })) : null,
        love: open ? p.love : null,
        hate: open ? p.hate : null,
        stats: { ...p.stats },
      };
    }),
  };
}

function ranked(s: DriftState): Array<{ p: DriftPlayerState; score: DriftScore }> {
  const scores = s.scores.length ? s.scores : driftScores(s);
  return s.players
    .map((p) => ({ p, score: scores.find((x) => x.seat === p.seatIndex)! }))
    .sort((a, b) => b.score.total - a.score.total || b.p.hp - a.p.hp || a.p.seatIndex - b.p.seatIndex);
}

export const driftEngine: GameEngine<DriftState, DriftAction, DriftConfig, DriftView> = {
  gameType: 'drift',
  supportsBotLevels: true,
  getDefaultConfig: () => ({ voyage: 'standard' }),
  normalizeConfig: normalizeDriftConfig,
  createInitialState: (seats, config, rng) => createDrift(seats, config, rng),
  projectStateForViewer: projectDrift,
  getCurrentTurnSeat: driftActor,
  getLegalActions: driftLegalActions,
  applyAction: (s, seat, action, rng) => {
    const next = applyDrift(s, seat, action, rng);
    return { state: next, finished: next.phase === 'finished' };
  },
  chooseBotAction: (s, seat, rng, level?: BotLevel) =>
    driftActor(s) === seat ? driftBot(projectDrift(s, seat), level ?? 'normal', rng ?? Math.random) : null,
  extractMatchResult(s) {
    const list = ranked(s);
    let rank = 1;
    const participants = list.map(({ p, score }, idx) => {
      if (idx > 0) {
        const prev = list[idx - 1];
        if (prev.score.total !== score.total || prev.p.hp !== p.hp) rank = idx + 1;
      }
      return {
        seatIndex: p.seatIndex,
        userId: p.userId,
        nickname: p.nickname,
        avatarId: p.avatarId,
        isBot: p.isBot,
        rank,
        score: score.total,
        stats: {
          score: score.total,
          survived: p.alive ? 1 : 0,
          love: score.love > 0 ? 1 : 0,
          hate: score.hate > 0 ? 1 : 0,
          treasure: score.treasure,
          rowed: p.stats.rowed,
          grabWins: p.stats.grabWins,
        },
      };
    });
    return { winnerSeatIndex: participants[0].seatIndex, participants };
  },
};

export { DRIFT_BOT_DESCRIPTIONS };
