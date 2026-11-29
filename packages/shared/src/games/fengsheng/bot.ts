import type { BotLevel } from '../../types/common.js';
import { fsFactionTable, fsCard } from './data.js';
import { fsCount, fsHandCount, fsIsLocked, fsLegalActions, fsOrderFrom } from './engine.js';
import type { FsAction, FsColor, FsFaction, FsFunc, FsState } from './types.js';

/**
 * 风声 bots. They only ever get the projection for their own seat, so they reason from what
 * everyone did in public: who took which intel, who refused, who locked or burned for whom,
 * plus their own 试探 results.
 */

export interface FsBelief {
  red: number;
  blue: number;
  grey: number;
}

const KEEP: Record<FsFunc, number> = {
  counter: 0.9,
  burn: 0.75,
  intercept: 0.6,
  lock: 0.55,
  decode: 0.4,
  probe: 0.3,
  return: 0.3,
  divert: 0.3,
  chaos: 0.2,
};

const factions: FsFaction[] = ['red', 'blue', 'grey'];
const colors: FsColor[] = ['red', 'blue', 'black'];
const WIN_VALUE = 12;

/** Faction odds for every player, from `me`'s point of view. */
export function fsBeliefs(v: FsState, me: number, level: BotLevel = 'normal'): FsBelief[] {
  const n = v.players.length;
  const [r, b, g] = fsFactionTable(n, v.config.simple);
  const remain: Record<FsFaction, number> = { red: r, blue: b, grey: g };
  const known = v.players.map((p) => p.faction);
  const excluded = v.players.map(() => new Set<FsFaction>());
  for (const note of v.probeNotes) {
    if (note.proberIdx !== me) continue;
    if (note.matched) known[note.targetIdx] = note.bet;
    else excluded[note.targetIdx].add(note.bet);
  }
  for (const f of known) if (f) remain[f]--;
  // Two misses can identify a seat. Filling that seat may exhaust another seat's options.
  let changed: boolean;
  do {
    changed = false;
    for (let i = 0; i < n; i++) {
      if (known[i]) continue;
      const possible = factions.filter((f) => remain[f] > 0 && !excluded[i].has(f));
      if (possible.length === 1) {
        known[i] = possible[0];
        remain[possible[0]]--;
        changed = true;
      }
    }
  } while (changed);

  const score = v.players.map(() => 0); // > 0 leans 潜伏战线, < 0 leans 军情处
  const link = v.players.map(() => v.players.map(() => 0));
  const addLink = (a: number, c: number, w: number) => {
    if (a === c) return;
    link[a][c] += w;
    link[c][a] += w;
  };
  const sign = (c: FsColor) => (c === 'red' ? 1 : c === 'blue' ? -1 : 0);

  if (level !== 'easy') {
    for (const ev of v.history) {
      if (ev.t === 'obtain') {
        const color = fsCard(ev.card).color;
        if ((ev.how === 'accept' || ev.how === 'intercept') && color !== 'black') {
          score[ev.by] += sign(color) * (ev.knew ? (ev.how === 'intercept' ? 1.6 : 1.1) : 0.35);
        }
        if (ev.sender !== ev.by && (ev.mode === 'direct' || ev.how === 'locked')) {
          if (color === 'black') addLink(ev.sender, ev.by, -1.1);
          else {
            addLink(ev.sender, ev.by, 0.8);
            score[ev.sender] += sign(color) * 0.5;
          }
        }
        if (ev.how === 'accept' && !ev.knew && ev.sender !== ev.by) addLink(ev.by, ev.sender, 0.45);
      } else if (ev.t === 'decline' && ev.card !== null) {
        const color = fsCard(ev.card).color;
        if (color !== 'black') score[ev.by] -= sign(color) * 0.5;
      } else if (ev.t === 'probeResult' && ev.by !== undefined) {
        // A draw may be a favour and a discard hostile. Neither declaration names a faction.
        if (ev.shown === 'draw2') addLink(ev.by, ev.target, 0.3);
        if (ev.shown === 'discard1') addLink(ev.by, ev.target, -0.2);
      } else if (ev.t === 'play' && ev.func === 'burn' && ev.target !== null) {
        addLink(ev.by, ev.target, 0.9);
      }
    }
  }

  const compute = (extra: number[]): FsBelief[] =>
    v.players.map((_, i) => {
      const f = known[i];
      if (f) return { red: Number(f === 'red'), blue: Number(f === 'blue'), grey: Number(f === 'grey') };
      const x = Math.max(-6, Math.min(6, (score[i] + extra[i]) * 0.9));
      const bel: FsBelief = {
        red: remain.red * Math.exp(x / 2),
        blue: remain.blue * Math.exp(-x / 2),
        grey: remain.grey,
      };
      for (const no of excluded[i]) bel[no] = 0;
      const sum = bel.red + bel.blue + bel.grey || 1;
      return { red: bel.red / sum, blue: bel.blue / sum, grey: bel.grey / sum };
    });

  let bel = compute(v.players.map(() => 0));
  if (level !== 'easy') {
    for (let it = 0; it < 2; it += 1) {
      const extra = v.players.map((_, i) => link[i].reduce((s, w, k) => s + w * (bel[k].red - bel[k].blue), 0));
      bel = compute(extra);
    }
  }
  return bel;
}

