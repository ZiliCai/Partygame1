import type { RuleProps } from './HouseRules';
import { type DriftConfig } from '@partygame/shared';
export function DriftRules({ room, isHost, update }: RuleProps) {
  const driftConfig = room.config as DriftConfig;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 text-xs">
        <div>
          <p className="font-semibold text-[#2C241D]">航程</p>
          <p className="text-[11px] text-[#786B5D]">标准航程离陆地「2 × 人数 + 4」海里，短途少 2 海里</p>
        </div>
        <div className="flex shrink-0 gap-1 bg-[#F3EDE2] p-1 rounded-xl">
          {(['standard', 'short'] as const).map((voyage) => (
            <button
              key={voyage}
              type="button"
              disabled={!isHost}
              onClick={() => update({ ...driftConfig, voyage })}
              className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap transition ${
                driftConfig.voyage === voyage ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
              }`}
            >
              {voyage === 'standard' ? '标准' : '短途'}
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-xl bg-[#E8F0F3] px-3 py-2 text-xs leading-relaxed text-[#12324A] space-y-1">
        <p>开局每人抽到一名乘客，并暗中拿到两张心事：一位要护着的「牵挂」，一位盼着沉海的「宿怨」。</p>
        <p>
          每天清晨分捞漂流物，白天轮流划桨、用牌、抢夺或夺舵，黄昏掌舵者应对海况，入夜每人吃一份口粮，没有就掉体力。
        </p>
        <p>活着上岸 +5，牵挂的人生还 +4，宿怨的人遇难 +4，活着的人再加珍宝面值。支持 3–6 人。</p>
      </div>
    </div>
  );
}
