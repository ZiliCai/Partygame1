import { useLayoutEffect, useRef } from 'react';
import { X } from 'lucide-react';
import {
  MONO_BAIL_COST, MONO_COLOR_META, monoCalcRent, monoFestivalMultiplier, monoGroupPlace, monoCanBuild, monoCanMortgage, monoCanSellHouse,
  monoCanUnmortgage, monoGetMap, monoHouseSellRefund, monoMortgageValue, monoUnmortgageCost,
  type MonoAction, type MonoMapDef, type MonoNode, type MonoView,
} from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { mapPainted, tileArt } from './NanjingTile';
import { TileBadge } from './TileBadge';
import { Building, RegionEmblem } from './MonoLot';

function describeTile(map: MonoMapDef, node: MonoNode, view: MonoView) {
  switch (node.kind) {
    case 'sight': return `停在这里可领取游览补贴 ${map.currency}${map.sightBonus ?? 50}。`;
    case 'go': return `经过或停在这里可领工薪 ${map.currency}${map.salary}，每次移动最多领一次。`;
    case 'chance': return '抽一张机会卡，按卡面指示移动棋子或结算收支。';
    case 'fate': return '抽一张命运卡，按卡面指示结算城市事件。';
    case 'tax': return `${node.taxOnPass ? '经过或停在这里' : '停在这里'}需缴纳 ${map.currency}${node.taxAmount}。`;
    case 'jail': return `正常抵达只作探视。被送入暂留区后，可掷对子、使用免拘证或付 ${map.currency}${MONO_BAIL_COST} 离开。`;
    case 'gotojail': return '直接前往暂留区，移送途中不领工薪。';
    case 'free': return view.config.freeParkingPot ? `停在这里可领取奖池中的 ${map.currency}${view.pot}。` : '在这里免费歇脚。';
  }
}

function rentSchedule(map: MonoMapDef, node: MonoNode) {
  if (node.rents) {
    const [base, ...built] = node.rents;
    return [base, base * 2, ...built].map((value, i) => ({
      label: ['空地', '集齐同色', '1 栋', '2 栋', '3 栋', '4 栋', '酒店'][i], value,
    }));
  }
  if (node.kind === 'station') return map.stationRents.map((value, i) => ({ label: `${i + 1} 座车站`, value }));
  if (node.kind === 'utility') return (map.utilityMultipliers ?? []).map((value, i) => ({ label: `${i + 1} 处事业`, value }));
  return [];
}

