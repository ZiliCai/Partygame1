"""Print Markdown tables from a run.py directory. Add --baseline for the old endpoint."""
import json
import math
import subprocess
import sys
from pathlib import Path

SEEDS = [73633, 281897]
SIZES = list(range(2, 6))
COLORS = ['red', 'blue', 'green', 'yellow', 'purple', 'orange', 'white', 'black', 'loco']
mode_names = {'hard': '高手', 'normal': '普通', 'rush': '长线', 'hoard': '囤牌'}
out = Path(sys.argv[1])
meta = """import * as d from './packages/shared/src/games/railway/data.ts';
console.log(JSON.stringify([d.RAIL_CITIES,d.RAIL_ROUTES,d.RAIL_TICKETS,d.RAIL_INKS]))"""
cities, routes, tickets, inks = json.loads(subprocess.check_output(
    ['node', '--import', 'tsx', '--input-type=module', '-e', meta], text=True))
if '--baseline' in sys.argv:
    tickets[0]['b'] = '哈尔滨'

def add(values):
    first = values[0]
    if isinstance(first, dict):
        return {key: add([v.get(key, 0) for v in values]) for key in set().union(*values)}
    if isinstance(first, list):
        return [add(list(items)) for items in zip(*values)]
    return sum(values)

def batch(mode, n, seed):
    record = json.loads((out / f'{mode}-{n}-{seed}.json').read_text())
    assert (record['n'], record['mode'], record['seed']) == (n, mode, seed)
    stats = record['stats']
    stats['games'] = record['games']
    assert stats['games'] == sum(stats[k] for k in ('trains', 'blocked', 'limit'))
    assert abs(sum(s['win'] for s in stats['seats']) - stats['games']) < 1e-6
    return stats

runs = {(mode,n,seed): batch(mode,n,seed) for n in SIZES for seed in SEEDS for mode in
        ['hard', 'mixed', 'rush', 'hoard']}
def by_size(mode):
    return {n: add([runs[mode,n,s] for s in SEEDS]) for n in SIZES}
hard = by_size('hard')
# Seat arrays have different lengths across table sizes. Only sum common, size-independent fields.
pooled = add([{k:v for k,v in h.items() if k != 'seats'} for h in hard.values()])
games = pooled['games']
def f(x): return f'{x:.1f}'
def pct(x,y): return f(100*x/y) + '%' if y else '—'
def delta(x): return f'{x:+.1f}'
def row(*values): print('| ' + ' | '.join(map(str, values)) + ' |')
def table(labels):
    labels = labels.split('|')
    print()
    row(*labels)
    row(*['---']*len(labels))
def head(title): print('\n### ' + title)
def note(msg): print('\n' + msg)
def name(obj): return obj['a']+'—'+obj['b']

dist = {a['name']: {b['name']: 0 if a==b else math.inf for b in cities} for a in cities}
for r in routes:
    a,b = r['a'],r['b']
    dist[a][b] = dist[b][a] = min(r['length'],dist[a][b])
for k in dist:
    for a in dist:
        for b in dist:
            dist[a][b] = min(dist[a][b],dist[a][k]+dist[k][b])
def length(t): return dist[t['a']][t['b']]

head('座位与先手')
note('座位按行动顺序排列。每格为胜率 / 平均终分。并列第一均分一个胜场。')
table('人数|局数|一席|二席|三席|四席|五席')
for n,h in hard.items():
    row(n,h['games'],*[pct(x['win'],h['games'])+' / '+f(x['score']/h['games']) for x in h['seats']],*['—']*(5-n))
note('先手优势以第一席胜率减其余席平均胜率计算，单位为百分点。95% 区间按局估计。若先手获胜份额为 X，每局对比量为 (nX−1)/(n−1)，取样本均值 ± 1.96 个标准误。两批列为各自的优势估计。')
table('人数|第一批|第二批|合并优势|95% 区间')
for n,h in hard.items():
    seat = h['seats'][0]
    def adv(s): return 100*(n*s['seats'][0]['win']/s['games']-1)/(n-1)
    sd = math.sqrt((seat['square'] - seat['win']**2/h['games'])/(h['games']-1))
    err = 196*n/(n-1)*sd/math.sqrt(h['games'])
    v = adv(h)
    row(n,*[delta(adv(runs['hard',n,s])) for s in SEEDS],delta(v),delta(v-err)+' 至 '+delta(v+err))

