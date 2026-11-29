import type { GameEngine } from '../../engine/types.js';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import {
  GREED_BOT_DESCRIPTIONS,
  GREED_COPIES_PER_HAZARD,
  GREED_EVENTS_MAX,
  GREED_HAZARDS,
  GREED_HAZARD_META,
  GREED_LOG_MAX,
  GREED_RELICS,
  GREED_TREASURE_VALUES,
} from './data.js';
import {
  greedPathGems,
  greedRelicValue,
  greedSeenHazardCounts,
  greedUnclaimedRelics,
} from './rules.js';
import { greedBot } from './bot.js';
import type {
  GreedAction,
  GreedCard,
  GreedConfig,
  GreedEvent,
  GreedHazardKind,
  GreedPathCard,
  GreedPlayerState,
  GreedRetreatOutcome,
  GreedRoundEndReason,
  GreedRoundSummary,
  GreedState,
  GreedView,
} from './types.js';

function shuffle<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function clonePath(path: readonly GreedPathCard[]): GreedPathCard[] {
  return path.map((item) => ({
    ...item,
    card: { ...item.card },
  }));
}

function cloneState(s: GreedState): GreedState {
  return {
    ...s,
    config: { ...s.config },
    deck: s.deck.map((c) => ({ ...c })),
    path: clonePath(s.path),
    removedHazards: { ...s.removedHazards },
    lastStep: s.lastStep
      ? {
          ...s.lastStep,
          choices: s.lastStep.choices.map((c) => ({ ...c })),
          retreaters: s.lastStep.retreaters.map((r) => ({
            ...r,
            relicsClaimed: [...r.relicsClaimed],
          })),
          flipped: s.lastStep.flipped
            ? { ...s.lastStep.flipped, card: { ...s.lastStep.flipped.card } }
            : null,
          bustedSeats: s.lastStep.bustedSeats.map((b) => ({ ...b })),
          roundEnd: s.lastStep.roundEnd
            ? {
                ...s.lastStep.roundEnd,
                results: s.lastStep.roundEnd.results.map((r) => ({ ...r })),
              }
            : null,
          pathSnapshot: clonePath(s.lastStep.pathSnapshot),
        }
      : null,
    roundHistory: s.roundHistory.map((r) => ({
      ...r,
      results: r.results.map((item) => ({ ...item })),
    })),
    winners: [...s.winners],
    events: s.events.slice(-GREED_EVENTS_MAX).map((e) => ({ ...e })),
    log: s.log.slice(-GREED_LOG_MAX),
    players: s.players.map((p) => ({
      ...p,
      history: p.history.map((h) => ({ ...h })),
      stats: { ...p.stats },
    })),
  };
}

function pushEvent(s: GreedState, ev: GreedEvent): void {
  s.events = [...s.events, ev].slice(-GREED_EVENTS_MAX);
}

function pushLog(s: GreedState, text: string): void {
  s.log = [...s.log, text].slice(-GREED_LOG_MAX);
}

function nextSeq(s: GreedState): number {
  s.seq += 1;
  return s.seq;
}

export function normalizeGreedConfig(raw: unknown): GreedConfig {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const rounds = obj.rounds === 3 ? 3 : 5;
  const hideBank = typeof obj.hideBank === 'boolean' ? obj.hideBank : true;
  return { rounds, hideBank };
}

function buildRoundDeck(
  round: number,
  removedHazards: Record<GreedHazardKind, number>,
  carryOverRelics: GreedCard[],
  rng: () => number,
): GreedCard[] {
  const cards: GreedCard[] = [];
  GREED_TREASURE_VALUES.forEach((value, idx) => {
    cards.push({ id: `r${round}-t-${idx}-${value}`, kind: 'treasure', value });
  });
  for (const h of GREED_HAZARDS) {
    const copies = Math.max(0, GREED_COPIES_PER_HAZARD - (removedHazards[h] ?? 0));
    for (let i = 0; i < copies; i++) {
      cards.push({ id: `r${round}-h-${h}-${i}`, kind: 'hazard', hazard: h });
    }
  }
  for (const r of carryOverRelics) {
    cards.push({ ...r });
  }
  const relicDef = GREED_RELICS[round - 1] ?? GREED_RELICS[GREED_RELICS.length - 1];
  cards.push({
    id: `relic-${round}`,
    kind: 'relic',
    relicId: round,
    name: relicDef.name,
  });
  return shuffle(cards, rng);
}

