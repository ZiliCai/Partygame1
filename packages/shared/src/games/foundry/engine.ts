import type { GameEngine } from '../../engine/types.js';
import type { BotLevel, MatchParticipantResult, RoomSeat } from '../../types/common.js';
import { foundryIncomeLevel, foundryIsCityActive, foundryIsMerchantActive } from './board.js';
import { chooseFoundryBotAction } from './bot.js';
import {
  applyFoundryAction,
  createFoundryState,
  foundryCurrentSeat,
} from './rules.js';
import type {
  FoundryAction,
  FoundryConfig,
  FoundryPublicPlayer,
  FoundryState,
  FoundryView,
} from './types.js';

export function projectFoundryForViewer(state: FoundryState, viewerSeatIndex: number | null): FoundryView {
  const viewer = viewerSeatIndex !== null ? state.players[viewerSeatIndex] ?? null : null;
  const publicPlayers: FoundryPublicPlayer[] = state.players.map((p) => ({
    seatIndex: p.seatIndex,
    userId: p.userId,
    nickname: p.nickname,
    avatarId: p.avatarId,
    isBot: p.isBot,
    cash: p.cash,
    spent: p.spent,
    vp: p.vp,
    incomePos: p.incomePos,
    income: foundryIncomeLevel(p.incomePos),
    handCount: p.hand.length,
    discardsCount: p.discards.length,
    mat: { ...p.mat },
    linksLeft: p.linksLeft,
    soldCount: p.soldCount,
    builtCount: p.builtCount,
  }));

  return {
    config: state.config,
    playerCount: state.playerCount,
    era: state.era,
    round: state.round,
    maxRounds: state.maxRounds,
    turnOrder: [...state.turnOrder],
    turnIdx: state.turnIdx,
    currentSeat: foundryCurrentSeat(state),
    actionsLeft: state.actionsLeft,
    phase: state.phase,
    bonusSeat: state.bonusSeat,
    debtSeat: state.debtSeat,
    debtOwed: state.debtOwed,
    coalMarket: state.coalMarket,
    ironMarket: state.ironMarket,
    drawDeckCount: state.drawDeck.length,
    cities: Object.fromEntries(
      Object.entries(state.cities)
        .filter(([id]) => foundryIsCityActive(id, state.playerCount))
        .map(([id, cs]) => [id, { slots: cs.slots.map((t) => (t ? { ...t } : null)) }]),
    ),
    merchants: Object.fromEntries(
      Object.entries(state.merchants)
        .filter(([id]) => foundryIsMerchantActive(id, state.playerCount))
        .map(([id, ms]) => [id, { slots: ms.slots.map((s) => ({ ...s })) }]),
    ),
    edges: Object.fromEntries(Object.entries(state.edges).map(([id, es]) => [id, { ...es }])),
    players: publicPlayers,
    myHand: viewer ? viewer.hand.map((c) => ({ ...c, industries: c.industries ? [...c.industries] : undefined })) : [],
    myDiscards: viewer ? viewer.discards.map((c) => ({ ...c, industries: c.industries ? [...c.industries] : undefined })) : [],
    winnerSeat: state.winnerSeat,
    seq: state.seq,
    events: state.events.map((e) => ({ ...e })),
  };
}

export const foundryEngine: GameEngine<FoundryState, FoundryAction, FoundryConfig, FoundryView> = {
  gameType: 'foundry',
  supportsBotLevels: true,

  getDefaultConfig(): FoundryConfig {
    return { mode: 'standard' };
  },

  normalizeConfig(raw: unknown): FoundryConfig {
    const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<FoundryConfig>;
    return {
      mode: r.mode === 'quick' ? 'quick' : 'standard',
    };
  },

  createInitialState(seats: RoomSeat[], config: FoundryConfig, rng = Math.random): FoundryState {
    return createFoundryState(seats, this.normalizeConfig(config), rng);
  },

  getLegalActions(state: FoundryState, seatIndex: number): FoundryAction[] {
    const act = chooseFoundryBotAction(state, seatIndex, () => 0.5, 'normal');
    return act ? [act] : [];
  },

  applyAction(state: FoundryState, seatIndex: number, action: FoundryAction, rng = Math.random) {
    const next = applyFoundryAction(state, seatIndex, action, rng);
    return {
      state: next,
      finished: next.phase === 'finished',
    };
  },

  chooseBotAction(state: FoundryState, seatIndex: number, rng = Math.random, level: BotLevel = 'normal'): FoundryAction | null {
    return chooseFoundryBotAction(state, seatIndex, rng, level);
  },

  getCurrentTurnSeat(state: FoundryState): number | null {
    return foundryCurrentSeat(state);
  },

  projectStateForViewer(state: FoundryState, viewerSeatIndex: number | null): FoundryView {
    return projectFoundryForViewer(state, viewerSeatIndex);
  },

  extractMatchResult(state: FoundryState): { winnerSeatIndex: number; participants: MatchParticipantResult[] } {
    const sorted = [...state.players].sort((a, b) => {
      if (b.vp !== a.vp) return b.vp - a.vp;
      const inc = foundryIncomeLevel(b.incomePos) - foundryIncomeLevel(a.incomePos);
      if (inc !== 0) return inc;
      return b.cash - a.cash;
    });
    const winnerSeatIndex = sorted[0]?.seatIndex ?? 0;
    const linksBySeat = new Array<number>(state.playerCount).fill(0);
    for (const es of Object.values(state.edges)) {
      if (es.canalOwner !== null) linksBySeat[es.canalOwner] += 1;
      if (es.railOwner !== null) linksBySeat[es.railOwner] += 1;
    }

    const participants: MatchParticipantResult[] = sorted.map((p, idx) => ({
      seatIndex: p.seatIndex,
      userId: p.userId,
      nickname: p.nickname,
      avatarId: p.avatarId,
      isBot: p.isBot,
      rank: idx + 1,
      score: p.vp,
      stats: {
        vp: p.vp,
        income: foundryIncomeLevel(p.incomePos),
        built: p.builtCount,
        sold: p.soldCount,
        links: linksBySeat[p.seatIndex] ?? 0,
      },
    }));

    return { winnerSeatIndex, participants };
  },
};
