import type { RuleProps } from './HouseRules';
import { type CnConfig } from '@partygame/shared';
export function CodenamesRules({ room, isHost, update }: RuleProps) {
  const cnConfig = room.config as CnConfig;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs">
        <div>
          <p className="font-semibold text-[#2C241D]">房主身份</p>
          <p className="text-[11px] text-[#786B5D]">外勤看词猜字，情报官掌管全盘底图与出题</p>
        </div>
        <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
          {(
            [
              { id: 'operative', label: '外勤猜词（推荐）' },
              { id: 'spymaster', label: '情报官出题' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={!isHost}
              onClick={() => update({ ...cnConfig, hostRole: opt.id })}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                cnConfig.hostRole === opt.id ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-xl bg-[#EEF2FF] px-3 py-2 text-xs leading-relaxed text-[#312E81] space-y-1">
        <p>
          桌上铺开 25 张双字中文词卡，秘密分配 9 张先手特工、8 张后手特工、7 张路人与 1
          张黑牌。红蓝两队各有一名情报官看到秘密底图。
        </p>
        <p>
          每轮由本方情报官给出「1 个关联词 + 数字 N」，外勤至少猜 1 张词卡（最多猜 N + 1
          次）。猜中己方可继续，点到路人或敌方词立即换队，误触黑牌直接判负。
        </p>
        <p>率先找齐己方全部特工的一方获胜，支持 4–10 人，房主开局前可选扮演外勤或情报官。</p>
      </div>
    </div>
  );
}
