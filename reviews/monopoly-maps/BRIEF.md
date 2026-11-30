# 任务：《地产强手》（`monopoly`）地图系统第 1 步 + 房屋总量 + 拍卖（Astra，写代码）

## 先读

1. `docs/HANDOFF.md`：项目约定。重点是第 1.2 节内容红线、第 5–7 节引擎和文案规范、第 8 节视觉布局、第 12 节服务端加固。
2. `docs/monopoly/MAPS.md`：**本任务的设计稿，已经和作者确认。** 第 2–7 节、第 9 节「已确认的决定」、第 10 节验收清单都按它来；第 8 节「江心城」是下一步，这次不做。
3. 现有实现：
   - `packages/shared/src/games/monopoly/`（`board.ts`、`types.ts`、`rules.ts`、`engine.ts`、`bot.ts`、`engine.test.ts`）
   - `apps/web/src/components/monopoly/`
   - `apps/web/src/pages/RoomPage.tsx` 里 `isMonopoly` / `monoConfig` 相关的分支
   - `apps/server/src/lib/actionSchemas.ts` 的 `monopoly` 段
4. 镜头参考：`apps/web/src/components/isle/IsleBoard.tsx` 的 `useCamera`（双指缩放、拖动、触控板捏合、放大 / 缩小 / 复原，拖动不算点击）。

## 要做的事（按顺序，每个里程碑做完都要让全部测试和三个包的类型检查通过）

### 里程碑 1：地图变成数据，现有 28 格原样迁移

- 按设计稿第 2 节建 `MonoMapDef` / `MonoNode`，地图放在 `packages/shared/src/games/monopoly/maps/`，一张图一个文件，外加 `maps/index.ts` 导出 `MONO_MAPS` 和 `monoGetMap(id)`。
- 把现有 28 格搬成 `quick28`：**格子编号、名称、数值、两套卡牌都不变**。环线坐标用一个生成函数（每边 N 格的一圈）算出来。
- 写 `validateMonoMap`，按设计稿第 2 节「地图自检」逐条检查，单元测试对 `MONO_MAPS` 里每张图都跑。
- 引擎、`rules.ts`、`bot.ts` 里所有 `MONO_BOARD_SIZE` / `MONO_TILES` / 写死的格子号（暂留区 7、车站 3/10/17/24、卡牌目标）都改成从当前地图读。规则函数需要地图时，显式传入 map，不要用模块级全局变量。
- 移动改用 `monoReach(map, from, steps)`（设计稿 3.1）。这一步只有环线地图，取唯一落点即可；**不要**加选路动作。
- 掷骰事件加 `path`；玩家状态加 `trail`，后退卡用它（设计稿 3.2）。
- `MonoConfig` 加 `mapId`，`MonoState` / `MonoView` 加 `mapId`。`normalizeMonoConfig` 遇到缺失或未知的 `mapId` 时：**新房间默认 `classic40`**（里程碑 2 做完后生效，此前先用 `quick28`）。**恢复旧快照时，没有 `mapId` 的状态一律当 `quick28`**。这条要有单元测试：拿一个去掉 `mapId` 的旧状态继续 `apply` 几步。
- `actionSchemas.ts` 里格子号上限放宽到 0–99，精确范围由引擎按地图校验；`hardening.test.ts` 仍要通过。
- 这个里程碑结束时，玩家能感知的行为应该和改动前完全一样（只多了棋子沿路走的动画）。

### 里程碑 2：经典 40 格（`classic40`）

- 格子表照设计稿 7.2 节；街区颜色沿用现有 8 组。
- 数值照原作基础版：售价见表；建房费按街区 50 / 100 / 150 / 200；**租金表、两种税、车站、公共事业都用原作数值**。
- 新格子类型 `utility`（设计稿 3.3）。
- 机会、命运各 16 张：效果的种类和分布照原作，包括「去最近车站付双倍租金」「去最近公共事业付点数 ×10」「向每人付钱」等，需要的新效果类型就加上。**文案全部原创**，可以提到本图地名；不要照抄或直译原作卡面文字。
- 速战默认 35 回合（`defaultFastRounds`）；`quick28` 保持 30。大厅和局内显示「速战 · N 回合」，不要再写死「30 回合」。
- **房屋总量**（只对 `classic40`，地图上配一个 `houseSupply: { houses: 32, hotels: 12 }`，`quick28` 不配即不限）：规则见设计稿第 9 节第 1 条。状态里记银行剩余；视图下发；界面显示银行剩余小屋 / 酒店；盖不了时按钮写原因（「银行没有小屋了」）。电脑盖房前也要检查。

### 里程碑 3：拍卖（两张地图都有）

