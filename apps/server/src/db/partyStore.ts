import type { DatabaseSync } from 'node:sqlite';
import { beijingWeekKey, type PartyReport, type PlayAllowance, type Companion } from '@partygame/shared';

export type PartyPolicy = {
  mode: PlayAllowance['mode'];
  minutes: number;
  weekly: number;
  freeFirstParty: boolean;
};
export const defaultPolicy: PartyPolicy = { mode: 'daily', minutes: 45, weekly: 3, freeFirstParty: false };

function day(now: number) {
  return new Date(now + 28_800_000).toISOString().slice(0, 10);
}

/** Private party records. Store display names only in users, so account removal also removes them from reports. */
export class PartyStore {
  constructor(private sql: DatabaseSync) {
    sql.exec(`
      CREATE TABLE IF NOT EXISTS party_reports (
        id TEXT PRIMARY KEY, finished_at INTEGER NOT NULL, data TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS party_attendees (
        party_id TEXT REFERENCES party_reports(id) ON DELETE CASCADE,
        user_id TEXT REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY (party_id,user_id)
      );
      CREATE INDEX IF NOT EXISTS idx_attendees_user ON party_attendees(user_id);
      CREATE TABLE IF NOT EXISTS party_passes (
        user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
        period TEXT NOT NULL, party_id TEXT NOT NULL, started_at INTEGER NOT NULL,
        PRIMARY KEY(user_id,period,party_id)
      );
    `);
  }

  purge(now: number) {
    this.sql
      .prepare("DELETE FROM party_passes WHERE period != 'first' AND started_at < ?")
      .run(now - 15 * 86400000);
    this.sql.exec(
      'DELETE FROM party_reports WHERE NOT EXISTS (SELECT 1 FROM party_attendees WHERE party_id=party_reports.id)',
    );
  }

  save(id: string, report: PartyReport) {
    if (!report.games) return;
    const data = { ...report, players: report.players.map(({ nickname, avatarId, ...stats }) => stats) };
    this.sql
      .prepare(
        `INSERT INTO party_reports(id,finished_at,data) VALUES(?,?,?)
      ON CONFLICT(id) DO UPDATE SET finished_at=excluded.finished_at,data=excluded.data`,
      )
      .run(id, report.finishedAt, JSON.stringify(data));
    const add = this.sql.prepare('INSERT OR IGNORE INTO party_attendees SELECT ?,id FROM users WHERE id=?');
    for (const p of report.players) add.run(id, p.id);
  }

  recent(userId: string) {
    const rows = this.sql
      .prepare(
        `SELECT r.data FROM party_attendees a JOIN party_reports r ON r.id=a.party_id
      WHERE a.user_id=? ORDER BY r.finished_at DESC LIMIT 12`,
      )
      .all(userId);
    const profile = this.sql.prepare('SELECT nickname,avatar_id,hide_awards FROM users WHERE id=?');
    return rows.map((r) => {
      const data = JSON.parse(String(r.data)) as PartyReport;
      data.players = data.players.map((p, i) => {
        const u = profile.get(p.id);
        return u
          ? { ...p, nickname: String(u.nickname), avatarId: String(u.avatar_id), hideAwards: !!u.hide_awards }
          : { ...p, id: 'former-' + i, nickname: '已注销玩家', avatarId: 'a01', hideAwards: true };
      });
      return data;
    });
  }

  /** Only includes people already met, never other accounts or bot rows. */
  companions(userId: string, seated?: string[]): Companion[] {
    if (seated?.length === 0) return [];
    const params = (seated ?? []).map(() => '?').join(',');
    return this.sql
      .prepare(
        `SELECT u.id,u.nickname,u.avatar_id AS avatarId,COUNT(*) AS games,
      SUM(CASE WHEN me.rank=1 AND (m.game_type NOT IN ('gomoku','xiangqi') OR m.winner_user_id IS NOT NULL) THEN 1 ELSE 0 END) AS wins,
      SUM(CASE WHEN peer.rank=1 AND (m.game_type NOT IN ('gomoku','xiangqi') OR m.winner_user_id IS NOT NULL) THEN 1 ELSE 0 END) AS otherWins,MAX(m.finished_at) AS last
      FROM match_participants me JOIN match_participants peer ON peer.match_id=me.match_id
      JOIN matches m ON m.id=me.match_id JOIN users u ON u.id=peer.user_id
      WHERE me.user_id=? AND me.is_bot=0 AND peer.is_bot=0 AND peer.user_id!=me.user_id
      ${seated ? 'AND peer.user_id IN (' + params + ')' : ''}
      GROUP BY u.id ORDER BY games DESC,last DESC LIMIT 20`,
      )
      .all(userId, ...(seated ?? [])) as unknown as Companion[];
  }

  /** Receives the current room id, never a client-supplied period or timestamp. */
  allowance(
    policy: PartyPolicy,
    host: string,
    humans: string[],
    id: string,
    now: number,
    spend = false,
  ): PlayAllowance | undefined {
    const { mode, minutes, weekly, freeFirstParty } = policy;
    const one = this.sql.prepare(
      'SELECT party_id,started_at FROM party_passes WHERE user_id=? AND period=? LIMIT 1',
    );
    const save = this.sql.prepare('INSERT OR IGNORE INTO party_passes VALUES (?,?,?,?)');
    if (freeFirstParty) {
      const first = one.get(host, 'first');
      if (!first || first.party_id === id) {
        if (spend && !first) save.run(host, 'first', id, now);
        return { mode, firstParty: true, limit: 0, remaining: 0 };
      }
    }
    if (mode === 'minutes') {
      const period = 'd:' + day(now);
      const starts = humans.map((h) => one.get(h, period)?.started_at);
      const latest = starts.length ? Math.max(...starts.map((t) => Number(t ?? now))) : now;
      const midnight = Date.parse(day(now) + 'T00:00:00+08:00') + 86_400_000;
      const until = Math.min(midnight, latest + minutes * 60_000);
      if (spend && until > now) for (const h of humans) save.run(h, period, '', now);
      return {
        mode,
        limit: minutes,
        remaining: Math.max(0, Math.ceil((until - now) / 60_000)),
        until: spend || starts.every((t) => t != null) ? until : undefined,
      };
    }
    if (mode === 'weekly') {
      const period = 'w:' + beijingWeekKey(now);
      const used = this.sql
        .prepare('SELECT party_id FROM party_passes WHERE user_id=? AND period=?')
        .all(host, period);
      const open = used.some((row) => row.party_id === id);
      if (spend && !open && used.length < weekly) save.run(host, period, id, now);
      return { mode, limit: weekly, remaining: Math.max(0, weekly - used.length), covered: open };
    }
    return undefined;
  }
}
