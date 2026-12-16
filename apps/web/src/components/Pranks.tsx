import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Mic, Pause, Play, ShoppingBag, X } from 'lucide-react';
import {
  GROWTH_ITEMS,
  PENNANT_LINES,
  getGrowthItem,
  itemArt,
  prankUsableWhen,
  VOICE_PACKS,isSupporter,
  voiceClipUrl,
  type PrankBroadcast,
  type PrankItemId,
  type RoomState,
} from '@partygame/shared';
import { useAuth } from '../context/AuthContext';
import { sound } from '../lib/sound';
import { ItemIcon } from './GrowthArt';
import './Pranks.css';

/*
 * Throwing things at people. During or after a match, tapping another player's avatar (any element
 * with data-seat-avatar) opens a small menu next to it; each tap there throws one thing. Everyone
 * sees it fly from the thrower's avatar to the target's and land there. Taps on a player that are a
 * move in the game (marked data-game-pick) are left alone.
 */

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
  prank: (item: PrankItemId, target: number, opts?: { line?: string; free?: boolean }) => Promise<void>;
  notify: (msg: string) => void;
  card?:(id:string)=>void;
}

export const PrankContext = createContext<PrankApi | null>(null);

function mySeatOf(room: RoomState, meId: string | null) {
  return room.seats.find((s) => !s.isBot && s.userId === meId);
}

// ── Finding avatars on screen ─────────────────────────────────────────────────────────

/** The on-screen element for a seat: the one actually visible on top, else the biggest one. */
function seatElement(seat: number): HTMLElement | null {
  const all = Array.from(document.querySelectorAll<HTMLElement>(`[data-seat-avatar="${seat}"]`));
  let best: HTMLElement | null = null;
  let bestArea = 0;
  for (const el of all) {
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
    const cx = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2));
    const cy = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
    const hit = document.elementFromPoint(cx, cy);
    if (hit && (hit === el || el.contains(hit) || hit.contains(el))) return el;
    if (r.width * r.height > bestArea) {
      best = el;
      bestArea = r.width * r.height;
    }
  }
  return best;
}

interface Spot {
  x: number;
  y: number;
  /** Diameter of the avatar (or a stand-in size). */
  d: number;
}

function spotOf(el: HTMLElement | null, fallback: 'top' | 'bottom'): Spot {
  if (el) {
    const r = el.getBoundingClientRect();
    // Small avatars (24px in some games) still get a splat big enough to enjoy.
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, d: Math.max(42, Math.min(72, Math.min(r.width, r.height))) };
  }
  return { x: innerWidth / 2, y: fallback === 'top' ? 120 : innerHeight - 120, d: 48 };
}

// ── Tap an avatar → the throw menu ────────────────────────────────────────────────────

interface MenuState {
  seat: number;
  name: string;
  rect: { left: number; top: number; bottom: number; width: number };
}

/** Listens for taps on avatars and shows the throw menu. Rendered once by the room page. */
export function ThrowTaps({ openShop }: { openShop: () => void }) {
  const api = useContext(PrankContext);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const apiRef = useRef(api);
  apiRef.current = api;

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const cur = apiRef.current;
      if (!cur) return;
      const target = e.target as Element | null;
      const el = target?.closest?.<HTMLElement>('[data-seat-avatar]');
      if (!el || el.closest('[data-game-pick]') || el.closest('.throw-menu')) return;
      const seat = Number(el.dataset.seatAvatar);
      const me = mySeatOf(cur.room, cur.meId);
      const who = cur.room.seats.find((s) => s.seatIndex === seat);
      if (!me || !who || seat === me.seatIndex) return;
      if (cur.room.status !== 'playing' && cur.room.status !== 'finished') return;
      e.preventDefault();
      e.stopPropagation();
      sound.unlock();
      const r = el.getBoundingClientRect();
      setMenu({ seat, name: who.nickname, rect: { left: r.left, top: r.top, bottom: r.bottom, width: r.width } });
    };
    // Capture phase: runs before the game's own handler on the same element, which then never fires.
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  // Back in the waiting room: nothing to throw at.
  const status = api?.room.status;
  useEffect(() => {
    if (status === 'waiting') setMenu(null);
  }, [status]);

  if (!api || !menu) return null;
  return <ThrowMenu menu={menu} onClose={() => setMenu(null)} openShop={openShop} />;
}

