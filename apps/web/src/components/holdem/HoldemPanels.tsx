import { useState } from 'react';
import { BookOpen, ScrollText, X } from 'lucide-react';
import type { HoldemCard, HoldemView } from '@partygame/shared';
import { LogText, useLogMarker } from '../LogText';
import { RuleText } from '../RuleText';
import { HOLDEM_RULE_TERMS, PlayingCard } from './HoldemCards';

const LOG_TERMS = [
  '皇家同花顺', '同花顺', '四条', '葫芦', '同花', '顺子', '三条', '两对', '一对', '高牌',
  '主池', '边池1', '边池2', '边池3', '翻牌', '转牌', '河牌', '全下', '弃牌', '过牌',
];

function c(rank: number, suit: 0 | 1 | 2 | 3): HoldemCard {
  return suit * 13 + (rank - 2);
}

const HAND_RANK_GUIDE: Array<{ name: string; desc: string; sample: HoldemCard[] }> = [
  { name: '皇家同花顺', desc: '同花色的 10-J-Q-K-A，最大牌型', sample: [c(14, 0), c(13, 0), c(12, 0), c(11, 0), c(10, 0)] },
  { name: '同花顺', desc: '同花色五张相连点数', sample: [c(9, 1), c(8, 1), c(7, 1), c(6, 1), c(5, 1)] },
  { name: '四条', desc: '四张相同点数加任意一张单牌', sample: [c(11, 0), c(11, 1), c(11, 2), c(11, 3), c(14, 0)] },
  { name: '葫芦', desc: '三条加一对，先比三条再比对子', sample: [c(13, 0), c(13, 1), c(13, 2), c(8, 1), c(8, 3)] },
  { name: '同花', desc: '五张相同花色但不相连', sample: [c(14, 3), c(11, 3), c(8, 3), c(5, 3), c(2, 3)] },
  { name: '顺子', desc: '五张点数相连（A 可作 1 凑 A-2-3-4-5）', sample: [c(10, 0), c(9, 1), c(8, 2), c(7, 3), c(6, 0)] },
  { name: '三条', desc: '三张相同点数加两张单牌', sample: [c(7, 0), c(7, 1), c(7, 2), c(14, 1), c(9, 3)] },
  { name: '两对', desc: '两组对子加一张踢脚牌', sample: [c(12, 0), c(12, 1), c(5, 2), c(5, 3), c(14, 0)] },
  { name: '一对', desc: '两张相同点数加三张高踢脚', sample: [c(14, 0), c(14, 1), c(10, 2), c(6, 3), c(3, 0)] },
  { name: '高牌', desc: '未凑成以上牌型，依次比较最大点数', sample: [c(14, 0), c(12, 1), c(9, 2), c(6, 3), c(2, 0)] },
];

export function HoldemLogStrip({ view, compact = false }: { view: HoldemView; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const names = view.players.map((p) => ({ name: p.nickname }));
  const mark = useLogMarker(names, LOG_TERMS);
  const latest = view.log[view.log.length - 1] ?? '等待发牌…';

  return (
    <>
      {compact ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="hm-tool-btn"
          aria-label={`查看牌局记录（共 ${view.log.length} 条）`}
          title={latest}
        >
          <ScrollText size={14} className="text-[#9A5B13]" />
          <span className="tool-label">战报</span>
          <span className="text-[10px] font-extrabold text-[#9A5B13] tabular-nums">{view.log.length}</span>
        </button>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="hm-log-card">
          <ScrollText size={14} className="shrink-0 text-[#9A5B13]" />
          <span className="min-w-0 flex-1 truncate text-left text-xs text-[#4A3E32]">
            <LogText text={latest} mark={mark} />
          </span>
          <span className="shrink-0 text-[11px] font-bold text-[#9A5B13]">牌局记录 ({view.log.length})</span>
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[2px] p-0 sm:p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[82dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#FFFDF9]/95 backdrop-blur-md p-4 shadow-2xl safe-bottom"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-[#EFE7DA]">
              <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-[#2C241D]">
                <ScrollText size={16} className="text-[#9A5B13]" />
                牌局战报
              </h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-[#786B5D] hover:bg-[#F3EDE2]"
                aria-label="关闭"
              >
                <X size={16} />
              </button>
            </div>
            <ol className="mt-2.5 flex-1 overflow-y-auto space-y-1.5 pr-1">
              {[...view.log].reverse().map((line, idx) => {
                const isHeader = line.startsWith('——');
                return (
                  <li
                    key={idx}
                    className={`rounded-xl px-3 py-1.5 text-xs leading-relaxed ${
                      isHeader
                        ? 'bg-[#2C241D] text-[#FDE68A] font-bold'
                        : 'bg-[#F7F3EC] text-[#3B3025]'
                    }`}
                  >
                    {isHeader ? line : <LogText text={line} mark={mark} />}
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      )}
    </>
  );
}

export function HoldemGuideModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[85dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#FFFDF9] p-4 shadow-2xl safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-2.5 border-b border-[#EFE7DA]">
          <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-[#2C241D]">
            <BookOpen size={16} className="text-[#166534]" />
            德州扑克 · 牌型大小与规则
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#786B5D] hover:bg-[#F3EDE2]"
            aria-label="关闭"
          >
            <X size={16} />
          </button>
        </div>

        <div className="mt-3 flex-1 overflow-y-auto space-y-3 pr-1 text-xs text-[#4A3E32]">
          <div className="rounded-2xl bg-[#F7F3EC] p-3 space-y-1.5 leading-relaxed">
            <p>
              <RuleText
                text="每手由庄家顺时针发给每人两张暗牌，桌面依次发出翻牌（3张）、转牌（1张）、河牌（1张），从 7 张牌中选出最大的 5 张比大小。"
                terms={HOLDEM_RULE_TERMS}
              />
            </p>
            <p>
              <RuleText
                text="两人单挑时庄家兼任小盲且翻前先动、翻后后动；多人全下且筹码不等时会自动拆出主池与边池，筹码严格守恒。"
                terms={HOLDEM_RULE_TERMS}
              />
            </p>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wide text-[#786B5D]">
              牌型大小（从大到小）
            </p>
            <div className="space-y-1.5">
              {HAND_RANK_GUIDE.map((item, idx) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#EFE7DA] bg-white px-2.5 py-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#2C241D]">
                      <span className="mr-1.5 text-[10px] text-[#9A8B7A] tabular-nums">{idx + 1}.</span>
                      <RuleText text={item.name} terms={HOLDEM_RULE_TERMS} />
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#786B5D]">{item.desc}</p>
                  </div>
                  <div className="flex shrink-0 gap-0.5">
                    {item.sample.map((card, ci) => (
                      <PlayingCard key={ci} card={card} size="xs" />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
