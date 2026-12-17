import type { RuleProps } from './HouseRules';
import { type MosaicConfig } from '@partygame/shared';
export function MosaicRules({ room, isHost, update }: RuleProps) {
  const mosaicConfig = room.config as MosaicConfig;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs gap-2">
        <div>
          <p className="font-semibold text-[#2C241D]">花墙版面</p>
          <p className="text-[11px] text-[#786B5D]">经典斜纹沿固定斜向拼贴，拉丁方阵每局随机生成行列组合</p>
        </div>
        <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl shrink-0">
          {(
            [
              { id: 'classic', label: '经典斜纹墙' },
              { id: 'latin', label: '随机拉丁墙' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={!isHost}
              onClick={() => update({ ...mosaicConfig, wallPreset: opt.id })}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                mosaicConfig.wallPreset === opt.id ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-xl bg-[#ECFEFF] px-3 py-2 text-xs leading-relaxed text-[#155E75] space-y-1">
        <p>按人数摆出 5 / 7 / 9 只工坊圆盘，每回合取走某盘或中央池中的同色全部琉璃砖，放入左侧 1–5 号备砖槽。</p>
        <p>
          每轮结束铺满的备砖槽落入花墙并按横纵相连块数计分；首位从中央拿砖者同时取得先手标记（计 -1
          分），任意玩家铺满一整行触发终局结算。
        </p>
      </div>
    </div>
  );
}
