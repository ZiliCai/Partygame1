import type { GameEngine } from '../../engine/types.js';
import type { BotLevel, MatchParticipantResult, RoomSeat } from '../../types/common.js';
import { chooseHoldemBotAction } from './bot.js';
import { describeCurrentHand } from './evaluator.js';
import {
  alivePlayers,
  applyHoldemAction,
  holdemLegalActions,
  normalizeHoldemConfig,
  startNewHand,
} from './rules.js';
import type {
  HoldemAction,
  HoldemConfig,
  HoldemPlayer,
  HoldemPublicPlayer,
  HoldemState,
  HoldemView,
} from './types.js';

export function createHoldemState(
  seats: RoomSeat[],
  config: HoldemConfig,
  rng: () => number = Math.random,
): HoldemState {
  const ordered = [...seats].sort((a, b) => a.seatIndex - b.seatIndex).slice(0, 8);
  const players: HoldemPlayer[] = ordered.map((seat) => ({
    seatIndex: seat.seatIndex,
    userId: seat.userId,
    nickname: seat.nickname,
    avatarId: seat.avatarId,
    isBot: seat.isBot,
    chips: config.startingChips,
    streetBet: 0,
    handBet: 0,
    hole: null,
    folded: false,
    allIn: false,
    eliminated: false,
    eliminatedOrder: 0,
    actedThisStreet: false,
    revealed: false,
    lastAction: null,
    showdownHandName: null,
    lastHandDelta: 0,
    handsPlayed: 0,
    handsWon: 0,
    showdownsWon: 0,
    biggestPotWon: 0,
    allIns: 0,
  }));

  const firstDealerIdx = players.length > 0 ? Math.floor(rng() * players.length) : 0;
  const dealerSeat = players[firstDealerIdx]?.seatIndex ?? 0;

  const s: HoldemState = {
    phase: 'playing',
    config: { ...config },
    handNumber: 0,
    smallBlind: config.smallBlind,
    bigBlind: config.smallBlind * 2,
    street: 'preflop',
    deck: [],
    community: [],
    dealerSeat,
    sbSeat: dealerSeat,
    bbSeat: dealerSeat,
    currentSeat: null,
    currentBet: 0,
    minRaiseDelta: config.smallBlind * 2,
    raiseLockedSeats: [],
    pots: [],
    lastAwards: [],
    readyNext: [],
    players,
    nextEliminatedOrder: 1,
    winners: [],
    seq: 0,
    log: [],
  };

  startNewHand(s, rng, true);
  return s;
}

export function projectHoldemState(s: HoldemState, viewerSeatIndex: number | null): HoldemView {
  const players: HoldemPublicPlayer[] = s.players.map((p) => {
    const canSee = p.seatIndex === viewerSeatIndex || p.revealed;
    return {
      seatIndex: p.seatIndex,
      userId: p.userId,
      nickname: p.nickname,
      avatarId: p.avatarId,
      isBot: p.isBot,
      chips: p.chips,
      streetBet: p.streetBet,
      handBet: p.handBet,
      hole: canSee && p.hole ? [p.hole[0], p.hole[1]] : null,
      hasCards: p.hole !== null && !p.folded && !p.eliminated,
      folded: p.folded,
      allIn: p.allIn,
      eliminated: p.eliminated,
      eliminatedOrder: p.eliminatedOrder,
      actedThisStreet: p.actedThisStreet,
      revealed: p.revealed,
      lastAction: p.lastAction,
      showdownHandName: p.showdownHandName,
      lastHandDelta: p.lastHandDelta,
      handsPlayed: p.handsPlayed,
      handsWon: p.handsWon,
      showdownsWon: p.showdownsWon,
      biggestPotWon: p.biggestPotWon,
      allIns: p.allIns,
    };
  });

  const totalPot = s.players.reduce((sum, p) => sum + p.handBet, 0);
  const viewerPlayer = viewerSeatIndex !== null ? s.players.find((p) => p.seatIndex === viewerSeatIndex) : undefined;
  let myHandLabel: string | null = null;
  let myBestFive: number[] = [];
  if (viewerPlayer && viewerPlayer.hole && !viewerPlayer.eliminated) {
    const preview = describeCurrentHand(viewerPlayer.hole, s.community);
    myHandLabel = preview.label || null;
    myBestFive = preview.bestFive;
  }

  return {
    phase: s.phase,
    config: { ...s.config },
    handNumber: s.handNumber,
    smallBlind: s.smallBlind,
    bigBlind: s.bigBlind,
    street: s.street,
    community: [...s.community],
    dealerSeat: s.dealerSeat,
    sbSeat: s.sbSeat,
    bbSeat: s.bbSeat,
    currentSeat: s.currentSeat,
    currentBet: s.currentBet,
    minRaiseDelta: s.minRaiseDelta,
    raiseLockedSeats: [...s.raiseLockedSeats],
    pots: s.pots.map((pot) => ({ amount: pot.amount, eligibleSeats: [...pot.eligibleSeats] })),
    lastAwards: s.lastAwards.map((a) => ({
      potIndex: a.potIndex,
      amount: a.amount,
      winners: [...a.winners],
      handName: a.handName,
      bestFive: [...a.bestFive],
    })),
    readyNext: [...s.readyNext],
    players,
    nextEliminatedOrder: s.nextEliminatedOrder,
    winners: [...s.winners],
    seq: s.seq,
    log: [...s.log],
    viewer: viewerSeatIndex,
    totalPot,
    myHandLabel,
    myBestFive,
  };
}