- 规则见设计稿第 9 节第 2 条。新阶段 `auction`、动作 `{ type: 'bid'; amount }` 和 `{ type: 'pass_bid' }`；`actionSchemas.ts` 写清范围。
- 轮到谁出价就由 `getCurrentTurnSeat` 返回谁，这样服务器的电脑调度、掉线代打、挂机代走（HANDOFF 第 12 节）都能直接用。`chooseBotAction` 必须对真人座位也能给出合法动作。
- 防卡死：现金不够加最低一档的人自动视为放弃；所有人都放弃时地留在银行，回到原玩家的 `manage` 阶段。
- 电脑出价：入门随便出、普通出到估值的 80% 左右、高手结合垄断价值和现金安全垫出价。
- 事件、日志要写清楚「谁以多少拍下哪块地」「流拍」。

### 里程碑 4：房规「街心花园奖池」

- `MonoConfig` 加 `freeParkingPot: boolean`，默认 `false`。规则见设计稿第 9 节第 3 条；奖池金额在视图里下发，界面上街心花园格子和详情卡显示当前奖池。

### 里程碑 5：前端

- 棋盘按格子坐标渲染（设计稿第 6 节），两张地图都要好看；色条朝外；环线地图中间保留广场（骰子、牌堆、详情卡、当前行动人）。
- 镜头：复用 / 抽取 `useCamera`。手机竖屏默认显示整张图；格子太小时只画色条和价格，点格子看详情；放大后显示地名。宽屏棋盘按屏幕高度封顶，整块棋盘一屏看全。
- 棋子沿 `path` 逐格移动，约 120ms 一格；`prefers-reduced-motion` 时直接落位。
- 等待页「房规设置」：地图选择（经典 40 格在前并默认，28 格快局标「进阶」并有一句说明）、对局模式、起始资金、街心花园奖池开关；规则简介三段（HANDOFF 7.3）随地图更新，写清「N–M 人」。
- 拍卖界面：手机上是底部弹层，宽屏是棋盘旁的面板。显示地块卡、当前最高价和出价人、轮到谁、加价按钮（不够钱的按钮写「现金不够」）、放弃。
- 局内显示银行剩余房屋（只在限量地图）和奖池（只在开启时）。
- 沿用现有排版：`mono-layout` 宽屏左棋盘右侧栏、窄屏操作区固定在底部（`mono-dock`）。不要把这次已经修好的布局改回去。
- 文案规范见 HANDOFF 第 7 节：对玩家称「你」，按钮用动词，报错写原因，中文和数字之间加空格。**玩家昵称永远不截断，不用他 / 她。**

### 里程碑 6：验证与文档

- 单元测试（`packages/shared/src/games/monopoly/`）至少覆盖：
  - 每张地图通过自检；
  - `classic40` 的公共事业租金、3 块一组的垄断与均匀盖房、房屋总量（升 / 拆酒店）、16 + 16 张卡的每种效果、暂留区在第 10 格；
  - 拍卖的成交、流拍、现金不足自动放弃；
  - 奖池开关；
  - 旧快照兼容；
  - 资金守恒（没有凭空多出或消失的钱，银行收支除外）。
- 服务器：`server.test.ts` 里地产强手的整局联机测试改成跑 `classic40`，并加一条 `quick28`。
- 电脑强度：在 `reviews/monopoly-maps/` 里写对战脚本，两张地图各跑 3 人局、4 人局各至少 300 场，轮换座次。要求：
  - 高手 > 普通 > 入门，稳定成立；
  - 不卡死、不违规；
  - 每步决策耗时 < 50ms。
  - 结果写进 `reviews/monopoly-maps/REPORT.md` 和 `docs/monopoly/RULES.md`。
- 更新 `docs/monopoly/RULES.md`：地图列表、两张地图的数值、和原作的差异（取舍：不做紧缺抢房拍卖等）、拍卖与奖池规则、电脑数据。
- 跑：`pnpm --filter @partygame/shared build`、`cd packages/shared && npx vitest run src/games/monopoly`、`cd apps/server && npx vitest run`、三个包各自 `npx tsc --noEmit -p .`。

## 交付

- 代码改动。
- `reviews/monopoly-maps/REPORT.md`，内容包括：
  - 各里程碑完成情况；
  - 测试和类型检查的结果（贴命令和通过数）；
  - 对战数据表（口径写清楚，例如「classic40 3 人局 300 场」）；
  - 和设计稿不一致的地方及理由；
  - 没做完或没把握的地方。

## 约束

- **开发服务器是作者的，不要启动、停止或重启**。改完 shared 后执行 `pnpm --filter @partygame/shared build`，后端会自动重载并从快照恢复进行中的房间，所以旧快照兼容必须先做好。
- 不加 npm 依赖；不改其他游戏的代码；不 git commit、不 push、不部署。
- 临时脚本放 `reviews/monopoly-maps/`，不要放进 `packages/` 或 `apps/`。
- 代码注释用英文，只写「为什么」。
- 不需要新美术；需要图的地方先用现有素材或纯色 / SVG 立体小模型（HANDOFF 8.1）。
