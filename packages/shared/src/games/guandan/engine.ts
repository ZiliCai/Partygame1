import type { GameEngine } from '../../engine/types.js';
import type { BotLevel, MatchParticipantResult, RoomSeat } from '../../types/common.js';
import { chooseGdBotAction } from './bot.js';
import { applyGdAction, gdLegalActions, normalizeGdConfig, startGdHand } from './rules.js';
import type { GdAction, GdConfig, GdPlayer, GdState, GdView } from './types.js';

export function createGdState(seats: RoomSeat[], config: GdConfig, rng: () => number = Math.random): GdState {
  const ordered = [...seats].sort((a, b) => a.seatIndex - b.seatIndex).slice(0, 4);
  const players: GdPlayer[] = ordered.map((seat, i) => ({
    seatIndex: seat.seatIndex,
    userId: seat.userId,
    nickname: seat.nickname,
    avatarId: seat.avatarId,
    isBot: seat.isBot,
    team: (i % 2) as 0 | 1,
    hand: [],
    lastAction: null,
    place: null,
    firstOuts: 0,
    bombsPlayed: 0,
    tributesPaid: 0,
    cardsPlayed: 0,
  }));
  const s: GdState = {
    phase: 'playing',
    config: { ...config },
    handNumber: 0,
    levels: [0, 0],
    level: 0,
    levelTeam: 0,
    currentSeat: players[0].seatIndex,
    trick: null,
    passed: [],
    finishOrder: [],
    tributes: [],
    resisted: false,
    lastPlay: null,
    discards: [],
    lastHand: null,
    winnerTeam: null,
    readyNext: [],
    players,
    seq: 0,
    log: [],
  };
  startGdHand(s, rng);
  return s;
}

export function projectGdState(s: GdState, viewer: number | null): GdView {
  const reveal = s.phase === 'hand_over' || s.phase === 'finished';
  const me = viewer !== null ? s.players.find((p) => p.seatIndex === viewer) : undefined;
  const { players, ...rest } = structuredClone(s);
  return {
    ...rest,
    players: players.map(({ hand, ...p }) => ({ ...p, handCount: hand.length, revealedHand: reveal || p.place !== null ? [...hand] : null })),
    viewer,
    myHand: me ? [...me.hand] : [],
  };
}

function activeSeats(s: GdState): number[] {
  if (s.phase === 'finished') return [];
  if (s.phase === 'hand_over') {
    const humans = s.players.filter((p) => !p.isBot && !s.readyNext.includes(p.seatIndex));
    if (humans.length) return humans.map((p) => p.seatIndex);
    return s.players.filter((p) => !s.readyNext.includes(p.seatIndex)).map((p) => p.seatIndex);
  }
  return [s.currentSeat];
}

export const guandanEngine: GameEngine<GdState, GdAction, GdConfig, GdView> = {
  gameType: 'guandan',
  supportsBotLevels: true,
  getDefaultConfig: () => ({ target: 12 }),
  normalizeConfig: normalizeGdConfig,
  createInitialState: (seats, config, rng) => createGdState(seats, normalizeGdConfig(config), rng ?? Math.random),
  projectStateForViewer: projectGdState,
  getCurrentTurnSeat: (s) => activeSeats(s)[0] ?? null,
  getActiveSeats: activeSeats,
  getLegalActions: gdLegalActions,
  applyAction: (s, seat, action, rng) => {
    const next = applyGdAction(s, seat, action, rng ?? Math.random);
    return { state: next, finished: next.phase === 'finished' };
  },
  chooseBotAction: (s, seat, rng, level?: BotLevel) =>
    activeSeats(s).includes(seat) ? chooseGdBotAction(s, seat, level ?? 'normal', rng ?? Math.random) : null,
  extractMatchResult(s) {
    const win = s.winnerTeam ?? (s.levels[0] >= s.levels[1] ? 0 : 1);
    const participants: MatchParticipantResult[] = [...s.players]
      .sort((a, b) => Number(b.team === win) - Number(a.team === win) || b.firstOuts - a.firstOuts || a.seatIndex - b.seatIndex)
      .map((p) => ({
        seatIndex: p.seatIndex,
        userId: p.userId,
        nickname: p.nickname,
        avatarId: p.avatarId,
        isBot: p.isBot,
        rank: p.team === win ? 1 : 2,
        score: s.levels[p.team],
        stats: { level: s.levels[p.team], firstOuts: p.firstOuts, bombs: p.bombsPlayed, tributes: p.tributesPaid, hands: s.handNumber },
      }));
    return { winnerSeatIndex: participants[0].seatIndex, participants };
  },
};
