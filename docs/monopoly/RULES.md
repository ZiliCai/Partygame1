# 《地产强手》（`monopoly`）规则与实现说明

## 1. 游戏定位与人数
- **核心机制**：双骰环形走格、城邦地产垄断经营、均匀加盖房屋与大酒店、抵押杠杆筹款与面对面筹码交易。
- **人数与模式**：支持 2–4 人；房主可在等待大厅配置：
  - **对局模式**：`30 回合速战`（`fast30`，默认，最多 30 轮结束时按净资产决胜，避免马拉松僵局）或 `经典破产淘汰`（`classic`，淘汰至场上仅剩 1 名未破产大业主要员）。
  - **起始资金**：`$1500`（默认）或 `$2000`。

## 2. 28 格城邦环路布局
- **起点（0 号格）**：每次经过或停在起点领取工薪 `$200`。
- **8 组彩色街区（每组 2 块，共 16 块）**：从老街胡同/青石巷（`$60`/`$80`）到明珠外滩/天际峰顶（`$360`/`$400`），房屋建造单价分 `$50 / $100 / $150 / $200` 四个梯度。
- **4 座交通枢纽（东郊车站、南湾港口、西城枢纽、北境高铁）**：统一售价 `$180`，拥有 1–4 座未抵押枢纽时租金分别为 `$25 / $50 / $100 / $200`。
- **公共格与事件格**：`机会 × 2`（12 张卡片）、`命运 × 2`（12 张卡片）、`城市税`（`$120`）、`暂留区`（7 号格）、`街心花园`（14 号格）、`违章暂留`（21 号格）。

## 3. 核心规则与服务端校验
1. **掷双骰与连对**：每次掷 2 颗骰子前进；若掷出对子可在本轮结束后额外再掷 1 次，但连续掷出 3 次对子直接送往暂留区。
2. **垄断双倍与均匀盖房**：集齐同色全部街区且均未抵押时，空地租金立即翻倍；加盖房屋/拆房均遵循同色街区高低差不超过 1 栋的均匀原则，最高 4 栋小屋升建为 1 座大酒店。
3. **抵押与债务清算**：仅有空地的街区可按售价 50% 抵押（赎回需 55%）；现金不足以支付租金或税费时进入 `debt` 清偿态，可先拆房折现（50%）或抵押筹款，再偿清债务或宣告破产并将名下资产移交债权人。
4. **暂留区脱困**：可支付 `$50` 保释、使用免拘通行证或掷对子离开；连掷 3 次未果后强制结算 `$50`（或转入债务态）脱困。
5. **隐藏信息投影**：`projectStateForViewer` 只向客户端公开 `chanceDeckCount` 与 `fateDeckCount` 余量，不泄露牌堆顺序。

## 4. AI 难度分级与胜率实测
使用内置模拟脚本 `monopoly_bench.ts` 对三档 AI（180 局 3 人速战、160 局 4 人速战，覆盖全盘决策）实测：
- **3 人速战 `[hard, normal, easy]`（180 局，`maxStepMs = 0.83ms`）**：
  - `hard`：胜率 **78.9%**，平均净资产 **\$5159**，破产 16 次
  - `normal`：胜率 **18.9%**，平均净资产 **\$1798**，破产 82 次
  - `easy`：胜率 **2.2%**，平均净资产 **\$678**，破产 117 次
- **4 人速战 `[hard, normal, normal, easy]`（160 局，`maxStepMs = 0.19ms`）**：
  - `hard`：胜率 **68.8%**，平均净资产 **\$5942**，破产 20 次
  - `normal`：胜率 **15.0%**，平均净资产 **\$1760**，破产 174 次
  - `easy`：胜率 **1.3%**，平均净资产 **\$624**，破产 106 次

## 5. 美术与资产清单
- 游戏封面：[cover-estate.jpg](file:///Users/czl/Desktop/线上桌游/apps/web/public/assets/cover-estate.jpg)
- 棋盘中央公园插画：[board-center.webp](file:///Users/czl/Desktop/线上桌游/apps/web/public/assets/monopoly/board-center.webp)（512×512，52.3 KB）
- 机会卡背：[card-chance.webp](file:///Users/czl/Desktop/线上桌游/apps/web/public/assets/monopoly/card-chance.webp)（240×160，9.2 KB）
- 命运卡背：[card-fate.webp](file:///Users/czl/Desktop/线上桌游/apps/web/public/assets/monopoly/card-fate.webp)（240×160，6.3 KB）

## 6. 关键代码索引
- 共享引擎与 AI：`packages/shared/src/games/monopoly/`（`types.ts`、`board.ts`、`rules.ts`、`engine.ts`、`bot.ts`、`engine.test.ts`）
- 服务端校验与注册：`apps/server/src/lib/actionSchemas.ts`、`apps/server/src/rooms/roomManager.ts`、`apps/server/src/db/database.ts`
- 前端棋盘与交互：`apps/web/src/components/monopoly/`（`MonoPieces.tsx`、`MonoBoard.tsx`、`MonoTradeModal.tsx`、`MonoGameView.tsx`、`monopoly.css`）、`apps/web/src/pages/RoomPage.tsx`
