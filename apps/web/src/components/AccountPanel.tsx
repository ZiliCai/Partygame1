import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

const input =
  'w-full rounded-xl border border-[#E7DFD1] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#D97706]';

/** Password, sign-out and account deletion, at the bottom of the profile page. */
export function AccountPanel() {
  const { user, logout, deleteAccount } = useAuth();
  const [open, setOpen] = useState<'password' | 'logout' | 'delete' | null>(null);
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  if (!user) return null;

  const toggle = (next: typeof open) => {
    setOpen((cur) => (cur === next ? null : next));
    setFirst('');
    setSecond('');
    setError(null);
    setDone(null);
  };

  const run = async (e: React.FormEvent, fn: () => Promise<void>) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await fn();
      setOpen(null);
      setFirst('');
      setSecond('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败，请重试');
    } finally {
      setBusy(false);
    }
  };

  const row = 'w-full py-3 text-left text-sm font-semibold';
  const errorLine = error && (
    <p role="alert" className="text-xs font-medium text-red-600">
      {error}
    </p>
  );

  return (
    <section className="mt-5 rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] px-4 py-1 shadow-xs divide-y divide-[#EFE7D8]">
      {!user.isGuest && (
        <div>
          <button type="button" onClick={() => toggle('password')} className={`${row} text-[#2C241D]`}>
            修改密码
          </button>
          {done && <p className="pb-3 text-xs font-medium text-emerald-700">{done}</p>}
          {open === 'password' && (
            <form
              className="pb-4 space-y-2.5"
              onSubmit={(e) =>
                void run(e, async () => {
                  await api.changePassword(first, second);
                  setDone('密码已修改，其他设备需要重新登录');
                })
              }
            >
              <input className={input} type="password" autoComplete="current-password" placeholder="原密码" aria-label="原密码" required value={first} onChange={(e) => setFirst(e.target.value)} />
              <input className={input} type="password" autoComplete="new-password" placeholder="新密码（至少 8 位）" aria-label="新密码" required minLength={8} maxLength={64} value={second} onChange={(e) => setSecond(e.target.value)} />
              {errorLine}
              <button type="submit" disabled={busy} className="w-full rounded-xl bg-[#2C241D] text-white py-2.5 text-sm font-semibold disabled:opacity-60">
                {busy ? '正在修改…' : '改成新密码'}
              </button>
            </form>
          )}
        </div>
      )}

      <div>
        <button type="button" onClick={() => toggle('logout')} className={`${row} text-[#2C241D]`}>
          退出登录
        </button>
        {open === 'logout' && (
          <form className="pb-4 space-y-2.5" onSubmit={(e) => void run(e, logout)}>
            <p className="text-xs leading-relaxed text-[#786B5D]">
              {user.isGuest
                ? '你是游客，退出后这个身份和战绩就找不回来了。想保留，请先在上面绑定账号。'
                : '退出后可以用用户名和密码再登录，战绩不会丢。'}
            </p>
            {errorLine}
            <button type="submit" disabled={busy} className="w-full rounded-xl bg-[#2C241D] text-white py-2.5 text-sm font-semibold disabled:opacity-60">
              {user.isGuest ? '放弃这个身份并退出' : '退出登录'}
            </button>
          </form>
        )}
      </div>

      <div>
        <button type="button" onClick={() => toggle('delete')} className={`${row} text-red-700`}>
          {user.isGuest ? '删除我的数据' : '注销账号'}
        </button>
        {open === 'delete' && (
          <form
            className="pb-4 space-y-2.5"
            onSubmit={(e) => void run(e, () => deleteAccount(user.isGuest ? undefined : first))}
          >
            <p className="text-xs leading-relaxed text-[#786B5D]">
              会立刻删除你的账号、昵称和战绩，不能恢复。别人的战绩里，你会显示为「已注销玩家」。
            </p>
            {!user.isGuest && (
              <input className={input} type="password" autoComplete="current-password" placeholder="输入密码确认" aria-label="输入密码确认" required value={first} onChange={(e) => setFirst(e.target.value)} />
            )}
            {errorLine}
            <button type="submit" disabled={busy} className="w-full rounded-xl bg-red-700 text-white py-2.5 text-sm font-semibold disabled:opacity-60">
              {busy ? '正在删除…' : '永久删除'}
            </button>
          </form>
        )}
      </div>

      <Link to="/privacy" className={`block ${row} text-[#574C41]`}>
        隐私说明
      </Link>
    </section>
  );
}
