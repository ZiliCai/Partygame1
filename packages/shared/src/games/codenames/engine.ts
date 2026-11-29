import type { GameEngine } from '../../engine/types.js';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import { CN_BOARD_SIZE, CN_EVENTS_MAX, CN_LOG_MAX, cnNormalizeClueWord, cnValidateClueWord } from './rules.js';
import { CN_BOT_DESCRIPTIONS, CN_CONCEPTS, CN_WORDS } from './words.js';
import { cnBot } from './bot.js';
import type {
  CnAction,
  CnCardRole,
  CnCardState,
  CnConfig,
  CnEvent,
  CnPlayerState,
  CnRole,
  CnState,
  CnTeam,
  CnView,
  CnWinReason,
} from './types.js';

function shuffle<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function oppositeTeam(team: CnTeam): CnTeam {
  return team === 'red' ? 'blue' : 'red';
}

function teamLabel(team: CnTeam): string {
  return team === 'red' ? '红队' : '蓝队';
}

function cloneState(s: CnState): CnState {
  return {
    ...s,
    config: { ...s.config },
    leadOperative: { ...s.leadOperative },
    remaining: { ...s.remaining },
    currentClue: s.currentClue ? { ...s.currentClue } : null,
    cards: s.cards.map((c) => ({ ...c, markedBy: [...c.markedBy] })),
    clueHistory: s.clueHistory.map((r) => ({
      ...r,
      guesses: r.guesses.map((g) => ({ ...g })),
    })),
    winners: [...s.winners],
    events: s.events.slice(-CN_EVENTS_MAX).map((e) => ({ ...e })),
    log: s.log.slice(-CN_LOG_MAX),
    players: s.players.map((p) => ({
      ...p,
      stats: { ...p.stats },
    })),
  };
}

function pushEvent(s: CnState, ev: CnEvent): void {
  s.events = [...s.events, ev].slice(-CN_EVENTS_MAX);
}

function pushLog(s: CnState, line: string): void {
  s.log = [...s.log, line].slice(-CN_LOG_MAX);
}

function nextSeq(s: CnState): number {
  s.seq += 1;
  return s.seq;
}

export function normalizeCnConfig(raw: unknown): CnConfig {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  return {
    hostRole: obj.hostRole === 'spymaster' ? 'spymaster' : 'operative',
  };
}

export function createCodenames(
  seats: RoomSeat[],
  rawConfig?: unknown,
  rng: () => number = Math.random,
): CnState {
  if (seats.length < 4 || seats.length > 10) {
    throw new Error('暗语行动支持 4–10 人');
  }
  const config = normalizeCnConfig(rawConfig);

  const redSeats: RoomSeat[] = [];
  const blueSeats: RoomSeat[] = [];
  seats.forEach((seat, idx) => {
    if (idx % 2 === 0) redSeats.push(seat);
    else blueSeats.push(seat);
  });

  const redSpyIndex = config.hostRole === 'spymaster' ? 0 : 1;
  const blueSpyIndex = 0;

  const players: CnPlayerState[] = seats.map((seat) => {
    const isRed = redSeats.some((r) => r.seatIndex === seat.seatIndex);
    const team: CnTeam = isRed ? 'red' : 'blue';
    const teamList = isRed ? redSeats : blueSeats;
    const spySeat = teamList[isRed ? redSpyIndex : blueSpyIndex].seatIndex;
    const role: CnRole = seat.seatIndex === spySeat ? 'spymaster' : 'operative';
    return {
      seatIndex: seat.seatIndex,
      userId: seat.userId,
      nickname: seat.nickname,
      avatarId: seat.avatarId,
      isBot: seat.isBot,
      team,
      role,
      stats: {
        cluesGiven: 0,
        guessesHit: 0,
        guessesMissed: 0,
        assassinHit: 0,
      },
    };
  });

  const redOps = players.filter((p) => p.team === 'red' && p.role === 'operative');
  const blueOps = players.filter((p) => p.team === 'blue' && p.role === 'operative');

  const firstTeam: CnTeam = rng() < 0.5 ? 'red' : 'blue';
  const secondTeam = oppositeTeam(firstTeam);

  const pool = shuffle([...CN_WORDS], rng).slice(0, CN_BOARD_SIZE);
  const roleDeck: CnCardRole[] = [
    ...Array<CnCardRole>(9).fill(firstTeam),
    ...Array<CnCardRole>(8).fill(secondTeam),
    ...Array<CnCardRole>(7).fill('neutral'),
    'assassin',
  ];
  shuffle(roleDeck, rng);

  const cards: CnCardState[] = pool.map((entry, index) => ({
    index,
    word: entry.word,
    role: roleDeck[index],
    revealed: false,
    revealedBy: null,
    markedBy: [],
  }));

  const state: CnState = {
    phase: 'clue',
    config,
    turn: 1,
    seq: 0,
    firstTeam,
    turnTeam: firstTeam,
    leadOperative: {
      red: redOps[0].seatIndex,
      blue: blueOps[0].seatIndex,
    },
    remaining: {
      red: firstTeam === 'red' ? 9 : 8,
      blue: firstTeam === 'blue' ? 9 : 8,
    },
    currentClue: null,
    cards,
    clueHistory: [],
    winnerTeam: null,
    winReason: null,
    winners: [],
    events: [],
    log: [
      `行动开始！本局由${teamLabel(firstTeam)}先手（先手 9 张，后手 8 张）`,
    ],
    players,
  };

  return state;
}

