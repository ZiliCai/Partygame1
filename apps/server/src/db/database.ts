import { PartyStore } from './partyStore.js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { promisify } from 'node:util';
import {
  AVATARS,
  storyMap,
  BADGES,
  WEEKLY_GOALS,
  WEEKLY_GOAL_XP,
  WEEKLY_LONG_MINUTES,
  BIG_TABLE_HUMANS,
  GROWTH_ITEMS,
  ITEM_HOLD_LIMIT,
  COINS_FRIEND_MATCH,
  COINS_PRACTICE_DAILY_MATCHES,
  COINS_PRACTICE_MATCH,
  COINS_START,
  COINS_WEEKLY_GOAL,
  COINS_WIN_BONUS,
  getGrowthItem,
  levelUpCoinsBetween,
  MARATHON_MINUTES,
  gameMastery,
  TREAT_BONUS,
  XP_MIN_SECONDS,
  XP_PRACTICE_DAILY_CAP,
  beijingWeekKey,
  type GrowthItemId,
  type GrowthItems,
  getGrowthFrame,
  getGrowthTitle,
  levelForXp,
  matchXp,
  xpKindFor,
  xpMinuteCap,
  type GrowthSummary,
  type WeeklyLeaderboard,
  isSupporter,
  isTableThemeId,
  type GameStatsEntry,
  type GameType,
  type MatchHistoryItem,
  type MatchHistoryPage,
  type PlayTrend,
  type TrendPoint,
  FREE_HISTORY_DAYS,
  MEMBER_ROOM_KEEP_DAYS,
  type MatchResult,
  type TableThemeId,
  type UserProfile,
  type UserStats,
  ROOM_CODE_ALPHABET,
  VOICE_PACKS,
  getVoicePack,
  isVoicePackId,
  type VoicePackId,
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
  xp: number | null;
  title_id: string | null;
  frame_id: string | null;
  leaderboard_hidden: number | null;
  items_json: string | null;
  coins: number | null;
  voice_packs_json: string | null;
  voice_pack: string | null;
  hide_awards: number;
  trial_used: number;
  entrance: number;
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

/** A shop purchase that can't go through (message is shown to the player). */
export class ShopError extends Error {}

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
interface HistoryRow {
  match_id: string;
  room_code: string;
  game_type: GameType;
  player_count: number;
  duration_sec: number;
  finished_at: number;
  rank: number;
  score: number;
  stats_json: string;
}

export function beijingDayKey(now = Date.now()): string {
  return new Date(now + 8 * 3_600_000).toISOString().slice(0, 10);
}

function parseItems(json: string | null | undefined): GrowthItems {
  if (!json) return {};
  try {
    const raw = JSON.parse(json) as Record<string, unknown>;
    const out: GrowthItems = {};
    for (const { id } of GROWTH_ITEMS) {
      const n = Number(raw[id]);
      if (Number.isFinite(n) && n > 0) out[id] = Math.min(ITEM_HOLD_LIMIT, Math.floor(n));
    }
    return out;
  } catch {
    return {};
  }
}

function parseVoicePacks(raw: string | null): VoicePackId[] {
  try {
    const list = JSON.parse(raw ?? '[]');
    return Array.isArray(list) ? VOICE_PACKS.map((p) => p.id).filter((id) => list.includes(id)) : [];
  } catch {
    return [];
  }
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
    xp: row.xp ?? 0,
    titleId: row.title_id ?? null,
    frameId: getGrowthFrame(row.frame_id)?.member && !isSupporter({supporterUntil}) ? null : row.frame_id ?? null,
    leaderboardHidden: row.leaderboard_hidden === 1,
    items: parseItems(row.items_json),
    coins: row.coins ?? COINS_START,
    voicePacks: parseVoicePacks(row.voice_packs_json),
    voicePack: isVoicePackId(row.voice_pack) && (!getVoicePack(row.voice_pack)?.member || isSupporter({supporterUntil})) ? row.voice_pack : null,
    trialUsed: !!row.trial_used,
    hideAwards: !!row.hide_awards,
    entrance: !!row.entrance && isSupporter({supporterUntil}),
    createdAt: row.created_at,
  };
}

