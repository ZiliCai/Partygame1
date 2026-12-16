import type { RuleProps } from './HouseRules';
import { type DuelConfig } from '@partygame/shared';
export function DuelRules({ room, isHost, update }: RuleProps) {
  const duelConfig = room.config as DuelConfig;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs gap-2">
        <div>
          <p className="font-semibold text-[#2C241D]">奇观分配</p>
          <p className="text-[11px] text-[#786B5D]">轮抽奇观更有博弈深度，随机快局免轮抽直开第一纪</p>
        </div>
        <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl shrink-0">
          {(
            [
              { id: 'snake', label: '轮抽奇观（标准）' },
              { id: 'random', label: '随机快局' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={!isHost}
              onClick={() => update({ ...duelConfig, wonderDraft: opt.id })}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                duelConfig.wonderDraft === opt.id ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-xl bg-[#FEF3C7]/75 px-3 py-2 text-xs leading-relaxed text-[#7C2D12] space-y-1">
        <p>2 人专属三纪元金字塔牌阵轮抽。每回合选择牌阵前沿的一张无遮挡卡牌，用于建造城邦、弃牌换金或筑造奇观。</p>
        <p>军势标推进至底线 ±9 或集齐 6 种科研符号立即绝杀；否则三纪元后按总文明分一决雌雄。</p>
      </div>
    </div>
  );
}
