# 凑一桌 · partygame 交接文档

给接手的 agent。读完这份，再读一款结构相近的现有游戏的代码，就可以开始做下一款。
最近一款是《卡坦岛》（`isle`），它的实现最完整，建议作为模板。

---

## 1. 项目定位与硬性约束

### 1.1 这是什么

- **定位**：手机优先的 H5 线上桌游平台「凑一桌 · partygame」。
  
  - 2026-11-29 起准备上线（邀请制熟人局），服务端已按公网环境加固，见第 12 节。实际部署、发布、推送到公开仓库仍要作者明确同意。
  - `docs/PLAN.md` 里的备案、上线内容是早期规划，已经不适用；以 `deploy/README.md` 为准。

- **可以复刻成熟桌游的机制**：用户希望先完整体验原版玩法，可以无需改动。
  
  - 规则以原作基础版为准。
  - 是否改动需要全部咨询作者，如果改动必须有理由，并写进该游戏 `RULES.md` 的「取舍」部分。

- ### 1.2 内容红线（每款游戏都适用）

- **玩家名字永远不截断**：
  
  - 不用 `truncate`、`text-ellipsis`、`line-clamp`。
  - 长名字用 `[overflow-wrap:anywhere]` 换行。

- **指代玩家一律不用「他 / 她」**：
  
  - 界面文字和文档都用「对方」「这位玩家」或直接写昵称。
  - 也不要根据名字猜性别。

- **用户隐私**：用户的邮箱等个人信息不得写进代码、文档，也不得发给外部服务。

### 1.3 运行环境约束

- **开发服务器是用户的，不要启动或停止**：
  - 后端：3001 端口。
  - 前端：5173 端口（Vite）。
  - 启动配置在 `.claude/launch.json`。
- **自动重载**：
  - 后端用 `tsx watch` 运行，依赖 `packages/shared/dist`。
  - 改完 shared 后执行 `pnpm --filter @partygame/shared build`，后端会自动重载，并从快照恢复进行中的房间。
  - 前端由 Vite 热更新。
- **浏览器测试**：
  - 用**新开的标签页**访问 `http://127.0.0.1:5173`。这和用户常用的 `localhost` 不是同一个 origin，所以会是另一个游客身份，不会影响用户的登录。
  - **不要操作用户正在用的标签页**（通常是 tab-1）。
  - 用户可能会切到你的测试标签页旁观，甚至自己点；动手之前先确认页面状态。
- **收尾**：
  - 复原你自己设置的视口模拟。用户在面板菜单里选的视口不要动。
  - 用户没在看的测试标签页要关掉。
- 和用户交流一律用**中文**。

---

## 2. 仓库结构与常用命令

```
packages/shared/   纯逻辑：类型、常量、引擎状态机、电脑玩家、单元测试（vitest）
apps/server/       Fastify + Socket.IO + node:sqlite；房间、电脑行动调度、战绩
apps/web/          React 19 + Vite + Tailwind v4；页面与各游戏界面
apps/web/public/assets/<游戏>/   该游戏的美术
docs/<游戏>/RULES.md              规则与实现说明
reviews/<游戏>-art/ 等            给 Astra 的任务书、Astra 的产出说明、试玩报告
```

| 用途                 | 命令                                                        |
| ------------------ | --------------------------------------------------------- |
| shared 测试          | `cd packages/shared && npx vitest run src/games/<id>`     |
| 构建 shared（后端会自动重载） | `pnpm --filter @partygame/shared build`                   |
| 后端测试               | `cd apps/server && npx vitest run`                        |
| 类型检查               | `npx tsc --noEmit -p .`（在 shared / server / web 各目录下分别执行） |
| 全量                 | 根目录 `pnpm test`、`pnpm typecheck`                          |

- 全部测试要通过；交付前三个包都要做一次类型检查。
- 临时脚本（对战模拟、统计）放在会话自己的 scratchpad 目录，不要放进仓库。
- 运行 TypeScript 脚本用 `apps/server/node_modules/.bin/tsx <脚本>`。

---

## 3. 现有游戏一览

