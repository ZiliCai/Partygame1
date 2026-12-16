import type { RuleProps } from './HouseRules';
import { type LudoConfig } from '@partygame/shared';
export function LudoRules({ room, isHost, update }: RuleProps) {
  const ludoConfig = room.config as LudoConfig;
  return (
    <>
      <div className="flex items-center justify-between text-xs">
        <div>
          <p className="font-semibold text-[#2C241D]">起飞条件</p>
          <p className="text-[11px] text-[#786B5D]">5 或 6 起飞节奏更快</p>
        </div>
        <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
          {(
            [
              { id: 'five_or_six', label: '5 / 6' },
              { id: 'six_only', label: '仅 6' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={!isHost}
              onClick={() => update({ ...ludoConfig, takeoffRule: opt.id })}
              className={`px-3 py-1 rounded-lg font-semibold transition ${
                ludoConfig.takeoffRule === opt.id ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#786B5D]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <label className="flex items-center justify-between text-xs pt-2 border-t border-[#F0EAE0]">
        <div>
          <p className="font-semibold text-[#2C241D]">同色叠机编队</p>
          <p className="text-[11px] text-[#786B5D]">同格友机一起移动，多机编队被单机撞击可弹回对方</p>
        </div>
        <input
          type="checkbox"
          disabled={!isHost}
          checked={ludoConfig.stackingEnabled}
          onChange={(e) => update({ ...ludoConfig, stackingEnabled: e.target.checked })}
          className="w-5 h-5 accent-[#D97706]"
        />
      </label>

      <label className="flex items-center justify-between text-xs pt-2 border-t border-[#F0EAE0]">
        <div>
          <p className="font-semibold text-[#2C241D]">三连 6 惩罚</p>
          <p className="text-[11px] text-[#786B5D]">连续掷出三次 6 点时最前飞机返回基地</p>
        </div>
        <input
          type="checkbox"
          disabled={!isHost}
          checked={ludoConfig.threeSixesPenalty}
          onChange={(e) => update({ ...ludoConfig, threeSixesPenalty: e.target.checked })}
          className="w-5 h-5 accent-[#D97706]"
        />
      </label>
    </>
  );
}