export class AppDatabase {
  private readonly db: DatabaseSync;
  readonly parties:PartyStore;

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
    this.parties = new PartyStore(this.db);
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
    if (!cols.has('xp')) this.db.exec('ALTER TABLE users ADD COLUMN xp INTEGER NOT NULL DEFAULT 0;');
    if (!cols.has('title_id')) this.db.exec('ALTER TABLE users ADD COLUMN title_id TEXT;');
    if (!cols.has('frame_id')) this.db.exec('ALTER TABLE users ADD COLUMN frame_id TEXT;');
    if (!cols.has('leaderboard_hidden')) this.db.exec('ALTER TABLE users ADD COLUMN leaderboard_hidden INTEGER NOT NULL DEFAULT 0;');
    if (!cols.has('items_json')) this.db.exec("ALTER TABLE users ADD COLUMN items_json TEXT NOT NULL DEFAULT '{}';");
    if (!cols.has('treats_used')) this.db.exec('ALTER TABLE users ADD COLUMN treats_used INTEGER NOT NULL DEFAULT 0;');
    for(const setting of ['hide_awards','trial_used','entrance']) {
      if(!cols.has(setting)) this.db.exec('ALTER TABLE users ADD COLUMN '+setting+' INTEGER NOT NULL DEFAULT 0');
    }
    if (!cols.has('voice_packs_json')) this.db.exec("ALTER TABLE users ADD COLUMN voice_packs_json TEXT NOT NULL DEFAULT '[]';");
    if (!cols.has('voice_pack')) this.db.exec('ALTER TABLE users ADD COLUMN voice_pack TEXT;');
    if (!cols.has('coins')) this.db.exec(`ALTER TABLE users ADD COLUMN coins INTEGER NOT NULL DEFAULT ${COINS_START};`);

    // Growth ledger: one row per human per finished match (constants/growth.ts has the rules).
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS xp_events (
        match_id TEXT NOT NULL,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        game_type TEXT NOT NULL,
        xp INTEGER NOT NULL,
        kind TEXT NOT NULL,
        minutes REAL NOT NULL,
        day_key TEXT NOT NULL,
        week_key TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (match_id, user_id)
      );
      CREATE INDEX IF NOT EXISTS idx_xp_week ON xp_events(week_key, kind);
      CREATE INDEX IF NOT EXISTS idx_xp_user_day ON xp_events(user_id, day_key);

