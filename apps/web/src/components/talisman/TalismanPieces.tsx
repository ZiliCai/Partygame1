import { MAX_HP, SPELLS, type SpellId } from '@partygame/shared';

/** Each talisman reads by its big number, its colour and a small icon (no talisman script). */
export const SPELL_STYLE: Record<SpellId, { color: string; dark: string; light: string; icon: string }> = {
  1: { color: '#4B5BC4', dark: '#2E3A8C', light: '#E3E6FA', icon: '⚡' },
  2: { color: '#A34A9A', dark: '#74316D', light: '#F4E1F1', icon: '🌀' },
  3: { color: '#E0607E', dark: '#A83A55', light: '#FBE3E9', icon: '🌸' },
  4: { color: '#B9862C', dark: '#7F5A16', light: '#F7EBD2', icon: '🪞' },
  5: { color: '#2E9A87', dark: '#1D6B5D', light: '#DDF2EE', icon: '🍃' },
  6: { color: '#3F9BC9', dark: '#246A8E', light: '#DDF0FA', icon: '❄️' },
  7: { color: '#E4572E', dark: '#A8391A', light: '#FCE3DA', icon: '🔥' },
  8: { color: '#6E9A3E', dark: '#4A6B26', light: '#E8F1DC', icon: '🍵' },
};

export const SPELL_ART = (spell: SpellId) => `/assets/talisman/spell-${spell}.jpg`;
export const BACK_ART = '/assets/talisman/back.jpg';
/** Talisman slips are 2:3, the same as the art. */
export const TILE_RATIO = 1.5;

/** Warm the image cache so tiles don't pop in mid-game. */
export function preloadTalismanArt() {
  for (const src of [...([1, 2, 3, 4, 5, 6, 7, 8] as SpellId[]).map(SPELL_ART), BACK_ART]) {
    const img = new Image();
    img.src = src;
  }
}

/** A face-up talisman: its illustration, read by picture and colour (no number on the slip). */
export function SpellTile({
  spell,
  width,
  dim,
  glow,
  badge,
}: {
  spell: SpellId;
  width: number;
  dim?: boolean;
  glow?: boolean;
  /** Small corner mark, e.g. 照 for a talisman you've peeked at. */
  badge?: string;
}) {
  const st = SPELL_STYLE[spell];
  return (
    <span
      className={`relative inline-block shrink-0 overflow-hidden rounded-[7px] transition ${glow ? 'animate-talisman-glow z-[1]' : ''}`}
      style={{
        width,
        height: Math.round(width * TILE_RATIO),
        opacity: dim ? 0.35 : 1,
        background: `url(${SPELL_ART(spell)}) center / cover no-repeat, ${st.light}`,
        boxShadow: glow ? `0 0 0 2.5px #FFE07A, 0 0 14px 3px ${st.color}AA` : '0 1.5px 3px rgba(60,35,15,0.35)',
      }}
      role="img"
      aria-label={SPELLS[spell].name}
    >
      {badge && (
        <span className="absolute left-[3px] top-[3px] rounded-full bg-[#FFF3C4] px-[3px] text-[9px] font-black leading-[13px] text-[#7A4B00] shadow-sm">
          {badge}
        </span>
      )}
    </span>
  );
}

/** Your own talisman as you see it: the peach-wood back. */
export function SpellBack({ width, glow }: { width: number; glow?: boolean }) {
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[7px] ${glow ? 'animate-talisman-glow' : ''}`}
      style={{
        width,
        height: Math.round(width * TILE_RATIO),
        background: `url(${BACK_ART}) center / cover no-repeat, #C98B5B`,
        boxShadow: glow ? '0 0 0 2.5px #FFE07A, 0 0 12px 3px rgba(255,200,80,0.7)' : '0 1.5px 3px rgba(60,35,15,0.35)',
      }}
      role="img"
      aria-label="看不见的符"
    >
      <span className="font-black text-[#F7DEC0]/85" style={{ fontSize: width * 0.3 }}>
        ?
      </span>
    </span>
  );
}

/** An empty slot waiting for a refill. */
export function EmptySlot({ width }: { width: number }) {
  return (
    <span
      className="inline-block shrink-0 rounded-[7px] border-2 border-dashed border-[#C9B79C]/70"
      style={{ width, height: Math.round(width * TILE_RATIO) }}
    />
  );
}

/** HP as six little peaches. */
export function HpPips({ hp, size = 9 }: { hp: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-[2px]" aria-label={`元气 ${hp}/${MAX_HP}`}>
      {Array.from({ length: MAX_HP }, (_, i) => (
        <span
          key={i}
          className="rounded-full transition-colors"
          style={{
            width: size,
            height: size,
            background: i < hp ? (hp <= 2 ? '#E4572E' : '#F2A65A') : 'transparent',
            boxShadow: i < hp ? 'inset 0 -1.5px 0 rgba(0,0,0,0.15)' : 'inset 0 0 0 1.5px #D8C8B2',
          }}
        />
      ))}
    </span>
  );
}

