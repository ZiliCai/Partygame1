import type { GameEngine } from '../../engine/types.js';
import type { BotLevel, MatchParticipantResult, RoomSeat } from '../../types/common.js';
import { chooseDengyanBotAction } from './bot.js';
import {
  applyDengyanAction,
  dengyanLegalActions,
  normalizeDengyanConfig,
  startDengyanRound,
} from './rules.js';
import type {
  DengyanAction,
  DengyanConfig,
  DengyanPlayer,
  DengyanPublicPlayer,
  DengyanState,
  DengyanView,
} from './types.js';

export function createDengyanState(
  seats: RoomSeat[],
  config: DengyanConfig,
  rng: () => number = Math.random,
): DengyanState {
  const ordered = [...seats].sort((a, b) => a.seatIndex - b.seatIndex).slice(0, 6);
  const players: DengyanPlayer[] = ordered.map((seat) => ({
    seatIndex: seat.seatIndex,
    userId: seat.userId,
    nickname: seat.nickname,
    avatarId: seat.avatarId,
    isBot: seat.isBot,
    hand: [],
    totalScore: 0,
    lastRoundDelta: 0,
    playsThisRound: 0,
    passedThisTrick: false,
    lastAction: null,
    roundsWon: 0,
    bombsPlayed: 0,
    shutoutsGiven: 0,
    shutoutsTaken: 0,
    cardsPlayed: 0,
  }));

  const firstDealer = players[Math.floor(rng() * players.length)]?.seatIndex ?? 0;

  const s: DengyanState = {
    phase: 'playing',
    config: { ...config },
    roundNumber: 0,
    dealerSeat: firstDealer,
    currentSeat: firstDealer,
    drawPile: [],
    trick: null,
    multiplier: 1,
    bombsThisRound: 0,
    lastDraw: null,
    lastPlay: null,
    discards: [],
    lastRoundWinner: null,
    lastRoundRows: [],
    readyNext: [],
    players,
    winners: [],
    seq: 0,
    log: [],
  };

  startDengyanRound(s, firstDealer, rng);
  return s;
}

export function projectDengyanState(s: DengyanState, viewerSeatIndex: number | null): DengyanView {
  const revealAll = s.phase !== 'playing';
  const players: DengyanPublicPlayer[] = s.players.map((p) => ({
    seatIndex: p.seatIndex,
    userId: p.userId,
    nickname: p.nickname,
    avatarId: p.avatarId,
    isBot: p.isBot,
    handCount: p.hand.length,
    revealedHand: revealAll ? [...p.hand] : null,
    totalScore: p.totalScore,
    lastRoundDelta: p.lastRoundDelta,
    playsThisRound: p.playsThisRound,
    passedThisTrick: p.passedThisTrick,
    lastAction: p.lastAction,
    roundsWon: p.roundsWon,
    bombsPlayed: p.bombsPlayed,
    shutoutsGiven: p.shutoutsGiven,
    shutoutsTaken: p.shutoutsTaken,
    cardsPlayed: p.cardsPlayed,
  }));

  const me = viewerSeatIndex !== null ? s.players.find((p) => p.seatIndex === viewerSeatIndex) : undefined;

  return {
    phase: s.phase,
    config: { ...s.config },
    roundNumber: s.roundNumber,
    dealerSeat: s.dealerSeat,
    currentSeat: s.currentSeat,
    drawPileCount: s.drawPile.length,
    trick: s.trick ? { ...s.trick, cards: [...s.trick.cards], combo: { ...s.trick.combo } } : null,
    multiplier: s.multiplier,
    bombsThisRound: s.bombsThisRound,
    lastDraw: s.lastDraw ? { ...s.lastDraw } : null,
    lastPlay: s.lastPlay
      ? { ...s.lastPlay, cards: [...s.lastPlay.cards], combo: { ...s.lastPlay.combo } }
      : null,
    // Rooms saved before this field existed have none yet.
    discards: (s.discards ?? []).map((d) => ({ ...d, cards: [...d.cards] })),
    lastRoundWinner: s.lastRoundWinner,
    lastRoundRows: s.lastRoundRows.map((r) => ({ ...r })),
    readyNext: [...s.readyNext],
    players,
    winners: [...s.winners],
    seq: s.seq,
    log: [...s.log],
    viewer: viewerSeatIndex,
    myHand: me ? [...me.hand] : [],
  };
}

function activeSeats(s: DengyanState): number[] {
  if (s.phase === 'finished') return [];
  if (s.phase === 'round_over') {
    const pendingHumans = s.players.filter((p) => !p.isBot && !s.readyNext.includes(p.seatIndex));
    if (pendingHumans.length > 0) return pendingHumans.map((p) => p.seatIndex);
    return s.players.filter((p) => !s.readyNext.includes(p.seatIndex)).map((p) => p.seatIndex);
  }
  return [s.currentSeat];
}

export const dengyanEngine: GameEngine<DengyanState, DengyanAction, DengyanConfig, DengyanView> = {
  gameType: 'dengyan',
  supportsBotLevels: true,
  getDefaultConfig: () => ({
    totalRounds: 3,
    maxMultiplier: 16,
  }),
  normalizeConfig: normalizeDengyanConfig,
  createInitialState: (seats, config, rng) => createDengyanState(seats, normalizeDengyanConfig(config), rng ?? Math.random),
  projectStateForViewer: projectDengyanState,
  getCurrentTurnSeat: (s) => activeSeats(s)[0] ?? null,
  getActiveSeats: activeSeats,
  getLegalActions: dengyanLegalActions,
  applyAction: (s, seat, action, rng) => {
    const next = applyDengyanAction(s, seat, action, rng ?? Math.random);
    return { state: next, finished: next.phase === 'finished' };
  },
  chooseBotAction: (s, seat, rng, level?: BotLevel) =>
    activeSeats(s).includes(seat) ? chooseDengyanBotAction(s, seat, level ?? 'normal', rng ?? Math.random) : null,
  extractMatchResult(s) {
    const sorted = [...s.players].sort(
      (a, b) => b.totalScore - a.totalScore || b.roundsWon - a.roundsWon || a.seatIndex - b.seatIndex,
    );

    const participants: MatchParticipantResult[] = [];
    let rank = 1;
    sorted.forEach((p, idx) => {
      if (idx > 0 && sorted[idx - 1].totalScore !== p.totalScore) {
        rank = idx + 1;
      }
      participants.push({
        seatIndex: p.seatIndex,
        userId: p.userId,
        nickname: p.nickname,
        avatarId: p.avatarId,
        isBot: p.isBot,
        rank,
        score: p.totalScore,
        stats: {
          score: p.totalScore,
          roundsWon: p.roundsWon,
          bombs: p.bombsPlayed,
          shutoutsGiven: p.shutoutsGiven,
          shutoutsTaken: p.shutoutsTaken,
          cardsPlayed: p.cardsPlayed,
        },
      });
    });

    const topCount = participants.filter((p) => p.rank === 1).length;
    return {
      winnerSeatIndex: topCount === 1 ? participants[0].seatIndex : -1,
      participants,
    };
  },
};
