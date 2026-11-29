# 宝石工坊：人机策略优化 + 人机水平选择 —— 执行计划

执行者：Codex（gpt-6.2-astra）。规划者已读过相关代码，下面的文件位置与现状描述可直接信任，但动手前请自己再读一遍对应代码。

## 0. 目标
1. 人机分三档水平：**入门 / 普通 / 高手**，房主加人机时选择，可在开局前修改。
2. 「普通」= 现在的人机，行为完全不变（之前的平衡模拟以它为准）。
3. 「高手」明显更强，「入门」明显更弱但仍像在认真玩。
4. 人机只能用自己座位看得到的信息，不许看牌堆顺序和别人的暗中预留。

## 1. 现状（规划者已核实）
- 引擎接口 `packages/shared/src/engine/types.ts`：`chooseBotAction(state, seatIndex, rng?)`，没有水平参数。
- 宝石人机在 `packages/shared/src/games/gems/engine.ts`：`chooseBot()`，配套 `turnsToAfford`、`pickGoal`、`isStalled`、`patronHelp` 等（这些是最近按平衡评估改过的，见 `reviews/gems-balance/APPLIED.md`）。
- 引擎每局随机先手（`startTurnIdx`），终局轮在轮回先手前结束。
- 座位类型 `RoomSeat` 在 `packages/shared/src/types/common.ts`（`isBot` 等字段）。
- 服务端 `apps/server/src/rooms/roomManager.ts`：
  - `room:add_bot`（只传 `code`）、`room:remove_bot`，房主、等待阶段才可操作；
  - `scheduleBotTurnIfNeeded` 里调用 `engine.chooseBotAction(liveRoom.rawGameState, currentSeatIdx)`，**传的是原始完整状态**；
  - 房间（含 seats）会持久化到 SQLite 快照，重开/重赛会复用 seats。
- Socket 事件类型在 `packages/shared/src/types/` 下（`'room:add_bot'` 的 payload 定义）。
- 前端 `apps/web/src/pages/RoomPage.tsx`：「加人机补位」按钮直接 emit `room:add_bot`；座位卡上人机显示「AI」小标签。
- 飞行棋 `packages/shared/src/games/ludo/engine.ts` 也有 `chooseBotAction`，本次不改它的策略。
- 已有平衡评估：`reviews/gems-balance/`（summary.md、三份报告和模拟脚本），里面详细分析了现有人机的缺陷，**请先读 summary.md**。

## 2. 数据与接口
- shared 新增 `export type BotLevel = 'easy' | 'normal' | 'hard'`，中文名 `BOT_LEVEL_NAMES = { easy: '入门', normal: '普通', hard: '高手' }`，以及一行说明文字（给选择面板用）。
- `RoomSeat` 增加可选字段 `botLevel?: BotLevel`；缺省一律按 `'normal'` 处理（兼容旧房间快照）。
- `GameEngine.chooseBotAction(state, seatIndex, rng?, level?)` 增加可选第 4 个参数；再加一个可选只读属性 `supportsBotLevels?: boolean`。宝石引擎设为 `true`，飞行棋不设（忽略 level，行为不变）。
- 服务端调用时传入该座位的 `seat.botLevel ?? 'normal'`。

## 3. 防作弊（必须）
- 宝石引擎的 `chooseBotAction` 入口处先 `projectStateForViewer(state, seatIndex)`，三档人机都只基于投影后的状态决策（牌堆为空数组、别人的暗预留是 hidden 卡）。
- 高手如需模拟未来，只能对未知牌做「随机采样」（从该座位视角下可能的剩余牌中抽），不能读真实牌序。
- 加测试：同一局面只打乱 `decks` 顺序或替换别人暗预留的内容，三档人机给出的动作必须完全相同（固定 rng）。

## 4. 三档策略
### 普通（normal）
- 就是当前 `chooseBot`，逻辑一行不改。实现方式：把现有函数原样保留为 normal 分支。
- **回归保护**：改动前先用现有代码，对 2/3/4 人各 10 个固定种子跑完整人机局，把每一步动作序列存成测试夹具（JSON，放 `packages/shared/src/games/gems/__fixtures__/`）；改动后加测试断言 normal 完全复现这些序列。注意：投影后决策若导致 normal 行为变化（normal 原本只读可见信息的话不会变），要在报告里说明并以「不看隐藏信息」为准。

### 入门（easy）
- 像新手：会买能买的牌、会朝一个目标拿宝石，但规划短、常犯小错。
- 建议：目标只看市场上最便宜/最近的牌；不刻意追贵客；不主动预留（除非拿宝石无路可走）；约 25% 的回合在合法拿取里随机选；超 10 枚时随机归还。
- 必须仍能正常把游戏打完，不出现卡死。

