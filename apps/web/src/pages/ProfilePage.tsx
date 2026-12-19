import React, { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Check, ChevronDown, Medal, Pencil, Shirt, UserPlus } from 'lucide-react';
import { MemberMark } from '../components/MemberMark';
import { BADGES, GAME_CATALOG, WEEKLY_GOALS, gameMastery, isSupporter, type UserStats } from '@partygame/shared';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { AvatarBadge } from '../components/AvatarBadge';
import { AccountPanel } from '../components/AccountPanel';
import { AuthModal } from '../components/AuthModal';
import { SupporterPanel, memberStatus } from '../components/SupporterPanel';
import { highlightLine } from '../lib/matchStats';
import { LevelBar, TitleTag } from '../components/GrowthBits';
import { EarnedBadges, WeeklyGoals, earnedBadges, goalsDone } from '../components/GrowthCard';
import { ItemsList } from '../components/GrowthItems';
import '../styles/me.css';

const GAMES_SHOWN = 5;
const MATCHES_SHOWN = 5;

/** A collapsible section: title and one-line summary, details on tap. */
function Fold({
  id,
  title,
  meta,
  open,
  children,
}: {
  id?: string;
  title: string;
  meta?: ReactNode;
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details id={id} className="me-fold" open={open}>
      <summary>
        <h2>{title}</h2>
        {meta !== undefined && <span className="me-meta">{meta}</span>}
        <ChevronDown className="me-chev" size={18} aria-hidden />
      </summary>
      <div className="me-fold-body">{children}</div>
    </details>
  );
}

