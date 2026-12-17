import type { GameEngine } from '../../engine/types.js';
import type { BotLevel, MatchParticipantResult, RoomSeat } from '../../types/common.js';
import { chooseDdzBotAction } from './bot.js';
import { applyDdzAction, ddzLegalActions, normalizeDdzConfig, startDdzRound } from './rules.js';
import type { DdzAction, DdzConfig, DdzPlayer, DdzState, DdzView } from './types.js';

export function createDdzState(seats: RoomSeat[], config: DdzConfig, rng: () => number = Math.random): DdzState {
  const ordered = [...seats].sort((a, b) => a.seatIndex - b.seatIndex).slice(0, 3);
  const players: DdzPlayer[] = ordered.map((seat) => ({
    seatIndex: seat.seatIndex,
    userId: seat.userId,
    nickname: seat.nickname,
    avatarId: seat.avatarId,
    isBot: seat.isBot,
    hand: [],
    totalScore: 0,
    lastRoundDelta: 0,
    playsThisRound: 0,
    lastAction: null,
    roundsWon: 0,
    landlordRounds: 0,
    landlordWins: 0,
    bombsPlayed: 0,
    springs: 0,
    cardsPlayed: 0,
  }));
  const s: DdzState = {
    phase: 'bidding',
    config: { ...config },
    roundNumber: 0,
    currentSeat: players[0].seatIndex,
    landlord: null,
    bottom: [],
    bidding: null,
    trick: null,
    passesInRow: 0,
    multiplier: 1,
    bombsThisRound: 0,
    spring: null,
    lastPlay: null,
    discards: [],
    lastRoundRows: [],
    lastRoundWinners: [],
    readyNext: [],
    players,
    seq: 0,
    log: [],
  };
  startDdzRound(s, players[Math.floor(rng() * players.length)].seatIndex, rng);
  return s;
}

export function projectDdzState(s: DdzState, viewer: number | null): DdzView {
  const reveal = s.phase === 'round_over' || s.phase === 'finished';
  const me = viewer !== null ? s.players.find((p) => p.seatIndex === viewer) : undefined;
  return {
    ...structuredClone({ ...s, players: undefined, bottom: undefined }),
    players: s.players.map(({ hand, ...p }) => ({ ...p, handCount: hand.length, revealedHand: reveal ? [...hand] : null })),
    bottom: s.landlord !== null ? [...s.bottom] : [],
    viewer,
    myHand: me ? [...me.hand] : [],
  } as DdzView;
}

function activeSeats(s: DdzState): number[] {
  if (s.phase === 'finished') return [];
  if (s.phase === 'round_over') {
    const humans = s.players.filter((p) => !p.isBot && !s.readyNext.includes(p.seatIndex));
    if (humans.length) return humans.map((p) => p.seatIndex);
    return s.players.filter((p) => !s.readyNext.includes(p.seatIndex)).map((p) => p.seatIndex);
  }
  return [s.currentSeat];
}

export const doudizhuEngine: GameEngine<DdzState, DdzAction, DdzConfig, DdzView> = {
  gameType: 'doudizhu',
  supportsBotLevels: true,
  getDefaultConfig: () => ({ totalRounds: 6, maxMultiplier: 32 }),
  normalizeConfig: normalizeDdzConfig,
  createInitialState: (seats, config, rng) => createDdzState(seats, normalizeDdzConfig(config), rng ?? Math.random),
  projectStateForViewer: projectDdzState,
  getCurrentTurnSeat: (s) => activeSeats(s)[0] ?? null,
  getActiveSeats: activeSeats,
  getLegalActions: ddzLegalActions,
  applyAction: (s, seat, action, rng) => {
    const next = applyDdzAction(s, seat, action, rng ?? Math.random);
    return { state: next, finished: next.phase === 'finished' };
  },
  chooseBotAction: (s, seat, rng, level?: BotLevel) =>
    activeSeats(s).includes(seat) ? chooseDdzBotAction(s, seat, level ?? 'normal', rng ?? Math.random) : null,
  extractMatchResult(s) {
    const sorted = [...s.players].sort((a, b) => b.totalScore - a.totalScore || b.roundsWon - a.roundsWon || a.seatIndex - b.seatIndex);
    const participants: MatchParticipantResult[] = [];
    let rank = 1;
    sorted.forEach((p, i) => {
      if (i > 0 && sorted[i - 1].totalScore !== p.totalScore) rank = i + 1;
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
          landlordRounds: p.landlordRounds,
          landlordWins: p.landlordWins,
          bombs: p.bombsPlayed,
          springs: p.springs,
        },
      });
    });
    const top = participants.filter((p) => p.rank === 1).length;
    return { winnerSeatIndex: top === 1 ? participants[0].seatIndex : -1, participants };
  },
};
