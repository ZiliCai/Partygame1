import assert from 'node:assert/strict';
import { readFileSync,writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { records, type RecordRow } from './records.js';
import * as source from '../../packages/shared/src/games/valley/data.js';
import { routes } from './model/routeBot.js';
const cfg=JSON.parse(readFileSync(new URL('./v03.json',import.meta.url),'utf8'));
const saved=records('verify'), sizes=[2,3,4], modes=['normal','league'] as const;
const get=(n:number,g:string,v='v03')=>{const x=saved.find(d=>d.n===n && d.group===g && d.variant===v); assert(x); return x;};
const old=(n:number,label='confirm')=>JSON.parse(gunzipSync(readFileSync(new URL('../valley-balance/results/v02-'+label+'-'+n+'.json.gz',import.meta.url))).toString()).records;
const pct=(x:number)=> (100*x).toFixed(1), rnd=(d:RecordRow)=>(d.rounds/d.games).toFixed(2);
const rate=(d:RecordRow,k:string)=>d.routes[k].wins/d.routes[k].entries;
const mill=(d:RecordRow)=>pct(d.windmillOwners/d.games/d.n);
const sit=(d:RecordRow)=>d.winsByPosition.map(w=>pct(w/d.games)).join(' / ');
const high=(d:RecordRow)=>pct(d.highCopies/d.copies);
const two=(d:RecordRow)=>pct(d.twoDice/d.rolls);
const range=(xs:number[])=>Math.max(...xs)-Math.min(...xs);
const sdev=(d:RecordRow)=>Math.sqrt((d.roundsSquared-d.rounds**2/d.games)/(d.games-1)/d.games);
const ci=(w:number,n:number)=>{
  const z=1.96,p=w/n,center=p+z*z/(2*n),widen=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n)),den=1+z*z/n;
  return pct((center-widen)/den)+'–'+pct((center+widen)/den);
};
const archiveRate=(n:number,k:string)=>{const r=old(n).league.outcomesByRoute[k];return r.wins/r.completedEntries;};
const rows:string[]=[];
const p=(...lines:string[])=>rows.push(...lines,'');
function table(head:string[],body:(string|number)[][]) {
  rows.push('| '+head.join(' | ')+' |','|'+head.map(()=>'---').join('|')+'|',...body.map(r=>'| '+r.join(' | ')+' |'),'');
}
const seatGap=(d:RecordRow)=>pct(Math.abs(d.winsByPosition[0]-d.winsByPosition.at(-1)!)/d.games);
const final4=get(4,'normal'), base4=get(4,'normal','base');
const mixed4=get(4,'league');
const wrHard=sizes.map(n=>pct(rate(get(n,'recommended'),'recommended'))+'%').join('、');
for(const n of sizes) for(const v of ['base','v03']) {
  for(const [g,limit] of [['normal',6048],['league',12096],['pickle',6048],['recommended',6048]] as const) assert.equal(get(n,g,v).completed,limit);
}
p('# 山谷集市 v0.3 数值评审');
p('**建议采用四格上排、四格下排的 v0.3。** 把稻田和牧场的牌堆各缩到三张，提高连续购买低点田园的成本，同时把风车降到二人 1 金、三四人 2 金。独立确认中，四人普通局从 '+rnd(base4)+' 轮回到 **'+rnd(final4)+' 轮**，风车建成人次从 '+mill(base4)+'% 升到 **'+mill(final4)+'%**，高点建筑购入份额从 '+high(base4)+'% 升到 '+high(final4)+'%。四人普通先末位差 '+seatGap(final4)+' 个百分点。四人混桌平均 '+rnd(mixed4)+' 轮，单骰、双骰分别赢 '+pct(rate(mixed4,'single'))+'%、'+pct(rate(mixed4,'double'))+'%。三种人数的高手都采用公开盘面估值，单席对其余普通的胜率依次为 **'+wrHard+'**。[落地参数](v03.json) · [高手实现](hard-bot.ts)');
p('## 推荐规则');
table(['人数','按随机先手起算的开局金币','风车费用','默认目标声望'],sizes.map(n=>[n,cfg.startCoins[n].join(' / '),cfg.windmill[n],cfg.targetFame[n]]));
p('每人另得稻田和糕点铺各一座，起手牌独立于牌堆，起始好运签为零。建筑最低触发点数不高于 6 就进上排，糕点铺进上排。按正式引擎先洗全部建筑，再依行别拆堆，各排补到四个不同品种。同品种叠放，余堆耗尽后允许缺摊。公共地标每种一张，明开四张，买后补齐。');
p('先均匀随机选先手。每回合掷一骰，持风车可选两骰。每张签可改一颗骰子 ±1，点数限 1–6，改完即结算。基础持签上限 3，神社上限 5，可改 ±1 或 ±2。钟楼每回合可重掷整组一次。先由其他玩家从掷骰者下家依次收食肆，再由银行结算田园、掷骰者的作坊及石桥，最后结算掷骰者的庄园。转账以付款人余额为限。本次掷骰无毛流入时获一张签，粮仓照常补钱。每个建造窗口可买一座建筑、一座公共地标、个人风车，或跳过。');
p('达到目标声望或公共地标耗尽即触发末轮，打到该轮最后行动位。持观星台且最终两骰成对子时，同一人先走完整额外回合。胜负依次比较声望高、金币多、建筑总数少、绝对座号小。人数表中的声望值适用于默认房间。');
const eff:Record<string,string>={rice:'每座从银行领 1',ranch:'每座从银行领 1',bamboo:'每座从银行领 1',pond:'每座从银行领 2',tea:'每座从银行领 3',mine:'每座从银行领 4',bakery:'每座从银行领 1',grocery:'每座从银行领 2',weaver:'每座牧场给 1',carpenter:'每座竹林或矿山给 1',pickle:'每座稻田或茶园给 1',teastall:'向掷骰者收 2',tavern:'向掷骰者收 2',noodle:'向掷骰者收 2',fair:'每位对手给 2，限建一座',pawn:'现金最多的对手给 3，限建一座'};
p('### 建筑','', '费用按二人 / 三四人排列。田园可在任何人的掷骰中触发，作坊和庄园在自己回合触发，食肆在他人回合触发。联动收益按每座命中作坊分别计算。');
table(['建筑（kind）','类别 / 排','触发点','费用','每座基础效果','堆内张数'],source.BUILDINGS.map(b=>{
  const v=cfg.buildings[b.kind];
  return [b.name+'（'+b.kind+'）',source.CATEGORY_NAMES[b.category]+' / '+(Math.min(...v.numbers)<=6?'上':'下'),v.numbers.join('、'),v.duelCost+' / '+v.cost,eff[b.kind],v.copies];
}));
p('牌堆共 '+Object.values(cfg.buildings).reduce((sum:number,v:any)=>sum+v.copies,0)+' 张。落地时，在已知参赛人数后选默认目标，再按随机先手发初始金。建筑展示文案须与表内触发点、收益同步，尤其是酒楼的 7、8 点和三种联动作坊。');
p('### 公共地标');
const landmarkText:Record<string,string>={bridge:'自己的总点为 1–3 时得 1 金',granary:'自己此次结算无毛流入时得 2 金，仍可领签',bell:'每回合可重掷全部骰子一次',teahouse:'自己每座命中作坊多得 1 金',lantern:'自己每座命中食肆多收 1 金',dock:'自己每座命中田园多得 1 金',observatory:'最终两骰为对子时额外走一个回合',post:'自己每回合开始得 1 金',shrine:'好运签上限加 2，可将一颗骰子改 1 或 2 点',gate:'无持续能力'};
table(['地标（id）','金币','声望','能力'],source.LANDMARKS.map(l=>[l.name+'（'+l.id+'）',cfg.landmarks[l.id].cost,cfg.landmarks[l.id].fame,landmarkText[l.id]]));
p('## 三个版本的节奏与座次');
p('v0.2 混合八格引用上轮留存的独立确认计数。本轮分别运行当前正式双排与 v0.3，每版每档普通 6,048 局、九路线混桌 12,096 局。行动位从当局随机先手顺排。风车人次率按终局持有人数除以参赛人次，风车局率按至少一人建成的局数计算。双骰占比按每回合首次掷骰统计，高点份额按下排建筑占全部购买份数计算。[上轮报告及统计](../valley-balance/report.md) · [本轮确认计数](results/verify.json.gz)');
table(['阵容 / 人数','v0.2 混合轮数','当前双排轮数','v0.3 轮数','v0.2 风车人次 %','当前双排 %','v0.3 %'],modes.flatMap(g=>sizes.map(n=>{
 const o=old(n)[g],b=get(n,g,'base'),v=get(n,g);return [(g==='normal'?'普通':'混桌')+' / '+n,(o.rounds/o.completed).toFixed(2),rnd(b),rnd(v),pct(o.windmillPlayers/o.completed/n),mill(b),mill(v)];
})));
table(['v0.3 阵容 / 人数','各行动位胜率 %','风车局率 %','双骰回合 %','高点购买 %','只由地标耗尽触发 %'],modes.flatMap(g=>sizes.map(n=>{const d=get(n,g);return [(g==='normal'?'普通':'混桌')+' / '+n,sit(d),pct(d.windmillGames/d.games),two(d),high(d),pct(d.exhaustedOnly/d.games)];})));
p('一轮从先手走到末位，观星台连动计入同一轮。当前双排普通局若按引擎终局 turnCount 直接除以人数，会得到 '+sizes.map(n=>{const d=get(n,'normal','base');return ((d.rolls+d.games)/n/d.games).toFixed(2);}).join('、')+'，与规划者的 15.4、13.6、11.5 接近。引擎从 1 开始计数，也计入额外回合。两种算法能解释本次轮数差异，规划者原始逐局记录不可见。当前双排四个普通行动位实测为 '+sit(base4)+'%，先末位差 '+seatGap(base4)+' 个百分点。');
p('v0.3 四人普通均值的近似 95% 区间为 '+(final4.rounds/final4.games-1.96*sdev(final4)).toFixed(2)+'–'+(final4.rounds/final4.games+1.96*sdev(final4)).toFixed(2)+' 轮，四个行动位的最大胜率差为 '+pct(range(final4.winsByPosition)/final4.games)+' 个百分点。从第 10 轮起统计所有建造窗口，四人普通有低点建筑在售的比例为 '+pct(final4.lateWithLow/final4.lateBuildWindows)+'%，平均可选 '+(final4.lateLowKinds/final4.lateBuildWindows).toFixed(2)+' 种。这个口径允许某一具体低点品种卖光。');
p('## 九路线与逐卡购买');
p('混桌每局从九条既有路线中选不同的参赛者。每格从左到右依次给出旧混合 v0.2、当前双排、推荐 v0.3。每个数字是该路线在实际参赛局中的胜率。同一人数下，初始双排与 v0.3 使用相同阵容。每条路线在本轮二、三、四人确认集中分别参赛 2,688、4,032、5,376 局。');
const names=['单骰速攻','双骰开发','食肆','牧织','林木','田酱','庄园','抢标','混合'];
table(['路线','二人胜率 %','三人胜率 %','四人胜率 %'],[...routes.map((k,i)=>[names[i],...sizes.map(n=>[archiveRate(n,k),rate(get(n,'league','base'),k),rate(get(n,'league'),k)].map(pct).join(' → '))]),
 ['最强减最弱（百分点）',...sizes.map(n=>[range(routes.map(k=>archiveRate(n,k))),range(routes.map(k=>rate(get(n,'league','base'),k))),range(routes.map(k=>rate(get(n,'league'),k)))].map(pct).join(' → '))]]);
