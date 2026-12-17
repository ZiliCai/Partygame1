import type { GameType, RoomSeat, RoomState, TableThemeId } from './common.js';
import { GAME_CATALOG, gameAllowsBots } from '../constants/catalog.js';

export const REACTIONS = {
  poke: '戳了戳',
  hurry: '轻轻催了催',
  like: '为你点赞',
  clap: '鼓掌',
  cup: '递上奖杯',
  tap: '敲了敲桌子',
  cheer: '庆祝',
  confetti: '撒彩带',
} as const;
export type ReactionKind = keyof typeof REACTIONS;

export const PARTY_TARGETS = [0, 3, 5, 7, 10] as const;
export const PARTY_REMINDERS = [0, 30, 60, 90, 120] as const;
export interface PartyRules {
  target: (typeof PARTY_TARGETS)[number];
  remindSeconds: (typeof PARTY_REMINDERS)[number];
}

export type PartyAction =
  | { type: 'vote'; game: GameType | null }
  | { type: 'switch'; game: GameType }
  | { type: 'pick' | 'rest' | 'sit' | 'release' | 'claim' }
  | { type: 'rules'; rules: PartyRules }
  | { type: 'theme'; theme: TableThemeId }
  | { type: 'react'; kind: ReactionKind; to?: string };

export interface Reaction {
  code: string;
  kind: ReactionKind;
  from: string;
  name: string;
  to?: string;
  target?: string;
  voice?: import('../constants/voice.js').VoicePackId;
}
export interface PartyPlayer {
  id: string;
  nickname: string;
  avatarId: string;
  games: number;
  wins: number;
  seconds: number;
  secondPlaces: number;
  strategyWins: number;
  secretWins: number;
  luckWins: number;
  cheers: number;
  thoughtfulSec: number;
  actions: number;
  hideAwards?: boolean;
}
export interface PartyReport {
  startedAt: number;
  finishedAt: number;
  games: number;
  durationSec: number;
  longest?: { game: GameType; seconds: number };
  counts: Partial<Record<GameType, number>>;
  tomatoes: number;
  players: PartyPlayer[];
  deluxe?: boolean;
}
export interface PartyState {
  picking: boolean;
  votes: { userId: string; game: GameType }[];
  report: PartyReport;
  themeBy?: string;
  /** Only each recipient's own head-to-head records are sent. */
  companions?: Companion[];
  practice?: boolean;
  rules?: PartyRules;
}
export interface Companion {
  id: string;
  nickname: string;
  avatarId: string;
  games: number;
  wins?: number;
  otherWins?: number;
  last: number;
}
export interface PlayAllowance {
  mode: 'daily' | 'minutes' | 'weekly';
  limit: number;
  remaining: number;
  until?: number;
  firstParty?: boolean;
  covered?: boolean;
}

export const PARTY_CAPACITY = Math.max(...GAME_CATALOG.map((g) => g.maxPlayers));
export function seatedPeople(seats: RoomSeat[]) {
  return seats.filter((s) => !s.isBot && s.connected);
}
/** Keep UI, restored rooms and the server in agreement on what must happen next. */
export function startBlock(room: Pick<RoomState, 'gameType' | 'seats' | 'party'>): string | null {
  if (room.party?.picking) return '先选定一款游戏';
  const game = GAME_CATALOG.find((g) => g.id === room.gameType);
  if (!game) return '这款游戏暂不可用';
  const missing = game.minPlayers - room.seats.length;
  if (missing > 0)
    return (
      '至少需要 ' +
      game.minPlayers +
      ' 位玩家，还差 ' +
      missing +
      (gameAllowsBots(game.id) ? ' 人，可加电脑补位' : ' 位好友，请邀请真人')
    );
  const offline = room.seats.filter((s) => !s.isBot && !s.connected).length;
  if (offline) return '有 ' + offline + ' 人离线，可先清理空座';
  const unready = room.seats.filter((s) => !s.isBot && !s.ready && !s.isHost);
  if (unready.length) return '还有 ' + unready.length + ' 位玩家未准备';
  return null;
}
export function emptyReport(now: number): PartyReport {
  return { startedAt: now, finishedAt: 0, games: 0, durationSec: 0, counts: {}, tomatoes: 0, players: [] };
}
export function awardsFor(report: PartyReport) {
  const eligible = report.players.filter((p) => !p.hideAwards && p.games);
  const winners: { title: string; why: string; player: PartyPlayer }[] = [];
  function award(title: string, get: (p: PartyPlayer) => number, why: (n: number) => string, lower = 1) {
    const candidates = eligible.filter((p) => get(p) >= lower);
    const best = Math.max(...candidates.map(get));
    for (const player of candidates.filter((p) => get(p) === best))
      winners.push({ title, why: why(best), player });
  }
  award(
    '桌游之王',
    (p) => p.wins,
    (n) => n + ' 局第一',
  );
  award(
    '最强大脑',
    (p) => p.strategyWins,
    (n) => '策略类赢了 ' + n + ' 局',
  );
  award(
    '天选之人',
    (p) => p.luckWins,
    (n) => '运气类赢了 ' + n + ' 局',
  );
  award(
    '最佳演技',
    (p) => p.secretWins,
    (n) => '隐藏身份局赢了 ' + n + ' 局',
  );
  award(
    '气氛担当',
    (p) => p.cheers,
    (n) => '送出 ' + n + ' 次互动',
  );
  award(
    '深思熟虑',
    (p) => (p.actions >= 3 ? Math.round(p.thoughtfulSec / p.actions) : 0),
    (n) => '平均思考 ' + n + ' 秒',
    5,
  );
  award(
    '银牌常客',
    (p) => p.secondPlaces,
    (n) => n + ' 次第二名',
    2,
  );
  return winners;
}
export function allowanceText(a: PlayAllowance | undefined) {
  if (!a) return '';
  if (a.firstParty) return '首次聚会 · 不限局数';
  if (a.limit === 0) return '好友局不限次数';
  if (a.mode === 'minutes')
    return a.until
      ? a.remaining
        ? '本桌可在 ' +
          new Date(a.until).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }) +
          ' 前开新局'
        : '今日免费时间已用完'
      : '今天可连续开局 ' + a.limit + ' 分钟';
  if (a.mode === 'weekly') return '本周还可开 ' + a.remaining + ' 场聚会' + (a.covered ? ' · 本房可继续' : '');
  return '今日好友局剩余 ' + a.remaining + '/' + a.limit + ' 局';
}
