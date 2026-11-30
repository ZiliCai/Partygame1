import { CarFront, CloudFog, DoorClosed, DoorOpen, Ship, Sparkles, Sun, TrainFront, Wind } from 'lucide-react';
import { MONO_SEAT_META } from './MonoPieces';
import {
  monoCalcRent,
  monoFestivalMultiplier,
  monoGateOpen,
  monoGroupPlace,
  monoMetroTargets,
  monoWindName,
  type MonoAction,
  type MonoMapDef,
  type MonoPlayerView,
  type MonoView,
} from '@partygame/shared';

/** One-line rules for each feature a map has; shared by the lobby and the in-game rules panel. */
export function monoFeatureRules(map: MonoMapDef): { title: string; text: string }[] {
  const f = map.features;
  if (!f) return [];
  const c = map.currency;
  const out: { title: string; text: string }[] = [];
  if (f.gate) out.push({
    title: '城门开合',
    text: `${f.gate.name}单数回合开、双数回合关。关门时不能从${map.nodes[f.gate.from].name}拐进${map.nodes[f.gate.to].name}，只能沿城墙绕行。`,
  });
  if (f.festival) out.push({
    title: f.festival.name,
    text: `每 ${f.festival.every} 回合换一个片区办灯会，灯会片区的地产租金 ×${f.festival.multiplier}，同一片区不连办两次。`,
  });
  if (f.metro) out.push({
    title: '地铁换乘',
    text: `停在${f.metro.stations.map(i => map.nodes[i].name).join('、')}时，可以付 ${c}${f.metro.fare} 坐到另一个站，按那一站结算，途中不领工薪。`,
  });
  if (f.wind) out.push({
    title: '爱琴海海风',
    text: `每回合公布海况：大风时${map.nodes[f.wind.closes[0]].name}的跳岛航线停航；微风时，走海路的这次移动多行 1 格。`,
  });
  if (f.portFee) out.push({
    title: '港口船费',
    text: `走海路经过${f.portFee.ports.map(i => map.nodes[i].name).join('、')}时，付给港口主人 ${c}${f.portFee.fee}（主人有两个以上港口时 ${c}${f.portFee.feeMany}），每次移动最多付一次。`,
  });
  if (f.fog) out.push({
    title: '伦敦雾',
    text: `每回合约有 ${Math.round(f.fog.chance * 100)}% 的机会起雾。雾天看不清岔路，到岔口时系统随机选一条路走。`,
  });
  if (f.congestion) out.push({
    title: f.congestion.name,
    text: `掷骰移动时从外面开进${f.congestion.zone.map(i => map.nodes[i].name).join('、')}这一带，付 ${c}${f.congestion.fee}，每次移动最多一次。`,
  });
  return out;
}

/** Live feature state for the status bar, so players see the rule of the round without opening anything. */
export function FeatureChips({ map, view }: { map: MonoMapDef; view: MonoView }) {
  const f = map.features;
  if (!f || !view.feat) return null;
  const chip = 'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold';
  const gateOpen = monoGateOpen(view.round);
  const festival = view.feat.festival;
  return <>
    {f.gate && <span className={chip + (gateOpen ? ' bg-emerald-50 text-emerald-800' : ' bg-stone-200 text-stone-700')}
      title={gateOpen ? '本回合可以走捷径' : '本回合捷径关闭'}>
      {gateOpen ? <DoorOpen size={13} /> : <DoorClosed size={13} />}{f.gate.name}{gateOpen ? '开' : '关'}
    </span>}
    {f.festival && festival && <span className={chip + ' bg-rose-50 text-rose-800'}>
      <Sparkles size={13} />{f.festival.name} · {monoGroupPlace(map, festival.group)} · 还剩 {Math.max(1, festival.until - view.round)} 回合
    </span>}
    {f.fog && <span className={chip + (view.feat.fog ? ' bg-slate-200 text-slate-700' : ' bg-amber-50 text-amber-800')}
      title={view.feat.fog ? '雾天到岔口随机走' : '晴天可以自己选路'}>
      {view.feat.fog ? <CloudFog size={13} /> : <Sun size={13} />}{view.feat.fog ? '大雾 · 岔路随机' : '晴'}
    </span>}
    {f.congestion && <span className={chip + ' bg-rose-50 text-rose-800'} title={f.congestion.name}>
      <CarFront size={13} />拥堵费 {map.currency}{f.congestion.fee}
    </span>}
    {f.wind && view.feat.wind && <span className={chip + (view.feat.wind === 'gale' ? ' bg-slate-200 text-slate-800'
      : view.feat.wind === 'breeze' ? ' bg-sky-50 text-sky-800' : ' bg-cyan-50 text-cyan-800')}>
      <Wind size={13} />{monoWindName(view.feat.wind)}
    </span>}
  </>;
}