export interface SpellCounts {
  /** Out of play: removed face up or cast this round. */
  used: number;
  /** Showing on other players' racks. */
  others: number;
  /** On your rack and you've peeked at it (照). */
  mine: number;
  /** Not seen anywhere: could be on your rack, in the pile or among the set-aside four. */
  unknown: number;
}

/** A tiny peach-wood back followed by ×n: "n of these haven't shown up anywhere". */
function HiddenCount({ n, dim }: { n: number; dim?: boolean }) {
  return (
    <span className="inline-flex items-center gap-[2px]" style={{ opacity: n === 0 || dim ? 0.5 : 1 }}>
      <i
        className="block h-[13px] w-[9px] rounded-[2px]"
        style={{ background: `url(${BACK_ART}) center / cover no-repeat, #C98B5B`, filter: n === 0 ? 'grayscale(1)' : undefined }}
      />
      <span className="text-[12px] font-black tabular-nums text-[#5A3A1E]">×{n}</span>
    </span>
  );
}

/** Legend for the hidden counts, shown once above the call pad. */
export function CopyLegend() {
  return (
    <p className="flex items-center gap-1.5 self-start rounded-full bg-[#FFFDF9]/90 px-2.5 py-[3px] text-[10.5px] leading-[14px] text-[#574C41] shadow-[0_1px_3px_rgba(80,55,20,0.12)]">
      <HiddenCount n={3} />
      <span>还有 3 张没露面，可能在你架上；×0 就是你肯定没有</span>
    </p>
  );
}

/** One of the 1–8 call buttons: number, name, and how many copies haven't shown up yet (or 你有 / 念空). */
export function CastButton({
  spell,
  disabled,
  selected,
  counts,
  ruledOut,
  onClick,
  onHover,
}: {
  spell: SpellId;
  disabled: boolean;
  selected: boolean;
  counts: SpellCounts | null;
  /** You missed this one already and haven't drawn since: none of your talismans is it. */
  ruledOut: boolean;
  onClick: () => void;
  onHover?: (on: boolean) => void;
}) {
  const st = SPELL_STYLE[spell];
  const name = SPELLS[spell].name.replace(/符$/, '');
  const label = counts
    ? `念 ${spell} ${SPELLS[spell].name}，共 ${spell} 张：没露面 ${counts.unknown}，同门架上 ${counts.others}，已用掉 ${counts.used}${counts.mine ? `，你照过 ${counts.mine}` : ''}`
    : `念 ${spell} ${SPELLS[spell].name}`;
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      onMouseEnter={() => onHover?.(true)}
      onMouseLeave={() => onHover?.(false)}
      onPointerDown={() => onHover?.(true)}
      onPointerUp={() => onHover?.(false)}
      className={`relative flex flex-col items-stretch rounded-[12px] px-1.5 pt-1 pb-1.5 text-left transition active:scale-[0.97] disabled:active:scale-100 ${
        selected ? 'ring-[3px] ring-[#FFD54A] -translate-y-0.5' : ''
      }`}
      style={{
        background: disabled ? '#E9E1D4' : `linear-gradient(180deg, ${st.light} 0%, #FFFDF9 100%)`,
        boxShadow: disabled ? 'none' : `inset 0 0 0 1.5px ${st.color}55, 0 2px 4px rgba(80,55,20,0.12)`,
        opacity: disabled ? 0.55 : 1,
      }}
      aria-label={label}
    >
      <span className="flex items-center gap-1.5">
        <span className="shrink-0" style={{ filter: disabled ? 'grayscale(0.8)' : undefined }}>
          <SpellTile spell={spell} width={20} />
        </span>
        <span className="min-w-0 flex-1 flex flex-col leading-tight">
          <span className="flex items-center gap-1">
            <span className="text-[15px] font-black tabular-nums" style={{ color: disabled ? '#8C7E6F' : st.dark }}>
              {spell}
            </span>
            {ruledOut && !disabled ? (
              <span className="ml-auto shrink-0 rounded-full bg-[#2C241D]/75 px-1 text-[9px] font-bold leading-[14px] text-white">念空</span>
            ) : counts?.mine ? (
              <span className="ml-auto shrink-0 rounded-full bg-[#FBE7B0] px-1 text-[9px] font-black leading-[14px] text-[#6B4A00]">你有</span>
            ) : counts ? (
              <span className="ml-auto shrink-0">
                <HiddenCount n={counts.unknown} dim={disabled} />
              </span>
            ) : null}
          </span>
          <span className="truncate text-[11px] font-bold text-[#2C241D]">{name}</span>
        </span>
      </span>
    </button>
  );
}
