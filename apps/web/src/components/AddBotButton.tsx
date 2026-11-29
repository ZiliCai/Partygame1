import { useEffect, useRef } from 'react';
import { Bot, Check, Lock, X } from 'lucide-react';
import { BOT_LEVEL_DESCRIPTIONS, BOT_LEVEL_NAMES, type BotLevel } from '@partygame/shared';

/** Bottom sheet for changing a bot seat's level; `current` is highlighted. */
export function BotLevelSheet({
  descriptions = BOT_LEVEL_DESCRIPTIONS,
  current,
  title = '调整人机水平',
  hardLocked = false,
  onSelect,
  onRequireMember,
  onClose,
}: {
  descriptions?: Record<BotLevel, string>;
  current: BotLevel;
  title?: string;
  hardLocked?: boolean;
  onSelect: (level: BotLevel) => void;
  onRequireMember?: () => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const last = current;

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  return (
    <dialog ref={dialog} aria-labelledby="bot-level-title"
      onCancel={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-black/40 backdrop:backdrop-blur-[2px]"
    >
      <div className="absolute bottom-0 inset-x-0 mx-auto max-w-lg rounded-t-3xl bg-[#FFFDF9] p-4 pb-5 safe-bottom shadow-2xl animate-sheet-up motion-reduce:animate-none">
        <div className="flex items-center justify-between">
          <h2 id="bot-level-title" className="text-base font-bold text-[#2C241D]">{title}</h2>
          <button type="button" onClick={onClose} aria-label="关闭" className="grid size-11 place-items-center text-[#786B5D]">
            <X className="size-4" />
          </button>
        </div>
        <div className="grid gap-2">
          {(['easy', 'normal', 'hard'] as const).map((level) => {
            const locked = level === 'hard' && hardLocked;
            return (
              <button
                key={level}
                type="button"
                autoFocus={level === last}
                aria-pressed={level === last}
                onClick={() => (locked && onRequireMember ? onRequireMember() : onSelect(level))}
                className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left cursor-pointer ${
                  last === level
                    ? 'bg-[#FEF3C7] border-[#D97706]'
                    : locked
                      ? 'bg-[#FAF6EE]/60 border-[#E7DFD1]'
                      : 'bg-[#FAF6EE] border-[#E7DFD1]'
                }`}
              >
                <span>
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#2C241D]">
                    <span>{BOT_LEVEL_NAMES[level]}</span>
                    {locked && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 border border-amber-300 px-1.5 py-0.2 text-[10px] font-bold text-amber-900">
                        <Lock className="w-2.5 h-2.5" />
                        <span>会员</span>
                      </span>
                    )}
                  </span>
                  <span className="block text-xs text-[#786B5D]">{descriptions[level]}</span>
                </span>
                {last === level && <Check className="size-4 text-[#B45309]" />}
              </button>
            );
          })}
        </div>
      </div>
    </dialog>
  );
}

/** Adds a normal bot right away; its level is changed afterwards from the seat. */
export function AddBotButton({ onAdd }: { onAdd: (level?: BotLevel) => void }) {
  return (
    <button
      type="button"
      onClick={() => onAdd('normal')}
      className="flex items-center gap-1 rounded-xl bg-[#F7F3EC] hover:bg-[#FEF3C7] px-3 py-1.5 text-xs font-semibold text-[#2C241D]"
    >
      <Bot className="w-3.5 h-3.5 text-[#D97706]" />
      <span>加人机补位</span>
    </button>
  );
}