export function MetroPanel({ map, view, me, busy, onAction }: {
  map: MonoMapDef;
  view: MonoView;
  me: MonoPlayerView;
  busy: boolean;
  onAction: (action: MonoAction) => Promise<void>;
}) {
  const metro = map.features?.metro;
  if (!metro) return null;
  const describe = (tile: number) => {
    const st = view.tiles[tile];
    if (st.owner === null) return '无主 · 可购 ' + map.currency + map.nodes[tile].price;
    if (st.owner === me.seatIndex) return '自己的站';
    if (st.mortgaged) return '已抵押 · 免租';
    const owner = view.players.find(p => p.seatIndex === st.owner);
    return `${owner?.nickname ?? ''} 的站 · 付租 ${map.currency}${monoCalcRent(map, view.tiles, tile, 7)}`;
  };
  return <section className="mono-route-panel" aria-label="地铁换乘">
    <h3 aria-live="polite" className="mb-1 flex items-center gap-1.5 text-sm font-bold"><TrainFront size={16} /> 要不要坐地铁？</h3>
    <p className="mb-2 text-[11px] text-[#6B5C4C]">付 {map.currency}{metro.fare} 坐到另一站，按那一站结算；不坐就按「{map.nodes[me.pos].name}」结算。</p>
    <div className="grid grid-cols-2 gap-1.5">
      <button type="button" disabled={busy} onClick={() => void onAction({ type: 'skip_metro' })}
        className="min-h-11 rounded-lg border border-[#CDBFA8] bg-white px-2 py-1 text-left leading-tight">
        <strong className="block text-xs">不坐，留在这里</strong>
        <span className="text-[11px]">{describe(me.pos)}</span>
      </button>
      {monoMetroTargets(map, me.pos).map(to => <button key={to} type="button" disabled={busy}
        onClick={() => void onAction({ type: 'ride_metro', to })}
        className="min-h-11 rounded-lg border border-[#A98246] bg-[#FFF7E8] px-2 py-1 text-left leading-tight">
        <strong className="block text-xs">{map.nodes[to].name}</strong>
        <span className="text-[11px]">{describe(to)}</span>
      </button>)}
    </div>
  </section>;
}

/** Small corner marks on a tile for map features: lanterns, metro, a ship in the owner's colour. */
export function FeatureBadges({ map, view, tile }: { map: MonoMapDef; view: MonoView; tile: number }) {
  const f = map.features;
  if (!f) return null;
  const festival = monoFestivalMultiplier(map, view.feat, tile) > 1;
  const metro = f.metro?.stations.includes(tile);
  const port = f.portFee?.ports.includes(tile);
  const zone = f.congestion?.zone.includes(tile);
  if (!festival && !metro && !port && !zone) return null;
  const owner = view.tiles[tile].owner;
  const sail = owner !== null ? MONO_SEAT_META[owner % MONO_SEAT_META.length].color : '#F6F1E4';
  return <span className="mono-feat-badges" aria-hidden="true">
    {festival && <span className="mono-lanterns"><i /><i /><i /></span>}
    {metro && <span className="mono-feat-badge mono-feat-metro" title="地铁站"><TrainFront /></span>}
    {port && <span className="mono-feat-badge mono-feat-port" title="港口"><Ship style={{ fill: sail }} /></span>}
    {zone && <span className="mono-feat-badge mono-feat-zone" title="拥堵收费区"><CarFront /></span>}
  </span>;
}
