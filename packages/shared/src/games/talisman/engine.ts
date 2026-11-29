import type { GameEngine } from '../../engine/types.js';
import type { BotLevel, MatchParticipantResult, RoomSeat } from '../../types/common.js';
import {
  FINISH_POINTS,
  MAX_HP,
  RACK_SIZE,
  SECRET_COUNT,
  SPELLS,
  SPELL_IDS,
  SURVIVE_POINTS,
  TARGET_SCORE,
  removedCount,
  spellCopies,
} from './data.js';
import type {
  RackSlot,
  RoundEndKind,
  SpellId,
  TalismanAction,
  TalismanConfig,
  TalismanEventLog,
  TalismanPlayerState,
  TalismanState,
} from './types.js';

const MAX_LOGS = 40;

export function getDefaultTalismanConfig(): TalismanConfig {
  return { helper: true };
}

function normalizeTalismanConfig(raw: unknown): TalismanConfig {
  const r = (raw ?? {}) as Partial<TalismanConfig>;
  return { helper: r.helper !== false };
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function clone(state: TalismanState): TalismanState {
  return {
    ...state,
    players: state.players.map((p) => ({ ...p, rack: p.rack.map((s) => (s ? { ...s, ruled: [...s.ruled] } : null)) })),
    deck: [...state.deck],
    secret: [...state.secret],
    removed: [...state.removed],
    discard: [...state.discard],
    logs: [...state.logs],
    winnerSeatIndices: [...state.winnerSeatIndices],
  };
}

function pushLog(state: TalismanState, seatIndex: number, kind: TalismanEventLog['kind'], text: string) {
  state.seq += 1;
  state.logs.push({ id: `t${state.seq}`, seatIndex, kind, text });
  if (state.logs.length > MAX_LOGS) state.logs = state.logs.slice(-MAX_LOGS);
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function fullDeck(): SpellId[] {
  return SPELL_IDS.flatMap((id) => Array.from({ length: spellCopies(id) }, () => id));
}

const idxOfSeat = (state: TalismanState, seatIndex: number) => state.players.findIndex((p) => p.seatIndex === seatIndex);
const prevIdx = (state: TalismanState, i: number) => (i - 1 + state.players.length) % state.players.length;
const nextIdx = (state: TalismanState, i: number) => (i + 1) % state.players.length;

/** Player indices a talisman hits (other players only). */
function targetsOf(state: TalismanState, casterIdx: number, spell: SpellId): number[] {
  const others = state.players.map((_, i) => i).filter((i) => i !== casterIdx);
  switch (spell) {
    case 1:
    case 2:
      return others;
    case 5:
      return [...new Set([prevIdx(state, casterIdx), nextIdx(state, casterIdx)])];
    case 6:
      return [prevIdx(state, casterIdx)];
    case 7:
      return [nextIdx(state, casterIdx)];
    default:
      return [];
  }
}

function newSlot(state: TalismanState, spell: SpellId): RackSlot {
  state.slotSeq += 1;
  return { id: `s${state.slotSeq}`, spell, known: false, ruled: [] };
}

/** Shuffle, remove face up (2–3 players), set 4 aside, deal 5 each. */
function dealRound(state: TalismanState, startIdx: number, rng: () => number) {
  const deck = shuffle(fullDeck(), rng);
  state.removed = deck.splice(0, removedCount(state.players.length));
  state.secret = deck.splice(0, SECRET_COUNT);
  for (const p of state.players) {
    p.hp = MAX_HP;
    p.rack = deck.splice(0, RACK_SIZE).map((s) => newSlot(state, s));
  }
  state.deck = deck;
  state.deckCount = deck.length;
  state.secretCount = state.secret.length;
  state.discard = [];
  state.currentTurnIdx = startIdx;
  state.turnCasts = 0;
  state.minNext = 1;
  state.lastCast = null;
}

function refill(state: TalismanState, p: TalismanPlayerState) {
  for (let i = 0; i < p.rack.length; i++) {
    if (p.rack[i] || state.deck.length === 0) continue;
    p.rack[i] = newSlot(state, state.deck.pop()!);
  }
  state.deckCount = state.deck.length;
}

function rackSpells(p: TalismanPlayerState): SpellId[] {
  return p.rack.filter((s): s is RackSlot => Boolean(s)).map((s) => s.spell as SpellId);
}

function endTurn(state: TalismanState) {
  refill(state, state.players[state.currentTurnIdx]);
  state.currentTurnIdx = nextIdx(state, state.currentTurnIdx);
  state.turnCasts = 0;
  state.minNext = 1;
  state.turnCount += 1;
}

function endRound(state: TalismanState, kind: RoundEndKind, endedByIdx: number, rng: () => number) {
  const ender = state.players[endedByIdx];
  const points: Record<number, number> = {};
  for (const p of state.players) {
    let pts = 0;
    if (kind === 'backfire') pts = p.hp > 0 ? SURVIVE_POINTS : 0;
    else if (p === ender) pts = FINISH_POINTS;
    else if (kind === 'ko') pts = p.hp > 0 ? SURVIVE_POINTS : 0;
    points[p.seatIndex] = pts;
    p.score += pts;
  }
  if (kind !== 'backfire') ender.finishes += 1;

  state.lastRound = {
    seq: state.seq + 1,
    round: state.round,
    kind,
    endedBy: ender.seatIndex,
    finisher: kind === 'backfire' ? null : ender.seatIndex,
    points,
    secret: [...state.secret],
    racks: Object.fromEntries(state.players.map((p) => [p.seatIndex, rackSpells(p)])),
    atTurn: state.turnCount,
  };
  const how =
    kind === 'ko'
      ? `${ender.nickname} 收官 +${FINISH_POINTS}，其他站着的各 +${SURVIVE_POINTS}`
      : kind === 'empty'
        ? `${ender.nickname} 打空符架收官 +${FINISH_POINTS}，其他人不得分`
        : `${ender.nickname} 念错倒下，其他站着的各 +${SURVIVE_POINTS}`;
  pushLog(state, ender.seatIndex, 'round', `第 ${state.round} 小局结束：${how}`);

  const top = Math.max(...state.players.map((p) => p.score));
  if (top >= state.targetScore) {
    const leaders = state.players.filter((p) => p.score === top);
    const bestHp = Math.max(...leaders.map((p) => p.hp));
    const winners = leaders.filter((p) => p.hp === bestHp);
    state.winnerSeatIndices = winners.map((p) => p.seatIndex);
    state.phase = 'finished';
    state.turnCount += 1;
    pushLog(state, winners[0].seatIndex, 'finish', `${winners.map((p) => p.nickname).join('、')} 先到 ${state.targetScore} 分，赢下这一局！`);
    return;
  }
  state.round += 1;
  state.turnCount += 1;
  dealRound(state, nextIdx(state, endedByIdx), rng);
  pushLog(state, state.players[state.currentTurnIdx].seatIndex, 'round', `第 ${state.round} 小局开始，${state.players[state.currentTurnIdx].nickname} 先念`);
}

function heal(p: TalismanPlayerState, amount: number): number {
  const before = p.hp;
  p.hp = Math.min(MAX_HP, p.hp + amount);
  return p.hp - before;
}

function damage(p: TalismanPlayerState, amount: number): number {
  const before = p.hp;
  p.hp = Math.max(0, p.hp - amount);
  return p.hp - before;
}

/* ------------------------------------------------------------------ */
/* Applying a cast                                                     */
/* ------------------------------------------------------------------ */

function applyCast(state: TalismanState, spell: SpellId, rng: () => number) {
  const ci = state.currentTurnIdx;
  const me = state.players[ci];
  // Prefer a slot the caster already knows holds this talisman.
  const slots = me.rack.map((s, i) => ({ s, i })).filter((x) => x.s && x.s.spell === spell);
  const pick = slots.find((x) => x.s!.known) ?? slots[0];
  const def = SPELLS[spell];
  const deltas: Record<number, number> = {};
  const add = (p: TalismanPlayerState, d: number) => {
    if (d) deltas[p.seatIndex] = (deltas[p.seatIndex] ?? 0) + d;
  };
  state.seq += 1;

  if (!pick) {
    // Everyone now knows none of the caster's current talismans is this one.
    for (const s of me.rack) if (s && !s.ruled.includes(spell)) s.ruled.push(spell);
    const loss = def.failLoss;
    add(me, damage(me, loss));
    me.misses += 1;
    state.lastCast = { seq: state.seq, seatIndex: me.seatIndex, spell, success: false, deltas };
    pushLog(state, me.seatIndex, 'miss', `${me.nickname} 念 ${spell} ${def.name}，架上没有，反噬 −${loss}`);
    if (me.hp <= 0) endRound(state, 'backfire', ci, rng);
    else endTurn(state);
    return;
  }

  me.rack[pick.i] = null;
  state.discard.push(spell);
  me.casts += 1;
  let roll: number | undefined;
  let peekSlot: number | undefined;
  const targets = targetsOf(state, ci, spell).map((i) => state.players[i]);
  switch (spell) {
    case 1:
      roll = 1 + Math.floor(rng() * 3);
      for (const t of targets) add(t, damage(t, roll));
      break;
    case 2:
      for (const t of targets) add(t, damage(t, 1));
      add(me, heal(me, 1));
      break;
    case 3:
      add(me, heal(me, 2));
      break;
    case 4: {
      const unseen = me.rack.map((s, i) => ({ s, i })).filter((x) => x.s && !x.s.known);
      if (unseen.length) {
        const chosen = unseen[Math.floor(rng() * unseen.length)];
        chosen.s!.known = true;
        peekSlot = chosen.i;
      }
      break;
    }
    case 5:
    case 6:
    case 7:
      for (const t of targets) add(t, damage(t, 1));
      break;
    case 8:
      add(me, heal(me, 1));
      break;
  }
  state.lastCast = { seq: state.seq, seatIndex: me.seatIndex, spell, success: true, roll, deltas, peekSlot };

  const hits = Object.entries(deltas)
    .filter(([seat, d]) => Number(seat) !== me.seatIndex && d < 0)
    .map(([seat, d]) => `${state.players[idxOfSeat(state, Number(seat))].nickname} ${d}`);
  const selfHeal = deltas[me.seatIndex];
  const parts = [
    roll ? `掷出 ${roll}` : '',
    hits.length ? hits.join('、') : '',
    selfHeal ? `自己 +${selfHeal}` : '',
    spell === 4 ? (peekSlot !== undefined ? '偷看了自己一张符' : '架上的符都看过了') : '',
  ].filter(Boolean);
  pushLog(state, me.seatIndex, 'cast', `${me.nickname} 念出 ${spell} ${def.name}${parts.length ? `：${parts.join('，')}` : ''}`);

  if (state.players.some((p) => p.hp <= 0)) {
    endRound(state, 'ko', ci, rng);
    return;
  }
  if (me.rack.every((s) => !s)) {
    endRound(state, 'empty', ci, rng);
    return;
  }
  state.turnCasts += 1;
  state.minNext = spell;
}

/* ------------------------------------------------------------------ */
/* What a player can know                                              */
/* ------------------------------------------------------------------ */

/**
 * Counting from one player's point of view: for each talisman, how many copies could be
 * among their unknown slots, the draw pile and the set-aside four.
 */
export function unknownCounts(view: TalismanState, seatIndex: number): Record<SpellId, number> {
  const counts = Object.fromEntries(SPELL_IDS.map((id) => [id, spellCopies(id)])) as Record<SpellId, number>;
  const seen: SpellId[] = [...view.removed, ...view.discard];
  for (const p of view.players) {
    for (const s of p.rack) {
      if (!s) continue;
      if (p.seatIndex === seatIndex ? s.known : true) seen.push(s.spell as SpellId);
    }
  }
  for (const id of seen) if (id) counts[id] = Math.max(0, counts[id] - 1);
  return counts;
}

/** P(at least one copy among h unknown slots) when k of M unknown talismans are this kind. */
function atLeastOne(k: number, M: number, h: number): number {
  if (k <= 0 || h <= 0) return 0;
  if (M - k < h) return 1;
  let none = 1;
  for (let i = 0; i < h; i++) none *= (M - k - i) / (M - i);
  return 1 - none;
}

/** Chance the player holds each talisman, from what they can see (their own projection). */
export function holdChances(view: TalismanState, seatIndex: number): Record<SpellId, number> {
  const me = view.players[idxOfSeat(view, seatIndex)];
  const counts = unknownCounts(view, seatIndex);
  const unknown = me.rack.filter((s): s is RackSlot => Boolean(s && !s.known));
  const M = SPELL_IDS.reduce((sum, id) => sum + counts[id], 0);
  const known = new Set(me.rack.filter((s) => s?.known).map((s) => s!.spell));
  return Object.fromEntries(
    SPELL_IDS.map((id) => {
      if (known.has(id)) return [id, 1];
      // Slots already ruled out for this talisman can't hold it (approximation: treat them as removed).
      const open = unknown.filter((s) => !s.ruled.includes(id)).length;
      return [id, atLeastOne(counts[id], M - (unknown.length - open), open)];
    }),
  ) as Record<SpellId, number>;
}

/* ------------------------------------------------------------------ */
/* Bots                                                                */
/* ------------------------------------------------------------------ */

/** Chance a 1–3 roll knocks out a player with this much HP. */
const thunderKill = (hp: number) => Math.max(0, Math.min(1, (4 - hp) / 3));
const thunderDamage = (hp: number) => [1, 2, 3].reduce((s, r) => s + Math.min(r, hp), 0) / 3;

interface Weights {
  dmg: number;
  kill: number;
  win: number;
  feed: number;
}

/** Worth of a successful cast, in rough "points". */
function castValue(view: TalismanState, meIdx: number, spell: SpellId, w: Weights, careful: boolean): number {
  const me = view.players[meIdx];
  const targets = targetsOf(view, meIdx, spell).map((i) => ({ i, p: view.players[i] }));
  let dmg = 0;
  let noKill = 1;
  for (const { p } of targets) {
    if (spell === 1) {
      dmg += thunderDamage(p.hp);
      noKill *= 1 - thunderKill(p.hp);
    } else {
      dmg += Math.min(1, p.hp);
      if (p.hp <= 1) noKill = 0;
    }
  }
  const killChance = 1 - noKill;
  const healAmt = spell === 2 ? 1 : spell === 3 ? 2 : spell === 8 ? 1 : 0;
  const effHeal = Math.min(healAmt, MAX_HP - me.hp);
  const healW = me.hp <= 2 ? 1.3 : me.hp <= 4 ? 0.9 : 0.45;
  const unseen = me.rack.filter((s) => s && !s.known).length;
  const peek = spell === 4 ? (unseen >= 2 ? 0.5 : unseen === 1 ? 0.25 : 0) : 0;
  const lastOne = me.rack.filter(Boolean).length === 1;

  let v = w.dmg * dmg + effHeal * healW + peek + 0.1;
  const finishChance = lastOne ? 1 : killChance;
  v += w.kill * finishChance;

  if (careful) {
    // Does this finish win the match, or hand it to someone on 7?
    const myAfter = me.score + FINISH_POINTS;
    const others = view.players.filter((_, i) => i !== meIdx);
    const oppAfter = Math.max(...others.map((p) => p.score + (lastOne ? 0 : SURVIVE_POINTS)));
    if (myAfter >= view.targetScore && myAfter > oppAfter) v += w.win * finishChance;
    if (!lastOne && oppAfter >= view.targetScore && oppAfter >= myAfter) v -= w.win * 0.8 * killChance;
    // Leaving someone on 1 HP for the next player to finish.
    const n1 = nextIdx(view, meIdx);
    const nextRack = view.players[n1].rack.filter(Boolean).map((s) => s!.spell as SpellId);
    for (const { i, p } of targets) {
      const after = p.hp - (spell === 1 ? 2 : 1);
      if (after !== 1 || i === n1) continue;
      const reach = nextRack.some((s) => targetsOf(view, n1, s).includes(i));
      if (reach) v -= w.feed;
    }
  }
  return v;
}

function failCost(me: TalismanPlayerState, spell: SpellId): number {
  const loss = SPELLS[spell].failLoss;
  if (me.hp - loss <= 0) return 8;
  return loss * (me.hp - loss <= 2 ? 1.7 : 1);
}

/** Hard presses on more often: lower hit-chance floor and any positive expected value (tuned in self-play). */
const HARD_FLOOR = -0.3;
const HARD_EV = 0;

function chooseBot(state: TalismanState, seatIndex: number, rng: () => number, level: BotLevel): TalismanAction {
  const view = talismanEngine.projectStateForViewer(state, seatIndex);
  const meIdx = idxOfSeat(view, seatIndex);
  const me = view.players[meIdx];
  const chances = holdChances(view, seatIndex);
  const options = SPELL_IDS.filter((id) => id >= view.minNext);
  const first = view.turnCasts === 0;

  if (level === 'easy') {
    const counts = unknownCounts(view, seatIndex);
    const scored = options.map((id) => {
      const rough = chances[id] === 1 ? 1 : counts[id] / (counts[id] + 2);
      return { id, s: rough + rng() * 0.9 };
    });
    scored.sort((a, b) => b.s - a.s);
    if (!first && (rng() < 0.22 || chances[scored[0].id] === 0)) return { type: 'stop' };
    return { type: 'cast', spell: scored[0].id };
  }

  const hard = level === 'hard';
  const w: Weights = hard ? { dmg: 0.7, kill: 2.6, win: 2.5, feed: 0.5 } : { dmg: 0.6, kill: 2.2, win: 0, feed: 0 };
  const evs = options.map((id) => {
    const p = chances[id];
    const ev = p * castValue(view, meIdx, id, w, hard) - (1 - p) * failCost(me, id);
    return { id, p, ev };
  });
  evs.sort((a, b) => b.ev - a.ev || a.id - b.id);

  if (first) return { type: 'cast', spell: evs[0].id };
  const floor = (me.hp >= 5 ? 0.5 : me.hp >= 3 ? 0.63 : 0.8) + (hard ? HARD_FLOOR : 0);
  const best = evs.find((e) => e.p >= floor && e.ev > (hard ? HARD_EV : 0.15));
  return best ? { type: 'cast', spell: best.id } : { type: 'stop' };
}

/* ------------------------------------------------------------------ */
/* Engine                                                              */
/* ------------------------------------------------------------------ */

function rankPlayers(state: TalismanState): TalismanPlayerState[] {
  const win = new Set(state.winnerSeatIndices);
  return [...state.players].sort(
    (a, b) => Number(win.has(b.seatIndex)) - Number(win.has(a.seatIndex)) || b.score - a.score || b.hp - a.hp,
  );
}

export const talismanEngine: GameEngine<TalismanState, TalismanAction, TalismanConfig> = {
  gameType: 'talisman',
  supportsBotLevels: true,

  getDefaultConfig: getDefaultTalismanConfig,
  normalizeConfig: normalizeTalismanConfig,

  createInitialState(seats: RoomSeat[], config: TalismanConfig, rng: () => number = Math.random): TalismanState {
    const players: TalismanPlayerState[] = seats.map((seat) => ({
      seatIndex: seat.seatIndex,
      userId: seat.userId,
      nickname: seat.nickname,
      avatarId: seat.avatarId,
      isBot: seat.isBot,
      hp: MAX_HP,
      score: 0,
      rack: [],
      casts: 0,
      misses: 0,
      finishes: 0,
    }));
    const state: TalismanState = {
      config: normalizeTalismanConfig(config),
      players,
      currentTurnIdx: 0,
      phase: 'cast',
      round: 1,
      turnCasts: 0,
      minNext: 1,
      turnCount: 1,
      deck: [],
      deckCount: 0,
      secret: [],
      secretCount: 0,
      removed: [],
      discard: [],
      targetScore: TARGET_SCORE,
      lastCast: null,
      lastRound: null,
      winnerSeatIndices: [],
      logs: [],
      slotSeq: 0,
      seq: 0,
      startedAt: Date.now(),
    };
    dealRound(state, Math.floor(rng() * players.length), rng);
    pushLog(state, players[state.currentTurnIdx].seatIndex, 'round', `开局！随机抽到 ${players[state.currentTurnIdx].nickname} 先念`);
    return state;
  },

  getLegalActions(state: TalismanState, seatIndex: number): TalismanAction[] {
    if (state.phase !== 'cast') return [];
    if (state.players[state.currentTurnIdx]?.seatIndex !== seatIndex) return [];
    const casts: TalismanAction[] = SPELL_IDS.filter((id) => id >= state.minNext).map((spell) => ({ type: 'cast', spell }));
    return state.turnCasts > 0 ? [...casts, { type: 'stop' }] : casts;
  },

  applyAction(state: TalismanState, seatIndex: number, action: TalismanAction, rng: () => number = Math.random) {
    if (state.phase !== 'cast') throw new Error('对局已结束');
    if (state.players[state.currentTurnIdx]?.seatIndex !== seatIndex) throw new Error('还没轮到你');
    const next = clone(state);
    if (action.type === 'stop') {
      if (next.turnCasts === 0) throw new Error('每回合至少要念一次');
      const me = next.players[next.currentTurnIdx];
      pushLog(next, me.seatIndex, 'stop', `${me.nickname} 收手`);
      endTurn(next);
    } else if (action.type === 'cast') {
      const spell = action.spell;
      if (!spell || !SPELL_IDS.includes(spell)) throw new Error('没有这道符');
      if (spell < next.minNext) throw new Error(`这回合只能念 ${next.minNext} 号或更大的符`);
      applyCast(next, spell, rng);
    } else {
      throw new Error('无效操作');
    }
    return { state: next, finished: next.phase === 'finished' };
  },

  chooseBotAction(state: TalismanState, seatIndex: number, rng: () => number = Math.random, level: BotLevel = 'normal') {
    if (talismanEngine.getLegalActions(state, seatIndex).length === 0) return null;
    return chooseBot(state, seatIndex, rng, level);
  },

  getCurrentTurnSeat(state: TalismanState): number | null {
    return state.phase === 'cast' ? state.players[state.currentTurnIdx].seatIndex : null;
  },

  /**
   * Hidden information: your own unknown talismans, the draw pile and the set-aside four.
   * Spectators see every rack. The 照架 marks are private to their owner.
   */
  projectStateForViewer(state: TalismanState, viewerSeatIndex: number | null): TalismanState {
    const spectator = viewerSeatIndex === null || !state.players.some((p) => p.seatIndex === viewerSeatIndex);
    const finished = state.phase === 'finished';
    return {
      ...state,
      deck: [],
      secret: finished ? state.secret : [],
      players: state.players.map((p) => {
        if (spectator || finished) return p;
        if (p.seatIndex === viewerSeatIndex) {
          return { ...p, rack: p.rack.map((s) => (s ? { ...s, spell: s.known ? s.spell : 0 } : null)) };
        }
        return { ...p, rack: p.rack.map((s) => (s ? { ...s, known: false } : null)) };
      }),
    };
  },

  extractMatchResult(state: TalismanState) {
    const ranked = rankPlayers(state);
    const participants: MatchParticipantResult[] = ranked.map((p, idx) => ({
      seatIndex: p.seatIndex,
      userId: p.userId,
      nickname: p.nickname,
      avatarId: p.avatarId,
      isBot: p.isBot,
      rank: idx + 1,
      score: p.score,
      stats: { score: p.score, casts: p.casts, misses: p.misses, finishes: p.finishes },
    }));
    return { winnerSeatIndex: ranked[0].seatIndex, participants };
  },
};
