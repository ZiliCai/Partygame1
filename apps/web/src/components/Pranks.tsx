import { createContext, useContext, useEffect, useState } from 'react';
import { ChevronLeft, X } from 'lucide-react';
import {
  PENNANT_LINES,
  getGrowthItem,
  type GrowthItemId,
  type PrankBroadcast,
  type PrankItemId,
  type PrankMark,
  type RoomState,
} from '@partygame/shared';
import { ItemIcon } from './GrowthArt';
import { AiMark } from './AiMark';
import './Pranks.css';

// ── Local "don't show me what is thrown at me" switch ─────────────────────────────────

const QUIET_KEY = 'pg:prank-quiet';

export function isPrankQuiet(): boolean {
  try {
    return localStorage.getItem(QUIET_KEY) === '1';
  } catch {
    return false;
  }
}

function setPrankQuiet(on: boolean) {
  try {
    if (on) localStorage.setItem(QUIET_KEY, '1');
    else localStorage.removeItem(QUIET_KEY);
  } catch {
    /* private mode: the switch just does not stick */
  }
}

// ── What the room page hands down ─────────────────────────────────────────────────────

export interface PrankApi {
  room: RoomState;
  meId: string | null;
  items: Partial<Record<string, number>>;
  prank: (item: PrankItemId, target: number, opts?: { line?: string; free?: boolean }) => Promise<void>;
  /** Present after the match for a seated player who has not thrown confetti yet. */
  confetti?: () => Promise<void>;
  /** Short message, e.g. why a throw was refused. */
  notify: (msg: string) => void;
}

export const PrankContext = createContext<PrankApi | null>(null);

export function usePranks(): PrankApi | null {
  return useContext(PrankContext);
}

/** The seat of the viewer, if they play in this room. */
function mySeat(api: PrankApi) {
  return api.room.seats.find((s) => !s.isBot && s.userId === api.meId);
}

/** Whether the viewer can prank right now (seated, match running or just finished). */
export function canPrank(api: PrankApi | null): boolean {
  return !!api && !!mySeat(api) && (api.room.status === 'playing' || api.room.status === 'finished');
}

// ── Texts ─────────────────────────────────────────────────────────────────────────────

const BACK_LABEL: Record<PrankItemId, string> = { champagne: '塞回去', pot: '甩回去', pennant: '收下了', tomato: '扔回去' };
const TARGET_TITLE: Record<PrankItemId, string> = {
  champagne: '给谁开香槟？',
  pot: '锅甩给谁？',
  pennant: '锦旗送给谁？',
  tomato: '番茄扔给谁？',
};

export function prankText(p: PrankBroadcast): string {
  const self = p.fromSeat === p.toSeat;
  if (p.back) {
    if (p.item === 'champagne') return `${p.fromName} 把瓶塞塞回给了 ${p.toName}`;
    if (p.item === 'pot') return `${p.fromName} 把锅甩回给了 ${p.toName}`;
    return `${p.fromName} 把番茄扔回给了 ${p.toName}`;
  }
  switch (p.item) {
    case 'champagne':
      return self ? `${p.fromName} 提前开了香槟` : `${p.fromName} 给 ${p.toName} 开了香槟`;
    case 'pot':
      return `${p.fromName} 把锅甩给了 ${p.toName}`;
    case 'pennant':
      return self ? `${p.fromName} 给自己送了一面锦旗` : `${p.fromName} 给 ${p.toName} 送了一面锦旗`;
    case 'tomato':
      return `${p.fromName} 朝 ${p.toName} 扔了一颗番茄`;
  }
}

// ── Marks beside names ────────────────────────────────────────────────────────────────

/** Small icons for the marks one player carries: a tomato count, at most three kinds. */
export function MarkIcons({ marks, size = 16, className = '' }: { marks: PrankMark[] | undefined; size?: number; className?: string }) {
  if (!marks || marks.length === 0) return null;
  const kinds: PrankItemId[] = [];
  for (const m of marks) if (!kinds.includes(m.item)) kinds.push(m.item);
  const tomatoes = marks.filter((m) => m.item === 'tomato').length;
  const lines = marks
    .filter((m) => m.item === 'pennant')
    .map((m) => PENNANT_LINES.find((l) => l.id === m.line)?.text)
    .filter(Boolean);
  const title = kinds
    .map((k) => (k === 'tomato' && tomatoes > 1 ? `番茄 ×${tomatoes}` : k === 'pennant' && lines.length ? `锦旗「${lines.join('」「')}」` : getGrowthItem(k)?.name))
    .join('、');
  return (
    <span className={`inline-flex items-center gap-0.5 align-middle ${className}`} title={title} aria-label={title}>
      {kinds.slice(0, 3).map((k) => (
        <span key={k} className="inline-flex items-center">
          <ItemIcon id={k} size={size} />
          {k === 'tomato' && tomatoes > 1 && <span className="text-[10px] font-extrabold text-[#C2410C] tabular-nums -ml-0.5">×{tomatoes}</span>}
        </span>
      ))}
      {kinds.length > 3 && <span className="text-[10px] font-bold text-[#786B5D]">+{kinds.length - 3}</span>}
    </span>
  );
}