interface Ctx {
  v: FsState;
  me: number;
  level: BotLevel;
  rng: () => number;
  bel: FsBelief[];
  myF: FsFaction;
  good: Set<FsColor>;
  seeksDeath: boolean;
}

/** Colours worth collecting. 打酱油的 follow their mission. */
function goodColors(v: FsState, me: number): Set<FsColor> {
  const p = v.players[me];
  if (p.faction === 'red') return new Set(['red']);
  if (p.faction === 'blue') return new Set(['blue']);
  switch (p.role) {
    case 'yidianyuan':
    case 'emeifeng':
      return new Set(['blue']);
    case 'laoqiang':
    case 'chuzhang':
      return new Set(['red']);
    case 'qibai':
      return new Set(['red', 'blue']);
    case 'liujie':
      return new Set(['red', 'blue', 'black']);
    default:
      return new Set();
  }
}

const team = (c: Ctx, i: number) => {
  if (i === c.me) return 1;
  if (c.myF === 'grey') return 0;
  return c.bel[i][c.myF];
};
const enemy = (c: Ctx, i: number) => {
  if (i === c.me) return 0;
  if (c.myF === 'red') return c.bel[i].blue;
  if (c.myF === 'blue') return c.bel[i].red;
  const role = c.v.players[c.me].role;
  if (role === 'shanling' || role === 'daofeng') return c.bel[i].red;
  if (role === 'heimeigui' || role === 'xiaomage') return c.bel[i].blue;
  return 0.35;
};
/** The colour that would win the game for player i (if they're on a side). */
const winsWith = (c: Ctx, i: number): FsColor | null => {
  const b = c.bel[i];
  if (b.red >= b.blue && b.red > 0.4) return 'red';
  if (b.blue > b.red && b.blue > 0.4) return 'blue';
  return null;
};
const blacks = (c: Ctx, i: number) => fsCount(c.v.players[i], 'black');

function pick<T>(rng: () => number, items: T[]): T {
  return items[Math.floor(rng() * items.length)];
}

/** Who gets intel next going around from `from` (skipping the sender, dead and diverted players). */
function nextInPath(c: Ctx): number | null {
  const t = c.v.transit;
  if (!t) return null;
  if (t.mode === 'direct') return t.hops === 0 ? t.targetIdx : null;
  const n = c.v.players.length;
  for (let k = 1; k < n; k += 1) {
    const i = (((t.holderIdx + t.dir * k) % n) + n) % n;
    if (i === t.senderIdx) return null;
    if (!c.v.players[i].alive) continue;
    if (t.skipped.includes(i) && !fsIsLocked(c.v, i)) continue;
    return i;
  }
  return null;
}

/* ---------------------------- deciding ---------------------------- */