### 高手（hard）
在 normal 基础上加强（以下为方向，具体权重自行实验调优，用模拟数据说话）：
1. **完整计划**：评估「目标牌 + 下一张」的两步路线，而不是只看单张；把折扣对后续牌的价值算进去。
2. **贵客规划**：计算离每位贵客还差几张、哪些颜色，优先买能同时推进贵客的牌。
3. **终局意识**：已触发最后一轮或自己/对手接近目标分时，改为最大化本轮得分；能本回合达标或超过领先者就优先；判断是否需要阻挡。
4. **阻挡**：对手下一回合就能买到的高分牌/会触发贵客或胜利的牌，在代价可接受时预留抢走（同时拿金箔）。
5. **宝石管理**：避免溢出归还；归还时保留目标需要的颜色和金箔；注意同色拿 2 需库存 ≥4、库存被对手抢光的风险。
6. 可选：对少量候选动作做 1 步前瞻或带随机采样的浅层模拟，但**单次决策耗时 p95 < 50ms**（服务端单线程，不能卡住其他房间）。

## 5. 服务端
- `room:add_bot` payload 增加可选 `level?: BotLevel`，校验非法值（报错「人机水平无效」），默认 `'normal'`，写入座位。
- 新增 `room:set_bot_level`（payload：`code`、`seatIndex`、`level`）：仅房主、仅等待阶段、只能改人机座位；改完持久化并广播。
- `scheduleBotTurnIfNeeded` 把 `seat.botLevel ?? 'normal'` 传给引擎。
- 重赛 / 再来一局时保留各人机的水平。
- `apps/server/src/server.test.ts` 补测试：带 level 加人机、默认 normal、非法 level 被拒、非房主不能改、开局后不能改、改水平成功后广播的 seats 里能看到。

## 6. 前端（移动端优先，402×874 为基准）
- 仅当前游戏引擎 `supportsBotLevels` 时显示水平相关 UI（飞行棋保持原样）。前端可以从 shared 的引擎或 catalog 判断，自行选一种干净的方式。
- 「加人机补位」点击后弹出底部小面板（与现有 CardSheet 风格一致：圆角、浅色、`animate-sheet-up`），三个选项：入门 / 普通 / 高手，每个配一行说明；选完即添加。默认高亮上次选择（localStorage 记忆，读写包 try/catch）。
- 座位卡上的人机标签从「AI」改为「AI·普通」这种形式；房主在等待阶段点击该标签可在三档间切换（emit `room:set_bot_level`）。非房主只读。
- 文案全部中文，风格与现有页面一致；不要改座位卡尺寸（`.seat-card` 76px 固定，满员不能闪动）。

## 7. 验收（全部要有数据）
在 `reviews/bot-ai/` 下写模拟脚本（运行方式：`node --import tsx reviews/bot-ai/<脚本>.ts`，不要用 `node_modules/.bin/tsx`，沙箱会拒绝它的 IPC 监听），目标 15 分，每组至少 1,000 局，随机先手已内置：
| 对局 | 指标 | 目标 |
| --- | --- | --- |
| 2 人：高手 vs 普通 | 高手胜率 | ≥ 65% |
| 2 人：普通 vs 入门 | 普通胜率 | ≥ 65% |
| 4 人：1 高手 + 3 普通 | 高手胜率 | ≥ 40%（基准 25%） |
| 4 人：全高手 / 全入门 | 完赛率、平均轮数 | 100% 完赛；入门平均轮数 ≤ 普通的 1.5 倍 |
| 所有组合 | 卡死 / 无合法动作 | 0 |
| 高手单次决策 | 耗时 p95 | < 50ms |
- 达不到目标时继续调策略；实在达不到就在报告里如实写出差距与原因，不要改验收标准。
- 必须通过：`pnpm -r typecheck`、`pnpm -r test`、`pnpm --filter web build`，以及 `pnpm --filter @partygame/shared build`（服务端读的是 shared 的 dist）。

## 8. 约束
- 不改游戏规则、卡牌/贵客数据、配色、图片和任何视觉样式（除了第 6 节的人机水平 UI）。
- 不改飞行棋人机行为。
- 不加新依赖。
- 不要启动或停止开发服务器（3001/5173 端口由用户的预览在用）。
- 不改 `reviews/gems-balance/` 里的任何文件。
- 代码注释用英文，界面文案用中文，沿用现有代码风格。

## 9. 交付
写 `reviews/bot-ai/REPORT.md`（中文）：
1. 改了哪些文件、各做了什么；
2. 三档策略的具体做法和关键参数；
3. 第 7 节验收表的实测数据（附复现命令）；
4. 已知不足、未完成项和后续建议。