当前共 37 款。人数与开放状态以 `packages/shared/src/constants/catalog.ts` 为准。最佳人数、难度、场景和教学文案在 `constants/discovery.ts`。聚会流程、数据与部署设置见 [聚会模式说明](./club/README.md)。

| id | 名称 | 人数 | 推荐人数 | 电脑陪练 | 规则 | 前端 |
| --- | --- | --- | --- | --- | --- | --- |
| `ludo` | 飞行棋 | 2–4 | 3–4 | 支持 | — | `components/LudoGameView.tsx` |
| `gems` | 璀璨宝石 | 2–4 | 3–4 | 支持 | — | `components/gems/` |
| `valley` | 骰子街 | 2–4 | 3–4 | 支持 | [DESIGN](./valley-market/DESIGN.md) | `components/valley/` |
| `talisman` | 出包魔法师 | 2–4 | 4 | 支持 | [DESIGN](./talisman/DESIGN.md) | `components/talisman/` |
| `fengsheng` | 风声 | 3–9 | 5–8 | 支持 | [RULES](./fengsheng/RULES.md) | `components/fengsheng/` |
| `luckybox` | 超级幸运盒子 | 1–12 | 2–8 | 支持 | [RULES](./luckybox/RULES.md) | `components/luckybox/` |
| `railway` | 车票之旅 | 2–5 | 3–5 | 支持 | [RULES](./railway/RULES.md) | `components/railway/` |
| `sixth` | 谁是牛头王 | 2–10 | 4–8 | 支持 | [RULES](./sixth/RULES.md) | `components/sixth/` |
| `isle` | 卡坦岛 | 3–4 | 3–4 | 支持 | [RULES](./isle/RULES.md) | `components/isle/` |
| `avalon` | 阿瓦隆 | 5–10 | 6–9 | 支持 | [RULES](./avalon/RULES.md) | `components/avalon/` |
| `lastcard` | UNO | 2–10 | 3–6 | 支持 | [RULES](./lastcard/RULES.md) | `components/lastcard/` |
| `citadels` | 富饶之城 | 2–7 | 4–6 | 支持 | [RULES](./citadels/RULES.md) | `components/citadels/` |
| `arknova` | 方舟动物园 | 1–4 | 1–3 | 支持 | [RULES](./arknova/RULES.md) | `components/arknova/` |
| `greed` | 印加宝藏 | 3–8 | 4–8 | 支持 | [RULES](./greed/RULES.md) | `components/greed/` |
| `codenames` | 行动代号 | 4–10 | 4–8 | 支持 | [RULES](./codenames/RULES.md) | `components/codenames/` |
| `monopoly` | 大富翁 | 2–4 | 3–4 | 支持 | [RULES](./monopoly/RULES.md) | `components/monopoly/` |
| `mosaic` | 花砖物语 | 2–4 | 2–4 | 支持 | [RULES](./mosaic/RULES.md) | `components/mosaic/` |
| `duel` | 七大奇迹：对决 | 2 | 2 | 支持 | [RULES](./duel/RULES.md) | `components/duel/` |
| `foundry` | 工业革命：伯明翰 | 2–4 | 3–4 | 支持 | — | `components/foundry/` |
| `drift` | 雾海孤舟 | 3–6 | 5–6 | 支持 | [RULES](./drift/RULES.md) | `components/drift/` |
| `gomoku` | 五子棋 | 2 | 2 | 支持 | — | `components/gomoku/` |
| `xiangqi` | 中国象棋 | 2 | 2 | 支持 | — | `components/xiangqi/` |
| `holdem` | 德州扑克 | 2–8 | 4–8 | 支持 | — | `components/holdem/` |
| `dengyan` | 干瞪眼 | 2–6 | 3–5 | 支持 | — | `components/dengyan/` |
| `draw` | 你画我猜 | 3–12 | 4–8 | 真人局 | — | `components/draw/` |
| `doudizhu` | 斗地主 | 3 | 3 | 支持 | — | `components/climb/` |
| `guandan` | 掼蛋 | 4 | 4 | 支持 | — | `components/climb/` |
| `skylift` | 浮灯渡 | 1–9 | 5–8 | 支持 | [RULES](./skylift/RULES.md) | `components/story/Journeys.tsx` |
| `gallery` | 失色画廊 | 4–12 | 5–8 | 支持 | [RULES](./gallery/RULES.md) | `components/story/Journeys.tsx` |
| `pilgrim` | 雪线来信 | 1–6 | 1–3 | 支持 | [RULES](./pilgrim/RULES.md) | `components/story/Journeys.tsx` |
| `undertow` | 深海回声 | 2–7 | 3–5 | 支持 | [RULES](./undertow/RULES.md) | `components/story/Routes.tsx` |
| `express` | 云轨快递 | 2–6 | 3–5 | 支持 | [RULES](./express/RULES.md) | `components/story/Routes.tsx` |
| `starlit` | 铸星行纪 | 1–4 | 1–4 | 支持 | [RULES](./starlit/RULES.md) | `components/story/Lives.tsx` |
| `duet` | 两盏灯 | 2 | 2 | 支持 | [RULES](./duet/RULES.md) | `components/story/Lives.tsx` |
| `beacon` | 极夜灯塔 | 2–5 | 3–5 | 支持 | [RULES](./beacon/RULES.md) | `components/story/Crises.tsx` |
| `archive` | 午夜失谱 | 1–8 | 2–5 | 支持 | [RULES](./archive/RULES.md) | `components/story/Archive.tsx` |
| `rewind` | 回环钟楼 | 2–4 | 2–4 | 支持 | [RULES](./rewind/RULES.md) | `components/story/Crises.tsx` |