      CREATE TABLE IF NOT EXISTS weekly_goal_claims (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        week_key TEXT NOT NULL,
        goal_id TEXT NOT NULL,
        xp INTEGER NOT NULL,
        claimed_at INTEGER NOT NULL,
        PRIMARY KEY (user_id, week_key, goal_id)
      );
    `);
    // Treat-card experience is kept apart from `xp`, so the weekly board leaves it out.
    const xpCols = new Set(
      (this.db.prepare('PRAGMA table_info(xp_events)').all() as Array<{ name: string }>).map((c) => c.name),
    );
    if (!xpCols.has('bonus')) this.db.exec('ALTER TABLE xp_events ADD COLUMN bonus INTEGER NOT NULL DEFAULT 0;');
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
      this.parties.purge(now);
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
      this.db.prepare('DELETE FROM xp_events WHERE user_id = ?').run(userId);
      this.db.prepare('DELETE FROM weekly_goal_claims WHERE user_id = ?').run(userId);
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

  tryMembership(userId:string):UserProfile {
    const now=Date.now();
    const res=this.db.prepare('UPDATE users SET trial_used=1,supporter_until=? WHERE id=? AND is_guest=0 AND trial_used=0 AND COALESCE(supporter_until,0) BETWEEN 0 AND ?').run(now+3*86400000,userId,now);
    if(!res.changes) throw new Error('需要已绑定的非会员账号，每个账号限体验一次');
    return this.getUser(userId)!;
  }

  updateProfile(
    userId: string,
    updates: {
      nickname?: unknown;
      avatarId?: unknown;
      tableTheme?: unknown;
      titleId?: unknown;
      frameId?: unknown;
      leaderboardHidden?: unknown;
      hideAwards?: unknown;
      entrance?: unknown;
    },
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

    // Titles and frames are earned by level; the server checks again rather than trust the page.
    const level = levelForXp(current.xp ?? 0);
    let titleId = current.title_id ?? null;
    if (updates.titleId !== undefined) {
      if (updates.titleId === null) titleId = null;
      else {
        const t = getGrowthTitle(typeof updates.titleId === 'string' ? updates.titleId : null);
        if (!t) throw new Error('称号无效');
        if (level < t.level) throw new Error(`称号「${t.name}」需要 Lv.${t.level}`);
        titleId = t.id;
      }
    }
    let frameId = current.frame_id ?? null;
    if (updates.frameId !== undefined) {
      if (updates.frameId === null) frameId = null;
      else {
        const f = getGrowthFrame(typeof updates.frameId === 'string' ? updates.frameId : null);
        if (!f) throw new Error('头像框无效');
        if (f.member && !isSupporter(rowToProfile(current))) throw new Error('月桂头像框是会员装扮');
        if (level < f.level) throw new Error(`头像框「${f.name}」需要 Lv.${f.level}`);
        frameId = f.id;
      }
    }
    const hideAwards = typeof updates.hideAwards === 'boolean' ? Number(updates.hideAwards) : current.hide_awards;
    if(updates.entrance===true && !isSupporter(rowToProfile(current))) throw new Error('入场特效是会员装扮');
    const entrance = typeof updates.entrance === 'boolean' ? Number(updates.entrance) : current.entrance;
    const hidden =
      typeof updates.leaderboardHidden === 'boolean' ? (updates.leaderboardHidden ? 1 : 0) : (current.leaderboard_hidden ?? 0);

    this.db
      .prepare(
        `UPDATE users SET nickname = ?, avatar_id = ?, table_theme = ?, title_id = ?, frame_id = ?,
         leaderboard_hidden = ?, hide_awards = ?, entrance = ?, updated_at = ? WHERE id = ?`,
      )
      .run(nickname, avatarId, tableTheme, titleId, frameId, hidden, hideAwards, entrance, Date.now(), userId);

    const row = this.db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as unknown as UserRow;
    return rowToProfile(row);
  }

  /** `treatUserId`: the host who put a treat card on this match; the card is used here if it applies. */
  saveMatchResult(roomCode: string, result: MatchResult, treatUserId?: string | null, party?:{id:string;report:import('@partygame/shared').PartyReport}): string {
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
      this.awardGrowth(matchId, result, treatUserId ?? null);
      if (party) this.parties.save(party.id,party.report);
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    return matchId;
  }

  private toHistory(rows: HistoryRow[], userId: string): MatchHistoryItem[] {
    const getOpponents = this.db.prepare(
      `SELECT nickname, avatar_id, is_bot, rank FROM match_participants
       WHERE match_id = ? AND user_id != ?
       ORDER BY rank ASC`,
    );
    return rows.map((row) => {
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
  }

  /** One page of a player's matches, newest first. Free accounts only reach back FREE_HISTORY_DAYS. */
  getMatchHistory(userId: string, before: number | undefined, limit: number, now = Date.now()): MatchHistoryPage {
    const member = isSupporter(this.getUser(userId), now);
    const since = member ? 0 : now - FREE_HISTORY_DAYS * 86_400_000;
    const rows = this.db
      .prepare(
        `SELECT m.id as match_id, m.room_code, m.game_type, m.player_count, m.duration_sec, m.finished_at,
                mp.rank, mp.score, mp.stats_json
         FROM match_participants mp
         JOIN matches m ON m.id = mp.match_id
         WHERE mp.user_id = ? AND mp.is_bot = 0 AND m.finished_at < ? AND m.finished_at >= ?
         ORDER BY m.finished_at DESC
         LIMIT ?`,
      )
      .all(userId, before ?? Number.MAX_SAFE_INTEGER, since, limit + 1) as unknown as HistoryRow[];
    const page: MatchHistoryPage = { matches: this.toHistory(rows.slice(0, limit), userId), hasMore: rows.length > limit };
    if (!member && !page.hasMore) {
      const older = this.db
        .prepare(
          `SELECT COUNT(*) AS n FROM match_participants mp JOIN matches m ON m.id = mp.match_id
           WHERE mp.user_id = ? AND mp.is_bot = 0 AND m.finished_at < ?`,
        )
        .get(userId, since) as { n: number };
      page.hiddenOlder = older.n;
    }
    return page;
  }

  /** Matches and wins per Beijing month for the last `months` months, overall and for the five most played games. */
  getPlayTrend(userId: string, months = 12, now = Date.now()): PlayTrend {
    const keys: string[] = [];
    const bj = new Date(now + 8 * 3_600_000);
    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(Date.UTC(bj.getUTCFullYear(), bj.getUTCMonth() - i, 1));
      keys.push(d.toISOString().slice(0, 7));
    }
    const start = Date.UTC(Number(keys[0].slice(0, 4)), Number(keys[0].slice(5, 7)) - 1, 1) - 8 * 3_600_000;
    const blank = () => keys.map((month) => ({ month, matches: 0, wins: 0 }));
    const overall = blank();
    const perGame = new Map<GameType, TrendPoint[]>();
    const rows = this.db
      .prepare(
        `SELECT m.game_type, m.finished_at, mp.rank, mp.stats_json FROM match_participants mp
         JOIN matches m ON m.id = mp.match_id
         WHERE mp.user_id = ? AND mp.is_bot = 0 AND m.finished_at >= ?`,
      )
      .iterate(userId, start) as unknown as Iterable<{ game_type: GameType; finished_at: number; rank: number; stats_json: string }>;
    for (const row of rows) {
      const i = keys.indexOf(new Date(row.finished_at + 8 * 3_600_000).toISOString().slice(0, 7));
      if (i < 0) continue;
      let won = row.rank === 1;
      if (won && (row.game_type === 'gomoku' || row.game_type === 'xiangqi')) {
        try {
          if ((JSON.parse(row.stats_json) as { draw?: number }).draw === 1) won = false;
        } catch {
          // a malformed line counts as played
        }
      }
      const points = perGame.get(row.game_type) ?? blank();
      perGame.set(row.game_type, points);
      for (const p of [overall[i], points[i]]) {
        p.matches += 1;
        if (won) p.wins += 1;
      }
    }
    const total = (p: TrendPoint[]) => p.reduce((n, x) => n + x.matches, 0);
    const games = [...perGame.entries()]
      .sort((a, b) => total(b[1]) - total(a[1]))
      .slice(0, 5)
      .map(([gameType, points]) => ({ gameType, points }));
    return { overall, games };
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
         LIMIT 20`,
      )
      .all(userId) as unknown as HistoryRow[];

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
      ...storyMap(emptyGameEntry),
      drift: emptyGameEntry('drift'),
      gomoku: emptyGameEntry('gomoku'),
      xiangqi: emptyGameEntry('xiangqi'),
      holdem: emptyGameEntry('holdem'),
      dengyan: emptyGameEntry('dengyan'),
      draw: emptyGameEntry('draw'),
      doudizhu: emptyGameEntry('doudizhu'),
      guandan: emptyGameEntry('guandan'),
    };

    let totalMatches = 0;
    let totalWins = 0;

    // Stream lifetime results independently of the short recent-history page.
    const all = this.db.prepare(`SELECT m.game_type,mp.rank,mp.stats_json FROM match_participants mp
      JOIN matches m ON m.id=mp.match_id WHERE mp.user_id=? AND mp.is_bot=0`).iterate(userId);
    for (const row of all as unknown as Iterable<Pick<HistoryRow,'game_type'|'rank'|'stats_json'>>) {
      totalMatches += 1;

      const entry = byGame[row.game_type] ?? emptyGameEntry(row.game_type);
      entry.matches += 1;
      let won=row.rank===1;
      try {
        const parsed = JSON.parse(row.stats_json) as Record<string, unknown>;
        if((row.game_type==='gomoku'||row.game_type==='xiangqi')&&parsed.draw===1)won=false;
        for (const [key, val] of Object.entries(parsed)) {
          if (typeof val === 'number') {
            entry.highlights[key] = (entry.highlights[key] ?? 0) + val;
          }
        }
      } catch {
        // ignore malformed stats json
      }
      if(won){totalWins++;entry.wins++;}
    }

    for (const entry of Object.values(byGame)) {
      entry.winRate = entry.matches > 0 ? Math.round((entry.wins / entry.matches) * 100) : 0;
    }

    const recentMatches = this.toHistory(rows, userId);

    return {
      totalMatches,
      totalWins,
      winRate: totalMatches > 0 ? Math.round((totalWins / totalMatches) * 100) : 0,
      byGame,
      recentMatches,
      companions:isSupporter(this.getUser(userId))
        ?this.parties.companions(userId)
        :this.parties.companions(userId).map(({id,nickname,avatarId,games,last})=>({id,nickname,avatarId,games,last})),
      parties:this.parties.recent(userId),
      growth: this.getGrowth(userId),
    };
  }

  /**
   * Give each human in a finished match their experience, inside saveMatchResult's transaction.
   * Writes xpGained / xpTotal / xpCapped / goalsDone onto the participants so the settlement shows them.
   */
  private awardGrowth(matchId: string, result: MatchResult, treatUserId: string | null): void {
    const humans = result.participants.filter((p) => !p.isBot);
    const humanCount = new Set(humans.map((p) => p.userId)).size;
    const kind = xpKindFor(humanCount);
    const dayKey = beijingDayKey(result.finishedAt);
    const weekKey = beijingWeekKey(result.finishedAt);
    const minutes = Math.min(xpMinuteCap(result.gameType), result.durationSec / 60);
    const seen = new Set<string>();

    // A treat card only works on a match with friends that gives experience; otherwise the host keeps it.
    const treater = treatUserId ? humans.find((p) => p.userId === treatUserId) : undefined;
    const treating =
      !!treater && kind !== 'practice' && result.durationSec >= XP_MIN_SECONDS && this.takeItemRaw(treater.userId, 'treat');
    if (treating) {
      result.treatBy = treater!.nickname;
      this.db.prepare('UPDATE users SET treats_used = treats_used + 1 WHERE id = ?').run(treater!.userId);
    }

    for (const p of humans) {
      if (seen.has(p.userId)) continue;
      seen.add(p.userId);
      const user = this.db.prepare('SELECT xp FROM users WHERE id = ?').get(p.userId) as { xp: number | null } | undefined;
      if (!user) continue;

      const full = matchXp(result.gameType, result.durationSec, p.rank, humanCount);
      let xp = full;
      if (kind === 'practice') {
        const used = this.db
          .prepare("SELECT COALESCE(SUM(xp), 0) AS n FROM xp_events WHERE user_id = ? AND day_key = ? AND kind = 'practice'")
          .get(p.userId, dayKey) as { n: number };
        xp = Math.max(0, Math.min(full, XP_PRACTICE_DAILY_CAP - Number(used.n)));
      }
      const bonus = treating ? Math.round(xp * TREAT_BONUS) : 0;
      this.db
        .prepare(
          `INSERT OR IGNORE INTO xp_events (match_id, user_id, game_type, xp, bonus, kind, minutes, day_key, week_key, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(matchId, p.userId, result.gameType, xp, bonus, kind, minutes, dayKey, weekKey, result.finishedAt);

      const goalsDone: string[] = [];
      if (kind !== 'practice' && xp > 0) {
        for (const g of this.weeklyGoalProgress(p.userId, weekKey)) {
          if (g.done || g.progress < (WEEKLY_GOALS.find((d) => d.id === g.id)?.target ?? Infinity)) continue;
          this.db
            .prepare('INSERT OR IGNORE INTO weekly_goal_claims (user_id, week_key, goal_id, xp, claimed_at) VALUES (?, ?, ?, ?, ?)')
            .run(p.userId, weekKey, g.id, WEEKLY_GOAL_XP, result.finishedAt);
          goalsDone.push(g.id);
        }
      }
      const before = user.xp ?? 0;
      const gained = xp + bonus + goalsDone.length * WEEKLY_GOAL_XP;
      const total = before + gained;
      if (gained > 0) this.db.prepare('UPDATE users SET xp = ? WHERE id = ?').run(total, p.userId);

      // Coins: for finishing (practice only for the first few a day), for each level reached, for each weekly goal.
      let coins = 0;
      if (result.durationSec >= XP_MIN_SECONDS) {
        if (kind === 'practice') {
          const today = this.db
            .prepare("SELECT COUNT(*) AS n FROM xp_events WHERE user_id = ? AND day_key = ? AND kind = 'practice'")
            .get(p.userId, dayKey) as { n: number };
          if (Number(today.n) <= COINS_PRACTICE_DAILY_MATCHES) coins += COINS_PRACTICE_MATCH;
        } else {
          coins += COINS_FRIEND_MATCH + (p.rank === 1 ? COINS_WIN_BONUS : 0);
        }
      }
      coins += levelUpCoinsBetween(levelForXp(before), levelForXp(total));
      coins += goalsDone.length * COINS_WEEKLY_GOAL;
      if (coins > 0) this.db.prepare('UPDATE users SET coins = coins + ? WHERE id = ?').run(coins, p.userId);

      for (const q of result.participants) {
        if (q.isBot || q.userId !== p.userId) continue;
        q.xpGained = gained;
        q.xpTotal = total;
        if (xp < full) q.xpCapped = true;
        if (goalsDone.length) q.goalsDone = goalsDone;
        if (bonus) q.xpTreat = bonus;
        if (coins) q.coinsGained = coins;
      }
    }
  }

  private readItems(userId: string): GrowthItems {
    const row = this.db.prepare('SELECT items_json FROM users WHERE id = ?').get(userId) as { items_json: string | null } | undefined;
    return parseItems(row?.items_json);
  }

  private writeItems(userId: string, items: GrowthItems): void {
    this.db.prepare('UPDATE users SET items_json = ? WHERE id = ?').run(JSON.stringify(items), userId);
  }

  /** Takes one item if the player has it. Call inside a transaction. */
  private takeItemRaw(userId: string, id: GrowthItemId): boolean {
    const held = this.readItems(userId);
    if ((held[id] ?? 0) <= 0) return false;
    held[id] = (held[id] ?? 0) - 1;
    this.writeItems(userId, held);
    return true;
  }

  /**
   * Buys one pack of an item with coins. Throws ShopError when the item is unknown or coins are short.
   * Returns the updated profile.
   */
  buyItem(userId: string, itemId: unknown): UserProfile {
    const def = typeof itemId === 'string' ? getGrowthItem(itemId) : undefined;
    if (!def) throw new ShopError('没有这个东西');
    return this.transaction(() => {
      const row = this.db.prepare('SELECT coins FROM users WHERE id = ?').get(userId) as { coins: number | null } | undefined;
      if (!row) throw new ShopError('账号不存在');
      const coins = row.coins ?? COINS_START;
      if (coins < def.price) throw new ShopError(`金币不够，还差 ${def.price - coins}`);
      const held = this.readItems(userId);
      if ((held[def.id] ?? 0) + def.pack > ITEM_HOLD_LIMIT) throw new ShopError('已经够多了，先用掉一些');
      held[def.id] = (held[def.id] ?? 0) + def.pack;
      this.writeItems(userId, held);
      this.db.prepare('UPDATE users SET coins = ? WHERE id = ?').run(coins - def.price, userId);
      return this.getUser(userId)!;
    });
  }

  /** Buys a voice pack for good and starts using it. Throws ShopError when owned already or coins are short. */
  buyVoicePack(userId: string, packId: unknown): UserProfile {
    const def = getVoicePack(packId);
    if (!def) throw new ShopError('没有这个语音包');
    if (def.member) throw new ShopError('这套声音属于会员权益，请直接使用');
    return this.transaction(() => {
      const row = this.db.prepare('SELECT coins, voice_packs_json FROM users WHERE id = ?').get(userId) as
        | { coins: number | null; voice_packs_json: string | null }
        | undefined;
      if (!row) throw new ShopError('账号不存在');
      const owned = parseVoicePacks(row.voice_packs_json);
      if (owned.includes(def.id)) throw new ShopError('已经有这个语音包了');
      const coins = row.coins ?? COINS_START;
      if (coins < def.price) throw new ShopError(`金币不够，还差 ${def.price - coins}`);
      this.db
        .prepare('UPDATE users SET coins = ?, voice_packs_json = ?, voice_pack = ? WHERE id = ?')
        .run(coins - def.price, JSON.stringify([...owned, def.id]), def.id, userId);
      return this.getUser(userId)!;
    });
  }

  /** Picks the voice pack quick phrases are spoken in; null for text only. Only packs owned. */
  setVoicePack(userId: string, packId: unknown): UserProfile {
    const user = this.getUser(userId);
    if (!user) throw new ShopError('账号不存在');
    if (packId !== null && !(isVoicePackId(packId) && (getVoicePack(packId)?.member ? isSupporter(user) : user.voicePacks?.includes(packId)))) throw new ShopError('还没有这个语音包');
    this.db.prepare('UPDATE users SET voice_pack = ? WHERE id = ?').run(packId, userId);
    return this.getUser(userId)!;
  }

  /** Uses one item now. False when the player has none left. */
  useItem(userId: string, id: GrowthItemId): boolean {
    return this.transaction(() => this.takeItemRaw(userId, id));
  }

  itemCount(userId: string, id: GrowthItemId): number {
    return this.readItems(userId)[id] ?? 0;
  }

  /** This week's goal progress from the ledger, and which goals have already paid out. */
  private weeklyGoalProgress(userId: string, weekKey: string): GrowthSummary['weekly'] {
    const row = this.db
      .prepare(
        `SELECT COUNT(*) AS n, COUNT(DISTINCT game_type) AS games, SUM(CASE WHEN minutes >= ? THEN 1 ELSE 0 END) AS long
         FROM xp_events WHERE user_id = ? AND week_key = ? AND kind != 'practice' AND xp > 0`,
      )
      .get(WEEKLY_LONG_MINUTES, userId, weekKey) as { n: number; games: number; long: number | null };
    const claimed = new Set(
      (
        this.db.prepare('SELECT goal_id FROM weekly_goal_claims WHERE user_id = ? AND week_key = ?').all(userId, weekKey) as Array<{
          goal_id: string;
        }>
      ).map((r) => r.goal_id),
    );
    const progress: Record<string, number> = { friend1: Number(row.n), games2: Number(row.games), long40: Number(row.long ?? 0) };
    return WEEKLY_GOALS.map((g) => ({ id: g.id, progress: progress[g.id] ?? 0, done: claimed.has(g.id) }));
  }

  /** Experience, per-game counts, weekly goals and badges. Counts read the whole history, not the last 100. */
  getGrowth(userId: string, now = Date.now()): GrowthSummary {
    const user = this.db.prepare('SELECT xp, treats_used FROM users WHERE id = ?').get(userId) as
      | { xp: number | null; treats_used: number | null }
      | undefined;
    const rows = this.db
      .prepare(
        `SELECT m.game_type, m.duration_sec, m.finished_at, mp.rank,
                (SELECT COUNT(DISTINCT x.user_id) FROM match_participants x WHERE x.match_id = m.id AND x.is_bot = 0) AS humans
         FROM match_participants mp JOIN matches m ON m.id = mp.match_id
         WHERE mp.user_id = ? AND mp.is_bot = 0`,
      )
      .all(userId) as Array<{ game_type: GameType; duration_sec: number; finished_at: number; rank: number; humans: number }>;

    const games: GrowthSummary['games'] = {};
    const friendWeeks = new Map<string, number>();
    let maxHumans = 0;
    let longest = 0;
    let midnight = 0;
    let wins = 0;
    let seconds = 0;
    for (const r of rows) {
      const g = (games[r.game_type] ??= { friend: 0, practice: 0 });
      if (r.humans >= 2) {
        g.friend += 1;
        const wk = beijingWeekKey(r.finished_at);
        friendWeeks.set(wk, (friendWeeks.get(wk) ?? 0) + 1);
        if (r.rank === 1) wins += 1;
        if (r.rank === 2) seconds += 1;
      } else g.practice += 1;
      maxHumans = Math.max(maxHumans, r.humans);
      longest = Math.max(longest, r.duration_sec);
      if (new Date(r.finished_at + 8 * 3_600_000).getUTCHours() < 5) midnight = 1;
    }

    // Longest run of consecutive weeks with a friend match.
    const weeks = [...friendWeeks.keys()].sort();
    let streak = 0;
    let run = 0;
    for (let i = 0; i < weeks.length; i++) {
      const gap = i > 0 ? Date.parse(`${weeks[i]}T00:00:00Z`) - Date.parse(`${weeks[i - 1]}T00:00:00Z`) : 0;
      run = i > 0 && gap === 7 * 86_400_000 ? run + 1 : 1;
      streak = Math.max(streak, run);
    }

    const fullWeek = this.db
      .prepare('SELECT COUNT(*) AS n FROM weekly_goal_claims WHERE user_id = ? GROUP BY week_key ORDER BY n DESC LIMIT 1')
      .get(userId) as { n: number } | undefined;

    const topMastery = Math.max(0, ...Object.values(games).map((g) => gameMastery(g!.friend, g!.practice).points));
    const weekKey = beijingWeekKey(now);
    const progress: Record<string, number> = {
      first: rows.length,
      ten: rows.length,
      fifty: rows.length,
      hundred: rows.length,
      firstwin: wins,
      tenwins: wins,
      runnerup: seconds,
      party: maxHumans >= 4 ? 1 : 0,
      bigtable: maxHumans >= BIG_TABLE_HUMANS ? 1 : 0,
      longnight: longest >= WEEKLY_LONG_MINUTES * 60 ? 1 : 0,
      marathon: longest >= MARATHON_MINUTES * 60 ? 1 : 0,
      midnight,
      variety: Object.keys(games).length,
      explorer: Object.keys(games).length,
      specialist: topMastery,
      regular: Math.max(0, ...friendWeeks.values()),
      fourweeks: streak,
      fullweek: Number(fullWeek?.n ?? 0),
      host: Number(user?.treats_used ?? 0),
      champion: this.weeksWon(userId, weekKey),
    };
    return {
      xp: user?.xp ?? 0,
      games,
      weekKey,
      weekly: this.weeklyGoalProgress(userId, weekKey),
      badges: BADGES.map((b) => ({ id: b.id, progress: Math.min(b.target, progress[b.id] ?? 0), earned: (progress[b.id] ?? 0) >= b.target })),
    };
  }

  /** Finished weeks (before `currentWeek`) where this player topped the friends board. Ties count. */
  private weeksWon(userId: string, currentWeek: string): number {
    const rows = this.db
      .prepare(
        `SELECT e.week_key, e.user_id, SUM(e.xp) AS n
         FROM xp_events e JOIN users u ON u.id = e.user_id
         WHERE e.kind != 'practice' AND u.is_guest = 0 AND e.week_key < ?
           AND e.week_key IN (SELECT DISTINCT week_key FROM xp_events WHERE user_id = ? AND kind != 'practice')
         GROUP BY e.week_key, e.user_id`,
      )
      .all(currentWeek, userId) as Array<{ week_key: string; user_id: string; n: number }>;
    const best = new Map<string, number>();
    for (const r of rows) best.set(r.week_key, Math.max(best.get(r.week_key) ?? 0, Number(r.n)));
    return rows.filter((r) => r.user_id === userId && Number(r.n) > 0 && Number(r.n) === best.get(r.week_key)).length;
  }

  /** This week's experience from matches with friends. Guests and hidden players are left off. */
  getWeeklyLeaderboard(viewerId: string | null, now = Date.now(), limit = 50): WeeklyLeaderboard {
    const weekKey = beijingWeekKey(now);
    const rows = this.db
      .prepare(
        `SELECT u.id, u.nickname, u.avatar_id, u.title_id, u.frame_id, u.xp, u.supporter_until, SUM(e.xp) AS week_xp
         FROM xp_events e JOIN users u ON u.id = e.user_id
         WHERE e.week_key = ? AND e.kind != 'practice' AND u.is_guest = 0 AND u.leaderboard_hidden = 0
         GROUP BY u.id HAVING week_xp > 0
         ORDER BY week_xp DESC, u.created_at ASC`,
      )
      .all(weekKey) as Array<{
      id: string;
      nickname: string;
      avatar_id: string;
      title_id: string | null;
      frame_id: string | null;
      xp: number | null;
      supporter_until: number | null;
      week_xp: number;
    }>;

    // Ties share a place: 1, 2, 2, 4.
    const ranked = rows.map((r, i) => ({ r, rank: i === 0 ? 1 : 0 }));
    for (let i = 1; i < ranked.length; i++) {
      ranked[i].rank = ranked[i].r.week_xp === ranked[i - 1].r.week_xp ? ranked[i - 1].rank : i + 1;
    }
    const entries = ranked.slice(0, limit).map(({ r, rank }) => ({
      rank,
      nickname: r.nickname,
      avatarId: r.avatar_id,
      titleId: r.title_id,
      frameId: r.frame_id,
      level: levelForXp(r.xp ?? 0),
      isMember: isSupporter({ supporterUntil: r.supporter_until }, now),
      weekXp: Number(r.week_xp),
      isMe: r.id === viewerId,
    }));

    let me: WeeklyLeaderboard['me'] = null;
    const viewer = viewerId
      ? (this.db.prepare('SELECT is_guest, leaderboard_hidden FROM users WHERE id = ?').get(viewerId) as
          | { is_guest: number; leaderboard_hidden: number }
          | undefined)
      : undefined;
    if (viewerId && viewer && viewer.is_guest === 0) {
      const mine = this.db
        .prepare("SELECT COALESCE(SUM(xp), 0) AS n FROM xp_events WHERE user_id = ? AND week_key = ? AND kind != 'practice'")
        .get(viewerId, weekKey) as { n: number };
      me = {
        rank: ranked.find((x) => x.r.id === viewerId)?.rank ?? null,
        weekXp: Number(mine.n),
        hidden: viewer.leaderboard_hidden === 1,
      };
    }
    return { weekKey, entries, me };
  }

  saveRoomSnapshot(code: string, gameType: GameType, status: string, snapshot: unknown): void {
    this.db
      .prepare(
        `INSERT INTO room_snapshots (code, game_type, status, snapshot_json, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(code) DO UPDATE SET
           game_type = excluded.game_type,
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
    // A member's table may wait this long; the room manager drops other old rooms after loading.
    const cutoff = Date.now() - MEMBER_ROOM_KEEP_DAYS * 86_400_000;
    this.db.prepare('DELETE FROM room_snapshots WHERE updated_at < ?').run(cutoff);
    const rows = this.db
      .prepare("SELECT code, snapshot_json FROM room_snapshots WHERE status IN ('waiting', 'playing', 'finished')")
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
