import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Brush,
  Check,
  Clock,
  Eraser,
  EyeOff,
  Flag,
  Lightbulb,
  Medal,
  Pencil,
  Send,
  Star,
  Trash2,
  Undo2,
  Zap,
} from 'lucide-react';
import {
  DRAW_DRAWER_POINTS,
  DRAW_GUESS_MAX,
  DRAW_PALETTE,
  DRAW_SIZES,
  drawGuessPoints,
  type DrawMessage,
  type DrawPlayer,
  type DrawView,
  type RoomSeat,
} from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { ClassicSheet } from '../classic/ClassicParts';

export interface DrawTool {
  c: number;
  w: number;
  e: boolean;
}

const nameOf = (view: DrawView, seat: number) => view.players.find((p) => p.seatIndex === seat)?.nickname ?? '';

/** Seconds left, shown as a pill that turns red near the end. */
export function DrawTimer({ seconds, total, hurry }: { seconds: number; total: number; hurry: boolean }) {
  const urgent = hurry && seconds <= 10;
  const pct = total > 0 ? Math.max(0, Math.min(1, seconds / total)) : 0;
  return (
    <span className={`draw-timer ${urgent ? 'is-urgent' : ''}`} role="timer" aria-label={`还剩 ${seconds} 秒`}>
      <span className="draw-timer-ring" style={{ ['--pct' as string]: `${pct * 360}deg` }}>
        <Clock size={12} />
      </span>
      <b>{seconds}</b>
      <span className="text-[10px] font-semibold opacity-75">秒</span>
    </span>
  );
}

/** What this viewer knows about the word: the word itself, the hint, or nothing yet. */
export function DrawWordBar({ view, me }: { view: DrawView; me: number | null }) {
  const drawerName = nameOf(view, view.drawerSeat);
  const isDrawer = me !== null && me === view.drawerSeat;
  if (view.phase === 'choose') {
    return (
      <div className="draw-wordbar">
        <Pencil size={15} className="shrink-0 text-[#DB2777]" />
        <span className="[overflow-wrap:anywhere]">{isDrawer ? '挑一个你想画的词' : <><b>{drawerName}</b> 正在选词…</>}</span>
      </div>
    );
  }
  if (view.phase === 'reveal' || view.phase === 'finished') {
    const w = view.lastTurn?.word;
    return (
      <div className="draw-wordbar">
        <Lightbulb size={15} className="shrink-0 text-[#D97706]" />
        {view.lastTurn?.skipped ? (
          <span className="[overflow-wrap:anywhere]"><b>{nameOf(view, view.lastTurn.drawerSeat)}</b> 不在，这次跳过</span>
        ) : (
          <span>答案是 <b className="text-[#BE185D] text-[15px]">{w?.w}</b></span>
        )}
      </div>
    );
  }
  if (view.word) {
    const guessed = me !== null && view.guessedSeats.includes(me);
    return (
      <div className="draw-wordbar">
        {isDrawer ? <Brush size={15} className="shrink-0 text-[#DB2777]" /> : <Check size={15} className="shrink-0 text-emerald-600" />}
        <span>{isDrawer ? '你来画：' : '你猜对了：'}<b className="text-[#BE185D] text-[15px] tracking-wider">{view.word.w}</b></span>
        <span className="draw-chip">{view.word.c}</span>
        {guessed && <span className="text-[11px] font-semibold text-emerald-700">等其他人猜</span>}
      </div>
    );
  }
  return (
    <div className="draw-wordbar">
      <Pencil size={15} className="shrink-0 text-[#DB2777]" />
      {view.hint ? (
        <>
          <span className="draw-blanks" aria-label={`${view.hint.length} 个字`}>
            {Array.from({ length: view.hint.length }, (_, i) => <i key={i} />)}
          </span>
          <span className="text-[11px] font-semibold text-[#786B5D]">{view.hint.length} 个字</span>
          <span className="draw-chip">{view.hint.category}</span>
        </>
      ) : (
        <span className="[overflow-wrap:anywhere]">猜猜 <b>{drawerName}</b> 画的是什么</span>
      )}
    </div>
  );
}

