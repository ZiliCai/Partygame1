import type { GameEngine } from '../../engine/types.js';
import type { BotLevel, MatchParticipantResult, RoomSeat } from '../../types/common.js';
import { chooseFsBotAction } from './bot.js';
import {
  FS_ACTIVE_ROLES,
  FS_COLOR_NAMES,
  FS_DEATH_BLACKS,
  FS_DECK_SIZE,
  FS_DRAW,
  FS_FACTION_NAMES,
  FS_FUNC_NAMES,
  FS_MAX_TURNS,
  FS_MODE_NAMES,
  FS_START_HAND,
  FS_WIN_COUNT,
  fsCard,
  fsFactionTable,
  fsRole,
} from './data.js';
import type {
  FsAction,
  FsColor,
  FsConfig,
  FsEvent,
  FsFaction,
  FsLog,
  FsPending,
  FsPlayer,
  FsRoleId,
  FsState,
  FsTiming,
  FsWindow,
} from './types.js';

const MAX_LOGS = 80;
const MAX_HISTORY = 600;

export function getDefaultFsConfig(): FsConfig {
  return { simple: false };
}

function normalizeFsConfig(raw: unknown): FsConfig {
  const r = (raw ?? {}) as Partial<FsConfig>;
  return { simple: r.simple === true };
}

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

const clone = (s: FsState): FsState => JSON.parse(JSON.stringify(s)) as FsState;

