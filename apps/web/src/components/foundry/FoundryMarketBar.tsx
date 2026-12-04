import { useState } from 'react';
import {
  FOUNDRY_COAL_MAX,
  FOUNDRY_IRON_MAX,
  foundryCoalPrice,
  foundryIronPrice,
  type FoundryView,
} from '@partygame/shared';
import { ChevronRight } from 'lucide-react';
import { DetailSheet } from '../GrowthArt';
import { ResourceIcon } from './FoundryPieces';

type MarketKind = 'coal' | 'iron';

function market(view: FoundryView, kind: MarketKind) {
  const max = kind === 'coal' ? FOUNDRY_COAL_MAX : FOUNDRY_IRON_MAX;
  const count = kind === 'coal' ? view.coalMarket : view.ironMarket;
  const price = kind === 'coal' ? foundryCoalPrice : foundryIronPrice;
  return {
    max,
    count,
    buy: price(count),
    sell: count >= max ? null : price(count + 1),
    empty: kind === 'coal' ? 8 : 6,
  };
}

/**
 * Coal and iron markets folded into one slim row: cube, stock and buying price.
 * Tap either for the full price track and how buying and selling work.
 */
export function FoundryMarketBar({ view }: { view: FoundryView }) {
  const [open, setOpen] = useState<MarketKind | null>(null);
  return (
    <>
      <div className="foundry-market-strip">
        {(['coal', 'iron'] as const).map((kind) => {
          const m = market(view, kind);
          return (
            <button
              key={kind}
              type="button"
              className="foundry-market-chip"
              data-kind={kind}
              onClick={() => setOpen(kind)}
              aria-label={`${kind === 'coal' ? '煤炭' : '钢铁'}市场：库存 ${m.count}/${m.max}，买价 £${m.buy}`}
            >
              <ResourceIcon kind={kind} size={18} />
              <span className="foundry-market-stock">
                {m.count}
                <small>/{m.max}</small>
              </span>
              <span className="foundry-market-price">买 £{m.buy}</span>
              <ChevronRight size={13} className="ml-auto text-[#A89A88]" />
            </button>
          );
        })}
      </div>

      {open && <MarketSheet view={view} kind={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function MarketSheet({ view, kind, onClose }: { view: FoundryView; kind: MarketKind; onClose: () => void }) {
  const m = market(view, kind);
  const name = kind === 'coal' ? '煤炭市场' : '钢铁市场';
  // Two spaces per price, cheapest on the left; the market fills from the dear end.
  const slots = Array.from({ length: m.max }, (_, i) => ({ price: 1 + Math.floor(i / 2), filled: i >= m.max - m.count }));
  return (
    <DetailSheet onClose={onClose}>
      <div className="flex flex-col items-center gap-1">
        <ResourceIcon kind={kind} size={40} />
        <p className="text-base font-extrabold text-[#2C241D]">{name}</p>
        <p className="text-xs text-[#786B5D] tabular-nums">
          库存 {m.count}/{m.max}
        </p>
      </div>
      <div className="mt-3 grid gap-1" style={{ gridTemplateColumns: `repeat(${m.max / 2}, minmax(0, 1fr))` }}>
        {Array.from({ length: m.max / 2 }, (_, col) => (
          <div key={col} className="flex flex-col items-center gap-0.5">
            {[slots[col * 2], slots[col * 2 + 1]].map((s, j) => (
              <span key={j} className="foundry-market-cell" data-kind={kind} data-filled={s.filled || undefined} />
            ))}
            <span className="text-[10px] font-bold text-[#786B5D] tabular-nums">£{col + 1}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-left">
        <div className="rounded-xl bg-[#FAF5EC] px-3 py-2">
          <p className="text-[11px] font-bold text-[#786B5D]">从市场买</p>
          <p className="text-lg font-extrabold text-[#2C241D] tabular-nums">£{m.buy}</p>
        </div>
        <div className="rounded-xl bg-[#FAF5EC] px-3 py-2">
          <p className="text-[11px] font-bold text-[#786B5D]">卖进市场</p>
          <p className="text-lg font-extrabold text-[#2C241D] tabular-nums">{m.sell === null ? '已满' : `£${m.sell}`}</p>
        </div>
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-[#786B5D] text-left">
        建造或铺路要用{kind === 'coal' ? '煤' : '铁'}时，先用地图上{kind === 'coal' ? '连通' : '任意'}的
        {kind === 'coal' ? '煤矿' : '铁厂'}，不够才从这里买，越买越贵；市场空了每块按 £{m.empty} 买。
        {kind === 'coal' ? '新建的煤矿如果连到商埠，' : '新建的铁厂'}会先把产出卖进市场换钱，市场越空卖得越贵。
      </p>
    </DetailSheet>
  );
}
