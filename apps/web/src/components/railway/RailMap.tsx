import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Maximize, Minus, Plus } from 'lucide-react';
import {
  RAIL_CITIES,
  RAIL_INKS,
  RAIL_PARALLEL,
  RAIL_ROUTES,
  RAIL_TICKETS,
  type RailRoute,
  type RailwayView,
} from '@partygame/shared';

const cities = new Map(RAIL_CITIES.map((c) => [c.name, c]));
export const fleetColors = ['#14685E', '#B94C32', '#345E98', '#865486', '#816120'];
export const fleet = (seat: number) => '/assets/railway/player-' + seat + '.svg';

function geometry(r: RailRoute) {
  const a = cities.get(r.a)!,
    b = cities.get(r.b)!;
  const dx = b.x - a.x,
    dy = b.y - a.y,
    distance = Math.hypot(dx, dy);
  const parallel = RAIL_PARALLEL[r.id];
  let bend = parallel === undefined ? 0 : parallel < r.id ? 18 : -18;
  if (r.a === '哈尔滨' && r.b === '沈阳') bend = -70;
  const cx = (a.x + b.x) / 2 - (dy / distance) * bend,
    cy = (a.y + b.y) / 2 + (dx / distance) * bend;
  function point(t: number) {
    const u = 1 - t;
    return {
      x: u * u * a.x + 2 * t * u * cx + t * t * b.x,
      y: u * u * a.y + 2 * t * u * cy + t * t * b.y,
      angle: (Math.atan2(u * (cy - a.y) + t * (b.y - cy), u * (cx - a.x) + t * (b.x - cx)) * 180) / Math.PI,
    };
  }
  const inset = Math.min(0.18, 10 / distance);
  const cars = Array.from({ length: r.length }, (_, i) => {
    const t = inset + ((1 - 2 * inset) * (i + 0.5)) / r.length;
    const half = (1 - 2 * inset) / r.length / 2;
    const l = point(t - half),
      h = point(t + half);
    return { ...point(t), width: Math.max(4, Math.hypot(l.x - h.x, l.y - h.y) - 2) };
  });
  return {
    d: 'M ' + a.x + ' ' + a.y + ' Q ' + cx + ' ' + cy + ' ' + b.x + ' ' + b.y,
    center: point(0.5),
    cars,
  };
}
const shapes = RAIL_ROUTES.map(geometry);

function shade(hex: string, amount: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + amount * 255)));
  return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

/** Per-fleet paint: a cylinder-like cross section (dark eaves, lit ridge) for the roof. */
export function CarPaints() {
  return (
    <>
      {fleetColors.map((c, seat) => (
        <linearGradient key={seat} id={'rw-paint-' + seat} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={shade(c, -0.26)} />
          <stop offset=".16" stopColor={shade(c, -0.04)} />
          <stop offset=".38" stopColor={shade(c, 0.2)} />
          <stop offset=".5" stopColor={shade(c, 0.1)} />
          <stop offset=".78" stopColor={shade(c, -0.07)} />
          <stop offset="1" stopColor={shade(c, -0.3)} />
        </linearGradient>
      ))}
      <linearGradient id="rw-ends" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#000" stopOpacity=".32" />
        <stop offset=".09" stopColor="#000" stopOpacity="0" />
        <stop offset=".91" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity=".32" />
      </linearGradient>
      <linearGradient id="rw-gloss" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#fff" stopOpacity="0" />
        <stop offset=".25" stopColor="#fff" stopOpacity=".75" />
        <stop offset=".75" stopColor="#fff" stopOpacity=".75" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
    </>
  );
}

/**
 * A claimed car seen straight from above, like a painted toy coach on the track:
 * dark underframe with end platforms and railings, a curved main roof, a raised
 * clerestory with vents, and a soft ground shadow cast in screen space.
 */