function spymasterOf(s: CnState, team: CnTeam): CnPlayerState {
  return s.players.find((p) => p.team === team && p.role === 'spymaster')!;
}

function advanceTurn(s: CnState): void {
  const ops = s.players.filter((p) => p.team === s.turnTeam && p.role === 'operative');
  if (ops.length > 1) {
    const curIdx = ops.findIndex((p) => p.seatIndex === s.leadOperative[s.turnTeam]);
    const nextOp = ops[(curIdx + 1) % ops.length];
    s.leadOperative[s.turnTeam] = nextOp.seatIndex;
  }
  s.turnTeam = oppositeTeam(s.turnTeam);
  s.turn += 1;
  s.phase = 'clue';
  s.currentClue = null;
  for (const c of s.cards) c.markedBy = [];
}

function finishMatch(s: CnState, winnerTeam: CnTeam, winReason: CnWinReason): void {
  s.phase = 'finished';
  s.winnerTeam = winnerTeam;
  s.winReason = winReason;
  s.winners = s.players.filter((p) => p.team === winnerTeam).map((p) => p.seatIndex);
  s.currentClue = null;
  for (const c of s.cards) c.markedBy = [];

  const seq = nextSeq(s);
  pushEvent(s, {
    seq,
    turn: s.turn,
    kind: 'game_end',
    winnerTeam,
    winReason,
  });

  if (winReason === 'assassin') {
    pushLog(s, `黑牌触发！${teamLabel(winnerTeam)}不战而胜`);
  } else {
    pushLog(s, `${teamLabel(winnerTeam)}特工全部归位，获得胜利！`);
  }
}