剧情冒险十款共用同步提交和结算界面，独立规则在 `packages/shared/src/games/story/`。详见 [剧情冒险的联机、手机与测试说明](./story/README.md)。

参照对象：

- 同时行动的游戏：看 `sixth` 或 `luckybox`。
- 有地图、按回合轮流：看 `isle` 或 `railway`。
- 有隐藏身份、需要响应窗口：看 `fengsheng`。

---

## 4. 新游戏接入清单（逐项打勾）

用一个简短的英文 id，下文记作 `<id>`；变量前缀随 id 取，比如《谁是牛头王》是 `six`。

### 4.1 shared（`packages/shared/src/`）

- [ ] `games/<id>/types.ts`：
  - State（完整状态，服务器持有）；
  - View（某个视角能看到的部分）；
  - Action（玩家能做的动作，可辨识联合类型）；
  - Event（动画和记录用的事件）。
- [ ] `games/<id>/data.ts`：常量、牌库、棋盘几何、`<ID>_BOT_DESCRIPTIONS`（三档电脑的一句话说明）。
- [ ] `games/<id>/rules.ts`（可选）：引擎、电脑、前端都要用的合法性判断和计分函数。
  - 放在这里可以避免 engine ↔ bot 的循环引用。
- [ ] `games/<id>/engine.ts`：
  - `create<Id>` / `apply<Id>` / `project<Id>` / `<id>ActiveSeats`；
  - 导出的 `<id>Engine` 要满足 `engine/types.ts` 里的 `GameEngine`。
- [ ] `games/<id>/bot.ts`：`<id>Bot(view, level, rng)`，只能读投影视图。
- [ ] `games/<id>/engine.test.ts`：见第 9 节。
- [ ] `index.ts` 追加导出：types / data / rules / engine / bot。
- [ ] `types/common.ts` 的 `GameType` 和 `engine/types.ts` 的 `gameType` 联合类型里加上 `'<id>'`。
- [ ] `constants/catalog.ts` 的 `GAME_CATALOG` 加一条，写法规范见 7.3。
- [ ] `constants/discovery.ts` 补齐 `GUIDES`。三步讲清楚每回合做什么、限制和获胜条件，并给出可操作的首局提示。

### 4.2 server（`apps/server/src/`）

