import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Anchor, Eye, Maximize2, Minus, Plus, Sparkles } from 'lucide-react';
import {
  FOUNDRY_CANVAS_H,
  FOUNDRY_CANVAS_W,
  FOUNDRY_CITIES,
  FOUNDRY_CITY_MAP,
  FOUNDRY_INDUSTRY_META,
  FOUNDRY_MERCHANT_BONUS_LABEL,
  FOUNDRY_MERCHANT_MAP,
  FOUNDRY_MERCHANTS,
  foundryActiveEdges,
  foundryEdgeOwned,
  foundryIsCityActive,
  foundryIsMerchantActive,
  type FoundryEdgeDef,
  type FoundryIndustry,
  type FoundryView,
} from '@partygame/shared';
import { FOUNDRY_SEAT_META, IndustryIcon, ResourceIcon } from './FoundryPieces';
import { useFoundryCamera } from './useFoundryCamera';

function edgeHash(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0;
  return h;
}

/**
 * Every link is drawn as a gentle hand-laid curve, never a ruler line: an S-bend or a soft arc,
 * picked per link so neighbouring routes do not all bow the same way. A link's own `bend` still wins.
 */
function edgeCurve(edge: FoundryEdgeDef) {
  const a = FOUNDRY_CITY_MAP.get(edge.a) ?? FOUNDRY_MERCHANT_MAP.get(edge.a);
  const b = FOUNDRY_CITY_MAP.get(edge.b) ?? FOUNDRY_MERCHANT_MAP.get(edge.b);
  if (!a || !b) return { d: '', mx: 0, my: 0, angle: 0 };
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / dist;
  const ny = dx / dist;
  const h = edgeHash(edge.id);
  const side = h & 1 ? 1 : -1;
  const sCurve = edge.bend === undefined && (h >> 1) % 3 !== 0;
  const amp = edge.bend ?? side * Math.min(34, dist * (0.09 + ((h >> 3) % 5) * 0.012));
  const o1 = sCurve ? amp : amp * 1.25;
  const o2 = sCurve ? -amp * 0.85 : amp * 1.25;
  const c1x = a.x + dx / 3 + nx * o1;
  const c1y = a.y + dy / 3 + ny * o1;
  const c2x = a.x + (2 * dx) / 3 + nx * o2;
  const c2y = a.y + (2 * dy) / 3 + ny * o2;
  // Point and direction half-way along the curve, for the barge or train.
  const mx = (a.x + 3 * c1x + 3 * c2x + b.x) / 8;
  const my = (a.y + 3 * c1y + 3 * c2y + b.y) / 8;
  const tx = b.x + c2x - c1x - a.x;
  const ty = b.y + c2y - c1y - a.y;
  const angle = (Math.atan2(ty, tx) * 180) / Math.PI;
  return {
    d: `M ${a.x} ${a.y} C ${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${b.x} ${b.y}`,
    mx,
    my,
    angle,
  };
}

/** True once `src` has loaded; SVG <image> has no error fallback, so it is drawn only when ready. */
function useImageReady(src: string) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const img = new Image();
    img.onload = () => setReady(true);
    img.src = src;
  }, [src]);
  return ready;
}

/** Painted factory model for a built tile; the plain industry icon until the artwork exists. */
function BuiltModel({ industry, level }: { industry: FoundryIndustry; level: number }) {
  const [broken, setBroken] = useState(false);
  if (broken) return <IndustryIcon industry={industry} size={14} />;
  return <img className="foundry-built-model" src={`/assets/foundry/built-${industry}-${level >= 3 ? 'late' : 'early'}.webp`}
    alt="" draggable={false} onError={() => setBroken(true)} />;
}

/** Board base: the painted landscape when present, else the parchment map. */
const BASES = ['/assets/foundry/board-base.webp', '/assets/foundry/map-base.webp', '/assets/foundry/map-base.jpg'];

interface Props {
  view: FoundryView;
  selectedCityId: string | null;
  candidateCities: Set<string>;
  candidateEdges: Set<string>;
  selectedEdges: string[];
  highlightedNodes?: Set<string>;
  onSelectCity: (cityId: string) => void;
  onOpenCityModal: (nodeId: string) => void;
  onSelectEdge: (edgeId: string) => void;
}