// Marginal value to our seat if this player gets the card, conditional on their faction.
// Ordinary death costs less than losing the game: dead team members can still win.
function intelGain(c: Ctx, i: number, faction: FsFaction, color: FsColor): number {
  const p = c.v.players[i];
  const own = i === c.me;
  const ally = own || (faction !== 'grey' && faction === c.myF);
  const sign = ally ? 1 : -1;
  const count = fsCount(p, color);
  if (color === 'black' && count >= 2) {
    if ((own && c.seeksDeath) || (faction === 'grey' && p.role === 'xiaobai' && c.v.deaths === 0)) return sign * WIN_VALUE;
    return -sign * (own && faction === 'grey' ? 10 : 5);
  }
  if (faction === 'grey') {
    if (p.role === 'liujie' && p.intel.length >= 5) return sign * WIN_VALUE;
    if (p.role === 'qibai' && color !== 'black' && p.intel.length - blacks(c, i) >= 4) return sign * WIN_VALUE;
    if (color === 'red' && (p.role === 'chuzhang' || p.role === 'laoqiang')) return sign * (count >= 2 ? WIN_VALUE : 1 + count);
    if (color === 'blue' && (p.role === 'emeifeng' || p.role === 'yidianyuan')) return sign * (count >= 2 ? WIN_VALUE : 1 + count);
    if (own && c.seeksDeath && color === 'black') return 1 + count;
    if (p.role === 'liujie' || (p.role === 'qibai' && color !== 'black')) return sign;
  }
  if (color === 'black') return -sign * (1 + count);
  return color === faction ? sign * (count >= 2 ? WIN_VALUE : 1 + count) : 0;
}

function directMargin(c: Ctx): number {
  const t = c.v.transit!;
  const sender = t.senderIdx;
  const known = t.cardId >= 0 ? fsCard(t.cardId).color : null;
  let margin = 0;
  for (const f of factions) {
    const probability = c.bel[sender][f];
    if (!probability) continue;
    // Hidden direct intel may be a poison or a sender fishing for a winning bounce.
    const weights = { red: 1, blue: 1, black: f === c.myF && f !== 'grey' ? 0.4 : 2 };
    if (f !== 'grey') weights[f] += fsCount(c.v.players[sender], f) >= 2 ? 3 : 1;
    const total = weights.red + weights.blue + weights.black;
    for (const color of colors) {
      const chance = known ? Number(color === known) : weights[color] / total;
      const accept = intelGain(c, c.me, c.myF, color);
      const bounce = c.v.players[sender].alive ? intelGain(c, sender, f, color) : 0;
      margin += probability * chance * (accept - bounce);
    }
  }
  return margin;
}

function decide(c: Ctx): FsAction {
  const t = c.v.transit!;
  const myBlack = blacks(c, c.me);
  if (t.mode === 'direct') {
    if (t.cardId >= 0 && intelGain(c, c.me, c.myF, fsCard(t.cardId).color) === WIN_VALUE) return { type: 'accept' };
    const noise = c.level === 'hard' ? 0 : (c.rng() - 0.5) * (c.level === 'easy' ? 3 : 0.6);
    return directMargin(c) + noise > 0 ? { type: 'accept' } : { type: 'decline' };
  }
  if (t.cardId >= 0) {
    const color = fsCard(t.cardId).color;
    if (color === 'black') {
      if (c.seeksDeath) return { type: 'accept' };
      if (c.good.has('black') && myBlack < 2) return { type: 'accept' };
      return { type: 'decline' };
    }
    if (c.good.has(color)) return { type: 'accept' };
    // Block: someone close to winning with this colour sits further down the path.
    if (c.level !== 'easy') {
      const danger = c.v.players.some((p, i) => p.alive && i !== c.me && enemy(c, i) > 0.5 && fsCount(p, color) >= 2 && winsWith(c, i) === color);
      if (danger) return { type: 'accept' };
    }
    return c.rng() < (c.level === 'easy' ? 0.35 : 0.08) ? { type: 'accept' } : { type: 'decline' };
  }
  // Face down: judge the sender.
  if (c.seeksDeath) return { type: 'accept' };
  if (myBlack >= 2) return { type: 'decline' };
  if (c.level === 'easy') return c.rng() < 0.5 ? { type: 'accept' } : { type: 'decline' };
  const s = t.senderIdx;
  const T = team(c, s);
  const E = enemy(c, s);
  const pBlack = T * 0.15 + E * 0.55 + (1 - T - E) * 0.38;
  const pGood = c.myF === 'grey' ? (c.good.size ? 0.3 : 0) : T * 0.6 + (1 - T - E) * 0.3 + E * 0.12;
  const value = pGood - pBlack * (myBlack === 1 ? 1.6 : 0.9) + (c.level === 'hard' ? 0 : (c.rng() - 0.5) * 0.3);
  return value > 0.02 ? { type: 'accept' } : { type: 'decline' };
}

