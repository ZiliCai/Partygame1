import type { DengyanConfig } from '@partygame/shared';
import { RuleText } from '../RuleText';
import { DENGYAN_RULE_TERMS } from './DengyanCards';

interface Props {
  config: DengyanConfig;
  isHost: boolean;
  onChange: (next: DengyanConfig) => void;
}

export function DengyanSettings({ config, isHost, onChange }: Props) {
  const pill = (active: boolean) =>
    `rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
      active
        ? 'border-[#173B52] bg-[#173B52] text-white shadow-sm'
        : 'border-[#E5DAC8] bg-[#FFFDF9] text-[#5C4F42] hover:bg-[#F7F3EC]'
    } ${!isHost ? 'cursor-default' : 'active:scale-[0.98]'}`;

  return (
    <div className="space-y-3 rounded-2xl border border-[#EAE0D0] bg-[#FFFDF9] p-3.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-extrabold text-[#2C241D]">牌局规则</span>
        {!isHost && <span className="text-[11px] text-[#8C7E6E]">仅房主可调整</span>}
      </div>

      <div>
        <p className="mb-1.5 text-[11px] font-bold text-[#786B5D]">赛制局数</p>
        <div className="grid grid-cols-3 gap-2">
          {([1, 3, 5] as const).map((n) => (
            <button
              key={n}
              type="button"
              disabled={!isHost}
              onClick={() => onChange({ ...config, totalRounds: n })}
              className={pill(config.totalRounds === n)}
            >
              {n === 1 ? '单局快玩' : `${n} 局积分`}
            </button>
          ))}
        </div>
        <p className="mt-1 text-[11px] text-[#8C7E6E]">
          {config.totalRounds === 1
            ? '一把定胜负，打完立即结算。'
            : `连打 ${config.totalRounds} 局累加积分，每局由上局赢家坐庄起手 6 张。`}
        </p>
      </div>

      <div>
        <p className="mb-1.5 text-[11px] font-bold text-[#786B5D]">单局炸弹封顶倍率</p>
        <div className="grid grid-cols-3 gap-2">
          {([8, 16, 32] as const).map((m) => (
            <button
              key={m}
              type="button"
              disabled={!isHost}
              onClick={() => onChange({ ...config, maxMultiplier: m })}
              className={pill(config.maxMultiplier === m)}
            >
              最高 ×{m}
            </button>
          ))}
        </div>
      </div>

      <p className="rounded-xl bg-[#F7F3EC] px-3 py-2 text-[11px] leading-relaxed text-[#6B5E50]">
        <RuleText
          text="标准百搭版：大小王当癞子凑对子、顺子、连对、三张炸和四张炸，双王为最大王炸；整局未出牌者触发关门 ×2。"
          terms={DENGYAN_RULE_TERMS}
        />
      </p>
    </div>
  );
}
