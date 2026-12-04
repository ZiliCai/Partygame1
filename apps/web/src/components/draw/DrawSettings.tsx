import { DRAW_ROUND_OPTIONS, DRAW_SECONDS_OPTIONS, type DrawConfig } from '@partygame/shared';

interface Props {
  config: DrawConfig;
  isHost: boolean;
  onChange: (next: DrawConfig) => void;
}

export function DrawSettings({ config, isHost, onChange }: Props) {
  const pill = (active: boolean) =>
    `rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
      active
        ? 'border-[#9D174D] bg-[#9D174D] text-white shadow-sm'
        : 'border-[#E5DAC8] bg-[#FFFDF9] text-[#5C4F42] hover:bg-[#F7F3EC]'
    } ${!isHost ? 'cursor-default' : 'active:scale-[0.98]'}`;

  return (
    <div className="space-y-3">
      <div>
        <p className="mb-1.5 text-[11px] font-bold text-[#786B5D]">轮数（每轮每人画一次）</p>
        <div className="grid grid-cols-3 gap-2">
          {DRAW_ROUND_OPTIONS.map((n) => (
            <button key={n} type="button" disabled={!isHost} onClick={() => onChange({ ...config, rounds: n })} className={pill(config.rounds === n)}>
              {n} 轮
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-[11px] font-bold text-[#786B5D]">每次画画的时间</p>
        <div className="grid grid-cols-4 gap-2">
          {DRAW_SECONDS_OPTIONS.map((sec) => (
            <button key={sec} type="button" disabled={!isHost} onClick={() => onChange({ ...config, drawSeconds: sec })} className={pill(config.drawSeconds === sec)}>
              {sec} 秒
            </button>
          ))}
        </div>
      </div>
      <p className="rounded-xl bg-[#F7F3EC] px-3 py-2 text-[11px] leading-relaxed text-[#6B5E50]">
        3–12 人，只能真人玩。画的人从 3 个词里挑一个；猜得越快分越多，猜对的人越多画手分越多。时间过半提示字数和类别。
      </p>
    </div>
  );
}