function flipOpeningCard(s: GreedState): void {
  const card = s.deck.pop();
  if (!card) return;
  let share = 0;
  let remainder = 0;
  const activeCount = s.players.length;
  if (card.kind === 'treasure') {
    share = Math.floor(card.value / activeCount);
    remainder = card.value % activeCount;
    for (const p of s.players) {
      p.pocket += share;
    }
  }
  const pathCard: GreedPathCard = {
    card,
    gemsLeft: remainder,
    claimedBy: null,
    step: 1,
  };
  s.path.push(pathCard);
  const seq = nextSeq(s);
  pushEvent(s, {
    seq,
    round: s.round,
    step: 1,
    kind: 'round_start',
    openingCard: { ...pathCard, card: { ...pathCard.card } },
    share,
    remainder,
  });
  if (card.kind === 'treasure') {
    pushLog(
      s,
      `第 ${s.round} 座秘境开启：首张翻出 ${card.value} 宝石（每人 +${share}，路留 ${remainder}）`,
    );
  } else if (card.kind === 'relic') {
    pushLog(s, `第 ${s.round} 座秘境开启：首张即现圣物「${card.name}」`);
  } else {
    pushLog(
      s,
      `第 ${s.round} 座秘境开启：首张遇到「${GREED_HAZARD_META[card.hazard].name}」（警告 1/2）`,
    );
  }
}

function startRound(
  s: GreedState,
  round: number,
  carryOverRelics: GreedCard[],
  rng: () => number,
): void {
  s.round = round;
  s.step = 1;
  s.path = [];
  for (const p of s.players) {
    p.inTemple = true;
    p.pocket = 0;
    p.choice = null;
    p.roundGained = 0;
    p.roundRelics = 0;
    p.bustedThisRound = false;
  }
  s.deck = buildRoundDeck(round, s.removedHazards, carryOverRelics, rng);
  flipOpeningCard(s);
}

export function createGreed(
  seats: RoomSeat[],
  rawConfig?: unknown,
  rng: () => number = Math.random,
): GreedState {
  if (seats.length < 3 || seats.length > 8) {
    throw new Error('贪心秘境支持 3–8 人');
  }
  const config = normalizeGreedConfig(rawConfig);
  const players: GreedPlayerState[] = seats.map((seat) => ({
    seatIndex: seat.seatIndex,
    userId: seat.userId,
    nickname: seat.nickname,
    avatarId: seat.avatarId,
    isBot: seat.isBot,
    bank: 0,
    pocket: 0,
    inTemple: true,
    choice: null,
    roundGained: 0,
    roundRelics: 0,
    bustedThisRound: false,
    history: [],
    stats: {
      relicsClaimed: 0,
      relicGems: 0,
      pathGemsTaken: 0,
      safeRetreats: 0,
      busts: 0,
      lostGems: 0,
      maxSingleBank: 0,
    },
  }));

  const state: GreedState = {
    phase: 'decide',
    config,
    round: 1,
    step: 1,
    seq: 0,
    deck: [],
    path: [],
    removedHazards: { boulder: 0, arrows: 0, lava: 0, mist: 0, abyss: 0 },
    relicsClaimedTotal: 0,
    lastStep: null,
    roundHistory: [],
    winners: [],
    events: [],
    log: [],
    players,
  };

  startRound(state, 1, [], rng);
  return state;
}