function shuffle<T>(items: T[], rng: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const fsCount = (p: Pick<FsPlayer, 'intel'>, color: FsColor) => p.intel.filter((id) => fsCard(id).color === color).length;
export const fsHandCount = (p: Pick<FsPlayer, 'hand'>, color: FsColor) => p.hand.filter((id) => fsCard(id).color === color).length;

const name = (s: FsState, idx: number) => s.players[idx]?.nickname ?? '？';

function log(s: FsState, idx: number, text: string, tone: FsLog['tone'] = 'info', privateTo?: number[]) {
  s.seq += 1;
  s.logs.push({ id: `f${s.seq}`, seatIndex: idx >= 0 ? s.players[idx].seatIndex : -1, text, tone, privateTo });
  if (s.logs.length > MAX_LOGS) s.logs = s.logs.slice(-MAX_LOGS);
}

function event(s: FsState, e: FsEvent) {
  s.history.push(e);
  if (s.history.length > MAX_HISTORY) s.history = s.history.slice(-MAX_HISTORY);
}

/** Alive player indexes in seat order, starting at `from` (inclusive). */
export function fsOrderFrom(s: FsState, from: number, dir: 1 | -1 = 1): number[] {
  const n = s.players.length;
  const out: number[] = [];
  for (let k = 0; k < n; k += 1) {
    const i = (((from + dir * k) % n) + n) % n;
    if (s.players[i].alive) out.push(i);
  }
  return out;
}

const aliveCount = (s: FsState) => s.players.filter((p) => p.alive).length;
const finished = (s: FsState) => s.phase === 'finished';
export const fsIsLocked = (s: FsState, idx: number) => s.turnLocks.includes(idx);
const idxOfSeat = (s: FsState, seat: number) => s.players.findIndex((p) => p.seatIndex === seat);

function reshuffleIfNeeded(s: FsState, rng: () => number) {
  if (s.deck.length > 0) return;
  if (s.discard.length === 0) return;
  s.deck = shuffle(s.discard, rng);
  s.discard = [];
  log(s, -1, '牌库用完，弃牌堆洗成新牌库');
}

function drawCards(s: FsState, idx: number, n: number, rng: () => number): number {
  let got = 0;
  for (let k = 0; k < n; k += 1) {
    reshuffleIfNeeded(s, rng);
    const id = s.deck.pop();
    if (id === undefined) break;
    s.players[idx].hand.push(id);
    got += 1;
  }
  s.players[idx].handCount = s.players[idx].hand.length;
  s.deckCount = s.deck.length;
  return got;
}

function removeFromHand(s: FsState, idx: number, cardId: number) {
  const p = s.players[idx];
  const k = p.hand.indexOf(cardId);
  if (k < 0) throw new Error('你没有这张牌');
  p.hand.splice(k, 1);
  p.handCount = p.hand.length;
}

/* ------------------------------------------------------------------ */
/* Winning, dying, losing                                              */
/* ------------------------------------------------------------------ */

function finish(s: FsState, winners: number[], reason: string) {
  s.phase = 'finished';
  s.winnerSeatIndices = winners.map((i) => s.players[i].seatIndex);
  s.winReason = reason;
  s.prompt = { kind: 'none', idx: -1 };
  s.window = null;
  log(s, -1, reason, 'win');
}

const factionWiped = (s: FsState, f: FsFaction) => s.players.every((p) => p.faction !== f || !p.alive);

/** 打酱油的 missions that can be checked any time (death-time ones are handled where they happen). */
function missionDone(s: FsState, idx: number): boolean {
  const p = s.players[idx];
  if (!p.alive || p.faction !== 'grey' || !p.role) return false;
  switch (p.role as FsRoleId) {
    case 'yidianyuan':
    case 'emeifeng':
      return fsCount(p, 'blue') >= 3;
    case 'laoqiang':
    case 'chuzhang':
      return fsCount(p, 'red') >= 3;
    case 'shanling':
    case 'daofeng':
      return factionWiped(s, 'red');
    case 'heimeigui':
    case 'xiaomage':
      return factionWiped(s, 'blue');
    case 'laojin':
      return fsHandCount(p, 'red') >= 3 && fsHandCount(p, 'blue') >= 3;
    case 'qibai':
      return p.intel.length - fsCount(p, 'black') >= 5;
    case 'liujie':
      return p.intel.length >= 6;
    case 'aashi':
      return p.hand.length >= 10;
    case 'beileimao':
      return aliveCount(s) === 2;
    case 'xiaobai':
      return factionWiped(s, 'red') || factionWiped(s, 'blue');
    default:
      return false;
  }
}

/** Checks every win condition, current player first. Returns true when the game ended. */
function checkWin(s: FsState): boolean {
  if (finished(s)) return true;
  for (const i of fsOrderFrom(s, s.turnIdx)) {
    const p = s.players[i];
    if ((p.faction === 'red' || p.faction === 'blue') && fsCount(p, p.faction) >= FS_WIN_COUNT) {
      const team = s.players.map((q, k) => (q.faction === p.faction ? k : -1)).filter((k) => k >= 0);
      finish(s, team, `${p.nickname} 集齐 ${FS_WIN_COUNT} 张${FS_COLOR_NAMES[p.faction]}色情报，${FS_FACTION_NAMES[p.faction]}获胜！`);
      return true;
    }
    if (missionDone(s, i)) {
      finish(s, [i], `${p.nickname}（打酱油的）完成机密任务「${fsRole(p.role!).mission}」，单独获胜！`);
      return true;
    }
  }
  const alive = fsOrderFrom(s, s.turnIdx);
  if (alive.length === 1) {
    finish(s, alive, `只剩 ${name(s, alive[0])}，他获胜！`);
    return true;
  }
  if (alive.length === 0) {
    finish(s, [], '所有人都倒下了，平局');
    return true;
  }
  return false;
}

function takeOut(s: FsState, idx: number, how: 'dead' | 'lost') {
  const p = s.players[idx];
  p.alive = false;
  p.out = how;
  if (how === 'dead') p.roleFaceUp = true;
  s.discard.push(...p.hand, ...p.intel);
  p.hand = [];
  p.handCount = 0;
  p.intel = [];
  event(s, { t: 'out', who: idx, faction: p.faction!, how });
  s.turnLocks = s.turnLocks.filter((k) => k !== idx);
}

/** After someone gains intel: dying first, then winning. `causer` is who sent it (for 职业杀手). */
function afterGain(s: FsState, idx: number, causer: number | null): boolean {
  const p = s.players[idx];
  if (p.alive && fsCount(p, 'black') >= FS_DEATH_BLACKS) {
    s.deaths += 1;
    p.deathOrder = s.deaths;
    log(s, idx, `${p.nickname} 收到第 ${FS_DEATH_BLACKS} 张黑色情报，死亡。身份：${FS_FACTION_NAMES[p.faction!]}`, 'bad');
    // Death-time missions are checked with the hand still in place.
    let special: { who: number; text: string } | null = null;
    if (p.faction === 'grey' && p.role === 'laogui' && fsHandCount(p, 'red') >= 4) {
      special = { who: idx, text: `${p.nickname}（打酱油的·${fsRole('laogui').name}）死亡时手里有 ${fsHandCount(p, 'red')} 张红色牌，完成机密任务，单独获胜！` };
    } else if (p.faction === 'grey' && p.role === 'xiaobai' && p.deathOrder === 1) {
      special = { who: idx, text: `${p.nickname}（打酱油的·${fsRole('xiaobai').name}）第一个死亡，完成机密任务，单独获胜！` };
    } else if (causer !== null && causer !== idx && p.deathOrder >= 2) {
      const k = s.players[causer];
      if (k.alive && k.faction === 'grey' && k.role === 'shashou') {
        special = { who: causer, text: `${k.nickname}（打酱油的·${fsRole('shashou').name}）让 ${p.nickname} 成为第 ${p.deathOrder} 个死亡的人，完成机密任务，单独获胜！` };
      }
    }
    takeOut(s, idx, 'dead');
    if (special) {
      finish(s, [special.who], special.text);
      return true;
    }
  }
  return checkWin(s);
}

function loseGame(s: FsState, idx: number) {
  const p = s.players[idx];
  log(s, idx, `${p.nickname} 无法传出情报，输掉游戏。身份：${FS_FACTION_NAMES[p.faction!]}`, 'bad');
  takeOut(s, idx, 'lost');
  checkWin(s);
}

/* ------------------------------------------------------------------ */
/* Turn flow                                                           */
/* ------------------------------------------------------------------ */

function startTurn(s: FsState, idx: number, rng: () => number) {
  s.turnIdx = idx;
  s.turnCount += 1;
  s.turnLocks = [];
  s.transit = null;
  s.window = null;
  s.resume = null;
  const got = drawCards(s, idx, FS_DRAW, rng);
  log(s, idx, `—— ${name(s, idx)} 的回合（抽 ${got} 张）——`);
  if (checkWin(s)) return;
  goMain(s, rng);
}

function endTurn(s: FsState, rng: () => number) {
  if (finished(s)) return;
  s.transit = null;
  s.window = null;
  s.turnLocks = [];
  if (s.turnCount >= FS_MAX_TURNS) {
    finish(s, [], `已经 ${FS_MAX_TURNS} 回合仍未分出胜负，平局`);
    return;
  }
  const next = fsOrderFrom(s, s.turnIdx + 1)[0];
  if (next === undefined) {
    checkWin(s);
    return;
  }
  startTurn(s, next, rng);
}

function goMain(s: FsState, rng: () => number) {
  if (finished(s)) return;
  const me = s.players[s.turnIdx];
  if (!me.alive) return endTurn(s, rng);
  if (me.hand.length === 0) {
    loseGame(s, s.turnIdx);
    return endTurn(s, rng);
  }
  s.prompt = { kind: 'main', idx: s.turnIdx };
}

function goPost(s: FsState, rng: () => number) {
  if (finished(s)) return;
  s.transit = null;
  s.window = null;
  if (!s.players[s.turnIdx].alive) return endTurn(s, rng);
  s.prompt = { kind: 'post', idx: s.turnIdx };
}

/* ------------------------------------------------------------------ */
/* Intel in transit                                                    */
/* ------------------------------------------------------------------ */

/** Someone gains the intel in transit. Returns true when that ended the game. Does not move the turn on. */
function gainIntel(s: FsState, idx: number, how: 'accept' | 'forced' | 'intercept' | 'locked'): boolean {
  const t = s.transit!;
  const card = fsCard(t.cardId);
  const knew = t.faceUp || t.seenBy.includes(idx);
  s.players[idx].intel.push(t.cardId);
  event(s, { t: 'obtain', by: idx, sender: t.senderIdx, card: t.cardId, how, knew, mode: t.mode });
  const verb = { accept: '接收了', forced: '被迫收下', intercept: '截获了', locked: '被锁定，收下' }[how];
  log(s, idx, `${name(s, idx)} ${verb}${t.senderIdx === idx ? '自己传出的' : ` ${name(s, t.senderIdx)} 的`}情报：${FS_COLOR_NAMES[card.color]}色`, card.color === 'black' ? 'bad' : 'good');
  const sender = t.senderIdx;
  s.transit = null;
  return afterGain(s, idx, sender === idx ? null : sender);
}

function gainFromTransit(s: FsState, idx: number, how: 'accept' | 'forced' | 'intercept' | 'locked', rng: () => number) {
  s.window = null;
  if (gainIntel(s, idx, how)) return;
  goPost(s, rng);
}

/** A return trip has an arrival window even when acceptance is compulsory. */
function backToSender(s: FsState, rng: () => number) {
  const t = s.transit!;
  if (!s.players[t.senderIdx].alive) {
    s.discard.push(t.cardId);
    log(s, -1, '传出者已经出局，这份情报无人接收，弃掉');
    s.transit = null;
    return goPost(s, rng);
  }
  arriveAt(s, t.senderIdx, rng);
}

/** The intel moves one stop (the 传递 step has closed). */
function moveIntel(s: FsState, rng: () => number) {
  const t = s.transit!;
  if (t.mode === 'direct') {
    const target = t.targetIdx;
    if (t.hops === 0 && target !== null && s.players[target].alive && (!t.skipped.includes(target) || fsIsLocked(s, target))) {
      return arriveAt(s, target, rng);
    }
    return backToSender(s, rng);
  }
  const n = s.players.length;
  for (let k = 1; k <= n; k += 1) {
    const i = (((t.holderIdx + t.dir * k) % n) + n) % n;
    if (i === t.senderIdx) return backToSender(s, rng);
    const p = s.players[i];
    if (!p.alive) continue;
    if (t.skipped.includes(i) && !fsIsLocked(s, i)) continue;
    return arriveAt(s, i, rng);
  }
  backToSender(s, rng);
}

function arriveAt(s: FsState, idx: number, rng: () => number) {
  const t = s.transit!;
  t.holderIdx = idx;
  t.hops += 1;
  t.step = 'arrive';
  openWindow(s, 'arrive', rng);
}

/** Both windows of a stop closed: the holder decides. */
function toDecide(s: FsState, rng: () => number) {
  const t = s.transit!;
  t.step = 'decide';
  s.window = null;
  if (t.holderIdx === t.senderIdx) return gainFromTransit(s, t.senderIdx, 'forced', rng);
  if (fsIsLocked(s, t.holderIdx)) return gainFromTransit(s, t.holderIdx, 'locked', rng);
  s.prompt = { kind: 'decide', idx: t.holderIdx };
}

/* ------------------------------------------------------------------ */
/* Card play windows (优先权、后发先至)                                */
/* ------------------------------------------------------------------ */

function openWindow(s: FsState, timing: FsTiming, rng: () => number) {
  s.window = { timing, stack: [], queue: fsOrderFrom(s, s.turnIdx) };
  advanceWindow(s, rng);
}

function advanceWindow(s: FsState, rng: () => number) {
  const w = s.window!;
  while (w.queue.length > 0) {
    const idx = w.queue[0];
    if (s.players[idx].alive && legalPlays(s, idx).length > 0) {
      s.prompt = { kind: 'respond', idx };
      return;
    }
    w.queue.shift();
  }
  if (w.stack.length > 0) return resolveStack(s, rng);
  closeWindow(s, rng);
}

function closeWindow(s: FsState, rng: () => number) {
  const w = s.window!;
  s.window = null;
  if (w.timing === 'pass') return moveIntel(s, rng);
  if (w.timing === 'arrive') return toDecide(s, rng);
  if (w.timing === 'main') return goMain(s, rng);
  return goPost(s, rng);
}

/** Players a card may target. */
export function fsTargets(s: FsState, idx: number, cardId: number): number[] {
  const card = fsCard(cardId);
  const others = fsOrderFrom(s, idx).filter((i) => i !== idx);
  switch (card.func) {
    case 'probe':
      return others;
    case 'lock':
      return fsOrderFrom(s, idx).filter((i) => !fsIsLocked(s, i));
    case 'divert': {
      const t = s.transit;
      if (!t) return [];
      return fsOrderFrom(s, idx).filter((i) => i !== t.senderIdx && !fsIsLocked(s, i) && !t.skipped.includes(i));
    }
    case 'burn':
      return fsOrderFrom(s, idx).filter((i) => fsCount(s.players[i], 'black') > 0);
    default:
      return [];
  }
}

/** Every card play open to `idx` right now. */
export function legalPlays(s: FsState, idx: number): FsAction[] {
  const p = s.players[idx];
  if (!p?.alive || finished(s)) return [];
  const out: FsAction[] = [];
  const add = (cardId: number, needsTarget: boolean) => {
    if (!needsTarget) return void out.push({ type: 'play', cardId });
    const card = fsCard(cardId);
    for (const t of fsTargets(s, idx, cardId)) {
      if (card.func === 'burn') {
        for (const c of s.players[t].intel.filter((id) => fsCard(id).color === 'black')) {
          out.push({ type: 'play', cardId, target: s.players[t].seatIndex, targetCard: c });
        }
      } else out.push({ type: 'play', cardId, target: s.players[t].seatIndex });
    }
  };
  const w = s.window;
  const t = s.transit;
  const isTurn = idx === s.turnIdx;

  // The current player's own phases (no window open).
  if (!w && (s.prompt.kind === 'main' || s.prompt.kind === 'post') && s.prompt.idx === idx) {
    for (const id of p.hand) {
      const f = fsCard(id).func;
      if (f === 'probe' || f === 'burn' || f === 'lock') add(id, true);
      else if (f === 'chaos') add(id, false);
    }
    return out;
  }
  if (!w) return out;

  if (w.stack.length > 0) {
    for (const id of p.hand) {
      const f = fsCard(id).func;
      if (f === 'counter') add(id, false);
      else if (f === 'burn') add(id, true);
      else if (f === 'intercept' && w.timing === 'pass' && t && !isTurn) add(id, false);
    }
    return out;
  }
  if (w.timing === 'pass' && t) {
    for (const id of p.hand) {
      const f = fsCard(id).func;
      if (f === 'intercept' && !isTurn) add(id, false);
      else if (f === 'divert') add(id, true);
      else if (f === 'lock' && isTurn) add(id, true);
      else if (f === 'burn') add(id, true);
    }
  } else if (w.timing === 'arrive' && t) {
    for (const id of p.hand) {
      const f = fsCard(id).func;
      if (f === 'burn') add(id, true);
      else if (idx === t.holderIdx && f === 'decode') add(id, false);
      else if (idx === t.holderIdx && f === 'return' && idx !== t.senderIdx && !fsIsLocked(s, idx)) add(id, false);
    }
  }
  return out;
}

function sameAction(a: FsAction, b: FsAction) {
  return (
    a.type === b.type &&
    (a as { cardId?: number }).cardId === (b as { cardId?: number }).cardId &&
    ((a as { target?: number }).target ?? null) === ((b as { target?: number }).target ?? null) &&
    ((a as { targetCard?: number }).targetCard ?? null) === ((b as { targetCard?: number }).targetCard ?? null)
  );
}

function playCard(s: FsState, idx: number, action: Extract<FsAction, { type: 'play' }>, rng: () => number) {
  if (!legalPlays(s, idx).some((a) => sameAction(a, action))) throw new Error('现在不能这样出牌');
  removeFromHand(s, idx, action.cardId);
  const card = fsCard(action.cardId);
  const targetIdx = action.target === undefined ? null : idxOfSeat(s, action.target);
  const timing: FsTiming = s.window?.timing ?? (s.prompt.kind === 'post' ? 'post' : 'main');
  if (!s.window) s.window = { timing, stack: [], queue: [] };
  const w = s.window;
  const pending: FsPending = {
    cardId: action.cardId,
    func: card.func,
    userIdx: idx,
    targetIdx,
    targetCard: action.targetCard ?? null,
    cancels: card.func === 'counter' ? w.stack.length - 1 : null,
    canceled: false,
  };
  w.stack.push(pending);
  event(s, { t: 'play', by: idx, func: card.func, target: targetIdx, card: card.func === 'probe' ? null : action.cardId });
  const tgt = targetIdx === null ? '' : ` → ${name(s, targetIdx)}`;
  const what =
    card.func === 'counter'
      ? `识破 ${name(s, w.stack[pending.cancels!].userIdx)} 的${FS_FUNC_NAMES[w.stack[pending.cancels!].func]}`
      : card.func === 'burn'
        ? `烧毁 ${name(s, targetIdx!)} 面前的一张黑色情报`
        : `${FS_FUNC_NAMES[card.func]}${tgt}`;
  log(s, idx, `${name(s, idx)} 使用【${what}】`, 'card');
  // Everyone may respond, starting after the user (the user last).
  w.queue = fsOrderFrom(s, idx + 1).filter((i) => i !== idx);
  advanceWindow(s, rng);
}

function resolveStack(s: FsState, rng: () => number) {
  const w = s.window!;
  const timing = w.timing;
  for (let k = w.stack.length - 1; k >= 0; k -= 1) {
    const c = w.stack[k];
    const cardId = c.cardId;
    if (!finished(s) && c.canceled) {
      event(s, { t: 'canceled', by: c.userIdx, func: c.func });
      log(s, c.userIdx, `${name(s, c.userIdx)} 的【${FS_FUNC_NAMES[c.func]}】被识破，无效`);
    } else if (!finished(s)) {
      resolveOne(s, w, c, rng);
    }
    if (c.func === 'probe') s.aside.push(cardId);
    else s.discard.push(cardId);
  }
  s.asideCount = s.aside.length;
  s.window = null;
  if (finished(s)) return;
  if (s.prompt.kind === 'probeDiscard') {
    s.resume = timing;
    return;
  }
  resumeAfter(s, timing, rng);
}

/** A resolved window hands control back to whatever step it interrupted. */
function resumeAfter(s: FsState, timing: FsTiming, rng: () => number) {
  if (finished(s)) return;
  if (timing === 'main') return goMain(s, rng);
  if (timing === 'post') return goPost(s, rng);
  const t = s.transit;
  if (!t) return goPost(s, rng); // obtained (截获)
  if (t.step === 'pass') return openWindow(s, 'pass', rng);
  if (t.step === 'arrive') return openWindow(s, 'arrive', rng);
  return toDecide(s, rng);
}

function resolveOne(s: FsState, w: FsWindow, c: FsPending, rng: () => number) {
  const t = s.transit;
  switch (c.func) {
    case 'counter': {
      if (c.cancels !== null && w.stack[c.cancels]) w.stack[c.cancels].canceled = true;
      return;
    }
    case 'intercept': {
      if (t && t.step === 'pass' && s.players[c.userIdx].alive) {
        t.holderIdx = c.userIdx;
        gainIntel(s, c.userIdx, 'intercept');
      } else log(s, c.userIdx, `${name(s, c.userIdx)} 的截获落空`);
      return;
    }
    case 'lock': {
      if (c.targetIdx !== null && s.players[c.targetIdx].alive && !fsIsLocked(s, c.targetIdx)) {
        s.turnLocks.push(c.targetIdx);
        if (t) t.skipped = t.skipped.filter((i) => i !== c.targetIdx);
      }
      return;
    }
    case 'divert': {
      if (t && c.targetIdx !== null && !fsIsLocked(s, c.targetIdx) && !t.skipped.includes(c.targetIdx)) t.skipped.push(c.targetIdx);
      return;
    }
    case 'burn': {
      const p = c.targetIdx === null ? null : s.players[c.targetIdx];
      const k = p && c.targetCard !== null ? p.intel.indexOf(c.targetCard) : -1;
      if (p && p.alive && k >= 0) {
        p.intel.splice(k, 1);
        s.discard.push(c.targetCard!);
        log(s, c.targetIdx!, `${p.nickname} 面前的一张黑色情报被烧毁`);
        checkWin(s);
      }
      return;
    }
    case 'decode': {
      if (t && !t.seenBy.includes(c.userIdx)) t.seenBy.push(c.userIdx);
      log(s, c.userIdx, `${name(s, c.userIdx)} 偷看了这份情报`);
      return;
    }
    case 'return': {
      if (!t || fsIsLocked(s, c.userIdx)) return;
      if (t.mode === 'direct') {
        log(s, c.userIdx, `情报退回给 ${name(s, t.senderIdx)}`);
        t.step = 'pass';
        return;
      }
      t.dir = t.dir === 1 ? -1 : 1;
      t.step = 'pass';
      log(s, c.userIdx, `情报掉头往回传`);
      return;
    }
    case 'probe': {
      const target = c.targetIdx;
      if (target === null || !s.players[target].alive) return;
      const probe = fsCard(c.cardId).probe!;
      const tp = s.players[target];
      const matched = tp.faction === probe.bet;
      const audience = [c.userIdx, target];
      s.probeNotes.push({ proberIdx: c.userIdx, targetIdx: target, bet: probe.bet, matched });
      const shown = matched ? probe.effect : probe.effect === 'draw2' ? 'spy' : 'good';
      event(s, { t: 'probeResult', by: c.userIdx, target, shown });
      // 原作：牌面（赌哪个身份、是否猜中）只有双方知道；被试探者照牌做的动作所有人都看得到。
      log(s, target, `试探牌面：赌${FS_FACTION_NAMES[probe.bet]}，${matched ? '猜中' : '未中'}`, 'info', audience);
      if (matched && probe.effect === 'draw2') {
        const got = drawCards(s, target, 2, rng);
        log(s, target, `${tp.nickname} 抽了 ${got} 张牌`);
        checkWin(s);
      } else if (matched) {
        log(s, target, tp.hand.length ? `${tp.nickname} 要弃一张牌` : `${tp.nickname} 要弃一张牌，但手里没有牌`);
        if (tp.hand.length) s.prompt = { kind: 'probeDiscard', idx: target };
      } else {
        const declaration = shown === 'spy' ? '其实我是卧底。' : '我是一个好人。';
        log(s, target, `${tp.nickname}：「${declaration}」`);
      }
      return;
    }
    case 'chaos': {
      const order = fsOrderFrom(s, c.userIdx);
      const cards: number[] = [];
      for (let k = 0; k < order.length; k += 1) {
        reshuffleIfNeeded(s, rng);
        const id = s.deck.pop();
        if (id !== undefined) cards.push(id);
      }
      s.deckCount = s.deck.length;
      const dealt = shuffle(cards, rng);
      for (const i of order) {
        const id = dealt.shift();
        if (id === undefined || finished(s) || !s.players[i].alive) continue;
        s.players[i].intel.push(id);
        event(s, { t: 'obtain', by: i, sender: c.userIdx, card: id, how: 'chaos', knew: false, mode: null });
        log(s, i, `${name(s, i)} 获得情报：${FS_COLOR_NAMES[fsCard(id).color]}色`, fsCard(id).color === 'black' ? 'bad' : 'good');
        if (afterGain(s, i, c.userIdx === i ? null : c.userIdx)) {
          // The remaining face-down cards never became public intel.
          s.deck.push(...dealt);
          break;
        }
      }
      return;
    }
  }
}

/* ------------------------------------------------------------------ */
/* Engine                                                              */
/* ------------------------------------------------------------------ */

export function fsLegalActions(s: FsState, idx: number): FsAction[] {
  if (finished(s) || s.prompt.idx !== idx) return [];
  const p = s.players[idx];
  switch (s.prompt.kind) {
    case 'main': {
      const sends: FsAction[] = [];
      for (const id of p.hand) {
        if (fsCard(id).mode === 'direct') {
          for (const t of fsOrderFrom(s, idx)) if (t !== idx) sends.push({ type: 'send', cardId: id, target: s.players[t].seatIndex });
        } else sends.push({ type: 'send', cardId: id });
      }
      return [...sends, ...legalPlays(s, idx)];
    }
    case 'post':
      return [{ type: 'pass' }, ...legalPlays(s, idx)];
    case 'respond':
      return [{ type: 'pass' }, ...legalPlays(s, idx)];
    case 'decide': {
      return fsIsLocked(s, idx) ? [{ type: 'accept' }] : [{ type: 'accept' }, { type: 'decline' }];
    }
    case 'probeDiscard':
      return p.hand.map((cardId) => ({ type: 'discard', cardId }) as FsAction);
    default:
      return [];
  }
}

function sendIntel(s: FsState, idx: number, cardId: number, targetSeat: number | undefined, rng: () => number) {
  const card = fsCard(cardId);
  let targetIdx: number | null = null;
  if (card.mode === 'direct') {
    if (targetSeat === undefined) throw new Error('直达情报要指定一名玩家');
    targetIdx = idxOfSeat(s, targetSeat);
    if (targetIdx < 0 || targetIdx === idx || !s.players[targetIdx].alive) throw new Error('不能传给这名玩家');
  }
  removeFromHand(s, idx, cardId);
  s.transit = {
    cardId,
    mode: card.mode,
    senderIdx: idx,
    dir: 1,
    holderIdx: idx,
    targetIdx,
    faceUp: card.mode === 'text',
    seenBy: [idx],
    skipped: [],
    step: 'pass',
    hops: 0,
  };
  event(s, { t: 'send', by: idx, mode: card.mode, target: targetIdx, faceUpCard: card.mode === 'text' ? cardId : null });
  const how = card.mode === 'direct' ? `直达给 ${name(s, targetIdx!)}` : FS_MODE_NAMES[card.mode];
  log(s, idx, `${name(s, idx)} 传出情报（${how}${card.mode === 'text' ? `，${FS_COLOR_NAMES[card.color]}色` : ''}）`);
  openWindow(s, 'pass', rng);
}

export function fsApply(state: FsState, seatIndex: number, action: FsAction, rng: () => number = Math.random): FsState {
  if (finished(state)) throw new Error('对局已结束');
  const s = clone(state);
  const idx = idxOfSeat(s, seatIndex);
  if (idx < 0 || s.prompt.idx !== idx) throw new Error('还没轮到你');
  const kind = s.prompt.kind;
  switch (action.type) {
    case 'send':
      if (kind !== 'main') throw new Error('现在不能传情报');
      sendIntel(s, idx, action.cardId, action.target, rng);
      break;
    case 'play':
      if (kind !== 'main' && kind !== 'post' && kind !== 'respond') throw new Error('现在不能出牌');
      playCard(s, idx, action, rng);
      break;
    case 'pass':
      if (kind === 'post') {
        log(s, idx, `${name(s, idx)} 结束回合`);
        endTurn(s, rng);
      } else if (kind === 'respond') {
        s.window!.queue.shift();
        advanceWindow(s, rng);
      } else throw new Error('现在不能跳过');
      break;
    case 'accept':
      if (kind !== 'decide') throw new Error('现在不能接收');
      gainFromTransit(s, idx, fsIsLocked(s, idx) ? 'locked' : 'accept', rng);
      break;
    case 'decline': {
      if (kind !== 'decide') throw new Error('现在不能拒收');
      if (fsIsLocked(s, idx)) throw new Error('你被锁定了，必须接收');
      const t = s.transit!;
      event(s, { t: 'decline', by: idx, sender: t.senderIdx, card: t.faceUp ? t.cardId : null, locked: false });
      log(s, idx, `${name(s, idx)} 没有接收${t.faceUp ? `（${FS_COLOR_NAMES[fsCard(t.cardId).color]}色）` : ''}`);
      t.step = 'pass';
      openWindow(s, 'pass', rng);
      break;
    }
    case 'discard': {
      if (kind !== 'probeDiscard') throw new Error('现在不需要弃牌');
      removeFromHand(s, idx, action.cardId);
      s.discard.push(action.cardId);
      log(s, idx, `${name(s, idx)} 弃了一张牌（${FS_FUNC_NAMES[fsCard(action.cardId).func]}）`);
      const timing = s.resume ?? 'main';
      s.resume = null;
      s.prompt = { kind: 'none', idx: -1 };
      if (!checkWin(s)) resumeAfter(s, timing, rng);
      break;
    }
    default:
      throw new Error('无效操作');
  }
  s.deckCount = s.deck.length;
  s.asideCount = s.aside.length;
  for (const p of s.players) p.handCount = p.hand.length;
  return s;
}

export function createFsState(seats: RoomSeat[], config: FsConfig, rng: () => number = Math.random): FsState {
  const cfg = normalizeFsConfig(config);
  const n = seats.length;
  const [r, b, g] = fsFactionTable(n, cfg.simple);
  const factions = shuffle<FsFaction>([...Array<FsFaction>(r).fill('red'), ...Array<FsFaction>(b).fill('blue'), ...Array<FsFaction>(g).fill('grey')], rng);
  const roles = shuffle([...FS_ACTIVE_ROLES], rng);
  const players: FsPlayer[] = seats.map((seat, i) => {
    const role = roles[i % roles.length];
    return {
      seatIndex: seat.seatIndex,
      userId: seat.userId,
      nickname: seat.nickname,
      avatarId: seat.avatarId,
      isBot: seat.isBot,
      faction: factions[i] ?? 'grey',
      role,
      roleFaceUp: !fsRole(role).latent,
      hand: [],
      handCount: 0,
      intel: [],
      alive: true,
      out: null,
      deathOrder: null,
    };
  });
  const s: FsState = {
    config: cfg,
    phase: 'playing',
    players,
    turnIdx: 0,
    turnCount: 0,
    turnLocks: [],
    deck: shuffle(Array.from({ length: FS_DECK_SIZE }, (_, i) => i), rng),
    deckCount: FS_DECK_SIZE,
    discard: [],
    aside: [],
    privateProbeRecords: true,
    asideCount: 0,
    transit: null,
    window: null,
    prompt: { kind: 'none', idx: -1 },
    resume: null,
    probeNotes: [],
    history: [],
    logs: [],
    deaths: 0,
    winnerSeatIndices: [],
    winReason: null,
    seq: 0,
    startedAt: Date.now(),
  };
  for (let i = 0; i < n; i += 1) drawCards(s, i, FS_START_HAND, rng);
  const first = Math.floor(rng() * n);
  log(s, -1, `开局：${r} 名潜伏战线、${b} 名军情处${g ? `、${g} 名打酱油的` : ''}。随机由 ${players[first].nickname} 先开始`);
  s.turnIdx = first;
  startTurn(s, first, rng);
  return s;
}

/** A missing seat receives only the public table, including after game over. */
export function projectFs(s: FsState, viewerSeat: number | null): FsState {
  const v = viewerSeat === null ? -1 : idxOfSeat(s, viewerSeat);
  const privateChoice = false; // everyone sees who has to discard
  const t = s.transit;
  return {
    ...s,
    prompt: privateChoice ? { kind: 'waiting', idx: s.prompt.idx } : s.prompt,
    resume: privateChoice ? null : s.resume,
    deck: [],
    aside: [],
    discard: s.privateProbeRecords ? s.discard : s.discard.map((id) => fsCard(id).func === 'probe' ? -1 : id),
    players: s.players.map((p, i) => {
      if (i === v) return p;
      // Old snapshots also turned up latent roles on non-death elimination.
      const roleFaceUp = p.out === 'lost' && p.role ? !fsRole(p.role).latent : p.roleFaceUp;
      return {
        ...p,
        hand: [],
        handCount: p.hand.length,
        faction: p.out !== null ? p.faction : null,
        role: roleFaceUp ? p.role : null,
        roleFaceUp,
      };
    }),
    transit: t ? { ...t, cardId: t.faceUp || t.seenBy.includes(v) ? t.cardId : -1 } : null,
    window: s.window
      ? {
          ...s.window,
          stack: s.window.stack.map((c) =>
            c.func === 'probe' && c.userIdx !== v && c.targetIdx !== v ? { ...c, cardId: -1 } : c,
          ),
        }
      : null,
    probeNotes: s.probeNotes.filter((n) => n.proberIdx === v || n.targetIdx === v),
    history: s.history,
    logs: s.logs.filter((l) => {
      if (l.privateTo) return l.privateTo.includes(v);
      return true;
    }),
  };
}

function rankPlayers(s: FsState): FsPlayer[] {
  const win = new Set(s.winnerSeatIndices);
  return [...s.players].sort(
    (a, b) =>
      Number(win.has(b.seatIndex)) - Number(win.has(a.seatIndex)) ||
      Number(b.alive) - Number(a.alive) ||
      b.intel.length - a.intel.length,
  );
}

export const fengshengEngine: GameEngine<FsState, FsAction, FsConfig> = {
  gameType: 'fengsheng',
  supportsBotLevels: true,
  getDefaultConfig: getDefaultFsConfig,
  normalizeConfig: normalizeFsConfig,
  createInitialState: createFsState,
  getLegalActions(state, seatIndex) {
    const idx = idxOfSeat(state, seatIndex);
    return idx < 0 ? [] : fsLegalActions(state, idx);
  },
  applyAction(state, seatIndex, action, rng = Math.random) {
    const next = fsApply(state, seatIndex, action, rng);
    return { state: next, finished: next.phase === 'finished' };
  },
  chooseBotAction(state, seatIndex, rng = Math.random, level: BotLevel = 'normal') {
    const idx = idxOfSeat(state, seatIndex);
    if (idx < 0 || state.prompt.idx !== idx || finished(state)) return null;
    // Bots decide from exactly what their seat may see.
    return chooseFsBotAction(projectFs(state, seatIndex), idx, rng, level);
  },
  getCurrentTurnSeat(state) {
    if (finished(state) || state.prompt.idx < 0) return null;
    return state.players[state.prompt.idx].seatIndex;
  },
  projectStateForViewer: projectFs,
  extractMatchResult(state) {
    const ranked = rankPlayers(state);
    const win = new Set(state.winnerSeatIndices);
    const participants: MatchParticipantResult[] = ranked.map((p, k) => ({
      seatIndex: p.seatIndex,
      userId: p.userId,
      nickname: p.nickname,
      avatarId: p.avatarId,
      isBot: p.isBot,
      rank: win.has(p.seatIndex) ? 1 : k + 1,
      score: win.has(p.seatIndex) ? 1 : 0,
      stats: {
        won: win.has(p.seatIndex) ? 1 : 0,
        alive: p.alive ? 1 : 0,
        intel: p.intel.length,
      },
    }));
    return { winnerSeatIndex: state.winnerSeatIndices[0] ?? ranked[0].seatIndex, participants };
  },
};