p('四人混桌里，单骰路线使用双骰的回合占 '+pct(mixed4.routes.single.twoDice!/mixed4.routes.single.rolls!)+'%，双骰路线占 '+pct(mixed4.routes.double.twoDice!/mixed4.routes.double.rolls!)+'%。两种打法实际选择了不同的骰型。食肆路线四人胜率仍只有 '+pct(rate(mixed4,'food'))+'%，茶摊被买走的频率与买家赢下整局的机会是两个指标。');
p('### 各建筑购入局率','', '每格为当前双排 → v0.3，单位为百分比。一局中至少一人从集市购入该种建筑即计一次，免费起始建筑不计。平均购买份额与购入局率的分母不同。');
table(['建筑',...['普通','混桌'].flatMap(mode=>sizes.map(n=>mode+n+'人'))],source.BUILDINGS.map(b=>[b.name,...modes.flatMap(g=>sizes.map(n=>['base','v03'].map(v=>{const d=get(n,g,v);return pct(d.buildings[b.kind].gamesBought/d.games);}).join(' → ')))]));
p('## 高手人机');
p('三个档位通过 chooseHard 调用。二、三人掷骰、改点和钟楼重掷沿用现有混合路线的公开盘面估值。四人枚举每颗骰子的实际骰面，比较保留、合法改点和一次重掷的期望，并计入对子加动、各对手的声望与现金，以及本次收入是否够买明牌地标。建造时，对每个合法选项按掷骰者逐个枚举总点数，估算自己的整轮收入，并扣除对手平均收益的 70%。食肆先收费，现金用平滑估值，改点和重掷用近似机会权重。对高点建筑额外比较“先买牌、下一次建风车”的收益。四人买普通建筑时，再从估值扣去售价的 65% 加上已购建筑数的 1.1 倍（最多计 6 座），给有限的公共地标留现金。随着领先者接近目标或公共地标变少，缩短投资回收期。末轮优先拿声望，相同声望选较便宜者。');
p('接入时把 hard 分支指向 chooseHard(view, legal, rng)，沿用正式引擎的公开投影、合法动作和普通人机。参考实现中 model/data、model/types、model/routeBot 三个导入在正式目录内分别对应 data、types、routeBot。新策略只读公开玩家资产、明牌和余量。[高手参考代码](hard-bot.ts) · [四人掷骰估值](tactical-dice.ts)');
table(['人数','旧 v0.2 田酱 %¹','当前双排田酱 %','仅换新 AI %²','v0.3 仍用田酱 %','v0.3 新高手胜局 / 6,048','胜率 %（95% 区间）','全决策 p95 ms','建造 p95 ms'],sizes.map(n=>{
  const o=old(n,'anchor').pickle, v=get(n,'recommended'), w=v.routes.recommended.wins,t=v.timing!;
  return [n,pct(o.lineupWins[0]/o.completed),pct(rate(get(n,'pickle','base'),'pickle')),pct(rate(get(n,'recommended','base'),'recommended')),pct(rate(get(n,'pickle'),'pickle')),w,pct(w/v.games)+'（'+ci(w,v.games)+'）',t.all.p95ms.toFixed(3),t.phases.build.p95ms.toFixed(3)];
}));
p('¹ 旧混合集市引自上一轮单席挑战计数，每档 1,008 局。规划者另测的 55.5%、43.9%、39.7% 与该组样本接近。² 仅换新 AI 使用当前双排的全部正式数值。同规则的两列可比较换策略的效果，同策略的两列可比较换规则的效果。同一人数每个挑战席在各行动位出场次数相等。');
const previous4=records('confirm').find(d=>d.variant==='v03' && d.n===4 && d.group==='expert')!;
const firstControl=get(4,'expert');
p('首次独立确认（confirm）中，三个档位都用同一套建造与混合骰策，四人只赢 '+pct(rate(previous4,'expert'))+'%，未过 38%。此后固定所有棋盘参数，在另一组 2,880 局四人样本中比较策略。普通估值版赢 39.8%，只改骰策赢 39.6%，只增加建造储蓄权重赢 44.5%，两项合用赢 44.3%。后两者相差 0.2 个百分点，采用能显式处理末轮购标和合法改点的组合。最后启用此前未运行的 verify 种子，全部人数、阵容及现状基线重新确认。最终样本中，原估值策略四人赢 '+pct(rate(firstControl,'expert'))+'%，组合策略赢 '+pct(rate(get(4,'recommended'),'recommended'))+'%。[首次确认](results/confirm.json.gz) · [四人补测](results/tune.json.gz)');
p('计时覆盖公开投影、合法动作生成和一次策略调用，涵盖掷骰、调整和建造。全决策 p95 取全部调用用时排序后的第 95 百分位。二至四人分别计 '+sizes.map(n=>get(n,'recommended').timing!.all.decisions.toLocaleString('en-US')).join('、')+' 次决策，均在本机 Node '+get(4,'recommended').timing!.node+' / '+get(4,'recommended').timing!.platform+' '+get(4,'recommended').timing!.arch+' 测得。胜率区间采用 Wilson 95% 区间。耗时随设备与进程负载变化，表中给的是分位数。');
p('## 取舍与复核');
p('在初筛的同种子四人普通局里，只降风车费用将平均轮数由 11.26 提到 11.55，建成人次由 9.7% 提到 20.0%。再缩减几种低点建筑的库存（supply），普通局升至 13.65 轮、风车率升至 46.3%，但混桌九路线极差达到 37.3 个百分点。推荐方案把低点田园价格与张数、跨入高点的成本、地标的金币／声望比一起调节。在这些成套比较中，无法把每一项改动单独归因为胜率变化。');
p('复筛时，pottery 的四人混桌九路线极差曾缩到 13.8 个百分点，但普通局先末位相差 9.7 个百分点，首版高手只赢 31.3%。depot 的四人高手赢了 50.5%，但九路线差仍有 25.9 个百分点。选中的 river 在复筛中对应的三项指标为 21.3 个百分点、0.6 个百分点和 41.0%。首次确认暴露了高手的不足，因此最终只替换四人决策，保留已通过验证的棋盘数值。');
p('还需关注两项体验。第一，四人普通局有 '+pct(final4.exhaustedOnly/final4.games)+'% 先买空公共地标才触发末轮，四人混桌为 '+pct(mixed4.exhaustedOnly/mixed4.games)+'%。v0.2 混合集市相应为 '+sizes.slice(2).flatMap(n=>modes.map(g=>pct(old(n)[g].end.exhausted/old(n)[g].completed)+'%')).join('、')+'。第二，四人高点牌整体使用上升，二人普通局的庙会和当铺购入局率仍只有 '+['fair','pawn'].map(k=>pct(get(2,'normal').buildings[k].gamesBought/get(2,'normal').games)+'%').join('、')+'。牌组与策略都在固定的九路线及普通人机上筛过，这些胜率适用于该阵容，真人局的思考时间和选牌偏好还没有数据。');
p('座次也有余差。四人普通第二、第三行动位分别赢 '+pct(final4.winsByPosition[1]/final4.games)+'%、'+pct(final4.winsByPosition[2]/final4.games)+'%，两端更占优。三人混桌末位赢 '+pct(get(3,'league').winsByPosition[2]/get(3,'league').games)+'%，高于三人普通局的 '+pct(get(3,'normal').winsByPosition[2]/get(3,'normal').games)+'%。');
p('模型从正式双排引擎复制建造、牌堆、终局与人机逻辑，模拟状态由单局独占，省略展示日志。初始对齐按 2、3、4 人分别跑 easy、normal、hard，合计 108 局、15,269 个动作。核对初始状态、每步合法动作与人机选择、双排顺序和堆量、公开视图、资金流、终局排名。展示日志和开局时间未纳入比较。[对齐脚本](check-model.ts) · [正式引擎](../../packages/shared/src/games/valley/engine.ts)');
p('初筛每个方案每档普通 432 局、混桌 1,134 局。复筛的普通和混桌分别为 1,296 和 4,536 局。棋盘参数锁定为 river。第一次确认后只补测四人高手，最终验收从交付 JSON 加载规则。初筛、复筛、首次确认、策略补测、最终确认分别使用不同种子族。每局分开生成建局、骰子与决策随机流。每九局重新随机打乱参赛路线及座次偏移，保证每路线在每个行动位同样多次。对局内牌堆顺序只向引擎开放。配对种子允许不同规则在第一次不同选择后走上不同轨迹。原始计数逐组核对完局、胜者、购买份数与分母。非法动作、无合法动作或超过 5,000 步会令该组直接失败。[逐候选前后数据](candidates.md) · [实验清单](experiments.json)');
p('## 复现','', '从仓库根目录运行。第一组重跑对齐、从锁定候选导出配置，再重算所有确认组。第二组可重放全部筛选与确认。审计会把各阶段计数汇总成压缩 JSON，并重建候选表。');
p('~~~sh','cd reviews/valley-balance-v3','export TSX_DISABLE_CACHE=1','VALLEY_VARIANT=base node --import tsx check-model.ts','VALLEY_VARIANT=river node --import tsx export-config.ts','node --import tsx batch.ts verify base,v03 2,3,4 normal,league,pickle,recommended 6048 12096 6048','VALLEY_VARIANT=v03 node --import tsx run.ts verify 4 expert 6048','node --import tsx inspect.ts verify','~~~');
p('~~~sh','# 在同一目录重做全部实验，JOBS 可调整并发进程数','JOBS=5 node --import tsx batch.ts all','node --import tsx audit.ts','node --import tsx report.ts','~~~');
writeFileSync(new URL('./report.md',import.meta.url),rows.join('\n'));
