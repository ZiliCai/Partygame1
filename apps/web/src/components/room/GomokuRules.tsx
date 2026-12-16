import type { RuleProps } from './HouseRules';
import { type GomokuConfig, type XqConfig } from '@partygame/shared';
import { StoneIcon } from '../gomoku/GomokuBoard';
import { XqPieceIcon } from '../xiangqi/XiangqiBoard';
export function GomokuRules({ room, isHost, update }: RuleProps) {
  const isGomoku = room.gameType === 'gomoku';
  const classicConfig = room.config as GomokuConfig | XqConfig;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 text-xs">
        <div>
          <p className="font-semibold text-[#2C241D] flex items-center gap-1">
            {isGomoku ? <StoneIcon color={0} size={14} /> : <XqPieceIcon cell={1} size={16} />}
            {isGomoku ? '谁执黑先行' : '谁执红先走'}
          </p>
          <p className="text-[11px] text-[#786B5D]">按座位顺序：左上是 1 号位</p>
        </div>
        <div className="flex shrink-0 gap-1 bg-[#F3EDE2] p-1 rounded-xl">
          {(['random', 'seat0', 'seat1'] as const).map((first) => (
            <button
              key={first}
              type="button"
              disabled={!isHost}
              onClick={() => update({ ...classicConfig, first })}
              className={`px-2.5 py-1.5 rounded-lg font-semibold whitespace-nowrap transition ${
                classicConfig.first === first ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
              }`}
            >
              {first === 'random' ? '随机' : first === 'seat0' ? '1 号位' : '2 号位'}
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-xl bg-[#F6EEDF] px-3 py-2 text-xs leading-relaxed text-[#5A3A1A] space-y-1">
        {isGomoku ? (
          <>
            <p>15×15 棋盘，黑棋先行，横竖斜先连成五子者胜（无禁手）。</p>
            <p>可以找好友对弈，也可以加入门 / 普通 / 高手 AI 练棋。悔棋需对方同意，也能求和或认输。</p>
          </>
        ) : (
          <>
            <p>完整象棋规则：蹩马腿、塞象眼、炮隔子吃、将帅不照面、不能送将；将死和困毙都判负，长将判负。</p>
            <p>可以找好友对弈，也可以加入门 / 普通 / 高手 AI 练棋。悔棋、求和需对方同意，随时可以认输。</p>
          </>
        )}
      </div>
    </div>
  );
}