/** Colours, sizes, eraser, undo, clear, end – for the one drawing. */
export function DrawTools({
  tool,
  setTool,
  canUndo,
  busy,
  onUndo,
  onClear,
  onEnd,
}: {
  tool: DrawTool;
  setTool: (t: DrawTool) => void;
  canUndo: boolean;
  busy: boolean;
  onUndo: () => void;
  onClear: () => void;
  onEnd: () => void;
}) {
  const [confirmEnd, setConfirmEnd] = useState(false);
  return (
    <div className="draw-tools">
      <div className="draw-swatches" role="radiogroup" aria-label="画笔颜色">
        {DRAW_PALETTE.map((hex, i) => (
          <button
            key={hex}
            type="button"
            role="radio"
            aria-checked={!tool.e && tool.c === i}
            aria-label={`颜色 ${i + 1}`}
            onClick={() => setTool({ ...tool, c: i, e: false })}
            className={`draw-swatch ${!tool.e && tool.c === i ? 'is-on' : ''}`}
            style={{ background: hex }}
          />
        ))}
      </div>
      <div className="draw-toolrow">
        <div className="draw-sizes" role="radiogroup" aria-label="粗细">
          {DRAW_SIZES.map((w, i) => (
            <button
              key={w}
              type="button"
              role="radio"
              aria-checked={tool.w === w}
              aria-label={['细', '中', '粗', '特粗'][i]}
              onClick={() => setTool({ ...tool, w })}
              className={`draw-size ${tool.w === w ? 'is-on' : ''}`}
            >
              <i style={{ width: 4 + i * 4, height: 4 + i * 4, background: tool.e ? '#B8AFA4' : DRAW_PALETTE[tool.c] }} />
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-pressed={tool.e}
          onClick={() => setTool({ ...tool, e: !tool.e })}
          className={`draw-tool ${tool.e ? 'is-on' : ''}`}
        >
          <Eraser size={16} />
          <span>橡皮</span>
        </button>
        <button type="button" disabled={!canUndo || busy} onClick={onUndo} className="draw-tool">
          <Undo2 size={16} />
          <span>撤销</span>
        </button>
        <button type="button" disabled={!canUndo || busy} onClick={onClear} className="draw-tool">
          <Trash2 size={16} />
          <span>清空</span>
        </button>
        {confirmEnd ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setConfirmEnd(false);
              onEnd();
            }}
            onBlur={() => setConfirmEnd(false)}
            className="draw-tool is-danger"
            autoFocus
          >
            <Flag size={16} />
            <span>确定结束</span>
          </button>
        ) : (
          <button type="button" disabled={busy} onClick={() => setConfirmEnd(true)} className="draw-tool">
            <Flag size={16} />
            <span>结束</span>
          </button>
        )}
      </div>
    </div>
  );
}

/** One player: same size for everyone, the full name, the score. Tap for details. */
function PlayerCard({ view, p, seat, me, onOpen }: { view: DrawView; p: DrawPlayer; seat?: RoomSeat; me: number | null; onOpen: () => void }) {
  const drawing = (view.phase === 'choose' || view.phase === 'draw') && p.seatIndex === view.drawerSeat;
  const order = view.guessedSeats.indexOf(p.seatIndex);
  const away = seat ? !seat.connected : false;
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`draw-player ${drawing ? 'is-drawing' : ''} ${order >= 0 ? 'is-right' : ''} ${away ? 'is-away' : ''}`}
      aria-label={`${p.nickname}，${p.score} 分，点开看详情`}
    >
      <span className="relative">
        <AvatarBadge seat={p.seatIndex} avatarId={p.avatarId} frameId={seat?.frameId} size="sm" className="!w-9 !h-9" />
        {drawing && (
          <span className="draw-player-badge bg-[#DB2777]" title="正在画">
            <Pencil size={10} />
          </span>
        )}
        {order >= 0 && (
          <span className="draw-player-badge bg-emerald-600" title="猜对了">
            <Check size={10} strokeWidth={3} />
          </span>
        )}
      </span>
      <span className="draw-player-name">
        {p.nickname}
        {p.seatIndex === me && <span className="text-[#9A5B13]">（我）</span>}
      </span>
      <span className="draw-player-score">
        <Star size={11} className="fill-current" />
        {p.score}
      </span>
    </button>
  );
}

