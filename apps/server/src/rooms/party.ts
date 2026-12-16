import { randomUUID } from 'node:crypto';
import {
  PARTY_REMINDERS,
  PARTY_TARGETS,
  GAME_CATALOG,
  GAME_CATEGORY,
  PARTY_CAPACITY,
  REACTIONS,
  isSupporter,
  isTableThemeId,
  seatedPeople,
  AVATARS,
  BOT_NAMES,
  type BotLevel,
  type PartyAction,
  type UserProfile,
  type GameType,
  type Reaction,
  type RoomSeat,
} from '@partygame/shared';
import type { InternalRoom } from './model.js';
import { ENGINES, defaultSeats } from './registry.js';

export function clearVotes(room: InternalRoom) {
  // A brief phone/network interruption keeps the seat's vote. Project only online votes.
  const count = seatedPeople(room.seats).length;
  room.party.votes = room.party.votes.filter(
    (v) =>
      room.seats.some((s) => !s.isBot && s.userId === v.userId) &&
      GAME_CATALOG.some((g) => g.id === v.game && g.maxPlayers >= count),
  );
}

function promote(room: InternalRoom) {
  room.seats.forEach((s, i) => {
    s.seatIndex = i;
  });
  if (!room.seats.some((s) => s.isHost)) {
    const next = seatedPeople(room.seats)[0];
    if (next) {
      next.isHost = true;
      next.ready = true;
    }
  }
  clearVotes(room);
}

export function addComputer(room: InternalRoom, level: BotLevel) {
  const pool = BOT_NAMES.filter((n) => !room.seats.some((s) => s.nickname === n));
  const names = pool.length ? pool : BOT_NAMES;
  room.seats.push({
    seatIndex: room.seats.length,
    userId: 'bot_' + randomUUID().slice(0, 8),
    nickname: names[Math.floor(Math.random() * names.length)],
    avatarId: AVATARS[(room.seats.length + 2) % AVATARS.length].id,
    isBot: true,
    botLevel: level,
    isHost: false,
    ready: true,
    connected: true,
  });
}

/** Keep the gathering and its results intact. No board or private game data survives the transition. */
export function readyForAnother(room: InternalRoom, sameGame: boolean) {
  room.seats = room.seats.filter((s) => (s.isBot ? sameGame : s.connected));
  room.status = 'waiting';
  room.rawGameState = null;
  delete room.actingSince;
  room.result = null;
  room.startedAt = null;
  room.confettiBy = [];
  room.freeTomatoBy = [];
  room.party.practice = false;
  room.party.votes = [];
  room.seats.forEach((s) => {
    s.ready = s.isHost || s.isBot;
    delete s.autoPlay;
  });
  promote(room);
}

function checkGame(id: GameType, count: number, disabled: ReadonlySet<GameType>) {
  const game = GAME_CATALOG.find((g) => g.id === id && g.status === 'available');
  if (!game || disabled.has(game.id)) throw new Error('这款游戏暂不可用');
  if (count > game.maxPlayers) throw new Error('最多 ' + game.maxPlayers + ' 人，请部分桌友先旁观');
  return game;
}

function requireSeat(room: InternalRoom, id: string): RoomSeat {
  const me = seatedPeople(room.seats).find((s) => s.userId === id);
  if (!me) throw new Error('请先入座');
  return me;
}

export function changeParty(
  room: InternalRoom,
  user: UserProfile,
  a: PartyAction,
  disabled: ReadonlySet<GameType>,
) {
  const ppl = seatedPeople(room.seats);
  const id = user.id;
  if (room.status === 'playing') throw new Error('对局结束后可以换游戏或换座');
  if (a.type === 'sit') {
    if (!room.spectators.some((s) => s.userId === id) || room.status !== 'waiting')
      throw new Error('请在等候时入座');
    if (room.seats.length >= room.maxSeats) throw new Error('桌子满了，请房主先腾个空位');
    room.spectators = room.spectators.filter((s) => s.userId !== id);
    room.paused = room.paused?.filter((uid) => uid !== id);
    room.seats.push({
      seatIndex: room.seats.length,
      userId: id,
      nickname: user.nickname,
      avatarId: user.avatarId,
      isBot: false,
      isHost: false,
      ready: false,
      connected: true,
    });
    promote(room);
    return;
  }
  const me = requireSeat(room, id);
  switch (a.type) {
    case 'rest': {
      if (room.status !== 'waiting') throw new Error('请回到等候区后再暂离');
      if (ppl.length === 1) throw new Error('需要留一位桌友看桌');
      if (room.spectators.length >= 30) throw new Error('旁观区已满');
      room.seats = room.seats.filter((s) => s !== me);
      room.spectators.push({ userId: id, avatarId: me.avatarId, nickname: me.nickname });
      room.paused = [...(room.paused ?? []).filter((uid) => uid !== id), id];
      promote(room);
      return;
    }
    case 'vote': {
      if (a.game !== null) checkGame(a.game, ppl.length, disabled);
      room.party.votes = room.party.votes.filter((v) => v.userId !== id);
      if (a.game) room.party.votes.push({ userId: id, game: a.game });
      return;
    }
    case 'rules': {
      if (room.status !== 'waiting' || !me.isHost || !room.seats.some((s) => !s.isBot && s.isMember))
        throw new Error('需要会员在座，由房主调整聚会规则');
      if (!a.rules || !PARTY_TARGETS.includes(a.rules.target) || !PARTY_REMINDERS.includes(a.rules.remindSeconds))
        throw new Error('请选择有效的聚会规则');
      room.party.rules = { target: a.rules.target, remindSeconds: a.rules.remindSeconds };
      return;
    }
    case 'theme': {
      if (!isSupporter(user) || !isTableThemeId(a.theme)) throw new Error('需要桌友会员和有效桌布');
      room.themeOwner = id;
      room.roomTheme = a.theme;
      return;
    }
    case 'claim': {
      const host = room.seats.find((s) => s.isHost);
      if (host?.connected) throw new Error('房主还在桌上');
      if (host) host.isHost = false;
      me.isHost = true;
      me.ready = true;
      return;
    }
    case 'release': {
      if (!me.isHost || room.status !== 'waiting') throw new Error('只有房主可以在等待时释放离线座位');
      room.seats = room.seats.filter((s) => s.connected || s.isBot);
      promote(room);
      return;
    }
    case 'pick':
    case 'switch': {
      if (!me.isHost) throw new Error('只有房主可以换游戏，你可以先投票');
      const g = a.type === 'switch' ? checkGame(a.game, ppl.length, disabled) : null;
      const config = g ? ENGINES[g.id].getDefaultConfig() : null;
      const votes = room.party.votes;
      readyForAnother(room, false);
      room.party.picking = !g;
      if (g) {
        room.gameType = g.id;
        room.maxSeats = Math.max(ppl.length, defaultSeats(g.id));
        room.config = config;
      } else {
        room.maxSeats = PARTY_CAPACITY;
        room.party.votes = votes;
        clearVotes(room);
      }
      return;
    }
    default:
      throw new Error('无效聚会操作');
  }
}

