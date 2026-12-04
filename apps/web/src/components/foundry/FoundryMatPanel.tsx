import {
  FOUNDRY_FLAT_MAT,
  FOUNDRY_INDUSTRIES,
  FOUNDRY_INDUSTRY_META,
  foundryCurrentTileDef,
  type FoundryIndustry,
  type FoundryView,
} from '@partygame/shared';
import { Lightbulb } from 'lucide-react';
import { BeerBarrel, CoalCube, FOUNDRY_SEAT_META, IndustryIcon, IronCube } from './FoundryPieces';

interface Props {
  view: FoundryView;
  inspectSeat: number;
  onChangeInspectSeat: (seat: number) => void;
  selectedIndustry: FoundryIndustry | null;
  onSelectIndustry: (ind: FoundryIndustry) => void;
}

export function FoundryMatPanel({
  view,
  inspectSeat,
  onChangeInspectSeat,
  selectedIndustry,
  onSelectIndustry,
}: Props) {
  const player = view.players[inspectSeat] ?? view.players[0];

  return (
    <div className="foundry-panel p-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-extrabold text-[#2C241D]">工业科技板</span>
        <div className="flex items-center gap-1 flex-wrap">
          {view.players.map((p) => {
            const meta = FOUNDRY_SEAT_META[p.seatIndex % FOUNDRY_SEAT_META.length];
            const isCur = p.seatIndex === inspectSeat;
            return (
              <button
                key={p.seatIndex}
                type="button"
                onClick={() => onChangeInspectSeat(p.seatIndex)}
                className="px-2 py-0.5 rounded-full text-[11px] font-bold border transition cursor-pointer"
                style={{
                  borderColor: isCur ? meta.color : '#E2D4BC',
                  backgroundColor: isCur ? meta.bg : '#FAF5EC',
                  color: isCur ? meta.color : '#6B5D4D',
                }}
              >
                <span className="block [overflow-wrap:anywhere]">{p.nickname}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
        {FOUNDRY_INDUSTRIES.map((ind) => {
          const consumed = player.mat[ind];
          const stack = FOUNDRY_FLAT_MAT[ind];
          const cur = foundryCurrentTileDef(ind, consumed);
          const meta = FOUNDRY_INDUSTRY_META[ind];
          const remaining = Math.max(0, stack.length - consumed);
          const eraBlocked = Boolean(
            cur && ((view.era === 'canal' && cur.railOnly) || (view.era === 'rail' && cur.canalOnly)),
          );
          const isPicked = selectedIndustry === ind;

          return (
            <button
              key={ind}
              type="button"
              onClick={() => onSelectIndustry(ind)}
              data-selected={isPicked || undefined}
              className="foundry-mat-card"
            >
              <div className="flex items-center justify-between gap-1 w-full">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#2C241D]">
                  <IndustryIcon industry={ind} size={22} />
                  {meta.name}
                </span>
                <span className="text-[10px] font-semibold text-[#786B5D] tabular-nums">
                  余 {remaining}/{stack.length}
                </span>
              </div>

              {cur ? (
                <div className="w-full text-left space-y-0.5 mt-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-extrabold text-[#78350F]">
                      L{cur.level} · £{cur.cost}
                    </span>
                    <span className="text-[10px] font-bold text-[#0F766E] tabular-nums">
                      {cur.vp}分 / +{cur.incomeGain}收
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] text-[#5C4F42] flex-wrap">
                    {cur.coalCost > 0 && (
                      <span className="inline-flex items-center gap-0.5">
                        <CoalCube size={12} />×{cur.coalCost}
                      </span>
                    )}
                    {cur.ironCost > 0 && (
                      <span className="inline-flex items-center gap-0.5">
                        <IronCube size={12} />×{cur.ironCost}
                      </span>
                    )}
                    {(cur.beerCost ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-0.5">
                        <BeerBarrel size={12} />×{cur.beerCost}
                      </span>
                    )}
                    {cur.noDevelop && (
                      <span className="inline-flex items-center gap-0.5 text-amber-800 font-bold" title="禁止研发跳过">
                        <Lightbulb size={10} /> 禁研
                      </span>
                    )}
                    {eraBlocked && (
                      <span className="rounded bg-rose-100 text-rose-700 px-1 font-bold">
                        {cur.railOnly ? '限铁路' : '限运河'}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-[#8C7E6F] mt-1">该线板块已清空</p>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