- [ ] 在 `rooms/registry.ts` 注册引擎。用 `rooms/botTiming.ts` 的 `botDelayFor` 调整电脑节奏。
- [ ] 确认 `rooms/turns.ts` 能从引擎得到可行动的座位，特别是多人同时响应的阶段。
- [ ] `db/database.ts`：`<id>: emptyGameEntry('<id>')`。
- [ ] `lib/actionSchemas.ts`：给每种动作写清字段和取值范围。不写会过不了类型检查；写窄了，合法操作会被拒绝（`hardening.test.ts` 会查）。
- [ ] `hardening.test.ts` 的 `ENGINES` 加一条。
- [ ] `server.test.ts`：加一个整局联机测试，参考「卡坦岛」「谁是牛头王」两条：
  - 建房、加两个电脑、开局；
  - 人类玩家这边用 bot 函数代打；
  - 用一个旁观连接验证隐藏信息没有泄露；
  - 打到结束，检查结算结果。

### 4.3 web（`apps/web/src/`）

- [ ] `components/<id>/`：
  - `<Id>GameView.tsx`（入口）；
  - 按需拆分棋盘、弹窗、记录、小部件等文件；
  - 样式放在 `<id>.css`，类名统一加 `<id>-` 前缀。
- [ ] 在 `components/room/Board.tsx` 用 `lazyPage` 按需加载游戏，按 `GameType` 注册视图及投影类型。不要静态导入引擎或游戏页。
- [ ] 在 `components/room/HouseRules.tsx` 注册设置面板。简单房规复用 `SimpleRules.tsx`，复杂面板独立分包。仅房主可改设置。
- [ ] 在 `components/room/botHints.ts` 接入难度描述。电脑不分档的游戏加入 `catalog.ts` 的 `GAMES_WITHOUT_BOT_LEVELS`。
- [ ] 需要自带结算的游戏在 `pages/RoomPage.tsx` 排除通用弹窗，在独立结算页插入 `RoundExtras` 以保留成长、投票与战报入口。
- [ ] 在 `components/room/Coach.tsx` 增加必要的阶段提示。操作高亮由当前视角的合法动作决定，禁用原因可用 `data-coach-reason` 提供。
- [ ] `components/GameCoverArt.tsx`：封面路径和 alt 文字。alt 写画面内容，不写「封面」两个字以外的套话。
- [ ] `lib/matchStats.ts`：两个函数各加一行，分别是单局成绩和累计成绩。
  - 用到的字段名要和 `extractMatchResult` 里 `stats` 的键一致。

### 4.4 其余

- [ ] `apps/web/public/assets/<id>/`：美术，见第 8 节。
- [ ] `docs/<id>/RULES.md`：见 7.4。

---

## 5. 引擎规范（shared）

- **纯函数 + 服务器权威**：
  - `apply` 先 `clone` 再修改，返回新状态；
  - 不合法的动作直接 `throw new Error('中文原因')`，这条信息会原样以 toast 显示给玩家；
  - 前端只提交意图，不自己改状态。
- **随机数可注入**：`create(seats, rng)`、`apply(state, seat, action, rng)` 都接收 `rng`，测试用固定种子。
- **视角投影**：
  - `project<Id>(state, viewer)` 去掉别人的手牌、牌库顺序等隐藏信息，只给数量；
  - 事件里的私密字段也要过滤（例如卡坦岛的抽牌事件，只有当事两人能看到抽走的是什么）；
  - 观战者的 `viewer` 为 `null`。
- **轮到谁**：
  - 轮流行动的游戏实现 `getCurrentTurnSeat`；
  - 同时行动或响应窗口实现 `getActiveSeats`，返回所有还要操作的座位。服务器从中挑电脑座位一个一个行动；
  - 有交易、响应这类「等别人回答」的环节时，把待回答的人排在当前玩家前面。
- **事件流**：
  - 状态里保留最近 N 条事件，每条带递增的 `seq`，前端靠 `seq` 判断哪些是新事件、要播动画；
  - 用一个 `push` 函数统一写入并截断长度，**每次写入都截断**，不要只在 clone 时截断。谁是牛头王曾因此超出上限。
- **日志**：`log` 存中文短句，保留最近几十条。
- **防卡死**：
  - 引擎不能出现所有人都没有合法动作的状态；
  - 必要时加回合上限（例如卡坦岛 `ISLE_TURN_LIMIT`）。
- **人机之间不要互相等**：
  - 人类可能挂机，电脑提出的事情不能无限等一个根本没法回答的人。
  - 例子：卡坦岛的报价，手里没有对方要的牌的人会被自动判为拒绝。