export function DrawPlayers({ view, seats, me }: { view: DrawView; seats: RoomSeat[]; me: number | null }) {
  const [open, setOpen] = useState<number | null>(null);
  const rankOf = (seat: number) => 1 + view.players.filter((o) => o.score > (view.players.find((p) => p.seatIndex === seat)?.score ?? 0)).length;
  const p = open === null ? null : view.players.find((x) => x.seatIndex === open) ?? null;
  const seat = p ? seats.find((s) => s.seatIndex === p.seatIndex) : undefined;
  const order = p ? view.guessedSeats.indexOf(p.seatIndex) : -1;
  return (
    <>
      <div className="draw-players" aria-label="玩家">
        {view.players.map((pl) => (
          <PlayerCard
            key={pl.seatIndex}
            view={view}
            p={pl}
            seat={seats.find((s) => s.seatIndex === pl.seatIndex)}
            me={me}
            onOpen={() => setOpen(pl.seatIndex)}
          />
        ))}
      </div>
      {p && (
        <ClassicSheet title={p.nickname} onClose={() => setOpen(null)}>
          <div className="flex items-center gap-3 mb-3">
            <AvatarBadge avatarId={p.avatarId} frameId={seat?.frameId} size="lg" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#2C241D] [overflow-wrap:anywhere]">{p.nickname}</p>
              <p className="mt-0.5 text-[11px] text-[#786B5D]">
                Lv.{seat?.level ?? 1} · 第 {rankOf(p.seatIndex)} 名{seat && !seat.connected ? ' · 不在线' : ''}
              </p>
            </div>
          </div>
          <ul className="space-y-1.5">
            {(
              [
                [<Star key="s" size={15} className="text-amber-500 fill-amber-400" />, '总分', `${p.score} 分`],
                [<Check key="g" size={15} className="text-emerald-600" />, '猜对', `${p.guessed} 次`],
                [<Zap key="f" size={15} className="text-sky-600" />, '抢先猜对', `${p.firsts} 次`],
                [<Brush key="d" size={15} className="text-[#DB2777]" />, '画作被猜中', `${p.drawHits} 人次`],
                [
                  <Pencil key="n" size={15} className="text-[#786B5D]" />,
                  '这一次',
                  (view.phase === 'choose' || view.phase === 'draw') && p.seatIndex === view.drawerSeat
                    ? '正在画'
                    : order >= 0
                      ? `第 ${order + 1} 个猜对 +${drawGuessPoints(order)}`
                      : view.phase === 'draw'
                        ? '还在猜'
                        : '—',
                ],
              ] as Array<[ReactNode, string, string]>
            ).map(([icon, label, value]) => (
              <li key={label} className="flex items-center justify-between rounded-xl bg-[#F7F3EC] px-3 py-2 text-xs">
                <span className="flex items-center gap-2 font-semibold text-[#5C4F42]">
                  {icon}
                  {label}
                </span>
                <span className="font-bold text-[#2C241D]">{value}</span>
              </li>
            ))}
          </ul>
        </ClassicSheet>
      )}
    </>
  );
}

