import { useEffect, useState, useContext } from 'react';
import { Home, RotateCcw, Share2, Trophy } from 'lucide-react';
import type { MatchResult } from '@partygame/shared';
import { PartyContext } from './room/partyContext';
import { RoundExtras } from './room/RoundExtras';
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
}

export function SettlementModal({ roomCode, result, isSpectator, onRematch, onLeave }: SettlementModalProps) {
  const [posterUrl, setPosterUrl] = useState<string>('');
  const [showPoster, setShowPoster] = useState(false);
  const [artFailed, setArtFailed] = useState(false);

  useEffect(() => {
    if (showPoster) setPosterUrl(generateSettlementPoster(roomCode, result));
  }, [roomCode, result, showPoster]);

  // Both first with nobody else behind: a draw (五子棋、象棋 和棋).
  const isDraw = result.winnerSeatIndex === -1 && result.participants.length > 1;
  // Several first with someone behind (e.g. 你画我猜 same score): they share the win.
  const firsts = result.participants.filter((p) => p.rank === 1);
  const winner = isDraw || firsts.length > 1 ? undefined : firsts[0];
  const party = useContext(PartyContext);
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
            {winner
              ? `${winner.nickname} 获胜！`
              : isDraw
                ? '平局！'
                : firsts.length > 3
                  ? `${firsts.length} 人并列第一！`
                  : firsts.length > 1
                  ? `${firsts.map((p) => p.nickname).join('、')} 并列第一！`
                  : '对局结束'}
          </h2>
          <p className="text-xs text-[#786B5D] mt-0.5">
            房间 {roomCode} · 用时 {Math.floor(result.durationSec / 60)}分{result.durationSec % 60}秒
          </p>
        </div>

        <div className="space-y-2 mb-4">
          {result.participants.map((p) => (
            <div
              key={`${p.seatIndex}-${p.userId}`}
              className={`flex items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2.5 border ${
                p.rank === 1 && !isDraw ? 'bg-amber-50/90 border-amber-200' : 'bg-[#F7F3EC]/70 border-[#E7DFD1]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-lg font-bold w-6 text-center">
                  {isDraw ? '🤝' : p.rank === 1 ? '🥇' : p.rank === 2 ? '🥈' : p.rank === 3 ? '🥉' : p.rank}
                </span>
                <AvatarBadge
                  frameId={party?.room.seats.find((s) => s.userId === p.userId)?.frameId}
                  seat={p.seatIndex}
                  avatarId={p.avatarId}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-snug text-[#2C241D] [overflow-wrap:anywhere]">
                    {p.nickname}
                    {p.isBot && <AiMark size={14} className="ml-1" />}
                  </p>
                  <p className="text-[11px] text-[#786B5D]">{matchStatLine(result.gameType, p.stats)}</p>
                </div>
              </div>
              <span className="text-xs font-bold text-[#9A5B13] shrink-0">
                {isDraw ? '平局' : `第 ${p.rank} 名`}
              </span>
            </div>
          ))}
        </div>

        <RoundExtras />

        {showPoster && posterUrl && (
          <div className="mb-4 rounded-2xl border border-[#E7DFD1] bg-[#F7F3EC] p-3 text-center">
            <img
              src={posterUrl}
              alt="战绩结算分享图"
              className="w-full max-w-[260px] mx-auto rounded-xl shadow-md"
            />
            <p className="text-[11px] text-[#786B5D] mt-2">手机长按上方图片即可保存，分享到微信好友群</p>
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
