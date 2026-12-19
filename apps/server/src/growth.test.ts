import { afterEach, describe, expect, it } from 'vitest';
import {
  COINS_START,
  XP_PRACTICE_DAILY_CAP,
  levelUpCoinsBetween,
  levelForXp,
  matchXp,
  xpForLevel,
  xpMinuteCap,
  type MatchParticipantResult,
  type MatchResult,
} from '@partygame/shared';
import { AppDatabase } from './db/database.js';

const dbs: AppDatabase[] = [];
afterEach(() => {
  while (dbs.length) dbs.pop()!.close();
});

function freshDb() {
  const db = new AppDatabase(':memory:');
  dbs.push(db);
  return db;
}

function seat(userId: string, seatIndex: number, rank: number, isBot = false): MatchParticipantResult {
  return { seatIndex, userId, nickname: userId, avatarId: 'a01', isBot, rank, score: 0, stats: {} };
}

function result(gameType: MatchResult['gameType'], minutes: number, participants: MatchParticipantResult[], finishedAt = Date.now()): MatchResult {
  return { gameType, winnerSeatIndex: 0, durationSec: Math.round(minutes * 60), finishedAt, participants };
}

describe('growth rules', () => {
  it('counts real minutes up to the top of the catalog range', () => {
    expect(xpMinuteCap('ludo')).toBe(20);
    expect(xpMinuteCap('arknova')).toBe(90);
    // 2 humans, 12 min ludo: 4/min to finish, +1/min for 2nd, +2/min for 1st.
    expect(matchXp('ludo', 12 * 60, 2, 2)).toBe(60);
    expect(matchXp('ludo', 12 * 60, 1, 2)).toBe(72);
    // 4 humans, 150 min foundry counts 90 min, ×1.25.
    expect(matchXp('foundry', 150 * 60, 1, 4)).toBe(675);
    // Practice is ×0.4; too short gives nothing.
    expect(matchXp('arknova', 50 * 60, 1, 1)).toBe(120);
    expect(matchXp('ludo', 60, 1, 2)).toBe(0);
  });

  it('levels follow the table', () => {
    expect([2, 3, 5, 6, 7, 10, 50].map(xpForLevel)).toEqual([30, 80, 250, 400, 580, 1360, 46160]);
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(79)).toBe(2);
    expect(levelForXp(80)).toBe(3);
    // No cap: past Lv.50 every level is a flat 2000.
    expect(xpForLevel(51)).toBe(48160);
    expect(levelForXp(46160 + 2000 * 7 + 5)).toBe(57);
    expect(levelForXp(46159)).toBe(49);
  });

  it('pays more coins per level from Lv.20', () => {
    expect(levelUpCoinsBetween(4, 5)).toBe(50);
    expect(levelUpCoinsBetween(18, 21)).toBe(50 + 100 + 100);
    expect(levelUpCoinsBetween(7, 7)).toBe(0);
  });
});