head('30 张车票')
note('发到同一座位一次算一次展示，包括退回库底后再次发出。完成率和平均净分以留票次数为分母。留票胜率使用最终胜场份额。留−弃为留票相对弃票的胜率差（百分点）。差值先在相同人数内计算，再按该票在各人数下的保留次数加权。选票会受起手组合、已有线路和接票时机影响。')
table('ID|车票|最短节数 / 票分|展示 / 保留 / 完成|保留率|完成率|净分/留票|留票胜率|留−弃（点）')
for t,st in zip(tickets,pooled['tickets']):
    i = t['id']
    diff = 0
    for h in hard.values():
        s = h['tickets'][i]
        diff += s['win'] - s['held']*s['rejectedWin']/(s['offered']-s['held'])
    row(i,name(t),f"{length(t)} / {t['points']}",f"{st['offered']} / {st['held']} / {st['done']}",
        pct(st['held'],st['offered']),pct(st['done'],st['held']),f(st['net']/st['held']),
        pct(st['win'],st['held']),delta(100*diff/st['held']))
note('按空图最短节数分组。每节收益为组内总净分除以每张保留票的最短节数之和，表示票面回报效率。实战中多票可共线，也可能绕行。')
table('距离|票种|保留率|完成率|净分/留票|净分/最短节|相对短票的单票收益')
groups = [('短 ≤7',0,7),('中 8–14',8,14),('长 ≥15',15,100)]
for label,lo,hi in groups:
    ids = [t['id'] for t in tickets if lo <= length(t) <= hi]
    st = add([pooled['tickets'][i] for i in ids])
    cost = sum(pooled['tickets'][i]['held']*length(tickets[i]) for i in ids)
    net = st['net']/st['held']
    if lo == 0: short = net
    row(label,len(ids),pct(st['held'],st['offered']),pct(st['done'],st['held']),f(net),f"{st['net']/cost:.2f}",f'{net/short:.2f} 倍')

head('同开局换票对照')
note('每种人数、每组种子 600 对。每对开两桌全高手，相同的洗牌种子、每席策略种子、座位和三张候选票。轮到受测席时，两桌都留第 1 张，分别再留第 2 张或第 3 张，此后恢复高手自动决策。发票次序随机，每张参与交换的票都以另一张同手候选票为对照。胜率差在每对内部计算，再按该票的参与对数取平均。95% 区间用配对差的样本标准误估计，逐票报告，未做多重比较校正。它衡量开局被指定留票的后果，含退票回库后的连带影响。')
swap_batches = [json.loads((out/f'swap-{n}-{seed}.json').read_text()) for n in SIZES for seed in SEEDS]
for record in swap_batches:
    assert sum(x['pairs'] for x in record['swaps']) == 2*record['pairs']
    assert abs(sum(x['delta'] for x in record['swaps'])) < 1e-6
table('ID|开局换入的票|配对数|胜率差（点）|95% 区间（点）')
for t,st in zip(tickets,add([record['swaps'] for record in swap_batches])):
    g = st['pairs']
    value = 100*st['delta']/g
    se = 100*math.sqrt((st['square'] - st['delta']**2/g)/((g-1)*g))
    row(t['id'],name(t),g,delta(value),delta(value-1.96*se)+' 至 '+delta(value+1.96*se))

head('线路、区域与城市')
x = {c['name']:c['x'] for c in cities}
mid = (min(x.values())+max(x.values()))/2
west = [r['id'] for r in routes if (x[r['a']]+x[r['b']])/2 < mid]
east = [r['id'] for r in routes if r['id'] not in west]
def util(h, ids):
    return pct(sum(h['routes'][i]['claims'] for i in ids),len(ids)*h['games'])
note(f'按两端横坐标的中点划分，中点小于图幅中心 x={mid} 归西。利用率为占领次数 /（印刷线路数 × 局数），双线各计一条。')
table('区域|线路|均长（节）|2 人|3 人|4 人|5 人|合计')
for label,ids in [('西部',west),('东部',east)]:
    row(label,len(ids),f(sum(routes[i]['length'] for i in ids)/len(ids)),*[util(h,ids) for h in hard.values()],util(pooled,ids))
