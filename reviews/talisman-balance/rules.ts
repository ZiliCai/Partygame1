import { readFileSync } from 'node:fs'

export type PerTable = Record<number, number>
export type Target = 'none' | 'allOthers' | 'neighbors' | 'previous' | 'next'
export interface Spell {
  id: number
  name: string
  count: number
  target: Target
  damage: number
  heal: number
  peek: number
}
export interface Rules {
  version: string
  spells: Spell[]
  maxHp: number
  handSize: PerTable
  exposedAtSetup: PerTable
  failLoss: number
  failLossById: Record<number, number>
  score: { finishBonus: number, survivor: number }
  victory: PerTable
  emptyRack: 'stockEmpty' | 'immediate'
  laterStarter: 'random' | 'nextAfterLast'
}
export const byTable = (a: number, b = a, c = b, d = c): PerTable => ({2:a, 3:b, 4:c, 5:d})
const spell = (id: number, name: string, target: Target = 'none', damage = 0, heal = 0, peek = 0): Spell =>
  ({id, name, count: id, target, damage, heal, peek})
export const v01: Rules = {
  version: '0.1', maxHp: 6, handSize: byTable(5), exposedAtSetup: byTable(0),
  failLoss: 1, failLossById: {1:2}, score: {finishBonus:3, survivor:1}, victory: byTable(8),
  emptyRack: 'stockEmpty', laterStarter: 'random',
  spells: [spell(1,'雷霆符','allOthers',2), spell(2,'摄魂符','allOthers',1,1), spell(3,'回春符','none',0,2),
    spell(4,'天眼符','none',0,0,1), spell(5,'风雷符','neighbors',1), spell(6,'寒冰符','previous',1),
    spell(7,'烈火符','next',1), spell(8,'清心符','none',0,1)]
}
export const v02: Rules = JSON.parse(readFileSync(new URL('./v02.json', import.meta.url),'utf8'))
export const failCost = (r: Rules, id: number) => r.failLossById[id] ?? r.failLoss
export function targets(target: Target, actor: number, n: number): number[] {
  const previous = (actor+n-1)%n, next = (actor+1)%n
  switch (target) {
    case 'none': return []
    case 'previous': return [previous]
    case 'next': return [next]
    case 'neighbors': return previous === next ? [next] : [previous,next]
    case 'allOthers': return Array.from({length:n}, (_,i)=>i).filter(i=>i!==actor)
  }
}
// Separate seeds for each match, round and purpose so paired comparisons reuse the same deals.
export function seedOf(...parts: number[]) {
  let h = 0x811c9dc5
  for (const x of parts) {
    h = Math.imul(h ^ x, 0x01000193)
    h ^= h >>> 16
    h = Math.imul(h, 0x85ebca6b)
  }
  return (h ^ (h >>> 13)) >>> 0
}
export function random(seed: number) {
  let h = seed >>> 0
  return () => {
    h = (h + 0x6d2b79f5) >>> 0
    let t = Math.imul(h ^ h >>> 15, 1 | h)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}
export function shuffle<T>(items: T[], rand: () => number) {
  for (let i=items.length-1; i>0; --i) {
    const j = Math.floor(rand()*(i+1))
    ;[items[i],items[j]] = [items[j],items[i]]
  }
  return items
}
export const zeros = (n: number) => Array<number>(n).fill(0)