- **结算**：
  - `extractMatchResult` 返回名次和分数；
  - `stats` 里放战绩页要展示的计数，键名和 `matchStats.ts` 保持一致。

---

## 6. 电脑玩家与节奏

### 6.1 三档难度

| 档位     | 名称  | 要求             |
| ------ | --- | -------------- |
| easy   | 入门  | 能把游戏玩下去，会犯明显的错 |
| normal | 普通  | 合理的启发式规则       |
| hard   | 高手  | 更深的估值、搜索或模拟    |

- 每档在 `<ID>_BOT_DESCRIPTIONS` 里写一句玩家能看懂的话，说清楚它「怎么玩」，不要写成「更聪明」这种空话。
- **只用投影视图做决定**，不能偷看全局状态。
- **速度**：电脑在服务器上同步计算，单步决策尽量控制在 50ms 以内（谁是牛头王高手每步约 30ms）。
- 电脑需要等人类时可以返回 `null`。服务器会在下一次状态变化时重新调度，但要确保人类有界面可以回应。

### 6.2 强度验证（必须做）

- 在 scratchpad 里写一个对战脚本：多种座次轮换，跑几百局，统计胜率、平均局长和每步耗时。
- 目标是 **高手 > 普通 > 入门，并且稳定成立**。参考数据：
  - 谁是牛头王 4 人局：高手胜率 71%，普通 13%，入门 3%。
  - 卡坦岛 3 人局：高手 54%，普通 44%，入门 2%。运气成分大的游戏差距会小一些。
- 调参时逐项关掉高手的特性做对比，找出真正起作用的那几项，没用的就删掉。
- 最终数据写进 `RULES.md`。

### 6.3 服务器节奏（`botDelayFor`）

- 电脑的出手间隔要盖住前端动画，否则动画还没播完，下一步就来了。
- 写法：`const k = botDelayMs / 650`，延迟按「本游戏的前端动画毫秒数 × k」计算。
  - 默认 650ms，测试环境是 10ms，乘上 k 测试就会跑得很快。
- 参考：
  - 卡坦岛：掷骰后 2100、换人 1100、其他 900。
  - 谁是牛头王：翻牌 1300 + 每步 480 + 轮末 2600。
- 只是回答交易、弃牌这类快动作，用 0.5–1 倍即可。

---

## 7. 写作规范

### 7.1 界面文字

- **对玩家称「你」，对其他人直接写昵称**。
- **提示要告诉玩家下一步做什么**，例如：
  - 「轮到你了：掷骰子」
  - 「点一段闪光的路修路」
  - 「掷出 7：你要弃掉 4 张牌」
  - 「等 小王 掷骰子」
- **报错要说原因或怎么办**，例如：
  - 「村庄要建在自己道路的尽头，且和别的建筑隔开一段路」
  - 「这回合刚买的锦囊要下回合才能用」
  - 不要只写「操作失败」。
- **按钮用动词短语**：「掷骰子」「结束回合」「向所有人报价」「撤回报价」「收下」。
  - 条件不满足时，按钮文字直接写出原因，例如「牌不够」「还要选 2 张」「下回合才能用」。
- **排版**：中文和数字之间加空格：「弃掉 4 张牌」「第 3 回合」「10 分」。
- **人称中性**：用「对方」「这位玩家」，不用「他 / 她」。
- **术语一致**：每款游戏在 `RULES.md` 定一份名词表，界面、日志、规则文档统一用同一套叫法。
  - 例如卡坦岛：村庄、城镇、道路、锦囊、山贼、牌坊。
- **语气**：轻松、短句，不说教，不用营销腔，emoji 只在快捷短语里出现。

### 7.2 记录 / 动态（「最近动作」）

- 新的在上面，同一回合的内容归在一起，回合之间用细分隔线隔开。
- 一行格式是「谁 + 做了什么 + 结果图标」：资源、卡牌用小图标，不用一长串文字。
- 新出现的条目短暂高亮。
- 还在播动画的那一步先不要显示，避免剧透。谁是牛头王会先藏起本手的收牌，等动画落地再显示。

### 7.3 目录卡与等待页

