import {RoundExtras} from '../room/RoundExtras';
import { useState } from 'react';
import {
  Check,
  Eye,
  Home,
  MessageSquare,
  RotateCcw,
  Send,
  Shield,
  Swords,
  X,
} from 'lucide-react';
import {
  AV_FACTION_NAMES,
  AV_MAX_TEXT_LEN,
  AV_ROLES,
  AV_WIN_REASON_TEXT,
  formatAvRoleLineup,
  type AvFaction,
  type AvSayInput,
  type AvView,
  type MatchResult,
} from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { EmoteButton } from '../EmoteBar';
import {
  AvText,
  RolePortrait,
  TokenApprove,
  TokenCrown,
  TokenFail,
  TokenLady,
  TokenReject,
  TokenSuccess,
} from './AvPieces';

/* ------------------------------------------------------------------ */
/* Vote & Mission History Matrix                                       */
/* ------------------------------------------------------------------ */

export function AvVoteMatrix({ view }: { view: AvView }) {
  const ordered = view.order.map((s) => view.players.find((p) => p.seatIndex === s)!);

  if (view.proposals.length === 0) {
    return (
      <div className="rounded-xl bg-[#f7f0e2] px-3 py-5 text-center text-xs text-[#78654e]">
        首轮亮票后，这里会完整记录每次组队的队员、赞成/反对票型与任务结果。
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="av-matrix-wrap">
        <table className="av-matrix">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-[#f7f0e2] min-w-[48px]">轮次</th>
              {ordered.map((p) => (
                <th key={p.seatIndex} title={p.nickname}>
                  <div className="flex flex-col items-center gap-0.5">
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#3d3124] text-[9px] text-[#fffaf0]">
                      {p.seatIndex + 1}
                    </span>
                    <span className="av-matrix-name min-w-[46px] max-w-[68px] text-[10px] leading-tight text-[#2c241d] [overflow-wrap:anywhere]">
                      {p.nickname}
                    </span>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...view.proposals].reverse().map((pr) => {
              const teamSet = new Set(pr.team);
              const mission = view.missions[pr.mission];
              const isExecuted = pr.approved && mission.status !== 'pending';
              return (
                <tr key={pr.id}>
                  <td className="sticky left-0 z-[1] bg-[#fffdf9] font-extrabold text-[#5f4d39]">
                    <div className="flex flex-col items-center gap-0.5">
                      <span>
                        R{pr.mission + 1}-{pr.attempt}
                      </span>
                      {isExecuted ? (
                        <span
                          className={`inline-flex items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-black ${
                            mission.status === 'success'
                              ? 'bg-[#e9f0fa] text-[#2b4c7e]'
                              : 'bg-[#fbecec] text-[#9e2a2b]'
                          }`}
                        >
                          {mission.status === 'success' ? '成功' : `失败 ${mission.failCount}`}
                        </span>
                      ) : (
                        <span
                          className={`text-[10px] font-bold ${
                            pr.approved ? 'text-[#2b4c7e]' : 'text-[#8c7e6f]'
                          }`}
                        >
                          {pr.approved ? '发车' : '否决'}
                        </span>
                      )}
                    </div>
                  </td>
                  {ordered.map((p) => {
                    const vote = pr.votes[p.seatIndex];
                    const onTeam = teamSet.has(p.seatIndex);
                    const isLeader = pr.leader === p.seatIndex;
                    return (
                      <td key={p.seatIndex}>
                        <span
                          className="av-matrix-cell"
                          data-vote={vote ? 'yes' : 'no'}
                          data-team={onTeam || undefined}
                          title={`${p.nickname}：${vote ? '赞成' : '反对'}${onTeam ? '（入选）' : ''}${isLeader ? '（队长）' : ''}`}
                        >
                          {isLeader ? '★' : ''}
                          {vote ? '✓' : '✗'}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-[10.5px] text-[#78654e] px-1">
        图例：<span className="font-bold text-[#92400e]">✓ 赞成</span> ·{' '}
        <span className="font-bold text-[#334155]">✗ 反对</span> ·{' '}
        <span className="font-bold text-[#2b4c7e]">蓝框 = 入选队员</span> · ★ = 队长
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Recent Activity & Table Talk Feed                                   */
/* ------------------------------------------------------------------ */

export function AvFeed({ view, mySeatIndex }: { view: AvView; mySeatIndex: number | null }) {
  const nameOf = (seat: number) =>
    seat === mySeatIndex
      ? '你'
      : view.players.find((p) => p.seatIndex === seat)?.nickname ?? `玩家${seat + 1}`;

  const items = [...view.events].reverse().filter((e) => e.kind !== 'start' && e.kind !== 'floor');

  if (items.length === 0) {
    return (
      <div className="rounded-xl bg-[#f7f0e2] px-3 py-5 text-center text-xs text-[#78654e]">
        对局刚开始，圆桌动态会实时记录在这里。
      </div>
    );
  }

  return (
    <div className="av-feed">
      {items.map((ev) => {
        if (ev.kind === 'propose') {
          return (
            <div key={ev.seq} className="av-feed-item">
              <span className="text-[10px] font-bold text-[#8c7a64] mr-1.5">第 {ev.mission + 1} 轮</span>
              <TokenCrown size={14} />{' '}
              <b className="pg-log-name">{nameOf(ev.leader)}</b> 提名（第 {ev.attempt} 次）：
              <span className="font-semibold text-[#2b4c7e]">
                {ev.team.map(nameOf).join('、')}
              </span>
            </div>
          );
        }
        if (ev.kind === 'voteReveal') {
          const yes = Object.values(ev.votes).filter(Boolean).length;
          const no = Object.values(ev.votes).length - yes;
          return (
            <div key={ev.seq} className="av-feed-item" data-tone={ev.approved ? 'good' : undefined}>
              <span className="text-[10px] font-bold text-[#8c7a64] mr-1.5">第 {ev.mission + 1} 轮</span>
              <TokenApprove size={13} /> <b>{yes}</b> · <TokenReject size={13} /> <b>{no}</b> ——{' '}
              <b>{ev.approved ? '表决通过，出发执行任务' : `表决否决（流局 ${ev.rejectTrack}/5）`}</b>
            </div>
          );
        }
        if (ev.kind === 'questReveal') {
          return (
            <div key={ev.seq} className="av-feed-item" data-tone={ev.passed ? 'good' : 'evil'}>
              <span className="text-[10px] font-bold text-[#8c7a64] mr-1.5">第 {ev.mission + 1} 轮</span>
              {ev.passed ? <TokenSuccess size={15} /> : <TokenFail size={15} />}{' '}
              <b>任务{ev.passed ? '成功' : '失败'}</b>（{ev.successCount} 成功 / {ev.failCount} 失败）
              <div className="text-[11px] text-[#6e5f4e] mt-0.5">
                队员：{ev.team.map(nameOf).join('、')}
              </div>
            </div>
          );
        }
        if (ev.kind === 'lady') {
          return (
            <div key={ev.seq} className="av-feed-item">
              <TokenLady size={15} /> <b className="pg-log-name">{nameOf(ev.by)}</b> 查验了 <b className="pg-log-name">{nameOf(ev.target)}</b>
              {ev.faction ? (
                <span
                  className={`ml-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-extrabold ${
                    ev.faction === 'good'
                      ? 'bg-[#e9f0fa] text-[#2b4c7e]'
                      : 'bg-[#fbecec] text-[#9e2a2b]'
                  }`}
                >
                  结果：{AV_FACTION_NAMES[ev.faction]}
                </span>
              ) : (
                <span className="ml-1 text-[11px] text-[#78654e]">（结果保密）</span>
              )}
            </div>
          );
        }
        if (ev.kind === 'speak') {
          return (
            <div key={ev.seq} className="av-feed-item" data-tone="speech">
              <MessageSquare className="w-3 h-3 text-[#9a7235] mr-1" />
              <b className="pg-log-name">{nameOf(ev.speech.seat)}</b>：「{ev.speech.text}」
            </div>
          );
        }
        if (ev.kind === 'assassinate') {
          return (
            <div key={ev.seq} className="av-feed-item" data-tone={ev.hit ? 'evil' : 'good'}>
              <Swords className="w-3.5 h-3.5 text-[#9e2a2b] mr-1" />
              <b className="pg-log-name">{nameOf(ev.assassin)}</b> 刺杀了 <b className="pg-log-name">{nameOf(ev.target)}</b>（<span className="pg-log-item">{AV_ROLES[ev.targetRole].name}</span>）——{' '}
              <b>{ev.hit ? '命中梅林！' : '刺杀落空！'}</b>
            </div>
          );
        }
        if (ev.kind === 'finish') {
          return (
            <div key={ev.seq} className="av-feed-item" data-tone={ev.winner === 'good' ? 'good' : 'evil'}>
              <b>{AV_WIN_REASON_TEXT[ev.reason]}</b>
            </div>
          );
        }
        return null;
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Quick Claim & Short Message Talk Bar                                */
/* ------------------------------------------------------------------ */

export function AvTalkBar({
  view,
  mySeatIndex,
  busy,
  onSpeak,
  onEmote,
}: {
  view: AvView;
  mySeatIndex: number | null;
  busy: boolean;
  onSpeak: (say: AvSayInput) => Promise<void>;
  onEmote: (emoteId: string) => void;
}) {
  const [openClaim, setOpenClaim] = useState(false);
  const [claimMode, setClaimMode] = useState<'trust' | 'suspect'>('suspect');
  const [text, setText] = useState('');

  if (mySeatIndex === null || view.phase === 'finished') return null;

  const others = view.order
    .filter((s) => s !== mySeatIndex)
    .map((s) => view.players.find((p) => p.seatIndex === s)!);

  const sendText = async () => {
    const t = text.trim();
    if (!t || busy) return;
    setText('');
    await onSpeak({ kind: 'text', text: t });
  };

  return (
    <div className="space-y-1.5">
      {openClaim && (
        <div className="rounded-2xl border border-[#dfd2bc] bg-[#fffdf9] p-2.5 space-y-2 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold text-[#5f4d39]">快捷表态</span>
            <button
              type="button"
              onClick={() => setOpenClaim(false)}
              className="text-[#8c7a64] p-0.5"
              aria-label="关闭表态面板"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setOpenClaim(false);
                await onSpeak({ kind: 'good_team' });
              }}
              className="rounded-xl border border-[#d8af5b] bg-[#fdf4df] py-1.5 text-xs font-bold text-[#7a520d]"
            >
              这队稳，赞成发车
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setOpenClaim(false);
                await onSpeak({ kind: 'bad_team' });
              }}
              className="rounded-xl border border-[#cbd5e1] bg-[#f1f5f9] py-1.5 text-xs font-bold text-[#334155]"
            >
              这队有疑点，建议否决
            </button>
          </div>
          <div className="flex items-center gap-1.5 pt-1 border-t border-[#f0e6d6]">
            <button
              type="button"
              onClick={() => setClaimMode('trust')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold ${
                claimMode === 'trust' ? 'bg-[#2b4c7e] text-white' : 'bg-[#f3ece0] text-[#6e5f4e]'
              }`}
            >
              保人（信任）
            </button>
            <button
              type="button"
              onClick={() => setClaimMode('suspect')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold ${
                claimMode === 'suspect' ? 'bg-[#9e2a2b] text-white' : 'bg-[#f3ece0] text-[#6e5f4e]'
              }`}
            >
              踩人（怀疑）
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {others.map((p) => (
              <button
                key={p.seatIndex}
                type="button"
                disabled={busy}
                onClick={async () => {
                  setOpenClaim(false);
                  await onSpeak({ kind: claimMode, target: p.seatIndex });
                }}
                className="rounded-xl border border-[#e3d6c0] bg-white px-2.5 py-1 text-[11.5px] font-bold text-[#2c241d] hover:border-[#c5933a] [overflow-wrap:anywhere]"
              >
                {p.seatIndex + 1}号 {p.nickname}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="av-talk-bar">
        <EmoteButton onSend={onEmote} />
        <button
          type="button"
          onClick={() => setOpenClaim((v) => !v)}
          className={`h-[38px] shrink-0 rounded-xl border px-2.5 text-xs font-extrabold transition ${
            openClaim
              ? 'border-[#2b4c7e] bg-[#e9f0fa] text-[#2b4c7e]'
              : 'border-[#e3d6c0] bg-[#fffdf9] text-[#5f4d39]'
          }`}
        >
          表态
        </button>
        <input
          type="text"
          maxLength={AV_MAX_TEXT_LEN}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void sendText();
            }
          }}
          placeholder="说一句圆桌讨论…"
          className="av-talk-input"
        />
        <button
          type="button"
          disabled={busy || !text.trim()}
          onClick={() => void sendText()}
          className="h-[38px] w-[38px] shrink-0 rounded-xl bg-[#2b4c7e] text-white flex items-center justify-center disabled:opacity-40"
          aria-label="发送发言"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Role Card & Night Vision Modal                                      */
/* ------------------------------------------------------------------ */

export function AvRoleModal({
  view,
  onClose,
  alwaysShowVision,
  onToggleVision,
}: {
  view: AvView;
  onClose: () => void;
  alwaysShowVision: boolean;
  onToggleVision: (on: boolean) => void;
}) {
  const vision = view.myVision;
  const lineup = formatAvRoleLineup(view.rolesInPlay);
  const [imgErr, setImgErr] = useState(false);

  const knownList = vision
    ? Object.entries(vision.known).map(([seatStr, tag]) => {
        const seat = Number(seatStr);
        const p = view.players.find((pl) => pl.seatIndex === seat);
        return { seat, name: p?.nickname ?? `玩家${seat + 1}`, tag };
      })
    : [];

  return (
    <div className="av-modal-backdrop" onClick={onClose}>
      <div className="av-modal space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="text-base font-black av-serif text-[#2c241d]">身份与本局配置</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#f3ece0] p-1.5 text-[#6e5f4e]"
            aria-label="关闭身份弹窗"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {vision ? (
          <div className="space-y-3">
            <div className="av-role-card">
              {!imgErr ? (
                <img
                  src={AV_ROLES[vision.role].art}
                  alt={AV_ROLES[vision.role].name}
                  onError={() => setImgErr(true)}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <RolePortrait role={vision.role} size={110} />
                </div>
              )}
              <div className="av-role-card-footer">
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-[10.5px] font-black mb-1 ${
                    vision.faction === 'good'
                      ? 'bg-[#2b4c7e] text-white'
                      : 'bg-[#9e2a2b] text-white'
                  }`}
                >
                  {vision.faction === 'good' ? '蓝方 · 亚瑟忠臣' : '红方 · 莫德雷德爪牙'}
                </span>
                <p className="text-lg font-black av-serif text-[#2c241d]">
                  {AV_ROLES[vision.role].name}
                </p>
              </div>
            </div>

            <div
              className={`rounded-2xl p-3 text-xs leading-relaxed border ${
                vision.faction === 'good'
                  ? 'bg-[#eef4fc] border-[#b7cbe6] text-[#1e3a66]'
                  : 'bg-[#fdf0f0] border-[#e5b3b4] text-[#7a1819]'
              }`}
            >
              <p className="font-extrabold mb-1 flex items-center gap-1">
                <Eye className="w-3.5 h-3.5" />
                你的夜晚视野
              </p>
              <p><AvText text={vision.summary} /></p>
              {knownList.length > 0 && (
                <label className="mt-2 flex items-center justify-between gap-2 font-bold">
                  <span>圆桌座位上一直显示这些标记</span>
                  <input
                    type="checkbox"
                    checked={alwaysShowVision}
                    onChange={(e) => onToggleVision(e.target.checked)}
                    className="h-4 w-4 accent-[#2b4c7e]"
                  />
                </label>
              )}
              {knownList.length > 0 && !alwaysShowVision && (
                <p className="mt-1 text-[11px] opacity-80">关着时，按住身份牌才会在座位上显示。</p>
              )}
              {knownList.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {knownList.map((item) => (
                    <span
                      key={item.seat}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold text-white ${
                        item.tag === 'evil' ? 'bg-[#9e2a2b]' : 'bg-[#6b46c1]'
                      }`}
                    >
                      {item.seat + 1}号 {item.name} · {item.tag === 'evil' ? '红方' : '梅林候选'}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#f4ecdd] p-3 text-xs text-[#6e5f4e]">
            你当前处于观战视角，对局结束前所有玩家的身份与夜晚视野均保持保密。
          </div>
        )}

        <div className="rounded-2xl bg-[#f7f0e2] p-3 text-xs space-y-1.5">
          <p className="font-extrabold text-[#2c241d]">本局角色板子（{view.order.length} 人）</p>
          <p className="text-[#2b4c7e] font-bold">
            <Shield className="w-3.5 h-3.5 mr-1" />
            蓝方：{lineup.good}
          </p>
          <p className="text-[#9e2a2b] font-bold">
            <Swords className="w-3.5 h-3.5 mr-1" />
            红方：{lineup.evil}
          </p>
          {view.config.ladyOfLake && (
            <p className="text-[#2b4c7e] font-semibold">
              <TokenLady size={15} /> 已开启「湖中仙女」模块（第 2、3、4 轮后发动）
            </p>
          )}
        </div>

        <button type="button" onClick={onClose} className="av-btn av-btn-blue w-full">
          知道了，回到圆桌
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Custom Team Victory & Full Identity Reveal Settlement Modal         */
/* ------------------------------------------------------------------ */

export function AvSettlementModal({
  view,
  result,
  isSpectator,
  onDismiss,
  onRematch,
  onLeave,
}: {
  view: AvView;
  result: MatchResult | null;
  isSpectator: boolean;
  onDismiss: () => void;
  onRematch: () => void;
  onLeave: () => void;
}) {
  const goodWon = view.winner === 'good';
  const ordered = view.order.map((s) => view.players.find((p) => p.seatIndex === s)!);
  const assassin = view.assassinSeat !== null ? view.players.find((p) => p.seatIndex === view.assassinSeat) : null;
  const target = view.assassinTarget !== null ? view.players.find((p) => p.seatIndex === view.assassinTarget) : null;

  return (
    <div className="av-modal-backdrop" onClick={onDismiss}>
      <div className="av-modal space-y-4" onClick={(e) => e.stopPropagation()}>
        <div
          className={`rounded-2xl p-4 text-center text-white ${
            goodWon
              ? 'bg-gradient-to-br from-[#1f3b68] to-[#3965a8]'
              : 'bg-gradient-to-br from-[#6d1617] to-[#b53334]'
          }`}
        >
          <div className="mb-1.5">
            {goodWon ? <TokenSuccess size={44} /> : <TokenFail size={44} />}
          </div>
          <h2 className="text-xl font-black av-serif">
            {goodWon ? '蓝方 · 亚瑟的忠臣 获胜！' : '红方 · 莫德雷德的爪牙 获胜！'}
          </h2>
          <p className="text-xs text-white/90 mt-1">
            {view.winReason ? AV_WIN_REASON_TEXT[view.winReason] : '对局结束'}
          </p>
          {result && (
            <p className="text-[11px] text-white/75 mt-1">
              用时 {Math.floor(result.durationSec / 60)} 分 {result.durationSec % 60} 秒 · 任务比分 {view.goodWins} : {view.evilWins}
            </p>
          )}
        </div>

        {assassin && target && target.role && (
          <div className="rounded-2xl border border-[#e3c7c7] bg-[#fdf2f2] px-3 py-2 text-xs text-[#7a1819] flex items-center gap-2">
            <Swords className="w-4 h-4 shrink-0" />
            <span>
              刺客 <b>{assassin.nickname}</b> 刺杀了 <b>{target.nickname}</b>（
              <b>{AV_ROLES[target.role].name}</b>）——
              {target.role === 'merlin' ? '精准命中！' : '刺杀落空！'}
            </span>
          </div>
        )}

        <div>
          <p className="text-xs font-extrabold text-[#5f4d39] mb-2">全员真实身份揭晓</p>
          <div className="av-reveal-grid">
            {ordered.map((p) => {
              const won = p.faction === view.winner;
              return (
                <div
                  key={p.seatIndex}
                  className={`rounded-2xl border p-2.5 flex items-center gap-2 ${
                    p.faction === 'good'
                      ? 'bg-[#f2f7ff] border-[#b7cbe6]'
                      : 'bg-[#fff4f4] border-[#e5b3b4]'
                  }`}
                >
                  {p.role ? (
                    <RolePortrait role={p.role} size={42} />
                  ) : (
                    <AvatarBadge seat={p.seatIndex} avatarId={p.avatarId} size="md" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-extrabold text-[#2c241d] leading-tight [overflow-wrap:anywhere]">
                      {p.seatIndex + 1}号 {p.nickname}
                    </p>
                    <div className="flex flex-wrap items-center gap-1 mt-1">
                      {p.role && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-black text-white ${
                            p.faction === 'good' ? 'bg-[#2b4c7e]' : 'bg-[#9e2a2b]'
                          }`}
                        >
                          {AV_ROLES[p.role].name}
                        </span>
                      )}
                      {won && (
                        <span className="rounded-full bg-[#fef3c7] px-1.5 py-0.5 text-[10px] font-black text-[#92400e]">
                          <Check className="w-2.5 h-2.5 mr-0.5" />
                          胜
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-[#78654e] mt-0.5">
                      出征 {p.stats.questsJoined} 次（成 {p.stats.questsPassed} / 败 {p.stats.questsFailed}）
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <RoundExtras/>
        <div className="grid grid-cols-2 gap-2.5">
          <button type="button" onClick={onDismiss} className="av-btn av-btn-ghost">
            查看票型复盘
          </button>
          {!isSpectator ? (
            <button type="button" onClick={onRematch} className="av-btn av-btn-blue">
              <RotateCcw className="w-4 h-4" />
              <span>再来一局</span>
            </button>
          ) : (
            <button type="button" onClick={onLeave} className="av-btn av-btn-blue">
              <Home className="w-4 h-4" />
              <span>返回大厅</span>
            </button>
          )}
        </div>

        {!isSpectator && (
          <button
            type="button"
            onClick={onLeave}
            className="w-full py-1.5 text-xs font-semibold text-[#78654e] hover:text-[#2c241d]"
          >
            离开房间返回大厅
          </button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Private Lady Check Announcement Helper Banner                       */
/* ------------------------------------------------------------------ */

export function AvLadyClaimBanner({
  view,
  mySeatIndex,
  busy,
  onSpeak,
}: {
  view: AvView;
  mySeatIndex: number | null;
  busy: boolean;
  onSpeak: (say: AvSayInput) => Promise<void>;
}) {
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  if (mySeatIndex === null || view.phase === 'finished') return null;

  const latestMine = [...view.ladyChecks]
    .reverse()
    .find((c) => c.by === mySeatIndex && c.faction !== null);
  if (!latestMine) return null;

  const key = `${latestMine.mission}-${latestMine.target}`;
  if (dismissedKey === key) return null;
  const alreadyClaimed = view.speeches.some(
    (sp) => sp.seat === mySeatIndex && sp.kind === 'claim_lady' && sp.target === latestMine.target,
  );
  if (alreadyClaimed) return null;

  const targetName =
    view.players.find((p) => p.seatIndex === latestMine.target)?.nickname ?? `玩家${latestMine.target + 1}`;
  const actual: AvFaction = latestMine.faction!;

  return (
    <div className="rounded-2xl border border-[#9db7dc] bg-[#eef4fc] p-2.5 text-xs space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="font-extrabold text-[#1e3a66]">
          <TokenLady size={16} /> 你查验了 {targetName}：对方是
          <b className={actual === 'good' ? 'text-[#2b4c7e]' : 'text-[#9e2a2b]'}>
            {actual === 'good' ? ' 蓝方好人' : ' 红方坏人'}
          </b>
        </span>
        <button
          type="button"
          onClick={() => setDismissedKey(key)}
          className="text-[11px] font-bold text-[#6e5f4e]"
        >
          暂不报
        </button>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void onSpeak({ kind: 'claim_lady', target: latestMine.target, faction: 'good' })
          }
          className="rounded-xl bg-[#2b4c7e] text-white py-1.5 font-extrabold"
        >
          报蓝方好人{actual === 'good' ? '（实话）' : '（谎报）'}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void onSpeak({ kind: 'claim_lady', target: latestMine.target, faction: 'evil' })
          }
          className="rounded-xl bg-[#9e2a2b] text-white py-1.5 font-extrabold"
        >
          报红方坏人{actual === 'evil' ? '（实话）' : '（谎报）'}
        </button>
      </div>
    </div>
  );
}
