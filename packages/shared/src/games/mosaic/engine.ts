import type { GameEngine } from '../../engine/types.js';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import { mosaicBot } from './bot.js';
import {
  MOSAIC_BOT_DESCRIPTIONS,
  MOSAIC_COLORS,
  MOSAIC_COLOR_META,
  MOSAIC_FACTORY_COUNT,
  MOSAIC_FLOOR_PENALTIES,
  MOSAIC_TILES_PER_COLOR,
  buildWallPattern,
} from './data.js';
import {
  mosaicCanPlaceOnRow,
  mosaicColForColor,
  mosaicEndgameBonuses,
  mosaicFloorPenalty,
  mosaicLegalActions,
  mosaicPlacementPoints,
} from './rules.js';
import type {
  MosaicAction,
  MosaicColor,
  MosaicConfig,
  MosaicEvent,
  MosaicPlayerState,
  MosaicRoundDelta,
  MosaicState,
  MosaicView,
} from './types.js';

const MOSAIC_EVENTS_MAX = 40;
const MOSAIC_LOG_MAX = 32;

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pushEvent(s: MosaicState, ev: MosaicEvent) {
  s.events.push(ev);
  if (s.events.length > MOSAIC_EVENTS_MAX) {
    s.events.splice(0, s.events.length - MOSAIC_EVENTS_MAX);
  }
}

function pushLog(s: MosaicState, line: string) {
  s.log.push(line);
  if (s.log.length > MOSAIC_LOG_MAX) {
    s.log.splice(0, s.log.length - MOSAIC_LOG_MAX);
  }
}

export function normalizeMosaicConfig(raw: unknown): MosaicConfig {
  const cfg = raw && typeof raw === 'object' ? (raw as Partial<MosaicConfig>) : {};
  return {
    wallPreset: cfg.wallPreset === 'latin' ? 'latin' : 'classic',
  };
}

function drawTileFromBag(s: MosaicState, rng: () => number): MosaicColor | null {
  if (s.bag.length === 0 && s.discard.length > 0) {
    s.bag = shuffle(s.discard, rng);
    s.discard = [];
  }
  return s.bag.pop() ?? null;
}

function dealFactories(s: MosaicState, rng: () => number) {
  const count = MOSAIC_FACTORY_COUNT[s.players.length] ?? 5;
  s.factories = [];
  for (let f = 0; f < count; f++) {
    const saucer: MosaicColor[] = [];
    for (let k = 0; k < 4; k++) {
      const tile = drawTileFromBag(s, rng);
      if (!tile) break;
      saucer.push(tile);
    }
    s.factories.push(saucer);
  }
  s.center = [];
  s.firstPlayerTokenInCenter = true;
}

function addFloorColorTile(s: MosaicState, player: MosaicPlayerState, color: MosaicColor) {
  if (player.floor.length < MOSAIC_FLOOR_PENALTIES.length) {
    player.floor.push(color);
  } else {
    s.discard.push(color);
  }
}

function addFirstTokenToFloor(s: MosaicState, player: MosaicPlayerState) {
  if (player.floor.length < MOSAIC_FLOOR_PENALTIES.length) {
    player.floor.push('first');
    return;
  }
  // Floor already holds 7 ceramic tiles; keep penalty capped at -14 and move excess ceramic tile to discard
  // so 100 ceramic tiles stay conserved while showing the first-player marker on the floor track.
  for (let i = player.floor.length - 1; i >= 0; i--) {
    const item = player.floor[i];
    if (item !== 'first') {
      s.discard.push(item);
      player.floor[i] = 'first';
      return;
    }
  }
}

function finalizeMatch(s: MosaicState) {
  for (const p of s.players) {
    const b = mosaicEndgameBonuses(p.wall, s.wallPattern);
    p.score += b.bonus;
    p.stats.rowsDone = b.rowsDone;
    p.stats.colsDone = b.colsDone;
    p.stats.setsDone = b.setsDone;
    if (s.lastRoundDeltas?.[p.seatIndex]) {
      s.lastRoundDeltas[p.seatIndex].bonusPts = b.bonus;
    }
  }

  const ranked = [...s.players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.stats.rowsDone !== a.stats.rowsDone) return b.stats.rowsDone - a.stats.rowsDone;
    if (a.stats.floorPenalty !== b.stats.floorPenalty) return a.stats.floorPenalty - b.stats.floorPenalty;
    return a.seatIndex - b.seatIndex;
  });

  const best = ranked[0];
  s.winners = ranked
    .filter(
      (p) =>
        p.score === best.score &&
        p.stats.rowsDone === best.stats.rowsDone &&
        p.stats.floorPenalty === best.stats.floorPenalty,
    )
    .map((p) => p.seatIndex);
  s.phase = 'finished';

  s.seq += 1;
  pushEvent(s, { seq: s.seq, round: s.round, kind: 'game_end', winners: [...s.winners] });
  const winNames = s.winners
    .map((seat) => s.players.find((p) => p.seatIndex === seat)?.nickname ?? '')
    .filter(Boolean)
    .join('、');
  pushLog(s, `终局大赏结算完成，${winNames} 荣膺本局琉璃宗师！`);
}