describe('awarding experience', () => {
  it('pays every human, fills the weekly board, and leaves guests and hidden players off it', async () => {
    const db = freshDb();
    const a = (await db.registerUser({ username: 'alice1', password: 'secret123', nickname: '甲' })).user;
    const b = (await db.registerUser({ username: 'bobby1', password: 'secret123', nickname: '乙' })).user;
    const g = db.createGuest('丙').user;

    const r = result('ludo', 12, [seat(a.id, 0, 1), seat(b.id, 1, 2), seat(g.id, 2, 3), seat('bot_x', 3, 4, true)]);
    db.saveMatchResult('ROOM01', r);
    const [pa, pb, pg, pbot] = r.participants;
    // 3 humans → ×1.25; the first friend match also completes the 30-point weekly goal.
    expect(pa.xpGained).toBe(Math.round(12 * 6 * 1.25) + 30);
    expect(pb.xpGained).toBe(Math.round(12 * 5 * 1.25) + 30);
    expect(pg.xpGained).toBe(Math.round(12 * 4 * 1.25) + 30);
    expect(pa.goalsDone).toEqual(['friend1']);
    expect(pbot.xpGained).toBeUndefined();
    expect(db.getUser(a.id)!.xp).toBe(pa.xpGained);

    const board = db.getWeeklyLeaderboard(a.id);
    expect(board.entries.map((e) => e.nickname)).toEqual(['甲', '乙']);
    expect(board.entries[0]).toMatchObject({ rank: 1, weekXp: 90, isMe: true });
    expect(board.me).toMatchObject({ rank: 1, weekXp: 90, hidden: false });
    expect(db.getWeeklyLeaderboard(g.id).me).toBeNull();

    db.updateProfile(b.id, { leaderboardHidden: true });
    expect(db.getWeeklyLeaderboard(a.id).entries.map((e) => e.nickname)).toEqual(['甲']);
    expect(db.getWeeklyLeaderboard(b.id).me).toMatchObject({ rank: null, hidden: true });
  });

  it('caps practice per day and keeps it off the board', async () => {
    const db = freshDb();
    const a = (await db.registerUser({ username: 'solo11', password: 'secret123' })).user;
    const r1 = result('arknova', 50, [seat(a.id, 0, 1), seat('bot_1', 1, 2, true)]);
    db.saveMatchResult('R1', r1);
    expect(r1.participants[0]).toMatchObject({ xpGained: XP_PRACTICE_DAILY_CAP, xpCapped: true });
    const r2 = result('ludo', 15, [seat(a.id, 0, 1), seat('bot_1', 1, 2, true)]);
    db.saveMatchResult('R2', r2);
    expect(r2.participants[0]).toMatchObject({ xpGained: 0, xpCapped: true });
    expect(db.getWeeklyLeaderboard(a.id).entries).toEqual([]);
    const growth = db.getGrowth(a.id);
    expect(growth.games.arknova).toEqual({ friend: 0, practice: 1 });
    expect(growth.badges.find((x) => x.id === 'first')?.earned).toBe(true);
    expect(growth.badges.find((x) => x.id === 'longnight')?.earned).toBe(true);
    expect(growth.weekly.every((w) => !w.done)).toBe(true);
  });

  it('pays each weekly goal once', async () => {
    const db = freshDb();
    const a = (await db.registerUser({ username: 'week11', password: 'secret123' })).user;
    const b = (await db.registerUser({ username: 'week22', password: 'secret123' })).user;
    const play = (game: MatchResult['gameType'], minutes: number) => {
      const r = result(game, minutes, [seat(a.id, 0, 1), seat(b.id, 1, 2)]);
      db.saveMatchResult('W', r);
      return r.participants[0].goalsDone ?? [];
    };
    expect(play('ludo', 10)).toEqual(['friend1']);
    expect(play('ludo', 10)).toEqual([]);
    expect(play('isle', 45)).toEqual(['games2', 'long40']);
    expect(play('isle', 45)).toEqual([]);
    expect(db.getGrowth(a.id).weekly.every((w) => w.done)).toBe(true);
  });

  it('only lets players wear titles and frames their level has reached', async () => {
    const db = freshDb();
    const a = (await db.registerUser({ username: 'look11', password: 'secret123' })).user;
    expect(() => db.updateProfile(a.id, { titleId: 't2' })).toThrow(/Lv\.2/);
    expect(() => db.updateProfile(a.id, { frameId: 'nope' })).toThrow();
    const b = (await db.registerUser({ username: 'look22', password: 'secret123' })).user;
    db.saveMatchResult('L', result('ludo', 15, [seat(a.id, 0, 1), seat(b.id, 1, 2)]));
    expect(levelForXp(db.getUser(a.id)!.xp!)).toBeGreaterThanOrEqual(3);
    const u = db.updateProfile(a.id, { titleId: 't2', frameId: 'f3' });
    expect(u).toMatchObject({ titleId: 't2', frameId: 'f3' });
    expect(db.updateProfile(a.id, { titleId: null }).titleId).toBeNull();
  });

  it('pays coins for a match, the win, level-ups and goals; the shop spends them', async () => {
    const db = freshDb();
    const a = (await db.registerUser({ username: 'coin11', password: 'secret123' })).user;
    const b = (await db.registerUser({ username: 'coin22', password: 'secret123' })).user;
    expect(db.getUser(a.id)!.coins).toBe(COINS_START);
    setXp(db, a.id, 6559);
    setXp(db, b.id, 0);
    const r = result('foundry', 90, [seat(a.id, 0, 1), seat(b.id, 1, 2)]);
    db.saveMatchResult('C', r);
    const levelsA = levelUpCoinsBetween(19, levelForXp(db.getUser(a.id)!.xp!));
    const goals = (r.participants[0].goalsDone?.length ?? 0) * 30;
    expect(r.participants[0].coinsGained).toBe(10 + 5 + levelsA + goals);
    expect(db.getUser(a.id)!.coins).toBe(COINS_START + 10 + 5 + levelsA + goals);
    // The loser gets the match coins without the win bonus.
    const levelsB = levelUpCoinsBetween(1, levelForXp(db.getUser(b.id)!.xp!));
    const goalsB = (r.participants[1].goalsDone?.length ?? 0) * 30;
    expect(r.participants[1].coinsGained).toBe(10 + levelsB + goalsB);

    const before = db.getUser(b.id)!.coins!;
    expect(db.buyItem(b.id, 'tomato').items!.tomato).toBe(10);
    expect(db.getUser(b.id)!.coins).toBe(before - 30);
    expect(() => db.buyItem(b.id, 'nonsense')).toThrow('没有这个东西');
    setCoins(db, b.id, 5);
    expect(() => db.buyItem(b.id, 'slipper')).toThrow('金币不够');
    expect(db.getUser(b.id)!.items!.slipper ?? 0).toBe(0);
    expect(db.useItem(b.id, 'tomato')).toBe(true);
    expect(db.getUser(b.id)!.items!.tomato).toBe(9);
    expect(db.useItem(b.id, 'egg')).toBe(false);
  });

  it('sells voice packs once each, and only owned packs can be used', async () => {
    const db = freshDb();
    const a = (await db.registerUser({ username: 'voice1', password: 'secret123' })).user;
    expect(a.voicePacks).toEqual([]);
    expect(a.voicePack).toBeNull();
    expect(() => db.setVoicePack(a.id, 'ceo')).toThrow('还没有');
    setCoins(db, a.id, 100);
    expect(() => db.buyVoicePack(a.id, 'ceo')).toThrow('金币不够');
    setCoins(db, a.id, 400);
    const u = db.buyVoicePack(a.id, 'ceo');
    expect(u.voicePacks).toEqual(['ceo']);
    expect(u.voicePack).toBe('ceo');
    expect(u.coins).toBe(250);
    expect(() => db.buyVoicePack(a.id, 'ceo')).toThrow('已经有');
    expect(() => db.buyVoicePack(a.id, 'nonsense')).toThrow('没有这个语音包');
    expect(db.buyVoicePack(a.id, 'yinyang').voicePacks).toEqual(['yinyang', 'ceo']);
    expect(db.setVoicePack(a.id, 'ceo').voicePack).toBe('ceo');
    expect(db.setVoicePack(a.id, null).voicePack).toBeNull();
    expect(() => db.setVoicePack(a.id, 'sweet')).toThrow('还没有');
  });

  it('pays practice coins for the first few practice matches a day only', async () => {
    const db = freshDb();
    const a = (await db.registerUser({ username: 'prac11', password: 'secret123' })).user;
    setXp(db, a.id, 999999);
    const t = Date.now();
    const paid: number[] = [];
    for (let k = 0; k < 12; k++) {
      const r = result('ludo', 12, [seat(a.id, 0, 2), seat('bot_z', 1, 1, true)], t + k);
      db.saveMatchResult(`P${k}`, r);
      paid.push(r.participants[0].coinsGained ?? 0);
    }
    expect(paid.slice(0, 10).every((c) => c === 3)).toBe(true);
    expect(paid.slice(10)).toEqual([0, 0]);
  });

  it('a treat card adds 20% for everyone, off the weekly board, and is kept on a practice match', async () => {
    const db = freshDb();
    const a = (await db.registerUser({ username: 'host11', password: 'secret123', nickname: '甲' })).user;
    const b = (await db.registerUser({ username: 'host22', password: 'secret123', nickname: '乙' })).user;
    setItems(db, a.id, { treat: 1 });

    // Alone with a bot: the card is not used.
    const solo = result('ludo', 12, [seat(a.id, 0, 1), seat('bot_y', 1, 2, true)]);
    db.saveMatchResult('T0', solo, a.id);
    expect(solo.treatBy).toBeUndefined();
    expect(db.getUser(a.id)!.items!.treat).toBe(1);

    const r = result('ludo', 12, [seat(a.id, 0, 1), seat(b.id, 1, 2)]);
    db.saveMatchResult('T1', r, a.id);
    expect(r.treatBy).toBe(a.id); // the seat helper uses the id as the name
    expect(r.participants[1].xpTreat).toBe(12);
    expect(r.participants[1].xpGained).toBe(60 + 12 + 30);
    expect(db.getUser(a.id)!.items!.treat ?? 0).toBe(0);
    // The board counts the match experience only.
    expect(db.getWeeklyLeaderboard(b.id).me!.weekXp).toBe(60);

    // No card left: nothing happens.
    const r2 = result('ludo', 12, [seat(a.id, 0, 1), seat(b.id, 1, 2)]);
    db.saveMatchResult('T2', r2, a.id);
    expect(r2.treatBy).toBeUndefined();
    expect(r2.participants[0].xpTreat).toBeUndefined();
  });

  it('works out the new badges from the whole history', async () => {
    const db = freshDb();
    const ids = [] as string[];
    for (let i = 0; i < 6; i++) ids.push((await db.registerUser({ username: `bdg${i}xx`, password: 'secret123' })).user.id);
    const [a, b] = ids;
    const week = 7 * 86_400_000;
    // Mondays 12:00 Beijing, four weeks in a row.
    const monday = Date.parse('2026-11-02T04:00:00Z');
    for (let w = 0; w < 4; w++) {
      db.saveMatchResult(`W${w}`, result('ludo', 12, [seat(a, 0, 1), seat(b, 1, 2)], monday + w * week));
    }
    // A 95-minute, six-human match finished at 01:30 Beijing time.
    db.saveMatchResult('BIG', result('foundry', 95, ids.map((id, i) => seat(id, i, i + 1)), Date.parse('2026-11-02T17:30:00Z')));
    const g = db.getGrowth(a, monday + 5 * week);
    const earned = new Set(g.badges.filter((x) => x.earned).map((x) => x.id));
    for (const id of ['first', 'firstwin', 'party', 'bigtable', 'longnight', 'marathon', 'midnight', 'fourweeks', 'champion']) {
      expect(earned.has(id as never), id).toBe(true);
    }
    expect(earned.has('runnerup' as never)).toBe(false);
    expect(g.badges.find((x) => x.id === 'tenwins')?.progress).toBe(5);
    // b was second every time but never first on a board.
    const gb = db.getGrowth(b, monday + 5 * week);
    expect(gb.badges.find((x) => x.id === 'runnerup')?.progress).toBe(5);
    expect(gb.badges.find((x) => x.id === 'champion')?.earned).toBe(false);
  });
});

