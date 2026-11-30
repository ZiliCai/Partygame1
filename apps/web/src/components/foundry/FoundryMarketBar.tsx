import {
  FOUNDRY_COAL_MAX,
  FOUNDRY_IRON_MAX,
  foundryCoalPrice,
  foundryIronPrice,
  type FoundryView,
} from '@partygame/shared';
import { FOUNDRY_SEAT_META, ResourceIcon } from './FoundryPieces';

export function FoundryMarketBar({ view }: { view: FoundryView }) {
  const coalBuy = foundryCoalPrice(view.coalMarket);
  const coalSell = view.coalMarket >= FOUNDRY_COAL_MAX ? null : foundryCoalPrice(view.coalMarket + 1);
  const ironBuy = foundryIronPrice(view.ironMarket);
  const ironSell = view.ironMarket >= FOUNDRY_IRON_MAX ? null : foundryIronPrice(view.ironMarket + 1);

  return (
    <div className="foundry-market-grid">
      {/* Coal Market */}
      <div className="foundry-market-box">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold text-[#2C241D]">
            <ResourceIcon kind="coal" size={16} /> 煤炭市场
            <span className="font-normal text-[#786B5D] tabular-nums">({view.coalMarket}/{FOUNDRY_COAL_MAX})</span>
          </span>
          <span className="text-[11px] font-bold text-[#292524] tabular-nums">
            买 £{coalBuy} {coalSell ? `· 卖 £${coalSell}` : '· 满槽'}
          </span>
        </div>
        <div className="foundry-market-pips" aria-label={`煤炭库存 ${view.coalMarket}`}>
          {Array.from({ length: FOUNDRY_COAL_MAX }).map((_, idx) => (
            <span
              key={idx}
              className="foundry-market-pip"
              data-kind="coal"
              data-filled={idx < view.coalMarket || undefined}
            />
          ))}
        </div>
      </div>

      {/* Iron Market */}
      <div className="foundry-market-box">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold text-[#9A3412]">
            <ResourceIcon kind="iron" size={16} /> 钢铁市场
            <span className="font-normal text-[#786B5D] tabular-nums">({view.ironMarket}/{FOUNDRY_IRON_MAX})</span>
          </span>
          <span className="text-[11px] font-bold text-[#C2410C] tabular-nums">
            买 £{ironBuy} {ironSell ? `· 卖 £${ironSell}` : '· 满槽'}
          </span>
        </div>
        <div className="foundry-market-pips" aria-label={`钢铁库存 ${view.ironMarket}`}>
          {Array.from({ length: FOUNDRY_IRON_MAX }).map((_, idx) => (
            <span
              key={idx}
              className="foundry-market-pip"
              data-kind="iron"
              data-filled={idx < view.ironMarket || undefined}
            />
          ))}
        </div>
      </div>

      {/* Next-round turn order preview */}
      <div className="foundry-market-box foundry-order-box">
        <div className="flex items-center justify-between text-[11px] font-bold text-[#5C4F42] mb-1">
          <span>本轮顺位与消费（少花下轮先）</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {view.turnOrder.map((seat, idx) => {
            const p = view.players[seat];
            const meta = FOUNDRY_SEAT_META[seat % FOUNDRY_SEAT_META.length];
            const active = view.currentSeat === seat && view.phase !== 'finished';
            return (
              <span
                key={seat}
                className="foundry-order-pill"
                data-active={active || undefined}
                style={{
                  borderColor: active ? meta.color : undefined,
                  backgroundColor: active ? meta.bg : undefined,
                }}
              >
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: meta.color }} />
                <span className="[overflow-wrap:anywhere]">{idx + 1}.{p.nickname}</span>
                <span className="font-extrabold text-[#78350F] tabular-nums">£{p.spent}</span>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
