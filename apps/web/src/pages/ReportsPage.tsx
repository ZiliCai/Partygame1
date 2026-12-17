import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CalendarDays, ChevronRight, Users } from 'lucide-react';
import { isSupporter, type PartyReport, type UserStats } from '@partygame/shared';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AvatarBadge } from '../components/AvatarBadge';
import { Sheet, Brand } from '../components/club/Sheet';
import { duration, Report } from '../components/club/Report';

export function ReportsPage() {
  const [stats, setStats] = useState<UserStats>();
  const [err, setErr] = useState('');
  const [selected, setReport] = useState<PartyReport>();
  const { user } = useAuth();
  useEffect(() => {
    if (!user) return;
    let live = true;
    api
      .getStats()
      .then((r) => {
        if (live) setStats(r.stats);
      })
      .catch((e) => {
        if (live) setErr(e.message);
      });
    return () => {
      live = false;
    };
  }, [user?.id]);
  return (
    <main className="club-home">
      <div className="mx-auto max-w-3xl px-4 pb-12">
        <header className="flex items-center justify-between py-5">
          <Link to="/" className="club-btn subtle">
            <ArrowLeft size={16} />
            大厅
          </Link>
          <Brand />
        </header>
        <section className="party-panel">
          <h3>
            <CalendarDays size={20} />
            聚会战报
          </h3>
          <p className="party-hint">按房间累积每一局，保留最近 12 场聚会和陪练记录。</p>
          {!stats && !err && <p role="status">正在读取…</p>}
          {err && (
            <p role="alert" className="club-warn">
              {err}
            </p>
          )}
          {stats && !stats.parties?.length && (
            <div className="club-blank">
              还没有聚会记录。打完第一局，这里就会有你们的战报。{' '}
              <Link className="party-link" to="/">
                去开桌
              </Link>
            </div>
          )}
          {stats?.parties?.map((r, i) => (
            <button className="history-party" key={r.startedAt + '-' + i} onClick={() => setReport(r)}>
              <span className="flex -space-x-2">
                {r.players.slice(0, 3).map((p) => (
                  <AvatarBadge key={p.id} avatarId={p.avatarId} size="sm" />
                ))}
              </span>
              <span>
                <b>
                  {r.players.length > 1 ? '好友聚会' : '个人练习'} · {r.games} 局
                </b>
                <small>
                  {new Date(r.finishedAt).toLocaleString('zh-CN', {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}{' '}
                  · {duration(r.durationSec)}
                </small>
              </span>
              <ChevronRight size={18} />
            </button>
          ))}
        </section>
        <section className="party-panel mt-4">
          <h3>
            <Users size={20} />
            常一起玩的桌友
          </h3>
          <p className="party-hint">
            {isSupporter(user)
              ? '按一起完成的对局数排序。胜局按各自排名第一统计，可包含共同获胜。'
              : '按同桌次数排序。会员还可对比双方长期战绩。'}
          </p>
          {!stats?.companions?.length && <p className="party-hint">和好友玩完一局后，就会在这里相遇。</p>}
          {stats?.companions?.map((c) => (
            <div key={c.id} className="history-party">
              <AvatarBadge avatarId={c.avatarId} />
              <span>
                <b>{c.nickname}</b>
                <small>
                  {isSupporter(user)
                    ? '我赢 ' + c.wins + ' 局 · 对方赢 ' + c.otherWins + ' 局'
                    : '上次同桌 ' + new Date(c.last).toLocaleDateString('zh-CN')}
                </small>
              </span>
              <strong>{c.games} 局</strong>
            </div>
          ))}
        </section>
      </div>
      {selected && (
        <Sheet title="聚会战报" onClose={() => setReport(undefined)}>
          <Report report={selected} />
        </Sheet>
      )}
    </main>
  );
}
