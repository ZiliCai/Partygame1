import { useState, type ReactNode } from 'react';
import { Flag, Handshake, Hourglass, ScrollText, Undo2, X } from 'lucide-react';
import type { RoomSeat } from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { MarkedLog } from '../LogText';
import './classic.css';

/** Shared pieces of the two-player classic board games (五子棋、中国象棋). */

export interface ClassicPlayerInfo {
  seatIndex: number;
  nickname: string;
  avatarId: string;
  isBot: boolean;
}

interface CardProps {
  player: ClassicPlayerInfo;
  seat?: RoomSeat;
  /** The stone or piece this player plays with. */
  piece: ReactNode;
  /** Small icon + number facts, e.g. stones placed or pieces taken. */
  stats: ReactNode;
  active: boolean;
  isMe: boolean;
  /** Lines for the detail sheet that opens on tap. */
  detail: Array<{ icon: ReactNode; label: string; value: string }>;
  /** A short tag next to the name (e.g. 将军!). */
  alert?: string | null;
}

export function ClassicPlayerCard({ player, seat, piece, stats, active, isMe, detail, alert }: CardProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`classic-card ${active ? 'is-active' : ''}`}
        aria-label={`${player.nickname} 的详情`}
      >
        <span className="relative shrink-0">
          <AvatarBadge avatarId={player.avatarId} frameId={seat?.frameId} size="md" />
          <span className="absolute -bottom-1 -right-1 drop-shadow-sm">{piece}</span>
        </span>
        <span className="min-w-0 flex-1 text-left">
          <span className="block text-[13px] font-bold leading-snug text-[#2C241D] [overflow-wrap:anywhere]">
            {player.nickname}
            {isMe && <span className="ml-1 text-[10px] font-semibold text-[#9A5B13]">（我）</span>}
            {player.isBot && (
              <span className="ml-1 text-[10px] font-semibold text-indigo-700 bg-indigo-100 px-1 rounded">AI</span>
            )}
          </span>
          <span className="mt-0.5 flex items-center gap-2 text-[11px] font-semibold text-[#6B5E50]">{stats}</span>
        </span>
        <span className="shrink-0 flex flex-col items-end gap-1">
          {alert && <span className="classic-alert">{alert}</span>}
          {active && (
            <span className="classic-turn">
              <Hourglass size={11} />
              {isMe ? '轮到你' : '思考中'}
            </span>
          )}
        </span>
      </button>
      {open && (
        <ClassicSheet title={player.nickname} onClose={() => setOpen(false)}>
          <div className="flex items-center gap-3 mb-3">
            <AvatarBadge avatarId={player.avatarId} frameId={seat?.frameId} size="lg" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#2C241D] [overflow-wrap:anywhere]">{player.nickname}</p>
              <p className="text-[11px] text-[#786B5D]">{player.isBot ? `AI · ${botLevelName(seat)}` : `Lv.${seat?.level ?? 1}`}</p>
            </div>
          </div>
          <ul className="space-y-1.5">
            {detail.map((d) => (
              <li key={d.label} className="flex items-center justify-between rounded-xl bg-[#F7F3EC] px-3 py-2 text-xs">
                <span className="flex items-center gap-2 font-semibold text-[#5C4F42]">
                  {d.icon}
                  {d.label}
                </span>
                <span className="font-bold text-[#2C241D]">{d.value}</span>
              </li>
            ))}
          </ul>
        </ClassicSheet>
      )}
    </>
  );
}

function botLevelName(seat?: RoomSeat): string {
  return seat?.botLevel === 'easy' ? '入门' : seat?.botLevel === 'hard' ? '高手' : '普通';
}