note('双线走廊在 2、3 人局的容量均为一条。下表给出该走廊本局被占用的概率，以及占线直接切断对手已留车票的次数。')
table('双线走廊|2 人占用|3 人占用|2 人断票|3 人断票')
for r in routes:
    ids = [s['id'] for s in routes if {s['a'],s['b']} == {r['a'],r['b']}]
    if len(ids)==2 and r['id']==ids[0]:
        row(name(r),*[pct(sum(hard[n]['routes'][i]['claims'] for i in ids),hard[n]['games']) for n in (2,3)],
            *[sum(hard[n]['routes'][i]['cuts'] for i in ids) for n in (2,3)])

note('城市触达率为一局内至少一条相邻线路被占的比例。下表列出合并触达率最低的五城，邻城数已合并双线。')
table('城市|邻城数|2 人|3 人|4 人|5 人|合计')
for i in sorted(range(len(cities)),key=lambda i:pooled['cityGames'][i])[:5]:
    city = cities[i]['name']
    adj = {b for r in routes if city in (r['a'],r['b']) for b in (r['a'],r['b']) if b!=city}
    row(city,len(adj),*[pct(h['cityGames'][i],h['games']) for h in hard.values()],pct(pooled['cityGames'][i],games))

note('逐条线路按数据 ID 排列。各人数列为占领率。平均首占为有玩家占领该线的局中，它首次被占时的全桌正式回合序号（从 1 起），按 2/3/4/5 人分别列出。断票计数按车票张数，同一手可切断多张票。')
table('ID|线路|颜色 / 节数|2 人|3 人|4 人|5 人|合计|平均首占回合 2 / 3 / 4 / 5 人|断票')
for r,st in zip(routes,pooled['routes']):
    i = r['id']
    row(i,name(r),inks[r['color']]['mark']+' / '+str(r['length']),*[util(h,[i]) for h in hard.values()],
        util(pooled,[i]),' / '.join(f(h['routes'][i]['turn']/h['routes'][i]['claims'])
        if h['routes'][i]['claims'] else '—' for h in hard.values()),st['cuts'])
note('断票按可达性归因。图保留本人的已占线和仍可合法铺设的线路，落实各人数的双线限制。由终局向前撤回占线，每撤销一手便检查连通性。首次恢复通路的那一手，就是正向对局中切断该票的占线。留票时已经断开的单列。余车不足、手牌不合、绕路太慢和主动放弃都可能造成其余失败。')
table('人数|失败票|留后被切断|留时已断|终局仍有通路')
for n,h in hard.items():
    failed = sum(t['held']-t['done'] for t in h['tickets'])
    cut = sum(r['cuts'] for r in h['routes'])
    late = sum(t['lateDead'] for t in h['tickets'])
    assert failed >= cut + late
    row(n,failed,cut,late,failed-cut-late)

head('颜色与牌堆')
note('印刷格数和占领率按线路颜色统计。实付按打出的牌色统计，机车另列。灰线实付已含在总实付中。领到张数含初发和后续实际取得的牌，同一张牌回洗后再次领到会再计。实付/局和领到/局可比较实际消耗与到手供给，牌库张数给出固定配比。')
table('颜色|印刷格数|线路占领率|牌库张数|实付/局|其中灰线/局|领到/局|实付占比|领到占比')
for c in COLORS + ['gray']:
    ids = [r['id'] for r in routes if r['color']==c]
    if c == 'gray':
        row('灰',sum(routes[i]['length'] for i in ids),util(pooled,ids),'—','—',f(sum(pooled['gray'])/games),'—','—','—')
        continue
    i = COLORS.index(c)
    row(inks[c]['mark'],sum(routes[j]['length'] for j in ids) if ids else '—',util(pooled,ids) if ids else '—',
        14 if c=='loco' else 12, f(pooled['paid'][i]/games),f(pooled['gray'][i]/games),
        f(pooled['received'][i]/games),pct(pooled['paid'][i],sum(pooled['paid'])),pct(pooled['received'][i],sum(pooled['received'])))
note('整排重翻计每次因至少 3 张机车清空明牌，含初次摆牌和一次补牌触发的连续重翻。抽空计摸走暗堆最后一张（含补明牌）。回洗计实际用弃牌重建暗堆。断供指行动后暗堆与弃堆同时为空，仍可能有明牌。')
table('人数|重翻次数|重翻局率|每百次补牌重翻|抽空局率|抽空次/局|回洗次/局|断供局率')
for n,h in hard.items():
    row(n,h['sweeps'],pct(h['sweepGames'],h['games']),f(100*h['sweeps']/h['refills']),
        pct(h['emptyGames'],h['games']),f"{h['empty']/h['games']:.3f}",f"{h['recycle']/h['games']:.3f}",pct(h['dryGames'],h['games']))

