import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, EyeOff, Medal } from 'lucide-react';
import type { WeeklyLeaderboard } from '@partygame/shared';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { AvatarBadge } from '../components/AvatarBadge';
import { LevelTag, TitleTag } from '../components/GrowthBits';
import { MemberMark } from '../components/MemberMark';

const MEDAL = ['#D97706', '#94A3B8', '#B87333'];

function weekLabel(weekKey: string): string {
  const start = new Date(`${weekKey}T00:00:00Z`);
  const end = new Date(start.getTime() + 6 * 86_400_000);
  const f = (d: Date) => `${d.getUTCMonth() + 1}月${d.getUTCDate()}日`;
  return `${f(start)} – ${f(end)}`;
}

/** This week's experience from matches with friends. Practice against bots does not count. */
export function LeaderboardPage() {
  const { user, updateProfile } = useAuth();
  const navigate = useNavigate();
  const [board, setBoard] = useState<WeeklyLeaderboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api
      .getLeaderboard()
      .then((r) => setBoard(r.board))
      .catch((e) => setError(e instanceof Error ? e.message : '加载失败'));
  }, []);

  useEffect(() => {
    if (user) load();
  }, [user?.id, load]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleHidden = async () => {
    if (!board?.me) return;
    setBusy(true);
    try {
      await updateProfile({ leaderboardHidden: !board.me.hidden });
      load();
    } finally {
      setBusy(false);
    }
  };

  const me = board?.me;

  return (
    <div className="app-shell max-w-lg mx-auto px-4 pt-4 pb-10">
      <header className="flex items-center justify-between mb-4">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex items-center gap-1.5 rounded-xl bg-[#FFFDF9] border border-[#E7DFD1] px-3 py-2 text-xs font-semibold text-[#2C241D]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>返回</span>
        </button>
        <h1 className="on-table rounded-full px-3 py-1 text-sm font-bold text-[#2C241D]">本周桌友榜</h1>
        <div className="w-16" />
      </header>

      <section className="rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] p-4 shadow-xs mb-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-bold text-[#2C241D]">{board ? weekLabel(board.weekKey) : '本周'}</p>
            <p className="text-[11px] text-[#786B5D] mt-0.5">按本周和朋友对局得到的经验排，每周一 0 点重新开始。</p>
          </div>
          <Medal className="w-7 h-7 text-[#D97706] shrink-0" />
        </div>
        <p className="mt-2 text-[11px] text-[#8C7E6F]">只算至少 2 位真人的对局；单人对电脑的经验只算等级，不上榜。游客不上榜。</p>
      </section>

      {error && <p className="text-xs text-red-600 bg-red-50 rounded-xl px-3 py-2 mb-3">{error}</p>}

      <section className="rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] p-2 shadow-xs mb-4">
        {!board ? (
          <p className="text-xs text-[#786B5D] text-center py-8">加载中…</p>
        ) : board.entries.length === 0 ? (
          <p className="text-xs text-[#786B5D] text-center py-8 px-4 leading-relaxed">
            这周还没有人上榜。
            <br />
            和朋友打完一局，就会出现在这里。
          </p>
        ) : (
          <ol>
            {board.entries.map((e, i) => (
              <li
                key={`${e.rank}-${i}`}
                className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 ${e.isMe ? 'bg-amber-50 ring-1 ring-[#F5C77A]' : ''}`}
              >
                <span
                  className="w-6 text-center text-sm font-extrabold tabular-nums"
                  style={{ color: e.rank <= 3 ? MEDAL[e.rank - 1] : '#8C7E6F' }}
                >
                  {e.rank}
                </span>
                <AvatarBadge avatarId={e.avatarId} frameId={e.frameId} size="md" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-[#2C241D] [overflow-wrap:anywhere] leading-snug">
                    {e.nickname}
                    {e.isMe && <span className="ml-1 text-[10px] font-semibold text-[#B45309]">（我）</span>}
                  </p>
                  <div className="mt-0.5 flex items-center gap-1.5 flex-wrap">
                    <LevelTag level={e.level} />
                    {e.isMember && <MemberMark height={14} />}
                    <TitleTag titleId={e.titleId} />
                  </div>
                </div>
                <span className="shrink-0 text-sm font-extrabold text-[#2C241D] tabular-nums">
                  {e.weekXp}
                  <span className="ml-0.5 text-[10px] font-semibold text-[#8C7E6F]">经验</span>
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {me && (
        <section className="rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] p-4 shadow-xs">
          <p className="text-sm font-bold text-[#2C241D]">
            {me.hidden
              ? `我已隐身 · 本周 ${me.weekXp} 经验`
              : me.rank
                ? `我本周第 ${me.rank} 名 · ${me.weekXp} 经验`
                : '我本周还没上榜'}
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={toggleHidden}
            className="mt-3 w-full flex items-center justify-center gap-1.5 rounded-xl border border-[#E7DFD1] bg-[#FAF6EE] py-2 text-xs font-semibold text-[#574C41] disabled:opacity-50"
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span>{me.hidden ? '重新出现在榜上' : '不出现在榜上'}</span>
          </button>
          <p className="mt-2 text-[10px] text-[#8C7E6F]">只管这张榜。等级、称号、头像框照常显示在牌桌上。</p>
        </section>
      )}
      {user?.isGuest && (
        <p className="text-[11px] text-[#786B5D] text-center">绑定账号后，你和朋友打的局会计入这张榜。</p>
      )}
    </div>
  );
}