export function ClassicSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4" onClick={onClose}>
      <div
        className="w-full sm:max-w-md max-h-[85dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#FFFDF9] p-4 shadow-2xl safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-[#2C241D] [overflow-wrap:anywhere]">{title}</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-[#786B5D] hover:bg-[#F3EDE2]" aria-label="关闭">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

interface RequestProps {
  request: { kind: 'undo' | 'draw'; fromSeat: number } | null;
  mySeat: number | null;
  askerName: string;
  /** What the undo would take back, e.g. "1 手". */
  undoSize: string;
  busy: boolean;
  onRespond: (accept: boolean) => void;
  onCancel: () => void;
}

/** The pending undo / draw request, with answer buttons for the one asked. */
export function ClassicRequestBanner({ request, mySeat, askerName, undoSize, busy, onRespond, onCancel }: RequestProps) {
  if (!request) return null;
  const what = request.kind === 'undo' ? `悔棋（退回 ${undoSize}）` : '和棋';
  const mine = request.fromSeat === mySeat;
  const canAnswer = mySeat !== null && !mine;
  return (
    <div className="classic-request" role="status">
      <span className="flex items-center gap-1.5 min-w-0 text-xs font-bold text-[#7C2D12] [overflow-wrap:anywhere]">
        {request.kind === 'undo' ? <Undo2 size={15} className="shrink-0" /> : <Handshake size={15} className="shrink-0" />}
        {mine ? `已请求${what}，等对方回复…` : `${askerName} 请求${what}`}
      </span>
      <span className="flex gap-1.5 shrink-0">
        {canAnswer && (
          <>
            <button type="button" disabled={busy} onClick={() => onRespond(false)} className="classic-btn">
              拒绝
            </button>
            <button type="button" disabled={busy} onClick={() => onRespond(true)} className="classic-btn is-primary">
              同意
            </button>
          </>
        )}
        {mine && (
          <button type="button" disabled={busy} onClick={onCancel} className="classic-btn">
            撤回
          </button>
        )}
      </span>
    </div>
  );
}

interface ActionsProps {
  canUndo: boolean;
  canDraw: boolean;
  busy: boolean;
  onUndo: () => void;
  onDraw: () => void;
  onResign: () => void;
  onRules: () => void;
  onLog: () => void;
}

/** 悔棋 / 求和 / 认输 plus the rules and record sheets. Resigning asks once more. */
export function ClassicActions({ canUndo, canDraw, busy, onUndo, onDraw, onResign, onRules, onLog }: ActionsProps) {
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <div className="grid grid-cols-5 gap-1.5">
        <button type="button" disabled={!canUndo || busy} onClick={onUndo} className="classic-action">
          <Undo2 size={17} />
          悔棋
        </button>
        <button type="button" disabled={!canDraw || busy} onClick={onDraw} className="classic-action">
          <Handshake size={17} />
          求和
        </button>
        <button type="button" disabled={busy} onClick={() => setConfirm(true)} className="classic-action is-danger">
          <Flag size={17} />
          认输
        </button>
        <button type="button" onClick={onLog} className="classic-action">
          <ScrollText size={17} />
          棋谱
        </button>
        <button type="button" onClick={onRules} className="classic-action">
          <span className="text-[15px] leading-[17px] font-black">?</span>
          规则
        </button>
      </div>
      {confirm && (
        <ClassicSheet title="确定认输吗？" onClose={() => setConfirm(false)}>
          <p className="text-xs text-[#5C4F42] mb-4">认输后这盘棋立即结束，对方获胜。</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setConfirm(false)} className="classic-btn py-2.5">
              再想想
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirm(false);
                onResign();
              }}
              className="classic-btn is-danger py-2.5"
            >
              认输
            </button>
          </div>
        </ClassicSheet>
      )}
    </>
  );
}

/** The latest log line as a one-line status strip. */
export function ClassicLogLine({ log, names }: { log: string[]; names: string[] }) {
  const last = log[log.length - 1];
  if (!last) return null;
  return (
    <p className="classic-logline">
      <MarkedLog text={last} names={names.map((name) => ({ name }))} />
    </p>
  );
}

export function ClassicLogSheet({
  title,
  moves,
  log,
  names,
  onClose,
}: {
  title: string;
  moves: Array<{ n: number; text: string; side: 0 | 1 }>;
  log: string[];
  names: string[];
  onClose: () => void;
}) {
  const rows: Array<[typeof moves[number] | undefined, typeof moves[number] | undefined]> = [];
  for (let i = 0; i < moves.length; i += 2) rows.push([moves[i], moves[i + 1]]);
  return (
    <ClassicSheet title={title} onClose={onClose}>
      {rows.length > 0 ? (
        <ol className="grid grid-cols-[2.2rem_1fr_1fr] gap-x-2 gap-y-1 text-xs mb-4">
          {rows.map(([a, b], i) => (
            <li key={i} className="contents">
              <span className="text-right text-[#8C7E6F] tabular-nums">{i + 1}.</span>
              <span className="font-semibold text-[#2C241D]">{a?.text}</span>
              <span className="font-semibold text-[#2C241D]">{b?.text ?? ''}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-xs text-[#786B5D] mb-4">还没有走棋。</p>
      )}
      <h4 className="text-xs font-bold text-[#5C4F42] mb-1.5">对局记录</h4>
      <ul className="space-y-1 text-xs text-[#4A3F33]">
        {[...log].reverse().map((line, i) => (
          <li key={i} className="rounded-lg bg-[#F7F3EC] px-2.5 py-1.5 [overflow-wrap:anywhere]">
            <MarkedLog text={line} names={names.map((name) => ({ name }))} />
          </li>
        ))}
      </ul>
    </ClassicSheet>
  );
}