- `GAME_CATALOG` 各字段：
  - `subtitle`：「动作 · 动作」，只写玩法，不再加「本机自用复刻」之类的标记；
  - `description`：两三句，先讲做什么，再讲怎么赢；
  - `isNew: true`：首页只剩「新上线」一种角标，新游戏上线时加上，同时把上一批游戏的去掉，保持一两款；其余标记（可开黑、复刻、仅本机等）都不要再加；
  - `estimatedMinutes`：用全角短横，如「45–75 分钟」。
- 等待页「房规设置」里的规则简介固定三段：
  1. 开局与配件；
  2. 一个回合怎么进行；
  3. 怎么赢，最后接「N–M 人，没有房规可调。」（有房规就换成房规说明），不写「本机自用复刻」。

### 7.4 文档（`docs/<id>/RULES.md`）

固定几节：

1. 定位：复刻哪款游戏的哪个版本，名字和美术原创，替换了哪些元素；
2. 配件：数量写全；
3. 流程：开局、回合、特殊情况、胜负；
4. 本复刻的取舍：和原作不同的地方，以及理由；
5. 实现位置：各文件路径；
6. 电脑玩家：三档各怎么玩，加上对战数据。

### 7.5 代码

- **注释用英文**，短，只写「为什么」或不明显的约束，不复述代码在做什么。
- 类型尽量精确；Action / Event 用可辨识联合类型。
- 不引入新的 npm 依赖，除非用户同意。

### 7.6 向用户汇报

- 中文，先给结论，再分点；不写冗长的过程。
- 明确区分「测过、看过」和「没测、没看过」，没验证的不要说成已完成。
- 涉及数字的写清楚口径，例如「3 人局 600 场」。
- 给出可以点开的文件链接。

---

## 8. 视觉与交互规范

### 8.1 风格

- **基调**：
  - 暖色木桌背景，奶油纸色面板（`#fffaf0` 一类）；
  - 圆角 14–22px，阴影轻；
  - 标题和大数字用宋体衬线（`'Songti SC','STSong','Noto Serif SC',Georgia,serif`），正文用系统字体。
- **配色**：每款游戏一个主色，和 catalog 的 `accentColor` 一致，主按钮用它。玩家颜色要互相区分，并且放在棋盘上也看得清。
- **棋子和道具**：用 SVG 画出有立体感的小模型。
  - 正面亮、侧面暗、屋顶更深，带一道高光和一块投影；
  - 不要只用一个平面剪影。可以参考 `components/isle/IslePieces.tsx`。

### 8.2 布局（手机优先）

- **宽度判断**：
  - 用 CSS 容器查询（`container-type: inline-size` 加 `@container`）或 `lib/gameLayout.ts` 的 `useGameLayout`；
  - 判断依据是游戏实际能用的宽度，不是设备类型。
- **手机竖屏（375×812）是第一优先**：
  - 主要信息（棋盘、桌面）和「当前提示 + 手牌 + 操作按钮」要在一屏内同时可见；
  - 提示、手牌、按钮做成底部固定的操作区（sticky dock），并且要足够紧凑；
  - 卡坦岛的做法：操作区的父容器在手机上设成 `display: contents`，sticky 才能生效。
- **宽屏（约 720px 以上）**：左边是棋盘，右边是侧栏；棋盘随页面 sticky。
- **统一尺寸**：
  - 同一组卡片、按钮要一样大，例如玩家卡用 `grid-auto-rows: 1fr`；
  - 内容多的那张不能被撑高。附加信息做成行内小徽章，费用图标不换行；
  - 用户对「大小不一」很敏感，提过不止一次。
- **点击目标**：手机上至少约 36px；棋盘上的点位用比可见点更大的透明热区。
- **元素间距**：头像这类元素不要贴着卡片边框或彩色边条。
- **重要信息要有显眼的位置**：比如「抽到的卡」：
  - 抽到时要有揭示动画；
  - 之后放进固定的一栏；
  - 不要塞在角落里。

### 8.3 棋盘

