import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * Screen-size buckets shared by the game views. Decided by the space the game actually gets
 * (its container width and the window height), not by device type:
 * - phone: one column (the original phone layout).
 * - medium: tablet portrait / big phones: still one column, with more room.
 * - wide2: tablet landscape, small laptops and phones held sideways: side panel + table.
 * - wide3: desktop: side panel + table + an extra info column.
 */
export type GameLayout = 'phone' | 'medium' | 'wide2' | 'wide3';

export interface GameLayoutInfo<T extends HTMLElement> {
  ref: React.RefObject<T | null>;
  /** Width of the game container (0 before the first measure). */
  width: number;
  /** Window height. */
  viewH: number;
  layout: GameLayout;
  wide: boolean;
  /** Phone held sideways: wide layout on a very short screen. */
  short: boolean;
  /** Wide layouts: height the game may use so the page itself never scrolls. */
  wideH: number;
}

export function useGameLayout<T extends HTMLElement>(): GameLayoutInfo<T> {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  const [viewH, setViewH] = useState(() => (typeof window !== 'undefined' ? window.innerHeight : 800));
  const [top, setTop] = useState(64);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    const onResize = () => setViewH(window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, []);

  const short = viewH < 560;
  const layout: GameLayout =
    width >= 1180 && !short ? 'wide3' : width >= 900 || (width >= 700 && short) ? 'wide2' : width >= 640 ? 'medium' : 'phone';
  const wide = layout === 'wide2' || layout === 'wide3';

  useLayoutEffect(() => {
    const el = ref.current;
    if (el) setTop(el.getBoundingClientRect().top + window.scrollY);
  }, [wide, viewH]);

  return { ref, width, viewH, layout, wide, short, wideH: Math.max(short ? 280 : 480, viewH - top - 12) };
}

/** True on devices with a mouse (hover + precise pointer). */
export function useFinePointer(): boolean {
  const query = '(hover: hover) and (pointer: fine)';
  const [fine, setFine] = useState(() => typeof window !== 'undefined' && Boolean(window.matchMedia?.(query).matches));
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const on = () => setFine(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return fine;
}

/** Ignore key presses aimed at text fields or carrying modifiers. */
export function isTypingTarget(e: KeyboardEvent): boolean {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return true;
  const t = e.target as HTMLElement | null;
  return Boolean(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable));
}

/** Space/Enter on a focused button belongs to that button. */
export function isOnButton(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement | null;
  return Boolean(t?.closest('button, a, [role="button"]'));
}
