# 模拟统计口径

`simulate(lineup, seed, games, offset = 0)` 返回可逐字段求和的数字、数组和对象。固定阵容传入字符串数组。混桌可传入纯函数 `(absoluteGameIndex) => string[]`，每次返回同一桌人数的阵容。以下口径适用于原案和参数实验。

## 分母与随机化

- `games` 记录安排局数，`completed` 记录正常终局数。`errors` 分别计数执行 5,000 个动作仍未结束（stalled）、非终局无合法动作（noLegal）、决策返回空动作或非合法动作（illegal）、其他异常（engine）。所有下列终局分析和逐步观测只汇总完整对局。路线、行动位的 `entries` 则保留失败局的参赛次数，`completedEntries` 仅含完成局。可设置 `VALLEY_TRACE_ERRORS=1` 输出首例失败的种子和全局局号。
- `seed` 与从零起的全局局号 `g` 通过 32 位整数混合生成单局种子，再分别导出初始化（先手、两叠洗牌）、掷骰、策略三条 Mulberry32 随机流。同一实验的同一种子、阵容及局号可复现。不同规则下决策及用骰数会分叉，共用种子只保证初始随机源配对。复算合并分片时必须指定相同 seed 及不重叠的 offset 区间。
- 绝对座号由引擎随机选出的先手转换为相对位，0 为先手。局号 g 的第 p 个行动位使用输入数组的第 `(p+g)%n` 项。固定阵容时，各输入槽位每 n 局恰好轮过全部位置，尾余每位场差最多一次。`lineupWins` 按输入槽位计胜，可区分重复路线参赛者。`seats` 按行动位。`outcomesByRoute` 则把同名路线的每个参赛席次分别计为一场。
- `rounds` 为真实完整轮数总和，从先手轮到下一次先手才跨轮。观星台额外回合不推进轮次。`turns = n × rounds + extraTurns`，`roundsSquared` 可还原平均轮数的标准误。`winnerFame / winnerLandmarks / winnerLandmarkCost / winnerCoins` 对应冠军声望、持有地标数、建地标总支出、终局金币。winnerWithTwo 计冠军恰有两座地标的局数，也可能来自未达标的耗尽局。`fameTieGames` 为冠军与至少一名对手同声望、需破平的局数。
- `end.fame` 和 `end.exhausted` 按第一次触发末轮的实际优先级互斥。恰在拿空地标时达标，计 fame，同时计 `bothOnTrigger`。另报 `exhaustedAtFinish`，涵盖已达标后、末轮余下行动中才建完的局。私人地标组仅将此检查解释为当时展示的个人牌列状况。

## 资产、收益与供给

| 字段 | 数值含义 |
|---|---|
| buildings[k].gamesBought / copies | 至少一人买过的局数 / 全场买入份数。两者均排除开局赠送。|
| buildings[k].winnerHeld / winnerBought / winnerCopies | 冠军终局有此卡的局数（含赠送）/ 冠军实际买过此卡的局数 / 冠军持有总份数。|
| buildings[k].initial / ever / final | 开局 / 本局任一公开售卖窗口或终局 / 终局摊位出现此种类的局数。|
| buildings[k].buildOpportunities / finalStock | 全体建造窗口中该种类在摊位的次数（未要求买家可负担）/ 终局公开库存份数和。|
| market.initialKinds / initialEightGames | 开局展示不同种数之和 / 恰好展示八种的局数。|
| market.distinctKinds / newKinds / additions | 各局曾展示品种数之和 / 各局曾首次补进的品种数（去重，不含初始展示）/ 所有补入的此前不在架品种次数（可重复出现）。|
| market.changes / buildWindows / finalKinds | 品种集合改变的购买次数 / 行动结束前的建造决策窗口数 / 终局在架种数之和。另报 noNewKindsGames、neverChangedGames。|
| landmarks[id].built / gamesBuilt / rounds | 建成份数 / 至少建成一次的局数 / 各次建成时的真实轮数之和；原案每种全局唯一，独立地标诊断中 built 可大于 gamesBuilt。|
| landmarks[id].ownerWins / bySeat / ownerWinsBySeat | 胜者持有该地标的局数 / 各行动位购入份数 / 各行动位购入且获胜份数。分母为实际建成次数，所得胜率有先富与致胜购入的选择效应。|
| landmarks[id].first / firstWins | 全桌第一座地标为该种的局数 / 首建者亦获胜的局数。|
| seats 与 outcomesByRoute | 含 wins、fame、coins、landmarks、landmarkCost、triggers、triggerWins、firstLandmarks、firstLandmarkWins；firstTurnBuys[k] 是该席次在自己的首个建造窗口购买此建筑次数，firstBuys[k] 是该席整局购买的首座建筑为该种的次数；ownFirstLandmarkBuilt / ownFirstLandmarkRounds 给出该席首次建成地标的人次与轮数总和。|
| windmillGames / windmillPlayers / windmillBuilds | 至少一人持有风车的局数 / 持有风车的参赛席次 / 实际支付建风车的次数。前两项包括开局赠送。winnerWindmill 单独计数。|
| dice.one / two / rerollOne / rerollTwo | 初掷选择单骰/双骰的次数，及钟楼单骰/双骰重掷次数。每次回合只计一次初掷。anyDoubleGames、bothDiceGames、allDoubleGames 分别统计有双骰、两种均出现、全局只选双骰的局数。|
| flows.field / shop / food / estate | 按建物分类记录实际到账金币总额。田园、作坊由银行支付；食肆、庄园是玩家间支付，仅按收款方向计一次，已扣除空钱包与顺序限付的影响。buildings[k].coins 为同口径的单卡分拆。|
| flows.landmark / landmarks[id].coins | 石桥与粮仓的直接发放、邮局回合开始的直接发放。码头、茶馆、灯会街的增益归实际产生收入的建筑，钟楼与观星台等更不另外折现。|
| luck.gained / spent / empty / capped / end | 实得好运签、改骰消耗张数、掷骰者结算时没有非粮仓收入的回合数、因已满而未领到的次数、各人终局余签。用一张后当步又得一张会将两个事件分别计数。恒有 empty = gained + capped，及 end = gained − spent。|

高点建筑 `highPurchases` 统计所有激活点数均在 7–12 的建筑。局、参赛席、建造窗口和掷骰回合是不同分母。建筑购买率和胜者持有率各除以完成局数，混桌中单路线的参赛胜率则除以该路线的完成席次。
