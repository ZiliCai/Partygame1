"""Read the additive JSON counters; shared by the Markdown tables and console checks."""
import gzip
import json
from pathlib import Path
from functools import lru_cache

HERE = Path(__file__).resolve().parent
DATA = HERE / 'results'
ROUTES = dict(single='单骰', double='双骰', food='食肆', weaver='牧织', carpenter='林木', pickle='田酱', estate='庄园', rush='抢标', hybrid='混合')
BUILD = dict(rice='稻田', ranch='牧场', bamboo='竹林', pond='鱼塘', tea='茶园', mine='矿山', bakery='糕点铺', grocery='杂货铺', weaver='织坊', carpenter='木工坊', pickle='酱园', teastall='茶摊', tavern='酒楼', noodle='面馆', fair='庙会', pawn='当铺')
LAND = dict(bridge='石桥',granary='粮仓',bell='钟楼',teahouse='茶馆',lantern='灯会街',dock='码头',observatory='观星台',post='邮局',shrine='神社',gate='城门')
@lru_cache(maxsize=36)
def data(variant,suite,n):
    with gzip.open(DATA/f'{variant}-{suite}-{n}.json.gz','rt') as f:
        return json.load(f)['records']
def percent(x,d):
    return '—' if not d else f'{100*x/d:.1f}'
def div(x,d):
    return '—' if not d else f'{x/d:.2f}'
def stats(d):
    g=d['completed']; n=len(d['seats']); turns=d['turns']
    high=sum(x['highPurchases'] for x in d['seats'])
    buys=sum(x['copies'] for x in d['buildings'].values())
    return dict(round=div(d['rounds'],g), seats='/'.join(percent(x['wins'],g) for x in d['seats']),
      fame=div(d['winnerFame'],g), own=percent(d['windmillPlayers'],g*n), mill=percent(d['windmillGames'],g),
      two=percent(d['dice']['two'],turns), high=percent(high,buys), end=d['end']['exhausted'],
      tags=div(d['luck']['spent'],g), market=div(d['market']['distinctKinds'],g),
      food=div(d['flows']['food'],g),estate=div(d['flows']['estate'],g),
      route='/'.join(percent(v['wins'],v['completedEntries']) for k in ROUTES if (v:=d['outcomesByRoute'].get(k))))
def table(header,rows):
    def line(items): return '| '+' | '.join(map(str,items))+' |'
    return '\n'.join([line(header),line(['---']*len(header)),*(line(row) for row in rows)])
if __name__=='__main__':
    import argparse
    p=argparse.ArgumentParser()
    p.add_argument('variants',nargs='+');p.add_argument('--suite',default='survey')
    p.add_argument('--keys',nargs='+',default=['round','seats','two','high','route'])
    args=p.parse_args()
    for variant in args.variants:
        for n in (2,3,4):
            if not (DATA/f'{variant}-{args.suite}-{n}.json.gz').exists(): continue
            for pop,d in data(variant,args.suite,n).items():
                s=stats(d)
                print(variant,n,pop,*[s[k] for k in args.keys])