/* ---------------------------- sending ----------------------------- */

function seeksDeath(v: FsState, me: number, spent?: number): boolean {
  const p = v.players[me];
  if (p.faction !== 'grey') return false;
  if (p.role === 'xiaobai') return v.deaths === 0;
  if (p.role !== 'laogui') return false;
  const spentRed = spent !== undefined && fsCard(spent).color === 'red';
  return fsHandCount(p, 'red') - Number(spentRed) >= 4;
}

function missionCardCost(c: Ctx, id: number): number {
  if (c.myF !== 'grey') return 0;
  const p = c.v.players[c.me];
  if (p.role === 'aashi') return 1 + p.hand.length / 5;
  const color = fsCard(id).color;
  if (p.role === 'laojin' && color !== 'black' && fsHandCount(p, color) <= 3) {
    const other = color === 'red' ? 'blue' : 'red';
    return 1.5 + 0.5 * Math.min(3, fsHandCount(p, other));
  }
  if (p.role === 'laogui' && color === 'red' && fsHandCount(p, color) <= 4) return 2;
  return 0;
}

function sendValue(c: Ctx, cardId: number, target: number | null, hasLock: boolean): number {
  const card = fsCard(cardId);
  const color = card.color;
  const myBlack = blacks(c, c.me);
  const survivalCost = [1.2, 2.2, 8][myBlack];
  const backPenalty = c.seeksDeath ? -(myBlack >= 2 ? 8 : 1.5) : survivalCost;
  let v = -KEEP[card.func] - missionCardCost(c, cardId);
  if (target !== null) {
    const T = team(c, target);
    const E = enemy(c, target);
    if (color === 'black') {
      if (fsIsLocked(c.v, target) || (hasLock && E > 0.45)) v += 2 * E + (blacks(c, target) >= 2 ? 4 * E : 0) - 3 * T;
      else v += 0.4 * E - backPenalty * (1 - 0.2 * T);
    } else if (c.good.has(color)) {
      v += 1.6 * T + (fsCount(c.v.players[target], color) >= 2 ? 3 * T : 0) - 0.8 * E;
    } else {
      const near = fsCount(c.v.players[target], color) >= 2 ? 2.5 : 1;
      v -= 1.6 * E * near * (winsWith(c, target) === color ? 1 : 0.5);
      v += 0.2;
    }
    return v;
  }
  const next = fsOrderFrom(c.v, c.me + 1)[0];
  if (color === 'black') {
    if (card.mode === 'text') return v - backPenalty - 0.3;
    return v - backPenalty * 0.45 + (next !== undefined ? 0.5 * enemy(c, next) - 0.5 * team(c, next) : 0);
  }
  if (c.good.has(color)) {
    const mates = c.v.players.filter((p, i) => p.alive && i !== c.me && team(c, i) > 0.5);
    const close = mates.some((p) => fsCount(p, color) >= 2) ? 1 : 0;
    return v + (card.mode === 'text' ? 0.7 + close : 0.5 + 0.5 * close) + (fsCount(c.v.players[c.me], color) >= 2 ? 1.2 : 0);
  }
  const danger = c.v.players.some((p, i) => p.alive && i !== c.me && enemy(c, i) > 0.5 && fsCount(p, color) >= 2);
  return v - (card.mode === 'text' ? 0.6 + (danger ? 2.5 : 0) : 0.25 + (danger ? 1 : 0));
}

