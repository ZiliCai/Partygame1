"""Validate raw counter identities across all saved Monte Carlo datasets."""
from read_results import *
attempts=completed=groups=0
nonzero=[]
for f in sorted(DATA.glob('*.json.gz')):
    with gzip.open(f,'rt') as source:
        batch=json.load(source)
    n=batch['n']
    for key,d in batch['records'].items():
        g=d['completed']; attempts+=d['games'];completed+=g;groups+=1
        assert sum(d['errors'].values())+g==d['games'], (f,key)
        if g!=d['games']:nonzero.append((f.name,key,d['errors']))
        assert sum(s['wins'] for s in d['seats']) == sum(d['lineupWins']) == sum(x['wins'] for x in d['outcomesByRoute'].values()) == g
        assert n*d['rounds']+d['extraTurns']==d['turns']==d['dice']['one']+d['dice']['two']
        assert d['luck']['gained']-d['luck']['spent']==d['luck']['end']
        assert d['luck']['gained']+d['luck']['capped']==d['luck']['empty']
        assert sum(x['coins'] for x in d['buildings'].values()) == sum(d['flows'][k] for k in ['field','shop','food','estate'])
        assert sum(x['coins'] for x in d['landmarks'].values())==d['flows']['landmark']
        assert d['end']['fame']+d['end']['exhausted']==g
        assert all(s['entries']==d['games'] for s in d['seats'])
        if f.name.startswith(('base-','v02-')) and n<4: assert d['end']['exhausted']==0
print(f'{groups} groups, {attempts} scheduled, {completed} completed; failure groups: {nonzero}')
