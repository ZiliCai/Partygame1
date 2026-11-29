import {failCost, type Rules, zeros} from './rules.js'

export type Bot = 'easy' | 'normal' | 'expert' | 'aggressive' | 'conservative' | 'hunter' | 'stall' | 'exactNormal'
export interface View {
  rules: Rules
  actor: number
  hp: number[]
  scores: number[]
  stock: number
  size: number
  // Unseen copies = total minus public set-aside, discards, opponents and private marks.
  unseen: number[]
  known: number[]
  absentMask: number  // Prior miss on an unchanged rack, cleared on any draw.
  opponents: number[][] // Visible spell IDs, actor's entry always empty.
  targetSeats: number[][] // Indexed by spell ID.
  targetSeatsForNext: number[][]
  floor: number
  optional: boolean
  blank: number // Optional experiment: a successful call by the focal seat has no effect.
}
const choose = Array.from({length:37},()=>zeros(37))
for (let m=0; m<=36; ++m) {
  choose[m][0] = choose[m][m] = 1
  for (let k=1;k<m;++k) choose[m][k]=choose[m-1][k-1]+choose[m-1][k]
}
export function mass(m: number, k: number, h: number, x: number) {
  if (x<0 || x>k || x>h || h-x>m-k) return 0
  return choose[k][x]*choose[m-k][h-x]/choose[m][h]
}
export function probabilities(v: View, exact: boolean) {
  let pool=0, slots=v.size
  for (let id=1;id<=8;id++) {
    slots-=v.known[id]
    if (!(v.absentMask & (1<<id))) pool+=v.unseen[id]
  }
  const p=zeros(9)
  for (let id=1;id<=8;id++) {
    const k=v.unseen[id]
    if (v.known[id]) p[id]=1
    else if (!k || !slots || (v.absentMask & (1<<id))) p[id]=0
    else if (pool-k<slots) p[id]=1
    else p[id]=exact ? 1-mass(pool,k,slots,0) : 1-(1-k/pool)**slots
  }
  return {p, pool, slots}
}
// Exact P(next ID also present | current ID present), conditional on the snapshot.
export function followChance(v: View, id: number, next: number, p: number[], m: number, h: number) {
  if (!p[next]) return 0
  if (next===id) {
    if (v.known[id]>=2) return 1
    const k=v.unseen[id]
    if (v.known[id]===1) return 1-mass(m,k,h,0)
    return Math.max(0,1-mass(m,k,h,0)-mass(m,k,h,1))/p[id]
  }
  if (v.known[next] || v.known[id]) return p[next]
  const neither=mass(m,v.unseen[id]+v.unseen[next],h,0)
  return Math.max(0,Math.min(1,(p[id]+p[next]-1+neither)/p[id]))
}
function minProbability(mode: Bot, life: number) {
  const base = life<=2 ? 0.80 : life<=4 ? 0.63 : 0.50
  switch (mode) {
    case 'easy': return 0.27
    case 'aggressive': return base-0.20
    case 'conservative': return Math.min(0.97,base+0.19)
    case 'stall': return 1.01
    default: return base
  }
}
export function decide(v: View, bot: Bot, rand: ()=>number): number {
  const life=v.hp[v.actor], expert=bot==='expert'
  const {p,pool,slots}=probabilities(v,expert || bot==='exactNormal')
  let best=0, bestScore=-Infinity
  const after=(v.actor+1)%v.hp.length
  for (let id=v.floor;id<=8;id++) {
    if (p[id]<=0) continue
    const spell=v.rules.spells[id-1], active=id!==v.blank
    const damage=active ? spell.damage : 0
    const heal=active ? Math.min(v.rules.maxHp-life,spell.heal) : 0
    const peek=active && spell.peek>0 && slots>(v.known[id] ? 0 : 1)
    let lethal=false, wounds=0, pressure=0, gift=0
    for (const seat of v.targetSeats[id]) {
      const hp=v.hp[seat]
      if (damage>=hp) lethal=true
      wounds+=Math.min(hp,damage)
      if (damage && hp<=2) pressure++
      // The actor sees the next rack. Could this hit leave someone within its reach?
      if (expert && damage && seat!==after && hp>damage &&
          v.opponents[after].some(other=>v.targetSeatsForNext[other].includes(seat) &&
            v.rules.spells[other-1].damage>=hp-damage && v.rules.spells[other-1].damage<hp)) gift++
    }
    const empty=v.size===1 && (v.stock===0 || v.rules.emptyRack==='immediate')
    let score: number
    if (bot==='easy') {
      const rough=v.known[id] ? 1 : v.unseen[id]/(v.unseen[id]+2)
      if (v.optional && rough<0.27) continue
      score=rough + 0.90*rand()
    } else if (expert) {
      let follow=0
      if (v.size>1) for (let j=id;j<=8;j++) follow=Math.max(follow,followChance(v,id,j,p,pool,slots))
      const loss=failCost(v.rules,id)
      const risk=loss*(life<=loss ? 4.8 : life<=3 ? 1.85 : 1.05)
      const finish=(lethal || empty) ? 2.4+0.65*v.rules.score.finishBonus+
        (v.scores[v.actor]+v.rules.score.finishBonus+v.rules.score.survivor>=v.rules.victory[v.hp.length] ? 1.4 : 0) : 0
      const reward=0.55+0.68*wounds+heal*(life<=3?1.15:0.77)+(peek?0.97:0)+
        0.72*follow+finish-(lethal||empty ? 0 : 0.53*gift)+0.15*(v.stock===0 ? 1 : 0)
      score=p[id]*reward-(1-p[id])*risk
      if (v.optional && score<0.40) continue
    } else {
      if (v.optional && (bot==='stall' || p[id]<minProbability(bot,life))) continue
      const value=1+0.16*Math.min(2,wounds)+0.18*heal+(peek?0.14:0)+0.022*(8-id)+
        (lethal ? 0.35 : 0)+(bot==='hunter' ? 1.35*pressure+(lethal?1.65:0) : 0)
      score=p[id]*value-0.12*(1-p[id])*failCost(v.rules,id)
    }
    if (score>bestScore) { bestScore=score; best=id }
  }
  if (bot==='easy' && v.optional && rand()<0.22) return 0
  if (!best && !v.optional) throw new Error('必念时没有候选符')
  return best
}