export function applyCodenames(
  state: CnState,
  seat: number,
  action: CnAction,
): CnState {
  if (state.phase === 'finished') {
    throw new Error('本局行动已经结束');
  }
  const s = cloneState(state);
  const actor = s.players.find((p) => p.seatIndex === seat);
  if (!actor) {
    throw new Error('你不在这局里');
  }

  if (action?.type === 'clue') {
    if (s.phase !== 'clue') {
      throw new Error('现在是猜词阶段，不能发暗号');
    }
    if (actor.team !== s.turnTeam || actor.role !== 'spymaster') {
      throw new Error(`现在轮到${teamLabel(s.turnTeam)}情报官发出暗号`);
    }
    if (typeof action.word !== 'string') {
      throw new Error('请输入有效的中文暗号');
    }
    const word = cnNormalizeClueWord(action.word);
    const err = cnValidateClueWord(word, s.cards);
    if (err) {
      throw new Error(err);
    }
    if (!Number.isInteger(action.count) || action.count < -1 || action.count > 9) {
      throw new Error('线索数字必须在 0–9 或不限之间');
    }

    const guessesRemaining = action.count <= 0 ? CN_BOARD_SIZE : action.count + 1;
    s.currentClue = {
      team: s.turnTeam,
      seat,
      word,
      count: action.count,
      guessesMade: 0,
      guessesRemaining,
    };
    s.clueHistory.push({
      id: s.clueHistory.length + 1,
      turn: s.turn,
      team: s.turnTeam,
      seat,
      word,
      count: action.count,
      guesses: [],
    });
    for (const c of s.cards) c.markedBy = [];
    actor.stats.cluesGiven += 1;
    s.phase = 'guess';

    const seq = nextSeq(s);
    pushEvent(s, {
      seq,
      turn: s.turn,
      kind: 'clue',
      team: s.turnTeam,
      seat,
      word,
      count: action.count,
    });
    const countLabel = action.count === -1 ? '∞' : String(action.count);
    pushLog(s, `${teamLabel(s.turnTeam)}情报官 ${actor.nickname} 给出暗号：「${word} · ${countLabel}」`);
    return s;
  }

  if (action?.type === 'mark') {
    if (s.phase !== 'guess') {
      throw new Error('仅在猜词阶段可做候选标记');
    }
    if (actor.team !== s.turnTeam || actor.role !== 'operative') {
      throw new Error(`现在轮到${teamLabel(s.turnTeam)}外勤讨论选词`);
    }
    if (!Number.isInteger(action.index) || action.index < 0 || action.index >= CN_BOARD_SIZE) {
      throw new Error('词卡编号不对');
    }
    const card = s.cards[action.index];
    if (card.revealed) {
      throw new Error('这张词卡已经翻开了');
    }
    const pos = card.markedBy.indexOf(seat);
    if (pos >= 0) card.markedBy.splice(pos, 1);
    else card.markedBy.push(seat);
    return s;
  }

  if (action?.type === 'guess') {
    if (s.phase !== 'guess' || !s.currentClue) {
      throw new Error('现在不能猜词，先等情报官给出暗号');
    }
    if (actor.team !== s.turnTeam || actor.role !== 'operative') {
      throw new Error(`现在轮到${teamLabel(s.turnTeam)}外勤猜词`);
    }
    if (!Number.isInteger(action.index) || action.index < 0 || action.index >= CN_BOARD_SIZE) {
      throw new Error('词卡编号不对');
    }
    const card = s.cards[action.index];
    if (card.revealed) {
      throw new Error('这张词卡已经翻开了');
    }

    card.revealed = true;
    card.revealedBy = s.turnTeam;
    card.markedBy = [];

    const latestClue = s.clueHistory[s.clueHistory.length - 1];
    if (latestClue) {
      latestClue.guesses.push({
        index: card.index,
        word: card.word,
        role: card.role,
        seat,
      });
    }

    const activeTeam = s.turnTeam;
    const otherTeam = oppositeTeam(activeTeam);

    if (card.role === 'assassin') {
      actor.stats.assassinHit += 1;
      const seq = nextSeq(s);
      pushEvent(s, {
        seq,
        turn: s.turn,
        kind: 'guess',
        team: activeTeam,
        seat,
        index: card.index,
        word: card.word,
        role: card.role,
        endedTurn: true,
      });
      pushLog(s, `${actor.nickname} 误翻「${card.word}」——竟是黑牌！`);
      finishMatch(s, otherTeam, 'assassin');
      return s;
    }

    if (card.role === activeTeam) {
      s.remaining[activeTeam] -= 1;
      actor.stats.guessesHit += 1;
      s.currentClue.guessesMade += 1;
      s.currentClue.guessesRemaining -= 1;

      const gameWon = s.remaining[activeTeam] === 0;
      const turnEnded = !gameWon && s.currentClue.guessesRemaining <= 0;

      const seq = nextSeq(s);
      pushEvent(s, {
        seq,
        turn: s.turn,
        kind: 'guess',
        team: activeTeam,
        seat,
        index: card.index,
        word: card.word,
        role: card.role,
        endedTurn: gameWon || turnEnded,
      });
      pushLog(s, `${actor.nickname} 猜中「${card.word}」（${teamLabel(activeTeam)}特工！）`);

      if (gameWon) {
        finishMatch(s, activeTeam, 'cleared');
      } else if (turnEnded) {
        pushLog(s, `${teamLabel(activeTeam)}本轮猜测次数已用完，换队出题`);
        advanceTurn(s);
      }
      return s;
    }

    // Either neutral bystander or opponent's agent -> immediately ends turn.
    actor.stats.guessesMissed += 1;
    if (card.role === otherTeam) {
      s.remaining[otherTeam] -= 1;
    }
    const oppWon = card.role === otherTeam && s.remaining[otherTeam] === 0;

    const seq = nextSeq(s);
    pushEvent(s, {
      seq,
      turn: s.turn,
      kind: 'guess',
      team: activeTeam,
      seat,
      index: card.index,
      word: card.word,
      role: card.role,
      endedTurn: true,
    });

    if (card.role === 'neutral') {
      pushLog(s, `${actor.nickname} 翻开「${card.word}」（路人），本轮结束`);
      advanceTurn(s);
      return s;
    }

    pushLog(s, `${actor.nickname} 误翻「${card.word}」（${teamLabel(otherTeam)}特工！），本轮结束`);
    if (oppWon) {
      finishMatch(s, otherTeam, 'opponent_cleared');
    } else {
      advanceTurn(s);
    }
    return s;
  }

  if (action?.type === 'pass') {
    if (s.phase !== 'guess' || !s.currentClue) {
      throw new Error('现在不在猜词阶段');
    }
    if (actor.team !== s.turnTeam || actor.role !== 'operative') {
      throw new Error(`现在轮到${teamLabel(s.turnTeam)}外勤操作`);
    }
    if (s.currentClue.guessesMade < 1) {
      throw new Error('每回合至少要先猜 1 张词卡，才能结束本轮');
    }

    const seq = nextSeq(s);
    pushEvent(s, {
      seq,
      turn: s.turn,
      kind: 'pass',
      team: s.turnTeam,
      seat,
    });
    pushLog(s, `${actor.nickname} 主动停手，结束${teamLabel(s.turnTeam)}本轮猜测`);
    advanceTurn(s);
    return s;
  }

  throw new Error('未知操作');
}

