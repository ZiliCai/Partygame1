import { useContext } from 'react';
import { ArrowLeftRight, PartyPopper, Trophy } from 'lucide-react';
import {
  GROWTH_FRAMES,
  GROWTH_TITLES,
  levelTier,
  WEEKLY_GOALS,
  XP_MIN_SECONDS,
  XP_PRACTICE_DAILY_CAP,
  levelForXp,
  type MatchParticipantResult,
} from '@partygame/shared';
import { PartyContext } from './partyContext';
import { LevelBadge, LevelBar } from '../GrowthBits';
import { CoinIcon } from '../Pranks';

export function RoundExtras() {
  const ctx = useContext(PartyContext);
  const result = ctx?.room.result;
  if (!ctx || !result) return null;
  const { me, open, act, room } = ctx;
  const target = room.party?.rules?.target;
  const mine = result.participants.find((p) => me?.userId === p.userId);
  return (
    <div className="party-outro">
      {mine?.xpTotal !== undefined && (
        <GrowthLine me={mine} durationSec={result.durationSec} treatBy={result.treatBy} />
      )}
      {!!target && room.party && (
        <p className="party-hint text-center">
          {room.party.report.games >= target ? '聚会目标已达成！' : '聚会目标'} · {room.party.report.games} /{' '}
          {target} 局
        </p>
      )}
      {me && !me.isHost && !room.seats.some((s) => s.isHost && s.connected) && (
        <button className="party-link" onClick={() => void act({ type: 'claim' })}>
          房主已离线 · 接任房主
        </button>
      )}
      <div className="party-outro-tools">
        <button onClick={() => open('report')}>
          <Trophy size={16} />
          聚会战报
        </button>
        {me && (
          <button onClick={() => open('choose')}>
            <ArrowLeftRight size={16} />
            {me.isHost ? '换个游戏' : '投票选游戏'}
          </button>
        )}
        {me && (
          <button onClick={() => open('social')}>
            <PartyPopper size={16} />
            颁奖互动
          </button>
        )}
      </div>
    </div>
  );
}
/** The viewer's own experience from this match: gain, level bar, anything it unlocked. */
function GrowthLine({
  me,
  durationSec,
  treatBy,
}: {
  me: MatchParticipantResult;
  durationSec: number;
  treatBy?: string;
}) {
  const gained = me.xpGained ?? 0;
  const total = me.xpTotal ?? 0;
  const before = levelForXp(total - gained);
  const after = levelForXp(total);
  const unlocked = [
    ...GROWTH_TITLES.map((t) => ({ ...t, kind: '称号' })),
    ...GROWTH_FRAMES.filter((f) => !f.member).map((f) => ({ ...f, kind: '头像框' })),
  ]
    .filter((x) => x.level > before && x.level <= after)
    .sort((a, b) => a.level - b.level);
  const goals = (me.goalsDone ?? []).map((id) => WEEKLY_GOALS.find((g) => g.id === id)?.text).filter(Boolean);
  const coins = me.coinsGained ?? 0;
  return (
    <div className="mb-4 rounded-2xl border border-[#F5C77A] bg-amber-50/70 px-3.5 py-3">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-xs font-bold text-[#2C241D]">我的成长</span>
        <span className="flex items-center gap-2 text-sm font-extrabold text-[#B45309] tabular-nums">
          <span>+{gained} 经验</span>
          {coins > 0 && (
            <span className="flex items-center gap-0.5">
              <CoinIcon size={16} />+{coins}
            </span>
          )}
        </span>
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
          {unlocked.length > 0 &&
            `，解锁了${unlocked.map((u) => `${u.kind}「${u.name}」`).join('、')}，可在头像页换上`}
        </p>
      )}
      {treatBy && me.xpTreat ? (
        <p className="mt-1.5 text-[11px] text-[#8A5A16] [overflow-wrap:anywhere]">
          {treatBy} 请客，多拿 {me.xpTreat} 经验（不计入周榜）
        </p>
      ) : null}
      {goals.length > 0 && (
        <p className="mt-1.5 text-[11px] text-emerald-700">完成本周小目标：{goals.join('、')}</p>
      )}
      {durationSec < XP_MIN_SECONDS && <p className="mt-1.5 text-[11px] text-[#786B5D]">对局太短，不计经验。</p>}
      {me.xpCapped && (
        <p className="mt-1.5 text-[11px] text-[#786B5D]">
          今天和电脑练习的经验已满（上限 {XP_PRACTICE_DAILY_CAP}），和朋友打不受限。
        </p>
      )}
    </div>
  );
}