export function FoundryMap({
  view,
  selectedCityId,
  candidateCities,
  candidateEdges,
  selectedEdges,
  highlightedNodes,
  onSelectCity,
  onOpenCityModal,
  onSelectEdge,
}: Props) {
  const { cam, viewport, handlers, zoomIn, zoomOut, reset, look } = useFoundryCamera();
  const canalToken = useImageReady('/assets/foundry/link-canal.webp');
  const railToken = useImageReady('/assets/foundry/link-rail.webp');
  const [baseIdx, setBaseIdx] = useState(0);
  const opened = useRef(false);
  const [width, setWidth] = useState(800);
  const [showSubNames, setShowSubNames] = useState(false);

  useLayoutEffect(() => {
    const el = viewport.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewport]);

  // Phones open zoomed in on the industrial heart so city lots are readable; 「全图」 shows everything.
  const home = () => look(2.3, 0.5, 0.62);
  useLayoutEffect(() => {
    if (opened.current || !viewport.current) return;
    opened.current = true;
    if (viewport.current.clientWidth < 640) home();
  });

  const edges = foundryActiveEdges(view.playerCount);
  const compact = width * cam.s < 560;
  const selectedEdgeSet = new Set(selectedEdges);
  const hasCandidateFilter = candidateCities.size > 0 || candidateEdges.size > 0;
  const slotIcoSize = compact ? 10 : 14;
  const resIcoSize = compact ? 8 : 11;

  return (
    <div className="foundry-map-wrap">
      <div className="foundry-cam-bar" aria-label="地图镜头控制">
        <button type="button" onClick={zoomOut} disabled={cam.s <= 1} aria-label="缩小地图" className="foundry-cam-btn">
          <Minus size={14} />
        </button>
        <button type="button" onClick={zoomIn} disabled={cam.s >= 2.8} aria-label="放大地图" className="foundry-cam-btn">
          <Plus size={14} />
        </button>
        <button type="button" onClick={reset} disabled={cam.s <= 1} className="foundry-cam-btn px-2 text-xs font-semibold gap-1">
          <Maximize2 size={12} />
          全图
        </button>
        <span className="text-[11px] font-semibold text-[#5C4F42] ml-1 tabular-nums">
          {Math.round(cam.s * 100)}%
        </span>
        <span className="hidden sm:inline text-[11px] text-[#786B5D] ml-1">点击城市或商埠查看高清地貌与建造详情</span>
        <label className="ml-auto flex items-center gap-1.5 text-[11px] text-[#5C4F42] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showSubNames}
            onChange={(e) => setShowSubNames(e.target.checked)}
            className="accent-[#7C2D12]"
          />
          <Eye size={12} /> 英文地名
        </label>
      </div>

      <div className="foundry-viewport" ref={viewport} {...handlers}>
        <div
          className="foundry-board-stage"
          data-compact={compact || undefined}
          style={{
            aspectRatio: `${FOUNDRY_CANVAS_W} / ${FOUNDRY_CANVAS_H}`,
            transform: `translate(${-cam.cx * cam.s * 100}%, ${-cam.cy * cam.s * 100}%) scale(${cam.s})`,
          }}
        >
          {/* Layer 1: Parchment Base Illustration */}
          <img
            src={BASES[baseIdx]}
            alt="工业郡复古地形底图"
            draggable={false}
            onError={() => setBaseIdx((i) => Math.min(i + 1, BASES.length - 1))}
            className="foundry-map-base"
          />

          {/* Layer 2: Vector Canal / Rail Link Network */}
          <svg
            className="foundry-map-svg"
            viewBox={`0 0 ${FOUNDRY_CANVAS_W} ${FOUNDRY_CANVAS_H}`}
            preserveAspectRatio="none"
          >
            {edges.map((edge) => {
              const eraSupported = view.era === 'canal' ? edge.canal : edge.rail;
              const owner = foundryEdgeOwned(view as unknown as Parameters<typeof foundryEdgeOwned>[0], edge.id);
              const { d, mx, my, angle } = edgeCurve(edge);
              const isCandidate = candidateEdges.has(edge.id);
              const isPicked = selectedEdgeSet.has(edge.id);
              const seatMeta = owner !== null ? FOUNDRY_SEAT_META[owner % FOUNDRY_SEAT_META.length] : null;
              const dimmed = hasCandidateFilter && candidateEdges.size > 0 && !isCandidate && !isPicked && owner === null;

              return (
                <g
                  key={edge.id}
                  className={isCandidate || isPicked ? 'cursor-pointer' : undefined}
                  opacity={dimmed ? 0.35 : eraSupported ? 1 : 0.24}
                  onClick={(ev) => {
                    if (isCandidate || isPicked) {
                      ev.stopPropagation();
                      onSelectEdge(edge.id);
                    }
                  }}
                >
                  {(isCandidate || isPicked) && (
                    <path d={d} stroke="transparent" strokeWidth={26} fill="none" />
                  )}

                  {/* Rail: sleepers under two dark rails. Canal: a water channel with a pale centre. The other era stays faint. */}
                  {edge.rail && (view.era === 'rail' ? (
                    <>
                      <path d={d} fill="none" stroke="#6b5a48" strokeWidth={11} strokeDasharray="2.5 5" strokeOpacity={0.75} />
                      <path d={d} fill="none" stroke="#3f362e" strokeWidth={6} strokeLinecap="round" />
                      <path d={d} fill="none" stroke="#b9ab97" strokeWidth={2} strokeLinecap="round" />
                    </>
                  ) : (
                    <path d={d} fill="none" stroke="#8a7f72" strokeWidth={2.5} strokeDasharray="3 7" strokeOpacity={0.55} strokeLinecap="round" />
                  ))}
                  {edge.canal && (view.era === 'canal' ? (
                    <>
                      <path d={d} fill="none" stroke="#2f6b7c" strokeWidth={10} strokeOpacity={0.78} strokeLinecap="round" />
                      <path d={d} fill="none" stroke="#9fd6e6" strokeWidth={4.8} strokeLinecap="round" />
                    </>
                  ) : (
                    <path d={d} fill="none" stroke="#5f97a8" strokeWidth={3} strokeOpacity={0.4} strokeLinecap="round" />
                  ))}

                  {isCandidate && (
                    <path
                      d={d}
                      fill="none"
                      stroke={isPicked ? '#059669' : '#D97706'}
                      strokeWidth={12}
                      strokeOpacity={0.38}
                      strokeLinecap="round"
                    />
                  )}
                  {isPicked && (
                    <path
                      d={d}
                      fill="none"
                      stroke="#059669"
                      strokeWidth={6}
                      strokeLinecap="round"
                    />
                  )}

                  {seatMeta && (
                    <>
                      <path d={d} fill="none" stroke={seatMeta.color} strokeWidth={5.5} strokeLinecap="round" />
                      {/* Painted barge or train on the built link, on an owner-coloured pad; the plain chip until the art exists. */}
                      {(view.era === 'canal' ? canalToken : railToken) ? <g transform={`translate(${mx} ${my}) rotate(${Math.abs(angle) > 90 ? angle + 180 : angle})`}>
                        <ellipse cx={0} cy={9} rx={26} ry={6} fill={seatMeta.color} opacity={0.85} stroke="#FFFBEB" strokeWidth={1.5} />
                        <image href={`/assets/foundry/link-${view.era}.webp`} x={-28} y={-16} width={56} height={28} />
                      </g> : <g transform={`translate(${mx} ${my}) rotate(${angle})`}>
                        <rect
                          x={-11}
                          y={-5.5}
                          width={22}
                          height={11}
                          rx={view.era === 'canal' ? 5 : 2}
                          fill={seatMeta.color}
                          stroke="#FFFBEB"
                          strokeWidth={1.6}
                        />
                        {view.era === 'rail' && <circle cx={6} cy={0} r={2} fill="#FEF3C7" />}
                      </g>}
                    </>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Layer 3: Graphical HTML City & Merchant Nodes (Zero Chinese char chips) */}
          {FOUNDRY_CITIES.filter((c) => foundryIsCityActive(c.id, view.playerCount)).map((city) => {
            const st = view.cities[city.id];
            const isSelected = selectedCityId === city.id;
            const isCand = candidateCities.has(city.id);
            const isLinkedHint = highlightedNodes?.has(city.id) ?? false;
            const dimmed = hasCandidateFilter && candidateCities.size > 0 && !isCand && !isSelected && !isLinkedHint;

            return (
              <button
                key={city.id}
                type="button"
                aria-label={`${city.name}${isCand ? '（可操作目标）' : ''}`}
                data-selected={isSelected || undefined}
                data-candidate={isCand || undefined}
                data-hint={isLinkedHint || undefined}
                data-dimmed={dimmed || undefined}
                data-farm={city.isFarm || undefined}
                onClick={() => {
                  onSelectCity(city.id);
                  onOpenCityModal(city.id);
                }}
                className="foundry-city-node"
                style={{
                  left: `${(city.x / FOUNDRY_CANVAS_W) * 100}%`,
                  top: `${(city.y / FOUNDRY_CANVAS_H) * 100}%`,
                }}
              >
                <div className="foundry-city-head">
                  <span className="foundry-city-name">{city.name}</span>
                  {(showSubNames || cam.s >= 1.45) && (
                    <span className="foundry-city-sub">{city.subName}</span>
                  )}
                </div>

                <div className="foundry-slot-row">
                  {city.slots.map((allowed, slotIdx) => {
                    const built = st?.slots[slotIdx] ?? null;
                    if (!built) {
                      return (
                        <span
                          key={slotIdx}
                          className="foundry-slot-empty"
                          title={allowed.map((i) => FOUNDRY_INDUSTRY_META[i].name).join('/')}
                        >
                          {allowed.map((ind) => (
                            <IndustryIcon key={ind} industry={ind} size={slotIcoSize} />
                          ))}
                        </span>
                      );
                    }

                    const seatMeta = FOUNDRY_SEAT_META[built.owner % FOUNDRY_SEAT_META.length];
                    return (
                      <span
                        key={slotIdx}
                        className="foundry-slot-built"
                        data-flipped={built.flipped || undefined}
                        style={{ '--owner': seatMeta.color } as React.CSSProperties}
                      >
                        <BuiltModel industry={built.industry} level={built.level} />
                        <span className="foundry-slot-lvl">{built.level}</span>
                        {!built.flipped && built.resources > 0 && (
                          <span className="foundry-slot-res">
                            {built.industry === 'coal' && <ResourceIcon kind="coal" size={resIcoSize} />}
                            {built.industry === 'iron' && <ResourceIcon kind="iron" size={resIcoSize} />}
                            {built.industry === 'brewery' && <ResourceIcon kind="beer" size={resIcoSize} />}
                            {built.resources}
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>
              </button>
            );
          })}

          {FOUNDRY_MERCHANTS.filter((m) => foundryIsMerchantActive(m.id, view.playerCount)).map((m) => {
            const ms = view.merchants[m.id];
            const isSelected = selectedCityId === m.id;
            const isCand = candidateCities.has(m.id);
            return (
              <button
                key={m.id}
                type="button"
                aria-label={`${m.name} · 首卖${FOUNDRY_MERCHANT_BONUS_LABEL[m.bonus]}`}
                data-selected={isSelected || undefined}
                data-candidate={isCand || undefined}
                onClick={() => {
                  onSelectCity(m.id);
                  onOpenCityModal(m.id);
                }}
                className="foundry-merchant-node"
                style={{
                  left: `${(m.x / FOUNDRY_CANVAS_W) * 100}%`,
                  top: `${(m.y / FOUNDRY_CANVAS_H) * 100}%`,
                }}
              >
                <div className="foundry-merchant-head">
                  <Anchor size={compact ? 8 : 10} className="shrink-0" />
                  <span>{m.name.replace('商埠', '')}</span>
                </div>
                <div className="foundry-merchant-slots">
                  {ms?.slots.map((slot, idx) => (
                    <span key={idx} className="foundry-merchant-chip" data-beer={slot.hasBeer || undefined}>
                      {slot.good === 'blank' ? (
                        <span className="foundry-merchant-blank" title="停收槽位" />
                      ) : slot.good === 'any' ? (
                        <Sparkles size={compact ? 9 : 11} className="text-amber-700" aria-label="全品收购" />
                      ) : (
                        <IndustryIcon industry={slot.good} size={compact ? 10 : 13} />
                      )}
                      {slot.hasBeer && <ResourceIcon kind="beer" size={compact ? 9 : 11} />}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