function resolveMosaicRound(s: MosaicState, rng: () => number) {
  const deltas: Record<number, MosaicRoundDelta> = {};

  for (const p of s.players) {
    let wallPts = 0;
    for (let r = 0; r < 5; r++) {
      const line = p.lines[r];
      const cap = r + 1;
      if (line.count === cap && line.color) {
        const col = mosaicColForColor(s.wallPattern, r, line.color);
        p.wall[r][col] = true;
        p.stats.tilesPlaced += 1;
        const pts = mosaicPlacementPoints(p.wall, r, col);
        wallPts += pts;
        p.score += pts;

        for (let k = 0; k < cap - 1; k++) {
          s.discard.push(line.color);
        }
        line.color = null;
        line.count = 0;
      }
    }

    const rawPen = mosaicFloorPenalty(p.floor.length);
    const before = p.score;
    p.score = Math.max(0, p.score + rawPen);
    const floorPts = p.score - before;
    p.stats.floorPenalty += Math.abs(rawPen);

    for (const item of p.floor) {
      if (item !== 'first') s.discard.push(item);
    }
    p.floor = [];

    deltas[p.seatIndex] = { wallPts, floorPts, bonusPts: 0 };
  }

  s.lastRoundDeltas = deltas;
  s.seq += 1;
  pushEvent(s, { seq: s.seq, round: s.round, kind: 'round_score', deltas });
  pushLog(
    s,
    `第 ${s.round} 轮拼贴结算：` +
      s.players
        .map((p) => {
          const d = deltas[p.seatIndex];
          return `${p.nickname} +${d.wallPts}${d.floorPts < 0 ? `${d.floorPts}` : ''} 分（总 ${p.score}）`;
        })
        .join('；'),
  );

  const rowCompleted = s.players.some((p) => p.wall.some((row) => row.every(Boolean)));
  if (rowCompleted) {
    finalizeMatch(s);
    return;
  }

  dealFactories(s, rng);
  if (s.factories.every((f) => f.length === 0)) {
    finalizeMatch(s);
    return;
  }

  s.round += 1;
  s.currentSeat = s.nextFirstPlayer;
}

export function createMosaic(
  seats: RoomSeat[],
  rawConfig: unknown,
  rng: () => number,
): MosaicState {
  if (seats.length < 2 || seats.length > 4) {
    throw new Error('《琉璃拼砖》支持 2–4 人游玩');
  }
  const config = normalizeMosaicConfig(rawConfig);
  const fullBag: MosaicColor[] = [];
  for (const color of MOSAIC_COLORS) {
    for (let i = 0; i < MOSAIC_TILES_PER_COLOR; i++) fullBag.push(color);
  }

  const players: MosaicPlayerState[] = seats
    .slice()
    .sort((a, b) => a.seatIndex - b.seatIndex)
    .map((seat) => ({
      seatIndex: seat.seatIndex,
      userId: seat.userId,
      nickname: seat.nickname,
      avatarId: seat.avatarId,
      isBot: seat.isBot,
      score: 0,
      lines: [0, 1, 2, 3, 4].map(() => ({ color: null, count: 0 })),
      wall: [0, 1, 2, 3, 4].map(() => [false, false, false, false, false]),
      floor: [],
      stats: {
        tilesPlaced: 0,
        rowsDone: 0,
        colsDone: 0,
        setsDone: 0,
        floorPenalty: 0,
        firstPicks: 0,
      },
    }));

  const state: MosaicState = {
    phase: 'draft',
    config,
    round: 1,
    turnCount: 0,
    seq: 0,
    currentSeat: players[0].seatIndex,
    nextFirstPlayer: players[0].seatIndex,
    firstPlayerTokenInCenter: true,
    wallPattern: buildWallPattern(config.wallPreset, rng),
    factories: [],
    center: [],
    bag: shuffle(fullBag, rng),
    discard: [],
    lastRoundDeltas: null,
    winners: [],
    events: [],
    log: [`琉璃工坊开窑！${players.length} 位工匠依次从圆盘与余料区取砖拼贴花墙。`],
    players,
  };

  dealFactories(state, rng);
  return state;
}

