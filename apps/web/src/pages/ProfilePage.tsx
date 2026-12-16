import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, ChevronRight, Pencil, ShieldCheck, Trophy, UserPlus } from 'lucide-react';
import { MemberMark } from '../components/MemberMark';
import { GAME_CATALOG, gameMastery, isSupporter, type UserStats } from '@partygame/shared';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { AvatarBadge } from '../components/AvatarBadge';
import { AccountPanel } from '../components/AccountPanel';
import { AuthModal } from '../components/AuthModal';
import { SupporterPanel } from '../components/SupporterPanel';
import { highlightLine } from '../lib/matchStats';
import { LevelBar, TitleTag } from '../components/GrowthBits';
import { GrowthCard } from '../components/GrowthCard';

export function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const navigate = useNavigate();
  const [nickname, setNickname] = useState(user?.nickname ?? '');
  const [saving, setSaving] = useState(false);
  const [savedTip, setSavedTip] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  const {hash}=useLocation();
  useEffect(()=>{
    if(hash!=='#membership'||!user)return;
    const id=requestAnimationFrame(()=>document.getElementById('membership')?.scrollIntoView({block:'start'}));
    return ()=>cancelAnimationFrame(id);
  },[hash,user?.id,!!stats]);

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

  return (
    <div className="app-shell max-w-lg mx-auto px-4 pt-4 pb-10">
      <header className="flex items-center justify-between mb-4">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="flex items-center gap-1.5 rounded-xl bg-[#FFFDF9] border border-[#E7DFD1] px-3 py-2 text-xs font-semibold text-[#2C241D]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>返回大厅</span>
        </button>
        <h1 className="on-table rounded-full px-3 py-1 text-sm font-bold text-[#2C241D]">个人资料与战绩</h1>
        <div className="w-16" />
      </header>

      {/* Account Status Banner */}
      {user?.isGuest ? (
        <div className="mb-4 rounded-3xl bg-amber-50 border border-amber-200 p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-amber-900">当前为游客身份</p>
            <p className="text-xs text-amber-800 mt-0.5">
              绑定账号密码后，换手机也能同步保留所有战绩。
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAuthOpen(true)}
            className="shrink-0 flex items-center gap-1 rounded-xl bg-[#D97706] text-white px-3.5 py-2 text-xs font-semibold fx-ripple"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>绑定/登录</span>
          </button>
        </div>
      ) : (
        <div className="mb-4 rounded-3xl bg-emerald-50 border border-emerald-200 p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-700" />
            <div>
              <p className="text-sm font-bold text-emerald-900 flex items-center gap-1.5">
                <span>已登录账号：{user?.username}</span>
                {isSupporter(user) && <MemberMark height={16} />}
              </p>
              <p className="text-xs text-emerald-700">战绩已持久保存</p>
            </div>
          </div>
        </div>
      )}

      {/* Profile card: tap the avatar for the avatar detail page */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] p-4 shadow-xs mb-5"
      >
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => navigate('/profile/look')}
            aria-label="更换头像与外观"
            className="relative shrink-0 p-1 active:scale-95 transition"
          >
            {user && <AvatarBadge avatarId={user.avatarId} frameId={user.frameId} size="xl" />}
            <span className="absolute bottom-0 right-0 grid size-6 place-items-center rounded-full bg-[#2C241D] text-white border-2 border-[#FFFDF9]">
              <Pencil className="w-3 h-3" />
            </span>
          </button>
          <div className="flex-1 min-w-0">
            <label className="block text-[11px] font-medium text-[#786B5D] mb-1">我的昵称</label>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                maxLength={16}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className="min-w-0 flex-1 rounded-xl border border-[#E7DFD1] bg-white px-3 py-1.5 text-sm font-semibold outline-none focus:border-[#D97706]"
              />
              {(nickname !== user?.nickname || savedTip) && (
                <button
                  type="submit"
                  disabled={saving || savedTip}
                  className="shrink-0 rounded-xl bg-[#2C241D] text-white px-3 py-1.5 text-xs font-semibold active:scale-95 transition"
                >
                  {savedTip ? <Check className="w-4 h-4 text-emerald-400" /> : saving ? '…' : '保存'}
                </button>
              )}
            </div>
            {user?.titleId && (
              <div className="mt-2 flex items-center gap-1.5">
                <TitleTag titleId={user.titleId} />
              </div>
            )}
            <div className="mt-2">
              <LevelBar xp={user?.xp ?? 0} />
            </div>
          </div>
        </div>

        {saveError && (
          <p role="alert" className="mt-3 text-xs font-medium text-red-600 bg-red-50 rounded-xl px-3 py-2">
            {saveError}
          </p>
        )}

        <button
          type="button"
          onClick={() => navigate('/profile/look')}
          className="mt-3 w-full flex items-center justify-between rounded-2xl bg-[#FAF6EE] border border-[#EFE7D8] px-3.5 py-2.5 text-xs font-semibold text-[#3B2F25] active:scale-[0.98] transition"
        >
          <span>更换头像、称号与头像框</span>
          <ChevronRight className="w-4 h-4 text-[#8C7E6F]" />
        </button>
      </form>

      {stats && <GrowthCard growth={stats.growth} items={user?.items ?? {}} coins={user?.coins ?? 0} />}

      {/* Supporter Themes & Redeem Code */}
      <Link to="/reports" className="club-btn w-full mb-4"><Trophy size={17}/>聚会战报与常玩桌友<ChevronRight size={16}/></Link>
      <SupporterPanel bind={()=>setAuthOpen(true)}/>

      {/* Overall Stats */}
      <section className="rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] p-4 shadow-xs mb-5">
        <h2 className="text-sm font-bold text-[#2C241D] flex items-center gap-1.5 mb-3">
          <Trophy className="w-4 h-4 text-[#D97706]" />
          <span>总战绩概览</span>
        </h2>

        <div className="grid grid-cols-3 gap-2 mb-4">
          <div className="rounded-2xl bg-[#F7F3EC] p-3 text-center">
            <p className="text-lg font-extrabold text-[#2C241D]">{stats?.totalMatches ?? 0}</p>
            <p className="text-[11px] text-[#786B5D]">总对局</p>
          </div>
          <div className="rounded-2xl bg-[#F7F3EC] p-3 text-center">
            <p className="text-lg font-extrabold text-amber-700">{stats?.totalWins ?? 0}</p>
            <p className="text-[11px] text-[#786B5D]">获胜场次</p>
          </div>
          <div className="rounded-2xl bg-[#F7F3EC] p-3 text-center">
            <p className="text-lg font-extrabold text-emerald-700">{stats?.winRate ?? 0}%</p>
            <p className="text-[11px] text-[#786B5D]">总胜率</p>
          </div>
        </div>

        {stats &&
          GAME_CATALOG.filter((g) => stats.byGame[g.id]?.matches > 0).map((g) => {
            const entry = stats.byGame[g.id];
            const counts = stats.growth.games[g.id];
            const mastery = counts ? gameMastery(counts.friend, counts.practice) : null;
            return (
              <div key={g.id} className="rounded-2xl border border-[#E7DFD1] p-3 bg-[#FAF6EE]/60 mt-2 first:mt-0">
                <div className="flex items-center justify-between text-xs font-bold text-[#2C241D]">
                  <span className="flex items-center gap-1.5">
                    <span>{g.name}</span>
                    {mastery?.name && (
                      <span
                        className="rounded-full bg-[#E7F0E3] text-[#3F6B4A] px-1.5 py-px text-[10px] font-bold"
                        title={mastery.next ? `再打 ${Math.ceil(mastery.next - mastery.points)} 局升一档（练习局算半局）` : '最高一档'}
                      >
                        {mastery.name}
                      </span>
                    )}
                  </span>
                  <span>
                    {entry.wins} 胜 / {entry.matches} 局（{entry.winRate}%）
                  </span>
                </div>
                <p className="text-[11px] text-[#786B5D] mt-1">{highlightLine(g.id, entry.highlights)}</p>
              </div>
            );
          })}
      </section>

      {/* Recent Matches */}
      <section className="rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] p-4 shadow-xs">
        <h2 className="text-sm font-bold text-[#2C241D] mb-3">最近对局记录</h2>
        {!stats || stats.recentMatches.length === 0 ? (
          <p className="text-xs text-[#786B5D] text-center py-6">
            还没有完整对局记录，快去开一局吧！
          </p>
        ) : (
          <div className="space-y-2.5">
            {stats.recentMatches.map((m) => {
              const gName = GAME_CATALOG.find((g) => g.id === m.gameType)?.name ?? m.gameType;
              return (
                <div
                  key={m.matchId}
                  className="rounded-2xl bg-[#F7F3EC]/70 border border-[#E7DFD1] px-3.5 py-2.5 flex items-center justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#2C241D]">{gName}</span>
                      <span className="text-[11px] text-[#786B5D]">房间 #{m.roomCode}</span>
                    </div>
                    <p className="text-[11px] text-[#786B5D] mt-0.5">
                      对手：{m.opponents.map((o) => o.nickname).join('、') || '无'}
                    </p>
                  </div>
                  <div className="text-right">
                    <span
                      className={`text-xs font-bold ${
                        m.rank === 1 ? 'text-amber-700' : 'text-[#574C41]'
                      }`}
                    >
                      {(m.gameType==='gomoku'||m.gameType==='xiangqi') && m.details.draw===1 ? '平局' : m.rank === 1 ? '🏆 冠军' : `第 ${m.rank} 名`}
                    </span>
                    <p className="text-[10px] text-[#8C7E6F]">
                      {new Date(m.finishedAt).toLocaleDateString('zh-CN')}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <AccountPanel />

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