export function projectCodenames(s: CnState, viewer: number | null): CnView {
  const me = s.players.find((p) => p.seatIndex === viewer) ?? null;
  const canSeeKey = s.phase === 'finished' || me?.role === 'spymaster';

  return {
    phase: s.phase,
    config: { ...s.config },
    turn: s.turn,
    seq: s.seq,
    firstTeam: s.firstTeam,
    turnTeam: s.turnTeam,
    leadOperative: { ...s.leadOperative },
    remaining: { ...s.remaining },
    currentClue: s.currentClue ? { ...s.currentClue } : null,
    cards: s.cards.map((c) => ({
      index: c.index,
      word: c.word,
      role: canSeeKey || c.revealed ? c.role : null,
      revealed: c.revealed,
      revealedBy: c.revealedBy,
      markedBy: [...c.markedBy],
    })),
    clueHistory: s.clueHistory.map((r) => ({
      ...r,
      guesses: r.guesses.map((g) => ({ ...g })),
    })),
    winnerTeam: s.winnerTeam,
    winReason: s.winReason,
    winners: [...s.winners],
    events: s.events.map((e) => ({ ...e })),
    log: [...s.log],
    players: s.players.map((p) => ({
      ...p,
      stats: { ...p.stats },
    })),
    viewer,
    myTeam: me ? me.team : null,
    myRole: me ? me.role : null,
  };
}