export function TrainCar({
  width,
  seat,
  x,
  y,
  angle,
  delay,
}: {
  width: number;
  seat: number;
  x: number;
  y: number;
  angle: number;
  delay: number | null;
}) {
  const w = Math.max(12, width - 0.6),
    h = 10.6,
    L = -w / 2,
    T = -h / 2;
  const base = fleetColors[seat];
  const frame = shade(base, -0.5);
  const rim = shade(base, -0.3);
  const plat = 2.5; // end platform depth
  const roofL = L + plat,
    roofW = w - 2 * plat;
  const cleL = roofL + 2.6,
    cleW = Math.max(3, roofW - 5.2);
  const vents = Math.max(1, Math.floor(cleW / 4.2));
  return (
    <g className="rw-car" style={delay === null ? undefined : { animationDelay: delay + 'ms' }}>
      <rect
        className="rw-car-shadow"
        transform={'translate(' + (x + 1.5) + ' ' + (y + 2.8) + ') rotate(' + angle + ')'}
        x={L}
        y={T}
        width={w}
        height={h}
        rx="3"
      />
      <g transform={'translate(' + x + ' ' + y + ') rotate(' + angle + ')'}>
        {/* couplers */}
        <rect x={L - 1.5} y="-0.9" width={w + 3} height="1.8" rx=".9" fill="#2b2520" />
        {/* wheels peeking out */}
        {[L + 2.2, -L - 5.6].map((wx) => (
          <g key={wx} fill="#221e1a">
            <rect x={wx} y={T - 0.9} width="3.4" height="1.6" rx=".7" />
            <rect x={wx} y={-T - 0.7} width="3.4" height="1.6" rx=".7" />
          </g>
        ))}
        {/* underframe and end platforms */}
        <rect x={L} y={T + 0.5} width={w} height={h - 1} rx="1.6" fill={frame} />
        {[L + 0.5, -L - plat + 0.2].map((px) => (
          <g key={px} stroke="#e9dcc0" strokeOpacity=".55" strokeWidth=".45" fill="none">
            <line x1={px + 0.4} y1={T + 1.6} x2={px + 0.4} y2={-T - 1.6} />
            <line x1={px} y1={T + 1.6} x2={px + plat - 0.6} y2={T + 1.6} />
            <line x1={px} y1={-T - 1.6} x2={px + plat - 0.6} y2={-T - 1.6} />
          </g>
        ))}
        {/* curved main roof */}
        <rect x={roofL} y={T} width={roofW} height={h} rx="2.4" fill={'url(#rw-paint-' + seat + ')'} stroke={rim} strokeWidth=".5" />
        <rect x={roofL} y={T} width={roofW} height={h} rx="2.4" fill="url(#rw-ends)" />
        {/* raised clerestory with vents */}
        <rect x={cleL} y="-1.9" width={cleW} height="3.8" rx="1.3" fill={shade(base, 0.05)} stroke={rim} strokeWidth=".4" />
        <line x1={cleL + 0.8} y1="-1.25" x2={cleL + cleW - 0.8} y2="-1.25" stroke="#fff" strokeOpacity=".55" strokeWidth=".5" strokeLinecap="round" />
        {Array.from({ length: vents }, (_, k) => (
          <rect key={k} x={cleL + ((k + 0.5) * cleW) / vents - 0.75} y="-0.45" width="1.5" height="1.3" rx=".3" fill={frame} opacity=".7" />
        ))}
        {/* gloss on the lit eave */}
        <rect x={roofL + 1.4} y={T + 1.1} width={roofW - 2.8} height=".9" rx=".45" fill="url(#rw-gloss)" />
      </g>
    </g>
  );
}

