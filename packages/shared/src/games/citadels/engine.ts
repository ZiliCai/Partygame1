import type { GameEngine } from '../../engine/types.js';
import type { BotLevel, MatchParticipantResult, RoomSeat } from '../../types/common.js';
import {
  CIT_CHAR_IDS,
  CIT_CHARACTERS,
  CIT_MAX_EVENTS,
  CIT_MAX_LOG,
  CIT_MAX_PLAYERS,
  CIT_MIN_PLAYERS,
  CIT_ROUND_LIMIT,
  CIT_START_GOLD,
  CIT_START_HAND,
  buildCitDeck,
  citDistrict,
  getDefaultCitConfig,
  normalizeCitConfig,
} from './data.js';
import {
  citAssassinTargets,
  citBuildableCards,
  citDestroyCost,
  citFindPlayer,
  citHasDistrict,
  citRankScores,
  citSeatOrderFrom,
  citTaxGold,
  citThiefTargets,
  citWarlordTargets,
} from './rules.js';
import type {
  CitAction,
  CitCharId,
  CitConfig,
  CitEvent,
  CitPlayer,
  CitPublicPlayer,
  CitState,
  CitView,
} from './types.js';
import { citBot } from './bot.js';

function clone<T>(x: T): T {
  return structuredClone(x);
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

type DistributiveOmit<T, K extends keyof T> = T extends unknown ? Omit<T, K> : never;

function pushEvent(s: CitState, ev: DistributiveOmit<CitEvent, 'seq' | 'round'>): void {
  s.seq += 1;
  s.events.push({ ...ev, seq: s.seq, round: s.round } as CitEvent);
  if (s.events.length > CIT_MAX_EVENTS) s.events.splice(0, s.events.length - CIT_MAX_EVENTS);
}

function pushLog(s: CitState, line: string): void {
  s.log.push(line);
  if (s.log.length > CIT_MAX_LOG) s.log.splice(0, s.log.length - CIT_MAX_LOG);
}

function drawFromDeck(s: CitState, count: number): string[] {
  const drawn: string[] = [];
  for (let i = 0; i < count && s.deck.length > 0; i += 1) {
    drawn.push(s.deck.shift()!);
  }
  return drawn;
}

/** Classic timing: the Architect's 2 extra cards come right after the income choice. */
function afterIncome(s: CitState, p: CitPlayer): void {
  if (s.turn?.charId !== 7) return;
  const extra = drawFromDeck(s, 2);
  p.hand.push(...extra);
  if (extra.length > 0) pushLog(s, `建筑师 ${p.nickname} 额外摸了 ${extra.length} 张地区牌`);
}

function startDraft(s: CitState, rng: () => number): void {
  const n = s.order.length;
  for (const p of s.players) {
    p.characters = [];
    p.revealedChars = [];
  }
  s.callingChar = 0;
  s.killedChar = null;
  s.robbedChar = null;
  s.thiefSeat = null;
  s.turn = null;
  s.graveyard = null;

  const pool = shuffle<CitCharId>([...CIT_CHAR_IDS], rng);
  const faceDown: CitCharId[] = [pool.pop()!];
  const faceUp: CitCharId[] = [];
  const faceUpCount = n === 4 ? 2 : n === 5 ? 1 : 0;

  for (let i = 0; i < faceUpCount; i += 1) {
    // Official rule: King (4) can never be discarded face-up.
    let idx = pool.length - 1;
    while (idx >= 0 && pool[idx] === 4) idx -= 1;
    if (idx >= 0) {
      faceUp.push(pool.splice(idx, 1)[0]);
    }
  }
  faceUp.sort((a, b) => a - b);
  pool.sort((a, b) => a - b);

  s.draft = {
    pool,
    faceUpDiscards: faceUp,
    faceDownDiscards: faceDown,
    currentSeat: s.crownSeat,
    step: 'pick',
    picksDone: 0,
  };
  s.roundFaceUp = [...faceUp];
  s.phase = 'draft';

  pushEvent(s, { kind: 'round_start', crownSeat: s.crownSeat, faceUp });
  const crownName = citFindPlayer(s.players, s.crownSeat).nickname;
  pushLog(
    s,
    `第 ${s.round} 轮开始：${crownName} 持有皇冠先选角色` +
      (faceUp.length
        ? `（明置弃牌：${faceUp.map((c) => `${c}号${CIT_CHARACTERS[c].name}`).join('、')}）`
        : ''),
  );
}

function advanceCalling(s: CitState, rng: () => number): void {
  s.turn = null;
  s.graveyard = null;

  while (s.callingChar < 8) {
    s.callingChar += 1;
    const charId = s.callingChar as CitCharId;
    const holder = s.players.find((p) => p.characters.includes(charId));
    if (!holder) continue;

    if (s.killedChar === charId) {
      // Official rule: an assassinated King still receives the Crown for next round.
      if (charId === 4) {
        s.crownSeat = holder.seatIndex;
        pushEvent(s, { kind: 'crown', seat: holder.seatIndex });
      }
      pushEvent(s, { kind: 'call_char', charId, seat: null, killed: true });
      pushLog(s, `叫到 ${charId} 号${CIT_CHARACTERS[charId].name}——本轮已被刺杀，跳过回合`);
      continue;
    }

    holder.revealedChars.push(charId);
    pushEvent(s, { kind: 'call_char', charId, seat: holder.seatIndex });
    pushLog(s, `${charId} 号${CIT_CHARACTERS[charId].name}现身：${holder.nickname}`);

    // Thief trigger: immediately steals all gold from the robbed character when revealed.
    if (s.robbedChar === charId && s.thiefSeat !== null && s.thiefSeat !== holder.seatIndex) {
      const thief = citFindPlayer(s.players, s.thiefSeat);
      const stolen = holder.gold;
      holder.gold = 0;
      thief.gold += stolen;
      thief.stats.goldEarned += stolen;
      pushEvent(s, {
        kind: 'steal_trigger',
        thief: thief.seatIndex,
        victim: holder.seatIndex,
        gold: stolen,
      });
      pushLog(
        s,
        `盗贼 ${thief.nickname} 偷走了 ${holder.nickname} 的全部 ${stolen} 枚金币`,
      );
    }

    // King immediately takes the Crown.
    if (charId === 4) {
      s.crownSeat = holder.seatIndex;
      pushEvent(s, { kind: 'crown', seat: holder.seatIndex });
    }

    // Merchant automatically gets +1 bonus gold at turn start.
    if (charId === 6) {
      holder.gold += 1;
      holder.stats.goldEarned += 1;
      pushLog(s, `商人 ${holder.nickname} 获得额外 1 枚金币`);
    }

    s.turn = {
      charId,
      seat: holder.seatIndex,
      incomeDone: false,
      drawOffer: [],
      buildsLeft: charId === 7 ? 3 : 1,
      abilityUsed: false,
      taxCollected: false,
      labUsed: false,
      smithyUsed: false,
    };
    s.phase = 'turn';
    return;
  }

  // All 8 characters resolved -> end of round
  if (s.finalRound !== null || s.round >= CIT_ROUND_LIMIT) {
    const ranked = citRankScores(s);
    s.scores = ranked;
    s.winnerSeat = ranked[0].seat;
    s.phase = 'finished';
    for (const sc of ranked) {
      const p = citFindPlayer(s.players, sc.seat);
      p.stats.score = sc.total;
      p.stats.districts = p.city.length;
      p.stats.won = sc.seat === s.winnerSeat ? 1 : 0;
    }
    pushEvent(s, { kind: 'finish', winnerSeat: s.winnerSeat });
    const winner = citFindPlayer(s.players, s.winnerSeat);
    pushLog(s, `终局结算：${winner.nickname} 以 ${ranked[0].total} 分赢得王冠城邦！`);
    return;
  }

  s.round += 1;
  startDraft(s, rng);
}

export function createCitState(
  seats: RoomSeat[],
  config: CitConfig,
  rng: () => number = Math.random,
): CitState {
  const n = seats.length;
  if (n < CIT_MIN_PLAYERS || n > CIT_MAX_PLAYERS) {
    throw new Error(`王冠城邦支持 ${CIT_MIN_PLAYERS}–${CIT_MAX_PLAYERS} 位玩家`);
  }
  const cfg = normalizeCitConfig(config);
  const sortedSeats = [...seats].sort((a, b) => a.seatIndex - b.seatIndex);
  const order = sortedSeats.map((s) => s.seatIndex);
  const deck = shuffle(buildCitDeck(), rng);

  const players: CitPlayer[] = sortedSeats.map((seat) => {
    const hand: string[] = [];
    for (let i = 0; i < CIT_START_HAND && deck.length > 0; i += 1) {
      hand.push(deck.shift()!);
    }
    return {
      seatIndex: seat.seatIndex,
      userId: seat.userId,
      nickname: seat.nickname,
      avatarId: seat.avatarId,
      isBot: seat.isBot,
      gold: CIT_START_GOLD,
      hand,
      city: [],
      characters: [],
      revealedChars: [],
      stats: {
        won: 0,
        score: 0,
        districts: 0,
        goldEarned: CIT_START_GOLD,
        destroyed: 0,
        assassinated: 0,
      },
    };
  });

  const crownSeat = order[Math.floor(rng() * n)];

  const state: CitState = {
    config: cfg,
    phase: 'draft',
    round: 1,
    players,
    order,
    crownSeat,
    deck,
    draft: null,
    roundFaceUp: [],
    callingChar: 0,
    killedChar: null,
    robbedChar: null,
    thiefSeat: null,
    turn: null,
    graveyard: null,
    firstFinisher: null,
    finalRound: null,
    scores: null,
    winnerSeat: null,
    seq: 0,
    events: [],
    log: [],
  };

  startDraft(state, rng);
  return state;
}

export function citCurrentSeat(state: CitState): number | null {
  if (state.phase === 'finished') return null;
  if (state.phase === 'draft') return state.draft?.currentSeat ?? null;
  if (state.phase === 'graveyard') return state.graveyard?.seat ?? null;
  return state.turn?.seat ?? null;
}

export function citLegalActions(state: CitState, seatIndex: number): CitAction[] {
  if (citCurrentSeat(state) !== seatIndex) return [];
  const p = citFindPlayer(state.players, seatIndex);

  if (state.phase === 'draft' && state.draft) {
    if (state.draft.step === 'pick') {
      return state.draft.pool.map((charId) => ({ type: 'draft_pick', charId }));
    }
    return state.draft.pool.map((charId) => ({ type: 'draft_discard', charId }));
  }

  if (state.phase === 'graveyard') {
    return [{ type: 'graveyard_buy', buy: true }, { type: 'graveyard_buy', buy: false }];
  }

  if (state.phase === 'choose_draw' && state.turn) {
    const unique = Array.from(new Set(state.turn.drawOffer));
    return unique.map((cardId) => ({ type: 'keep_card', cardId }));
  }

  if (state.phase === 'turn' && state.turn) {
    const t = state.turn;
    const acts: CitAction[] = [];

    if (!t.incomeDone) {
      acts.push({ type: 'income_gold' });
      if (state.deck.length > 0) acts.push({ type: 'income_cards' });
    }

    // Character abilities (available anytime during turn)
    if (!t.abilityUsed) {
      if (t.charId === 1) {
        for (const targetChar of citAssassinTargets()) acts.push({ type: 'assassinate', targetChar });
      } else if (t.charId === 2) {
        for (const targetChar of citThiefTargets(state.killedChar)) {
          acts.push({ type: 'steal', targetChar });
        }
      } else if (t.charId === 3) {
        for (const other of state.players) {
          if (other.seatIndex !== seatIndex) {
            acts.push({ type: 'magician_swap', targetSeat: other.seatIndex });
          }
        }
        if (p.hand.length > 0 && state.deck.length > 0) {
          acts.push({ type: 'magician_redraw', cardIds: [...p.hand] });
        }
      } else if (t.charId === 8) {
        for (const target of citWarlordTargets(state, seatIndex, p.gold, true)) {
          acts.push({
            type: 'warlord_destroy',
            targetSeat: target.targetSeat,
            cardId: target.cardId,
          });
        }
      }
    }

    // Color tax
    if (!t.taxCollected && citTaxGold(p, t.charId) > 0) {
      acts.push({ type: 'collect_tax' });
    }

    if (t.incomeDone) {
      // Build
      for (const cardId of citBuildableCards(p, p.hand, t.buildsLeft)) {
        acts.push({ type: 'build', cardId });
      }
      // Purple abilities
      if (!t.labUsed && citHasDistrict(p, 'laboratory') && p.hand.length > 0) {
        for (const cardId of Array.from(new Set(p.hand))) {
          acts.push({ type: 'use_lab', cardId });
        }
      }
      if (!t.smithyUsed && citHasDistrict(p, 'smithy') && p.gold >= 2 && state.deck.length > 0) {
        acts.push({ type: 'use_smithy' });
      }
      acts.push({ type: 'end_turn' });
    }

    return acts;
  }

  return [];
}

export function applyCit(
  state: CitState,
  seatIndex: number,
  action: CitAction,
  rng: () => number = Math.random,
): CitState {
  if (state.phase === 'finished') throw new Error('对局已结束');
  const s = clone(state);
  if (citCurrentSeat(s) !== seatIndex) throw new Error('还没轮到你行动');
  const p = citFindPlayer(s.players, seatIndex);

  switch (action.type) {
    case 'draft_pick': {
      if (s.phase !== 'draft' || !s.draft || s.draft.step !== 'pick') {
        throw new Error('现在不是选角色阶段');
      }
      const d = s.draft;
      const idx = d.pool.indexOf(action.charId);
      if (idx < 0) throw new Error('该角色不在可选池中');
      d.pool.splice(idx, 1);
      p.characters.push(action.charId);
      p.characters.sort((a, b) => a - b);
      d.picksDone += 1;

      const n = s.order.length;
      const seatOrder = citSeatOrderFrom(s.order, s.crownSeat);

      if (n === 2) {
        if (d.picksDone === 1) {
          d.currentSeat = seatOrder[1];
          d.step = 'pick';
        } else if (d.picksDone === 2 || d.picksDone === 3) {
          // After 2nd and 3rd pick in 2p, same player blindly discards 1 card
          d.step = 'discard';
        } else {
          // 4th pick finishes 2p draft
          d.faceDownDiscards.push(...d.pool);
          d.pool = [];
          s.draft = null;
          advanceCalling(s, rng);
        }
      } else if (n === 3) {
        if (d.picksDone >= 6) {
          d.faceDownDiscards.push(...d.pool);
          d.pool = [];
          s.draft = null;
          advanceCalling(s, rng);
        } else {
          d.currentSeat = seatOrder[d.picksDone % 3];
          d.step = 'pick';
        }
      } else {
        if (d.picksDone >= n) {
          d.faceDownDiscards.push(...d.pool);
          d.pool = [];
          s.draft = null;
          advanceCalling(s, rng);
        } else {
          // 7-player special rule: 7th player adds the initial face-down discard to choose from 2 cards
          if (n === 7 && d.picksDone === 6 && d.faceDownDiscards.length > 0) {
            d.pool.push(d.faceDownDiscards.pop()!);
            d.pool.sort((a, b) => a - b);
          }
          d.currentSeat = seatOrder[d.picksDone];
          d.step = 'pick';
        }
      }
      return s;
    }

    case 'draft_discard': {
      if (s.phase !== 'draft' || !s.draft || s.draft.step !== 'discard') {
        throw new Error('现在不需要暗弃角色');
      }
      const d = s.draft;
      const idx = d.pool.indexOf(action.charId);
      if (idx < 0) throw new Error('该角色不在当前池中');
      d.pool.splice(idx, 1);
      d.faceDownDiscards.push(action.charId);
      const seatOrder = citSeatOrderFrom(s.order, s.crownSeat);
      d.currentSeat = d.picksDone === 2 ? seatOrder[0] : seatOrder[1];
      d.step = 'pick';
      return s;
    }

    case 'income_gold': {
      if (s.phase !== 'turn' || !s.turn || s.turn.incomeDone) {
        throw new Error('本回合已经领取过资源了');
      }
      p.gold += 2;
      p.stats.goldEarned += 2;
      s.turn.incomeDone = true;
      pushEvent(s, { kind: 'income', seat: seatIndex, mode: 'gold', amount: 2 });
      pushLog(s, `${p.nickname} 领取了 2 枚金币`);
      afterIncome(s, p);
      return s;
    }

    case 'income_cards': {
      if (s.phase !== 'turn' || !s.turn || s.turn.incomeDone) {
        throw new Error('本回合已经领取过资源了');
      }
      if (s.deck.length === 0) throw new Error('牌库已空，请改拿 2 枚金币');
      const hasObs = citHasDistrict(p, 'observatory');
      const hasLib = citHasDistrict(p, 'library');
      const drawCount = hasObs ? 3 : 2;
      const drawn = drawFromDeck(s, drawCount);

      if (hasLib || drawn.length <= 1) {
        p.hand.push(...drawn);
        s.turn.incomeDone = true;
        pushEvent(s, { kind: 'income', seat: seatIndex, mode: 'cards', amount: drawn.length });
        pushLog(
          s,
          `${p.nickname} 摸了 ${drawn.length} 张地区牌并全部保留${hasLib ? '（图书馆）' : ''}`,
        );
        afterIncome(s, p);
      } else {
        s.turn.drawOffer = drawn;
        s.phase = 'choose_draw';
      }
      return s;
    }

    case 'keep_card': {
      if (s.phase !== 'choose_draw' || !s.turn) throw new Error('现在不是选牌阶段');
      const idx = s.turn.drawOffer.indexOf(action.cardId);
      if (idx < 0) throw new Error('所选卡牌不在本次摸到的牌中');
      const [kept] = s.turn.drawOffer.splice(idx, 1);
      p.hand.push(kept);
      // Put unkept cards on the bottom of the deck
      s.deck.push(...s.turn.drawOffer);
      s.turn.drawOffer = [];
      s.turn.incomeDone = true;
      s.phase = 'turn';
      pushEvent(s, { kind: 'income', seat: seatIndex, mode: 'cards', amount: 1 });
      pushLog(s, `${p.nickname} 摸牌并保留了 1 张地区牌`);
      afterIncome(s, p);
      return s;
    }

    case 'collect_tax': {
      if (s.phase !== 'turn' || !s.turn) throw new Error('现在不能收税');
      if (s.turn.taxCollected) throw new Error('本回合已经收过税了');
      const gold = citTaxGold(p, s.turn.charId);
      if (gold <= 0) throw new Error('你的城市中没有对应颜色的建筑可收税');
      p.gold += gold;
      p.stats.goldEarned += gold;
      s.turn.taxCollected = true;
      pushEvent(s, { kind: 'tax', seat: seatIndex, charId: s.turn.charId, gold });
      pushLog(s, `${p.nickname} 征收了 ${gold} 枚税收金币`);
      return s;
    }

    case 'assassinate': {
      if (s.phase !== 'turn' || !s.turn || s.turn.charId !== 1) {
        throw new Error('只有 1 号刺客可以发动刺杀');
      }
      if (s.turn.abilityUsed) throw new Error('本回合已经发动过刺杀');
      if (!citAssassinTargets().includes(action.targetChar)) {
        throw new Error('只能指定 2–8 号角色');
      }
      s.killedChar = action.targetChar;
      s.turn.abilityUsed = true;
      if (s.players.some((pl) => pl.characters.includes(action.targetChar))) {
        p.stats.assassinated += 1;
      }
      pushEvent(s, { kind: 'assassinate', by: seatIndex, targetChar: action.targetChar });
      pushLog(
        s,
        `刺客 ${p.nickname} 宣告刺杀 ${action.targetChar} 号${CIT_CHARACTERS[action.targetChar].name}`,
      );
      return s;
    }

    case 'steal': {
      if (s.phase !== 'turn' || !s.turn || s.turn.charId !== 2) {
        throw new Error('只有 2 号盗贼可以发动偷窃');
      }
      if (s.turn.abilityUsed) throw new Error('本回合已经指定过偷窃目标');
      if (!citThiefTargets(s.killedChar).includes(action.targetChar)) {
        throw new Error('不能偷取刺客或已被刺杀的角色');
      }
      s.robbedChar = action.targetChar;
      s.thiefSeat = seatIndex;
      s.turn.abilityUsed = true;
      pushEvent(s, { kind: 'steal_declare', by: seatIndex, targetChar: action.targetChar });
      pushLog(
        s,
        `盗贼 ${p.nickname} 盯上了 ${action.targetChar} 号${CIT_CHARACTERS[action.targetChar].name}的钱袋`,
      );
      return s;
    }

    case 'magician_swap': {
      if (s.phase !== 'turn' || !s.turn || s.turn.charId !== 3) {
        throw new Error('只有 3 号魔术师可以换牌');
      }
      if (s.turn.abilityUsed) throw new Error('本回合已经用过魔术师能力');
      if (action.targetSeat === seatIndex) throw new Error('不能和自己交换手牌');
      const target = citFindPlayer(s.players, action.targetSeat);
      const tmp = p.hand;
      p.hand = target.hand;
      target.hand = tmp;
      s.turn.abilityUsed = true;
      pushEvent(s, {
        kind: 'magician',
        seat: seatIndex,
        mode: 'swap',
        targetSeat: action.targetSeat,
      });
      pushLog(s, `魔术师 ${p.nickname} 与 ${target.nickname} 交换了全部手牌`);
      return s;
    }

    case 'magician_redraw': {
      if (s.phase !== 'turn' || !s.turn || s.turn.charId !== 3) {
        throw new Error('只有 3 号魔术师可以重摸手牌');
      }
      if (s.turn.abilityUsed) throw new Error('本回合已经用过魔术师能力');
      if (!Array.isArray(action.cardIds) || action.cardIds.length === 0) {
        throw new Error('请至少选择 1 张要置换的手牌');
      }
      const nextHand = [...p.hand];
      const discarded: string[] = [];
      for (const id of action.cardIds) {
        const idx = nextHand.indexOf(id);
        if (idx < 0) throw new Error('所选卡牌不在手牌中');
        nextHand.splice(idx, 1);
        discarded.push(id);
      }
      s.deck.push(...discarded);
      const drawn = drawFromDeck(s, discarded.length);
      p.hand = [...nextHand, ...drawn];
      s.turn.abilityUsed = true;
      pushEvent(s, {
        kind: 'magician',
        seat: seatIndex,
        mode: 'redraw',
        count: discarded.length,
      });
      pushLog(s, `魔术师 ${p.nickname} 置换了 ${discarded.length} 张手牌`);
      return s;
    }

    case 'build': {
      if (s.phase !== 'turn' || !s.turn) throw new Error('现在不能建造建筑');
      if (!s.turn.incomeDone) throw new Error('请先领取本回合的资源（2 金或摸牌）');
      if (s.turn.buildsLeft <= 0) throw new Error('本回合建造次数已用完');
      const handIdx = p.hand.indexOf(action.cardId);
      if (handIdx < 0) throw new Error('手里没有这张地区牌');
      if (citHasDistrict(p, action.cardId)) throw new Error('城里不能建造同名建筑');
      const def = citDistrict(action.cardId);
      if (p.gold < def.cost) throw new Error(`金币不足，需要 ${def.cost} 枚金币`);

      p.hand.splice(handIdx, 1);
      p.gold -= def.cost;
      p.city.push({ cardId: action.cardId, builtRound: s.round });
      s.turn.buildsLeft -= 1;

      pushEvent(s, { kind: 'build', seat: seatIndex, cardId: action.cardId, cost: def.cost });
      pushLog(s, `${p.nickname} 花 ${def.cost} 金建成了【${def.name}】`);

      if (p.city.length >= s.config.targetDistricts && s.firstFinisher === null) {
        s.firstFinisher = seatIndex;
        s.finalRound = s.round;
        pushLog(
          s,
          `${p.nickname} 率先建满 ${s.config.targetDistricts} 座建筑，本轮结束后进行终局计分！`,
        );
      }
      return s;
    }

    case 'warlord_destroy': {
      if (s.phase !== 'turn' || !s.turn || s.turn.charId !== 8) {
        throw new Error('只有 8 号军阀可以摧毁建筑');
      }
      if (s.turn.abilityUsed) throw new Error('本回合已经摧毁过一座建筑了');
      const target = citFindPlayer(s.players, action.targetSeat);
      const cost = citDestroyCost(s, target, action.cardId);
      if (cost === null) throw new Error('该建筑受到保护或无法摧毁');
      if (p.gold < cost) throw new Error(`金币不足，摧毁需要 ${cost} 枚金币`);

      const idx = target.city.findIndex((d) => d.cardId === action.cardId);
      if (idx < 0) throw new Error('对方城中没有这座建筑');
      target.city.splice(idx, 1);
      p.gold -= cost;
      p.stats.destroyed += 1;
      s.turn.abilityUsed = true;

      const def = citDistrict(action.cardId);
      pushEvent(s, {
        kind: 'destroy',
        by: seatIndex,
        targetSeat: action.targetSeat,
        cardId: action.cardId,
        paid: cost,
      });
      pushLog(
        s,
        `军阀 ${p.nickname} 花 ${cost} 金摧毁了 ${target.nickname} 的【${def.name}】`,
      );

      // Check Graveyard response (any player OTHER than the Warlord who owns Graveyard and has >= 1 gold)
      const graveOwner = s.players.find(
        (pl) => pl.seatIndex !== seatIndex && citHasDistrict(pl, 'graveyard') && pl.gold >= 1,
      );
      if (graveOwner) {
        s.graveyard = {
          seat: graveOwner.seatIndex,
          cardId: action.cardId,
          fromSeat: action.targetSeat,
        };
        s.phase = 'graveyard';
      } else {
        s.deck.push(action.cardId);
      }
      return s;
    }

    case 'graveyard_buy': {
      if (s.phase !== 'graveyard' || !s.graveyard) throw new Error('现在不是墓地响应阶段');
      const g = s.graveyard;
      const def = citDistrict(g.cardId);
      if (action.buy) {
        if (p.gold < 1) throw new Error('金币不足');
        p.gold -= 1;
        p.hand.push(g.cardId);
        pushEvent(s, { kind: 'graveyard', seat: seatIndex, cardId: g.cardId, bought: true });
        pushLog(s, `${p.nickname} 发动【墓地】，花 1 金将【${def.name}】收入手牌`);
      } else {
        s.deck.push(g.cardId);
        pushEvent(s, { kind: 'graveyard', seat: seatIndex, cardId: g.cardId, bought: false });
      }
      s.graveyard = null;
      s.phase = 'turn';
      return s;
    }

    case 'use_lab': {
      if (s.phase !== 'turn' || !s.turn || !s.turn.incomeDone) {
        throw new Error('请先领取本回合资源后再使用实验室');
      }
      if (s.turn.labUsed || !citHasDistrict(p, 'laboratory')) {
        throw new Error('本回合无法使用实验室');
      }
      const idx = p.hand.indexOf(action.cardId);
      if (idx < 0) throw new Error('手里没有这张牌');
      p.hand.splice(idx, 1);
      s.deck.push(action.cardId);
      p.gold += 1;
      p.stats.goldEarned += 1;
      s.turn.labUsed = true;
      pushEvent(s, { kind: 'lab', seat: seatIndex });
      pushLog(s, `${p.nickname} 发动【实验室】，弃 1 张牌换得 1 枚金币`);
      return s;
    }

    case 'use_smithy': {
      if (s.phase !== 'turn' || !s.turn || !s.turn.incomeDone) {
        throw new Error('请先领取本回合资源后再使用铁匠铺');
      }
      if (s.turn.smithyUsed || !citHasDistrict(p, 'smithy')) {
        throw new Error('本回合无法使用铁匠铺');
      }
      if (p.gold < 2) throw new Error('金币不足，铁匠铺需要 2 枚金币');
      if (s.deck.length === 0) throw new Error('牌库已空');
      p.gold -= 2;
      const drawn = drawFromDeck(s, 3);
      p.hand.push(...drawn);
      s.turn.smithyUsed = true;
      pushEvent(s, { kind: 'smithy', seat: seatIndex });
      pushLog(s, `${p.nickname} 发动【铁匠铺】，花 2 金摸了 ${drawn.length} 张地区牌`);
      return s;
    }

    case 'end_turn': {
      if (s.phase !== 'turn' || !s.turn) throw new Error('现在不能结束回合');
      if (!s.turn.incomeDone) throw new Error('请先领取本回合资源（2 金或摸牌）');
      // Auto-collect color tax if the player forgot to click the tax button
      if (!s.turn.taxCollected) {
        const tax = citTaxGold(p, s.turn.charId);
        if (tax > 0) {
          p.gold += tax;
          p.stats.goldEarned += tax;
          s.turn.taxCollected = true;
          pushEvent(s, { kind: 'tax', seat: seatIndex, charId: s.turn.charId, gold: tax });
          pushLog(s, `${p.nickname} 征收了 ${tax} 枚税收金币`);
        }
      }
      advanceCalling(s, rng);
      return s;
    }

    default:
      throw new Error('无效操作');
  }
}

export function projectCit(state: CitState, viewerSeatIndex: number | null): CitView {
  const finished = state.phase === 'finished';

  const players: CitPublicPlayer[] = state.players.map((p) => ({
    seatIndex: p.seatIndex,
    userId: p.userId,
    nickname: p.nickname,
    avatarId: p.avatarId,
    isBot: p.isBot,
    gold: p.gold,
    handCount: p.hand.length,
    city: p.city.map((d) => ({ ...d })),
    revealedChars: finished ? [...p.characters] : [...p.revealedChars],
    hiddenCharCount: finished
      ? 0
      : Math.max(0, p.characters.length - p.revealedChars.length),
    stats: { ...p.stats },
  }));

  const viewerPlayer =
    viewerSeatIndex !== null
      ? state.players.find((p) => p.seatIndex === viewerSeatIndex) ?? null
      : null;

  return {
    config: { ...state.config },
    phase: state.phase,
    round: state.round,
    players,
    order: [...state.order],
    crownSeat: state.crownSeat,
    deckCount: state.deck.length,
    draft: state.draft
      ? {
          faceUpDiscards: [...state.draft.faceUpDiscards],
          currentSeat: state.draft.currentSeat,
          step: state.draft.step,
          picksDone: state.draft.picksDone,
          poolCount: state.draft.pool.length,
          myPool:
            viewerSeatIndex === state.draft.currentSeat ? [...state.draft.pool] : null,
        }
      : null,
    // `?? []` keeps rooms saved before this field existed working.
    roundFaceUp: [...(state.roundFaceUp ?? state.draft?.faceUpDiscards ?? [])],
    callingChar: state.callingChar,
    killedChar: state.killedChar,
    robbedChar: state.robbedChar,
    thiefSeat: state.thiefSeat,
    turn: state.turn
      ? {
          charId: state.turn.charId,
          seat: state.turn.seat,
          incomeDone: state.turn.incomeDone,
          drawOffer:
            viewerSeatIndex === state.turn.seat ? [...state.turn.drawOffer] : null,
          buildsLeft: state.turn.buildsLeft,
          abilityUsed: state.turn.abilityUsed,
          taxCollected: state.turn.taxCollected,
          labUsed: state.turn.labUsed,
          smithyUsed: state.turn.smithyUsed,
        }
      : null,
    graveyard: state.graveyard ? { ...state.graveyard } : null,
    firstFinisher: state.firstFinisher,
    finalRound: state.finalRound,
    scores: state.scores ? state.scores.map((sc) => ({ ...sc })) : null,
    winnerSeat: state.winnerSeat,
    seq: state.seq,
    events: state.events.map((e) => ({ ...e })),
    log: [...state.log],
    viewer: viewerSeatIndex,
    myHand: viewerPlayer ? [...viewerPlayer.hand] : null,
    myCharacters: viewerPlayer ? [...viewerPlayer.characters] : null,
  };
}

export const citadelsEngine: GameEngine<CitState, CitAction, CitConfig, CitView> = {
  gameType: 'citadels',
  supportsBotLevels: true,
  getDefaultConfig: getDefaultCitConfig,
  normalizeConfig: normalizeCitConfig,
  createInitialState: createCitState,
  getLegalActions: citLegalActions,
  applyAction(state, seatIndex, action, rng = Math.random) {
    const next = applyCit(state, seatIndex, action, rng);
    return { state: next, finished: next.phase === 'finished' };
  },
  chooseBotAction(state, seatIndex, rng = Math.random, level: BotLevel = 'normal') {
    if (citCurrentSeat(state) !== seatIndex) return null;
    // Bots decide strictly from the projected view of their own seat.
    return citBot(projectCit(state, seatIndex), level, rng);
  },
  getCurrentTurnSeat: citCurrentSeat,
  projectStateForViewer: projectCit,
  extractMatchResult(state) {
    const ranked = state.scores ?? citRankScores(state);
    const participants: MatchParticipantResult[] = ranked.map((sc, idx) => {
      const p = citFindPlayer(state.players, sc.seat);
      return {
        seatIndex: p.seatIndex,
        userId: p.userId,
        nickname: p.nickname,
        avatarId: p.avatarId,
        isBot: p.isBot,
        rank: idx + 1,
        score: sc.total,
        stats: {
          won: idx === 0 ? 1 : 0,
          score: sc.total,
          districts: p.city.length,
          goldEarned: p.stats.goldEarned,
          destroyed: p.stats.destroyed,
          assassinated: p.stats.assassinated,
        },
      };
    });
    return {
      winnerSeatIndex: ranked[0].seat,
      participants,
    };
  },
};
