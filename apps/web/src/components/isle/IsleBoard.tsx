import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import {
  ISLE_EDGES,
  ISLE_HEXES,
  ISLE_RES_NAMES,
  ISLE_TERRAIN_NAMES,
  ISLE_VERTICES,
  islePips,
  type IsleView,
} from '@partygame/shared';
import { CityPiece, RoadPiece, SettlementPiece, resIcon } from './IslePieces';

const R = 100;
const S3 = Math.sqrt(3);
const HEX_FILE = { wood: 'forest', brick: 'clay', cotton: 'cotton', wheat: 'wheat', ore: 'ore', desert: 'desert' } as const;
const hexPoints = (cx: number, cy: number, r = R) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 180) * (60 * i - 90);
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
const vx = (v: number) => ISLE_VERTICES[v].x * R;
const vy = (v: number) => ISLE_VERTICES[v].y * R;
export const hexCenter = (h: number) => ({ x: ISLE_HEXES[h].x * R, y: ISLE_HEXES[h].y * R });

export interface BoardTargets {
  vertices?: number[];
  edges?: number[];
  hexes?: number[];
}

interface Props {
  v: IsleView;
  targets: BoardTargets;
  /** Number just rolled: its hexes glow (keyed so the glow replays). */
  glow: { n: number; key: number } | null;
  onVertex?: (v: number) => void;
  onEdge?: (e: number) => void;
  onHex?: (h: number) => void;
}

/** Remembers which roads and buildings existed on the previous render, so new ones can pop in. */
function useFresh(v: IsleView) {
  const prev = useRef<{ roads: (number | null)[]; buildings: string[] } | null>(null);
  const now = { roads: v.roads, buildings: v.buildings.map((b) => (b ? b.seat + b.kind : '')) };
  const before = prev.current ?? now;
  useLayoutEffect(() => {
    prev.current = now;
  });
  return {
    road: (e: number) => before.roads[e] === null && v.roads[e] !== null,
    building: (x: number) => before.buildings[x] !== now.buildings[x] && !!now.buildings[x],
  };
}

/** Whole board in SVG units; zooming shrinks the viewBox around a centre point. */
const BASE = { x: -550, y: -500, w: 1100, h: 1000 };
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
function useCamera() {
  const [cam, setCam] = useState<Cam>({ s: 1, cx: 0, cy: 0 });
  const camRef = useRef(cam);
  camRef.current = cam;
  const svgRef = useRef<SVGSVGElement>(null);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const g = useRef<{ moved: boolean; dist: number; cam: Cam; mid: { x: number; y: number } } | null>(null);
  const travel = useRef(0);

  /** SVG point under a screen point for a given camera. */
  const toSvg = (c: Cam, px: number, py: number) => {
    const r = svgRef.current!.getBoundingClientRect();
    const k = BASE.w / c.s / r.width;
    return { x: c.cx + (px - (r.left + r.width / 2)) * k, y: c.cy + (py - (r.top + r.height / 2)) * k };
  };
  const zoomAt = (c: Cam, s: number, px: number, py: number) => {
    const before = toSvg(c, px, py);
    const z = clamp(s, 1, MAX_ZOOM);
    const r = svgRef.current!.getBoundingClientRect();
    const k = BASE.w / z / r.width;
    return fit(z, before.x - (px - (r.left + r.width / 2)) * k, before.y - (py - (r.top + r.height / 2)) * k);
  };
  const two = () => {
    const [a, b] = [...pts.current.values()];
    return { dist: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  };

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    // Trackpad pinch arrives as ctrl+wheel; plain wheel keeps scrolling the page.
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      setCam((c) => zoomAt(c, c.s * Math.exp(-e.deltaY * 0.012), e.clientX, e.clientY));
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlers = {
    onPointerDown: (e: React.PointerEvent) => {
      pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.current.size === 1) travel.current = 0;
      if (pts.current.size === 2) g.current = { moved: true, cam: camRef.current, ...two() };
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
        const anchor = toSvg(start.cam, start.mid.x, start.mid.y);
        const s = clamp((start.cam.s * now.dist) / Math.max(1, start.dist), 1, MAX_ZOOM);
        const r = svgRef.current!.getBoundingClientRect();
        const k = BASE.w / s / r.width;
        setCam(fit(s, anchor.x - (now.mid.x - (r.left + r.width / 2)) * k, anchor.y - (now.mid.y - (r.top + r.height / 2)) * k));
        travel.current += 99;
        return;
      }
      travel.current += Math.abs(dx) + Math.abs(dy);
      const c = camRef.current;
      if (c.s > 1 && travel.current > 6) {
        const k = BASE.w / c.s / svgRef.current!.getBoundingClientRect().width;
        setCam(fit(c.s, c.cx - dx * k, c.cy - dy * k));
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
      if (travel.current > 6) {
        e.stopPropagation();
        e.preventDefault();
      }
      travel.current = 0;
    },
  };
  const step = (f: number) => setCam((c) => fit(c.s * f, c.cx, c.cy));
  return { cam, svgRef, handlers, zoomIn: () => step(1.5), zoomOut: () => step(1 / 1.5), reset: () => setCam({ s: 1, cx: 0, cy: 0 }) };
}

