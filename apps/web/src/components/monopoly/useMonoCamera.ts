import { useCallback, useEffect, useRef, useState } from 'react';

const BASE = { x: -0.5, y: -0.5, w: 1, h: 1 };
const MAX_ZOOM = 3.2;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
interface Cam {
  s: number;
  cx: number;
  cy: number;
}
function fit(s: number, cx: number, cy: number): Cam {
  const z = clamp(s, 1, MAX_ZOOM);
  const w = BASE.w / z;
  const h = BASE.h / z;
  const x = clamp(cx - w / 2, BASE.x, BASE.x + BASE.w - w);
  const y = clamp(cy - h / 2, BASE.y, BASE.y + BASE.h - h);
  return { s: z, cx: x + w / 2, cy: y + h / 2 };
}

/**
 * Pinch (two fingers or a trackpad pinch) zooms around the fingers, one finger drags once zoomed in.
 * A drag never counts as a tap, so building spots are not hit by accident.
 */
export function useMonoCamera() {
  const [cam, setCam] = useState<Cam>({ s: 1, cx: 0, cy: 0 });
  const camRef = useRef(cam);
  camRef.current = cam;
  const viewport = useRef<HTMLDivElement>(null);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const g = useRef<{ dist: number; cam: Cam; mid: { x: number; y: number } } | null>(null);
  const travel = useRef(0);

  const toBoard = (c: Cam, px: number, py: number) => {
    const r = viewport.current!.getBoundingClientRect();
    const k = 1 / c.s;
    return { x: c.cx + (px - (r.left + r.width / 2)) * k / r.width, y: c.cy + (py - (r.top + r.height / 2)) * k / r.height };
  };
  const zoomAt = (c: Cam, s: number, px: number, py: number) => {
    const before = toBoard(c, px, py);
    const z = clamp(s, 1, MAX_ZOOM);
    const r = viewport.current!.getBoundingClientRect();
    const k = 1 / z;
    return fit(z, before.x - (px - (r.left + r.width / 2)) * k / r.width, before.y - (py - (r.top + r.height / 2)) * k / r.height);
  };
  const two = () => {
    const [a, b] = [...pts.current.values()];
    return { dist: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  };

  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    // Trackpad pinch arrives as ctrl+wheel; plain wheel keeps scrolling the page.
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      setCam((c) => zoomAt(c, c.s * Math.exp(-e.deltaY * 0.012), e.clientX, e.clientY));
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);

  const handlers = {
    onPointerDown: (e: React.PointerEvent) => {
      (e.target as Element).setPointerCapture(e.pointerId);
      pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.current.size === 1) travel.current = 0;
      if (pts.current.size === 2) {
        travel.current = 7;
        g.current = { cam: camRef.current, ...two() };
      }
    },
    onPointerMove: (e: React.PointerEvent) => {
      const p = pts.current.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (pts.current.size >= 2 && g.current) {
        const now = two();
        const start = g.current;
        const anchor = toBoard(start.cam, start.mid.x, start.mid.y);
        const s = clamp((start.cam.s * now.dist) / Math.max(1, start.dist), 1, MAX_ZOOM);
        const r = viewport.current!.getBoundingClientRect();
        const k = 1 / s;
        setCam(fit(s, anchor.x - (now.mid.x - (r.left + r.width / 2)) * k / r.width, anchor.y - (now.mid.y - (r.top + r.height / 2)) * k / r.height));
        travel.current += 99;
        return;
      }
      travel.current += Math.abs(dx) + Math.abs(dy);
      const c = camRef.current;
      if (c.s > 1 && travel.current > 6) {
        const rect = viewport.current!.getBoundingClientRect();
        setCam(fit(c.s, c.cx - dx / (c.s * rect.width), c.cy - dy / (c.s * rect.height)));
      }
    },
    onPointerUp: (e: React.PointerEvent) => {
      pts.current.delete(e.pointerId);
      if (pts.current.size < 2) g.current = null;
    },
    onPointerCancel: (e: React.PointerEvent) => {
      pts.current.delete(e.pointerId);
      if (pts.current.size < 2) g.current = null;
    },
    onClickCapture: (e: React.MouseEvent) => {
      if (e.detail !== 0 && travel.current > 6) {
        e.stopPropagation();
        e.preventDefault();
      }
      travel.current = 0;
    },
  };
  const step = (f: number) => setCam((c) => fit(c.s * f, c.cx, c.cy));
  const focus = useCallback((x: number, y: number) => setCam(c => c.s > 1 ? fit(c.s, x - 0.5, y - 0.5) : c), []);
  /** Zoom to `s` centred on board point (x, y), both 0..1. */
  const look = useCallback((s: number, x: number, y: number) => setCam(fit(s, x - 0.5, y - 0.5)), []);
  return { cam, viewport, focus, look, handlers, zoomIn: () => step(1.5), zoomOut: () => step(1 / 1.5), reset: () => setCam({ s: 1, cx: 0, cy: 0 }) };
}
