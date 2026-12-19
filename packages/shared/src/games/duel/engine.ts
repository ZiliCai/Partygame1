import type { GameEngine } from '../../engine/types.js';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import { duelBot } from './bot.js';
import {
  DUEL_BOT_DESCRIPTIONS,
  DUEL_CARDS,
  DUEL_CARD_BY_ID,
  DUEL_PYRAMID_TEMPLATES,
  DUEL_SCIENCE_META,
  DUEL_TOKENS,
  DUEL_TOKEN_BY_ID,
  DUEL_WONDERS,
  DUEL_WONDER_BY_ID,
} from './cards.js';
import {
  duelCardCost,
  duelComputeScoreBreakdown,
  duelCountSciencePairsTarget,
  duelDiscardGold,
  duelLegalActions,
  duelScienceSymbols,
  duelTotalWondersBuilt,
  duelWonderCost,
} from './rules.js';
import type {
  DuelAction,
  DuelConfig,
  DuelEvent,
  DuelPlayerState,
  DuelPyramidNode,
  DuelState,
  DuelView,
  DuelWinReason,
} from './types.js';

const DUEL_EVENTS_MAX = 48;
const DUEL_LOG_MAX = 36;

interface InternalDuelState extends DuelState {
  extraTurnAfterPending?: boolean;
}

