import { useEffect, useState } from 'react';
import { Home, RotateCcw, Share2, Trophy } from 'lucide-react';
import {
  GROWTH_FRAMES,
  GROWTH_TITLES,
  ITEM_FROM_LEVEL,
  ITEM_MAX_HOLD,
  getGrowthItem,
  levelTier,
  WEEKLY_GOALS,
  XP_MIN_SECONDS,
  XP_PRACTICE_DAILY_CAP,
  levelForXp,
  type MatchParticipantResult,
  type MatchResult,
} from '@partygame/shared';
import { useAuth } from '../context/AuthContext';
import { LevelBadge, LevelBar } from './GrowthBits';
import { ItemIcon } from './GrowthArt';
import { matchStatLine } from '../lib/matchStats';
import { generateSettlementPoster } from '../lib/poster';
import { AvatarBadge } from './AvatarBadge';
import { AiMark } from './AiMark';

interface SettlementModalProps {
  roomCode: string;
  result: MatchResult;
  isSpectator: boolean;
  onRematch: () => void;
  onLeave: () => void;
  /** Throw confetti for the whole table; absent for spectators. */
  onConfetti?: () => void;
  /** This player already threw confetti on this match. */
  confettiSent?: boolean;
}

export function SettlementModal({
  roomCode,
  result,
  isSpectator,
  onRematch,
  onLeave,
  onConfetti,
  confettiSent = false,
}: SettlementModalProps) {
  const [posterUrl, setPosterUrl] = useState<string>('');
  const [showPoster, setShowPoster] = useState(false);
  const [artFailed, setArtFailed] = useState(false);

  useEffect(() => {
    setPosterUrl(generateSettlementPoster(roomCode, result));
  }, [roomCode, result]);

  // Both first with nobody else behind: a draw (五子棋、象棋 和棋).
  const isDraw = result.participants.length > 1 && result.participants.every((p) => p.rank === 1);
  const winner = isDraw ? undefined : result.participants[0];
  const { user, refreshQuota } = useAuth();
  const mine = user ? result.participants.find((p) => !p.isBot && p.userId === user.id) : undefined;

  // The match changed this player's experience: pick up the new total for the header and profile.
  useEffect(() => {
    if (mine?.xpGained) void refreshQuota();
  }, [mine?.xpGained, refreshQuota]);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-md max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] p-5 shadow-2xl safe-bottom">
        <div className="flex flex-col items-center text-center mb-4">
          {artFailed ? (
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mb-2">
              <Trophy className="w-6 h-6" />
            </div>
          ) : (
            <img
              src="/assets/art-victory.jpg"
              alt=""
              onError={() => setArtFailed(true)}
              className="w-40 h-40 -mt-1 mb-1 rounded-3xl object-cover shadow-[0_8px_24px_rgba(180,120,30,0.22)] animate-victory-pop"
            />
          )}
          <h2 className="text-xl font-bold text-[#2C241D]">
            {winner ? `${winner.nickname} 获胜！` : isDraw ? '平局！' : '对局结束'}
          </h2>
          <p className="text-xs text-[#786B5D] mt-0.5">
            房间 {roomCode} · 用时 {Math.floor(result.durationSec / 60)}分{result.durationSec % 60}秒
          </p>
        </div>

        <div className="space-y-2 mb-4">
          {result.participants.map((p, idx) => (
            <div
              key={`${p.seatIndex}-${p.userId}`}
              className={`flex items-center justify-between rounded-2xl px-3.5 py-2.5 border ${
                idx === 0
                  ? 'bg-amber-50/90 border-amber-200'
                  : 'bg-[#F7F3EC]/70 border-[#E7DFD1]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-lg font-bold w-6 text-center">
                  {isDraw ? '🤝' : idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '4'}
                </span>
                <AvatarBadge avatarId={p.avatarId} size="sm" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-snug text-[#2C241D] [overflow-wrap:anywhere]">
                    {p.nickname}
                    {p.isBot && <AiMark size={14} className="ml-1" />}
                  </p>
                  <p className="text-[11px] text-[#786B5D]">
                    {matchStatLine(result.gameType, p.stats)}
                  </p>
                </div>
              </div>
              <span className="text-xs font-bold text-[#9A5B13] shrink-0">{isDraw ? '平局' : `第 ${p.rank} 名`}</span>
            </div>
          ))}
        </div>

        {mine && mine.xpTotal !== undefined && <GrowthLine me={mine} durationSec={result.durationSec} treatBy={result.treatBy} />}

        {mine && onConfetti && (user?.items?.confetti ?? 0) > 0 && !confettiSent && (
          <button
            type="button"
            onClick={onConfetti}
            className="mb-3 w-full flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#E0A100]/70 bg-[#FFF8E6] py-2.5 text-xs font-bold text-[#8A5A16] active:scale-95 transition"
          >
            <ItemIcon id="confetti" size={22} />
            <span>给全桌放彩带（剩 {user?.items?.confetti}）</span>
          </button>
        )}

        {showPoster && posterUrl && (
          <div className="mb-4 rounded-2xl border border-[#E7DFD1] bg-[#F7F3EC] p-3 text-center">
            <img
              src={posterUrl}
              alt="战绩结算分享图"
              className="w-full max-w-[260px] mx-auto rounded-xl shadow-md"
            />
            <p className="text-[11px] text-[#786B5D] mt-2">
              手机长按上方图片即可保存，分享到微信好友群
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setShowPoster((v) => !v)}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-[#E7DFD1] bg-white py-3 text-sm font-semibold text-[#2C241D] active:scale-95 transition"
          >
            <Share2 className="w-4 h-4 text-[#D97706]" />
            <span>{showPoster ? '收起战绩图' : '生成分享图'}</span>
          </button>

          {!isSpectator ? (
            <button
              type="button"
              onClick={onRematch}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] py-3 text-sm font-semibold text-white active:scale-95 transition shadow-sm fx-ripple"
            >
              <RotateCcw className="w-4 h-4" />
              <span>再来一局</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onLeave}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#2C241D] py-3 text-sm font-semibold text-white active:scale-95 transition fx-ripple"
            >
              <Home className="w-4 h-4" />
              <span>返回大厅</span>
            </button>
          )}
        </div>

        {!isSpectator && (
          <button
            type="button"
            onClick={onLeave}
            className="mt-2.5 w-full py-2 text-xs font-medium text-[#786B5D] hover:text-[#2C241D]"
          >
            离开房间返回首页
          </button>
        )}
      </div>
    </div>
  );
}

/** The viewer's own experience from this match: gain, level bar, anything it unlocked. */
function GrowthLine({ me, durationSec, treatBy }: { me: MatchParticipantResult; durationSec: number; treatBy?: string }) {
  const gained = me.xpGained ?? 0;
  const total = me.xpTotal ?? 0;
  const before = levelForXp(total - gained);
  const after = levelForXp(total);
  const unlocked = [...GROWTH_TITLES.map((t) => ({ ...t, kind: '称号' })), ...GROWTH_FRAMES.map((f) => ({ ...f, kind: '头像框' }))]
    .filter((x) => x.level > before && x.level <= after)
    .sort((a, b) => a.level - b.level);
  const goals = (me.goalsDone ?? []).map((id) => WEEKLY_GOALS.find((g) => g.id === id)?.text).filter(Boolean);
  const items = (me.itemsGained ?? []).map((id) => getGrowthItem(id)?.name).filter(Boolean);
  const itemsFull = after > before && after >= ITEM_FROM_LEVEL && items.length < after - Math.max(before, ITEM_FROM_LEVEL - 1);
  return (
    <div className="mb-4 rounded-2xl border border-[#F5C77A] bg-amber-50/70 px-3.5 py-3">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-xs font-bold text-[#2C241D]">我的成长</span>
        <span className="text-sm font-extrabold text-[#B45309] tabular-nums">+{gained} 经验</span>
      </div>
      <LevelBar xp={total} />
      {levelTier(after).id !== levelTier(before).id && (
        <div className="mt-2 flex items-center gap-2 rounded-xl bg-white/70 px-2.5 py-2">
          <LevelBadge level={after} size="lg" />
          <p className="text-xs font-bold text-[#8A5A16]">进入新阶段「{levelTier(after).name}」</p>
        </div>
      )}
      {after > before && (
        <p className="mt-2 text-xs font-bold text-[#8A5A16]">
          升到 Lv.{after}
          {unlocked.length > 0 && `，解锁了${unlocked.map((u) => `${u.kind}「${u.name}」`).join('、')}，可在头像页换上`}
        </p>
      )}
      {items.length > 0 && <p className="mt-1.5 text-[11px] font-semibold text-[#8A5A16]">获得道具：{items.join('、')}</p>}
      {itemsFull && <p className="mt-1.5 text-[11px] text-[#786B5D]">道具每种最多 {ITEM_MAX_HOLD} 个，满了的没有再发。</p>}
      {treatBy && me.xpTreat ? (
        <p className="mt-1.5 text-[11px] text-[#8A5A16] [overflow-wrap:anywhere]">
          {treatBy} 请客，多拿 {me.xpTreat} 经验（不计入周榜）
        </p>
      ) : null}
      {goals.length > 0 && <p className="mt-1.5 text-[11px] text-emerald-700">完成本周小目标：{goals.join('、')}</p>}
      {durationSec < XP_MIN_SECONDS && <p className="mt-1.5 text-[11px] text-[#786B5D]">对局太短，不计经验。</p>}
      {me.xpCapped && <p className="mt-1.5 text-[11px] text-[#786B5D]">今天和电脑练习的经验已满（上限 {XP_PRACTICE_DAILY_CAP}），和朋友打不受限。</p>}
    </div>
  );
}