export function applyMosaic(
  state: MosaicState,
  seat: number,
  action: MosaicAction,
  rng: () => number,
): MosaicState {
  if (state.phase !== 'draft') {
    throw new Error('对局已经结束');
  }
  if (seat !== state.currentSeat) {
    const cur = state.players.find((p) => p.seatIndex === state.currentSeat);
    throw new Error(`现在轮到 ${cur?.nickname ?? ''} 取砖`);
  }
  if (!action || action.type !== 'pick') {
    throw new Error('未知操作');
  }
  if (!MOSAIC_COLORS.includes(action.color)) {
    throw new Error('无效的琉璃砖颜色');
  }

  const s: MosaicState = {
    ...state,
    wallPattern: state.wallPattern.map((r) => [...r]),
    factories: state.factories.map((f) => [...f]),
    center: [...state.center],
    bag: [...state.bag],
    discard: [...state.discard],
    lastRoundDeltas: state.lastRoundDeltas ? { ...state.lastRoundDeltas } : null,
    winners: [...state.winners],
    events: state.events.map((e) => ({ ...e })),
    log: [...state.log],
    players: state.players.map((p) => ({
      ...p,
      lines: p.lines.map((l) => ({ ...l })),
      wall: p.wall.map((w) => [...w]),
      floor: [...p.floor],
      stats: { ...p.stats },
    })),
  };

  const actor = s.players.find((p) => p.seatIndex === seat);
  if (!actor) throw new Error('座位不在对局中');

  const rowErr = mosaicCanPlaceOnRow(actor, s.wallPattern, action.color, action.targetRow);
  if (rowErr) throw new Error(rowErr);

  let pickedCount = 0;
  let tookFirst = false;

  if (action.source === 'center') {
    const remaining: MosaicColor[] = [];
    for (const t of s.center) {
      if (t === action.color) pickedCount += 1;
      else remaining.push(t);
    }
    if (pickedCount === 0) {
      throw new Error('中央余料区没有该颜色的琉璃砖');
    }
    s.center = remaining;
    if (s.firstPlayerTokenInCenter) {
      s.firstPlayerTokenInCenter = false;
      s.nextFirstPlayer = seat;
      actor.stats.firstPicks += 1;
      tookFirst = true;
      addFirstTokenToFloor(s, actor);
    }
  } else {
    if (!Number.isInteger(action.source) || action.source < 0 || action.source >= s.factories.length) {
      throw new Error('工坊圆盘编号无效');
    }
    const saucer = s.factories[action.source];
    const leftovers: MosaicColor[] = [];
    for (const t of saucer) {
      if (t === action.color) pickedCount += 1;
      else leftovers.push(t);
    }
    if (pickedCount === 0) {
      throw new Error('该工坊圆盘上没有这种颜色的琉璃砖');
    }
    s.factories[action.source] = [];
    s.center.push(...leftovers);
  }

  if (action.targetRow === -1) {
    for (let i = 0; i < pickedCount; i++) addFloorColorTile(s, actor, action.color);
  } else {
    const line = actor.lines[action.targetRow];
    const cap = action.targetRow + 1;
    const fit = Math.min(pickedCount, cap - line.count);
    line.color = action.color;
    line.count += fit;
    for (let i = 0; i < pickedCount - fit; i++) {
      addFloorColorTile(s, actor, action.color);
    }
  }

  s.turnCount += 1;
  s.seq += 1;
  pushEvent(s, {
    seq: s.seq,
    round: s.round,
    kind: 'pick',
    seat,
    source: action.source,
    color: action.color,
    count: pickedCount,
    targetRow: action.targetRow,
    tookFirst,
  });

  const clrName = MOSAIC_COLOR_META[action.color].name;
  const srcLabel = action.source === 'center' ? '中央余料区' : `${action.source + 1} 号圆盘`;
  const dstLabel = action.targetRow === -1 ? '直接弃至负分槽' : `放入第 ${action.targetRow + 1} 行`;
  pushLog(
    s,
    `${actor.nickname} 从${srcLabel}取走 ${pickedCount} 枚${clrName}砖${tookFirst ? '（兼拿先手牌）' : ''}，${dstLabel}`,
  );

  const roundDone = s.factories.every((f) => f.length === 0) && s.center.length === 0;
  if (roundDone) {
    resolveMosaicRound(s, rng);
  } else {
    const curIdx = s.players.findIndex((p) => p.seatIndex === seat);
    s.currentSeat = s.players[(curIdx + 1) % s.players.length].seatIndex;
  }

  return s;
}

