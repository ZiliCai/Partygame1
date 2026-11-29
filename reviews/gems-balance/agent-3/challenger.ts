import { GEM_COLORS } from '../../../packages/shared/src/games/gems/data.ts';
import { bonusesOf, isHiddenCard, paymentFor, tokenTotal } from '../../../packages/shared/src/games/gems/engine.ts';
import type { GemCard, GemColor, GemCounts, GemsAction, GemsState, TokenCounts } from '../../../packages/shared/src/games/gems/types.ts';

function expectedPrep(card: GemCard, bonus: GemCounts, tokens: TokenCounts, bank: TokenCounts, freeSlots: number) {
  const missing = GEM_COLORS.map(c => Math.max(0, (card.cost[c] ?? 0) - bonus[c] - tokens[c]));
  const amount = GEM_COLORS.reduce((sum,c)=>sum+Math.max(0,(card.cost[c] ?? 0)-bonus[c]),0);
  // Every simulation of a reserve buys one future wildcard at the cost of one action.
  let best=Infinity;
  for(let extra=0;extra<=Math.min(bank.gold,freeSlots);extra++) {
    const rest=[...missing];
    for(let gold=0;gold<tokens.gold+extra;gold++) {
      let bestColor=0, largest=-1;
      for(let i=0;i<rest.length;i++) {
        const priority=10*Math.max(0,rest[i]-bank[GEM_COLORS[i]])+rest[i];
        if(priority>largest) {bestColor=i;largest=priority;}
      }
      if(rest[bestColor]===0) break;
      rest[bestColor]--;
    }
    const shortage=rest.reduce((v,r,i)=>v+Math.max(0,r-bank[GEM_COLORS[i]]),0);
    const turns = Math.max(
      Math.ceil(rest.reduce((v,r)=>v+r,0)/3),
      ...rest.map((r,i) => r-Math.min(Math.floor(r/2),Math.max(0,Math.floor((bank[GEM_COLORS[i]]-2)/2)))) );
    best=Math.min(best,extra+turns+shortage*2);
  }
  return best+Math.max(0,amount-10)*2;
}
export function challenge(s:GemsState, legal:GemsAction[], rng:()=>number): GemsAction {
  const p=s.players[s.currentTurnIdx];
  const bonus=bonusesOf(p), slots=3-p.reserved.length;
  const cards:GemCard[]=[...s.market[1],...s.market[2],...s.market[3]].filter((c):c is GemCard=>!!c);
  for(const c of p.reserved) if(!isHiddenCard(c)) cards.push(c);
  let goal=cards[0], best=-Infinity;
  for(const c of cards) {
    const prep=expectedPrep(c,bonus,p.tokens,s.bank,slots);
    const nearPatron=s.patrons.some(g=>GEM_COLORS.every(color=>bonus[color]+Number(c.bonus===color)>=(g.requires[color]??0)));
    const utility=c.points+0.8/(1+bonus[c.bonus]*0.45)+(nearPatron?3:0)+(p.points+c.points>=s.config.targetScore?3:0);
    const value=utility/(prep+1)+rng()*0.00001;
    if(value>best) {best=value;goal=c;}
  }
  if(!goal)return legal[0];
  if(s.phase==='discard') {
    const candidates=legal.filter(a=>a.type==='discard');
    const excess=(color:keyof TokenCounts)=>color==='gold'?-100:p.tokens[color]-Math.max(0,(goal.cost[color]??0)-bonus[color]);
    return candidates.sort((a,b)=>excess(b.color)-excess(a.color))[0];
  }
  if(paymentFor(p,goal).affordable) return {type:'build',cardId:goal.id};
  let bestAction=legal[0];
  best=-Infinity;
  const owned=new Set(p.reserved.map(c=>c.id));
  for(const a of legal) {
    if(a.type!=='take'&&a.type!=='reserve') continue;
    const tokens={...p.tokens}, bank={...s.bank};
    let near=0, free=slots, tie=0;
    if(a.type==='take') {
      for(const c of a.colors){if(tokens[c]+bonus[c]<(goal.cost[c]??0)) near++; tokens[c]++;bank[c]--;}
      tie=near*.08+a.colors.length*.03-Math.max(0,tokenTotal(tokens)-10)*.09;
    } else {
      if(bank.gold===0)continue;
      tokens.gold++; bank.gold--;free--;
      if(a.cardId===goal.id)tie+=.2;
      else if(!owned.has(goal.id)) tie-=.15;
      tie+=((cards.find(c=>c.id===a.cardId)?.points??0)*.008)-.15;
    }
    const score=-expectedPrep(goal,bonus,tokens,bank,free)+tie+rng()*.02;
    if(score>best){best=score;bestAction=a;}
  }
  return bestAction;
}