export function activityFor(r: InternalRoom, id: string) {
  const stats = (r.activity ??= {});
  return (stats[id] ??= { cheers: 0, seconds: 0, actions: 0 });
}
export function reactionFor(
  room: InternalRoom,
  user: UserProfile,
  a: Extract<PartyAction, { type: 'react' }>,
  now: number,
): Reaction {
  const me = requireSeat(room, user.id);
  if (typeof a.kind !== 'string' || !Object.hasOwn(REACTIONS, a.kind)) throw new Error('没有这种互动');
  const target = room.seats.find((s) => s.userId === a.to);
  if (a.to !== undefined && !target) throw new Error('对方已经离桌');
  if (a.kind === 'hurry') {
    if (
      !target ||
      target === me ||
      target.isBot ||
      !target.connected ||
      !room.rawGameState ||
      room.status !== 'playing'
    )
      throw new Error('只能提醒正在行动的桌友');
    const engine = ENGINES[room.gameType];
    const active = engine.getActiveSeats?.(room.rawGameState) ?? [engine.getCurrentTurnSeat(room.rawGameState)];
    if (
      !active.includes(target.seatIndex) ||
      now - (room.actingSince?.[target.userId] ?? room.lastActionAt ?? now) < 15000
    )
      throw new Error('等对方思考满 15 秒再提醒吧');
  }
  if (a.kind === 'cup' && room.status !== 'finished') throw new Error('打完再颁奖吧');
  return {
    code: room.code,
    from: me.userId,
    name: me.nickname,
    kind: a.kind,
    to: target?.userId,
    target: target?.nickname,
    voice: a.kind === 'hurry' ? (user.voicePack ?? undefined) : undefined,
  };
}

export function settleParty(room: InternalRoom, getUser: (id: string) => UserProfile | null) {
  const match = room.result!;
  const r = room.party.report;
  r.games++;
  r.finishedAt = match.finishedAt;
  r.deluxe = !!(room.tableHasMember || r.deluxe);
  r.durationSec += match.durationSec;
  r.counts[room.gameType] = (r.counts[room.gameType] ?? 0) + 1;
  if (!r.longest || match.durationSec > r.longest.seconds)
    r.longest = { game: room.gameType, seconds: match.durationSec };
  for (const p of match.participants) {
    if (p.isBot) continue;
    const profile = getUser(p.userId);
    if (!profile) continue;
    let stat = r.players.find((s) => s.id === p.userId);
    if (!stat) {
      stat = {
        id: p.userId,
        nickname: p.nickname,
        avatarId: p.avatarId,
        games: 0,
        wins: 0,
        seconds: 0,
        secondPlaces: 0,
        strategyWins: 0,
        secretWins: 0,
        luckWins: 0,
        cheers: 0,
        thoughtfulSec: 0,
        actions: 0,
      };
      r.players.push(stat);
    }
    stat.nickname = profile.nickname;
    stat.avatarId = profile.avatarId;
    stat.hideAwards = profile.hideAwards;
    stat.games++;
    stat.seconds += match.durationSec;
    if (p.rank === 1 && match.winnerSeatIndex !== -1) {
      stat.wins++;
      if (GAME_CATEGORY[match.gameType] === 'strategy' || ['undertow', 'starlit', 'archive', 'beacon', 'rewind'].includes(match.gameType)) stat.strategyWins++;
      if (GAME_CATEGORY[match.gameType] === 'casual') stat.luckWins++;
      if (['avalon', 'fengsheng', 'drift', 'citadels', 'skylift', 'gallery', 'beacon'].includes(match.gameType)) stat.secretWins++;
    }
    if (p.rank === 2 && match.participants.length > 2) stat.secondPlaces++;
    const a = activityFor(room, p.userId);
    stat.cheers += a.cheers;
    stat.actions += a.actions;
    stat.thoughtfulSec += a.seconds;
  }
  room.activity = {};
}
