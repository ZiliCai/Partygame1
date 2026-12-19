import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Check, Gift, Lock, Sparkles } from 'lucide-react';
import {
  allowanceText,
  isSupporter,
  TABLE_THEMES,
  type DailyFriendQuota,
  type PlayAllowance,
  type TableThemeId,
  type UserProfile,
} from '@partygame/shared';
import { MemberMark } from './MemberMark';
import { useAuth } from '../context/AuthContext';

/** How many friend games a free table may start, for the comparison table. */
function freeLine(a: PlayAllowance | undefined, limit: number): string {
  if (a?.limit === 0) return '不限';
  if (a?.mode === 'minutes') return `每天 ${a.limit} 分钟`;
  if (a?.mode === 'weekly') return `每周 ${a.limit} 场聚会`;
  return `每天 ${a?.limit ?? limit} 局`;
}
const THEMES_FOR_MEMBERS = TABLE_THEMES.filter((t) => t.supporterOnly).length;
/** Free and member side by side. Only what the site does today. */
const SHARED = (free: string): Array<[string, string, string]> => [
  ['和朋友开局', free, '不限'],
  ['电脑陪练', '入门、普通', '再加高手'],
  ['桌布和牌背', '暖木经典', `再加 ${THEMES_FOR_MEMBERS} 款`],
  ['打到一半都走了', '留 12 小时', '留 7 天，首页接着打（你画我猜除外）'],
  ['聚会战报图', '简版', '长图，含奖项理由和游戏清单'],
  ['房规', '基本房规', '局数目标、行动提醒、存模板'],
];
const PERSONAL: Array<[string, string, string]> = [
  ['对局记录', '最近 30 天', '全部，加每月走势'],
  ['桌友交手', '同桌次数', '双方各拿几次第一'],
  ['装扮', '—', '月桂头像框、星光入场、「深夜电台」语音包'],
];

/** One line: membership end date, or what is left of today's free play. */
export function memberStatus(
  user: UserProfile,
  friendQuota: DailyFriendQuota | null,
  freeDailyFriendMatches: number,
): string {
  if (isSupporter(user))
    return user.supporterUntil === -1
      ? '创始桌友 · 永久有效'
      : '已激活 · 有效期至 ' + new Date(user.supporterUntil!).toLocaleDateString('zh-CN');
  const limit = friendQuota?.limit ?? freeDailyFriendMatches;
  return allowanceText(
    friendQuota?.allowance ?? { mode: 'daily', limit, remaining: Math.max(0, limit - (friendQuota?.used ?? 0)) },
  );
}

