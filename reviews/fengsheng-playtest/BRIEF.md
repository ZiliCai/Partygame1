# 任务：带领人机试玩本机自用复刻的《风声》并找问题（Astra）

## 背景
- 仓库 `/Users/czl/Desktop/线上桌游`，手机 H5 好友桌游平台，仅本机自用。
- 《风声》复刻 v0 刚写完：
  - 原作规则参考：`docs/fengsheng/RULES.md`（以此为准；文中标「不确定」的地方按文中注明的做法）。
  - 引擎：`packages/shared/src/games/fengsheng/`（`engine.ts` 流程与结算，`bot.ts` 人机，`data.ts` 81 张牌与角色，`engine.test.ts` 测试，`selfplay.ts` 自对打脚本）。
  - 网页：`apps/web/src/components/fengsheng/FengshengGameView.tsx`；服务器接入在 `apps/server/src/rooms/roomManager.ts`。
- 开发服务器（3001/5173）由用户在跑，**不要启动或停止**。

## 要做的事
1. **你亲自坐一个座位，和人机打完整局**：写一个试玩脚本（放 `reviews/fengsheng-playtest/`，`node --import tsx` 运行），你的座位只能读 `projectStateForViewer` 给你的视图，每一步由你的策略决定（可以比 bot 更像真人：会推理、会伪装、会用锁定/截获/识破），其他座位用 `chooseBotAction`（easy/normal/hard 混合）。5 人、7 人、9 人局各打若干局，至少挑 3 局输出逐步日志，自己读一遍，像真人玩家一样记录体验。
2. **规则核对**：逐条对照 RULES.md 检查引擎，特别是：三步传递与出牌时机、优先权顺序、后发先至的识破连锁、截获被再截获、退回（密电/文本/直达）、锁定与调虎离山冲突、破译、烧毁、真伪莫辨、试探（18 张的身份与抽二/弃一、只有双方可见）、死亡与输掉游戏、机密任务判定、只剩一人、牌库洗回（试探区）。列出与原作不符或有漏洞的地方。
3. **隐藏信息**：确认任何视图都看不到别人的手牌、身份、扣着的情报、别人的试探结果；`logs` 和 `history` 里也不能泄露。
4. **人机质量**：统计各阵营胜率、平均回合数、死亡人数、每种功能牌的使用率和效果；指出人机明显犯傻或可被利用的地方，并给出改进建议（具体到 `bot.ts` 的函数）。
5. **节奏**：按服务器的人机延迟（`roomManager.ts` 的 `botDelayFor`，`botDelayMs=650`）和真人每次决策约 4 秒，估算一局时长；指出真人会被频繁打断（响应窗口）的地方。
6. **界面走查**：读 `FengshengGameView.tsx`，从真人玩家角度指出流程上会困惑或操作别扭的地方（你看不到画面，按代码推断即可，注明是推断）。

## 修改权限
- 可以修复 `packages/shared/src/games/fengsheng/` 里**明确的规则 bug**，每处都要加测试，并在报告里逐条列出改动（文件、函数、原因）。改完运行 `pnpm --filter @partygame/shared test` 和 `pnpm --filter @partygame/shared build` 确认通过。
- 不要改网页和服务器代码，不要改 `docs/`；不加依赖；不做 git 操作。

## 交付
中文报告 `reviews/fengsheng-playtest/report.md`：
1. 一段话结论（能不能玩、最大的 3 个问题）。
2. 试玩体验（附日志片段）。
3. 规则核对结果（与原作不符处、bug、你已修复的列表）。
4. 隐藏信息检查。
5. 人机统计与改进建议。
6. 节奏估算。
7. 界面走查建议。
8. 复现命令。
