import {writeFileSync} from 'node:fs'
import type {Bot} from './bots.js'
import {byTable, seedOf, v01, v02, zeros, type Rules} from './rules.js'
import {match, counters} from './simulator.js'

const args=process.argv.slice(2)
const suite=args[0]??'baseline', games=Number(args[1]??8000), seed=Number(args[2]??20261126)
const ns=args[3] ? args[3].split(',').map(Number) : [2,3,4,5]
if (!Number.isSafeInteger(games)||games<1 || !Number.isSafeInteger(seed) || !ns.every(n=>[2,3,4,5].includes(n)))
  throw new Error('用法：evaluate.ts 套件 正整数局数 整数种子 [2,3,4,5]')
interface Scenario {name: string, rules: Rules, focal: Bot, other: Bot, blank?: number}
const table=(name: string,rules: Rules, focal: Bot='normal',other: Bot='normal'): Scenario=>({name,rules,focal,other})
function scenarios(): Scenario[] {
  switch (suite) {
    case 'baseline': return [table('v01',v01),table('v02',v02)]
    case 'variants': return [
      table('v01',v01),
      table('expose', {...v01,exposedAtSetup:byTable(12,6,0,0)}),
      table('immediate',{...v01,emptyRack:'immediate'}),
      table('finish2',{...v01,score:{finishBonus:2,survivor:1}}),
      table('lightningFail1',{...v01,failLossById:{1:1}}),
      table('allFail2',{...v01,failLoss:2}),
      table('rackAlternative',{...v01,handSize:byTable(6,6,4,4)}),
      table('v02',v02),
      table('v02At8',{...v02,victory:byTable(8)}),
      table('v02Rack5',{...v02,handSize:byTable(5)}),
      table('v02NoExpose',{...v02,exposedAtSetup:byTable(0)}),
      table('v02WaitStock',{...v02,emptyRack:'stockEmpty'}),
      table('v02Random',{...v02,laterStarter:'random'}),
    ]
    case 'bots': return [v01,v02].flatMap((r,i)=>[
      table('v0'+(i+1)+'_expert',r,'expert'),
      table('v0'+(i+1)+'_normalVsEasy',r,'normal','easy'),
      ...(['aggressive','conservative','hunter','stall'] as Bot[]).map(b=>table('v0'+(i+1)+'_'+b,r,b)),
      table('v0'+(i+1)+'_allExpert',r,'expert','expert'),
    ])
    case 'incentives': return [
      table('v01',v01),
      table('exactNormal',v01,'exactNormal'),
      table('hunter3',v01,'hunter'), table('stall3',v01,'stall'),
      table('hunter2',{...v01,score:{finishBonus:2,survivor:1}},'hunter'),
      table('stall2',{...v01,score:{finishBonus:2,survivor:1}},'stall'),
      table('allStall',v01,'stall','stall'),
      table('allAggressive',v01,'aggressive','aggressive'),
    ]
    case 'effects': return [table('v01',v01),...v01.spells.map(s=>({...table('blank'+s.id,v01),blank:s.id}))]
    default: throw new Error('套件应为 baseline / variants / bots / effects / incentives')
  }
}
const rows=[]
for (const n of ns) {
  let reference: number[]=[]
  for (const [index,sc] of scenarios().entries()) {
    const stats=counters(), seats=zeros(n), lengths: number[]=[], focalShares:number[]=[]
    const bots=Array<Bot>(n).fill(sc.other); bots[0]=sc.focal
    let inWindow=0, sumDiff=0, sumSq=0
    for (let i=0;i<games;i++) {
      const game=match(sc.rules,bots,seedOf(seed,n,i),stats,{blankForSeatZero:sc.blank})
      const share=1/game.won.length
      for (const s of game.won) seats[(s-game.first+n)%n]+=share
      const focal=game.won.includes(0)?share:0
      focalShares.push(focal); lengths.push(game.turns)
      const delta=(reference[i]??focal)-focal
      sumDiff+=delta; sumSq+=delta*delta
      if (game.turns*17.5>=900 && game.turns*17.5<=1500) inWindow++
    }
    if (!index) reference=focalShares
    lengths.sort((a,b)=>a-b)
    rows.push({n,name:sc.name,games,stats,seats,focalWins:focalShares.reduce((a,b)=>a+b,0),
      turnP10:lengths[Math.ceil(games*.10)-1],turnP90:lengths[Math.ceil(games*.90)-1],inWindow,
      refMinusFocal:sumDiff/games,pairedSE:games>1?Math.sqrt(Math.max(0,sumSq-sumDiff**2/games)/(games-1)/games):0})
    console.error(`${suite} ${sc.name} ${n}人 × ${games}，均回合 ${(stats.turns/games).toFixed(1)}`)
  }
}
const file=`${suite}-${games}-${seed}-${ns.join('')}.json`
writeFileSync(new URL(file,import.meta.url),JSON.stringify({suite,games,seed,rows},null,1)+'\n')
console.log(file)
