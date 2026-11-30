import type { FoundryConfig } from '@partygame/shared';

interface Props {
  config: FoundryConfig;
  disabled: boolean;
  update: (config: FoundryConfig) => void;
}

export function FoundrySettings({ config, disabled, update }: Props) {
  return (
    <div className="space-y-3 text-xs text-[#2C241D]">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="font-semibold">对局节奏</p>
          <p className="text-[11px] text-[#786B5D]">均完整保留运河与铁路双时代切换</p>
        </div>
        <div className="flex gap-1 rounded-xl bg-[#F3EDE2] p-1 shrink-0">
          {([
            { id: 'standard', label: '标准双时代' },
            { id: 'quick', label: '精简双时代' },
          ] as const).map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={disabled}
              onClick={() => update({ ...config, mode: opt.id })}
              className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                config.mode === opt.id ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl bg-[#FEF3C7]/75 px-3 py-2 text-xs leading-relaxed text-[#78350F] space-y-1">
        <p>
          <strong>核心机制：</strong>花光钱不如花得精——每轮花钱越少下轮越先动！地点卡免连通直建，工业卡限己方网络；煤靠路网最近矿井/商埠市场，铁全国通提无需修路。
        </p>
        <p>
          {config.mode === 'quick'
            ? '精简模式：起手 £22，每时代牌库压缩约 1/3（约 25–40 分钟）。'
            : '标准模式：起手 £17，原汁原味双时代 8–10 轮深度博弈（约 45–90 分钟）。'}
        </p>
      </div>
    </div>
  );
}