function chooseSend(c: Ctx, sends: Extract<FsAction, { type: 'send' }>[]): FsAction {
  if (c.level === 'easy' && c.rng() < 0.5) return pick(c.rng, sends);
  const locks = c.v.players[c.me].hand.filter((id) => fsCard(id).func === 'lock');
  let best = sends[0];
  let bestV = -Infinity;
  for (const a of sends) {
    const target = a.target === undefined ? null : c.v.players.findIndex((p) => p.seatIndex === a.target);
    const hasLock = locks.some((id) => id !== a.cardId);
    const val = sendValue(c, a.cardId, target, hasLock) + (c.rng() - 0.5) * (c.level === 'hard' ? 0.15 : 0.4);
    if (val > bestV) {
      bestV = val;
      best = a;
    }
  }
  return best;
}

/* ------------------------- playing cards -------------------------- */

const plays = (actions: FsAction[], func: FsFunc) =>
  actions.filter((a): a is Extract<FsAction, { type: 'play' }> => a.type === 'play' && fsCard(a.cardId).func === func);
const seatIdx = (c: Ctx, seat: number | undefined) => (seat === undefined ? -1 : c.v.players.findIndex((p) => p.seatIndex === seat));

/** 烧毁: save yourself, or a likely team-mate, from a third black. */
function burnPlay(c: Ctx, actions: FsAction[]): FsAction | null {
  const burns = plays(actions, 'burn');
  if (!burns.length) return null;
  const own = burns.find((a) => seatIdx(c, a.target) === c.me);
  if (own && !c.seeksDeath && blacks(c, c.me) >= 2) return own;
  if (c.level === 'easy') return null;
  const mate = burns.find((a) => {
    const i = seatIdx(c, a.target);
    return i !== c.me && team(c, i) > 0.7 && blacks(c, i) >= 2;
  });
  return mate ?? null;
}

function respondEmptyStack(c: Ctx, actions: FsAction[]): FsAction {
  const w = c.v.window!;
  const t = c.v.transit;
  const burn = burnPlay(c, actions);
  if (burn) return burn;
  if (!t) return { type: 'pass' };
  const known = t.cardId >= 0 ? fsCard(t.cardId).color : null;
  const aggressive = c.level === 'hard' ? 1 : c.level === 'normal' ? 0.7 : 0.35;

  if (w.timing === 'pass') {
    // A bounced direct card goes to the sender. Leave a likely teammate their winning card.
    const next = nextInPath(c) ?? t.senderIdx;
    const intercepts = plays(actions, 'intercept');
    if (known === 'black' && c.seeksDeath && blacks(c, c.me) === 2) {
      const winning = intercepts.find((a) => seeksDeath(c.v, c.me, a.cardId));
      if (winning) return winning;
    }
    const intercept = intercepts[0];
    if (intercept && known) {
      const mateCanWin = known === c.myF && team(c, next) > 0.5 && fsCount(c.v.players[next], known) >= 2;
      if (known !== 'black' && !mateCanWin && c.good.has(known) && c.rng() < aggressive) return intercept;
      if (known === winsWith(c, next) && c.level === 'hard' && enemy(c, next) > 0.6 && fsCount(c.v.players[next], known) >= 2) return intercept;
    }
    // The sender locks a target: black for an enemy, a winning colour for a mate.
    const locks = plays(actions, 'lock');
    if (locks.length && t.senderIdx === c.me && known) {
      const target = nextInPath(c);
      const a = locks.find((x) => seatIdx(c, x.target) === target);
      if (target !== null && a) {
        if (known === 'black' && enemy(c, target) > 0.45) return a;
        if (known !== 'black' && c.good.has(known) && team(c, target) > 0.55) return a;
      }
    }
    // 调虎离山 a mate out of a black intel's way.
    const diverts = plays(actions, 'divert');
    if (diverts.length && known === 'black' && c.level !== 'easy') {
      const next = nextInPath(c);
      const a = next !== null ? diverts.find((x) => seatIdx(c, x.target) === next) : undefined;
      if (a && (next === c.me ? !c.seeksDeath && blacks(c, c.me) >= 1 : team(c, next!) > 0.6 && blacks(c, next!) >= 1)) return a;
    }
    return { type: 'pass' };
  }

  // 到达: the holder may look or send it back.
  if (t.holderIdx === c.me) {
    const decode = plays(actions, 'decode')[0];
    if (decode && known === null && (blacks(c, c.me) >= 1 || c.rng() < 0.3 * aggressive)) return decode;
    const ret = plays(actions, 'return')[0];
    // Direct decline gives the same return windows for free and cannot be countered.
    if (ret && t.mode !== 'direct' && !c.seeksDeath && c.level !== 'easy') {
      const dangerous = known === 'black' || (known === null && blacks(c, c.me) >= 2);
      if (dangerous && c.rng() < 0.5) return ret;
    }
  }
  return { type: 'pass' };
}

