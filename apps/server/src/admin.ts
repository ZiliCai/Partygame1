/**
 * Admin tool. Runs next to the server on the same database; changes apply at once.
 *   node apps/server/dist/admin-cli.js <command>
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { AppDatabase } from './db/database.js';

const HELP = `用法：
  invite create [--uses 10] [--days 30] [--note 备注]   生成邀请码（--days 0 表示不过期）
  invite list                                          查看邀请码
  invite revoke <邀请码>                               作废邀请码（已经进来的人不受影响）
  redeem create [--days 30] [--uses 1] [--note 备注] [--expire-days 90]  生成桌友会员兑换码（--days 0 表示永久）
  redeem list                                          查看兑换码
  redeem revoke <兑换码>                               作废兑换码（已兑换的会员权益保留）
  user reset-password <用户名>                         换一个随机新密码，并让所有设备退出登录
  user delete <用户名> --yes                           注销账号，不能恢复
  stats                                                账号、游客、会员、对局数量
  backup [目录] [--keep 14]                            备份数据库，只留最近几份`;

function option(args: string[], name: string): string | undefined {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? undefined : args[i + 1];
}

function intOption(args: string[], name: string, fallback: number, min: number, max: number): number {
  const raw = option(args, name);
  if (raw === undefined) return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`--${name} 要填 ${min} 到 ${max} 之间的整数`);
  return n;
}

export async function runAdmin(args: string[], db: AppDatabase, print: (line: string) => void): Promise<number> {
  const [group, action, target] = args;
  if (group === 'invite' && action === 'create') {
    const days = intOption(args, 'days', 30, 0, 3650);
    const row = db.createInvite(intOption(args, 'uses', 10, 1, 10_000), days === 0 ? null : days, option(args, 'note') ?? '');
    print(`邀请码 ${row.code}`);
    print(`可用 ${row.max_uses} 次，${row.expires_at ? `${new Date(row.expires_at).toLocaleDateString('zh-CN')} 到期` : '不过期'}`);
    print(`邀请链接：https://你的域名/?invite=${row.code}`);
    return 0;
  }
  if (group === 'invite' && action === 'list') {
    const rows = db.listInvites();
    if (rows.length === 0) print('还没有邀请码');
    for (const r of rows) {
      const state = r.revoked ? '已作废' : r.expires_at && r.expires_at <= Date.now() ? '已过期' : r.used >= r.max_uses ? '已用完' : '可用';
      print(`${r.code}  ${state}  ${r.used}/${r.max_uses}  ${r.expires_at ? new Date(r.expires_at).toLocaleDateString('zh-CN') : '不过期'}  ${r.note}`);
    }
    return 0;
  }
  if (group === 'invite' && action === 'revoke' && target) {
    const ok = db.revokeInvite(target);
    print(ok ? '已作废' : '没有这个邀请码');
    return ok ? 0 : 1;
  }
  if (group === 'redeem' && action === 'create') {
    const days = intOption(args, 'days', 30, 0, 3650);
    const uses = intOption(args, 'uses', 1, 1, 10_000);
    const exp = intOption(args, 'expire-days', 0, 0, 3650);
    const row = db.createRedeemCode(days, uses, option(args, 'note') ?? '', exp === 0 ? null : exp);
    print(`兑换码 ${row.code}`);
    print(`权益 ${days === 0 ? '永久桌友会员' : `${days} 天桌友会员`}，可用 ${row.max_uses} 次`);
    return 0;
  }
  if (group === 'redeem' && action === 'list') {
    const rows = db.listRedeemCodes();
    if (rows.length === 0) print('还没有兑换码');
    for (const r of rows) {
      const state = r.revoked ? '已作废' : r.expires_at && r.expires_at <= Date.now() ? '已过期' : r.used >= r.max_uses ? '已用完' : '可用';
      print(`${r.code}  ${state}  ${r.used}/${r.max_uses}  ${r.days === 0 ? '永久' : `${r.days}天`}  ${r.note}`);
    }
    return 0;
  }
  if (group === 'redeem' && action === 'revoke' && target) {
    const ok = db.revokeRedeemCode(target);
    print(ok ? '已作废' : '没有这个兑换码');
    return ok ? 0 : 1;
  }
  if (group === 'user' && target && (action === 'reset-password' || action === 'delete')) {
    const user = db.findByUsername(target);
    if (!user) {
      print('没有这个用户');
      return 1;
    }
    if (action === 'reset-password') {
      const password = crypto.randomBytes(9).toString('base64url');
      await db.setPassword(user.id, password);
      print(`${target} 的新密码：${password}`);
      print('所有设备都已退出登录。请让对方登录后到「个人资料」改成自己的密码。');
      return 0;
    }
    if (!args.includes('--yes')) {
      print(`会永久删除账号 ${target}（昵称：${user.nickname}），不能恢复。确认请在命令最后加 --yes`);
      return 1;
    }
    db.deleteUser(user.id);
    print('已删除');
    return 0;
  }
  if (group === 'stats') {
    const s = db.countUsers();
    print(`账号 ${s.accounts} 个，游客 ${s.guests} 个，有效桌友会员 ${s.supporters} 位，完成的对局 ${s.matches} 局`);
    return 0;
  }
  if (group === 'backup') {
    const dir = action && !action.startsWith('--') ? action : (process.env.BACKUP_DIR ?? 'backups');
    const keep = intOption(args, 'keep', 14, 1, 1000);
    fs.mkdirSync(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const file = path.join(dir, `partygame-${stamp}.db`);
    // Write under a temporary name, so a half-written file is never mistaken for a backup.
    db.backupTo(`${file}.tmp`);
    fs.renameSync(`${file}.tmp`, file);
    fs.chmodSync(file, 0o600);
    const old = fs.readdirSync(dir).filter((f) => /^partygame-.*\.db$/.test(f)).sort().slice(0, -keep);
    for (const f of old) fs.rmSync(path.join(dir, f));
    print(`已备份到 ${file}${old.length ? `，清掉了 ${old.length} 份旧备份` : ''}`);
    return 0;
  }
  print(HELP);
  return group === undefined || group === 'help' || group === '--help' ? 0 : 1;
}
