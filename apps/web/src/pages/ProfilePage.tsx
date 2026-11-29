import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, Crown, ShieldCheck, Trophy, UserPlus } from 'lucide-react';
import { AVATARS, GAME_CATALOG, getAvatarById, isSupporter, type UserStats } from '@partygame/shared';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { AvatarBadge } from '../components/AvatarBadge';
import { AccountPanel } from '../components/AccountPanel';
import { AuthModal } from '../components/AuthModal';
import { SupporterPanel } from '../components/SupporterPanel';
import { highlightLine } from '../lib/matchStats';

export function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const navigate = useNavigate();

  const [nickname, setNickname] = useState(user?.nickname ?? '');
  const [avatarId, setAvatarId] = useState(user ? getAvatarById(user.avatarId).id : AVATARS[0].id);
  const [saving, setSaving] = useState(false);
  const [savedTip, setSavedTip] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    if (user) {
      setNickname(user.nickname);
      setAvatarId(user.avatarId);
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
      await updateProfile({ nickname, avatarId });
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
                {isSupporter(user) && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-bold">
                    <Crown className="w-3 h-3" />
                    桌友会员
                  </span>
                )}
              </p>
              <p className="text-xs text-emerald-700">战绩已持久保存</p>
            </div>
          </div>
        </div>
      )}

      {/* Profile Editor */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] p-4 shadow-xs mb-5 space-y-4"
      >
        <div className="flex items-center gap-3">
          <AvatarBadge avatarId={avatarId} size="lg" />
          <div className="flex-1">
            <label className="block text-xs font-medium text-[#786B5D] mb-1">我的昵称</label>
            <input
              type="text"
              maxLength={16}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              className="w-full rounded-xl border border-[#E7DFD1] bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-[#D97706]"
            />
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-[#786B5D] mb-2">选择头像</p>
          <div className="grid grid-cols-4 gap-2">
            {AVATARS.map((av) => {
              const selected = av.id === avatarId;
              return (
                <button
                  key={av.id}
                  type="button"
                  onClick={() => setAvatarId(av.id)}
                  className={`flex flex-col items-center gap-1 rounded-2xl py-2 border transition ${
                    selected
                      ? 'border-[#D97706] bg-amber-50'
                      : 'border-[#E7DFD1] bg-[#FAF6EE]/50'
                  }`}
                >
                  <img src={av.img} alt="" draggable={false} className="h-11 w-11 rounded-full object-cover" style={{ backgroundColor: av.bg }} />
                  <span className="text-[11px] font-medium text-[#574C41]">{av.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {saveError && (
          <p role="alert" className="text-xs font-medium text-red-600 bg-red-50 rounded-xl px-3 py-2">
            {saveError}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#2C241D] hover:bg-black text-white py-2.5 text-sm font-semibold active:scale-95 transition fx-ripple press-soft"
        >
          {savedTip ? (
            <>
              <Check className="w-4 h-4 text-emerald-400" />
              <span>已保存</span>
            </>
          ) : (
            <span>{saving ? '保存中...' : '保存个人资料'}</span>
          )}
        </button>
      </form>

      {/* Supporter Themes & Redeem Code */}
      <SupporterPanel />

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
            return (
              <div key={g.id} className="rounded-2xl border border-[#E7DFD1] p-3 bg-[#FAF6EE]/60 mt-2 first:mt-0">
                <div className="flex items-center justify-between text-xs font-bold text-[#2C241D]">
                  <span>{g.name}数据</span>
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
                      {m.rank === 1 ? '🏆 冠军' : `第 ${m.rank} 名`}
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