function drainPathGems(path: GreedPathCard[], amount: number): void {
  let remaining = amount;
  for (const item of path) {
    if (remaining <= 0) break;
    if (item.gemsLeft <= 0) continue;
    const take = Math.min(item.gemsLeft, remaining);
    item.gemsLeft -= take;
    remaining -= take;
  }
}

function rankPlayers(players: readonly GreedPlayerState[]): GreedPlayerState[] {
  return [...players].sort((a, b) => {
    if (b.bank !== a.bank) return b.bank - a.bank;
    if (b.stats.relicsClaimed !== a.stats.relicsClaimed) {
      return b.stats.relicsClaimed - a.stats.relicsClaimed;
    }
    return a.stats.busts - b.stats.busts;
  });
}

function computeWinners(players: readonly GreedPlayerState[]): number[] {
  const sorted = rankPlayers(players);
  const top = sorted[0];
  return sorted
    .filter(
      (p) =>
        p.bank === top.bank &&
        p.stats.relicsClaimed === top.stats.relicsClaimed &&
        p.stats.busts === top.stats.busts,
    )
    .map((p) => p.seatIndex);
}

function finishRound(
  s: GreedState,
  endReason: GreedRoundEndReason,
  bustHazard: GreedHazardKind | null,
  bustedMap: Map<number, number>,
  rng: () => number,
): void {
  const summary: GreedRoundSummary = {
    round: s.round,
    endReason,
    bustHazard,
    pathLength: s.path.length,
    results: s.players.map((p) => ({
      seat: p.seatIndex,
      gained: p.roundGained,
      lost: bustedMap.get(p.seatIndex) ?? 0,
      relics: p.roundRelics,
      busted: p.bustedThisRound,
    })),
  };

  for (const p of s.players) {
    p.history.push({
      gained: p.roundGained,
      busted: p.bustedThisRound,
      relics: p.roundRelics,
    });
  }

  s.roundHistory.push(summary);
  if (s.lastStep) {
    s.lastStep.roundEnd = {
      ...summary,
      results: summary.results.map((r) => ({ ...r })),
    };
    s.lastStep.pathSnapshot = clonePath(s.path);
  }

  const endSeq = nextSeq(s);
  pushEvent(s, {
    seq: endSeq,
    round: s.round,
    step: s.step,
    kind: 'round_end',
    endReason,
    bustHazard,
  });

  if (endReason === 'all_retreated') {
    pushLog(s, `第 ${s.round} 轮结束：全员安全撤离秘境`);
  } else if (endReason === 'deck_empty') {
    pushLog(s, `第 ${s.round} 轮结束：秘境通道已探至尽头，留守者带宝返回`);
  }

  if (s.round >= s.config.rounds) {
    s.phase = 'finished';
    s.winners = computeWinners(s.players);
    const winNames = s.winners
      .map((seat) => s.players.find((p) => p.seatIndex === seat)?.nickname ?? '')
      .join('、');
    const gameSeq = nextSeq(s);
    pushEvent(s, {
      seq: gameSeq,
      round: s.round,
      step: s.step,
      kind: 'game_end',
      winners: [...s.winners],
    });
    pushLog(s, `探险全部结束！获胜者：${winNames}`);
    return;
  }

  // Unflipped relics stay in the deck; unclaimed relics left on the path are lost.
  const carryOverRelics = s.deck.filter((c) => c.kind === 'relic');
  startRound(s, s.round + 1, carryOverRelics, rng);
}