function ThrowMenu({ menu, onClose, openShop }: { menu: MenuState; onClose: () => void; openShop: () => void }) {
  const api = useContext(PrankContext)!;
  const { user } = useAuth();
  const [pennant, setPennant] = useState(false);
  const [quiet, setQuiet] = useState(isPrankQuiet());
  const me = mySeatOf(api.room, api.meId);
  const items = user?.items ?? {};
  const status = api.room.status;
  const freeLeft = !!me && !(api.room.freeTomatoBy ?? []).includes(me.userId);
  const usable = GROWTH_ITEMS.filter(
    (it) => it.id !== 'treat' && prankUsableWhen(it.id as PrankItemId, status) && (items[it.id] ?? 0) > 0,
  ).map((it) => it.id as PrankItemId);

  const W = 248;
  const below = menu.rect.bottom + 8 + 190 < innerHeight;
  const left = Math.max(8, Math.min(innerWidth - W - 8, menu.rect.left + menu.rect.width / 2 - W / 2));
  const style = below ? { left, top: menu.rect.bottom + 8, width: W } : { left, bottom: innerHeight - menu.rect.top + 8, width: W };

  const fire = (item: PrankItemId, opts?: { line?: string; free?: boolean }) => {
    api.prank(item, menu.seat, opts).catch((err: unknown) => api.notify(err instanceof Error ? err.message : '没扔出去'));
  };

  return (
    <>
      <div className="fixed inset-0 z-[68]" onClick={onClose} />
      <div className="throw-menu fixed z-[69] rounded-2xl border border-[#E7DFD1] bg-[#FFFDF9] p-2 shadow-2xl" style={style}>
        <div className="flex items-center justify-between gap-2 px-1 pb-1.5">
          <span className="text-xs font-bold text-[#2C241D] [overflow-wrap:anywhere]">{menu.name}</span>
          <button type="button" aria-label="关闭" onClick={onClose} className="grid size-6 shrink-0 place-items-center rounded-full bg-[#F3EDE3] text-[#786B5D]">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <button className="mb-1 w-full rounded-lg bg-[#e7efe6] py-2 text-xs font-bold text-[#174a39]" onClick={()=>{onClose();const seat=api.room.seats.find(s=>s.seatIndex===menu.seat);if(seat)api.card?.(seat.userId);}}>桌友名片 · 戳一戳</button>
        {pennant ? (
          <div className="grid grid-cols-2 gap-1.5">
            {PENNANT_LINES.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => {
                  fire('pennant', { line: l.id });
                  setPennant(false);
                }}
                className="rounded-xl bg-[#B91C1C] px-2 py-2 text-sm font-extrabold tracking-wider text-[#FDE68A] active:scale-95 transition"
              >
                {l.text}
              </button>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-1">
            {freeLeft && prankUsableWhen('tomato', status) && (
              <ThrowTile id="tomato" badge="免费" onClick={() => fire('tomato', { free: true })} />
            )}
            {usable.map((id) => (
              <ThrowTile key={id} id={id} badge={`${items[id]}`} onClick={() => (id === 'pennant' ? setPennant(true) : fire(id))} />
            ))}
            <button
              type="button"
              onClick={() => {
                onClose();
                openShop();
              }}
              className="flex flex-col items-center justify-center gap-0.5 rounded-xl bg-[#F7F3EC] py-1.5 text-[10px] font-semibold text-[#8A5A16] active:scale-95 transition"
            >
              <ShoppingBag className="h-6 w-6 text-[#D97706]" />
              商店
            </button>
          </div>
        )}
        <label className="mt-1.5 flex items-center gap-1.5 px-1 text-[10px] text-[#8C7E6F] select-none">
          <input
            type="checkbox"
            checked={quiet}
            onChange={(e) => {
              setQuiet(e.target.checked);
              setPrankQuiet(e.target.checked);
            }}
            className="accent-[#D97706]"
          />
          别人扔我时不显示动画
        </label>
      </div>
    </>
  );
}

