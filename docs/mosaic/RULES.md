# 《琉璃拼砖》（`mosaic`）规则与实现说明

## 1. 游戏定位与人数
- **核心机制**：工坊圆盘公开轮抽、五色陶瓷备砖槽容量规划、5×5 花墙正交连携计分、先手主动权争夺与终局行/列/五色大赏。
- **人数与模式**：支持 2–4 人，对应摆出 **5 / 7 / 9** 只工坊圆盘（每盘 4 枚，总共 100 枚五色瓷砖循环使用）。
- **房主可选花墙模式**：
  - **经典斜纹墙（`classic`，默认）**：标准五色斜向平移拉丁方阵。
  - **随机拉丁墙（`latin`）**：开局随机置换行与列，每行每列仍保证五色各一，每局带来全新邻接路线。

## 2. 轮抽与拼贴计分
1. **取砖阶段（`draft`）**：从任一尚存瓷砖的工坊圆盘取走某色全部瓷砖，余下瓷砖滑入中央余料区；或直接从中央余料区取走某色全部瓷砖（本轮首位从中央拿砖者同时取得先手标记 `1` 放入负分槽）。
2. **备砖与跌落限制**：1–5 号备砖槽各自只能摆放一种颜色，且同一行花墙已拼贴过的颜色不可再放；超出容量上限或直接弃置的瓷砖依次落入负分槽（`-1, -1, -2, -2, -2, -3, -3`），总分最低扣至 `0`。
3. **正交连携与余料回收**：圆盘与中央全部清空时统一上墙结算；单独落下得 1 分，若仅横向或纵向相连则记所在连续长度，若横向与纵向同时相连则两向长度累加得分。上墙后的多余瓷砖与负分瓷砖退回窑渣堆，布袋耗尽时洗入窑渣堆续抽。
4. **终局大赏**：任意玩家拼满花墙任意一整横行后结束本轮即入终局结算，另计：每整横行 **+2 分**、每整纵列 **+7 分**、每五色全齐 **+10 分**。平手依次比较整行数与累计负分。

## 3. 隐藏信息投影与服务端防作弊
- 服务端严格保管 `bag` 顺序，`projectStateForViewer` 仅透出 `bagCount`、`discardCount` 及 `discardCounts` 各色公开数量，玩家与观战端均无法窥探后续抓砖次序。
- 所有 `pick` 请求均经 `actionSchemas.ts`（`source: 'center' | 0..8`、`color` 五色枚举、`targetRow: -1..4`）与 `mosaicCanPlaceOnRow` 逐项校验。

## 4. AI 难度分级与胜率实测
使用 `mosaic_bench.ts` 实测（覆盖 2–4 人桌，单步决策峰值 `< 1.2ms`）：
- **2 人 `[hard, normal]`（160 局，`maxStepMs = 1.17ms`）**：
  - `hard`：胜率 **75.6%**，平均得分 **61.0**
  - `normal`：胜率 **24.4%**，平均得分 **47.7**
- **2 人 `[hard, easy]`（160 局，`maxStepMs = 0.34ms`）**：
  - `hard`：胜率 **100.0%**，平均得分 **54.6**
  - `easy`：胜率 **0.0%**，平均得分 **14.8**
- **3 人 `[hard, normal, easy]`（180 局，`maxStepMs = 0.37ms`）**：
  - `hard`：胜率 **80.3%**，平均得分 **64.8**
  - `normal`：胜率 **19.7%**，平均得分 **50.2**
  - `easy`：胜率 **0.0%**，平均得分 **14.5**
- **4 人 `[hard, normal, normal, easy]`（150 局，`maxStepMs = 0.34ms`）**：
  - `hard`：胜率 **74.7%**，平均得分 **67.3**
  - `normal`：胜率 **12.3%**，平均得分 **51.8**
  - `easy`：胜率 **0.7%**，平均得分 **11.8**

## 5. 美术与资产清单
- 游戏封面：[cover.jpg](file:///Users/czl/Desktop/线上桌游/apps/web/public/assets/mosaic/cover.jpg)（960×640，176.3 KB）
- 工坊陶盘底图：[saucer-bg.webp](file:///Users/czl/Desktop/线上桌游/apps/web/public/assets/mosaic/saucer-bg.webp)（256×256，7.5 KB）

## 6. 关键代码索引
- 共享引擎与 AI：`packages/shared/src/games/mosaic/`（`types.ts`、`data.ts`、`rules.ts`、`engine.ts`、`bot.ts`、`engine.test.ts`）
- 服务端注册与校验：`apps/server/src/lib/actionSchemas.ts`、`apps/server/src/rooms/roomManager.ts`、`apps/server/src/db/database.ts`
- 前端组件与样式：`apps/web/src/components/mosaic/`（`MosaicPieces.tsx`、`MosaicPlayerBoard.tsx`、`MosaicGameView.tsx`、`mosaic.css`）、`apps/web/src/pages/RoomPage.tsx`
