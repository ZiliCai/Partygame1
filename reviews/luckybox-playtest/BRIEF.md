# 任务：带人机试玩《超级幸运盒子》复刻并修问题（Astra）

## 背景
- 仓库 `/Users/czl/Desktop/线上桌游`，仅本机自用。规则依据 `docs/luckybox/RULES.md`（含"本复刻的取舍"一节）。
- 代码：`packages/shared/src/games/luckybox/`（types / data / engine / bot / engine.test.ts）。测试：`pnpm --filter @partygame/shared test`；构建：`pnpm --filter @partygame/shared build`。
- 这是同时行动的游戏：`luckyboxEngine.getActiveSeats(state)` 返回所有还要操作的座位；服务端每次挑一个人机座位行动。
- 参考统计脚本：`/private/tmp/claude-501/-Users-czl-Desktop-----/7acf98ef-ccc2-4027-811b-9d7015420338/scratchpad/lbstats.mjs`（用 dist，参数是逗号分隔的人机等级）。

## 要做的
1. 写 `reviews/luckybox-playtest/playtest.ts`（可用 vitest 或 tsx 跑），批量自对弈：1/2/3/4/6/8/12 人，各等级混合，每档至少 300 局。统计：平均分、分数分布、满盒数、星星/月亮/闪电使用、连锁长度、平局率、每局决策数，以及单人平均分（对照规则书单人评级：45 以下很差，60–64 不错，70+ 顶尖）。
2. 规则审计：逐条对照 RULES.md 检查引擎。重点：闪电首尾相连与花费；有完全匹配时必须划；奖励连锁、同时完成行列拿两份；星星每轮最多算 3 颗；轮末计分 15/12/10/8 与移除；摸 3 留 1；牌库耗尽洗弃牌堆（12 人局两套卡）；月亮 ±6（并列都算、两人局不扣、单人表）；平分看月亮。发现 bug 就修引擎并补测试。
3. 隐藏信息审计：`projectLb` 给每个座位的视图不得泄露别人的待选盒子和数字牌库；人机只用自己座位的投影做决定。
4. 人机强度：要求 hard > normal > easy 稳定成立（4 人局 hard 对 normal 胜率明显 > 50%，单人 hard 平均分尽量 ≥ 65）。可以改 `bot.ts`；改完给出前后对比数据。
5. 不改 `apps/web` 前端代码和美术；不启动或停止任何开发服务器（3001/5173 端口是用户的）。

## 交付
- `reviews/luckybox-playtest/report.md`：发现的问题、怎么修的、统计数据（表格）、仍未解决的问题。
- 所有改动后 `pnpm --filter @partygame/shared test` 和 `pnpm --filter @partygame/shared build` 必须通过。