function MessageLine({ m, view, me }: { m: DrawMessage; view: DrawView; me: number | null }) {
  if (m.kind === 'system') return <li className="draw-msg is-system">{m.text}</li>;
  const who = m.seat === me ? '我' : nameOf(view, m.seat);
  if (m.kind === 'correct') {
    return (
      <li className="draw-msg is-correct">
        <Check size={13} strokeWidth={3} className="shrink-0 mt-[2px]" />
        <span className="min-w-0 [overflow-wrap:anywhere]">
          <b>{who}</b> 猜对了{m.text ? `：${m.text}` : ''}
          {m.points ? <span className="draw-gain">+{m.points}</span> : null}
        </span>
      </li>
    );
  }
  if (m.kind === 'close') {
    return (
      <li className="draw-msg">
        <span className="min-w-0 [overflow-wrap:anywhere]">
          <b>{who}</b>：{m.text}
          <span className="draw-close">接近了</span>
          {m.seat === me && !m.open && <span className="ml-1 text-[10px] text-[#8C7E6F]">（只有你看得到）</span>}
        </span>
      </li>
    );
  }
  if (m.kind === 'inner') {
    return (
      <li className="draw-msg is-inner">
        <EyeOff size={12} className="shrink-0 mt-[3px]" />
        <span className="min-w-0 [overflow-wrap:anywhere]">
          <b>{who}</b>：{m.text}
        </span>
      </li>
    );
  }
  return (
    <li className="draw-msg">
      <span className="min-w-0 [overflow-wrap:anywhere]">
        <b>{who}</b>：{m.text}
      </span>
    </li>
  );
}

/** Guesses and chat, newest at the bottom, with the input box. */
export function DrawFeed({ view, me, onSend }: { view: DrawView; me: number | null; onSend: (text: string) => Promise<boolean> }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);
  const last = view.messages[view.messages.length - 1]?.id ?? 0;
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [last]);

  const isDrawer = me !== null && me === view.drawerSeat;
  const guessed = me !== null && view.guessedSeats.includes(me);
  const locked = me === null || view.phase === 'finished' || (view.phase === 'draw' && isDrawer);
  const placeholder =
    me === null
      ? '观战中，只能看'
      : view.phase === 'finished'
        ? '这局结束了'
        : view.phase === 'draw'
          ? isDrawer
            ? '你在画，用画告诉大家'
            : guessed
              ? '和知道答案的人聊两句'
              : '输入你的答案'
          : '聊两句';

  const send = async () => {
    const t = text.trim();
    if (!t || sending || locked) return;
    setSending(true);
    const ok = await onSend(t);
    setSending(false);
    if (ok) setText('');
  };

  return (
    <div className="draw-feed">
      <ul ref={listRef} className="draw-msgs" aria-live="polite">
        {view.messages.map((m) => (
          <MessageLine key={m.id} m={m} view={view} me={me} />
        ))}
      </ul>
      <form
        className="draw-input"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <input
          value={text}
          maxLength={DRAW_GUESS_MAX}
          disabled={locked}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
          enterKeyHint="send"
          autoComplete="off"
          aria-label={placeholder}
        />
        <button type="submit" disabled={locked || sending || !text.trim()} aria-label="发送">
          <Send size={16} />
        </button>
      </form>
    </div>
  );
}

