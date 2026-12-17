import type { RuleProps } from './HouseRules';
import { type GreedConfig } from '@partygame/shared';
export function GreedRules({ room, isHost, update }: RuleProps) {
  const greedConfig = room.config as GreedConfig;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs">
        <div>
          <p className="font-semibold text-[#2C241D]">秘境轮数</p>
          <p className="text-[11px] text-[#786B5D]">经典 5 座秘境，快局可选 3 座</p>
        </div>
        <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
          {([5, 3] as const).map((cnt) => (
            <button
              key={cnt}
              type="button"
              disabled={!isHost}
              onClick={() => update({ ...greedConfig, rounds: cnt })}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                greedConfig.rounds === cnt ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
              }`}
            >
              {cnt} 轮{cnt === 5 ? '（经典）' : '（快局）'}
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between text-xs">
        <div>
          <p className="font-semibold text-[#2C241D]">宝箱计分</p>
          <p className="text-[11px] text-[#786B5D]">暗箱只在终局亮底牌，明箱全程公开总分</p>
        </div>
        <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
          {([true, false] as const).map((hidden) => (
            <button
              key={String(hidden)}
              type="button"
              disabled={!isHost}
              onClick={() => update({ ...greedConfig, hideBank: hidden })}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                greedConfig.hideBank === hidden ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
              }`}
            >
              {hidden ? '暗箱（经典）' : '明箱（公开）'}
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-xl bg-[#FBEFE1] px-3 py-2 text-xs leading-relaxed text-[#6B3E12] space-y-1">
        <p>
          每轮牌库含 15 张宝石牌、5 种共 15 张陷阱牌，并新加入 1 件秘境圣物；同一陷阱每触发一次塌方就永久移出 1
          张。
        </p>
        <p>
          每步留在场内的探险者同时暗选「继续深入」或「见好就收」。撤退者带走手头宝石并均分通道余宝，孤身撤退还能独吞未领圣物；留守者平分新翻宝石，若遇到第
          2 张同类陷阱则手头宝石归零。
        </p>
        <p>
          {greedConfig.rounds} 轮探险结束后宝箱宝石最多者胜，{greedConfig.hideBank ? '暗箱' : '明箱'}计分，支持 3–8
          人，房主可调轮数与暗/明箱。
        </p>
      </div>
    </div>
  );
}
