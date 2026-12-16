import type { RuleProps } from './HouseRules';
import { type CitConfig } from '@partygame/shared';
export function CitadelsRules({ room, isHost, update }: RuleProps) {
  const citConfig = room.config as CitConfig;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs">
        <div>
          <p className="font-semibold text-[#2C241D]">终局建筑座数</p>
          <p className="text-[11px] text-[#786B5D]">经典版 8 座，快局可选 7 座</p>
        </div>
        <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
          {([8, 7] as const).map((cnt) => (
            <button
              key={cnt}
              type="button"
              disabled={!isHost}
              onClick={() => update({ ...citConfig, targetDistricts: cnt })}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                citConfig.targetDistricts === cnt ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
              }`}
            >
              {cnt} 座{cnt === 8 ? '（经典）' : '（快局）'}
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-xl bg-[#FAF3E6] px-3 py-2 text-xs leading-relaxed text-[#5C3E1C] space-y-1">
        <p>开局每人 2 枚金币、4 张地区牌，共 8 位经典角色与 66 张五色地区牌（含 11 种紫色特殊建筑）。</p>
        <p>
          每轮由皇冠玩家领衔暗抽角色（2–3 人每人 2 角，4–7 人每人 1 角），随后按 1–8
          号依次现身领资源、建城并发动刺杀、偷窃、换牌、收税、多建或拆城。
        </p>
        <p>
          有人率先建满 {citConfig.targetDistricts} 座建筑触发末轮，结算地区造价 + 奇迹加分 + 五色齐全 +3 分 +
          率先建满 +4 分（其余建满 +2 分）。支持 2–7 人，房主可调 7/8 座。
        </p>
      </div>
    </div>
  );
}