export function ProfilePage() {
  const { user, updateProfile, friendQuota, freeDailyFriendMatches } = useAuth();
  const navigate = useNavigate();
  const [nickname, setNickname] = useState(user?.nickname ?? '');
  const [saving, setSaving] = useState(false);
  const [savedTip, setSavedTip] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [allGames, setAllGames] = useState(false);

  const { hash } = useLocation();
  useEffect(() => {
    if (hash !== '#membership' || !user) return;
    const id = requestAnimationFrame(() => document.getElementById('membership')?.scrollIntoView({ block: 'start' }));
    return () => cancelAnimationFrame(id);
  }, [hash, user?.id, !!stats]);

  useEffect(() => {
    if (user) {
      setNickname(user.nickname);
      api
        .getStats()
        .then((res) => setStats(res.stats))
        .catch(() => {});
    }
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedTip(false);
    setSaveError(null);
    try {
      await updateProfile({ nickname });
      setSavedTip(true);
      setTimeout(() => setSavedTip(false), 2000);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : '保存失败，请重试');
    } finally {
      setSaving(false);
    }
  };

  // Most played first, so a long history stays a short list.
  const played = stats
    ? GAME_CATALOG.filter((g) => stats.byGame[g.id]?.matches > 0).sort(
        (a, b) => stats.byGame[b.id].matches - stats.byGame[a.id].matches,
      )
    : [];
  const items = user?.items ?? {};
  const itemCount = Object.values(items).reduce<number>((n, v) => n + (v ?? 0), 0);
  const member = !!user && isSupporter(user);

  return (
    <main className="me">
      <div className="me-wrap">
        <header className="me-top">
          <button type="button" onClick={() => navigate('/')} className="me-back">
            <ArrowLeft size={16} />
            大厅
          </button>
          <h1>我的</h1>
          <span />
        </header>

        {user?.isGuest && (
          <div className="me-guest">
            <p>
              <b>现在是游客身份</b>
              换手机或清缓存会丢战绩，绑定账号就能一直保留。
            </p>
            <button type="button" className="club-btn" onClick={() => setAuthOpen(true)}>
              <UserPlus size={16} />
              绑定
            </button>
          </div>
        )}

        <form onSubmit={handleSaveProfile} className="me-card">
          <button
            type="button"
            onClick={() => navigate('/profile/look')}
            aria-label="更换头像、称号与头像框"
            className="me-avatar"
          >
            {user && <AvatarBadge avatarId={user.avatarId} frameId={user.frameId} size="xl" />}
            <span>
              <Pencil size={12} />
            </span>
          </button>
          <div className="me-id">
            <div className="me-name">
              <input
                type="text"
                maxLength={16}
                value={nickname}
                aria-label="我的昵称"
                onChange={(e) => setNickname(e.target.value)}
              />
              {(nickname !== user?.nickname || savedTip) && (
                <button type="submit" disabled={saving || savedTip}>
                  {savedTip ? <Check size={16} /> : saving ? '…' : '保存'}
                </button>
              )}
            </div>
            <div className="me-tags">
              {user?.titleId && <TitleTag titleId={user.titleId} />}
              {member && <MemberMark height={16} />}
              {!user?.isGuest && <span className="me-account">账号 {user?.username}</span>}
            </div>
            <LevelBar xp={user?.xp ?? 0} />
          </div>
          {saveError && (
            <p role="alert" className="me-error">
              {saveError}
            </p>
          )}
        </form>

        <div className="me-stats">
          <div>
            <b>{stats?.totalMatches ?? 0}</b>
            <span>总对局</span>
          </div>
          <div>
            <b>{stats?.totalWins ?? 0}</b>
            <span>拿到第一</span>
          </div>
          <div>
            <b>{stats?.winRate ?? 0}%</b>
            <span>胜率</span>
          </div>
          <div>
            <b>
              {stats ? earnedBadges(stats.growth).length : 0}
              <small>/{BADGES.length}</small>
            </b>
            <span>徽章</span>
          </div>
        </div>

        <nav className="me-links">
          <Link to="/leaderboard">
            <Medal size={18} />
            本周桌友榜
          </Link>
          <Link to="/reports">
            <CalendarDays size={18} />
            聚会战报
          </Link>
          <Link to="/profile/look">
            <Shirt size={18} />
            头像与外观
          </Link>
        </nav>

        {stats && (
          <Fold title="本周小目标" meta={`${goalsDone(stats.growth)}/${WEEKLY_GOALS.length}`} open>
            <WeeklyGoals growth={stats.growth} />
          </Fold>
        )}

        <Fold title="各游戏战绩" meta={played.length ? `玩过 ${played.length} 款` : '还没玩过'}>
          {played.length === 0 ? (
            <p className="me-empty">还没有完整对局记录，快去开一局吧！</p>
          ) : (
            <>
              <ul className="me-games">
                {(allGames ? played : played.slice(0, GAMES_SHOWN)).map((g) => {
                  const entry = stats!.byGame[g.id];
                  const counts = stats!.growth.games[g.id];
                  const mastery = counts ? gameMastery(counts.friend, counts.practice) : null;
                  return (
                    <li key={g.id}>
                      <div>
                        <b>{g.name}</b>
                        {mastery?.name && (
                          <span
                            className="me-mastery"
                            title={
                              mastery.next
                                ? `再打 ${Math.ceil(mastery.next - mastery.points)} 局升一档（练习局算半局）`
                                : '最高一档'
                            }
                          >
                            {mastery.name}
                          </span>
                        )}
                        <span className="me-record">
                          {entry.wins} 胜 / {entry.matches} 局 · {entry.winRate}%
                        </span>
                      </div>
                      <p>{highlightLine(g.id, entry.highlights)}</p>
                    </li>
                  );
                })}
              </ul>
              {played.length > GAMES_SHOWN && (
                <button type="button" className="me-more" onClick={() => setAllGames(!allGames)}>
                  {allGames ? '收起' : `显示全部 ${played.length} 款`}
                </button>
              )}
            </>
          )}
        </Fold>

        <Fold
          title="最近对局"
          meta={
            stats?.recentMatches.length
              ? new Date(stats.recentMatches[0].finishedAt).toLocaleDateString('zh-CN')
              : '暂无'
          }
        >
          {!stats || stats.recentMatches.length === 0 ? (
            <p className="me-empty">还没有完整对局记录，快去开一局吧！</p>
          ) : (
            <ul className="me-matches">
              {stats.recentMatches.slice(0, MATCHES_SHOWN).map((m) => {
                const gName = GAME_CATALOG.find((g) => g.id === m.gameType)?.name ?? m.gameType;
                const draw = (m.gameType === 'gomoku' || m.gameType === 'xiangqi') && m.details.draw === 1;
                const others = m.opponents.map((o) => o.nickname);
                return (
                  <li key={m.matchId}>
                    <div>
                      <b>{gName}</b>
                      <span className={m.rank === 1 && !draw ? 'me-win' : undefined}>
                        {draw ? '平局' : m.rank === 1 ? '冠军' : `第 ${m.rank} 名`}
                      </span>
                    </div>
                    <p>
                      {new Date(m.finishedAt).toLocaleDateString('zh-CN')}
                      {others.length > 0 && ` · 和 ${others.join('、')}`}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
          <Link to="/profile/history" className="me-more">
            全部对局、每月走势和桌友交手
          </Link>
        </Fold>

        {stats && (
          <Fold title="徽章" meta={`${earnedBadges(stats.growth).length}/${BADGES.length}`}>
            <EarnedBadges growth={stats.growth} />
          </Fold>
        )}

        <Fold title="道具和金币" meta={`${user?.coins ?? 0} 金币 · ${itemCount} 件道具`}>
          <ItemsList items={items} coins={user?.coins ?? 0} heading={false} />
        </Fold>

        {user && (
          <Fold
            id="membership"
            title="桌友会员"
            meta={memberStatus(user, friendQuota, freeDailyFriendMatches)}
            open={hash === '#membership'}
          >
            <SupporterPanel bare bind={() => setAuthOpen(true)} />
          </Fold>
        )}

        <Fold title="账号与隐私">
          <AccountPanel />
        </Fold>
      </div>
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </main>
  );
}
