import type { RuleProps } from './HouseRules';
import { type ArkConfig, type ArkMapPreset } from '@partygame/shared';
export function ArknovaRules({ room, isHost, update }: RuleProps) {
  const arkConfig = room.config as ArkConfig;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div>
          <p className="font-semibold text-[#2C241D]">园区地图</p>
          <p className="text-[11px] text-[#786B5D]">地图 0 适合初玩；方案 1–8 为官方不对称进阶地图</p>
        </div>
        <div className="flex flex-wrap gap-1 bg-[#F3EDE2] p-1 rounded-xl">
          {(
            [
              { id: 'map0', label: '地图 0' },
              { id: 'mapA', label: '地图 A' },
              { id: 'same_random', label: '同图随机' },
              { id: 'asymmetric', label: '随机对称' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={!isHost}
              onClick={() => update({ ...arkConfig, mapPreset: opt.id as ArkMapPreset })}
              className={`px-2.5 py-1.5 rounded-lg font-semibold transition ${
                arkConfig.mapPreset === opt.id ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between text-xs">
        <div>
          <p className="font-semibold text-[#2C241D]">互动攻击模式</p>
          <p className="text-[11px] text-[#786B5D]">和平模式下毒液、缠绕、催眠与偷窃改用右上角单人蓝框收益</p>
        </div>
        <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
          {[
            { val: false, label: '标准竞技' },
            { val: true, label: '和平模式' },
          ].map((opt) => (
            <button
              key={String(opt.val)}
              type="button"
              disabled={!isHost}
              onClick={() => update({ ...arkConfig, peacefulMode: opt.val })}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                Boolean(arkConfig.peacefulMode) === opt.val
                  ? 'bg-white text-[#2C241D] shadow-xs'
                  : 'text-[#8C7E6F]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-xl bg-[#EFF6F0] px-3 py-2 text-xs leading-relaxed text-[#1F4A2F] space-y-1">
        <p>
          完整还原基础版 235 张卡牌与 10 张官方园区地图，开局从 8 张牌轮抽保留 4 张，外加 2 选 1 终局计分牌与个人 5
          张行动牌队列。
        </p>
        <p>
          每回合选择抽牌、建造、动物、协会或赞助行动，按当前号位强度 1–5 执行，亦可花费 X
          标记加力或触发休息结算金币、协会事务员回手与手牌上限。
        </p>
        <p>1–4 人，单人支持 27 回合官方计时挑战；魅力轨与保护轨率先交汇后完成最后一轮，最终总分最高者获胜。</p>
      </div>
    </div>
  );
}
