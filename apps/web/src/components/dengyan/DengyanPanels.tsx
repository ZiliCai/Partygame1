import { useState } from 'react';
import { BookOpen, ScrollText, X } from 'lucide-react';
import type { DengyanView } from '@partygame/shared';
import { LogText, useLogMarker } from '../LogText';
import { RuleText } from '../RuleText';
import { DENGYAN_RULE_TERMS } from './DengyanCards';

const LOG_TERMS = [
  '王炸', '四张炸', '三张炸', '软炸', '四张软炸', '顺子', '连对', '单王收尾',
  '百搭', '不要', '摸牌', '关门', '率先出完手牌',
];

export function DengyanLogStrip({ view, compact = false }: { view: DengyanView; compact?: boolean }) {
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
          className="dy-tool-btn"
          aria-label={`查看牌局战报（共 ${view.log.length} 条）`}
          title={latest}
        >
          <ScrollText size={14} className="text-[#1D4ED8]" />
          <span className="tool-label">战报</span>
          <span className="text-[10px] font-extrabold text-[#1D4ED8] tabular-nums">{view.log.length}</span>
        </button>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="dy-log-card">
          <ScrollText size={14} className="shrink-0 text-[#1D4ED8]" />
          <span className="min-w-0 flex-1 truncate text-left text-xs text-[#4A3E32]">
            <LogText text={latest} mark={mark} />
          </span>
          <span className="shrink-0 text-[11px] font-bold text-[#1D4ED8]">战报 ({view.log.length})</span>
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
                <ScrollText size={16} className="text-[#1D4ED8]" />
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
                      isHeader ? 'bg-[#173B52] text-[#FDE68A] font-bold' : 'bg-[#F7F3EC] text-[#3B3025]'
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

export function DengyanGuideModal({ onClose }: { onClose: () => void }) {
  const rows = [
    {
      title: '单张与对子',
      body: '点数 3 最小、2 最大。单张只能用正好大 1 点的牌或 2 来压（比如 3 只能用 4 或 2 压）；对子同理只能用正好大 1 点的对子或对 2 压。',
    },
    {
      title: '顺子与连对',
      body: '顺子 3 张起连（不含 2），连对 2 对起连（如 33-44，不含 2）。压牌必须张数相同且整体正好大 1 点。',
    },
    {
      title: '大小王百搭与炸弹',
      body: '大王、小王不能平时单出，但可当任意点数百搭凑对子、顺子、连对、三张炸或四张炸；两张王一起出即王炸，压全场。三张炸压非炸弹，四张炸压三张炸，炸弹之间可跨点压且纯炸大于同点软炸。',
    },
    {
      title: '摸牌、倍率与关门',
      body: '赢下一轮后先从摸牌堆摸 1 张再先手出牌（摸空则不摸）。每出 1 个炸弹本局倍率 ×2；最先出完者胜，输家按剩牌数扣分，整局一张未出者触发干瞪眼关门额外 ×2！',
    },
  ];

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
            <BookOpen size={16} className="text-[#1D4ED8]" />
            干瞪眼 · 规则速览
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

        <div className="mt-3 flex-1 overflow-y-auto space-y-2.5 pr-1 text-xs leading-relaxed text-[#4A3E32]">
          {rows.map((r) => (
            <div key={r.title} className="rounded-2xl bg-[#F7F3EC] p-3">
              <p className="font-extrabold text-[#2C241D] mb-1">{r.title}</p>
              <p>
                <RuleText text={r.body} terms={DENGYAN_RULE_TERMS} />
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