/** Over the paper while choosing: three words for the drawer, a note for everyone else. */
export function DrawChooseOverlay({ view, me, busy, onChoose }: { view: DrawView; me: number | null; busy: boolean; onChoose: (i: number) => void }) {
  const isDrawer = me !== null && me === view.drawerSeat;
  const drawer = view.players.find((p) => p.seatIndex === view.drawerSeat);
  return (
    <div className="draw-overlay">
      {isDrawer && view.choices.length > 0 ? (
        <div className="w-full max-w-[22rem] px-3">
          <p className="mb-2 text-center text-[13px] font-bold text-[#2C241D]">挑一个词来画</p>
          <div className="grid gap-2">
            {view.choices.map((c, i) => (
              <button key={c.w} type="button" disabled={busy} onClick={() => onChoose(i)} className="draw-choice">
                <span className="text-[17px] font-extrabold tracking-wider">{c.w}</span>
                <span className="draw-chip">{c.c}</span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-center text-[11px] text-[#786B5D]">到时间还没选，就随机挑一个</p>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 px-4 text-center">
          {drawer && <AvatarBadge avatarId={drawer.avatarId} size="lg" />}
          <p className="text-[13px] font-bold text-[#2C241D] [overflow-wrap:anywhere]">
            {drawer?.nickname} 正在选词…
          </p>
          <p className="text-[11px] text-[#786B5D]">第 {view.round} / {view.config.rounds} 轮</p>
        </div>
      )}
    </div>
  );
}

/** Over the paper after a drawing: the answer and who scored. */
export function DrawRevealOverlay({ view, seats }: { view: DrawView; seats: RoomSeat[] }) {
  const t = view.lastTurn;
  if (!t) return null;
  const pl = (seat: number) => view.players.find((p) => p.seatIndex === seat);
  return (
    <div className="draw-overlay is-soft">
      <div className="draw-reveal">
        {t.skipped ? (
          <p className="text-[13px] font-bold text-[#2C241D] [overflow-wrap:anywhere]">{pl(t.drawerSeat)?.nickname} 不在线，这次跳过</p>
        ) : (
          <>
            <p className="text-[11px] font-semibold text-[#786B5D]">答案</p>
            <p className="text-2xl font-extrabold tracking-widest text-[#BE185D]">{t.word.w}</p>
            <span className="draw-chip mt-1">{t.word.c}</span>
            {t.gains.length === 0 ? (
              <p className="mt-2 text-xs font-semibold text-[#786B5D]">这次没有人猜对</p>
            ) : (
              <ul className="mt-2 w-full space-y-1">
                {t.gains.map((g, i) => {
                  const p = pl(g.seat);
                  const isDrawer = g.seat === t.drawerSeat;
                  return (
                    <li key={g.seat} className="flex items-center gap-2 rounded-xl bg-white/80 px-2 py-1 text-xs">
                      {p && <AvatarBadge avatarId={p.avatarId} frameId={seats.find((s) => s.seatIndex === g.seat)?.frameId} size="sm" className="!w-6 !h-6" />}
                      <span className="min-w-0 flex-1 text-left font-semibold text-[#2C241D] [overflow-wrap:anywhere]">{p?.nickname}</span>
                      <span className="shrink-0 text-[10px] text-[#786B5D]">
                        {isDrawer ? <><Brush size={11} className="inline -mt-0.5" /> 画手 · {t.guessedCount}×{DRAW_DRAWER_POINTS}</> : i === 0 ? <><Medal size={11} className="inline -mt-0.5" /> 最快</> : `第 ${i + 1}`}
                      </span>
                      <span className="draw-gain">+{g.points}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function DrawRulesSheet({ onClose }: { onClose: () => void }) {
  const rows: Array<[ReactNode, string]> = [
    [<Pencil key="1" size={15} className="text-[#DB2777]" />, '每轮每人轮流画一次。画的人从 3 个词里挑 1 个，15 秒内不选就随机挑。'],
    [<Send key="2" size={15} className="text-sky-600" />, '其他人在下面的输入框里猜。猜错的话全桌都看得到；猜对的话，别人只看到「某某猜对了」。'],
    [<Star key="3" size={15} className="text-amber-500" />, '猜对按先后得分：第一个 10 分，然后 8、7、6、5，之后每人 4 分。画的人每有一个人猜对得 3 分。'],
    [<Lightbulb key="4" size={15} className="text-amber-600" />, '时间过半会提示字数和类别。差一个字会提示你「接近了」。'],
    [<Flag key="5" size={15} className="text-[#786B5D]" />, '大家都猜对、时间到，或者画的人点「结束」，这一次就结束，公布答案。'],
  ];
  return (
    <ClassicSheet title="你画我猜怎么玩" onClose={onClose}>
      <ul className="space-y-2">
        {rows.map(([icon, text], i) => (
          <li key={i} className="flex gap-2.5 rounded-xl bg-[#F7F3EC] px-3 py-2 text-xs leading-relaxed text-[#4A3F35]">
            <span className="shrink-0 mt-0.5">{icon}</span>
            <span>{text}</span>
          </li>
        ))}
      </ul>
    </ClassicSheet>
  );
}
