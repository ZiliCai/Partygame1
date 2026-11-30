import { useMemo, useState } from 'react';
import { ArrowLeftRight, X } from 'lucide-react';
import {
  monoGetMap,
  monoGroupHasHouses,
  type MonoAction,
  type MonoView,
} from '@partygame/shared';
import { PawnToken } from './MonoPieces';

interface Props {
  view: MonoView;
  mySeatIndex: number;
  onClose: () => void;
  onSubmit: (action: MonoAction) => Promise<void>;
  busy: boolean;
}

export function MonoTradeModal({ view, mySeatIndex, onClose, onSubmit, busy }: Props) {
  const map = monoGetMap(view.mapId);
  const opponents = useMemo(
    () => view.players.filter((p) => !p.bankrupt && p.seatIndex !== mySeatIndex),
    [view.players, mySeatIndex],
  );
  const me = view.players.find((p) => p.seatIndex === mySeatIndex);
  const [toSeat, setToSeat] = useState<number>(opponents[0]?.seatIndex ?? -1);
  const [giveCash, setGiveCash] = useState(0);
  const [wantCash, setWantCash] = useState(0);
  const [giveTiles, setGiveTiles] = useState<number[]>([]);
  const [wantTiles, setWantTiles] = useState<number[]>([]);

  const target = opponents.find((p) => p.seatIndex === toSeat) ?? opponents[0] ?? null;

  const tradableTilesFor = (seat: number) =>
    map.nodes.filter((def, idx) => {
      const st = view.tiles[idx];
      if (!st || st.owner !== seat) return false;
      if (!def.price || st.mortgaged) return false;
      if (def.group && monoGroupHasHouses(map, view.tiles, def.group)) return false;
      return true;
    });

  const myTiles = useMemo(() => tradableTilesFor(mySeatIndex), [view.tiles, mySeatIndex]);
  const targetTiles = useMemo(
    () => (target ? tradableTilesFor(target.seatIndex) : []),
    [view.tiles, target],
  );

  const toggleTile = (list: number[], setList: (v: number[]) => void, idx: number) => {
    setList(list.includes(idx) ? list.filter((x) => x !== idx) : [...list, idx]);
  };

  if (!me || !target) return null;

  const validOffer =
    (giveCash > 0 || giveTiles.length > 0) &&
    (wantCash > 0 || wantTiles.length > 0) &&
    giveCash <= me.cash &&
    wantCash <= target.cash;

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-3xl bg-[#FFFDF8] border border-[#E5DAC5] shadow-xl p-4 sm:p-5 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <ArrowLeftRight size={17} />
            </span>
            <div>
              <h3 className="font-bold text-base text-[#2C241D]">发起地产交易</h3>
              <p className="text-[11px] text-[#786B5D]">仅未盖房地块可交易 · 本回合还可报价 {Math.max(0, 2 - view.tradesThisTurn)} 次</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-xl text-[#786B5D] hover:bg-[#F3EDE2] cursor-pointer">
            <X size={18} />
          </button>
        </div>

        {/* Select Recipient */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[#5C4F42]">交易对象</label>
          <div className="flex flex-wrap gap-2">
            {opponents.map((opp) => (
              <button
                key={opp.seatIndex}
                type="button"
                onClick={() => {
                  setToSeat(opp.seatIndex);
                  setWantTiles([]);
                  setWantCash(0);
                }}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold border transition cursor-pointer ${
                  target.seatIndex === opp.seatIndex
                    ? 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]'
                    : 'border-[#E5DAC5] bg-white text-[#5C4F42]'
                }`}
              >
                <PawnToken seatIndex={opp.seatIndex} size={14} />
                <span className="[overflow-wrap:anywhere]">{opp.nickname}</span>
                <span className="text-[11px] opacity-75">({map.currency}{opp.cash})</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          {/* My Offer */}
          <div className="rounded-2xl border border-[#E5DAC5] bg-[#FAF6EE] p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#2C241D]">我方出价</span>
              <span className="text-[11px] text-[#786B5D]">余额 {map.currency}{me.cash}</span>
            </div>
            <label className="block text-[11px] text-[#5C4F42]">
              现金筹码（{map.currency}）
              <input
                type="number"
                min={0}
                max={me.cash}
                step={20}
                value={giveCash}
                onChange={(e) => setGiveCash(Math.max(0, Math.min(me.cash, Number(e.target.value) || 0)))}
                className="ml-1.5 w-24 rounded-lg border border-[#DFD2BC] bg-white px-2 py-1 text-xs font-bold text-[#2C241D]"
              />
            </label>
            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-[#5C4F42]">可出让地块：</p>
              {myTiles.length === 0 ? (
                <p className="text-[11px] text-[#8C7E6F]">暂无可交易空地</p>
              ) : (
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                  {myTiles.map((def) => {
                    const checked = giveTiles.includes(def.index);
                    const gm = def.group ? map.groups[def.group] : null;
                    return (
                      <button
                        key={def.index}
                        type="button"
                        onClick={() => toggleTile(giveTiles, setGiveTiles, def.index)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold border cursor-pointer ${
                          checked
                            ? 'bg-[#0F766E] text-white border-[#0F766E]'
                            : 'bg-white text-[#2C241D] border-[#DFD2BC]'
                        }`}
                      >
                        {gm && <span className="w-2 h-2 rounded-xs shrink-0" style={{ backgroundColor: gm.color }} />}
                        {def.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Target Request */}
          <div className="rounded-2xl border border-[#E5DAC5] bg-[#FAF6EE] p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#2C241D]">交换对方</span>
              <span className="text-[11px] text-[#786B5D]">余额 {map.currency}{target.cash}</span>
            </div>
            <label className="block text-[11px] text-[#5C4F42]">
              对方现金（{map.currency}）
              <input
                type="number"
                min={0}
                max={target.cash}
                step={20}
                value={wantCash}
                onChange={(e) => setWantCash(Math.max(0, Math.min(target.cash, Number(e.target.value) || 0)))}
                className="ml-1.5 w-24 rounded-lg border border-[#DFD2BC] bg-white px-2 py-1 text-xs font-bold text-[#2C241D]"
              />
            </label>
            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-[#5C4F42]">索要地块：</p>
              {targetTiles.length === 0 ? (
                <p className="text-[11px] text-[#8C7E6F]">对方暂无可交易空地</p>
              ) : (
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                  {targetTiles.map((def) => {
                    const checked = wantTiles.includes(def.index);
                    const gm = def.group ? map.groups[def.group] : null;
                    return (
                      <button
                        key={def.index}
                        type="button"
                        onClick={() => toggleTile(wantTiles, setWantTiles, def.index)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold border cursor-pointer ${
                          checked
                            ? 'bg-[#D97706] text-white border-[#D97706]'
                            : 'bg-white text-[#2C241D] border-[#DFD2BC]'
                        }`}
                      >
                        {gm && <span className="w-2 h-2 rounded-xs shrink-0" style={{ backgroundColor: gm.color }} />}
                        {def.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#DFD2BC] bg-white text-xs font-bold text-[#5C4F42] cursor-pointer"
          >
            取消
          </button>
          <button
            type="button"
            disabled={busy || !validOffer}
            onClick={async () => {
              await onSubmit({
                type: 'offer_trade',
                toSeat: target.seatIndex,
                giveCash,
                wantCash,
                giveTiles,
                wantTiles,
              });
              onClose();
            }}
            className="px-4 py-2 rounded-xl bg-[#D97706] text-white text-xs font-bold disabled:opacity-45 cursor-pointer"
          >
            发送交易报价
          </button>
        </div>
      </div>
    </div>
  );
}