export function IsleBoard({ v, targets, glow, onVertex, onEdge, onHex }: Props) {
  const fresh = useFresh(v);
  const { cam, svgRef, handlers, zoomIn, zoomOut, reset } = useCamera();
  const vw = BASE.w / cam.s;
  const vh = BASE.h / cam.s;
  const robber = hexCenter(v.robber);
  const tv = new Set(targets.vertices ?? []);
  const te = new Set(targets.edges ?? []);
  const th = new Set(targets.hexes ?? []);

  return (
    <>
    <svg
      ref={svgRef}
      className="isle-board"
      viewBox={`${cam.cx - vw / 2} ${cam.cy - vh / 2} ${vw} ${vh}`}
      role="img"
      aria-label="丰饶岛棋盘"
      style={{ touchAction: cam.s > 1 ? 'none' : 'pan-y' }}
      {...handlers}
    >
      <defs>
        <pattern id="isle-sea" width="300" height="300" patternUnits="userSpaceOnUse">
          <image href="/assets/isle/sea.webp" width="300" height="300" />
        </pattern>
        <filter id="isle-shadow" x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="0" dy="6" stdDeviation="8" floodColor="#0b3b3a" floodOpacity="0.35" />
        </filter>
        <radialGradient id="isle-token" cx="45%" cy="38%" r="70%">
          <stop offset="0" stopColor="#FFF9EA" />
          <stop offset="1" stopColor="#EBD9B4" />
        </radialGradient>
        {ISLE_HEXES.map((h) => (
          <clipPath key={h.id} id={'isle-clip-' + h.id}>
            <polygon points={hexPoints(h.x * R, h.y * R, R - 0.5)} />
          </clipPath>
        ))}
      </defs>
      <rect x={BASE.x} y={BASE.y} width={BASE.w} height={BASE.h} fill="url(#isle-sea)" />

      {/* beach rim */}
      <g filter="url(#isle-shadow)">
        {ISLE_HEXES.map((h) => (
          <polygon key={h.id} points={hexPoints(h.x * R, h.y * R, R * 1.13)} fill="#E9D8A6" stroke="#E9D8A6" strokeWidth="6" strokeLinejoin="round" />
        ))}
      </g>

      {/* harbours */}
      {v.board.ports.map((p) => {
        const e = ISLE_EDGES[p.edge];
        const h = hexCenter(e.hexes[0]);
        const mx = (vx(e.a) + vx(e.b)) / 2;
        const my = (vy(e.a) + vy(e.b)) / 2;
        const len = Math.hypot(mx - h.x, my - h.y);
        const bx = mx + ((mx - h.x) / len) * 70;
        const by = my + ((my - h.y) / len) * 70;
        const rate = p.kind === 'any' ? '3:1' : '2:1';
        return (
          <g key={p.edge} className="isle-port" aria-label={(p.kind === 'any' ? '通用港口' : ISLE_RES_NAMES[p.kind] + '港口') + ' ' + rate}>
            {[e.a, e.b].map((x) => (
              <g key={x} className="isle-pier">
                <line x1={vx(x)} y1={vy(x) + 5} x2={bx} y2={by + 5} stroke="rgba(10,50,50,0.28)" strokeWidth="16" strokeLinecap="round" />
                <line x1={vx(x)} y1={vy(x)} x2={bx} y2={by} stroke="#5E3B1C" strokeWidth="16" strokeLinecap="round" />
                <line x1={vx(x)} y1={vy(x)} x2={bx} y2={by} stroke="#C99A62" strokeWidth="11" strokeLinecap="round" />
                <line x1={vx(x)} y1={vy(x)} x2={bx} y2={by} stroke="#7A5230" strokeWidth="11" strokeDasharray="1.6 6.5" />
              </g>
            ))}
            <circle cx={bx} cy={by + 4} r="40" fill="rgba(10,50,50,0.25)" />
            <circle cx={bx} cy={by} r="40" fill="#A8753F" stroke="#5E3B1C" strokeWidth="3" />
            <circle cx={bx} cy={by} r="33" fill="#FFF7E4" />
            {p.kind === 'any' ? (
              <text x={bx} y={by + 11} textAnchor="middle" className="isle-port-any">
                3:1
              </text>
            ) : (
              <>
                <image href={resIcon(p.kind)} x={bx - 17} y={by - 31} width="34" height="34" />
                <text x={bx} y={by + 26} textAnchor="middle" className="isle-port-rate">
                  2:1
                </text>
              </>
            )}
          </g>
        );
      })}

      {/* terrain */}
      {ISLE_HEXES.map((h) => {
        const t = v.board.terrain[h.id];
        const n = v.board.numbers[h.id];
        const cx = h.x * R;
        const cy = h.y * R;
        const hot = n === 6 || n === 8;
        const lit = glow && n === glow.n && h.id !== v.robber;
        return (
          <g key={h.id} data-isle-hex={h.id} aria-label={ISLE_TERRAIN_NAMES[t] + (n ? ' ' + n : '')}>
            <image
              href={`/assets/isle/hex-${HEX_FILE[t]}.webp`}
              x={cx - (S3 / 2) * R}
              y={cy - R}
              width={S3 * R}
              height={2 * R}
              clipPath={`url(#isle-clip-${h.id})`}
              preserveAspectRatio="none"
            />
            <polygon points={hexPoints(cx, cy, R - 1.5)} fill="none" stroke="rgba(255,248,226,0.55)" strokeWidth="3" />
            {lit && <polygon key={glow.key} points={hexPoints(cx, cy, R - 5)} className="isle-hex-glow" />}
            {n !== null && (
              <g className="isle-token" data-hot={hot || undefined} data-lit={lit || undefined}>
                <circle cx={cx} cy={cy + 3} r="40" fill="rgba(40,25,5,0.3)" />
                <circle cx={cx} cy={cy} r="40" fill="url(#isle-token)" stroke="#8B6A3E" strokeWidth="3" />
                <text x={cx} y={cy + 10} textAnchor="middle" className="isle-token-n">
                  {n}
                </text>
                {Array.from({ length: islePips(n) }, (_, i) => (
                  <circle key={i} cx={cx + (i - (islePips(n) - 1) / 2) * 8} cy={cy + 25} r="3.2" className="isle-token-pip" />
                ))}
              </g>
            )}
          </g>
        );
      })}

      {/* roads */}
      {v.roads.map((seat, e) => {
        if (seat === null) return null;
        const { a, b } = ISLE_EDGES[e];
        const mx = (vx(a) + vx(b)) / 2;
        const my = (vy(a) + vy(b)) / 2;
        const deg = (Math.atan2(vy(b) - vy(a), vx(b) - vx(a)) * 180) / Math.PI;
        return (
          <g key={e} transform={`translate(${mx} ${my}) rotate(${deg})`}>
            <g className={fresh.road(e) ? 'isle-pop' : undefined}>
              <RoadPiece seat={seat} />
            </g>
          </g>
        );
      })}

      {/* buildings */}
      {v.buildings.map((b, x) => {
        if (!b) return null;
        return (
          <g key={x} transform={`translate(${vx(x)} ${vy(x) - 4}) scale(${b.kind === 'city' ? 1.3 : 1.35})`}>
            <g className={fresh.building(x) ? 'isle-pop' : undefined}>
              {b.kind === 'city' ? <CityPiece seat={b.seat} /> : <SettlementPiece seat={b.seat} />}
            </g>
          </g>
        );
      })}

      {/* robber */}
      <g className="isle-robber" style={{ transform: `translate(${robber.x - 90}px, ${robber.y - 48}px)` }}>
        <ellipse cx="24" cy="62" rx="19" ry="5" fill="rgba(0,0,0,0.35)" />
        <image href="/assets/isle/bandit.webp" width="48" height="64" />
      </g>

      {/* targets */}
      {[...th].map((h) => {
        const c = hexCenter(h);
        return (
          <polygon
            key={'h' + h}
            points={hexPoints(c.x, c.y, R - 8)}
            className="isle-target-hex"
            onClick={() => onHex?.(h)}
            role="button"
            aria-label={'把山贼挪到' + ISLE_TERRAIN_NAMES[v.board.terrain[h]]}
          />
        );
      })}
      {[...te].map((e) => {
        const { a, b } = ISLE_EDGES[e];
        return (
          <g key={'e' + e} className="isle-target-edge" onClick={() => onEdge?.(e)} role="button" aria-label="在这里修路">
            <line x1={vx(a)} y1={vy(a)} x2={vx(b)} y2={vy(b)} className="isle-target-edge-hit" />
            <line
              x1={vx(a) + (vx(b) - vx(a)) * 0.2}
              y1={vy(a) + (vy(b) - vy(a)) * 0.2}
              x2={vx(b) + (vx(a) - vx(b)) * 0.2}
              y2={vy(b) + (vy(a) - vy(b)) * 0.2}
              className="isle-target-edge-line"
            />
          </g>
        );
      })}
      {[...tv].map((x) => (
        <g key={'v' + x} className="isle-target-vertex" onClick={() => onVertex?.(x)} role="button" aria-label="选这个路口">
          <circle cx={vx(x)} cy={vy(x)} r="30" className="isle-target-vertex-hit" />
          <circle cx={vx(x)} cy={vy(x)} r="15" className="isle-target-vertex-dot" />
        </g>
      ))}
    </svg>
    <div className="isle-zoom-ctl">
      <button type="button" onClick={zoomIn} disabled={cam.s >= MAX_ZOOM} aria-label="放大棋盘">
        <Plus className="h-4 w-4" />
      </button>
      <button type="button" onClick={zoomOut} disabled={cam.s <= 1} aria-label="缩小棋盘">
        <Minus className="h-4 w-4" />
      </button>
      {cam.s > 1 && (
        <button type="button" onClick={reset} aria-label="复原棋盘">
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
    </>
  );
}