export function applyGreed(
  state: GreedState,
  seat: number,
  action: GreedAction,
  rng: () => number = Math.random,
): GreedState {
  if (state.phase !== 'decide') {
    throw new Error('本局探险已经结束');
  }
  const s = cloneState(state);
  const actor = s.players.find((p) => p.seatIndex === seat);
  if (!actor) {
    throw new Error('你不在这局里');
  }
  if (!actor.inTemple) {
    throw new Error('你已离开本轮秘境，请等待其他探险者');
  }
  if (!action || action.type !== 'decide' || typeof action.go !== 'boolean') {
    throw new Error('探险操作格式不对');
  }

  actor.choice = action.go ? 'explore' : 'retreat';

  const activePlayers = s.players.filter((p) => p.inTemple);
  if (activePlayers.some((p) => p.choice === null)) {
    return s;
  }

  const stepChoices = activePlayers.map((p) => ({
    seat: p.seatIndex,
    go: p.choice === 'explore',
  }));
  const retreaters = activePlayers.filter((p) => p.choice === 'retreat');
  const explorers = activePlayers.filter((p) => p.choice === 'explore');

  // Step 1: Process simultaneous retreaters first.
  const retreatOutcomes: GreedRetreatOutcome[] = [];
  if (retreaters.length > 0) {
    const pathGems = greedPathGems(s.path);
    const pathShare = Math.floor(pathGems / retreaters.length);
    drainPathGems(s.path, pathShare * retreaters.length);

    let soloRelicGems = 0;
    const soloRelicNames: string[] = [];
    if (retreaters.length === 1) {
      const sole = retreaters[0];
      const unclaimed = greedUnclaimedRelics(s.path);
      for (const item of unclaimed) {
        if (item.card.kind !== 'relic') continue;
        item.claimedBy = sole.seatIndex;
        const val = greedRelicValue(s.relicsClaimedTotal, s.config.rounds);
        s.relicsClaimedTotal += 1;
        soloRelicGems += val;
        soloRelicNames.push(item.card.name);
        sole.roundRelics += 1;
        sole.stats.relicsClaimed += 1;
        sole.stats.relicGems += val;
      }
    }

    for (const p of retreaters) {
      const pocketHaul = p.pocket;
      const relicBonus = retreaters.length === 1 ? soloRelicGems : 0;
      const relicsTaken = retreaters.length === 1 ? [...soloRelicNames] : [];
      const totalHaul = pocketHaul + pathShare + relicBonus;
      p.bank += totalHaul;
      p.roundGained += totalHaul;
      p.pocket = 0;
      p.inTemple = false;
      p.choice = null;
      p.stats.safeRetreats += 1;
      p.stats.pathGemsTaken += pathShare;
      if (totalHaul > p.stats.maxSingleBank) {
        p.stats.maxSingleBank = totalHaul;
      }
      retreatOutcomes.push({
        seat: p.seatIndex,
        pocket: pocketHaul,
        pathShare,
        relicGems: relicBonus,
        relicsClaimed: relicsTaken,
        totalBanked: totalHaul,
      });
    }

    if (retreaters.length === 1) {
      const r = retreatOutcomes[0];
      const name = retreaters[0].nickname;
      const relicText =
        r.relicsClaimed.length > 0
          ? `，独吞圣物「${r.relicsClaimed.join('、')}」(+${r.relicGems})`
          : '';
      pushLog(
        s,
        `${name} 独自撤退，收入 +${r.totalBanked} 宝石（手头 ${r.pocket} + 通道 ${r.pathShare}${relicText ? ` + 圣物 ${r.relicGems}` : ''}）`,
      );
    } else {
      const names = retreaters.map((p) => p.nickname).join('、');
      pushLog(
        s,
        `${names} 同时撤退，均分通道宝石（每人 +${pathShare}，各自手头宝石落袋）`,
      );
    }
  }

  // Step 2: Check whether anyone stayed inside.
  if (explorers.length === 0) {
    const seq = nextSeq(s);
    pushEvent(s, {
      seq,
      round: s.round,
      step: s.step,
      kind: 'resolve',
      retreaters: retreatOutcomes.map((r) => ({
        seat: r.seat,
        haul: r.pocket + r.pathShare + r.relicGems,
        relics: r.relicsClaimed.length,
      })),
      exploringSeats: [],
      flipped: null,
      explorerShare: 0,
      bustHazard: null,
    });
    s.lastStep = {
      seq,
      round: s.round,
      step: s.step,
      choices: stepChoices,
      retreaters: retreatOutcomes,
      flipped: null,
      explorerShare: 0,
      explorerRemainder: 0,
      bustHazard: null,
      bustedSeats: [],
      roundEnd: null,
      pathSnapshot: clonePath(s.path),
    };
    finishRound(s, 'all_retreated', null, new Map(), rng);
    return s;
  }

  // Step 3: Guard against deck exhaustion (safely return remaining explorers).
  if (s.deck.length === 0) {
    const pathGems = greedPathGems(s.path);
    const share = Math.floor(pathGems / explorers.length);
    drainPathGems(s.path, share * explorers.length);
    for (const p of explorers) {
      let relicBonus = 0;
      if (explorers.length === 1) {
        for (const item of greedUnclaimedRelics(s.path)) {
          if (item.card.kind !== 'relic') continue;
          item.claimedBy = p.seatIndex;
          const val = greedRelicValue(s.relicsClaimedTotal, s.config.rounds);
          s.relicsClaimedTotal += 1;
          relicBonus += val;
          p.roundRelics += 1;
          p.stats.relicsClaimed += 1;
          p.stats.relicGems += val;
        }
      }
      const totalHaul = p.pocket + share + relicBonus;
      p.bank += totalHaul;
      p.roundGained += totalHaul;
      p.pocket = 0;
      p.inTemple = false;
      p.choice = null;
      p.stats.safeRetreats += 1;
      p.stats.pathGemsTaken += share;
      if (totalHaul > p.stats.maxSingleBank) p.stats.maxSingleBank = totalHaul;
    }
    const seq = nextSeq(s);
    pushEvent(s, {
      seq,
      round: s.round,
      step: s.step,
      kind: 'resolve',
      retreaters: retreatOutcomes.map((r) => ({
        seat: r.seat,
        haul: r.pocket + r.pathShare + r.relicGems,
        relics: r.relicsClaimed.length,
      })),
      exploringSeats: explorers.map((p) => p.seatIndex),
      flipped: null,
      explorerShare: 0,
      bustHazard: null,
    });
    s.lastStep = {
      seq,
      round: s.round,
      step: s.step,
      choices: stepChoices,
      retreaters: retreatOutcomes,
      flipped: null,
      explorerShare: 0,
      explorerRemainder: 0,
      bustHazard: null,
      bustedSeats: [],
      roundEnd: null,
      pathSnapshot: clonePath(s.path),
    };
    finishRound(s, 'deck_empty', null, new Map(), rng);
    return s;
  }

  // Step 4: Flip next chamber card for remaining explorers.
  const nextCard = s.deck.pop()!;
  s.step += 1;
  let explorerShare = 0;
  let explorerRemainder = 0;
  let bustHazard: GreedHazardKind | null = null;
  const bustedSeats: Array<{ seat: number; lost: number }> = [];
  const bustedMap = new Map<number, number>();
  const seenHazardsBefore = greedSeenHazardCounts(s.path);

  const flippedCard: GreedPathCard = {
    card: nextCard,
    gemsLeft: 0,
    claimedBy: null,
    step: s.step,
  };

  if (nextCard.kind === 'treasure') {
    explorerShare = Math.floor(nextCard.value / explorers.length);
    explorerRemainder = nextCard.value % explorers.length;
    flippedCard.gemsLeft = explorerRemainder;
    s.path.push(flippedCard);
    for (const p of explorers) {
      p.pocket += explorerShare;
      p.choice = null;
    }
    pushLog(
      s,
      `第 ${s.step} 步翻出 ${nextCard.value} 宝石：${explorers.length} 人深入，每人 +${explorerShare}，通道留 ${explorerRemainder}`,
    );
  } else if (nextCard.kind === 'relic') {
    s.path.push(flippedCard);
    for (const p of explorers) {
      p.choice = null;
    }
    pushLog(s, `第 ${s.step} 步出现圣物「${nextCard.name}」（下位独自撤退者独得！）`);
  } else {
    const h = nextCard.hazard;
    if ((seenHazardsBefore[h] ?? 0) >= 1) {
      // Duplicate hazard triggers round collapse.
      bustHazard = h;
      flippedCard.bust = true;
      s.path.push(flippedCard);
      s.removedHazards[h] = Math.min(
        GREED_COPIES_PER_HAZARD,
        (s.removedHazards[h] ?? 0) + 1,
      );
      for (const p of explorers) {
        const lost = p.pocket;
        p.pocket = 0;
        p.inTemple = false;
        p.choice = null;
        p.bustedThisRound = true;
        p.stats.busts += 1;
        p.stats.lostGems += lost;
        bustedSeats.push({ seat: p.seatIndex, lost });
        bustedMap.set(p.seatIndex, lost);
      }
      pushLog(
        s,
        `第 ${s.step} 步再遇「${GREED_HAZARD_META[h].name}」导致塌方！${explorers.length} 位留守探险者手头宝石归零`,
      );
    } else {
      s.path.push(flippedCard);
      for (const p of explorers) {
        p.choice = null;
      }
      pushLog(
        s,
        `第 ${s.step} 步遇到「${GREED_HAZARD_META[h].name}」（警告 1/2，再出同种将塌方）`,
      );
    }
  }

  const seq = nextSeq(s);
  pushEvent(s, {
    seq,
    round: s.round,
    step: s.step,
    kind: 'resolve',
    retreaters: retreatOutcomes.map((r) => ({
      seat: r.seat,
      haul: r.pocket + r.pathShare + r.relicGems,
      relics: r.relicsClaimed.length,
    })),
    exploringSeats: explorers.map((p) => p.seatIndex),
    flipped: { ...flippedCard, card: { ...flippedCard.card } },
    explorerShare,
    bustHazard,
  });

  s.lastStep = {
    seq,
    round: s.round,
    step: s.step,
    choices: stepChoices,
    retreaters: retreatOutcomes,
    flipped: { ...flippedCard, card: { ...flippedCard.card } },
    explorerShare,
    explorerRemainder,
    bustHazard,
    bustedSeats,
    roundEnd: null,
    pathSnapshot: clonePath(s.path),
  };

  if (bustHazard !== null) {
    finishRound(s, 'bust', bustHazard, bustedMap, rng);
  }

  return s;
}

