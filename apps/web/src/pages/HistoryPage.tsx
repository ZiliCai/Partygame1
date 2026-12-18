import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Lock } from 'lucide-react';
import {
  FREE_HISTORY_DAYS,
  GAME_CATALOG,
  isSupporter,
  type Companion,
  type MatchHistoryItem,
  type PlayTrend,
  type TrendPoint,
} from '@partygame/shared';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { AvatarBadge } from '../components/AvatarBadge';
import { MemberMark } from '../components/MemberMark';
import '../styles/me.css';

type Tab = 'matches' | 'trend' | 'rivals';
const TABS: Array<[Tab, string]> = [
  ['matches', '对局'],
  ['trend', '走势'],
  ['rivals', '交手'],
];
const gameName = (id: string) => GAME_CATALOG.find((g) => g.id === id)?.name ?? id;
const rate = (p: { matches: number; wins: number }) => (p.matches ? Math.round((p.wins / p.matches) * 100) : 0);
const monthLabel = (m: string) => Number(m.slice(5)) + '月';
const SAMPLE: TrendPoint[] = [6, 9, 7, 12, 10, 15, 11, 18, 16, 21, 19, 24].map((n, i) => ({
  month: '2026-' + String(i + 1).padStart(2, '0'),
  matches: n,
  wins: Math.round(n * 0.4),
}));

/** Shown in place of a member-only view. */
function MembersOnly({ what }: { what: string }) {
  return (
    <div className="hist-lock">
      <Lock size={20} />
      <p>
        <b>{what}</b>
        <br />
        桌友会员可以看。全部游戏和玩法永远免费，会员只管方便和好看。
      </p>
      <Link to="/profile#membership" className="club-btn">
        <MemberMark height={14} />
        了解桌友会员
      </Link>
    </div>
  );
}

function MatchRow({ m }: { m: MatchHistoryItem }) {
  const draw = (m.gameType === 'gomoku' || m.gameType === 'xiangqi') && m.details.draw === 1;
  const when = new Date(m.finishedAt);
  return (
    <li>
      <div>
        <b>{gameName(m.gameType)}</b>
        <span className={m.rank === 1 && !draw ? 'me-win' : undefined}>
          {draw ? '平局' : m.rank === 1 ? '冠军' : `第 ${m.rank} 名`}
        </span>
      </div>
      <p>
        {when.toLocaleDateString('zh-CN')} {when.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })} ·{' '}
        {m.playerCount} 人 · {Math.max(1, Math.round(m.durationSec / 60))} 分钟
        {m.opponents.length > 0 && ` · 和 ${m.opponents.map((o) => o.nickname).join('、')}`}
      </p>
    </li>
  );
}

function Matches({ member }: { member: boolean }) {
  const [list, setList] = useState<MatchHistoryItem[]>([]);
  const [more, setMore] = useState(false);
  const [hidden, setHidden] = useState(0);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const load = (before?: number) => {
    setBusy(true);
    setError('');
    api
      .getMatches(before)
      .then((page) => {
        setList((l) => (before ? [...l, ...page.matches] : page.matches));
        setMore(page.hasMore);
        setHidden(page.hiddenOlder ?? 0);
      })
      .catch((e) => setError(e instanceof Error ? e.message : '没能读到战绩，请重试'))
      .finally(() => setBusy(false));
  };
  useEffect(() => load(), []);
  return (
    <section className="hist-panel">
      {!member && <p className="hist-note">免费账号可以看最近 {FREE_HISTORY_DAYS} 天的对局，总局数和胜率一直算全部。</p>}
      {list.length === 0 && !busy && !error && <p className="me-empty">这段时间还没有对局，快去开一局吧！</p>}
      <ul className="me-matches">
        {list.map((m) => (
          <MatchRow key={m.matchId} m={m} />
        ))}
      </ul>
      {error && (
        <p role="alert" className="club-warn">
          {error}
        </p>
      )}
      {more && (
        <button type="button" className="me-more" disabled={busy} onClick={() => load(list.at(-1)?.finishedAt)}>
          {busy ? '正在读…' : '再看 20 局'}
        </button>
      )}
      {!more && hidden > 0 && <MembersOnly what={`还有 ${hidden} 局更早的对局`} />}
    </section>
  );
}

/** Monthly bars: one series, so one colour and no legend; the readout line names the bar under the pointer. */
function MonthBars({ points, small = false }: { points: TrendPoint[]; small?: boolean }) {
  const [at, setAt] = useState(points.length - 1);
  const top = Math.max(1, ...points.map((p) => p.matches));
  const p = points[at];
  return (
    <div className={'hist-bars' + (small ? ' is-small' : '')}>
      {!small && (
        <p className="hist-readout" aria-live="polite">
          <b>{monthLabel(p.month)}</b> {p.matches} 局{p.matches > 0 && `，拿第一 ${p.wins} 局（${rate(p)}%）`}
        </p>
      )}
      <div className="hist-plot" role="img" aria-label={points.map((x) => `${monthLabel(x.month)} ${x.matches} 局`).join('，')}>
        {points.map((x, i) => (
          <button
            type="button"
            key={x.month}
            tabIndex={small ? -1 : 0}
            data-on={!small && i === at ? '' : undefined}
            onMouseEnter={() => setAt(i)}
            onFocus={() => setAt(i)}
            onClick={() => setAt(i)}
            aria-label={`${monthLabel(x.month)} ${x.matches} 局`}
          >
            <i style={{ height: (x.matches / top) * 100 + '%' }} />
          </button>
        ))}
      </div>
      {!small && (
        <div className="hist-axis" aria-hidden>
          {points.map((x, i) => (
            <span key={x.month}>{i % 2 === points.length % 2 ? '' : monthLabel(x.month)}</span>
          ))}
        </div>
      )}
    </div>
  );
}