export function RailMap({
  view,
  selected,
  onSelect,
  ticket,
  trail,
  fresh,
  footer,
  title,
}: {
  view: RailwayView;
  selected: number | null;
  onSelect: (id: number) => void;
  ticket: number | null;
  trail: Set<number>;
  /** Routes claimed a moment ago; their cars drop in one by one. */
  fresh: Set<number>;
  /** Replaces the hint line under the map (the claim bar lives here). */
  footer?: ReactNode;
  /** Header text; the table shows whose turn it is here so it stays visible in the home view. */
  title?: ReactNode;
}) {
  const [zoom, setZoom] = useState(1);
  const [ticketWidth, setTicketWidth] = useState<number | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const moved = useRef(false);
  const t = ticket === null ? null : RAIL_TICKETS[ticket];
  useLayoutEffect(() => {
    const f = frame.current;
    if (!t || !f) {
      setTicketWidth(null);
      return;
    }
    const a = cities.get(t.a)!,
      b = cities.get(t.b)!;
    const scale = Math.min(
      1.2,
      f.clientWidth / (Math.abs(a.x - b.x) + 100),
      f.clientHeight / (Math.abs(a.y - b.y) + 96),
    );
    setTicketWidth(Math.max(f.clientWidth, 1040 * scale));
  }, [t]);
  function changeZoom(next: number) {
    setTicketWidth(null);
    setZoom(next);
  }
  useLayoutEffect(() => {
    const f = frame.current;
    if (!f) return;
    const a = t && cities.get(t.a)!,
      b = t && cities.get(t.b)!;
    const x = a && b ? (a.x + b.x) / 2 : 590,
      y = a && b ? (a.y + b.y) / 2 : 350;
    f.scrollLeft = (f.scrollWidth * x) / 1040 - f.clientWidth / 2;
    f.scrollTop = (f.scrollHeight * y) / 710 - f.clientHeight / 2;
  }, [t, zoom, ticketWidth]);
  return (
    <section className="rw-paper rw-map">
      <header className="rw-head">
        <h2>{title ?? '城市线路图'}</h2>
        <div className="rw-tools">
          <button
            aria-label="缩小地图"
            disabled={zoom <= 0.75}
            onClick={() => changeZoom(Math.max(0.75, zoom - 0.25))}
          >
            <Minus size={16} />
          </button>
          <button onClick={() => changeZoom(0)}>
            <Maximize size={14} /> 全图
          </button>
          <button
            aria-label="放大地图"
            disabled={zoom >= 2}
            onClick={() => changeZoom(Math.min(2, Math.max(0.75, zoom + 0.25)))}
          >
            <Plus size={16} />
          </button>
        </div>
      </header>
      <div
        className="rw-map-frame"
        ref={frame}
        onPointerDown={(e) => {
          moved.current = false;
          if (e.pointerType === 'mouse' && e.button === 0)
            drag.current = {
              x: e.clientX,
              y: e.clientY,
              left: e.currentTarget.scrollLeft,
              top: e.currentTarget.scrollTop,
            };
        }}
        onPointerMove={(e) => {
          if (!drag.current || !e.buttons) return;
          const d = drag.current,
            dx = e.clientX - d.x,
            dy = e.clientY - d.y;
          if (Math.hypot(dx, dy) > 4) moved.current = true;
          if (moved.current) {
            e.currentTarget.setPointerCapture(e.pointerId);
            e.currentTarget.scrollTo(d.left - dx, d.top - dy);
          }
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        <svg
          viewBox="0 0 1040 710"
          role="group"
          aria-label="神州铁路城市线路图"
          style={{
            width: ticketWidth ?? (zoom === 0 ? '100%' : 'max(' + zoom * 100 + '%, ' + zoom * 1000 + 'px)'),
          }}
        >
          <defs>
            <CarPaints />
            <linearGradient id="rw-roof" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity=".6" />
              <stop offset=".42" stopColor="#fff" stopOpacity=".08" />
              <stop offset=".62" stopColor="#000" stopOpacity=".05" />
              <stop offset="1" stopColor="#000" stopOpacity=".38" />
            </linearGradient>
            <filter id="rw-soft" x="-30%" y="-60%" width="160%" height="220%">
              <feGaussianBlur stdDeviation="1.3" />
            </filter>
          </defs>
          {t && <rect className="rw-dim" width="1040" height="710" />}
          {RAIL_ROUTES.map((r) => {
            const g = shapes[r.id],
              owner = view.owners[r.id],
              ink = RAIL_INKS[r.color];
            const other = RAIL_PARALLEL[r.id];
            const blocked =
              owner === null && other !== undefined && view.owners[other] !== null && view.players.length < 4;
            const chosen = selected === r.id,
              lit = trail.has(r.id);
            const label = r.a + '—' + r.b + '，' + ink.name + ' ' + r.length + ' 节';
            return (
              <g
                key={r.id}
                role="button"
                tabIndex={0}
                aria-label={label}
                aria-pressed={chosen}
                opacity={t ? 0.16 : blocked ? 0.4 : 1}
                className={fresh.has(r.id) ? 'rw-fresh' : undefined}
                onClick={() => {
                  if (!moved.current) onSelect(r.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(r.id);
                  }
                }}
              >
                <title>{label}</title>
                {chosen && <path d={g.d} className="rw-chosen-glow" />}
                <path
                  d={g.d}
                  fill="none"
                  stroke={chosen ? '#123D42' : lit ? '#E89913' : '#B7AD91'}
                  strokeWidth={chosen ? 14 : lit ? 16 : 2}
                  strokeLinecap="round"
                />
                {owner === null
                  ? g.cars.map((car, i) => (
                      <rect
                        key={i}
                        x={-car.width / 2}
                        y="-4.8"
                        width={car.width}
                        height="9.6"
                        rx="2"
                        transform={'translate(' + car.x + ' ' + car.y + ') rotate(' + car.angle + ')'}
                        stroke="#574D40"
                        strokeWidth=".9"
                        fill={ink.hex}
                      />
                    ))
                  : null}
                {owner === null && (
                  <text className="rw-route-mark" x={g.center.x} y={g.center.y + 3.6}>
                    {ink.mark}
                  </text>
                )}
                <path d={g.d} fill="none" stroke="transparent" strokeWidth="16" />
              </g>
            );
          })}
          <g pointerEvents="none" opacity={t ? 0.16 : 1}>
            {RAIL_ROUTES.flatMap((r) => {
              const owner = view.owners[r.id];
              if (owner === null) return [];
              return shapes[r.id].cars.map((car, i) => ({ r, owner, car, i }));
            })
              .sort((a, b) => a.car.y - b.car.y)
              .map(({ r, owner, car, i }) => (
                <TrainCar
                  key={r.id + '-' + i}
                  width={car.width}
                  seat={owner}
                  delay={fresh.has(r.id) ? i * 110 : null}
                  x={car.x}
                  y={car.y}
                  angle={car.angle}
                />
              ))}
            {RAIL_ROUTES.filter((r) => view.owners[r.id] !== null).map((r) => (
              <text key={r.id} className="rw-route-mark rw-owner-mark" x={shapes[r.id].center.x} y={shapes[r.id].center.y - 2}>
                {view.owners[r.id]! + 1}
              </text>
            ))}
          </g>
          {RAIL_CITIES.map((c) => {
            const lit = t?.a === c.name || t?.b === c.name;
            return (
              <g key={c.name} pointerEvents="none" opacity={t && !lit ? 0.28 : 1}>
                {lit && <circle className="rw-pulse" cx={c.x} cy={c.y} r="15" />}
                {lit && <circle cx={c.x} cy={c.y} r="15" fill="#FFC84C" stroke="#9E4D1A" strokeWidth="2" />}
                <circle cx={c.x} cy={c.y} r="4.3" fill="#FFF8DA" stroke="#254D4B" strokeWidth="2.5" />
                <text
                  style={lit && ticketWidth ? { fontSize: Math.max(15, 14000 / ticketWidth) } : undefined}
                  className={'rw-station' + (lit ? ' rw-lit' : '')}
                  x={c.x}
                  y={c.y - 9}
                >
                  {c.name}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      {footer ?? <footer>拖动查看全线 · 点线路铺设</footer>}
    </section>
  );
}