- 用 SVG 和 viewBox 绘制，坐标用游戏单位（卡坦岛的六边形半径是 100）。
- 数字、比例这类要读的字，在手机上至少要有 11px 左右的实际显示大小。
- 棋盘比较密时提供缩放：
  - 双指捏合、拖动平移，电脑上用触控板捏合（ctrl+wheel）；
  - 再加放大、缩小、复原按钮；
  - 拖动过的那一下不能算作点击；
  - 实现直接参考 `IsleBoard.tsx` 的 `useCamera`。
- 能点的位置要高亮（闪烁的点、虚线），同时在提示栏写明「点哪里」。

### 8.4 动画与音效

- 前端用事件的 `seq` 和上一次看到的值比较，只给新事件播动画；刚打开页面时不重播历史。
- 「飞行」效果：复制一个元素，用 WAAPI 从 A 飞到 B，飞完自己删除。参考 `fly()` / `flyNode()`。
- 新出现的棋子用弹出缩放；数字结果要有高亮。
- 尊重 `prefers-reduced-motion`：把时长改为 0，或去掉动画。
- 音效统一用 `lib/sound.ts`：`playDice`、`playStep`、`playCapture`、`playFlight` 等。

### 8.5 已知的坑

- **Tailwind 的 preflight 会把 `svg` 和 `img` 设成 `display: block`**：内联的小图标会单独占一行。在游戏容器里给 `svg` 设回 `inline-block`。
- 弹窗里列玩家的地方，长昵称要能换行。
- 后台标签页里的动画、定时器会被浏览器节流；看动画效果要在前台标签页里看。

---

## 9. 测试与验证

### 9.1 自动测试（shared）

至少覆盖：

- 配件数量与初始状态（随机摆放也要满足约束，跑多个种子）；
- 每条关键规则：正常路径一条，非法动作要抛错一条；
- 隐藏信息：别的视角看不到私密信息；
- 资源守恒，或其他不变量（例如卡坦岛银行加所有手牌恒为每种 19 张）；
- 电脑混合等级跑完多局：不卡死、不违规、结算正确；
- 强度顺序：高手 > 普通 > 入门；
- 跑得慢的测试显式写超时，如 `120_000`。

### 9.2 浏览器实测

1. 新开标签页访问 `http://127.0.0.1:5173`，建房、加电脑、开局。
2. 宽屏和手机竖屏（`resize_window` 用 mobile 预设）各看一遍。用完把视口复原成 desktop。
3. **每个界面都要实际点到**：开局、每种动作、每个弹窗、结束和结算。汇报时列出没走到的部分。
4. 要很多回合才会出现的情况，用页面里的 JS 小循环自动代打，遇到目标界面就停下来交给人工检查：
   - 每次调用控制在 40 秒以内，否则工具会超时；
   - 时间长就分几次调用。
5. **坐标的坑**：
   - 截图的坐标系和页面的 CSS 像素可能有缩放（例如截图 800 宽，视口实际 774）；
   - 用 `getBoundingClientRect` 得到的位置要先乘上「截图宽 / innerWidth」再去点；
   - 优先用 `find` / ref 点击。
6. 需要直接触发 React 处理函数时，可以从元素的 `__reactProps…` 里取出 `onClick` 调用。这只能用来排查问题，不能代替真实点击的验证。
7. 往页面里注入的测试 DOM 用完要清掉，最简单是刷新页面。

---

## 10. 美术流程（Astra）

所有美术和独立试玩都交给 Astra（一个 codex 智能体），Claude 只写任务书和验收。

### 10.1 调用

```bash
nohup codex exec --skip-git-repo-check -m gpt-6.3-astra -c model_reasoning_effort='"xhigh"' -s workspace-write -C /Users/czl/Desktop/线上桌游 "按 reviews/<id>-art/BRIEF.md 完成任务。" < /dev/null > reviews/<id>-art/astra.log 2>&1 &
```

- 再用一个后台循环等它结束：`until ! pgrep -f "<id>-art/BRIEF" >/dev/null; do sleep 20; done`。
- 等待期间可以并行写代码；不要反复去查看日志。

### 10.2 任务书模板（`reviews/<id>-art/BRIEF.md`）

参考 `reviews/isle-art/BRIEF.md`，固定以下几节：

- **背景**：
  - 项目自用；
  - 复刻哪款游戏；
  - 名字和画面原创，不模仿原作；
  - 不要动物；
  - 只出图，不改代码。
