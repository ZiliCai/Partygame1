import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { promisify } from 'node:util';
import {
  AVATARS,
  isSupporter,
  isTableThemeId,
  type GameStatsEntry,
  type GameType,
  type MatchHistoryItem,
  type MatchResult,
  type TableThemeId,
  type UserProfile,
  type UserStats,
  ROOM_CODE_ALPHABET,
} from '@partygame/shared';
import { checkPassword, cleanNickname, cleanUsername, type NicknameRules } from '../lib/validate.js';

interface UserRow {
  id: string;
  username: string | null;
  password_hash: string | null;
  nickname: string;
  avatar_id: string;
  is_guest: number;
  supporter_until: number | null;
  table_theme: string | null;
  created_at: number;
  updated_at: number;
}

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 60; // 60 days
/** Sessions in use are extended once they get this close to expiring. */
const SESSION_RENEW_MS = SESSION_TTL_MS / 2;
const INVITE_CODE_LENGTH = 8;
const REDEEM_CODE_LENGTH = 10;
export const DELETED_NICKNAME = '已注销玩家';

const scrypt = promisify(crypto.scrypt) as (pw: string, salt: string, len: number) => Promise<Buffer>;

// Async scrypt: the sync version would freeze every running game for the duration of a login.
async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = await scrypt(password, salt, 64);
  return `${salt}:${hash.toString('hex')}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const actual = await scrypt(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

/** Checked when the account does not exist, so both cases take the same time. */
const DUMMY_HASH = `${'0'.repeat(32)}:${'0'.repeat(128)}`;

export interface InviteRow {
  code: string;
  note: string;
  max_uses: number;
  used: number;
  expires_at: number | null;
  revoked: number;
  created_at: number;
}

export class InviteError extends Error {}
export class RedeemError extends Error {}

export interface RedeemRow {
  code: string;
  note: string;
  days: number;
  max_uses: number;
  used: number;
  expires_at: number | null;
  revoked: number;
  created_at: number;
}

export function normalizeInviteCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.slice(0, 64).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, INVITE_CODE_LENGTH);
}

export function normalizeRedeemCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.slice(0, 64).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
}

/** Natural calendar day in UTC+8 (Beijing time), formatted as YYYY-MM-DD. */
export function beijingDayKey(now = Date.now()): string {
  return new Date(now + 8 * 3_600_000).toISOString().slice(0, 10);
}

function rowToProfile(row: UserRow): UserProfile {
  const supporterUntil = row.supporter_until ?? null;
  const theme: TableThemeId = isTableThemeId(row.table_theme) ? row.table_theme : 'classic';
  return {
    id: row.id,
    username: row.username,
    nickname: row.nickname,
    avatarId: row.avatar_id,
    isGuest: row.is_guest === 1,
    supporterUntil,
    tableTheme: theme,
    createdAt: row.created_at,
  };
}

export class AppDatabase {
  private readonly db: DatabaseSync;

  constructor(
    dbPath = path.resolve(process.cwd(), 'data/partygame.db'),
    private readonly nicknameRules: NicknameRules = { blocked: [] },
  ) {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    // The admin tool writes from another process while the server runs.
    this.db.exec('PRAGMA busy_timeout = 5000;');
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE,
        password_hash TEXT,
        nickname TEXT NOT NULL,
        avatar_id TEXT NOT NULL,
        is_guest INTEGER NOT NULL DEFAULT 1,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS matches (
        id TEXT PRIMARY KEY,
        room_code TEXT NOT NULL,
        game_type TEXT NOT NULL,
        winner_user_id TEXT,
        player_count INTEGER NOT NULL,
        duration_sec INTEGER NOT NULL,
        finished_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS match_participants (
        match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL,
        seat_index INTEGER NOT NULL,
        nickname TEXT NOT NULL,
        avatar_id TEXT NOT NULL,
        is_bot INTEGER NOT NULL,
        rank INTEGER NOT NULL,
        score INTEGER NOT NULL,
        stats_json TEXT NOT NULL,
        PRIMARY KEY (match_id, seat_index)
      );

      CREATE INDEX IF NOT EXISTS idx_mp_user ON match_participants(user_id);

      CREATE TABLE IF NOT EXISTS room_snapshots (
        code TEXT PRIMARY KEY,
        game_type TEXT NOT NULL,
        status TEXT NOT NULL,
        snapshot_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

      CREATE TABLE IF NOT EXISTS invites (
        code TEXT PRIMARY KEY,
        note TEXT NOT NULL DEFAULT '',
        max_uses INTEGER NOT NULL,
        used INTEGER NOT NULL DEFAULT 0,
        expires_at INTEGER,
        revoked INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS redeem_codes (
        code TEXT PRIMARY KEY,
        note TEXT NOT NULL DEFAULT '',
        days INTEGER NOT NULL,
        max_uses INTEGER NOT NULL DEFAULT 1,
        used INTEGER NOT NULL DEFAULT 0,
        expires_at INTEGER,
        revoked INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS redeem_claims (
        code TEXT NOT NULL REFERENCES redeem_codes(code) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        claimed_at INTEGER NOT NULL,
        PRIMARY KEY (code, user_id)
      );

      CREATE TABLE IF NOT EXISTS daily_friend_matches (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        day_key TEXT NOT NULL,
        used INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (user_id, day_key)
      );
    `);

    const cols = new Set(
      (this.db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>).map((c) => c.name),
    );
    if (!cols.has('supporter_until')) this.db.exec('ALTER TABLE users ADD COLUMN supporter_until INTEGER;');
    if (!cols.has('table_theme')) this.db.exec("ALTER TABLE users ADD COLUMN table_theme TEXT NOT NULL DEFAULT 'classic';");
  }

  private transaction<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  // ---- Invites ----

  createInvite(maxUses: number, days: number | null, note = ''): InviteRow {
    let code = '';
    for (let i = 0; i < INVITE_CODE_LENGTH; i++) code += ROOM_CODE_ALPHABET[crypto.randomInt(ROOM_CODE_ALPHABET.length)];
    const now = Date.now();
    this.db
      .prepare('INSERT INTO invites (code, note, max_uses, expires_at, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(code, note, maxUses, days === null ? null : now + days * 86_400_000, now);
    return this.db.prepare('SELECT * FROM invites WHERE code = ?').get(code) as unknown as InviteRow;
  }

  listInvites(): InviteRow[] {
    return this.db.prepare('SELECT * FROM invites ORDER BY created_at DESC').all() as unknown as InviteRow[];
  }

  revokeInvite(code: string): boolean {
    return Number(this.db.prepare('UPDATE invites SET revoked = 1 WHERE code = ?').run(normalizeInviteCode(code)).changes) > 0;
  }

  // ---- Supporter Redeem Codes ----

  createRedeemCode(days: number, maxUses: number, note = '', codeExpiresDays: number | null = null): RedeemRow {
    let code = '';
    for (let i = 0; i < REDEEM_CODE_LENGTH; i++) code += ROOM_CODE_ALPHABET[crypto.randomInt(ROOM_CODE_ALPHABET.length)];
    const now = Date.now();
    this.db
      .prepare('INSERT INTO redeem_codes (code, note, days, max_uses, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(code, note, days, maxUses, codeExpiresDays === null ? null : now + codeExpiresDays * 86_400_000, now);
    return this.db.prepare('SELECT * FROM redeem_codes WHERE code = ?').get(code) as unknown as RedeemRow;
  }

  listRedeemCodes(): RedeemRow[] {
    return this.db.prepare('SELECT * FROM redeem_codes ORDER BY created_at DESC').all() as unknown as RedeemRow[];
  }

  revokeRedeemCode(code: string): boolean {
    return Number(this.db.prepare('UPDATE redeem_codes SET revoked = 1 WHERE code = ?').run(normalizeRedeemCode(code)).changes) > 0;
  }

  redeemCode(userId: string, codeRaw: unknown): UserProfile {
    const code = normalizeRedeemCode(codeRaw);
    if (code.length < 6) throw new RedeemError('兑换码无效、已用完或已过期');
    const now = Date.now();
    return this.transaction(() => {
      const row = this.db.prepare('SELECT * FROM redeem_codes WHERE code = ?').get(code) as unknown as RedeemRow | undefined;
      if (!row || row.revoked !== 0 || row.used >= row.max_uses || (row.expires_at !== null && row.expires_at <= now)) {
        throw new RedeemError('兑换码无效、已用完或已过期');
      }
      const already = this.db
        .prepare('SELECT 1 FROM redeem_claims WHERE code = ? AND user_id = ?')
        .get(code, userId);
      if (already !== undefined) throw new RedeemError('你已经使用过这个兑换码了');

      const upd = this.db
        .prepare(
          'UPDATE redeem_codes SET used = used + 1 WHERE code = ? AND revoked = 0 AND used < max_uses AND (expires_at IS NULL OR expires_at > ?)',
        )
        .run(code, now);
      if (Number(upd.changes) !== 1) throw new RedeemError('兑换码无效、已用完或已过期');
      this.db.prepare('INSERT INTO redeem_claims (code, user_id, claimed_at) VALUES (?, ?, ?)').run(code, userId, now);

      const userRow = this.db.prepare('SELECT supporter_until FROM users WHERE id = ?').get(userId) as
        | { supporter_until: number | null }
        | undefined;
      if (!userRow) throw new RedeemError('用户不存在');
      const nextUntil =
        row.days === 0 || userRow.supporter_until === -1
          ? -1
          : Math.max(now, userRow.supporter_until ?? 0) + row.days * 86_400_000;
      this.db.prepare('UPDATE users SET supporter_until = ?, updated_at = ? WHERE id = ?').run(nextUntil, now, userId);
      return this.getUser(userId)!;
    });
  }

  inviteUsable(codeRaw: unknown): boolean {
    const row = this.db
      .prepare('SELECT 1 FROM invites WHERE code = ? AND revoked = 0 AND used < max_uses AND (expires_at IS NULL OR expires_at > ?)')
      .get(normalizeInviteCode(codeRaw), Date.now());
    return row !== undefined;
  }

  /** Spends one use; a single statement, so two people cannot share the last one. */
  private consumeInvite(codeRaw: unknown): void {
    const done = this.db
      .prepare(
        'UPDATE invites SET used = used + 1 WHERE code = ? AND revoked = 0 AND used < max_uses AND (expires_at IS NULL OR expires_at > ?)',
      )
      .run(normalizeInviteCode(codeRaw), Date.now());
    if (Number(done.changes) !== 1) throw new InviteError('邀请码不对，或者已经用完、过期了');
  }

  // ---- Maintenance ----

  /** Drops expired sessions, stale daily quota rows, and unreachable guests. */
  purgeExpired(now = Date.now()): { sessions: number; guests: number } {
    return this.transaction(() => {
      const sessions = Number(this.db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now).changes);
      const oldDay = beijingDayKey(now - 7 * 86_400_000);
      this.db.prepare('DELETE FROM daily_friend_matches WHERE day_key < ?').run(oldDay);
      // The age check spares guests whose session is being created right now.
      const guests = Number(
        this.db
          .prepare(
            `DELETE FROM users WHERE is_guest = 1 AND created_at < ?
               AND NOT EXISTS (SELECT 1 FROM sessions s WHERE s.user_id = users.id)
               AND NOT EXISTS (SELECT 1 FROM match_participants mp WHERE mp.user_id = users.id)`,
          )
          .run(now - 86_400_000).changes,
      );
      return { sessions, guests };
    });
  }

  getDailyFriendMatchCount(userId: string, now = Date.now()): number {
    const row = this.db
      .prepare('SELECT used FROM daily_friend_matches WHERE user_id = ? AND day_key = ?')
      .get(userId, beijingDayKey(now)) as { used: number } | undefined;
    return row?.used ?? 0;
  }

  consumeDailyFriendMatch(
    userId: string,
    limit: number,
    now = Date.now(),
  ): { allowed: boolean; used: number; limit: number } {
    if (limit <= 0) return { allowed: true, used: 0, limit: 0 };
    const dayKey = beijingDayKey(now);
    return this.transaction(() => {
      const row = this.db
        .prepare('SELECT used FROM daily_friend_matches WHERE user_id = ? AND day_key = ?')
        .get(userId, dayKey) as { used: number } | undefined;
      const used = row?.used ?? 0;
      if (used >= limit) {
        return { allowed: false, used, limit };
      }
      const next = used + 1;
      this.db
        .prepare(
          `INSERT INTO daily_friend_matches (user_id, day_key, used, updated_at)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(user_id, day_key) DO UPDATE SET
             used = excluded.used,
             updated_at = excluded.updated_at`,
        )
        .run(userId, dayKey, next, now);
      return { allowed: true, used: next, limit };
    });
  }

  /** Writes a consistent copy while the server keeps running. */
  backupTo(file: string): void {
    this.db.prepare('VACUUM INTO ?').run(file);
  }

  ping(): boolean {
    return this.db.prepare('SELECT 1 AS ok').get() !== undefined;
  }

  close(): void {
    this.db.close();
  }

  private createSession(userId: string): string {
    const token = crypto.randomBytes(32).toString('hex');
    const now = Date.now();
    this.db
      .prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
      .run(token, userId, now, now + SESSION_TTL_MS);
    return token;
  }

  /** `invite`: pass a code to require and spend it; leave undefined when the site is open. */
  createGuest(nickname?: unknown, avatarId?: unknown, invite?: { code: unknown }): { token: string; user: UserProfile } {
    const id = `u_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const now = Date.now();
    const suffix = String(Math.floor(1000 + Math.random() * 9000));
    const safeNick = cleanNickname(nickname, this.nicknameRules) || `玩家${suffix}`;
    const validAvatar =
      AVATARS.find((a) => a.id === avatarId)?.id ?? AVATARS[Math.floor(Math.random() * AVATARS.length)].id;

    const token = this.transaction(() => {
      if (invite) this.consumeInvite(invite.code);
      this.db
        .prepare(
          `INSERT INTO users (id, username, password_hash, nickname, avatar_id, is_guest, created_at, updated_at)
           VALUES (?, NULL, NULL, ?, ?, 1, ?, ?)`,
        )
        .run(id, safeNick, validAvatar, now, now);
      return this.createSession(id);
    });
    const row = this.db.prepare('SELECT * FROM users WHERE id = ?').get(id) as unknown as UserRow;
    return { token, user: rowToProfile(row) };
  }

  async registerUser(params: {
    username: unknown;
    password: unknown;
    nickname?: unknown;
    upgradeGuestUserId?: string;
    /** Required for brand new accounts when the site is invite-only; upgrading a guest needs none. */
    invite?: { code: unknown };
  }): Promise<{ token: string; user: UserProfile }> {
    const username = cleanUsername(params.username);
    const password = checkPassword(params.password);
    const nickname = cleanNickname(params.nickname, this.nicknameRules);
    const taken = () => this.db.prepare('SELECT id FROM users WHERE username = ?').get(username) !== undefined;
    if (taken()) throw new Error('该用户名已被注册');

    const passwordHash = await hashPassword(password);

    return this.transaction(() => {
      // Hashing is async, so someone may have taken the name meanwhile.
      if (taken()) throw new Error('该用户名已被注册');
      const now = Date.now();
      const guest = params.upgradeGuestUserId
        ? (this.db.prepare('SELECT * FROM users WHERE id = ?').get(params.upgradeGuestUserId) as unknown as UserRow | undefined)
        : undefined;

      let id: string;
      if (guest && guest.is_guest === 1) {
        id = guest.id;
        this.db
          .prepare(`UPDATE users SET username = ?, password_hash = ?, nickname = ?, is_guest = 0, updated_at = ? WHERE id = ?`)
          .run(username, passwordHash, nickname || guest.nickname, now, id);
      } else {
        if (params.invite) this.consumeInvite(params.invite.code);
        id = `u_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
        const avatarId = AVATARS[Math.floor(Math.random() * AVATARS.length)].id;
        this.db
          .prepare(
            `INSERT INTO users (id, username, password_hash, nickname, avatar_id, is_guest, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
          )
          .run(id, username, passwordHash, nickname || username, avatarId, now, now);
      }
      const token = this.createSession(id);
      return { token, user: this.getUser(id)! };
    });
  }

  async loginUser(usernameRaw: unknown, password: unknown): Promise<{ token: string; user: UserProfile }> {
    const username = typeof usernameRaw === 'string' ? usernameRaw.trim().toLowerCase() : '';
    const pw = typeof password === 'string' ? password.slice(0, 128) : '';
    const row = this.db
      .prepare('SELECT * FROM users WHERE username = ?')
      .get(username) as unknown as UserRow | undefined;
    const ok = await verifyPassword(pw, row?.password_hash ?? DUMMY_HASH);
    if (!row || !row.password_hash || !ok) throw new Error('用户名或密码错误');
    // The account may have been deleted or its password reset while the hash was computed.
    const current = this.db.prepare('SELECT password_hash FROM users WHERE id = ?').get(row.id) as { password_hash: string } | undefined;
    if (current?.password_hash !== row.password_hash) throw new Error('用户名或密码错误');
    const token = this.createSession(row.id);
    return { token, user: rowToProfile(row) };
  }

  getUser(id: string): UserProfile | null {
    const row = this.db.prepare('SELECT * FROM users WHERE id = ?').get(id) as unknown as UserRow | undefined;
    return row ? rowToProfile(row) : null;
  }

  findByUsername(username: string): UserProfile | null {
    const row = this.db
      .prepare('SELECT * FROM users WHERE username = ?')
      .get(username.trim().toLowerCase()) as unknown as UserRow | undefined;
    return row ? rowToProfile(row) : null;
  }

  async checkUserPassword(userId: string, password: unknown): Promise<boolean> {
    const row = this.db.prepare('SELECT password_hash FROM users WHERE id = ?').get(userId) as
      | { password_hash: string | null }
      | undefined;
    if (!row?.password_hash || typeof password !== 'string') return false;
    return verifyPassword(password.slice(0, 128), row.password_hash);
  }

  /** Sets a new password and signs out every device except `keepToken`. */
  async setPassword(userId: string, passwordRaw: unknown, keepToken: string | null = null): Promise<void> {
    const hash = await hashPassword(checkPassword(passwordRaw));
    this.transaction(() => {
      this.db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(hash, Date.now(), userId);
      this.db.prepare('DELETE FROM sessions WHERE user_id = ? AND token != ?').run(userId, keepToken ?? '');
    });
  }

  deleteSession(token: string): void {
    this.db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  }

  /** Removes the account. Other players keep their match history, with the name taken out of it. */
  deleteUser(userId: string): boolean {
    return this.transaction(() => {
      const anonymous = `deleted_${crypto.randomUUID().slice(0, 8)}`;
      this.db
        .prepare('UPDATE match_participants SET user_id = ?, nickname = ?, avatar_id = ? WHERE user_id = ?')
        .run(anonymous, DELETED_NICKNAME, AVATARS[0].id, userId);
      this.db.prepare('UPDATE matches SET winner_user_id = ? WHERE winner_user_id = ?').run(anonymous, userId);
      return Number(this.db.prepare('DELETE FROM users WHERE id = ?').run(userId).changes) > 0;
    });
  }

  countUsers(): { accounts: number; guests: number; matches: number; supporters: number } {
    return this.db
      .prepare(
        `SELECT (SELECT COUNT(*) FROM users WHERE is_guest = 0) AS accounts,
                (SELECT COUNT(*) FROM users WHERE is_guest = 1) AS guests,
                (SELECT COUNT(*) FROM matches) AS matches,
                (SELECT COUNT(*) FROM users WHERE supporter_until = -1 OR supporter_until > ?) AS supporters`,
      )
      .get(Date.now()) as { accounts: number; guests: number; matches: number; supporters: number };
  }

  getUserByToken(token: string | undefined | null): UserProfile | null {
    if (!token) return null;
    const now = Date.now();
    const row = this.db
      .prepare(
        `SELECT u.*, s.expires_at AS session_expires FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token = ? AND s.expires_at > ?`,
      )
      .get(token, now) as unknown as (UserRow & { session_expires: number }) | undefined;
    if (!row) return null;
    // Keep active players signed in: with invites on, a guest whose session lapses is locked out.
    if (row.session_expires - now < SESSION_RENEW_MS) {
      this.db.prepare('UPDATE sessions SET expires_at = ? WHERE token = ?').run(now + SESSION_TTL_MS, token);
    }
    return rowToProfile(row);
  }

  updateProfile(
    userId: string,
    updates: { nickname?: unknown; avatarId?: unknown; tableTheme?: unknown },
  ): UserProfile {
    const current = this.db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(userId) as unknown as UserRow | undefined;
    if (!current) {
      throw new Error('用户不存在');
    }

    // Unchanged names skip the rules, so older names do not block saving a new avatar.
    const nickname =
      updates.nickname !== undefined && updates.nickname !== current.nickname
        ? cleanNickname(updates.nickname, this.nicknameRules) || current.nickname
        : current.nickname;
    const avatarId = AVATARS.find((a) => a.id === updates.avatarId)?.id ?? current.avatar_id;
    let tableTheme: TableThemeId = isTableThemeId(current.table_theme) ? current.table_theme : 'classic';
    if (updates.tableTheme !== undefined) {
      if (!isTableThemeId(updates.tableTheme)) throw new Error('桌布主题无效');
      if (updates.tableTheme !== 'classic' && !isSupporter(rowToProfile(current))) {
        throw new Error('该桌布皮肤需要桌友会员权益才能启用');
      }
      tableTheme = updates.tableTheme;
    }

    this.db
      .prepare('UPDATE users SET nickname = ?, avatar_id = ?, table_theme = ?, updated_at = ? WHERE id = ?')
      .run(nickname, avatarId, tableTheme, Date.now(), userId);

    const row = this.db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as unknown as UserRow;
    return rowToProfile(row);
  }

  saveMatchResult(roomCode: string, result: MatchResult): string {
    const matchId = `m_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const winner = result.participants.find((p) => p.seatIndex === result.winnerSeatIndex);

    this.db.exec('BEGIN');
    try {
      this.db
        .prepare(
          `INSERT INTO matches (id, room_code, game_type, winner_user_id, player_count, duration_sec, finished_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          matchId,
          roomCode,
          result.gameType,
          winner?.userId ?? null,
          result.participants.length,
          result.durationSec,
          result.finishedAt,
        );

      const insertPart = this.db.prepare(
        `INSERT INTO match_participants (match_id, user_id, seat_index, nickname, avatar_id, is_bot, rank, score, stats_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );

      for (const p of result.participants) {
        insertPart.run(
          matchId,
          p.userId,
          p.seatIndex,
          p.nickname,
          p.avatarId,
          p.isBot ? 1 : 0,
          p.rank,
          p.score,
          JSON.stringify(p.stats ?? {}),
        );
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    return matchId;
  }

  getUserStats(userId: string): UserStats {
    const rows = this.db
      .prepare(
        `SELECT m.id as match_id, m.room_code, m.game_type, m.player_count, m.duration_sec, m.finished_at,
                mp.rank, mp.score, mp.stats_json
         FROM match_participants mp
         JOIN matches m ON m.id = mp.match_id
         WHERE mp.user_id = ? AND mp.is_bot = 0
         ORDER BY m.finished_at DESC
         LIMIT 100`,
      )
      .all(userId) as Array<{
      match_id: string;
      room_code: string;
      game_type: GameType;
      player_count: number;
      duration_sec: number;
      finished_at: number;
      rank: number;
      score: number;
      stats_json: string;
    }>;

    const emptyGameEntry = (gameType: GameType): GameStatsEntry => ({
      gameType,
      matches: 0,
      wins: 0,
      winRate: 0,
      highlights: {},
    });

    const byGame: Record<GameType, GameStatsEntry> = {
      ludo: emptyGameEntry('ludo'),
      gems: emptyGameEntry('gems'),
      valley: emptyGameEntry('valley'),
      talisman: emptyGameEntry('talisman'),
      fengsheng: emptyGameEntry('fengsheng'),
      luckybox: emptyGameEntry('luckybox'),
      railway: emptyGameEntry('railway'),
      sixth: emptyGameEntry('sixth'),
      isle: emptyGameEntry('isle'),
      avalon: emptyGameEntry('avalon'),
      lastcard: emptyGameEntry('lastcard'),
      citadels: emptyGameEntry('citadels'),
      arknova: emptyGameEntry('arknova'),
      greed: emptyGameEntry('greed'),
      codenames: emptyGameEntry('codenames'),
      monopoly: emptyGameEntry('monopoly'),
      mosaic: emptyGameEntry('mosaic'),
      duel: emptyGameEntry('duel'),
      foundry: emptyGameEntry('foundry'),
      drift: emptyGameEntry('drift'),
    };

    let totalMatches = 0;
    let totalWins = 0;

    for (const row of rows) {
      totalMatches += 1;
      if (row.rank === 1) totalWins += 1;

      const entry = byGame[row.game_type] ?? emptyGameEntry(row.game_type);
      entry.matches += 1;
      if (row.rank === 1) entry.wins += 1;

      try {
        const parsed = JSON.parse(row.stats_json) as Record<string, unknown>;
        for (const [key, val] of Object.entries(parsed)) {
          if (typeof val === 'number') {
            entry.highlights[key] = (entry.highlights[key] ?? 0) + val;
          }
        }
      } catch {
        // ignore malformed stats json
      }
    }

    for (const entry of Object.values(byGame)) {
      entry.winRate = entry.matches > 0 ? Math.round((entry.wins / entry.matches) * 100) : 0;
    }

    const recentRows = rows.slice(0, 20);
    const getOpponents = this.db.prepare(
      `SELECT nickname, avatar_id, is_bot, rank FROM match_participants
       WHERE match_id = ? AND user_id != ?
       ORDER BY rank ASC`,
    );

    const recentMatches: MatchHistoryItem[] = recentRows.map((row) => {
      const oppRows = getOpponents.all(row.match_id, userId) as Array<{
        nickname: string;
        avatar_id: string;
        is_bot: number;
        rank: number;
      }>;
      let details: Record<string, number | string> = {};
      try {
        details = JSON.parse(row.stats_json) as Record<string, number | string>;
      } catch {
        details = {};
      }
      return {
        matchId: row.match_id,
        roomCode: row.room_code,
        gameType: row.game_type,
        rank: row.rank,
        playerCount: row.player_count,
        score: row.score,
        durationSec: row.duration_sec,
        finishedAt: row.finished_at,
        opponents: oppRows.map((o) => ({
          nickname: o.nickname,
          avatarId: o.avatar_id,
          isBot: o.is_bot === 1,
          rank: o.rank,
        })),
        details,
      };
    });

    return {
      totalMatches,
      totalWins,
      winRate: totalMatches > 0 ? Math.round((totalWins / totalMatches) * 100) : 0,
      byGame,
      recentMatches,
    };
  }

  saveRoomSnapshot(code: string, gameType: GameType, status: string, snapshot: unknown): void {
    this.db
      .prepare(
        `INSERT INTO room_snapshots (code, game_type, status, snapshot_json, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(code) DO UPDATE SET
           status = excluded.status,
           snapshot_json = excluded.snapshot_json,
           updated_at = excluded.updated_at`,
      )
      .run(code, gameType, status, JSON.stringify(snapshot), Date.now());
  }

  deleteRoomSnapshot(code: string): void {
    this.db.prepare('DELETE FROM room_snapshots WHERE code = ?').run(code);
  }

  loadActiveRoomSnapshots(): Array<{ code: string; snapshot: unknown }> {
    const cutoff = Date.now() - 1000 * 60 * 60 * 12; // 12 hours
    this.db.prepare('DELETE FROM room_snapshots WHERE updated_at < ?').run(cutoff);
    const rows = this.db
      .prepare("SELECT code, snapshot_json FROM room_snapshots WHERE status IN ('waiting', 'playing')")
      .all() as Array<{ code: string; snapshot_json: string }>;

    const result: Array<{ code: string; snapshot: unknown }> = [];
    for (const row of rows) {
      try {
        result.push({ code: row.code, snapshot: JSON.parse(row.snapshot_json) });
      } catch {
        // skip corrupted snapshot
      }
    }
    return result;
  }
}