export function TileDetails({
  view,
  tileIdx,
  mySeatIndex,
  onAction,
  onClose,
  busy,
}: {
  view: MonoView;
  tileIdx: number;
  mySeatIndex: number | null;
  onAction: (action: MonoAction) => Promise<void>;
  onClose: () => void;
  busy: boolean;
}) {
  const map = monoGetMap(view.mapId);
  const def = map.nodes[tileIdx];
  const st = view.tiles[tileIdx];
  const me = mySeatIndex !== null ? view.players.find((p) => p.seatIndex === mySeatIndex) : null;
  const owner = st?.owner !== null && st?.owner !== undefined
    ? view.players.find((p) => p.seatIndex === st.owner) ?? null
    : null;
  const groupMeta = def.group ? map.groups[def.group] : null;
  const isMyManageOrDebt =
    mySeatIndex !== null &&
    (view.debt?.debtor ?? view.currentSeat) === mySeatIndex &&
    (view.phase === 'manage' || view.phase === 'debt');
  const buildErr = me ? monoCanBuild(map, view.tiles, me.cash, mySeatIndex!, tileIdx, view.bank) : '不可操作';
  const sellErr = me ? monoCanSellHouse(map, view.tiles, mySeatIndex!, tileIdx) : '不可操作';
  const mortErr = me ? monoCanMortgage(map, view.tiles, mySeatIndex!, tileIdx) : '不可操作';
  const unmortErr = me ? monoCanUnmortgage(map, view.tiles, me.cash, mySeatIndex!, tileIdx) : '不可操作';
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  const festivalMult = monoFestivalMultiplier(map, view.feat, tileIdx);
  // Show the rent players will actually pay during the festival.
  const schedule = rentSchedule(map, def).map(row => festivalMult > 1 ? { ...row, value: Math.round(row.value * festivalMult) } : row);
  const featureNotes: string[] = [];
  const f = map.features;
  if (f?.metro?.stations.includes(tileIdx)) featureNotes.push(`地铁站：停在这里可以付 ${map.currency}${f.metro.fare} 换乘到另一个地铁站，按那一站结算。`);
  if (f?.portFee?.ports.includes(tileIdx)) featureNotes.push(`港口：别人走海路经过这里，要付给主人船费 ${map.currency}${f.portFee.fee}（主人有两个以上港口时 ${map.currency}${f.portFee.feeMany}）。`);
  if (f?.festival && festivalMult > 1 && view.feat?.festival) featureNotes.push(`${f.festival.name}正在「${monoGroupPlace(map, view.feat.festival.group)}」举办，租金 ×${f.festival.multiplier}，还剩 ${Math.max(1, view.feat.festival.until - view.round)} 回合。`);
  if (f?.gate && (f.gate.from === tileIdx || f.gate.to === tileIdx)) featureNotes.push(`${f.gate.name}在这里：单数回合开、双数回合关。`);
  const unitRent = Math.round(monoCalcRent(map, view.tiles, tileIdx, 1) * festivalMult);
  const currentTier = owner && !st.mortgaged ? (def.rents && st.houses > 0
    ? st.houses + 1 : schedule.findIndex(row => row.value === unitRent)) : -1;
  const region = map.regions.find(r => r.nodes.includes(tileIdx));
  const colorGroup = def.group ? MONO_COLOR_META[def.group as keyof typeof MONO_COLOR_META] : undefined;
  const description = describeTile(map, def, view);
  const money = (value: number) => map.currency + value;
  return (
    <dialog ref={dialog} className="mono-details" aria-labelledby="mono-details-name"
      onCancel={e => { e.preventDefault(); onClose(); }}
      onClick={e => {
        if (e.target !== e.currentTarget) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onClose();
      }}>
      <header className="mono-details-header">
        <div>
          <p>{map.name.split(' · ')[0]}{region && ' · ' + region.name}</p>
          <h2 id="mono-details-name">{def.name}</h2>
        </div>
        <button type="button" aria-label="关闭地块详情" onClick={onClose}><X size={19} /></button>
      </header>
      <div className="mono-details-body">
        <section className="mono-deed-summary">
          <div className="mono-deed-art" style={{ backgroundColor: groupMeta?.bg }}>
            {mapPainted(map) ? <img src={tileArt(map.id, def)} alt="" /> : <TileBadge def={def} />}
          </div>
          <div className="mono-deed-facts">
            {groupMeta && <strong className="mono-group-name">
              {map.shape === 'network'
                ? <>{map.art?.emblems ? <RegionEmblem map={map} group={def.group!} className="mono-group-emblem" />
                  : <i style={{ background: groupMeta.color }} />}{groupMeta.name}</>
                : <><i style={{ background: groupMeta.color }} />{colorGroup?.name ?? groupMeta.name}</>}
            </strong>}
            {def.price !== undefined && <dl>
              <div><dt>售价</dt><dd>{money(def.price)}</dd></div>
              {def.buildCost !== undefined && <div><dt>建房费</dt><dd>{money(def.buildCost)}</dd></div>}
              <div><dt>抵押价</dt><dd>{money(monoMortgageValue(map, tileIdx))}</dd></div>
            </dl>}
            {description && <p>{description}</p>}
            {featureNotes.map(note => <p key={note} className="mono-deed-feature">{note}</p>)}
          </div>
        </section>
        {def.price !== undefined && <div className="mono-deed-owner">
          {owner ? <>
            <AvatarBadge avatarId={owner.avatarId} size="sm" />
            <span>业主 <b>{owner.nickname}</b></span>
            <small>{st.mortgaged ? '已抵押 · 免租' : '未抵押'}{def.rents && (st.houses === 5 ? ' · 1 座酒店' : ` · ${st.houses} 栋小屋`)}</small>
            {def.rents && st.houses > 0 && <BuildingRow houses={st.houses} />}
          </> : <span>待售地块</span>}
        </div>}
        {schedule.length > 0 && <section className="mono-deed-rents">
          <h3>租金表{festivalMult > 1 && <small className="mono-deed-festival">灯会中 ×{festivalMult}</small>}</h3>
          <dl>{schedule.map(({ label, value }, i) => <div key={label} data-current={i === currentTier || undefined}>
            <dt>{def.rents && i >= 2 && <BuildingRow houses={i - 1} />}{label}{i === currentTier && <small>当前</small>}</dt>
            <dd>{def.kind === 'utility' ? `点数 × ${value}` : money(value)}</dd>
          </div>)}</dl>
        </section>}
      {isMyManageOrDebt && st?.owner === mySeatIndex && Boolean(def.price) && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {view.phase === 'manage' && def.kind === 'property' && (
            <button
              type="button"
              disabled={busy || buildErr !== null}
              title={buildErr ?? undefined}
              onClick={() => void onAction({ type: 'build', tile: tileIdx })}
              className="px-2.5 py-1.5 rounded-xl bg-[#0F766E] text-white font-bold text-[11px] disabled:opacity-40 cursor-pointer"
            >
              {buildErr ?? `${st.houses >= 4 ? '升建大酒店' : '加盖小屋'}（${map.currency}${def.buildCost}）`}
            </button>
          )}
          {sellErr === null && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onAction({ type: 'sell_house', tile: tileIdx })}
              className="px-2.5 py-1.5 rounded-xl bg-[#D97706] text-white font-bold text-[11px] disabled:opacity-40 cursor-pointer"
            >
              拆房折现 +{map.currency}{monoHouseSellRefund(map, tileIdx) * (st.houses === 5 && view.bank ? 5 - Math.min(4, view.bank.houses) : 1)}
            </button>
          )}
          {mortErr === null && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onAction({ type: 'mortgage', tile: tileIdx })}
              className="px-2.5 py-1.5 rounded-xl bg-[#475569] text-white font-bold text-[11px] disabled:opacity-40 cursor-pointer"
            >
              抵押筹资 +{map.currency}{monoMortgageValue(map, tileIdx)}
            </button>
          )}
          {view.phase === 'manage' && unmortErr === null && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onAction({ type: 'unmortgage', tile: tileIdx })}
              className="px-2.5 py-1.5 rounded-xl bg-[#2563EB] text-white font-bold text-[11px] disabled:opacity-40 cursor-pointer"
            >
              赎回地产 -{map.currency}{monoUnmortgageCost(map, tileIdx)}
            </button>
          )}
        </div>
      )}
      </div>
    </dialog>
  );
}

/** Little painted houses (or a hotel) matching what stands on the board for this many buildings. */
function BuildingRow({ houses }: { houses: number }) {
  return <span className="mono-deed-buildings" aria-hidden="true">
    {houses >= 5
      ? <span data-kind="hotel"><Building kind="hotel" /></span>
      : Array.from({ length: houses }, (_, i) => <span key={i} data-kind="house"><Building kind="house" /></span>)}
  </span>;
}
