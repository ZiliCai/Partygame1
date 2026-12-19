import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  FOUNDRY_CITY_MAP,
  FOUNDRY_MERCHANT_BONUS_LABEL,
  FOUNDRY_MERCHANT_MAP,
  type FoundryEra,
  type FoundryEvent,
  type FoundryView,
} from '@partygame/shared';
import {
  Banknote,
  ChevronRight,
  Compass,
  FlaskConical,
  Hammer,
  Layers,
  Route,
  ScrollText,
  SkipForward,
  Store,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { FOUNDRY_SEAT_META, IndustryIcon } from './FoundryPieces';

function eventIcon(e: FoundryEvent): ReactNode {
  const cls = 'w-3.5 h-3.5';
  switch (e.kind) {
    case 'era_start':
      return <Layers className={cls} />;
    case 'build':
      return <Hammer className={cls} />;
    case 'network':
      return <Route className={cls} />;
    case 'develop':
      return <FlaskConical className={cls} />;
    case 'sell':
      return <Store className={cls} />;
    case 'loan':
      return <Banknote className={cls} />;
    case 'scout':
      return <Compass className={cls} />;
    case 'pass':
      return <SkipForward className={cls} />;
    case 'liquidate':
      return <Trash2 className={cls} />;
    case 'era_score':
    case 'finish':
      return <Trophy className={cls} />;
    default:
      return <Layers className={cls} />;
  }
}

function eventSeats(e: FoundryEvent): number[] {
  if ('seat' in e) return [e.seat];
  if (e.kind === 'finish') return [e.winnerSeat];
  return [];
}

function eventTone(e: FoundryEvent): 'good' | 'warn' | undefined {
  if (e.kind === 'sell' || e.kind === 'era_score' || e.kind === 'finish') return 'good';
  if (e.kind === 'loan' || e.kind === 'liquidate') return 'warn';
  return undefined;
}

function renderEventBody(
  e: FoundryEvent,
  nameOf: (seat: number) => string,
  colorOf: (seat: number) => string,
): ReactNode {
  switch (e.kind) {
    case 'era_start':
      return (
        <span className="font-bold text-[#7C2D12]">
          {e.era === 'canal' ? '运河时代开启（第 1 轮每人 1 动）' : '铁路时代开启 · 清除运河与 1 级厂并重洗牌库'}
        </span>
      );
    case 'build': {
      const cname = FOUNDRY_CITY_MAP.get(e.cityId)?.name ?? e.cityId;
      return (
        <>
          <b className="foundry-log-name" style={{ color: colorOf(e.seat) }}>{nameOf(e.seat)}</b>
          <span>在</span>
          <span className="foundry-log-place">{cname}</span>
          <span>建</span>
          <span className="foundry-log-ind">
            <IndustryIcon industry={e.industry} size={16} />
            L{e.level}
          </span>
          <em className="foundry-log-badge" data-kind="cost">-£{e.cost}</em>
          {e.marketSold ? <em className="foundry-log-badge" data-kind="gain">售市×{e.marketSold}</em> : null}
        </>
      );
    }
    case 'network':
      return (
        <>
          <b className="foundry-log-name" style={{ color: colorOf(e.seat) }}>{nameOf(e.seat)}</b>
          <span>铺设 {e.edgeIds.length} 条{e.era === 'canal' ? '运河' : '铁路'}</span>
          <em className="foundry-log-badge" data-kind="cost">-£{e.cost}</em>
        </>
      );
    case 'develop':
      return (
        <>
          <b className="foundry-log-name" style={{ color: colorOf(e.seat) }}>{nameOf(e.seat)}</b>
          <span>{e.bonus ? '免费' : ''}研发</span>
          {e.items.map((x, idx) => (
            <span key={idx} className="foundry-log-ind">
              <IndustryIcon industry={x.industry} size={16} />
              L{x.level}
            </span>
          ))}
          {e.cost > 0 && <em className="foundry-log-badge" data-kind="cost">-£{e.cost}</em>}
        </>
      );
    case 'sell': {
      const mname = (FOUNDRY_MERCHANT_MAP.get(e.merchantId)?.name ?? e.merchantId).replace('商埠', '');
      const sumVp = e.items.reduce((acc, it) => acc + it.vp, 0);
      return (
        <>
          <b className="foundry-log-name" style={{ color: colorOf(e.seat) }}>{nameOf(e.seat)}</b>
          <span>经</span>
          <span className="foundry-log-place">{mname}</span>
          <span>售出 {e.items.length} 厂</span>
          <em className="foundry-log-badge" data-kind="gain">+{sumVp}分</em>
          {e.bonus && (
            <em className="foundry-log-badge" data-kind="bonus">{FOUNDRY_MERCHANT_BONUS_LABEL[e.bonus]}</em>
          )}
        </>
      );
    }
    case 'loan':
      return (
        <>
          <b className="foundry-log-name" style={{ color: colorOf(e.seat) }}>{nameOf(e.seat)}</b>
          <span>贷款</span>
          <em className="foundry-log-badge" data-kind="gain">+£{e.cash}</em>
          <span className="text-[#786B5D]">(收 {e.newIncome})</span>
        </>
      );
    case 'scout':
      return (
        <>
          <b className="foundry-log-name" style={{ color: colorOf(e.seat) }}>{nameOf(e.seat)}</b>
          <span>侦察弃 3 换双万能卡</span>
        </>
      );
    case 'pass':
      return (
        <>
          <b className="foundry-log-name" style={{ color: colorOf(e.seat) }}>{nameOf(e.seat)}</b>
          <span className="text-[#786B5D]">跳过本行动</span>
        </>
      );
    case 'round_end':
      return <span className="font-semibold text-[#5C4F42]">第 {e.round} 轮结算顺位并领收入</span>;
    case 'liquidate':
      return (
        <>
          <b className="foundry-log-name" style={{ color: colorOf(e.seat) }}>{nameOf(e.seat)}</b>
          <span>拆{FOUNDRY_CITY_MAP.get(e.cityId)?.name ?? e.cityId}工厂抵债</span>
          <em className="foundry-log-badge" data-kind="gain">+£{e.cash}</em>
        </>
      );
    case 'era_score':
      return (
        <span className="font-bold text-[#0F766E]">
          {e.era === 'canal' ? '运河时代计分：' : '铁路时代终局计分：'}
          {e.scores.map((s) => `${nameOf(s.seat)}+${s.linkVp + s.tileVp}`).join(' · ')}
        </span>
      );
    case 'finish':
      return (
        <>
          <span className="font-bold text-[#7C2D12]">终局获胜：</span>
          <b className="foundry-log-name" style={{ color: colorOf(e.winnerSeat) }}>{nameOf(e.winnerSeat)}</b>
        </>
      );
  }
}

interface GroupedLog {
  key: string;
  title: string;
  items: FoundryEvent[];
}

function groupEventsByRound(events: FoundryEvent[]): GroupedLog[] {
  const groups: GroupedLog[] = [];
  let era: FoundryEra = 'canal';
  let round = 1;
  let curMap = new Map<string, GroupedLog>();

  const getBucket = (eraVal: FoundryEra, rVal: number) => {
    const key = `${eraVal}-${rVal}`;
    let g = curMap.get(key);
    if (!g) {
      g = { key, title: `${eraVal === 'canal' ? '运河时代' : '铁路时代'} · 第 ${rVal} 轮`, items: [] };
      curMap.set(key, g);
      groups.push(g);
    }
    return g;
  };

  for (const e of events) {
    if (e.kind === 'era_start') {
      era = e.era;
      round = 1;
    }
    getBucket(era, round).items.push(e);
    if (e.kind === 'round_end') {
      round = e.round + 1;
    }
  }
  return groups.reverse();
}

function LogRow({
  e,
  mySeatIndex,
  nameOf,
  colorOf,
  fresh,
}: {
  e: FoundryEvent;
  mySeatIndex: number | null;
  nameOf: (seat: number) => string;
  colorOf: (seat: number) => string;
  fresh?: boolean;
}) {
  const mine = mySeatIndex !== null && eventSeats(e).includes(mySeatIndex);
  return (
    <li
      className="foundry-log-row"
      data-tone={eventTone(e)}
      data-mine={mine || undefined}
      data-fresh={fresh || undefined}
    >
      <span className="foundry-log-ico">{eventIcon(e)}</span>
      <span className="foundry-log-line">{renderEventBody(e, nameOf, colorOf)}</span>
    </li>
  );
}

/**
 * Compact industrial log card (Citadels frosted card + Railway vertical timeline).
 * Shows the 3 newest events; tapping opens the full frosted-glass modal grouped by era & round.
 */
export function FoundryLogCard({
  view,
  mySeatIndex,
}: {
  view: FoundryView;
  mySeatIndex: number | null;
}) {
  const [open, setOpen] = useState(false);
  const nameOf = (seat: number) =>
    seat === mySeatIndex ? '你' : view.players[seat]?.nickname ?? `玩家${seat + 1}`;
  const colorOf = (seat: number) =>
    FOUNDRY_SEAT_META[seat % FOUNDRY_SEAT_META.length].color;

  const latest = useMemo(() => view.events.slice(-3).reverse(), [view.events]);
  const newestSeq = view.events[view.events.length - 1]?.seq ?? 0;

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="foundry-logcard">
        <span className="foundry-logcard-head">
          <ScrollText className="w-3.5 h-3.5 text-[#7C2D12]" />
          <span>工业战报</span>
          <span className="foundry-logcard-pill">
            {view.era === 'canal' ? '运河' : '铁路'} · 第 {view.round} 轮
          </span>
          <span className="foundry-logcard-more">
            全部 ({view.events.length})
            <ChevronRight className="w-3.5 h-3.5" />
          </span>
        </span>
        {latest.length === 0 ? (
          <span className="text-xs text-[#786B5D]">对局即将开始…</span>
        ) : (
          <ol className="foundry-log-timeline">
            {latest.map((e) => (
              <LogRow
                key={e.seq}
                e={e}
                mySeatIndex={mySeatIndex}
                nameOf={nameOf}
                colorOf={colorOf}
                fresh={e.seq === newestSeq}
              />
            ))}
          </ol>
        )}
      </button>

      {open && (
        <FoundryLogModal
          view={view}
          mySeatIndex={mySeatIndex}
          nameOf={nameOf}
          colorOf={colorOf}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function FoundryLogModal({
  view,
  mySeatIndex,
  nameOf,
  colorOf,
  onClose,
}: {
  view: FoundryView;
  mySeatIndex: number | null;
  nameOf: (seat: number) => string;
  colorOf: (seat: number) => string;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => ev.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const groups = useMemo(() => groupEventsByRound(view.events), [view.events]);

  return (
    <div className="foundry-modal-backdrop" onClick={onClose}>
      <div className="foundry-log-glass" role="dialog" aria-label="全部工业战报" onClick={(ev) => ev.stopPropagation()}>
        <div className="foundry-glass-head">
          <ScrollText className="w-4 h-4 text-[#7C2D12]" />
          <h3 className="text-sm font-extrabold text-[#2C241D]">工业战报总览</h3>
          <span className="ml-auto text-[11px] text-[#786B5D]">按时代与轮次分组</span>
          <button type="button" onClick={onClose} aria-label="关闭" className="p-1 rounded-lg hover:bg-[#F3EDE2] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="foundry-glass-body space-y-3">
          {groups.map((g) => (
            <section key={g.key} className="space-y-1.5">
              <h4 className="text-[11px] font-extrabold text-[#786B5D] px-1">{g.title}</h4>
              <ol className="foundry-log-timeline">
                {[...g.items].reverse().map((e) => (
                  <LogRow
                    key={e.seq}
                    e={e}
                    mySeatIndex={mySeatIndex}
                    nameOf={nameOf}
                    colorOf={colorOf}
                  />
                ))}
              </ol>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

export function FoundryRulesModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3" onClick={onClose}>
      <div
        className="w-full max-w-lg max-h-[85svh] overflow-y-auto rounded-2xl border border-[#DFD2BC] bg-[#FFFDF8] p-4 shadow-xl text-xs text-[#2C241D] space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#EDE4D3] pb-2">
          <h3 className="text-base font-extrabold text-[#7C2D12]">《工业革命：伯明翰》速查指南</h3>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-[#F3EDE2] cursor-pointer">
            <X size={16} />
          </button>
        </div>
        <div className="space-y-2 leading-relaxed">
          <p><strong>1. 核心轮次与顺位：</strong>运河时代第 1 轮每人 1 动，之后每轮 2 动。每轮结束时<strong>按本轮花钱从少到多</strong>重排下轮顺位，并按收入轨领取现金。每动须打 1 张手牌（用两张废牌可当万能地点卡建造）。</p>
          <p><strong>2. 六大行动：</strong>
            <br />• <b>建造</b>：地点卡可直建指定城；工业卡须建在己方网络内（开局场上无建筑无路时任选空位）。点地图城市可直接看放大插画并一键建造。
            <br />• <b>连通</b>：运河时代 £3 铺 1 条运河；铁路时代 £5+1 煤铺 1 条，或 £15+2 煤+1 酒铺 2 条铁路。
            <br />• <b>研发</b>：耗 1–2 铁移除面板最低级 1–2 枚板块（带灯泡的 1/3 级陶器不可跳过）。
            <br />• <b>销售</b>：连通对应商埠，消耗啤酒将任意座己方棉纺/工艺品/陶器翻面并得高额收入与分数；用商埠酒桶还可领一次首卖奖励！
            <br />• <b>贷款</b>：立刻 +£30，收入轨降 3 级（最低 -10）。
            <br />• <b>侦察</b>：手里无万能卡时，额外弃 2 张（共 3 张）换 1 张万能地点卡 + 1 张万能工业卡。</p>
          <p><strong>3. 时代交替与终局：</strong>牌库与全员手牌耗尽即结算连接分（己方线按两端已翻面工业连线分与商埠 +2 分合计）+ 已翻面工业分。运河末清除全部运河与 1 级厂、重洗全牌库开启铁路时代；铁路末再次计分决胜！</p>
        </div>
      </div>
    </div>
  );
}