function ThrowTile({ id, badge, onClick }: { id: PrankItemId; badge: string; onClick: () => void }) {
  const [pressed, setPressed] = useState(0);
  return (
    <button
      type="button"
      onClick={() => {
        setPressed((n) => n + 1);
        onClick();
      }}
      className="relative flex flex-col items-center rounded-xl bg-[#F7F3EC] pt-1.5 pb-1 active:scale-90 transition"
      aria-label={`扔${getGrowthItem(id)?.name}`}
    >
      <span key={pressed} className={pressed ? 'throw-tile-kick' : ''}>
        <ItemIcon id={id} size={32} />
      </span>
      <span className="text-[10px] font-semibold leading-tight text-[#574C41]">{getGrowthItem(id)?.name}</span>
      <span
        className={`absolute right-0.5 top-0.5 rounded-full px-1 text-[9px] font-extrabold leading-[14px] tabular-nums ${
          badge === '免费' ? 'bg-emerald-600 text-white' : 'bg-[#2C241D] text-[#FDE68A]'
        }`}
      >
        {badge}
      </span>
    </button>
  );
}

// ── The flights everyone sees ─────────────────────────────────────────────────────────

function iconSrc(id: PrankItemId): { src: string; srcset?: string } {
  const src = itemArt(id, 'icon');
  return src.startsWith('/assets/throw/') ? { src, srcset: `${src} 1x, ${src.replace('.webp', '@2x.webp')} 2x` } : { src };
}
const THROW = (name: string) => ({ src: `/assets/throw/${name}.webp`, srcset: `/assets/throw/${name}.webp 1x, /assets/throw/${name}@2x.webp 2x` });

/** Builds a positioned image inside `root`, centred on (x, y). */
function place(root: HTMLElement, src: { src: string; srcset?: string }, x: number, y: number, w: number, h = w, cls = ''): HTMLImageElement {
  const img = document.createElement('img');
  img.src = src.src;
  if (src.srcset) img.srcset = src.srcset;
  img.alt = '';
  img.draggable = false;
  img.className = `throw-sprite ${cls}`;
  Object.assign(img.style, { left: `${x - w / 2}px`, top: `${y - h / 2}px`, width: `${w}px`, height: `${h}px` });
  root.appendChild(img);
  return img;
}

function div(root: HTMLElement, cls: string, x: number, y: number, w: number, h = w): HTMLDivElement {
  const el = document.createElement('div');
  el.className = `throw-sprite ${cls}`;
  Object.assign(el.style, { left: `${x - w / 2}px`, top: `${y - h / 2}px`, width: `${w}px`, height: `${h}px` });
  root.appendChild(el);
  return el;
}

const SPIN: Record<PrankItemId, number> = { tomato: 540, egg: 360, slipper: 900, flower: 160, champagne: 300, pot: -420, pennant: 0, confetti: 0 };
const FLIGHT_MS = 560;

/** Makes the target avatar flinch, on top of whatever transform it already has. */
function flinch(el: HTMLElement | null, strength: number) {
  if (!el?.animate) return;
  try {
    el.animate(
      [
        { transform: 'translate(0, 0)' },
        { transform: `translate(${-strength}px, ${strength * 0.4}px) rotate(-4deg)` },
        { transform: `translate(${strength * 0.7}px, 0) rotate(3deg)` },
        { transform: `translate(${-strength * 0.3}px, 0)` },
        { transform: 'translate(0, 0)' },
      ],
      { duration: 320, easing: 'ease-out', composite: 'add' },
    );
  } catch {
    /* composite not supported: skip the flinch */
  }
}