export function SupporterPanel({
  inRoom = false,
  bare = false,
  onActivated,
  bind,
}: {
  inRoom?: boolean;
  /** Inside a section that already shows the title and status. */
  bare?: boolean;
  onActivated?: () => void;
  bind?: () => void;
}) {
  const { user, updateProfile, redeemCode, tryMembership, friendQuota, freeDailyFriendMatches } = useAuth();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  if (!user) return null;
  const active = isSupporter(user);
  const status = memberStatus(user, friendQuota, freeDailyFriendMatches);

  async function save(fn: () => Promise<void>, message: string, activate = false) {
    if (busy) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await fn();
      setSuccess(message);
      if (activate) {
        setCode('');
        onActivated?.();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '暂时无法保存，请稍后再试');
    } finally {
      setBusy(false);
    }
  }
  const redeem = (e: FormEvent) => {
    e.preventDefault();
    if (code.length >= 6) void save(() => redeemCode(code), '兑换成功，全桌都能一起玩了。', true);
  };
  const theme: TableThemeId = active && user.tableTheme ? user.tableTheme : 'classic';
  return (
    <section
      id={bare ? undefined : 'membership'}
      className={'member-benefits space-y-4 ' + (inRoom || bare ? '' : 'party-panel mb-5 scroll-mt-4')}
    >
      {!inRoom && !bare && (
        <div>
          <h3>
            <MemberMark height={17} dim={!active} />
            桌友会员
          </h3>
          <p className="party-hint">{status}</p>
        </div>
      )}
      <div className="member-summary">
        <p>
          <strong>一位会员入座，全桌一起享受</strong>
          全部游戏和玩法永远免费，会员只管方便和好看。
        </p>
        <table className="member-compare">
          <thead>
            <tr>
              <td />
              <th scope="col">免费</th>
              <th scope="col">
                <MemberMark height={14} />
              </th>
            </tr>
          </thead>
          <tbody>
            <tr className="member-group">
              <th colSpan={3} scope="rowgroup">
                全桌共享 · 桌上有一位会员就行
              </th>
            </tr>
            {SHARED(freeLine(friendQuota?.allowance, friendQuota?.limit ?? freeDailyFriendMatches)).map(([name, free, paid]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>{free}</td>
                <td>{paid}</td>
              </tr>
            ))}
            <tr className="member-group">
              <th colSpan={3} scope="rowgroup">
                会员自己的
              </th>
            </tr>
            {PERSONAL.map(([name, free, paid]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>{free}</td>
                <td>{paid}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <small>单人陪练不限量。目前只发 3 天免费体验和兑换码，不收费。</small>
      </div>
      {!active &&
        !user.trialUsed &&
        (user.isGuest ? (
          bind ? (
            <button className="club-btn w-full" onClick={bind}>
              绑定账号，领取 3 天体验
            </button>
          ) : (
            <Link className="club-btn w-full" to="/profile#membership">
              去绑定账号，领取 3 天体验
            </Link>
          )
        ) : (
          <div>
            <button
              className="club-btn w-full"
              disabled={busy}
              onClick={() => void save(tryMembership, '3 天体验已开启，全桌都能一起玩了。', true)}
            >
              <Sparkles size={17} />
              免费体验 3 天
            </button>
            <p className="party-hint">点击即开始，每个账号一次，到期自动结束。</p>
          </div>
        ))}
      {error && (
        <p role="alert" className="club-warn">
          {error}
        </p>
      )}
      {success && (
        <p role="status" className="text-sm font-bold text-emerald-800">
          {success}
        </p>
      )}
      {!inRoom && (
        <>
          <div>
            <h4 className="text-sm font-bold mb-2">常用桌布和牌背</h4>
            <div className="grid grid-cols-2 gap-2">
              {TABLE_THEMES.map((t) => {
                const locked = t.supporterOnly && !active;
                return (
                  <button
                    className="party-theme"
                    type="button"
                    key={t.id}
                    disabled={locked || busy}
                    onClick={() =>
                      void save(() => updateProfile({ tableTheme: t.id }), '已保存，下次入座时自动共享。')
                    }
                    aria-pressed={t.id === theme}
                  >
                    <ThemeSample theme={t.id} color={t.swatch} />
                    <b>
                      {t.name}
                      {locked ? <Lock size={13} /> : t.id === theme ? <Check size={15} /> : null}
                    </b>
                    <small>{t.desc}</small>
                  </button>
                );
              })}
            </div>
          </div>
          {active && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="member-opt">
                <input
                  type="checkbox"
                  checked={!!user.entrance}
                  disabled={busy}
                  onChange={(e) => {
                    const entrance = e.target.checked;
                    void save(() => updateProfile({ entrance }), '已更新入场特效。');
                  }}
                />
                星光入场特效
              </label>
              <Link className="party-link" to="/profile/look">
                选择月桂头像框
              </Link>
            </div>
          )}
          <label className="member-opt">
            <input
              type="checkbox"
              checked={!user.hideAwards}
              disabled={busy}
              onChange={(e) => {
                const hideAwards = !e.target.checked;
                void save(() => updateProfile({ hideAwards }), '已更新趣味评选偏好。');
              }}
            />
            参与聚会战报中的趣味评选
          </label>
        </>
      )}
      <form onSubmit={redeem} className="space-y-2">
        <label htmlFor="redeem-code" className="flex gap-1 items-center text-sm font-medium">
          <Gift size={15} />
          已有兑换码
        </label>
        <div className="flex gap-2">
          <input
            id="redeem-code"
            value={code}
            placeholder="6–12 位会员兑换码"
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            onChange={(e) =>
              setCode(
                e.target.value
                  .toUpperCase()
                  .replace(/[^A-Z0-9]/g, '')
                  .slice(0, 12),
              )
            }
            className="min-w-0 flex-1 rounded-xl border border-[#e0d5c3] bg-white px-3 py-2 text-sm"
          />
          <button className="club-btn" disabled={busy || code.length < 6} type="submit">
            兑换
          </button>
        </div>
      </form>
    </section>
  );
}
export function ThemeSample({ theme, color }: { theme: TableThemeId; color: string }) {
  return (
    <span data-sample={theme} style={{ backgroundColor: color }}>
      {(theme === 'twilight' || theme === 'ocean') && <i aria-hidden="true" />}
    </span>
  );
}