head('得分、翻盘与节奏')
note('得分占比按分项总和 / 总终分计算。去掉最长线奖励后，按原有的完成票数、最长节数重新破平，与正式第一名集合比较。并列者增减也算改变。')
table('人数|均分|线路分/席（占比）|车票净分/席（占比）|最长线分/席（占比）|奖励改变胜负')
for n,h in hard.items():
    m = n*h['games']
    total = sum(h[k] for k in ['routePoints','ticketPoints','bonus'])
    row(n,f(total/m),*[f(h[k]/m)+'（'+pct(h[k],total)+'）' for k in ['routePoints','ticketPoints','bonus']],pct(h['changed'],h['games']))
note('分差取第一、第二名的终局总分之差。翻盘取终局赢家在半程或触发末轮时，公开线路分严格落后于当时领先者的胜场份额。半程取全桌正式回合数的一半向下取整。车票和最长线均在终局揭晓。')
table('人数|分差 P10 / 中位 / P90|0 分|1–5 分|6–15 分|≥16 分|半程落后夺冠|末轮触发时落后夺冠')
for n,h in hard.items():
    hist = {int(k):v for k,v in h['margins'].items()}
    def q(p):
        target = math.ceil(p*h['games'])
        for key in sorted(hist):
            target -= hist[key]
            if target <= 0: return key
    row(n,' / '.join(str(q(p)) for p in (.1,.5,.9)),
        *[pct(sum(v for k,v in hist.items() if lo<=k<=hi),h['games']) for lo,hi in [(0,0),(1,5),(6,15),(16,1000)]],
        pct(h['halfBehind'],h['games']),pct(h['triggerBehind'],h['trains']))
table('人数|正式回合/局|回合/席|末轮平均触发回合|余车 / 僵局 / 超时局数|新抽票次/局|每百回合抽票|有新抽票的局')
for n,h in hard.items():
    g = h['games']
    row(n,f(h['turns']/g),f(h['turns']/g/n),f(h['trigger']/h['trains']),
        ' / '.join(str(h[k]) for k in ('trains','blocked','limit')),f(h['draws']/g),f(100*h['draws']/h['turns']),pct(h['drawGames'],g))

head('混合桌与极端策略')
note('混合桌在 2/3/4/5 人桌分别放 1/1/2/2 位普通，其余为高手，各难度循环换座。对照列为同人数全高手桌。胜率按该档出场席次计算。')
table('人数|混合局数|高手胜率 / 均分|普通胜率 / 均分|混合完成率|全高手完成率|混合回合/局|全高手回合/局')
for n,h in by_size('mixed').items():
    roles = [h['roles'][k] for k in ('hard','normal')]
    ref = hard[n]['roles']['hard']
    row(n,h['games'],*[pct(s['win'],s['seats'])+' / '+f(s['score']/s['seats']) for s in roles],
        pct(sum(s['done'] for s in roles),sum(s['held'] for s in roles)),pct(ref['done'],ref['held']),f(h['turns']/h['games']),f(hard[n]['turns']/hard[n]['games']))
note('每桌用一个极端席替换高手，循环换座。长线席开局取两张低分票，随后优先铺最长的可付线路，通常等到能铺 ≥4 节，手牌达 16 张、余车不足 4 节或末轮时放宽。囤牌席只要能拿车厢牌就拿，摸不到时才铺轨。两者均优先拿机车、凑同色，铺线决策只看自己的座位投影。')
table('策略|人数|局数|极端席胜率|均分|线路分/席|车票净分/席|车票完成率|局长|断供局率')
for mode in ['rush','hoard']:
    for n,h in by_size(mode).items():
        s = h['roles'][mode]
        row(mode_names[mode],n,h['games'],pct(s['win'],s['seats']),f(s['score']/s['seats']),
            f(s['route']/s['seats']),f(s['net']/s['seats']),pct(s['done'],s['held']),f(h['turns']/h['games']),pct(h['dryGames'],h['games']))
