import type { DdzConfig, GdConfig } from '@partygame/shared';

function pill(active: boolean, isHost: boolean): string {
  return `rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
    active ? 'border-[#173B52] bg-[#173B52] text-white shadow-sm' : 'border-[#E5DAC8] bg-[#FFFDF9] text-[#5C4F42] hover:bg-[#F7F3EC]'
  } ${!isHost ? 'cursor-default' : 'active:scale-[0.98]'}`;
}

function Frame({ isHost, children }: { isHost: boolean; children: React.ReactNode }) {
  return (
    <div className="space-y-3 rounded-2xl border border-[#EAE0D0] bg-[#FFFDF9] p-3.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-extrabold text-[#2C241D]">牌局规则</span>
        {!isHost && <span className="text-[11px] text-[#8C7E6E]">仅房主可调整</span>}
      </div>
      {children}
    </div>
  );
}

export function DdzSettings({ config, isHost, onChange }: { config: DdzConfig; isHost: boolean; onChange: (c: DdzConfig) => void }) {
  return (
    <Frame isHost={isHost}>
      <div>
        <p className="mb-1.5 text-[11px] font-bold text-[#786B5D]">打几局</p>
        <div className="grid grid-cols-3 gap-2">
          {([3, 6, 10] as const).map((n) => (
            <button key={n} type="button" disabled={!isHost} onClick={() => onChange({ ...config, totalRounds: n })} className={pill(config.totalRounds === n, isHost)}>
              {n} 局
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-[11px] font-bold text-[#786B5D]">一局最多翻几倍</p>
        <div className="grid grid-cols-3 gap-2">
          {([16, 32, 64] as const).map((m) => (
            <button key={m} type="button" disabled={!isHost} onClick={() => onChange({ ...config, maxMultiplier: m })} className={pill(config.maxMultiplier === m, isHost)}>
              ×{m}
            </button>
          ))}
        </div>
      </div>
      <p className="rounded-xl bg-[#F7F3EC] px-3 py-2 text-[11px] leading-relaxed text-[#6B5E50]">
        叫地主、抢地主各 ×2，炸弹王炸 ×2，春天反春 ×2。地主赢拿两份，农民赢各拿一份。
      </p>
    </Frame>
  );
}

export function GdSettings({ config, isHost, onChange }: { config: GdConfig; isHost: boolean; onChange: (c: GdConfig) => void }) {
  const opts: Array<[GdConfig['target'], string, string]> = [
    [6, '打到 8', '短局，约 30 分钟'],
    [8, '打到 10', '约 45 分钟'],
    [12, '打过 A', '完整一场，约 1 小时以上'],
  ];
  return (
    <Frame isHost={isHost}>
      <div>
        <p className="mb-1.5 text-[11px] font-bold text-[#786B5D]">打到几</p>
        <div className="grid grid-cols-3 gap-2">
          {opts.map(([t, label]) => (
            <button key={t} type="button" disabled={!isHost} onClick={() => onChange({ ...config, target: t })} className={pill(config.target === t, isHost)}>
              {label}
            </button>
          ))}
        </div>
        <p className="mt-1 text-[11px] text-[#8C7E6E]">{opts.find(([t]) => t === config.target)?.[2]}。打到这一级后，要在自己的级上赢一副（队友不是末游）才算赢。</p>
      </div>
      <p className="rounded-xl bg-[#F7F3EC] px-3 py-2 text-[11px] leading-relaxed text-[#6B5E50]">
        对家是搭档。红桃级牌百搭；双上升 3 级，一三升 2 级，一四升 1 级。输家下一副要进贡，抓到两张大王可以抗贡。
      </p>
    </Frame>
  );
}
