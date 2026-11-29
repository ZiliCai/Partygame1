import assert from 'node:assert/strict'
import {decide, followChance, mass, probabilities, type Bot, type View} from './bots.js'
import {endsEmpty, match, counters, scoreRound, winners} from './simulator.js'
import {failCost, targets, v01, v02} from './rules.js'

assert.deepEqual(targets('neighbors',0,2),[1])
assert.deepEqual(targets('previous',0,5),[4])
assert.deepEqual(targets('next',4,5),[0])
assert.deepEqual(scoreRound([5,0,0,2],0,v01),[4,0,0,1])
assert.deepEqual(scoreRound([5,0,2],-1,v01),[1,0,1])
assert.deepEqual(winners([8,9,9],[6,2,2]),[1,2])
assert.deepEqual(winners([8,8,1],[2,3,6]),[1])
assert.equal(endsEmpty(v01,0,1),false)
assert.equal(endsEmpty(v01,0,0),true)
assert.equal(endsEmpty(v02,0,1),true)
assert.deepEqual([failCost(v01,1),failCost(v01,2)],[2,1])
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-10,`${a} 对 ${b}`)
// Enumerate every 2-tile sample from five unseen tiles. One additional 4 is privately marked.
const tiles=[1,2,2,4,4]
const v: View={rules:v01,actor:0,hp:[6,6],scores:[0,0],stock:3,size:3,
  unseen:[0,1,2,0,2,0,0,0,0],known:[0,0,0,0,1,0,0,0,0],absentMask:0,
  opponents:[[],[5]],targetSeats:[[],...v01.spells.map(s=>targets(s.target,0,2))],
  targetSeatsForNext:[[],...v01.spells.map(s=>targets(s.target,1,2))],floor:1,optional:false,blank:0}
const possible: number[][]=[]
for (let a=0;a<tiles.length;a++) for (let b=a+1;b<tiles.length;b++) possible.push([4,tiles[a],tiles[b]])
const {p,pool,slots}=probabilities(v,true)
for (const id of [1,2,4]) {
  const has=possible.filter(r=>r.includes(id))
  close(p[id],has.length/possible.length)
  for (const next of [1,2,4]) {
    const kept=has.filter(r=>{const rest=[...r];rest.splice(rest.indexOf(id),1);return rest.includes(next)})
    close(followChance(v,id,next,p,pool,slots),kept.length/has.length)
  }
}
close(mass(5,2,2,1),0.6)
const excluded={...v,absentMask:1<<1}
close(probabilities(excluded,true).p[1],0)
close(probabilities(excluded,true).p[2],5/6)
const dry={...v,stock:0,size:6}
for (const id of [1,2,4]) close(probabilities(dry,true).p[id],1)
assert.equal(decide({...v,floor:8,optional:true},'expert',()=>0),0)

for (const [rules,bots,seed] of [
  [v01,['easy','normal'],19], [v01,['expert','normal','aggressive','conservative','hunter'],37],
  [v02,['normal','expert','conservative'],73],
] as const) {
  const stats=counters()
  console.log(`\n=== v${rules.version}，种子 ${seed}，P1 起依次为 ${bots.join(' / ')} ===`)
  const result=match(rules,[...bots],seed,stats,{trace:console.log,audit:true})
  const replay=match(rules,[...bots],seed,counters())
  assert.deepEqual(result,replay)
  assert.equal(stats.rounds,stats.selfs+stats.kills+stats.empties)
  assert.equal(stats.calls.reduce((a,b)=>a+b),stats.turns+stats.optionalCalls)
  assert.equal(stats.selfBySpell.reduce((a,b)=>a+b),stats.selfs)
  assert.equal(stats.closures.reduce((a,b)=>a+b),stats.kills+stats.empties)
  assert.equal(stats.firstTry,stats.turns)
}
// Audit more deals silently and assert actual executions reach the corner cases.
const coverage=counters(), types: Bot[]=['easy','normal','expert','hunter','aggressive']
for (let seed=1;seed<=80;seed++)
  match(seed%2?v01:v02,types.slice(0,2+seed%4),seed,coverage,{audit:true})
assert.ok(coverage.multiKills>0 && coverage.emptyWithStock>0 && coverage.selfBySpell[1]>0)
assert.ok(coverage.exhausted>0 && coverage.markedHits>0 && coverage.peeks>0)
assert.ok(coverage.hits.slice(1).every(x=>x>0))
assert.deepEqual(coverage.closures[0],0)
console.log('自检通过：定向断言、组合枚举、3 局逐步重放、80 局逐步守恒与视野核查。')