- **游戏简介**：帮助 Astra 理解画面要表达什么。
- **要画的东西**：逐个列出文件名、尺寸、格式、体积上限、画面内容，以及代码会在哪里叠加文字或数字（要留空的区域）。
  - 常用规格：
    - 封面 `cover.jpg`：**必须 960×640（3:2）**，≤170KB。首页卡片、详情和随机推荐都按 3:2 完整展示，不裁切；随机推荐会在左下角叠白色游戏名，那块别放关键细节；
    - 卡面：200×300 的 webp；
    - 图标：128×128 透明 webp，要求缩到 28px 还能认出来；
    - 平铺纹理：512×512。
- **交付**：
  - `reviews/<id>-art/overview.jpg`：总览，含缩小后的效果；
  - `NOTES.md`：文件清单、尺寸、体积、画了什么。
- **约束**：
  - 无文字、无水印、无动物；
  - 不改代码；
  - 不动开发服务器；
  - 不加依赖；
  - 不部署。

### 10.3 验收

- 用 Read 工具打开 overview 检查：
  - 有没有动物；
  - 有没有手、脸画错之类的明显问题（谁是牛头王封面的手就重画过一次）；
  - 几种元素在小尺寸下能否分清（比如卡坦岛的麦田和沙漠都偏黄）。
- 有问题就写一份小任务书让 Astra 重画，并把原图备份到 scratchpad。
- 用户对美术提出意见时，同样交给 Astra 修改，Claude 自己验收。

### 10.4 试玩与平衡

需要独立复核时，写 `reviews/<id>-playtest/BRIEF.md` 交给 Astra（参考 `reviews/luckybox-playtest/BRIEF.md`），内容包括：

- 批量自对弈统计；
- 逐条规则审计；
- 隐藏信息审计；
- 电脑强度要求。

并规定只能改 shared，不能改前端和美术。

---

## 11. 历史试玩待复核项

- 卡坦岛：
  - 打出锦囊的确认窗口、城镇升级、终局得分表还没有在浏览器里实际点过；
  - 手机上的双指缩放只用触控板模拟过，没在真机上试过。
- 卡坦岛高手电脑只比普通略强（4 人局对 3 个普通：33% 对 25% 基准）。想再拉开差距，要做真正的搜索或模拟。
- 谁是牛头王：动画只在后台标签页里看过，结算弹窗在终局约 2.6 秒后出现。
- `docs/kouwan/DESIGN.md` 是没做的草案，题材含动物，见 1.2。

---

## 12. 上线加固（2026-11-29）

改服务端前先读这一节，别把这些保护改没了。

- **客户端的任何数据都不可信**：
  - Socket 事件一律用 `roomManager.attachSocket` 里的 `on(...)` 注册，不要直接 `socket.on`。它负责限流、校验登录、检查参数、兜住异常。
  - 游戏动作先过 `lib/actionSchemas.ts`，再进引擎。曾经有人可以用 `landmark: 'constructor'` 白建地标、用 `dice: 1000000` 拖垮服务器。
  - 用客户端传来的字符串当对象的键之前，先确认它在合法列表里。
- **牌桌不能卡死**：
  - 电脑选了不合法的动作，服务器会改走一个合法动作；日志里会有记录，看到要回头修电脑。
  - 玩家掉线 60 秒后由电脑代打；在线但 5 分钟不操作，代走一步。只有一个真人的牌局不代打。
  - 所以 `chooseBotAction` 必须对真人座位也能用，不能依赖 `isBot`。
- **时间和次数的上限**：在 `lib/rateLimit.ts` 和 `roomManager.ts` 顶部的常量里。测试用 `createApp({ limitScale: 1000 })` 放宽。
- **邀请码**：本机开发默认不需要；`INVITE_REQUIRED=1` 打开，部署配置里默认打开。
- **管理工具**：`pnpm run admin invite create`（本机），线上用法见 `deploy/README.md`。
- **拆包**：每款游戏的界面单独一个文件，首页不加载任何游戏界面。`packages/shared` 标了 `sideEffects: false`，模块顶层不要写有副作用的代码。