function activeSeats(s: HoldemState): number[] {
  if (s.phase === 'finished') return [];
  if (s.phase === 'hand_over') {
    const alive = alivePlayers(s);
    const pendingHumans = alive.filter((p) => !p.isBot && !s.readyNext.includes(p.seatIndex));
    if (pendingHumans.length > 0) {
      // Wait for humans to click next_hand; bots only need to auto-advance when no humans remain.
      return pendingHumans.map((p) => p.seatIndex);
    }
    return alive.filter((p) => !s.readyNext.includes(p.seatIndex)).map((p) => p.seatIndex);
  }
  return s.currentSeat !== null ? [s.currentSeat] : [];
}

export const holdemEngine: GameEngine<HoldemState, HoldemAction, HoldemConfig, HoldemView> = {
  gameType: 'holdem',
  supportsBotLevels: true,
  getDefaultConfig: () => ({
    mode: 'hands',
    handLimit: 12,
    startingChips: 1000,
    smallBlind: 10,
  }),
  normalizeConfig: normalizeHoldemConfig,
  createInitialState: (seats, config, rng) => createHoldemState(seats, normalizeHoldemConfig(config), rng ?? Math.random),
  projectStateForViewer: projectHoldemState,
  getCurrentTurnSeat: (s) => activeSeats(s)[0] ?? null,
  getActiveSeats: activeSeats,
  getLegalActions: holdemLegalActions,
  applyAction: (s, seat, action, rng) => {
    const next = applyHoldemAction(s, seat, action, rng ?? Math.random);
    return { state: next, finished: next.phase === 'finished' };
  },
  chooseBotAction: (s, seat, rng, level?: BotLevel) =>
    activeSeats(s).includes(seat) ? chooseHoldemBotAction(s, seat, level ?? 'normal', rng ?? Math.random) : null,
  extractMatchResult(s) {
    const sorted = [...s.players].sort((a, b) => {
      if (b.chips !== a.chips) return b.chips - a.chips;
      if (a.eliminated && b.eliminated && b.eliminatedOrder !== a.eliminatedOrder) {
        return b.eliminatedOrder - a.eliminatedOrder;
      }
      if (b.handsWon !== a.handsWon) return b.handsWon - a.handsWon;
      return a.seatIndex - b.seatIndex;
    });

    const participants: MatchParticipantResult[] = [];
    let currentRank = 1;
    sorted.forEach((p, idx) => {
      if (idx > 0) {
        const prev = sorted[idx - 1];
        const tied =
          p.chips === prev.chips &&
          (!p.eliminated || p.eliminatedOrder === prev.eliminatedOrder);
        if (!tied) currentRank = idx + 1;
      }
      participants.push({
        seatIndex: p.seatIndex,
        userId: p.userId,
        nickname: p.nickname,
        avatarId: p.avatarId,
        isBot: p.isBot,
        rank: currentRank,
        score: p.chips,
        stats: {
          chips: p.chips,
          profit: p.chips - s.config.startingChips,
          handsWon: p.handsWon,
          showdownsWon: p.showdownsWon,
          biggestPot: p.biggestPotWon,
          allIns: p.allIns,
        },
      });
    });

    const topRankCount = participants.filter((p) => p.rank === 1).length;
    return {
      winnerSeatIndex: topRankCount === 1 ? participants[0].seatIndex : -1,
      participants,
    };
  },
};