/** How much the card on top of the stack hurts us (0 = not at all). */
function harm(c: Ctx): number {
  const w = c.v.window!;
  const top = w.stack[w.stack.length - 1];
  const t = c.v.transit;
  const known = t && t.cardId >= 0 ? fsCard(t.cardId).color : null;
  if (team(c, top.userIdx) > 0.75 && top.userIdx !== c.me) return 0;
  switch (top.func) {
    case 'lock': {
      const tg = top.targetIdx!;
      const isMe = tg === c.me;
      const care = isMe ? 1 : team(c, tg);
      if (isMe && c.seeksDeath && known === 'black') return 0;
      if (known === 'black' || (known === null && top.userIdx !== c.me)) return care * (blacks(c, tg) >= 2 ? 3 : blacks(c, tg) + 0.5);
      if (known && c.good.has(known)) return 0;
      return care * 0.3;
    }
    case 'intercept': {
      if (top.userIdx === c.me) return 0;
      if (known && known !== 'black') {
        const winner = winsWith(c, top.userIdx);
        if (winner === known && fsCount(c.v.players[top.userIdx], known) >= 2) return 3 * enemy(c, top.userIdx);
        return c.good.has(known) ? 1 : 0.4 * enemy(c, top.userIdx);
      }
      return 0;
    }
    case 'burn': {
      const tg = top.targetIdx!;
      return enemy(c, tg) > 0.6 && blacks(c, tg) >= 2 ? 1.5 : 0;
    }
    case 'chaos':
      return !c.seeksDeath && blacks(c, c.me) >= 2 ? 2 : 0;
    case 'probe':
      return top.targetIdx === c.me ? (c.level === 'hard' ? 0.7 : 0.2) : 0;
    case 'counter': {
      const victim = w.stack[top.cancels!];
      if (!victim) return 0;
      if (victim.userIdx === c.me) return 1.5;
      return team(c, victim.userIdx) > 0.7 ? 0.8 : 0;
    }
    case 'divert':
      return top.targetIdx === c.me && known && c.good.has(known) ? 1 : 0;
    case 'return':
      return !c.seeksDeath && t && t.senderIdx === c.me && known === 'black' && blacks(c, c.me) >= 1 ? 2 : 0;
    default:
      return 0;
  }
}

function respondToStack(c: Ctx, actions: FsAction[]): FsAction {
  const counter = plays(actions, 'counter')[0];
  const h = harm(c);
  const bar = c.level === 'hard' ? 0.9 : c.level === 'normal' ? 1.2 : 2;
  if (counter && h >= bar) return counter;
  const intercept = plays(actions, 'intercept')[0];
  const t = c.v.transit;
  if (intercept && t && t.cardId >= 0) {
    const color = fsCard(t.cardId).color;
    const top = c.v.window!.stack[c.v.window!.stack.length - 1];
    if (top.func === 'intercept' && top.userIdx !== c.me && color !== 'black' && c.good.has(color) && c.level !== 'easy') return intercept;
  }
  return { type: 'pass' };
}