/** What happens where it lands. Returns how long the scene lasts (ms). */
function impact(root: HTMLElement, p: PrankBroadcast, to: Spot, toEl: HTMLElement | null): number {
  const { x, y, d } = to;
  switch (p.item) {
    case 'tomato':
    case 'egg': {
      const tomato = p.item === 'tomato';
      if (tomato) {
        const burst = place(root, THROW('burst-tomato'), x, y, d * 2);
        burst.animate([{ transform: 'scale(0.3)', opacity: 1 }, { transform: 'scale(1.2)', opacity: 0 }], { duration: 420, easing: 'ease-out', fill: 'forwards' });
      } else {
        for (let k = 0; k < 4; k++) {
          const shard = div(root, 'throw-shell', x, y, d * 0.18, d * 0.12);
          const a = (k / 4) * Math.PI * 2 + 0.6;
          shard.animate(
            [
              { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
              { transform: `translate(${Math.cos(a) * d * 0.9}px, ${Math.sin(a) * d * 0.6 + d * 0.5}px) rotate(${200 + k * 60}deg)`, opacity: 0 },
            ],
            { duration: 700, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'forwards' },
          );
        }
      }
      const splat = place(root, THROW(tomato ? 'splat-tomato' : 'splat-egg'), x, y, d * 1.7);
      splat.animate(
        [
          { transform: 'scale(0.35, 0.2)', opacity: 0.9, offset: 0 },
          { transform: 'scale(1.18, 1.05)', opacity: 1, offset: 0.06 },
          { transform: 'scale(1, 1)', opacity: 1, offset: 0.12 },
          { transform: 'scale(1, 1.04) translateY(2%)', opacity: 1, offset: 0.78 },
          { transform: 'scale(0.98, 1.08) translateY(6%)', opacity: 0, offset: 1 },
        ],
        { duration: 3300, easing: 'ease-out', fill: 'forwards' },
      );
      if (tomato) {
        [-0.2, 0.14, 0.32].forEach((dx, k) => {
          const drip = place(root, THROW('drip-tomato'), x + dx * d, y + d * 0.32, d * 0.2, d * 0.4);
          drip.animate(
            [
              { transform: 'translateY(0) scaleY(0.4)', opacity: 0 },
              { transform: `translateY(${d * 0.1}px) scaleY(0.9)`, opacity: 1, offset: 0.15 },
              { transform: `translateY(${d * (0.5 + k * 0.12)}px) scaleY(1.25)`, opacity: 0.9, offset: 0.8 },
              { transform: `translateY(${d * (0.62 + k * 0.12)}px) scaleY(1.3)`, opacity: 0 },
            ],
            { duration: 2600, delay: 220 + k * 260, easing: 'ease-in', fill: 'both' },
          );
        });
      }
      flinch(toEl, d * 0.12);
      return 3400;
    }
    case 'slipper': {
      const slap = div(root, 'throw-slap', x, y, d * 1.7);
      slap.animate([{ transform: 'scale(0.4)', opacity: 1 }, { transform: 'scale(1.15)', opacity: 0 }], { duration: 360, easing: 'ease-out', fill: 'forwards' });
      const shoe = place(root, iconSrc('slipper'), x, y, d * 0.95);
      shoe.animate(
        [
          { transform: 'translate(0,0) rotate(-20deg) scale(1.15)' },
          { transform: `translate(${d * 0.7}px, ${-d * 0.9}px) rotate(160deg) scale(1)`, offset: 0.35 },
          { transform: `translate(${d * 1.3}px, ${innerHeight}px) rotate(640deg) scale(0.9)` },
        ],
        { duration: 1300, easing: 'cubic-bezier(.3,.1,.7,1)', fill: 'forwards' },
      );
      flinch(toEl, d * 0.22);
      return 1400;
    }
    case 'flower': {
      const petals = place(root, THROW('burst-petals'), x, y, d * 2.2);
      petals.animate(
        [
          { transform: 'scale(0.3) rotate(0deg)', opacity: 1 },
          { transform: 'scale(1.1) rotate(40deg)', opacity: 1, offset: 0.5 },
          { transform: 'scale(1.35) rotate(70deg)', opacity: 0 },
        ],
        { duration: 1300, easing: 'ease-out', fill: 'forwards' },
      );
      const bunch = place(root, iconSrc('flower'), x + d * 0.35, y - d * 0.35, d * 0.8);
      bunch.animate(
        [
          { transform: 'scale(0.4) rotate(-15deg)', opacity: 0 },
          { transform: 'scale(1.15) rotate(8deg)', opacity: 1, offset: 0.15 },
          { transform: 'scale(1) rotate(-4deg)', opacity: 1, offset: 0.75 },
          { transform: 'scale(1) rotate(0deg) translateY(-12px)', opacity: 0 },
        ],
        { duration: 2200, easing: 'ease-out', fill: 'forwards' },
      );
      return 2300;
    }
    case 'pot': {
      const pot = place(root, iconSrc('pot'), x, y - d * 0.42, d * 1.05);
      pot.animate(
        [
          { transform: `translateY(${-d * 0.5}px) rotate(0deg)`, offset: 0 },
          { transform: 'translateY(0) rotate(0deg)', offset: 0.06 },
          { transform: 'translateY(-14%) rotate(-8deg)', offset: 0.12 },
          { transform: 'translateY(0) rotate(6deg)', offset: 0.18 },
          { transform: 'translateY(0) rotate(-4deg)', offset: 0.26 },
          { transform: 'translateY(0) rotate(0deg)', offset: 0.7 },
          { transform: `translate(${d * 0.6}px, ${innerHeight}px) rotate(260deg)`, offset: 1 },
        ],
        { duration: 2800, easing: 'ease-in-out', fill: 'forwards' },
      );
      const dust = div(root, 'throw-dust', x, y - d * 0.1, d * 1.6, d * 0.8);
      dust.animate([{ transform: 'scale(0.4)', opacity: 0.8 }, { transform: 'scale(1.4)', opacity: 0 }], { duration: 600, delay: 120, fill: 'both' });
      flinch(toEl, d * 0.1);
      return 2900;
    }
    case 'champagne': {
      const bottle = place(root, iconSrc('champagne'), x + d * 0.45, y - d * 0.2, d * 0.95);
      bottle.animate(
        [
          { transform: 'rotate(-30deg) scale(0.6)', opacity: 0 },
          { transform: 'rotate(-18deg) scale(1)', opacity: 1, offset: 0.12 },
          { transform: 'rotate(-26deg) scale(1)', offset: 0.2 },
          { transform: 'rotate(-14deg) scale(1)', offset: 0.28 },
          { transform: 'rotate(-20deg) scale(1)', opacity: 1, offset: 0.8 },
          { transform: 'rotate(-20deg) scale(0.9) translateY(-10px)', opacity: 0 },
        ],
        { duration: 2000, easing: 'ease-out', fill: 'forwards' },
      );
      const cork = div(root, 'throw-cork', x + d * 0.6, y - d * 0.6, d * 0.18, d * 0.24);
      cork.animate(
        [
          { transform: 'translate(0,0) rotate(0deg)', opacity: 0, offset: 0 },
          { transform: 'translate(0,0) rotate(0deg)', opacity: 1, offset: 0.25 },
          { transform: `translate(${d * 0.5}px, ${-d * 1.6}px) rotate(400deg)`, opacity: 1, offset: 0.55 },
          { transform: `translate(${d * 0.9}px, ${d * 1.2}px) rotate(800deg)`, opacity: 0 },
        ],
        { duration: 1800, easing: 'ease-out', fill: 'forwards' },
      );
      const foam = div(root, 'throw-foam', x + d * 0.55, y - d * 0.75, d * 1.2);
      foam.animate(
        [
          { transform: 'scale(0.2) translateY(0)', opacity: 0, offset: 0 },
          { transform: 'scale(0.2) translateY(0)', opacity: 0, offset: 0.25 },
          { transform: 'scale(1) translateY(-10%)', opacity: 1, offset: 0.45 },
          { transform: 'scale(1.3) translateY(-40%)', opacity: 0 },
        ],
        { duration: 1800, easing: 'ease-out', fill: 'forwards' },
      );
      return 2100;
    }
    case 'pennant': {
      const box = document.createElement('div');
      box.className = 'throw-sprite prank-pennant';
      box.style.left = `${x}px`;
      box.style.top = `${Math.max(8, y - d * 0.5 - 118)}px`;
      const cloth = document.createElement('div');
      cloth.className = 'prank-pennant-cloth';
      for (const [cls, text] of [
        ['prank-pennant-to', `赠 ${p.toName}`],
        ['prank-pennant-line', p.line ?? ''],
        ['prank-pennant-from', `${p.fromName} 敬赠`],
      ] as const) {
        const s = document.createElement('span');
        s.className = cls;
        s.textContent = text;
        cloth.appendChild(s);
      }
      const tassels = document.createElement('div');
      tassels.className = 'prank-pennant-tassels';
      box.append(cloth, tassels);
      root.appendChild(box);
      box.animate([{ opacity: 1 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration: 2800, fill: 'forwards' });
      return 2900;
    }
    case 'confetti':
      return 0;
  }
}

function Flight({ p, quiet, onConfetti, onDone }: { p: PrankBroadcast; quiet: boolean; onConfetti: (p: PrankBroadcast) => void; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const timers: number[] = [];
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const toEl = seatElement(p.toSeat);
    const self = p.fromSeat === p.toSeat;
    const flies = !self && !reduced && !quiet && p.item !== 'pennant' && p.item !== 'confetti';
    const land = () => {
      if (p.item === 'confetti') {
        onConfetti(p);
      } else if (!quiet) {
        sound.playThrowHit(p.item);
        const ms = impact(root, p, spotOf(seatElement(p.toSeat) ?? toEl, 'top'), toEl);
        timers.push(window.setTimeout(onDone, ms + 100));
        return;
      }
      timers.push(window.setTimeout(onDone, 200));
    };
    if (flies) {
      const from = spotOf(seatElement(p.fromSeat), 'bottom');
      const to = spotOf(toEl, 'top');
      const size = Math.max(30, Math.min(44, to.d * 0.75));
      const icon = place(root, iconSrc(p.item), size / 2, size / 2, size);
      const dist = Math.hypot(to.x - from.x, to.y - from.y);
      const lift = Math.min(170, dist * 0.35 + 50);
      const frames: Keyframe[] = [];
      for (let k = 0; k <= 10; k++) {
        const t = k / 10;
        const px = from.x + (to.x - from.x) * t - size / 2;
        const py = from.y + (to.y - from.y) * t - lift * 4 * t * (1 - t) - size / 2;
        const sc = 0.8 + 0.35 * Math.sin(Math.PI * t);
        frames.push({ transform: `translate(${px}px, ${py}px) rotate(${SPIN[p.item] * t}deg) scale(${sc})`, offset: t });
      }
      icon.animate(frames, { duration: FLIGHT_MS, easing: 'cubic-bezier(.35,.1,.65,1)', fill: 'forwards' }).onfinish = () => icon.remove();
      timers.push(window.setTimeout(land, FLIGHT_MS - 30));
    } else {
      land();
    }
    return () => timers.forEach((t) => clearTimeout(t));
    // Runs once per broadcast.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <div ref={ref} className="pointer-events-none fixed inset-0 z-[66] overflow-hidden" />;
}

/** Plays every throw the room broadcasts. */
export function ThrowLayer({
  pranks,
  mySeatIndex,
  onConfetti,
  onDone,
}: {
  pranks: PrankBroadcast[];
  mySeatIndex: number | null;
  onConfetti: (p: PrankBroadcast) => void;
  onDone: (id: string) => void;
}) {
  return (
    <>
      {pranks.map((p) => (
        <Flight key={p.id} p={p} quiet={isPrankQuiet() && p.toSeat === mySeatIndex} onConfetti={onConfetti} onDone={() => onDone(p.id)} />
      ))}
    </>
  );
}

// ── Coins and the shop ────────────────────────────────────────────────────────────────

export function CoinIcon({ size = 16, className = '' }: { size?: number; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span
        className={`inline-block shrink-0 rounded-full border border-[#B45309] bg-gradient-to-br from-[#FDE68A] to-[#F59E0B] align-[-0.15em] ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <img
      src="/assets/throw/coin.webp"
      srcSet="/assets/throw/coin.webp 1x, /assets/throw/coin@2x.webp 2x"
      alt="金币"
      width={size}
      height={size}
      draggable={false}
      onError={() => setFailed(true)}
      className={`inline-block shrink-0 align-[-0.15em] select-none ${className}`}
    />
  );
}

/** The shop: spend coins on voice packs and on packs of things to throw (and the treat card). */
export function ShopSheet({ onClose }: { onClose: () => void }) {
  const { user, buyItem } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const coins = user?.coins ?? 0;
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-label="商店"
        className="max-h-[88dvh] w-full overflow-y-auto rounded-t-3xl border border-[#E7DFD1] bg-[#FFFDF9] p-4 shadow-2xl sm:max-w-md sm:rounded-3xl safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#2C241D]">商店</h2>
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 rounded-full bg-[#2C241D] px-2.5 py-1 text-xs font-extrabold tabular-nums text-[#FDE68A]">
              <CoinIcon size={16} />
              {coins}
            </span>
            <button type="button" aria-label="关闭" onClick={onClose} className="grid size-8 place-items-center rounded-full bg-[#F3EDE3] text-[#786B5D]">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        {note && <p className="mb-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-[#8A5A16]">{note}</p>}
        <VoicePacks busy={busy} setBusy={setBusy} setNote={setNote} />
        <h3 className="mb-2 mt-4 text-xs font-extrabold text-[#786B5D]">道具</h3>
        <div className="flex flex-col gap-2">
          {GROWTH_ITEMS.map((it) => {
            const have = user?.items?.[it.id] ?? 0;
            const short = coins < it.price;
            return (
              <div key={it.id} className="flex items-center gap-3 rounded-2xl border border-[#EFE7D8] bg-[#FAF6EE] px-3 py-2">
                <ItemIcon id={it.id} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[#2C241D]">
                    {it.name}
                    <span className="ml-1.5 text-[11px] font-semibold text-[#8C7E6F]">有 {have}</span>
                  </p>
                  <p className="text-[11px] leading-snug text-[#786B5D]">{it.hint}</p>
                </div>
                <button
                  type="button"
                  disabled={busy !== null || short}
                  onClick={async () => {
                    setBusy(it.id);
                    setNote(null);
                    try {
                      await buyItem(it.id);
                      sound.playCoins();
                      setNote(`买到 ${it.pack} 个${it.name}`);
                    } catch (err) {
                      setNote(err instanceof Error ? err.message : '没买成，再试一次');
                    } finally {
                      setBusy(null);
                    }
                  }}
                  className="flex shrink-0 flex-col items-center rounded-xl bg-[#D97706] px-2.5 py-1.5 text-white active:scale-95 transition disabled:bg-[#D8CFC2]"
                >
                  <span className="flex items-center gap-1 text-xs font-extrabold tabular-nums">
                    <CoinIcon size={14} />
                    {it.price}
                  </span>
                  <span className="text-[10px] font-semibold opacity-90">×{it.pack}</span>
                </button>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-[#8C7E6F]">
          金币只能靠玩拿到：和朋友打完一局、赢一局、升级、完成每周小目标都会给。不能充值，不能送人，也不能换成别的东西。
        </p>
      </div>
    </div>
  );
}

/**
 * Voice packs in the shop: bought once, then your quick phrases are spoken aloud for the room. Try one
 * before buying; tap one you own to speak in it, or tap the one in use to go back to text only.
 */
function VoicePacks({
  busy,
  setBusy,
  setNote,
}: {
  busy: string | null;
  setBusy: (id: string | null) => void;
  setNote: (note: string | null) => void;
}) {
  const { user, buyVoicePack, chooseVoicePack } = useAuth();
  const [playing, setPlaying] = useState<string | null>(null);
  const [heard, setHeard] = useState(!sound.isVoiceMuted());
  const coins = user?.coins ?? 0;
  const owned = user?.voicePacks ?? [];
  const using = user?.voicePack ?? null;

  const run = async (id: string, job: () => Promise<void>, done: string) => {
    setBusy(id);
    setNote(null);
    try {
      await job();
      setNote(done);
    } catch (err) {
      setNote(err instanceof Error ? err.message : '没成功，再试一次');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-xs font-extrabold text-[#786B5D]">语音包</h3>
        <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#786B5D]">
          <input
            type="checkbox"
            checked={heard}
            onChange={(e) => {
              sound.setVoiceMuted(!e.target.checked);
              setHeard(e.target.checked);
            }}
            className="size-3.5 accent-[#D97706]"
          />
          听别人的语音
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {VOICE_PACKS.map((p) => {
          const have = p.member?isSupporter(user):owned.includes(p.id);
          const inUse = using === p.id;
          return (
            <div
              key={p.id}
              className={`flex flex-col gap-1.5 rounded-2xl border px-2.5 py-2 ${inUse ? 'border-[#D97706] bg-amber-50' : 'border-[#EFE7D8] bg-[#FAF6EE]'}`}
            >
              <div className="flex items-center gap-2">
                <span className="grid size-8 shrink-0 place-items-center rounded-full text-white" style={{ background: p.accent }}>
                  <Mic className="size-4" />
                </span>
                <p className="min-w-0 flex-1 truncate text-sm font-bold text-[#2C241D]">{p.name}</p>
                <button
                  type="button"
                  aria-label={`试听${p.name}`}
                  onClick={async () => {
                    setPlaying(p.id);
                    const ok = await sound.voice(voiceClipUrl(p.id, p.preview), { force: true });
                    if (!ok) setNote(sound.isMuted() ? '声音关着，打开声音才能试听' : '试听中断，请重试');
                    setTimeout(() => setPlaying((cur) => (cur === p.id ? null : cur)), 1600);
                  }}
                  className="grid size-7 shrink-0 place-items-center rounded-full bg-white text-[#786B5D] shadow-sm active:scale-95"
                >
                  {playing === p.id ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                </button>
              </div>
              <p className="text-[11px] leading-snug text-[#786B5D]">{p.blurb}</p>
              {p.member&&!have?<p className="text-center rounded-xl py-1 text-xs font-bold bg-[#fff2d3] text-[#854914]">桌友会员专属</p>:have ? (
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() =>
                    run(p.id, () => chooseVoicePack(inUse ? null : p.id), inUse ? '快捷短语改回只发文字' : `快捷短语改用「${p.name}」说`)
                  }
                  className={`rounded-xl px-2 py-1 text-xs font-extrabold transition active:scale-95 ${inUse ? 'bg-[#D97706] text-white' : 'bg-white text-[#8A5A16] shadow-sm'}`}
                >
                  {inUse ? '使用中' : '使用'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy !== null || coins < p.price}
                  onClick={() =>
                    run(
                      p.id,
                      async () => {
                        await buyVoicePack(p.id);
                        sound.playCoins();
                      },
                      `买到「${p.name}」，快捷短语会用它说出来`,
                    )
                  }
                  className="flex items-center justify-center gap-1 rounded-xl bg-[#D97706] px-2 py-1 text-xs font-extrabold tabular-nums text-white transition active:scale-95 disabled:bg-[#D8CFC2]"
                >
                  <CoinIcon size={14} />
                  {p.price}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