function Trend({ member }: { member: boolean }) {
  const [trend, setTrend] = useState<PlayTrend | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (member) api.getTrend().then((r) => setTrend(r.trend), (e) => setError(e instanceof Error ? e.message : '没能读到走势'));
  }, [member]);
  if (!member)
    return (
      <section className="hist-panel">
        {/* A made-up example, blurred, so the lock shows what it opens. */}
        <div className="hist-sample" aria-hidden>
          <MonthBars points={SAMPLE} />
        </div>
        <MembersOnly what="每月打了多少局、胜率怎么变" />
      </section>
    );
  if (error)
    return (
      <p role="alert" className="club-warn">
        {error}
      </p>
    );
  if (!trend) return <p className="me-empty">正在读…</p>;
  const sum = trend.overall.reduce((a, p) => ({ matches: a.matches + p.matches, wins: a.wins + p.wins }), { matches: 0, wins: 0 });
  return (
    <section className="hist-panel">
      <p className="hist-hero">
        近 12 个月 <b>{sum.matches}</b> 局 · 拿第一 <b>{sum.wins}</b> 局 · 胜率 <b>{rate(sum)}%</b>
      </p>
      <MonthBars points={trend.overall} />
      {trend.games.length > 0 && (
        <>
          <h3 className="hist-sub">玩得最多的游戏</h3>
          <ul className="hist-games">
            {trend.games.map((g) => {
              const t = g.points.reduce((a, p) => ({ matches: a.matches + p.matches, wins: a.wins + p.wins }), { matches: 0, wins: 0 });
              return (
                <li key={g.gameType}>
                  <span>
                    <b>{gameName(g.gameType)}</b>
                    <small>
                      {t.matches} 局 · 胜率 {rate(t)}%
                    </small>
                  </span>
                  <MonthBars points={g.points} small />
                </li>
              );
            })}
          </ul>
        </>
      )}
      <details className="hist-table">
        <summary>看每月数字</summary>
        <table>
          <thead>
            <tr>
              <th>月份</th>
              <th>对局</th>
              <th>拿第一</th>
              <th>胜率</th>
            </tr>
          </thead>
          <tbody>
            {trend.overall.map((p) => (
              <tr key={p.month}>
                <td>{p.month}</td>
                <td>{p.matches}</td>
                <td>{p.wins}</td>
                <td>{p.matches ? rate(p) + '%' : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

function Rivals({ member }: { member: boolean }) {
  const [list, setList] = useState<Companion[] | null>(null);
  useEffect(() => {
    api.getStats().then((r) => setList(r.stats.companions ?? []), () => setList([]));
  }, []);
  if (!list) return <p className="me-empty">正在读…</p>;
  if (!list.length) return <p className="me-empty">和好友玩完一局后，就会在这里相遇。</p>;
  return (
    <section className="hist-panel">
      <p className="hist-note">按同桌次数排，最多 20 位。</p>
      <ul className="hist-rivals">
        {list.map((c) => (
          <li key={c.id}>
            <AvatarBadge avatarId={c.avatarId} />
            <div>
              <div>
                <b>{c.nickname}</b>
                <span>{c.games} 局</span>
              </div>
              {member && c.wins !== undefined ? (
                <>
                  <div className="hist-vs" aria-hidden>
                    <i style={{ flexGrow: c.wins || 0.0001 }} />
                    <i style={{ flexGrow: c.otherWins || 0.0001 }} />
                  </div>
                  <small>
                    我拿第一 {c.wins} 局 · 对方拿第一 {c.otherWins} 局
                  </small>
                </>
              ) : (
                <small>上次同桌 {new Date(c.last).toLocaleDateString('zh-CN')}</small>
              )}
            </div>
          </li>
        ))}
      </ul>
      {!member && <MembersOnly what="和每位桌友的长期胜负" />}
    </section>
  );
}

export function HistoryPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = (TABS.find(([id]) => id === params.get('tab'))?.[0] ?? 'matches') as Tab;
  const member = !!user && isSupporter(user);
  return (
    <main className="me">
      <div className="me-wrap">
        <header className="me-top">
          <button type="button" onClick={() => navigate('/profile')} className="me-back">
            <ArrowLeft size={16} />
            我的
          </button>
          <h1>战绩</h1>
          <span />
        </header>
        <div className="hist-tabs" role="tablist">
          {TABS.map(([id, name]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setParams(id === 'matches' ? {} : { tab: id }, { replace: true })}
            >
              {name}
            </button>
          ))}
        </div>
        {user && (tab === 'matches' ? <Matches member={member} /> : tab === 'trend' ? <Trend member={member} /> : <Rivals member={member} />)}
      </div>
    </main>
  );
}
