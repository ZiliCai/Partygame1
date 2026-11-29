import assert from 'node:assert/strict'
import {decide, probabilities, type Bot, type View} from './bots.js'
import {failCost, random, seedOf, shuffle, targets, zeros, type Rules} from './rules.js'

export type Ending = 'kill' | 'self' | 'empty'
export interface Options {
  trace?: (line: string)=>void
  audit?: boolean
  blankForSeatZero?: number
}
export function counters() {
  return {
    rounds:0, turns:0, firstHit:0, firstTry:0, openingP:0, openingHit:0,
    chained:0, optionalCalls:0, stops:0, exhausted:0, exhaustTurn:0, turnsStartDry:0,
    dryFirstTurn:0, kills:0, selfs:0, empties:0, emptyWithStock:0, multiKills:0,
    peeks:0, peekOnward:0, markedHits:0, tied:0, firstDeathOne:0,
    possibleFinishStops:0, focalTurns:0, focalCalls:0,
    calls:zeros(9), hits:zeros(9), closures:zeros(9), selfBySpell:zeros(9),
    heal:zeros(9), damage:zeros(9), focalCloses:0, focalSelfs:0
  }
}
export type Stats = ReturnType<typeof counters>
export function scoreRound(hp: number[], closer: number, r: Rules) {
  return hp.map((life,i)=>(life>0?r.score.survivor:0)+(i===closer?r.score.finishBonus:0))
}
export function winners(scores: number[], hp: number[]) {
  const high=Math.max(...scores), bestHp=Math.max(...hp.filter((_,s)=>scores[s]===high))
  return scores.flatMap((score,i)=>score===high && hp[i]===bestHp ? [i] : [])
}
export function endsEmpty(r: Rules, hand: number, stock: number) {
  return hand===0 && (stock===0 || r.emptyRack==='immediate')
}
export function match(r: Rules, bots: Bot[], seed: number, stats: Stats, options: Options={}) {
  const n=bots.length, scores=zeros(n), handLimit=r.handSize[n]
  const first=Math.floor(random(seedOf(seed,1))()*n)
  let starter=first, last=first, turns=0
  const effects=r.spells, log=options.trace
  const targetMap=bots.map((_,actor)=>[[],...effects.map(s=>targets(s.target,actor,n))])
  const base=effects.flatMap(s=>Array<number>(s.count).fill(s.id))
  for (let round=1;round<=200;round++) {
    const rand=random(seedOf(seed,round,2)), peekRand=random(seedOf(seed,round,3))
    const decisions=bots.map((_,i)=>random(seedOf(seed,round,4,i)))
    if (round>1) starter=r.laterStarter==='nextAfterLast' ? (last+1)%n : Math.floor(random(seedOf(seed,round,5))()*n)
    let actor=starter, reason: Ending|undefined, closer=-1, roundTurns=0
    const stock=shuffle([...base],rand)
    const publicOut=stock.splice(0,r.exposedAtSetup[n])
    const hands=bots.map(()=>stock.splice(0,handLimit))
    const remaining=[0,...effects.map(s=>s.count)]
    for (const id of publicOut) remaining[id]--
    const privateKnown=bots.map(()=>zeros(9)), absent=zeros(n), hp=bots.map(()=>r.maxHp), discards=zeros(9)
    let exhausted=stock.length===0
    const audit=()=>{
      if (!options.audit) return
      const found=[...discards]
      for (const id of [...publicOut,...stock,...hands.flat()]) found[id]++
      assert.deepEqual(found,[0,...effects.map(s=>s.count)])
      for (let s=0;s<n;s++) {
        assert.ok(hp[s]>=0 && hp[s]<=r.maxHp && hands[s].length<=handLimit)
        for (let id=1;id<=8;id++) {
          const held=hands[s].filter(card=>card===id).length
          assert.ok(privateKnown[s][id]<=held && (!(absent[s] & (1<<id)) || held===0))
        }
      }
    }
    stats.rounds++
    log?.(`小局 ${round}，先手 P${starter+1}，公开移出 [${publicOut}]，符库 ${stock.length}。裁判视角初架 ${hands.map((h,i)=>'P'+(i+1)+'['+h+']').join(' ')}`)
    audit()
    while (!reason) {
      if (++roundTurns>2000) throw new Error('小局超出诊断上限')
      turns++; stats.turns++
      if (actor===0) stats.focalTurns++
      if (!stock.length) stats.turnsStartDry++
      const hand=hands[actor], known=privateKnown[actor]
      const unseen=[...remaining]
      const opponents=hands.map((h,i)=>i===actor ? [] : h)
      for (const rack of opponents) for (const card of rack) unseen[card]--
      for (let id=1;id<=8;id++) unseen[id]-=known[id]
      const v: View={rules:r,actor,hp,scores,stock:stock.length,size:hand.length,unseen,known,
        absentMask:absent[actor], opponents,targetSeats:targetMap[actor],targetSeatsForNext:targetMap[(actor+1)%n],
        floor:1, optional:false,blank:actor===0 ? (options.blankForSeatZero??0) : 0}
      if (roundTurns===1) stats.openingP+=Math.max(...probabilities(v,true).p)
      let calls=0
      log?.(`  回合 ${roundTurns} P${actor+1}，元气 [${hp}]，库 ${stock.length}`)
      while (true) {
        if (options.audit) {
          assert.deepEqual(v.opponents[actor],[])
          assert.equal(v.size,hand.length)
          for (let c=1;c<=8;c++) {
            const actual=[...hand,...stock].filter(id=>id===c).length-known[c]
            assert.equal(v.unseen[c],actual)
          }
        }
        const id=decide(v,bots[actor],decisions[actor])
        if (id===0) {
          assert.ok(v.optional)
          stats.stops++
          // Omniscient diagnostic only, never sent to a bot.
          if (hand.some(c=>c>=v.floor && (endsEmpty(r,hand.length-1,stock.length) ||
            (c!==v.blank && targetMap[actor][c].some(s=>hp[s]<=effects[c-1].damage))))) stats.possibleFinishStops++
          log?.('    收手')
          break
        }
        if (id<v.floor || id>8) throw new Error('违反递增限制')
        calls++; stats.calls[id]++
        if (actor===0) stats.focalCalls++
        if (calls===1) stats.firstTry++
        else { stats.optionalCalls++; if (calls===2) stats.chained++ }
        const pos=hand.indexOf(id), sp=effects[id-1]
        if (pos<0) {
          hp[actor]=Math.max(0,hp[actor]-failCost(r,id))
          absent[actor]|=1<<id
          if (!hp[actor]) {
            reason='self'; stats.selfs++; stats.selfBySpell[id]++
            if (calls===1) stats.firstDeathOne++
            if (actor===0) stats.focalSelfs++
          }
          log?.(`    念 ${id} 失败，反噬 ${failCost(r,id)}，元气 [${hp}]`)
          audit()
          break
        }
        stats.hits[id]++
        if (calls===1) {stats.firstHit++; if(roundTurns===1) stats.openingHit++}
        hand.splice(pos,1); remaining[id]--; discards[id]++
        if (known[id]) {known[id]--; stats.markedHits++} else unseen[id]--
        const dead: number[]=[]
        if (id!==v.blank) {
          for (const s of targetMap[actor][id]) {
            stats.damage[id]+=Math.min(hp[s],sp.damage)
            hp[s]=Math.max(0,hp[s]-sp.damage)
            if (!hp[s]) dead.push(s)
          }
          const restored=Math.min(r.maxHp-hp[actor],sp.heal)
          hp[actor]+=restored; stats.heal[id]+=restored
          for (let peek=0;peek<sp.peek;peek++) {
            const count=hand.length-known.reduce((a,b)=>a+b,0)
            if (!count) break
            // Draw uniformly from unmarked tiles; duplicates are exchangeable.
            let offset=Math.floor(peekRand()*count)
            const skip=[...known]
            for (const card of hand) {
              if (skip[card]) {skip[card]--; continue}
              if (offset--===0) {
                known[card]++; unseen[card]--; stats.peeks++
                if (card>=id) stats.peekOnward++
                log?.(`    私密：P${actor+1} 用天眼看到 ${card}（标记保留到打出）`)
                break
              }
            }
          }
        }
        log?.(`    念 ${id} 成功，入废符堆；元气 [${hp}]，余架 ${hand.length}，库 ${stock.length}`)
        audit()
        if (dead.length || endsEmpty(r,hand.length,stock.length)) {
          closer=actor; stats.closures[id]++
          if (actor===0) stats.focalCloses++
          if (dead.length) {
            reason='kill'; stats.kills++
            if (dead.length>1) stats.multiKills++
          } else {
            reason='empty'; stats.empties++
            if (stock.length) stats.emptyWithStock++
          }
          break
        }
        if (!hand.length) {log?.('    架空但库有符，结束回合补符'); break}
        v.size=hand.length; v.floor=id; v.optional=true
      }
      if (!reason) {
        const draw=stock.splice(Math.max(0,stock.length-(handLimit-hand.length)))
        hand.push(...draw)
        if (draw.length) absent[actor]=0
        if (!stock.length && !exhausted) {
          exhausted=true; stats.exhausted++; stats.exhaustTurn+=roundTurns
          if (roundTurns<=n) stats.dryFirstTurn++
        }
        log?.(`    回合结束，补 ${draw.length} 张，架 ${hand.length}，库 ${stock.length}`)
        actor=(actor+1)%n
        audit()
      }
    }
    last=actor
    const gains=scoreRound(hp,closer,r)
    gains.forEach((g,i)=>scores[i]+=g)
    log?.(`  ${{self:'反噬倒下',kill:'致命一击',empty:'空架'}[reason]}，收官 ${closer<0?'无':'P'+(closer+1)}，加分 [${gains}]，累计 [${scores}]`)
    if (Math.max(...scores)>=r.victory[n]) {
      const won=winners(scores,hp)
      if (won.length>1) stats.tied++
      log?.(`整局结束：胜者 ${won.map(s=>'P'+(s+1)).join('、')}，共 ${round} 小局、${turns} 回合`)
      return {won,first,turns,round}
    }
  }
  throw new Error('整局超出诊断上限')
}
