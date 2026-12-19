# 《七大奇迹：对决》（`duel`）规则与实现说明

## 1. 游戏定位与人数
- **核心机制**：2 人专属三纪元金字塔明暗牌阵轮抽、资源与自由贸易计价、免费建筑连锁、七奇观配额争夺、发展印记与军/科/分三线即时决胜。
- **人数与模式**：固定 **2 人**；房主可在开局前选择奇观分配方式：
  - **蛇形轮抽奇观（`snake`，默认）**：开局分两批各 4 座奇观，依次按 `A-B-B-剩余归A` 与 `B-A-A-剩余归B` 轮流挑选，策略公平。
  - **随机快局（`random`）**：直接随机分配各 4 座奇观，秒开第 I 纪元。

## 2. 三线胜利与牌阵构造
1. **即时军事胜利**：军势轨共 19 格（`-9..+9`），将标记推进到对手端底线 `±9` 立即获胜；经过 `±3` 与 `±6` 格时还会迫使对手交纳 `2` 金 / `5` 金战备掠夺（每档每方最多触发一次）。
2. **即时科研胜利**：集齐 **6 种不同科研符号**（卡牌提供 6 种 + 「城邦法典」印记提供第 7 种）立即夺冠。每凑成 1 对相同的科研符号，立即任选 1 枚公开发展印记。
3. **三纪元牌阵**：
   - 第 I 纪元（2-3-4-5-6 正金字塔，23 抽 20 张）
   - 第 II 纪元（6-5-4-3-2 倒金字塔，23 抽 20 张）
   - 第 III 纪元（2-3-4-2-4-3-2 双峰菱阵，14 基础 + 6 行会 = 20 张）
   - 新纪元由当前军势落后者（平局则由上纪元末手玩家）指定先手。
4. **7 座奇观封顶**：双方共享全场 7 座上限，第 7 座建成后剩余未动工的第 8 座自动停工。

## 3. 隐藏信息投影与防作弊
- `projectStateForViewer` 严格剥离 `ageDecks` 剩余牌序与 `reserveTokens` 秘密印记池（仅在玩家筑造「万卷大书库」时向当前行动者本人暴露 3 枚可选印记），且牌阵所有尚未翻面的暗牌一律遮蔽为 `cardId: null`。

## 4. AI 难度分级与胜率实测
使用 `duel_bench.ts` 对每组 160 局实测（三线胜利齐全，单步均值 `< 0.5ms`，峰值 `1.70ms`）：
- **`hard` vs `normal`（160 局，`maxStepMs = 1.70ms`，胜因 `military: 24, science: 15, civilian: 121`）**：
  - `hard`：胜率 **82.5%**，平均得分 **57.8**
  - `normal`：胜率 **17.5%**，平均得分 **41.5**
- **`hard` vs `easy`（160 局，`maxStepMs = 1.18ms`）**：
  - `hard`：胜率 **88.4%**，平均得分 **61.9**
  - `easy`：胜率 **11.6%**，平均得分 **39.5**
- **`normal` vs `easy`（160 局，`maxStepMs = 0.24ms`）**：
  - `normal`：胜率 **62.5%**，平均得分 **51.7**
  - `easy`：胜率 **37.5%**，平均得分 **47.7**

## 5. 美术与资产清单
- 游戏封面：[cover.jpg](file:///Users/czl/Desktop/线上桌游/apps/web/public/assets/duel/cover.jpg)（960×640，167.4 KB）
- 纪元暗牌牌背：[card-back.webp](file:///Users/czl/Desktop/线上桌游/apps/web/public/assets/duel/card-back.webp)（180×260，12.5 KB）
- 7 类建筑卡牌插画（各 180×120 WebP）：`card-raw.webp`（原料）、`card-crafted.webp`（工坊）、`card-civic.webp`（市政）、`card-science.webp`（科研）、`card-military.webp`（军备）、`card-commerce.webp`（商贸）、`card-guild.webp`（行会）
- 军势平衡轨底板：[military-track.webp](file:///Users/czl/Desktop/线上桌游/apps/web/public/assets/duel/military-track.webp)（960×120，11.3 KB）
- 奇观卡片底图：[wonder-bg.webp](file:///Users/czl/Desktop/线上桌游/apps/web/public/assets/duel/wonder-bg.webp)（240×120，3.8 KB）

## 6. 关键代码索引
- 共享引擎与 AI：`packages/shared/src/games/duel/`（`types.ts`、`cards.ts`、`rules.ts`、`engine.ts`、`bot.ts`、`engine.test.ts`）
- 服务端注册与校验：`apps/server/src/lib/actionSchemas.ts`、`apps/server/src/rooms/roomManager.ts`、`apps/server/src/db/database.ts`
- 前端组件与样式：`apps/web/src/components/duel/`（`DuelPieces.tsx`、`DuelMilitaryTrack.tsx`、`DuelPyramid.tsx`、`DuelCityPanel.tsx`、`DuelGameView.tsx`、`duel.css`）、`apps/web/src/pages/RoomPage.tsx`
