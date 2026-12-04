import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, type MutableRefObject, type ReactNode } from 'react';
import { DRAW_COORD_MAX, DRAW_PALETTE, DRAW_PAPER, type DrawStroke } from '@partygame/shared';

export interface DrawBoardHandle {
  /** Paint the stroke `id` from point `from` on (the points before it are already on the canvas). */
  paintFrom(id: number, from: number): void;
}

interface Props {
  strokes: MutableRefObject<DrawStroke[]>;
  /** Bumped whenever the strokes changed in a way that needs a full repaint (undo, clear, sync). */
  version: number;
  canDraw: boolean;
  onBegin: (x: number, y: number) => void;
  onPoint: (x: number, y: number) => void;
  onEnd: () => void;
  children?: ReactNode;
}

/** Points closer than this (in 0–1000 units) to the last one are skipped while drawing. */
const MIN_STEP = 3;

/** The 4:3 drawing paper. Coordinates are 0–1000 on both axes, whatever the size on screen. */
export const DrawBoard = forwardRef<DrawBoardHandle, Props>(function DrawBoard(
  { strokes, version, canDraw, onBegin, onPoint, onEnd, children },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeRef = useRef<number | null>(null);
  const lastRef = useRef<[number, number] | null>(null);

  const ctx = () => {
    const canvas = canvasRef.current;
    const c = canvas?.getContext('2d');
    if (!canvas || !c) return null;
    return { c, w: canvas.width, h: canvas.height };
  };

  const paintStroke = useCallback((s: DrawStroke, from: number) => {
    const g = ctx();
    if (!g) return;
    const { c, w, h } = g;
    const n = s.p.length / 2;
    if (n === 0) return;
    const X = (i: number) => (s.p[i * 2] / DRAW_COORD_MAX) * w;
    const Y = (i: number) => (s.p[i * 2 + 1] / DRAW_COORD_MAX) * h;
    const color = s.e ? DRAW_PAPER : DRAW_PALETTE[s.c] ?? DRAW_PALETTE[0];
    const width = Math.max(1, (s.w / DRAW_COORD_MAX) * w);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineWidth = width;
    if (n === 1) {
      c.beginPath();
      c.arc(X(0), Y(0), width / 2, 0, Math.PI * 2);
      c.fill();
      return;
    }
    const start = Math.max(0, from - 1);
    c.beginPath();
    c.moveTo(X(start), Y(start));
    for (let i = start + 1; i < n; i++) c.lineTo(X(i), Y(i));
    c.stroke();
  }, []);

  const repaint = useCallback(() => {
    const g = ctx();
    if (!g) return;
    g.c.fillStyle = DRAW_PAPER;
    g.c.fillRect(0, 0, g.w, g.h);
    for (const s of strokes.current) paintStroke(s, 0);
  }, [paintStroke, strokes]);

  useImperativeHandle(ref, () => ({
    paintFrom(id, from) {
      const s = strokes.current[id];
      if (s) paintStroke(s, from);
    },
  }), [paintStroke, strokes]);

  // Keep the backing store sharp at any size and pixel density.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const fit = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      repaint();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [repaint]);

  useEffect(() => {
    repaint();
  }, [version, repaint]);

  const toPoint = (e: { clientX: number; clientY: number }): [number, number] => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const clamp = (v: number) => Math.max(0, Math.min(DRAW_COORD_MAX, Math.round(v * DRAW_COORD_MAX)));
    return [clamp((e.clientX - rect.left) / rect.width), clamp((e.clientY - rect.top) / rect.height)];
  };

  const finish = () => {
    if (activeRef.current === null) return;
    activeRef.current = null;
    lastRef.current = null;
    onEnd();
  };

  return (
    <div className="draw-paper">
      <canvas
        ref={canvasRef}
        className={`draw-canvas ${canDraw ? 'is-drawing' : ''}`}
        aria-label={canDraw ? '画板，用手指或鼠标在这里画' : '画板'}
        onPointerDown={(e) => {
          if (!canDraw || activeRef.current !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          activeRef.current = e.pointerId;
          const p = toPoint(e);
          lastRef.current = p;
          onBegin(p[0], p[1]);
        }}
        onPointerMove={(e) => {
          if (activeRef.current !== e.pointerId) return;
          const events = typeof e.nativeEvent.getCoalescedEvents === 'function' ? e.nativeEvent.getCoalescedEvents() : [];
          for (const ev of events.length > 0 ? events : [e.nativeEvent]) {
            const p = toPoint(ev);
            const last = lastRef.current;
            if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < MIN_STEP) continue;
            lastRef.current = p;
            onPoint(p[0], p[1]);
          }
        }}
        onPointerUp={(e) => {
          if (activeRef.current === e.pointerId) finish();
        }}
        onPointerCancel={(e) => {
          if (activeRef.current === e.pointerId) finish();
        }}
        onLostPointerCapture={(e) => {
          if (activeRef.current === e.pointerId) finish();
        }}
      />
      {children}
    </div>
  );
});
