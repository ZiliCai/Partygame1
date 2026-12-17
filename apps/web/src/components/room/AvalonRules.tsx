import type { RuleProps } from './HouseRules';
import { AV_FACTION_COUNTS, formatAvRoleLineup, resolveAvRoles, type AvConfig } from '@partygame/shared';
export function AvalonRules({ room, isHost, update }: RuleProps) {
  const avConfig = room.config as AvConfig;
  return (() => {
    const effCount = Math.min(10, Math.max(5, room.seats.length));
    const [gCount, eCount] = AV_FACTION_COUNTS[effCount];
    const lineup = formatAvRoleLineup(resolveAvRoles(effCount, avConfig));
    const updateAv = (patch: Partial<AvConfig>) => update({ ...avConfig, ...patch });
    const evilSpecialPicked = Number(avConfig.morgana) + Number(avConfig.mordred) + Number(avConfig.oberon);
    const evilSpecialMax = eCount - 1;
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs">
          <div>
            <p className="font-semibold text-[#2C241D]">角色板子</p>
            <p className="text-[11px] text-[#786B5D]">标准模式按开局人数自动配角</p>
          </div>
          <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
            {(
              [
                { id: 'standard', label: '经典标准' },
                { id: 'custom', label: '自定义' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={!isHost}
                onClick={() => updateAv({ preset: opt.id })}
                className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                  avConfig.preset === opt.id ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {avConfig.preset === 'custom' && (
          <div className="space-y-2 rounded-xl bg-[#FAF5EC] p-2.5 border border-[#ECE2D0]">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { key: 'percival', label: '派西维尔', side: 'good' },
                  { key: 'morgana', label: '莫甘娜', side: 'evil' },
                  { key: 'mordred', label: '莫德雷德', side: 'evil' },
                  { key: 'oberon', label: '奥伯伦', side: 'evil' },
                ] as const
              ).map((item) => {
                const on = avConfig[item.key];
                const disabledEvil = item.side === 'evil' && !on && evilSpecialPicked >= evilSpecialMax;
                return (
                  <button
                    key={item.key}
                    type="button"
                    disabled={!isHost || disabledEvil}
                    onClick={() => updateAv({ [item.key]: !on })}
                    className={`rounded-xl px-2.5 py-1.5 text-xs font-bold border transition ${
                      on
                        ? item.side === 'good'
                          ? 'bg-[#2B4C7E] text-white border-[#2B4C7E]'
                          : 'bg-[#9E2A2B] text-white border-[#9E2A2B]'
                        : 'bg-white text-[#6E5F4E] border-[#DFD2BC] disabled:opacity-45'
                    }`}
                  >
                    {item.label} {on ? '✓' : '+'}
                  </button>
                );
              })}
            </div>
            <p className="text-[10.5px] text-[#786B5D]">
              梅林与刺客固定入场；当前 {effCount} 人局共 {eCount} 位红方（除刺客外可选 {evilSpecialMax}{' '}
              位特殊红方）。
            </p>
          </div>
        )}

        <div className="flex items-center justify-between text-xs pt-2 border-t border-[#F0EAE0]">
          <div>
            <p className="font-semibold text-[#2C241D]">湖中仙女</p>
            <p className="text-[11px] text-[#786B5D]">第 2、3、4 轮任务后，持有者秘密查验一人阵营</p>
          </div>
          <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
            {([false, true] as const).map((on) => (
              <button
                key={String(on)}
                type="button"
                disabled={!isHost}
                onClick={() => updateAv({ ladyOfLake: on })}
                className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                  avConfig.ladyOfLake === on ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
                }`}
              >
                {on ? '开' : '关'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between text-xs pt-2 border-t border-[#F0EAE0]">
          <div>
            <p className="font-semibold text-[#2C241D]">轮流发言</p>
            <p className="text-[11px] text-[#786B5D]">提名后从队长起每人发言一次，再全员表决</p>
          </div>
          <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
            {([false, true] as const).map((on) => (
              <button
                key={String(on)}
                type="button"
                disabled={!isHost}
                onClick={() => updateAv({ discussion: on })}
                className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                  avConfig.discussion === on ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
                }`}
              >
                {on ? '开' : '关'}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-[#EEF3FB] px-3 py-2 text-xs leading-relaxed text-[#223B63] space-y-1">
          <p className="font-bold">
            按 {effCount} 人预览（{gCount} 蓝 {eCount} 红）：
            <span className="text-[#2B4C7E]">蓝方 {lineup.good}</span> ｜{' '}
            <span className="text-[#9E2A2B]">红方 {lineup.evil}</span>
          </p>
          <p>
            开局分发隐藏身份与对应夜晚视野：梅林看红方（莫德雷德除外），派西维尔看梅林与莫甘娜，红方（奥伯伦除外）互认。
          </p>
          <p>
            每轮由队长提名出征队员{avConfig.discussion ? '，大家按座次轮流发言后' : '，'}
            全员同时亮票表决（严格过半通过，连续 5
            次否决红方直胜）；入选队员秘密打出任务成功或失败（蓝方只能成功，7 人及以上第 4 轮需 2 张失败）。
          </p>
          <p>
            红方破坏 3 轮任务即胜；蓝方完成 3 轮任务后，刺客可指认一人刺杀，命中梅林红方反胜，否则蓝方获胜。5–10
            人。
          </p>
        </div>
      </div>
    );
  })();
}
