import type { HoldemConfig } from '@partygame/shared';
import { RuleText } from '../RuleText';
import { HOLDEM_RULE_TERMS } from './HoldemCards';

interface Props {
  config: HoldemConfig;
  isHost: boolean;
  onChange: (next: HoldemConfig) => void;
}

export function HoldemSettings({ config, isHost, onChange }: Props) {
  const pill = (active: boolean) =>
    `rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
      active
        ? 'border-[#166534] bg-[#166534] text-white shadow-sm'
        : 'border-[#E5DAC8] bg-[#FFFDF9] text-[#5C4F42] hover:bg-[#F7F3EC]'
    } ${!isHost ? 'cursor-default' : 'active:scale-[0.98]'}`;

  return (
    <div className="space-y-3 rounded-2xl border border-[#EAE0D0] bg-[#FFFDF9] p-3.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-extrabold text-[#2C241D]">牌局规则</span>
        {!isHost && <span className="text-[11px] text-[#8C7E6E]">仅房主可调整</span>}
      </div>

      {/* Mode */}
      <div>
        <p className="mb-1.5 text-[11px] font-bold text-[#786B5D]">赛制模式</p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!isHost}
            onClick={() => onChange({ ...config, mode: 'hands' })}
            className={pill(config.mode === 'hands')}
          >
            固定局数赛
          </button>
          <button
            type="button"
            disabled={!isHost}
            onClick={() => onChange({ ...config, mode: 'sng' })}
            className={pill(config.mode === 'sng')}
          >
            升盲淘汰赛 (SNG)
          </button>
        </div>
        <p className="mt-1 text-[11px] text-[#8C7E6E]">
          {config.mode === 'hands'
            ? '打满设定手数（或仅剩 1 人存活）按剩余筹码排名，熟人开黑节奏稳。'
            : '每 4 手盲注自动翻倍，淘汰全部对手直到最后 1 人夺冠。'}
        </p>
      </div>

      {/* Hand limit (fixed hands mode only) */}
      {config.mode === 'hands' && (
        <div>
          <p className="mb-1.5 text-[11px] font-bold text-[#786B5D]">总手数</p>
          <div className="grid grid-cols-4 gap-1.5">
            {([8, 12, 16, 20] as const).map((n) => (
              <button
                key={n}
                type="button"
                disabled={!isHost}
                onClick={() => onChange({ ...config, handLimit: n })}
                className={pill(config.handLimit === n)}
              >
                {n} 手
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Starting chips */}
      <div>
        <p className="mb-1.5 text-[11px] font-bold text-[#786B5D]">初始筹码</p>
        <div className="grid grid-cols-3 gap-1.5">
          {([500, 1000, 2000] as const).map((chips) => (
            <button
              key={chips}
              type="button"
              disabled={!isHost}
              onClick={() => onChange({ ...config, startingChips: chips })}
              className={pill(config.startingChips === chips)}
            >
              {chips}
            </button>
          ))}
        </div>
      </div>

      {/* Base blinds */}
      <div>
        <p className="mb-1.5 text-[11px] font-bold text-[#786B5D]">初始盲注（小盲 / 大盲）</p>
        <div className="grid grid-cols-3 gap-1.5">
          {([5, 10, 20] as const).map((sb) => (
            <button
              key={sb}
              type="button"
              disabled={!isHost}
              onClick={() => onChange({ ...config, smallBlind: sb })}
              className={pill(config.smallBlind === sb)}
            >
              {sb} / {sb * 2}
            </button>
          ))}
        </div>
      </div>

      <p className="rounded-xl bg-[#F7F3EC] px-3 py-2 text-[11px] leading-relaxed text-[#6B5E50]">
        <RuleText
          text="2–8 人无上限规则：自动处理主池与边池，两人单挑时庄家兼任小盲，支持三档 AI 凑桌练牌。"
          terms={HOLDEM_RULE_TERMS}
        />
      </p>
    </div>
  );
}