function probeValue(c: Ctx, id: number, target: number): number {
  const { bet, effect } = fsCard(id).probe!;
  const belief = c.bel[target];
  const hit = belief[bet];
  if (!hit) return -Infinity;
  const allyOnHit = c.myF !== 'grey' && c.myF === bet;
  const hand = c.v.players[target].handCount;
  // Information peaks at an even split. A second distinct miss can identify the seat.
  const information = 4 * hit * (1 - hit);
  const resolves = hit < 1 && factions.some((f) => belief[f] === 0);
  const handEffect = effect === 'draw2' ? (allyOnHit ? 1 : -0.75) : (hand ? (allyOnHit ? -0.6 : 0.6) : 0);
  return information + (resolves ? 0.2 : 0) + hit * handEffect - missionCardCost(c, id);
}

function chaosValue(c: Ctx): number {
  let value = 0;
  let ongoing = 1;
  // Approximate the random deal by the deck's colour mix. A win ends the deal at that seat.
  const supply = c.v.deckCount + c.v.discard.length;
  for (const i of fsOrderFrom(c.v, c.me).slice(0, supply)) {
    let finish = 0;
    for (const f of factions) {
      if (!c.bel[i][f]) continue;
      for (const color of colors) {
        const probability = c.bel[i][f] * (color === 'black' ? 31 : 25) / 81;
        const gain = intelGain(c, i, f, color);
        value += ongoing * probability * gain;
        if (Math.abs(gain) === WIN_VALUE) finish += probability;
      }
    }
    ongoing *= 1 - finish;
  }
  return value;
}

function ownPhase(c: Ctx, actions: FsAction[]): FsAction {
  const beforeSend = c.v.prompt.kind === 'main';
  const sends = actions.filter((a): a is Extract<FsAction, { type: 'send' }> => a.type === 'send');
  if (beforeSend && c.v.players[c.me].hand.length === 1) return chooseSend(c, sends);
  const burn = burnPlay(c, actions);
  if (burn) return burn;

  let best: FsAction | null = null;
  // After the send the last card is expendable. Mission cards still have their full cost.
  let bestValue = (beforeSend ? 0.4 : 0.25) + c.rng() * (c.level === 'easy' ? 1.4 : c.level === 'normal' ? 0.95 : 0.6);
  for (const a of plays(actions, 'probe')) {
    const value = probeValue(c, a.cardId, seatIdx(c, a.target));
    if (value > bestValue) {
      bestValue = value;
      best = a;
    }
  }
  const chaos = plays(actions, 'chaos');
  if (chaos.length) {
    for (const a of chaos) {
      // The card leaves our hand before the first intel is dealt.
      const expected = chaosValue({ ...c, seeksDeath: seeksDeath(c.v, c.me, a.cardId) });
      const value = expected - missionCardCost(c, a.cardId);
      if (value > bestValue) {
        bestValue = value;
        best = a;
      }
    }
  }
  return best ?? (beforeSend ? chooseSend(c, sends) : { type: 'pass' });
}

export function chooseFsBotAction(v: FsState, me: number, rng: () => number, level: BotLevel): FsAction | null {
  const actions = fsLegalActions(v, me);
  if (!actions.length) return null;
  const p = v.players[me];
  const c: Ctx = { v, me, level, rng, bel: fsBeliefs(v, me, level), myF: p.faction!, good: goodColors(v, me), seeksDeath: seeksDeath(v, me) };
  switch (v.prompt.kind) {
    case 'decide':
      return decide(c);
    case 'probeDiscard': {
      const hand = v.players[me].hand;
      const worst = [...hand].sort((a, b) => {
        const va = KEEP[fsCard(a).func] + missionCardCost(c, a) + (c.good.has(fsCard(a).color) ? 0.3 : 0);
        const vb = KEEP[fsCard(b).func] + missionCardCost(c, b) + (c.good.has(fsCard(b).color) ? 0.3 : 0);
        return va - vb;
      })[0];
      return { type: 'discard', cardId: worst };
    }
    case 'main':
    case 'post':
      return ownPhase(c, actions);
    case 'respond':
      return v.window && v.window.stack.length > 0 ? respondToStack(c, actions) : respondEmptyStack(c, actions);
    default:
      return actions[0];
  }
}