export function projectGreed(s: GreedState, viewer: number | null): GreedView {
  const maskBanks = s.config.hideBank && s.phase !== 'finished';
  const me = s.players.find((p) => p.seatIndex === viewer) ?? null;

  const canSeeSeatBank = (seat: number) => !maskBanks || seat === viewer;

  return {
    phase: s.phase,
    config: { ...s.config },
    round: s.round,
    totalRounds: s.config.rounds,
    step: s.step,
    seq: s.seq,
    path: clonePath(s.path),
    deckCount: s.deck.length,
    removedHazards: { ...s.removedHazards },
    relicsInDeckCount: s.deck.filter((c) => c.kind === 'relic').length,
    relicsClaimedTotal: s.relicsClaimedTotal,
    nextRelicValue: greedRelicValue(s.relicsClaimedTotal, s.config.rounds),
    lastStep: s.lastStep
      ? {
          ...s.lastStep,
          choices: s.lastStep.choices.map((c) => ({ ...c })),
          retreaters: s.lastStep.retreaters.map((r) => ({
            ...r,
            relicsClaimed: [...r.relicsClaimed],
            totalBanked: canSeeSeatBank(r.seat) ? r.totalBanked : null,
          })),
          flipped: s.lastStep.flipped
            ? { ...s.lastStep.flipped, card: { ...s.lastStep.flipped.card } }
            : null,
          bustedSeats: s.lastStep.bustedSeats.map((b) => ({ ...b })),
          roundEnd: s.lastStep.roundEnd
            ? {
                ...s.lastStep.roundEnd,
                results: s.lastStep.roundEnd.results.map((r) => ({
                  ...r,
                  gained: canSeeSeatBank(r.seat) ? r.gained : null,
                })),
              }
            : null,
          pathSnapshot: clonePath(s.lastStep.pathSnapshot),
        }
      : null,
    roundHistory: s.roundHistory.map((rh) => ({
      ...rh,
      results: rh.results.map((r) => ({
        ...r,
        gained: canSeeSeatBank(r.seat) ? r.gained : null,
      })),
    })),
    winners: [...s.winners],
    events: s.events.map((e) => ({ ...e })),
    log: [...s.log],
    viewer,
    myChoice: me ? me.choice : null,
    myBank: me ? me.bank : null,
    players: s.players.map((p) => ({
      seatIndex: p.seatIndex,
      userId: p.userId,
      nickname: p.nickname,
      avatarId: p.avatarId,
      isBot: p.isBot,
      bank: canSeeSeatBank(p.seatIndex) ? p.bank : null,
      pocket: p.pocket,
      inTemple: p.inTemple,
      decided: p.choice !== null,
      bustedThisRound: p.bustedThisRound,
      relicsClaimed: p.stats.relicsClaimed,
      history: p.history.map((h) => ({
        ...h,
        gained: canSeeSeatBank(p.seatIndex) ? h.gained : null,
      })),
      stats: { ...p.stats },
    })),
  };
}

