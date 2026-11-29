# 任务：按试玩报告改进《风声》机器人（Astra）

依据你上一轮的报告 `reviews/fengsheng-playtest/report.md` 第 5 节「优先调整的机器人决策」的 4 条，修改 `packages/shared/src/games/fengsheng/bot.ts`：

1. 直达弹回的胜负：拒收会让发件人强收时，把发件人差几张、自己的风险一起估值（`decide`、`respondEmptyStack` 的退回）。
2. 试探证据复用：按「已排除哪个阵营」选下一次试探的目标和牌；`fsBeliefs` 用私下确认的身份扣减其他未知席的阵营配额。
3. 传后阶段（`post`）也评估试探、真伪莫辨，以及阿十、老金等囤牌任务。
4. 保命和任务分开算：小白争首死、老鬼持四红求死时不要自动烧黑；`chooseSend` 估算送黑时先扣除选中的那张锁定。

## 注意（规则口径有调整，请以当前代码为准）
- 用户和规划者确认：**试探的牌面（赌哪个身份、是否猜中）只有双方知道；被试探者照牌做的动作（抽两张、弃一张、宣称「我是好人」「其实我是卧底」）所有人都看得到**。引擎已经改回这个口径：`probeResult` 事件对所有人公开（只含 `shown`，不含赌注），弃牌提示公开。机器人可以利用旁人看到的这些公开动作。
- 出牌后的响应顺序已改为不再询问出牌人自己。

## 要求
- 只改 `bot.ts`（必要时可在 `engine.test.ts` 加测试）；不要改 `engine.ts`、`types.ts`、`data.ts`、网页、服务器和 docs；不加依赖，不做 git 操作；不要启动或停止开发服务器。
- 机器人只能使用自己座位的投影视图。
- 用你的 `reviews/fengsheng-playtest/playtest.ts` 对比改动前后：各阵营胜率、平均回合、死亡数、上述 4 类问题的发生次数，高手对普通、普通对简单的胜率。
- 运行 `pnpm --filter @partygame/shared test` 和 `pnpm --filter @partygame/shared build` 确认通过。

## 交付
中文 `reviews/fengsheng-playtest/bot-v2.md`：改了什么（函数级）、前后对比数据、仍未解决的问题。
