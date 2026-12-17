import type { RuleProps } from './HouseRules';
import {
  type MonoConfig,
  type FoundryConfig,
  type HoldemConfig,
  type DengyanConfig,
  type DdzConfig,
  type GdConfig,
  type DrawConfig,
  type FsConfig,
  type TalismanConfig,
  type GemsConfig,
} from '@partygame/shared';
import { InlineGem } from '../gems/GemPieces';
import { MonoSettings } from '../monopoly/MonoSettings';
import { FoundrySettings } from '../foundry/FoundrySettings';
import { HoldemSettings } from '../holdem/HoldemSettings';
import { DengyanSettings } from '../dengyan/DengyanSettings';
import { DdzSettings, GdSettings } from '../climb/ClimbSettings';
import { DrawSettings } from '../draw/DrawSettings';
import { CATEGORY_STYLE, CoinIcon } from '../valley/ValleyPieces';
export function IsleRules({ room, isHost, update }: RuleProps) {
  return (
    <div className="rounded-xl bg-[#EEF5F1] px-3 py-2 text-xs leading-relaxed text-[#24534C] space-y-1">
      <p>19 块六边形地块随机拼成海岛。开局每人建两座村庄、两条路，第二座村庄立刻拿到周围的资源。</p>
      <p>轮到你时掷两颗骰子，对应点数的地块给相邻村庄 1 张、城镇 2 张资源；掷出 7 要弃牌并挪动山贼。</p>
      <p>
        用资源修路、建村庄、升城镇、买锦囊，和别人讨价还价或找银行与港口兑换。先到 10 分者胜。3–4
        人，没有房规可调。
      </p>
    </div>
  );
}
export function DrawRules({ room, isHost, update }: RuleProps) {
  const drawConfig = room.config as DrawConfig;
  return <DrawSettings config={drawConfig} isHost={isHost} onChange={(config) => update(config)} />;
}
export function DoudizhuRules({ room, isHost, update }: RuleProps) {
  const ddzConfig = room.config as DdzConfig;
  return <DdzSettings config={ddzConfig} isHost={isHost} onChange={(config) => update(config)} />;
}
export function GuandanRules({ room, isHost, update }: RuleProps) {
  const gdConfig = room.config as GdConfig;
  return <GdSettings config={gdConfig} isHost={isHost} onChange={(config) => update(config)} />;
}
export function DengyanRules({ room, isHost, update }: RuleProps) {
  const dengyanConfig = room.config as DengyanConfig;
  return <DengyanSettings config={dengyanConfig} isHost={isHost} onChange={(config) => update(config)} />;
}
export function HoldemRules({ room, isHost, update }: RuleProps) {
  const holdemConfig = room.config as HoldemConfig;
  return <HoldemSettings config={holdemConfig} isHost={isHost} onChange={(config) => update(config)} />;
}
export function FoundryRules({ room, isHost, update }: RuleProps) {
  const foundryConfig = room.config as FoundryConfig;
  return <FoundrySettings config={foundryConfig} disabled={!isHost} update={(config) => update(config)} />;
}
export function MonopolyRules({ room, isHost, update }: RuleProps) {
  const monoConfig = room.config as MonoConfig;
  return <MonoSettings config={monoConfig} disabled={!isHost} update={(config) => update(config)} />;
}
export function SixthRules({ room, isHost, update }: RuleProps) {
  return (
    <div className="rounded-xl bg-[#FBEFE6] px-3 py-2 text-xs leading-relaxed text-[#6F3A22] space-y-1">
      <p>每轮每人 10 张数字牌，桌上 4 列。所有人同时暗出一张，翻开后从小到大接到末尾最接近它的那一列。</p>
      <p>成了某列第 6 张就收走前 5 张；比各列都小就任选一列收走。收走的牌按火苗数记罚点。</p>
      <p>有人罚满 66 点时结束，罚点最少者胜。2–10 人，没有房规可调。</p>
    </div>
  );
}
export function RailwayRules({ room, isHost, update }: RuleProps) {
  return (
    <div className="rounded-xl bg-[#F2F3E9] px-3 py-2 text-xs leading-relaxed text-[#35544D] space-y-1">
      <p>每人 45 节车厢、4 张车厢牌。开局从 3 张车票中至少保留 2 张。</p>
      <p>轮到你时，摸两张车厢牌、用同色牌铺一条线路，或抽三张车票至少留一张。明牌机车占整个回合。</p>
      <p>任一车队余下两节或更少时，每人再走一回合。完成的票加分，未完成的票扣分，最长连续路线加 10 分。</p>
    </div>
  );
}
export function LuckyboxRules({ room, isHost, update }: RuleProps) {
  return (
    <div className="text-[11px] leading-relaxed text-[#786B5D] bg-[#F7F3EC] rounded-xl px-3 py-2 flex flex-col gap-1">
      <p>每回合翻一个数字，所有人同时在自己的 3×3 盒子里划掉它；闪电可以把数字 ±1。</p>
      <p>凑满一行一列拿星星、月亮、闪电和连锁奖励；整盒划满按轮次得 15 / 12 / 10 / 8 分。</p>
      <p>共 4 轮。1–12 人，没有房规可调。</p>
    </div>
  );
}
export function FengshengRules({ room, isHost, update }: RuleProps) {
  const fsConfig = room.config as FsConfig;
  return (
    <>
      <div className="flex items-center justify-between text-xs">
        <div>
          <p className="font-semibold text-[#2C241D]">简易版</p>
          <p className="text-[11px] text-[#786B5D]">4 人、6 人局不放打酱油的，适合新手</p>
        </div>
        <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
          {([false, true] as const).map((on) => (
            <button
              key={String(on)}
              type="button"
              disabled={!isHost}
              onClick={() => update({ ...fsConfig, simple: on })}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                fsConfig.simple === on ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
              }`}
            >
              {on ? '开' : '关'}
            </button>
          ))}
        </div>
      </div>
      <div className="text-[11px] leading-relaxed text-[#786B5D] bg-[#F7F3EC] rounded-xl px-3 py-2 flex flex-col gap-1">
        <p>身份保密：潜伏战线（红）、军情处（蓝）、打酱油的（各有机密任务），连队友也互不知道。</p>
        <p>
          每回合必须传出一张情报：密电、文本依次传，直达只给一人。每人决定收不收；功能牌可以截获、破译、锁定、退回、识破。
        </p>
        <p>本阵营任一人集齐 3 张本色情报全队获胜；收到 3 张黑色情报牺牲。3–9 人，角色技能暂未实现。</p>
      </div>
    </>
  );
}
export function TalismanRules({ room, isHost, update }: RuleProps) {
  const talismanConfig = room.config as TalismanConfig;
  return (
    <>
      <div className="flex items-center justify-between text-xs">
        <div>
          <p className="font-semibold text-[#2C241D]">符数表</p>
          <p className="text-[11px] text-[#786B5D]">在念符按钮上标出每道符的去向，关掉就全靠自己数</p>
        </div>
        <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
          {([true, false] as const).map((on) => (
            <button
              key={String(on)}
              type="button"
              disabled={!isHost}
              onClick={() => update({ ...talismanConfig, helper: on })}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                talismanConfig.helper === on ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
              }`}
            >
              {on ? '开' : '关'}
            </button>
          ))}
        </div>
      </div>
      <div className="text-[11px] leading-relaxed text-[#786B5D] bg-[#F7F3EC] rounded-xl px-3 py-2 flex flex-col gap-1">
        <p>先生把功课符抽好，面朝外插上每个人的符架：同门的符你看得一清二楚，自己的一张也看不见。</p>
        <p>
          轮到你就念一道你觉得自己有的符（1–8
          号，数字越小越稀有越厉害）。念中了生效，还能接着念更大的号；念错了符纸糊脸、扣元气。
        </p>
        <p>有人倒下或有人打空符架，这一小局结束：收官者 +3，其他站着的 +1。先到 8 分获胜。</p>
      </div>
    </>
  );
}
export function ValleyRules({ room, isHost, update }: RuleProps) {
  return (
    <>
      <div className="text-[11px] leading-relaxed text-[#786B5D] bg-[#F7F3EC] rounded-xl px-3 py-2 flex flex-col gap-1">
        <p>
          每回合：掷骰 → 对应点数的建筑开工赚 <CoinIcon size={13} /> → 买一座建筑，或建一座自己的地标。谁先建齐 4
          座地标（风车、灯会牌坊、观星台、钟楼）谁立刻获胜。
        </p>
        <p className="flex flex-wrap gap-x-2 gap-y-0.5">
          {(['field', 'shop', 'food', 'estate'] as const).map((c) => (
            <span key={c} className="inline-flex items-center gap-1">
              <span
                className="rounded-full px-1.5 text-[10px] font-bold text-white leading-4"
                style={{ background: CATEGORY_STYLE[c].color }}
              >
                {CATEGORY_STYLE[c].label}
              </span>
              {CATEGORY_STYLE[c].rule}
            </span>
          ))}
        </p>
        <p>风车让你掷 2 颗骰子；庄园里的钱庄能点名收钱，换铺能和别人交换建筑。</p>
      </div>
    </>
  );
}
export function GemsRules({ room, isHost, update }: RuleProps) {
  const gemsConfig = room.config as GemsConfig;
  return (
    <>
      <div className="flex items-center justify-between text-xs">
        <div>
          <p className="font-semibold text-[#2C241D]">目标分数</p>
          <p className="text-[11px] text-[#786B5D]">有人达到后打完本轮结算</p>
        </div>
        <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
          {([12, 15, 18] as const).map((score) => (
            <button
              key={score}
              type="button"
              disabled={!isHost}
              onClick={() => update({ ...gemsConfig, targetScore: score })}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                gemsConfig.targetScore === score ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
              }`}
            >
              {score} 分
            </button>
          ))}
        </div>
      </div>
      <p className="text-[11px] leading-relaxed text-[#786B5D] bg-[#F7F3EC] rounded-xl px-3 py-2">
        每回合三选一：拿 3 枚不同宝石或 2 枚同色宝石；购入一张卡（之后买卡永久便宜 1 枚该色宝石）；预留一张卡并得 1
        枚万能
        <InlineGem color="gold" size={14} />
        。卡牌颜色凑够，贵客会自动登门 +3 分。
      </p>
    </>
  );
}
