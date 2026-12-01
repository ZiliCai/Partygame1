import { useRef, useState } from 'react';
import { Smile } from 'lucide-react';
import { QUICK_EMOTES, type EmoteBroadcast } from '@partygame/shared';
import { AvatarBadge } from './AvatarBadge';
import { PrankPicker, canPrank, usePranks } from './Pranks';

interface EmoteBarProps {
  emotes: EmoteBroadcast[];
  onSend: (emoteId: string) => void;
}

export function EmoteOverlay({ emotes }: { emotes: EmoteBroadcast[] }) {
  if (emotes.length === 0) return null;
  return (
    <div className="pointer-events-none fixed left-1/2 -translate-x-1/2 top-20 z-40 flex flex-col items-center gap-2 w-full max-w-sm px-4">
      {emotes.map((item) => (
        <div
          key={item.id}
          className="animate-emote-float flex items-center gap-2 rounded-full bg-[#2C241D]/90 text-white px-3.5 py-1.5 shadow-lg backdrop-blur-xs text-xs font-medium"
        >
          <AvatarBadge avatarId={item.avatarId} size="sm" className="w-5 h-5 text-xs" />
          <span className="text-amber-200 whitespace-nowrap">{item.nickname}</span>
          <span className="text-base leading-none">{item.emoji}</span>
          <span>{item.text}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * Quick-phrase button. `toolClassName` restyles it to match a game's own tool buttons (the label is
 * then hidden on phones), and `drop="down"` opens the menu below it for buttons at the top of the screen.
 */
export function EmoteButton({
  onSend,
  toolClassName,
  drop,
}: Pick<EmoteBarProps, 'onSend'> & { toolClassName?: string; drop?: 'up' | 'down' }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'phrase' | 'prank'>('phrase');
  const pranks = usePranks();
  const prankable = canPrank(pranks) && pranks?.room.status === 'playing';
  // The menu opens toward the side with room: a button on the left half (waiting room) opens rightward.
  const [alignLeft, setAlignLeft] = useState(false);
  // Without a fixed side, the menu opens toward whichever side of the button has more room.
  const [autoDown, setAutoDown] = useState(false);
  const down = drop ? drop === 'down' : autoDown;
  const ref = useRef<HTMLDivElement>(null);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          const r = ref.current?.getBoundingClientRect();
          if (r) {
            setAlignLeft(r.left + r.width / 2 < window.innerWidth / 2);
            setAutoDown(r.top < window.innerHeight - r.bottom);
          }
          setTab('phrase');
          setOpen((v) => !v);
        }}
        className={
          toolClassName ??
          'flex items-center gap-1.5 rounded-xl border border-[#E7DFD1] bg-white px-3 py-2.5 text-xs font-semibold text-[#2C241D] active:scale-95 transition shadow-xs'
        }
        aria-label="快捷短语"
      >
        <Smile className={toolClassName ? 'w-3.5 h-3.5 text-[#D97706]' : 'w-4 h-4 text-[#D97706]'} />
        <span className={toolClassName ? 'tool-label' : undefined}>短语</span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className={`absolute ${down ? 'top-full mt-2' : 'bottom-12'} ${alignLeft ? 'left-0' : 'right-0'} z-40 w-[272px] max-w-[calc(100vw-24px)] rounded-2xl border border-[#E7DFD1] bg-[#FFFDF9] p-2.5 shadow-xl`}>
            {prankable ? (
              <div className="mb-2 grid grid-cols-2 gap-1 rounded-xl bg-[#F3EDE3] p-0.5 text-xs font-bold">
                {(['phrase', 'prank'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className={`rounded-[10px] py-1.5 transition ${tab === t ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#786B5D]'}`}
                  >
                    {t === 'phrase' ? '短语' : '整活'}
                  </button>
                ))}
              </div>
            ) : (
              <p className="px-1.5 pb-1.5 text-[11px] font-medium text-[#786B5D]">快捷互动短语</p>
            )}
            {prankable && tab === 'prank' ? (
              <PrankPicker onDone={() => setOpen(false)} />
            ) : (
            <div className="grid grid-cols-2 gap-1.5">
              {QUICK_EMOTES.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => {
                    onSend(e.id);
                    setOpen(false);
                  }}
                  className="flex items-center gap-1.5 rounded-xl bg-[#F7F3EC] hover:bg-[#FEF3C7] px-2.5 py-2 text-left text-xs font-medium text-[#2C241D] active:scale-95 transition"
                >
                  <span className="text-base leading-none">{e.emoji}</span>
                  <span className="truncate">{e.text}</span>
                </button>
              ))}
            </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