/** Under the top bar during and after a match: who is carrying what. Hidden while nobody has a mark. */
export function PrankMarksBar({ room }: { room: RoomState }) {
  if (room.status === 'waiting') return null;
  const marked = room.seats.filter((s) => (room.marks?.[s.userId]?.length ?? 0) > 0);
  if (marked.length === 0) return null;
  return (
    <div className="prank-marks-bar mb-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
      {marked.map((s) => (
        <span
          key={s.userId}
          className="shrink-0 inline-flex items-center gap-1 rounded-full border border-[#E7DFD1] bg-[#FFFDF9]/95 pl-2 pr-1.5 py-0.5 text-[11px] font-semibold text-[#2C241D]"
        >
          <span className="whitespace-nowrap">{s.nickname}</span>
          <MarkIcons marks={room.marks?.[s.userId]} size={16} />
        </span>
      ))}
    </div>
  );
}

// ── Picking a card, a target and (for the pennant) a line ─────────────────────────────

type Choice = { kind: 'card'; item: PrankItemId; free: boolean } | { kind: 'confetti' };

/** Panel content: pick what to throw, at whom. Used in the phrase menu and the after-match bar. */
export function PrankPicker({ onDone }: { onDone: () => void }) {
  const api = usePranks();
  const [choice, setChoice] = useState<Choice | null>(null);
  const [target, setTarget] = useState<number | null>(null);
  const [quiet, setQuiet] = useState(isPrankQuiet());
  const [busy, setBusy] = useState(false);
  if (!api) return null;
  const onError = api.notify;
  const me = mySeat(api);
  if (!me) return <p className="px-2 py-3 text-xs text-[#786B5D]">观战时不能整活。</p>;
  const playing = api.room.status === 'playing';
  const freeUsed = (api.room.freeTomatoBy ?? []).includes(me.userId);

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
      onDone();
    } catch (err) {
      onError(err instanceof Error ? err.message : '没扔出去，再试一次');
    } finally {
      setBusy(false);
    }
  };

  if (choice?.kind === 'card' && choice.item === 'pennant' && target !== null) {
    return (
      <div>
        <PickerHead title="锦旗上写什么？" onBack={() => setTarget(null)} />
        <div className="grid grid-cols-2 gap-1.5">
          {PENNANT_LINES.map((l) => (
            <button
              key={l.id}
              type="button"
              disabled={busy}
              onClick={() => void run(() => api.prank('pennant', target, { line: l.id }))}
              className="rounded-xl bg-[#B91C1C] px-2 py-2.5 text-sm font-extrabold tracking-wider text-[#FDE68A] active:scale-95 transition disabled:opacity-60"
            >
              {l.text}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (choice?.kind === 'card') {
    const { item, free } = choice;
    const selfOk = item === 'champagne' || item === 'pennant';
    const seats = api.room.seats.filter((s) => selfOk || s.seatIndex !== me.seatIndex);
    return (
      <div>
        <PickerHead title={TARGET_TITLE[item]} onBack={() => setChoice(null)} />
        <div className="grid grid-cols-2 gap-1.5 max-h-60 overflow-y-auto">
          {seats.map((s) => {
            const marks = api.room.marks?.[s.userId];
            const hasPot = item === 'pot' && !free && marks?.some((m) => m.item === 'pot');
            return (
              <button
                key={s.seatIndex}
                type="button"
                disabled={busy || hasPot}
                onClick={() => {
                  if (item === 'pennant') setTarget(s.seatIndex);
                  else void run(() => api.prank(item, s.seatIndex, { free }));
                }}
                className="flex flex-col items-start gap-0.5 rounded-xl bg-[#F7F3EC] hover:bg-[#FEF3C7] px-2.5 py-2 text-left text-xs font-semibold text-[#2C241D] active:scale-95 transition disabled:opacity-45"
              >
                <span className="[overflow-wrap:anywhere] leading-tight">
                  {s.seatIndex === me.seatIndex ? '自己' : s.nickname}
                  {s.isBot && <AiMark size={12} className="ml-0.5" />}
                </span>
                {hasPot ? (
                  <span className="text-[10px] font-medium text-[#8C7E6F]">已经背着锅了</span>
                ) : (
                  <MarkIcons marks={marks} size={14} />
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const cards: PrankItemId[] = playing ? ['champagne', 'pot', 'tomato'] : ['pennant', 'pot', 'tomato'];
  return (
    <div>
      <div className="grid grid-cols-3 gap-1.5">
        {!freeUsed && (
          <Tile id="tomato" label="免费番茄" badge="免费" onClick={() => setChoice({ kind: 'card', item: 'tomato', free: true })} />
        )}
        {!playing && api.confetti && (
          <Tile
            id="confetti"
            label="放彩带"
            badge={`×${api.items.confetti ?? 0}`}
            empty={(api.items.confetti ?? 0) <= 0}
            onClick={() => void run(api.confetti!)}
          />
        )}
        {cards.map((id) => {
          const n = api.items[id] ?? 0;
          return (
            <Tile
              key={id}
              id={id}
              label={getGrowthItem(id)!.name}
              badge={`×${n}`}
              empty={n <= 0}
              onClick={() => (n > 0 ? setChoice({ kind: 'card', item: id, free: false }) : onError(`没有${getGrowthItem(id)!.name}了，升级会发`))}
            />
          );
        })}
      </div>
      <label className="mt-2 flex items-center gap-1.5 px-1 text-[11px] text-[#786B5D] select-none">
        <input
          type="checkbox"
          checked={quiet}
          onChange={(e) => {
            setQuiet(e.target.checked);
            setPrankQuiet(e.target.checked);
          }}
          className="accent-[#D97706]"
        />
        不看别人扔给我的动画
      </label>
    </div>
  );
}

function PickerHead({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="flex items-center gap-1 pb-1.5">
      <button type="button" onClick={onBack} aria-label="返回" className="grid size-7 place-items-center rounded-lg text-[#786B5D] hover:bg-[#F3EDE3]">
        <ChevronLeft className="w-4 h-4" />
      </button>
      <span className="text-xs font-bold text-[#2C241D]">{title}</span>
    </div>
  );
}

function Tile({ id, label, badge, empty = false, onClick }: { id: GrowthItemId; label: string; badge: string; empty?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex flex-col items-center gap-0.5 rounded-xl bg-[#F7F3EC] hover:bg-[#FEF3C7] px-1 pt-2 pb-1.5 active:scale-95 transition ${empty ? 'opacity-50' : ''}`}
    >
      <ItemIcon id={id} size={32} className={empty ? 'grayscale' : ''} />
      <span className="text-[11px] font-semibold leading-tight text-[#2C241D]">{label}</span>
      <span
        className={`absolute right-1 top-1 rounded-full px-1 text-[9px] font-extrabold leading-[14px] tabular-nums ${
          badge === '免费' ? 'bg-emerald-600 text-white' : empty ? 'bg-[#E9E1D3] text-[#8C7E6F]' : 'bg-[#2C241D] text-[#FDE68A]'
        }`}
      >
        {badge}
      </span>
    </button>
  );
}

// ── After the match: one button at the top for confetti and pranks ─────────────────────

/**
 * After the match: the way in to confetti and pranks. `header` is a small button for the top bar;
 * `wide` is a full-width button for the settlement sheet.
 */
export function ClosingButton({ variant }: { variant: 'header' | 'wide' }) {
  const api = usePranks();
  const [open, setOpen] = useState(false);
  if (!api || api.room.status !== 'finished' || !mySeat(api)) return null;
  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex shrink-0 items-center gap-1 rounded-xl border border-[#F5C77A] bg-[#FFF8E6] py-1 pl-1.5 pr-2.5 text-xs font-bold text-[#8A5A16] active:scale-95 transition"
        >
          <ItemIcon id="tomato" size={20} />
          <span>整活</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mb-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#E0A100]/70 bg-[#FFF8E6] py-2 text-xs font-bold text-[#8A5A16] active:scale-95 transition"
        >
          <ItemIcon id="pennant" size={22} />
          <ItemIcon id="tomato" size={22} />
          <span>整活：送锦旗、甩锅、扔番茄、放彩带</span>
        </button>
      )}
      {open && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center bg-black/30 pt-14 px-4" onClick={() => setOpen(false)}>
          <div
            className="relative w-full max-w-[300px] rounded-2xl border border-[#E7DFD1] bg-[#FFFDF9] p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2">
              <span className="text-xs font-bold text-[#2C241D]">这局打完了，整点活</span>
              <button type="button" aria-label="关闭" onClick={() => setOpen(false)} className="grid size-7 place-items-center rounded-full bg-[#F3EDE3] text-[#786B5D]">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <PrankPicker onDone={() => setOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}

// ── The flights everyone sees ─────────────────────────────────────────────────────────

/** Short scenes near the top of the screen. Taps pass through; nothing covers the board for long. */
export function PrankOverlay({ pranks, mySeatIndex }: { pranks: PrankBroadcast[]; mySeatIndex: number | null }) {
  if (pranks.length === 0) return null;
  return (
    <div className="pointer-events-none fixed left-1/2 top-[76px] z-[56] flex w-[min(92vw,340px)] -translate-x-1/2 flex-col items-center gap-2">
      {pranks.map((p) => (
        <PrankScene key={p.id} p={p} quiet={isPrankQuiet() && !p.back && p.toSeat === mySeatIndex} />
      ))}
    </div>
  );
}

function PrankScene({ p, quiet }: { p: PrankBroadcast; quiet: boolean }) {
  const text = prankText(p);
  if (quiet) {
    return <div className="prank-life rounded-full bg-[#2C241D]/85 px-3 py-1 text-[11px] font-medium text-amber-100 [overflow-wrap:anywhere]">{text}</div>;
  }
  if (p.item === 'pennant') {
    return (
      <div className="prank-life prank-pennant flex flex-col items-center">
        <div className="prank-pennant-cloth">
          <span className="prank-pennant-to [overflow-wrap:anywhere]">赠 {p.toName}</span>
          <span className="prank-pennant-line">{p.line}</span>
          <span className="prank-pennant-from [overflow-wrap:anywhere]">{p.fromName} 敬赠</span>
        </div>
        <div className="prank-pennant-tassels" />
      </div>
    );
  }
  const self = p.fromSeat === p.toSeat;
  return (
    <div className="prank-life w-full rounded-2xl bg-[#2C241D]/92 px-3 pt-2 pb-1.5 shadow-lg">
      <div className={`prank-lane relative flex h-10 items-center ${self ? 'justify-center' : 'justify-between'}`}>
        {!self && <span className="prank-name">{p.fromName}</span>}
        <span className={`prank-name prank-target prank-hit-${p.item}`}>{p.toName}</span>
        <span className={`prank-flyer prank-fly-${p.item} ${self ? 'is-self' : ''}`}>
          <ItemIcon id={p.item} size={30} />
        </span>
        <span className={`prank-impact prank-impact-${p.item} ${self ? 'is-self' : ''}`} />
      </div>
      <p className="mt-0.5 text-center text-[11px] font-medium text-amber-100 [overflow-wrap:anywhere]">
        {text}
        {p.free && <span className="ml-1 text-amber-300/70">（免费的）</span>}
      </p>
    </div>
  );
}

// ── Throwing it back ──────────────────────────────────────────────────────────────────

/** For the player who was hit: a small pill to throw it back, free, for a few seconds. */
export function PrankBackPill({ p, onBack, onClose }: { p: PrankBroadcast; onBack: () => void; onClose: () => void }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, Math.ceil(((p.backUntil ?? 0) - now) / 1000));
  useEffect(() => {
    if (left <= 0) onClose();
  }, [left, onClose]);
  return (
    <div className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-[#F5C77A] bg-[#FFFDF9] py-1 pl-2 pr-1 shadow-lg">
      <ItemIcon id={p.item} size={20} />
      <span className="whitespace-nowrap text-[11px] font-semibold text-[#2C241D]">{p.fromName}</span>
      <button
        type="button"
        onClick={onBack}
        className="rounded-full bg-[#D97706] px-2.5 py-1 text-[11px] font-bold text-white active:scale-95 transition"
      >
        {BACK_LABEL[p.item]} {left}s
      </button>
      <button type="button" aria-label="算了" onClick={onClose} className="grid size-6 place-items-center rounded-full text-[#A89A88]">
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