export function projectMosaic(s: MosaicState, viewer: number | null): MosaicView {
  const discardCounts: Record<MosaicColor, number> = {
    cobalt: 0,
    amber: 0,
    crimson: 0,
    jade: 0,
    ink: 0,
  };
  for (const c of s.discard) discardCounts[c] += 1;

  return {
    phase: s.phase,
    config: { ...s.config },
    round: s.round,
    turnCount: s.turnCount,
    seq: s.seq,
    currentSeat: s.currentSeat,
    nextFirstPlayer: s.nextFirstPlayer,
    firstPlayerTokenInCenter: s.firstPlayerTokenInCenter,
    wallPattern: s.wallPattern.map((r) => [...r]),
    factories: s.factories.map((f) => [...f]),
    center: [...s.center],
    bagCount: s.bag.length,
    discardCount: s.discard.length,
    discardCounts,
    lastRoundDeltas: s.lastRoundDeltas ? { ...stateCloneDeltas(s.lastRoundDeltas) } : null,
    winners: [...s.winners],
    events: s.events.map((e) => ({ ...e })),
    log: [...s.log],
    players: s.players.map((p) => ({
      ...p,
      lines: p.lines.map((l) => ({ ...l })),
      wall: p.wall.map((w) => [...w]),
      floor: [...p.floor],
      stats: { ...p.stats },
    })),
    viewer,
  };
}

function stateCloneDeltas(src: Record<number, MosaicRoundDelta>): Record<number, MosaicRoundDelta> {
  const out: Record<number, MosaicRoundDelta> = {};
  for (const [k, v] of Object.entries(src)) {
    out[Number(k)] = { ...v };
  }
  return out;
}

export const mosaicEngine: GameEngine<MosaicState, MosaicAction, MosaicConfig, MosaicView> = {
  gameType: 'mosaic',
  supportsBotLevels: true,
  getDefaultConfig: () => ({ wallPreset: 'classic' }),
  normalizeConfig: normalizeMosaicConfig,
  createInitialState: (seats, config, rng) => createMosaic(seats, config, rng ?? Math.random),
  projectStateForViewer: projectMosaic,
  getCurrentTurnSeat: (s) => (s.phase === 'draft' ? s.currentSeat : null),
  getActiveSeats: (s) => (s.phase === 'draft' ? [s.currentSeat] : []),
  getLegalActions: mosaicLegalActions,
  applyAction: (s, seat, action, rng) => {
    const next = applyMosaic(s, seat, action, rng ?? Math.random);
    return { state: next, finished: next.phase === 'finished' };
  },
  chooseBotAction: (s, seat, rng, level?: BotLevel) =>
    s.phase === 'draft' && s.currentSeat === seat
      ? mosaicBot(projectMosaic(s, seat), level ?? 'normal', rng ?? Math.random)
      : null,
  extractMatchResult(s) {
    const ranked = [...s.players].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.stats.rowsDone !== a.stats.rowsDone) return b.stats.rowsDone - a.stats.rowsDone;
      if (a.stats.floorPenalty !== b.stats.floorPenalty) return a.stats.floorPenalty - b.stats.floorPenalty;
      return a.seatIndex - b.seatIndex;
    });
    let rank = 1;
    const participants = ranked.map((p, idx) => {
      if (idx > 0) {
        const prev = ranked[idx - 1];
        if (
          prev.score !== p.score ||
          prev.stats.rowsDone !== p.stats.rowsDone ||
          prev.stats.floorPenalty !== p.stats.floorPenalty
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
        score: p.score,
        stats: {
          score: p.score,
          tilesPlaced: p.stats.tilesPlaced,
          rowsDone: p.stats.rowsDone,
          colsDone: p.stats.colsDone,
          setsDone: p.stats.setsDone,
          floorPenalty: p.stats.floorPenalty,
        },
      };
    });
    return {
      winnerSeatIndex: participants[0].seatIndex,
      participants,
    };
  },
};

export { MOSAIC_BOT_DESCRIPTIONS };
