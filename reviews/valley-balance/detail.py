"""Generate the detailed statistical appendix after both confirm/mirrors/matrix suites finish."""
from read_results import *
def matrix(variant, n):
    games=data(variant, 'matrix', n)
    mirrors=data(variant,'mirrors',n)
    rows=[]
    for row in ROUTES:
        cells=[]
        for col in ROUTES:
            if row==col:
                d=mirrors[row]
                value=percent(d['lineupWins'][0],d['completed'])
            else:
                d=games.get(row+'-'+col) or games[col+'-'+row]
                value=percent(d['outcomesByRoute'][row]['wins'],d['completed']) if row+'-'+col in games else percent(d['lineupWins'][1],d['completed'])
            cells.append(value)
        rows.append([ROUTES[row]]+cells)
    return table(['挑战者＼其余席',*ROUTES.values()],rows)

def details():
    sections=['# 附录 B　逐牌、逐路线与经济统计',
    '百分比按小数点后一位显示，0.0 也可能是正数。确认集每档普通人机 6,048 局、九路线混桌 12,096 局。除另有说明，分母是正常完局数。轮数按起始行动位回绕计，观星台的额外回合落在同一轮。']
    for v,label in [('base','v0.1'),('v02','v0.2')]:
        sections.append('## '+label)
        for pop,pname in [('normal','内置普通'),('league','九路线混桌')]:
            ds=[data(v,'confirm',n)[pop] for n in (2,3,4)]
            sections.extend(['### '+pname+'的建筑、地标和经济',
            '建筑各格依次为 **购入局率 % / 胜者持有率 % / 全桌购入份数每局**。购入局率只计有追加购买的局，胜者持有包含免费起始牌。',
            table(['建筑','2 人','3 人','4 人'],[[name]+[f"{percent(d['buildings'][k]['gamesBought'], d['completed'])} / {percent(d['buildings'][k]['winnerHeld'], d['completed'])} / {div(d['buildings'][k]['copies'],d['completed'])}" for d in ds] for k,name in BUILD.items()]),
            '地标各格依次为 **建成局率 % / 建造时平均轮次 / 建造者最终胜率 %**。最后两项仅在该地标建成的局内计算，受已有经济和终局购买影响。',
            table(['地标','2 人','3 人','4 人'],[[name]+[f"{percent(d['landmarks'][k]['gamesBuilt'],d['completed'])} / {div(d['landmarks'][k]['rounds'],d['landmarks'][k]['built'])} / {percent(d['landmarks'][k]['ownerWins'],d['landmarks'][k]['built'])}" for d in ds] for k,name in LAND.items()])])
            economy=[
                ('实际回合/局',lambda d:div(d['turns'],d['completed'])),
                ('胜者建标数/局',lambda d:div(d['winnerLandmarks'],d['completed'])),
                ('胜者地标花费 金/局',lambda d:div(d['winnerLandmarkCost'],d['completed'])),
                *[(name+' 实收金/局',lambda d,k=k:div(d['flows'][k],d['completed'])) for k,name in [('field','田园'),('shop','作坊'),('food','食肆'),('estate','庄园'),('landmark','地标直接发放（含邮局）')]],
                ('至少一家有风车 %',lambda d:percent(d['windmillGames'],d['completed'])),
                ('风车持有人次 %',lambda d:percent(d['windmillPlayers'],len(d['seats'])*d['completed'])),
                ('胜者持有风车 %',lambda d:percent(d['winnerWindmill'],d['completed'])),
                *[(name+'占首次掷骰 %',lambda d,k=k:percent(d['dice'][k],d['turns'])) for k,name in [('one','单骰'),('two','双骰')]],
                ('重掷次数/局',lambda d:div(d['dice']['rerollOne']+d['dice']['rerollTwo'],d['completed'])),
                *[(name+'/局',lambda d,k=k:div(d['luck'][k],d['completed'])) for k,name in [('gained','获签数'),('spent','用签数'),('capped','满签错失数'),('end','全桌余签')]],
                ('用签次数 / 发签次数 %',lambda d:percent(d['luck']['spent'],d['luck']['gained'])),
                ('使用签调整骰面的回合 %',lambda d:percent(d['luck']['spent'],d['turns'])),
                ('整局集市累计不同种数',lambda d:div(d['market']['distinctKinds'],d['completed'])),
                ('摊位换种次数/局',lambda d:div(d['market']['changes'],d['completed'])),
                ('开市后再无新种的局 %',lambda d:percent(d['market']['noNewKindsGames'],d['completed'])),
                ('仅因地标耗尽触发/局数',lambda d:d['end']['exhausted']),
                ('达标与耗尽同时触发/局数',lambda d:d['end']['bothOnTrigger']),
                ('结算时地标清空/局数',lambda d:d['end']['exhaustedAtFinish']),
                ('超步数 / 无合法动作 / 非法动作 / 异常',lambda d:'/'.join(str(d['errors'][k]) for k in ['stalled','noLegal','illegal','engine']))]
            sections.append(table(['指标','2 人','3 人','4 人'],[[name,*[fn(d) for d in ds]] for name,fn in economy]))
        sections.extend(['### 混桌里的实际路线投入',
            '各格为 **参赛人次 / 风车持有率 % / 个人双骰回合 % / 每参赛席购入高点建筑份数**。这张表可区分未选风车、建成后继续单骰和购入高点配套三种情形。',
            table(['路线','2 人','3 人','4 人'],[[name]+[' / '.join([str(x['completedEntries']),percent(x['windmillPlayers'],x['completedEntries']),percent(x['two'],x['one']+x['two']),div(x['highPurchases'],x['completedEntries'])]) for n in (2,3,4) if (x:=data(v,'confirm',n)['league']['outcomesByRoute'][k])] for k,name in ROUTES.items()])])
        sections.extend(['### 各路线镜像对局','每种固定路线及内置入门每档各 1,008 局。格内为 **平均轮数 / 相对行动位胜率 % / 胜者平均声望 / 双骰占比 %**。',
          table(['同策略全桌','2 人','3 人','4 人'],[[name]+[' / '.join(stats(data(v,'mirrors',n)[k])[i] for i in ('round','seats','fame','two')) for n in (2,3,4)] for k,name in [*ROUTES.items(),('easy','内置入门')]])])
        sections.extend(['### 单席挑战各路线','各格是行方一个指定席位的绝对胜率（%），其余席位均使用列策略，挑战席轮换行动顺序。对角也追踪一个虚拟参赛席位。每格 1,008 局。二人互为补数。'])
        for n in (2,3,4):sections.extend([f'#### {n} 人',matrix(v,n)])
        sections.extend(['### 单席挑战内置普通','行方一席对其余全部普通人机，轮换行动位，每格 1,008 局。百分比为该挑战席获胜的局率。',
          table(['挑战路线','2 人','3 人','4 人'],[[name]+[percent(d['lineupWins'][0],d['completed']) for n in (2,3,4) if (d:=data(v,'anchor',n)[k])] for k,name in ROUTES.items()])])
    (HERE/'metrics.md').write_text('\n\n'.join(sections)+'\n')
if __name__=='__main__': details()