export function cnActiveSeats(s: CnState): number[] {
  if (s.phase === 'finished') return [];
  if (s.phase === 'clue') return [spymasterOf(s, s.turnTeam).seatIndex];
  return [s.leadOperative[s.turnTeam]];
}

export function cnLegalActions(s: CnState, seat: number): CnAction[] {
  if (s.phase === 'finished') return [];
  const actor = s.players.find((p) => p.seatIndex === seat);
  if (!actor || actor.team !== s.turnTeam) return [];

  if (s.phase === 'clue') {
    if (actor.role !== 'spymaster') return [];
    const usedWords = new Set(s.clueHistory.map((c) => c.word));
    const candidates: CnAction[] = [];
    for (const concept of CN_CONCEPTS) {
      if (usedWords.has(concept.word)) continue;
      if (cnValidateClueWord(concept.word, s.cards) === null) {
        candidates.push({ type: 'clue', word: concept.word, count: 1 });
        if (candidates.length >= 12) break;
      }
    }
    if (candidates.length === 0) {
      for (let i = 1; i <= 50; i++) {
        const fallback = `暗语代号${i}`;
        if (!usedWords.has(fallback) && cnValidateClueWord(fallback, s.cards) === null) {
          candidates.push({ type: 'clue', word: fallback, count: 1 });
          break;
        }
      }
    }
    return candidates;
  }

  if (actor.role !== 'operative') return [];
  const actions: CnAction[] = [];
  for (const c of s.cards) {
    if (!c.revealed) actions.push({ type: 'guess', index: c.index });
  }
  if ((s.currentClue?.guessesMade ?? 0) >= 1) {
    actions.push({ type: 'pass' });
  }
  return actions;
}

export const codenamesEngine: GameEngine<CnState, CnAction, CnConfig, CnView> = {
  gameType: 'codenames',
  supportsBotLevels: true,
  getDefaultConfig: () => ({ hostRole: 'operative' }),
  normalizeConfig: normalizeCnConfig,
  createInitialState: (seats, config, rng) => createCodenames(seats, config, rng),
  projectStateForViewer: projectCodenames,
  getCurrentTurnSeat: (s) => cnActiveSeats(s)[0] ?? null,
  getActiveSeats: cnActiveSeats,
  getLegalActions: cnLegalActions,
  applyAction: (s, seat, action) => {
    const next = applyCodenames(s, seat, action);
    return { state: next, finished: next.phase === 'finished' };
  },
  chooseBotAction: (s, seat, rng, level?: BotLevel) =>
    cnActiveSeats(s).includes(seat)
      ? cnBot(projectCodenames(s, seat), level ?? 'normal', rng ?? Math.random)
      : null,
  extractMatchResult(s) {
    const winTeam = s.winnerTeam;
    const sorted = [...s.players].sort((a, b) => {
      const aWin = a.team === winTeam ? 0 : 1;
      const bWin = b.team === winTeam ? 0 : 1;
      if (aWin !== bWin) return aWin - bWin;
      return b.stats.guessesHit + b.stats.cluesGiven - (a.stats.guessesHit + a.stats.cluesGiven);
    });
    const participants = sorted.map((p) => {
      const won = p.team === winTeam;
      return {
        seatIndex: p.seatIndex,
        userId: p.userId,
        nickname: p.nickname,
        avatarId: p.avatarId,
        isBot: p.isBot,
        rank: won ? 1 : 2,
        score: won ? 1 : 0,
        stats: {
          won: won ? 1 : 0,
          isSpymaster: p.role === 'spymaster' ? 1 : 0,
          hits: p.stats.guessesHit,
          clues: p.stats.cluesGiven,
          assassin: p.stats.assassinHit,
        },
      };
    });
    return {
      winnerSeatIndex: participants[0].seatIndex,
      participants,
    };
  },
};

export { CN_BOT_DESCRIPTIONS };
