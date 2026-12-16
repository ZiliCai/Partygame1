import type { RuleProps } from './HouseRules';
import { type LcConfig } from '@partygame/shared';
export function LastcardRules({ room, isHost, update }: RuleProps) {
  const lcConfig = room.config as LcConfig;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs">
        <div>
          <p className="font-semibold text-[#2C241D]">叠加罚牌</p>
          <p className="text-[11px] text-[#786B5D]">被加二 / 加四时，可以叠一张加牌传给下家</p>
        </div>
        <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
          {([false, true] as const).map((on) => (
            <button
              key={String(on)}
              type="button"
              disabled={!isHost}
              onClick={() => update({ ...lcConfig, stack: on })}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                lcConfig.stack === on ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
              }`}
            >
              {on ? '开' : '关'}
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between text-xs">
        <div>
          <p className="font-semibold text-[#2C241D]">喊「喊一张」</p>
          <p className="text-[11px] text-[#786B5D]">出倒数第二张要先喊，忘了喊罚摸 2 张</p>
        </div>
        <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
          {([false, true] as const).map((on) => (
            <button
              key={String(on)}
              type="button"
              disabled={!isHost}
              onClick={() => update({ ...lcConfig, callRule: on })}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                lcConfig.callRule === on ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
              }`}
            >
              {on ? '开' : '关'}
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-xl bg-[#ECF5F0] px-3 py-2 text-xs leading-relaxed text-[#1F5A45] space-y-1">
        <p>
          108 张牌：红黄绿蓝四色的数字牌和跳过、反转、加二，加上变色与变色加四。每人 7 张，翻开一张数字牌开始。
        </p>
        <p>
          轮到你时接一张同色、或数字 /
          符号相同的牌；接不上就摸一张，摸到能接的可以马上出。变色随时能出，变色加四只能在手里没有当前颜色时出，硬出可能被下家质疑。
        </p>
        <p>
          先出完手牌的人获胜，其余人按剩牌分数排名。2–10 人，{lcConfig.stack ? '开了叠加' : '不叠加'}，
          {lcConfig.callRule ? '要喊「喊一张」' : '不用喊「喊一张」'}。
        </p>
      </div>
    </div>
  );
}