function setXp(db: AppDatabase, userId: string, xp: number) {
  (db as unknown as { db: { prepare(sql: string): { run(...a: unknown[]): void } } }).db
    .prepare('UPDATE users SET xp = ? WHERE id = ?')
    .run(xp, userId);
}

function setCoins(db: AppDatabase, userId: string, coins: number) {
  (db as unknown as { db: { prepare(sql: string): { run(...a: unknown[]): void } } }).db
    .prepare('UPDATE users SET coins = ? WHERE id = ?')
    .run(coins, userId);
}

function setItems(db: AppDatabase, userId: string, items: Record<string, number>) {
  (db as unknown as { db: { prepare(sql: string): { run(...a: unknown[]): void } } }).db
    .prepare('UPDATE users SET items_json = ? WHERE id = ?')
    .run(JSON.stringify(items), userId);
}

describe('match history pages', () => {
  const DAY = 86_400_000;
  it('shows free players 30 days, members everything, a page at a time', () => {
    const db = freshDb();
    const me = db.createGuest('me').user;
    const other = db.createGuest('other').user;
    const now = Date.UTC(2026, 11, 19, 4);
    // One match a day for 45 days; I win every third.
    for (let d = 0; d < 45; d++) {
      const win = d % 3 === 0;
      db.saveMatchResult('R' + d, result('ludo', 15, [seat(me.id, 0, win ? 1 : 2), seat(other.id, 1, win ? 2 : 1)], now - d * DAY - 1000));
    }
    const free = db.getMatchHistory(me.id, undefined, 20, now);
    expect(free.matches).toHaveLength(20);
    expect(free.hasMore).toBe(true);
    expect(free.matches[0].finishedAt).toBeGreaterThan(free.matches[19].finishedAt);
    const rest = db.getMatchHistory(me.id, free.matches[19].finishedAt, 20, now);
    expect(rest.matches).toHaveLength(10);
    expect(rest.hasMore).toBe(false);
    expect(rest.hiddenOlder).toBe(15);

    const code = db.createRedeemCode(30, 1).code;
    db.redeemCode(me.id, code);
    const all = db.getMatchHistory(me.id, rest.matches[9].finishedAt, 50, now);
    expect(all.matches).toHaveLength(15);
    expect(all.hiddenOlder).toBeUndefined();
  });

  it('counts matches and wins per Beijing month, overall and per game', () => {
    const db = freshDb();
    const me = db.createGuest('me').user;
    const other = db.createGuest('other').user;
    const now = Date.UTC(2026, 11, 19, 4);
    // 1 December 00:30 Beijing time is still November in UTC.
    db.saveMatchResult('A', result('ludo', 15, [seat(me.id, 0, 1), seat(other.id, 1, 2)], Date.UTC(2026, 10, 30, 16, 30)));
    db.saveMatchResult('B', result('gomoku', 15, [seat(me.id, 0, 2), seat(other.id, 1, 1)], Date.UTC(2026, 11, 5)));
    db.saveMatchResult('C', result('ludo', 15, [seat(me.id, 0, 2), seat(other.id, 1, 1)], Date.UTC(2026, 9, 3)));
    const trend = db.getPlayTrend(me.id, 12, now);
    expect(trend.overall).toHaveLength(12);
    expect(trend.overall.at(-1)).toEqual({ month: '2026-12', matches: 2, wins: 1 });
    expect(trend.overall.at(-2)).toEqual({ month: '2026-11', matches: 0, wins: 0 });
    expect(trend.overall.at(-3)).toEqual({ month: '2026-10', matches: 1, wins: 0 });
    expect(trend.games.map((g) => g.gameType)).toEqual(['ludo', 'gomoku']);
  });
});