function shuffle<T>(arr: readonly T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pushEvent(s: InternalDuelState, ev: DuelEvent) {
  s.events.push(ev);
  if (s.events.length > DUEL_EVENTS_MAX) {
    s.events.splice(0, s.events.length - DUEL_EVENTS_MAX);
  }
}

function pushLog(s: InternalDuelState, line: string) {
  s.log.push(line);
  if (s.log.length > DUEL_LOG_MAX) {
    s.log.splice(0, s.log.length - DUEL_LOG_MAX);
  }
}

export function normalizeDuelConfig(raw: unknown): DuelConfig {
  const cfg = raw && typeof raw === 'object' ? (raw as Partial<DuelConfig>) : {};
  return {
    wonderDraft: cfg.wonderDraft === 'random' ? 'random' : 'snake',
  };
}

function buildPyramid(age: 1 | 2 | 3, deck: string[]): DuelPyramidNode[] {
  const tpl = DUEL_PYRAMID_TEMPLATES[age];
  return tpl.map((node, idx) => ({
    slot: node.slot,
    row: node.row,
    col: node.col,
    faceUp: node.faceUp,
    taken: false,
    coveredBy: [...node.coveredBy],
    cardId: deck[idx] ?? null,
  }));
}

function syncPlayerStats(s: InternalDuelState) {
  for (const p of s.players) {
    const bd = duelComputeScoreBreakdown(s, p.seatIndex);
    const syms = duelScienceSymbols(p);
    let shields = 0;
    for (const id of p.builtCards) shields += DUEL_CARD_BY_ID.get(id)?.shields ?? 0;
    for (const w of p.wonders) if (w.built) shields += DUEL_WONDER_BY_ID.get(w.id)?.shields ?? 0;

    p.stats = {
      vp: bd.total,
      cardsBuilt: p.builtCards.length,
      wondersBuilt: p.wonders.filter((w) => w.built).length,
      shields,
      scienceSymbols: syms.length,
      tokens: p.tokens.length,
      coins: p.coins,
    };
  }
}

function finishGame(s: InternalDuelState, winners: number[], reason: DuelWinReason) {
  syncPlayerStats(s);
  s.phase = 'finished';
  s.pending = null;
  s.extraTurnAfterPending = false;
  s.lastWinnerReason = reason;
  s.winners = [...winners];
  s.seq += 1;
  pushEvent(s, { seq: s.seq, age: s.age, kind: 'game_end', winners: [...winners], reason });

  const names = winners
    .map((seat) => s.players.find((p) => p.seatIndex === seat)?.nickname ?? '')
    .filter(Boolean)
    .join('、');
  const label =
    reason === 'military'
      ? '军势直抵敌城，取得军事压倒胜！'
      : reason === 'science'
        ? '集齐六种科研印记，达成科技圣殿胜！'
        : '三纪元终局计分完成，以总积分获胜！';
  pushLog(s, `${names} ${label}`);
}

function applyShieldsAndCheckMilitary(
  s: InternalDuelState,
  seat: number,
  shields: number,
  actorName: string,
): boolean {
  if (shields <= 0) return false;
  const opp = s.players.find((p) => p.seatIndex !== seat)!;
  if (seat === 0) s.milPos = Math.min(9, s.milPos + shields);
  else s.milPos = Math.max(-9, s.milPos - shields);

  // Military loot thresholds
  if (s.milPos >= 3 && !s.lootClaimed.s1_3) {
    s.lootClaimed.s1_3 = true;
    const lost = Math.min(2, opp.coins);
    opp.coins -= lost;
    if (lost > 0) {
      s.seq += 1;
      pushEvent(s, { seq: s.seq, age: s.age, kind: 'loot', victim: opp.seatIndex, coinsLost: lost });
      pushLog(s, `${actorName} 军势越过 3 格防线，${opp.nickname} 缴付战备掠夺 ${lost} 金`);
    }
  }
  if (s.milPos >= 6 && !s.lootClaimed.s1_6) {
    s.lootClaimed.s1_6 = true;
    const lost = Math.min(5, opp.coins);
    opp.coins -= lost;
    if (lost > 0) {
      s.seq += 1;
      pushEvent(s, { seq: s.seq, age: s.age, kind: 'loot', victim: opp.seatIndex, coinsLost: lost });
      pushLog(s, `${actorName} 军势逼近第 6 格要塞，${opp.nickname} 损失 ${lost} 金`);
    }
  }
  if (s.milPos <= -3 && !s.lootClaimed.s0_3) {
    s.lootClaimed.s0_3 = true;
    const lost = Math.min(2, opp.coins);
    opp.coins -= lost;
    if (lost > 0) {
      s.seq += 1;
      pushEvent(s, { seq: s.seq, age: s.age, kind: 'loot', victim: opp.seatIndex, coinsLost: lost });
      pushLog(s, `${actorName} 军势越过 3 格防线，${opp.nickname} 缴付战备掠夺 ${lost} 金`);
    }
  }
  if (s.milPos <= -6 && !s.lootClaimed.s0_6) {
    s.lootClaimed.s0_6 = true;
    const lost = Math.min(5, opp.coins);
    opp.coins -= lost;
    if (lost > 0) {
      s.seq += 1;
      pushEvent(s, { seq: s.seq, age: s.age, kind: 'loot', victim: opp.seatIndex, coinsLost: lost });
      pushLog(s, `${actorName} 军势逼近第 6 格要塞，${opp.nickname} 损失 ${lost} 金`);
    }
  }

  if (Math.abs(s.milPos) >= 9) {
    finishGame(s, [seat], 'military');
    return true;
  }
  return false;
}

function uncoverPyramid(s: InternalDuelState) {
  for (const node of s.pyramid) {
    if (!node.taken && !node.faceUp && node.coveredBy.every((b) => s.pyramid[b].taken)) {
      node.faceUp = true;
    }
  }
}

function advanceAfterPlay(s: InternalDuelState, lastSeat: number, extraTurn: boolean) {
  if (s.phase === 'finished') return;

  const allTaken = s.pyramid.every((n) => n.taken);
  if (allTaken) {
    if (s.age === 3) {
      const scores = s.players.map((p) => ({
        seat: p.seatIndex,
        bd: duelComputeScoreBreakdown(s, p.seatIndex),
        coins: p.coins,
      }));
      scores.sort((a, b) => {
        if (b.bd.total !== a.bd.total) return b.bd.total - a.bd.total;
        if (b.bd.civic !== a.bd.civic) return b.bd.civic - a.bd.civic;
        if (b.coins !== a.coins) return b.coins - a.coins;
        return a.seat - b.seat;
      });
      const top = scores[0];
      const winners = scores
        .filter((x) => x.bd.total === top.bd.total && x.bd.civic === top.bd.civic)
        .map((x) => x.seat);
      finishGame(s, winners, 'civilian');
      return;
    }

    const nextAge = (s.age + 1) as 2 | 3;
    s.age = nextAge;
    const deck = nextAge === 2 ? s.ageDecks.age2 : s.ageDecks.age3;
    s.pyramid = buildPyramid(nextAge, deck);
    s.seq += 1;
    pushEvent(s, { seq: s.seq, age: nextAge, kind: 'age_start' });

    // Weaker military picks who goes first; tied at 0 goes to whoever just ended the previous Age.
    const chooser = s.milPos > 0 ? 1 : s.milPos < 0 ? 0 : lastSeat;
    s.phase = 'choose_starter';
    s.currentSeat = chooser;
    s.extraTurnAfterPending = false;
    const chooserName = s.players.find((p) => p.seatIndex === chooser)?.nickname ?? '';
    pushLog(
      s,
      `第 ${nextAge === 2 ? 'II' : 'III'} 纪元开启！由 ${chooserName} 指定本纪元先手`,
    );
    syncPlayerStats(s);
    return;
  }

  s.phase = 'play';
  s.currentSeat = extraTurn ? lastSeat : 1 - lastSeat;
  syncPlayerStats(s);
}

function grantBuiltCardEffects(
  s: InternalDuelState,
  actor: DuelPlayerState,
  cardId: string,
  extraTurnOnFinish: boolean,
): boolean {
  const opp = s.players.find((p) => p.seatIndex !== actor.seatIndex)!;
  const def = DUEL_CARD_BY_ID.get(cardId)!;

  // Check pre-build count for science pair trigger
  const prevSymCount = def.science ? duelCountSciencePairsTarget(actor, def.science) : 0;

  actor.builtCards.push(cardId);

  if (def.coinsNow) {
    actor.coins += def.coinsNow;
  }
  if (def.coinsPerColor) {
    const color = def.coinsPerColor.color;
    let cnt = 0;
    for (const id of actor.builtCards) {
      if (DUEL_CARD_BY_ID.get(id)?.color === color) cnt += 1;
    }
    if (def.coinsPerColor.bothPlayers) {
      for (const id of opp.builtCards) {
        if (DUEL_CARD_BY_ID.get(id)?.color === color) cnt += 1;
      }
    }
    actor.coins += cnt * def.coinsPerColor.amount;
  }

  let shields = def.shields ?? 0;
  if (def.color === 'military' && actor.tokens.includes('strategy')) {
    shields += 1;
  }
  if (applyShieldsAndCheckMilitary(s, actor.seatIndex, shields, actor.nickname)) {
    return true;
  }

  if (duelScienceSymbols(actor).length >= 6) {
    finishGame(s, [actor.seatIndex], 'science');
    return true;
  }

  // Forming a matching science pair awards a Progress Seal from the public pool
  if (def.science && prevSymCount === 1 && s.publicTokens.length > 0) {
    s.phase = 'pick_token';
    s.pending = { kind: 'pick_token', fromReserve: false, choices: [...s.publicTokens] };
    s.extraTurnAfterPending = extraTurnOnFinish;
    s.currentSeat = actor.seatIndex;
    const symName = DUEL_SCIENCE_META[def.science].name;
    pushLog(s, `${actor.nickname} 集齐一对「${symName}」，请任选 1 枚公开发展印记`);
    syncPlayerStats(s);
    return true;
  }

  return false;
}

function applyTokenEffect(s: InternalDuelState, actor: DuelPlayerState, tokenId: string): boolean {
  actor.tokens.push(tokenId);
  const def = DUEL_TOKEN_BY_ID.get(tokenId);
  if (tokenId === 'agriculture') {
    actor.coins += 6;
  }
  s.seq += 1;
  pushEvent(s, { seq: s.seq, age: s.age, kind: 'token', seat: actor.seatIndex, tokenId });
  pushLog(s, `${actor.nickname} 获得发展印记「${def?.name ?? tokenId}」（${def?.desc ?? ''}）`);

  if (duelScienceSymbols(actor).length >= 6) {
    finishGame(s, [actor.seatIndex], 'science');
    return true;
  }
  return false;
}

export function createDuel(
  seats: RoomSeat[],
  rawConfig: unknown,
  rng: () => number,
): InternalDuelState {
  if (seats.length !== 2) {
    throw new Error('《七大奇迹：对决》为 2 人专属对决游戏');
  }
  const config = normalizeDuelConfig(rawConfig);
  const age1 = shuffle(DUEL_CARDS.filter((c) => c.age === 1).map((c) => c.id), rng).slice(0, 20);
  const age2 = shuffle(DUEL_CARDS.filter((c) => c.age === 2).map((c) => c.id), rng).slice(0, 20);
  const age3 = shuffle(DUEL_CARDS.filter((c) => c.age === 3).map((c) => c.id), rng).slice(0, 20);

  const shuffledWonders = shuffle(DUEL_WONDERS.map((w) => w.id), rng).slice(0, 8);
  const shuffledTokens = shuffle(DUEL_TOKENS.map((t) => t.id), rng);
  const publicTokens = shuffledTokens.slice(0, 5);
  const reserveTokens = shuffledTokens.slice(5, 8);

  const players: DuelPlayerState[] = seats
    .slice()
    .sort((a, b) => a.seatIndex - b.seatIndex)
    .map((seat) => ({
      seatIndex: seat.seatIndex,
      userId: seat.userId,
      nickname: seat.nickname,
      avatarId: seat.avatarId,
      isBot: seat.isBot,
      coins: 7,
      builtCards: [],
      wonders: [],
      tokens: [],
      stats: {
        vp: 2,
        cardsBuilt: 0,
        wondersBuilt: 0,
        shields: 0,
        scienceSymbols: 0,
        tokens: 0,
        coins: 7,
      },
    }));

  const state: InternalDuelState = {
    phase: config.wonderDraft === 'random' ? 'play' : 'wonder_draft',
    config,
    age: 1,
    turnCount: 0,
    seq: 0,
    currentSeat: 0,
    draftWave: 1,
    draftPool: config.wonderDraft === 'random' ? [] : shuffledWonders.slice(0, 4),
    draftStep: 0,
    milPos: 0,
    lootClaimed: { s0_3: false, s0_6: false, s1_3: false, s1_6: false },
    pyramid: buildPyramid(1, age1),
    publicTokens,
    reserveTokens,
    discardPile: [],
    ageDecks: { age1, age2, age3 },
    pending: null,
    lastWinnerReason: null,
    winners: [],
    events: [{ seq: 0, age: 1, kind: 'age_start' }],
    log: [
      config.wonderDraft === 'random'
        ? '双城立城完毕！各配 4 座随机奇观，第 I 纪元揭幕。'
        : '双城立城！先进行两轮蛇形轮抽奇观，随后进入第 I 纪元。',
    ],
    players,
    extraTurnAfterPending: false,
  };

  if (config.wonderDraft === 'random') {
    state.players[0].wonders = shuffledWonders
      .slice(0, 4)
      .map((id) => ({ id, built: false, retired: false }));
    state.players[1].wonders = shuffledWonders
      .slice(4, 8)
      .map((id) => ({ id, built: false, retired: false }));
    // Stash remaining 4 wonders isn't needed anymore
    state.draftPool = [];
  } else {
    // Store second wave pool temporarily in reserve? No, put wave2 in draftPool on transition using deterministic seed?
    // Store both wave pools cleanly: wave1 = shuffledWonders[0..3], wave2 hidden or wait: DuelState doesn't forbid keeping wonderWave2?
    // Even simpler: pre-assign shuffledWonders[4..7] in state.ageDecks? No, add internal `_wave2Wonders` field OR just keep `reserve` separate!
    (state as InternalDuelState & { _wave2Wonders?: string[] })._wave2Wonders = shuffledWonders.slice(4, 8);
  }

  syncPlayerStats(state);
  return state;
}

export function applyDuel(
  state: DuelState,
  seat: number,
  action: DuelAction,
): InternalDuelState {
  if (state.phase === 'finished') throw new Error('对局已经结束');
  if (seat !== state.currentSeat) {
    const cur = state.players.find((p) => p.seatIndex === state.currentSeat);
    throw new Error(`现在轮到 ${cur?.nickname ?? ''} 行动`);
  }

  const prevExt = state as InternalDuelState & { _wave2Wonders?: string[] };
  const s: InternalDuelState & { _wave2Wonders?: string[] } = {
    ...prevExt,
    draftPool: [...prevExt.draftPool],
    lootClaimed: { ...prevExt.lootClaimed },
    pyramid: prevExt.pyramid.map((n) => ({ ...n, coveredBy: [...n.coveredBy] })),
    publicTokens: [...prevExt.publicTokens],
    reserveTokens: [...prevExt.reserveTokens],
    discardPile: [...prevExt.discardPile],
    ageDecks: {
      age1: [...prevExt.ageDecks.age1],
      age2: [...prevExt.ageDecks.age2],
      age3: [...prevExt.ageDecks.age3],
    },
    pending: prevExt.pending
      ? ({ ...prevExt.pending, choices: [...prevExt.pending.choices] } as typeof prevExt.pending)
      : null,
    winners: [...prevExt.winners],
    events: prevExt.events.map((e) => ({ ...e })),
    log: [...prevExt.log],
    players: prevExt.players.map((p) => ({
      ...p,
      builtCards: [...p.builtCards],
      wonders: p.wonders.map((w) => ({ ...w })),
      tokens: [...p.tokens],
      stats: { ...p.stats },
    })),
    _wave2Wonders: prevExt._wave2Wonders ? [...prevExt._wave2Wonders] : undefined,
  };

  const actor = s.players.find((p) => p.seatIndex === seat)!;
  const opp = s.players.find((p) => p.seatIndex !== seat)!;

  if (s.phase === 'wonder_draft') {
    if (action?.type !== 'draft_wonder') throw new Error('当前正在轮抽奇观，请挑选一座奇观');
    const idx = s.draftPool.indexOf(action.wonderId);
    if (idx < 0) throw new Error('奇观不在当前候选池中');
    s.draftPool.splice(idx, 1);
    actor.wonders.push({ id: action.wonderId, built: false, retired: false });
    s.turnCount += 1;
    s.seq += 1;
    pushEvent(s, { seq: s.seq, age: 1, kind: 'draft_wonder', seat, wonderId: action.wonderId });
    pushLog(s, `${actor.nickname} 选定了奇观「${DUEL_WONDER_BY_ID.get(action.wonderId)?.name}」`);

    if (s.draftWave === 1) {
      if (s.draftStep === 0) {
        s.draftStep = 1;
        s.currentSeat = 1;
      } else if (s.draftStep === 1) {
        s.draftStep = 2;
        s.currentSeat = 1;
      } else {
        // Give the remaining 4th wonder to seat 0 automatically and start Wave 2
        const leftover = s.draftPool.pop();
        if (leftover) s.players[0].wonders.push({ id: leftover, built: false, retired: false });
        s.draftWave = 2;
        s.draftStep = 0;
        s.draftPool = s._wave2Wonders ?? [];
        delete s._wave2Wonders;
        s.currentSeat = 1;
        pushLog(s, '第二批 4 座奇观进场，由先手顺序反选');
      }
    } else {
      if (s.draftStep === 0) {
        s.draftStep = 1;
        s.currentSeat = 0;
      } else if (s.draftStep === 1) {
        s.draftStep = 2;
        s.currentSeat = 0;
      } else {
        const leftover = s.draftPool.pop();
        if (leftover) s.players[1].wonders.push({ id: leftover, built: false, retired: false });
        s.phase = 'play';
        s.currentSeat = 0;
        pushLog(s, '双方奇观配置完成，第 I 纪元正式开始！');
      }
    }
    syncPlayerStats(s);
    return s;
  }

  if (s.phase === 'choose_starter') {
    if (action?.type !== 'choose_starter' || (action.seat !== 0 && action.seat !== 1)) {
      throw new Error('请指定新纪元的先手玩家');
    }
    s.phase = 'play';
    s.currentSeat = action.seat;
    s.turnCount += 1;
    const starterName = s.players.find((p) => p.seatIndex === action.seat)?.nickname ?? '';
    pushLog(s, `${actor.nickname} 决定由 ${starterName} 率先揭牌`);
    syncPlayerStats(s);
    return s;
  }

  if (s.phase === 'pick_token' && s.pending?.kind === 'pick_token') {
    if (action?.type !== 'pick_token' || !s.pending.choices.includes(action.tokenId)) {
      throw new Error('请选择一枚有效的发展印记');
    }
    if (s.pending.fromReserve) {
      s.reserveTokens = s.reserveTokens.filter((id) => id !== action.tokenId);
    } else {
      s.publicTokens = s.publicTokens.filter((id) => id !== action.tokenId);
    }
    const extra = Boolean(s.extraTurnAfterPending);
    s.pending = null;
    s.extraTurnAfterPending = false;
    s.turnCount += 1;
    if (applyTokenEffect(s, actor, action.tokenId)) return s;
    advanceAfterPlay(s, seat, extra);
    return s;
  }

  if (s.phase === 'pick_destroy' && s.pending?.kind === 'pick_destroy') {
    if (action?.type !== 'destroy_card' || !s.pending.choices.includes(action.cardId)) {
      throw new Error('请选择一张对手对应的建筑予以拆毁');
    }
    const idx = opp.builtCards.indexOf(action.cardId);
    if (idx >= 0) {
      opp.builtCards.splice(idx, 1);
      s.discardPile.push(action.cardId);
    }
    const cName = DUEL_CARD_BY_ID.get(action.cardId)?.name ?? action.cardId;
    s.seq += 1;
    pushEvent(s, { seq: s.seq, age: s.age, kind: 'destroy', seat, targetSeat: opp.seatIndex, cardId: action.cardId });
    pushLog(s, `${actor.nickname} 拆毁了 ${opp.nickname} 的「${cName}」`);

    const extra = Boolean(s.extraTurnAfterPending);
    s.pending = null;
    s.extraTurnAfterPending = false;
    s.turnCount += 1;
    advanceAfterPlay(s, seat, extra);
    return s;
  }

  if (s.phase === 'pick_discard' && s.pending?.kind === 'pick_discard') {
    if (action?.type !== 'build_discard' || !s.pending.choices.includes(action.cardId)) {
      throw new Error('请选择弃牌堆中存在的卡牌进行免费建造');
    }
    const idx = s.discardPile.indexOf(action.cardId);
    if (idx >= 0) s.discardPile.splice(idx, 1);
    const cName = DUEL_CARD_BY_ID.get(action.cardId)?.name ?? action.cardId;
    const extra = Boolean(s.extraTurnAfterPending);
    s.pending = null;
    s.extraTurnAfterPending = false;
    s.turnCount += 1;
    s.seq += 1;
    pushEvent(s, { seq: s.seq, age: s.age, kind: 'build', seat, cardId: action.cardId, paid: 0, extraTurn: extra });
    pushLog(s, `${actor.nickname} 凭白玉纪念堂从弃牌堆免费兴建「${cName}」`);

    if (grantBuiltCardEffects(s, actor, action.cardId, extra)) return s;
    advanceAfterPlay(s, seat, extra);
    return s;
  }

  if (s.phase !== 'play') {
    throw new Error('当前无法进行该操作');
  }

  // Validate exposed pyramid slot
  if (action.type !== 'build' && action.type !== 'discard' && action.type !== 'wonder') {
    throw new Error('无效的牌阵操作');
  }
  const node = s.pyramid[action.slot];
  if (!node || node.taken || !node.cardId) {
    throw new Error('该牌位不可选取');
  }
  if (!node.coveredBy.every((b) => s.pyramid[b].taken)) {
    throw new Error('这张牌仍被上层牌遮挡');
  }

  const cardDef = DUEL_CARD_BY_ID.get(node.cardId);
  if (!cardDef) throw new Error('卡牌不存在');

  if (action.type === 'discard') {
    const gained = duelDiscardGold(actor);
    actor.coins += gained;
    node.taken = true;
    s.discardPile.push(cardDef.id);
    uncoverPyramid(s);

    s.turnCount += 1;
    s.seq += 1;
    pushEvent(s, { seq: s.seq, age: s.age, kind: 'discard', seat, cardId: cardDef.id, gained });
    pushLog(s, `${actor.nickname} 弃置「${cardDef.name}」兑换 +${gained} 金`);
    advanceAfterPlay(s, seat, false);
    return s;
  }

  if (action.type === 'build') {
    const { cost, tradeFee, freeByChain } = duelCardCost(actor, opp, cardDef);
    if (actor.coins < cost) throw new Error(`金币不足，建造需要 ${cost} 金`);
    actor.coins -= cost;
    if (tradeFee > 0 && opp.tokens.includes('economy')) {
      opp.coins += tradeFee;
    }

    node.taken = true;
    uncoverPyramid(s);
    s.turnCount += 1;
    s.seq += 1;
    pushEvent(s, { seq: s.seq, age: s.age, kind: 'build', seat, cardId: cardDef.id, paid: cost });
    pushLog(
      s,
      `${actor.nickname} ${freeByChain ? '免费连锁建造' : `花费 ${cost} 金建造`}「${cardDef.name}」`,
    );

    if (grantBuiltCardEffects(s, actor, cardDef.id, false)) return s;
    advanceAfterPlay(s, seat, false);
    return s;
  }

  // action.type === 'wonder'
  if (duelTotalWondersBuilt(s.players) >= 7) {
    throw new Error('全场 7 座奇观配额已满，无法再筑造新奇观');
  }
  const wonderEntry = actor.wonders.find((w) => w.id === action.wonderId);
  if (!wonderEntry || wonderEntry.built || wonderEntry.retired) {
    throw new Error('所选奇观不可筑造');
  }
  const wDef = DUEL_WONDER_BY_ID.get(action.wonderId)!;
  const { cost, tradeFee } = duelWonderCost(actor, opp, wDef);
  if (actor.coins < cost) throw new Error(`金币不足，筑造奇观需要 ${cost} 金`);

  actor.coins -= cost;
  if (tradeFee > 0 && opp.tokens.includes('economy')) {
    opp.coins += tradeFee;
  }

  wonderEntry.built = true;
  if (duelTotalWondersBuilt(s.players) >= 7) {
    for (const p of s.players) {
      for (const w of p.wonders) {
        if (!w.built) w.retired = true;
      }
    }
  }

  node.taken = true;
  uncoverPyramid(s);

  const extraTurn = Boolean(wDef.playAgain) || actor.tokens.includes('theology');
  if (wDef.coinsNow) actor.coins += wDef.coinsNow;
  if (wDef.oppLoseCoins) opp.coins = Math.max(0, opp.coins - wDef.oppLoseCoins);

  s.turnCount += 1;
  s.seq += 1;
  pushEvent(s, { seq: s.seq, age: s.age, kind: 'wonder', seat, wonderId: wDef.id, paid: cost, extraTurn });
  pushLog(
    s,
    `${actor.nickname} 花费 ${cost} 金动工筑成「${wDef.name}」${extraTurn ? '（获得连续行动）' : ''}`,
  );

  if (wDef.shields && applyShieldsAndCheckMilitary(s, seat, wDef.shields, actor.nickname)) {
    return s;
  }

  if (wDef.drawFromReserve && s.reserveTokens.length > 0) {
    s.phase = 'pick_token';
    s.pending = { kind: 'pick_token', fromReserve: true, choices: [...s.reserveTokens] };
    s.extraTurnAfterPending = extraTurn;
    s.currentSeat = seat;
    syncPlayerStats(s);
    return s;
  }

  if (wDef.destroyColor) {
    const targets = opp.builtCards.filter((id) => DUEL_CARD_BY_ID.get(id)?.color === wDef.destroyColor);
    if (targets.length > 0) {
      s.phase = 'pick_destroy';
      s.pending = { kind: 'pick_destroy', targetSeat: opp.seatIndex, color: wDef.destroyColor, choices: targets };
      s.extraTurnAfterPending = extraTurn;
      s.currentSeat = seat;
      syncPlayerStats(s);
      return s;
    }
  }

  if (wDef.buildFromDiscard && s.discardPile.length > 0) {
    s.phase = 'pick_discard';
    s.pending = { kind: 'pick_discard', choices: [...s.discardPile] };
    s.extraTurnAfterPending = extraTurn;
    s.currentSeat = seat;
    syncPlayerStats(s);
    return s;
  }

  advanceAfterPlay(s, seat, extraTurn);
  return s;
}

export function projectDuel(s: DuelState, viewer: number | null): DuelView {
  // Strip private wave-2 wonders & decks & hidden reserve tokens & face-down pyramid card IDs.
  const canSeeReserveChoices =
    s.phase === 'pick_token' &&
    s.pending?.kind === 'pick_token' &&
    s.pending.fromReserve &&
    viewer === s.currentSeat;

  return {
    phase: s.phase,
    config: { ...s.config },
    age: s.age,
    turnCount: s.turnCount,
    seq: s.seq,
    currentSeat: s.currentSeat,
    draftWave: s.draftWave,
    draftPool: [...s.draftPool],
    draftStep: s.draftStep,
    milPos: s.milPos,
    lootClaimed: { ...s.lootClaimed },
    pyramid: s.pyramid.map((n) => ({
      ...n,
      coveredBy: [...n.coveredBy],
      cardId: n.taken || n.faceUp ? n.cardId : null,
    })),
    publicTokens: [...s.publicTokens],
    reserveTokenCount: s.reserveTokens.length,
    discardPile: [...s.discardPile],
    pending: s.pending
      ? s.pending.kind === 'pick_token' && s.pending.fromReserve && !canSeeReserveChoices
        ? { kind: 'pick_token', fromReserve: true, choices: [] }
        : ({ ...s.pending, choices: [...s.pending.choices] } as typeof s.pending)
      : null,
    lastWinnerReason: s.lastWinnerReason,
    winners: [...s.winners],
    events: s.events.map((e) => ({ ...e })),
    log: [...s.log],
    players: s.players.map((p) => ({
      ...p,
      builtCards: [...p.builtCards],
      wonders: p.wonders.map((w) => ({ ...w })),
      tokens: [...p.tokens],
      stats: { ...p.stats },
    })),
    viewer,
  };
}

export const duelEngine: GameEngine<DuelState, DuelAction, DuelConfig, DuelView> = {
  gameType: 'duel',
  supportsBotLevels: true,
  getDefaultConfig: () => ({ wonderDraft: 'snake' }),
  normalizeConfig: normalizeDuelConfig,
  createInitialState: (seats, config, rng) => createDuel(seats, config, rng ?? Math.random),
  projectStateForViewer: projectDuel,
  getCurrentTurnSeat: (s) => (s.phase === 'finished' ? null : s.currentSeat),
  getActiveSeats: (s) => (s.phase === 'finished' ? [] : [s.currentSeat]),
  getLegalActions: duelLegalActions,
  applyAction: (s, seat, action) => {
    const next = applyDuel(s, seat, action);
    return { state: next, finished: next.phase === 'finished' };
  },
  chooseBotAction: (s, seat, rng, level?: BotLevel) =>
    s.phase !== 'finished' && s.currentSeat === seat
      ? duelBot(projectDuel(s, seat), level ?? 'normal', rng ?? Math.random)
      : null,
  extractMatchResult(s) {
    const ranked = [...s.players].sort((a, b) => {
      const aWin = s.winners.includes(a.seatIndex) ? 1 : 0;
      const bWin = s.winners.includes(b.seatIndex) ? 1 : 0;
      if (bWin !== aWin) return bWin - aWin;
      if (b.stats.vp !== a.stats.vp) return b.stats.vp - a.stats.vp;
      return a.seatIndex - b.seatIndex;
    });
    let rank = 1;
    const participants = ranked.map((p, idx) => {
      if (idx > 0) {
        const prevWin = s.winners.includes(ranked[idx - 1].seatIndex);
        const curWin = s.winners.includes(p.seatIndex);
        if (prevWin !== curWin || ranked[idx - 1].stats.vp !== p.stats.vp) {
          rank = idx + 1;
        }
      }
      return {
        seatIndex: p.seatIndex,
        userId: p.userId,
        nickname: p.nickname,
        avatarId: p.avatarId,
        isBot: p.isBot,
        rank,
        score: p.stats.vp,
        stats: {
          vp: p.stats.vp,
          cardsBuilt: p.stats.cardsBuilt,
          wondersBuilt: p.stats.wondersBuilt,
          shields: p.stats.shields,
          scienceSymbols: p.stats.scienceSymbols,
          winReason: s.lastWinnerReason === 'military' ? 1 : s.lastWinnerReason === 'science' ? 2 : 0,
        },
      };
    });
    return {
      winnerSeatIndex: participants[0].seatIndex,
      participants,
    };
  },
};

export { DUEL_BOT_DESCRIPTIONS };