export function greedActiveSeats(s: GreedState): number[] {
  if (s.phase !== 'decide') return [];
  return s.players
    .filter((p) => p.inTemple && p.choice === null)
    .map((p) => p.seatIndex);
}

export function greedLegalActions(s: GreedState, seat: number): GreedAction[] {
  if (s.phase !== 'decide') return [];
  const p = s.players.find((x) => x.seatIndex === seat);
  if (!p || !p.inTemple) return [];
  return [
    { type: 'decide', go: true },
    { type: 'decide', go: false },
  ];
}

export const greedEngine: GameEngine<GreedState, GreedAction, GreedConfig, GreedView> = {
  gameType: 'greed',
  supportsBotLevels: true,
  getDefaultConfig: () => ({ rounds: 5, hideBank: true }),
  normalizeConfig: normalizeGreedConfig,
  createInitialState: (seats, config, rng) => createGreed(seats, config, rng),
  projectStateForViewer: projectGreed,
  getCurrentTurnSeat: (s) => greedActiveSeats(s)[0] ?? null,
  getActiveSeats: greedActiveSeats,
  getLegalActions: greedLegalActions,
  applyAction: (s, seat, action, rng) => {
    const next = applyGreed(s, seat, action, rng);
    return { state: next, finished: next.phase === 'finished' };
  },
  chooseBotAction: (s, seat, rng, level?: BotLevel) =>
    greedActiveSeats(s).includes(seat)
      ? greedBot(projectGreed(s, seat), level ?? 'normal', rng ?? Math.random)
      : null,
  extractMatchResult(s) {
    const sorted = rankPlayers(s.players);
    let rank = 1;
    const participants = sorted.map((p, idx) => {
      if (idx > 0) {
        const prev = sorted[idx - 1];
        if (
          prev.bank !== p.bank ||
          prev.stats.relicsClaimed !== p.stats.relicsClaimed ||
          prev.stats.busts !== p.stats.busts
        ) {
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
        score: p.bank,
        stats: {
          gems: p.bank,
          relics: p.stats.relicsClaimed,
          busts: p.stats.busts,
          safeRetreats: p.stats.safeRetreats,
          lostGems: p.stats.lostGems,
        },
      };
    });
    return {
      winnerSeatIndex: participants[0].seatIndex,
      participants,
    };
  },
};

export { GREED_BOT_DESCRIPTIONS };
