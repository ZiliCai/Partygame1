import fs from 'node:fs';
import { ALL_PATRONS, CARD_BY_ID, GEM_COLORS, TOKEN_COLORS, gemSupplyFor } from '../../../packages/shared/src/games/gems/data.ts';
import { bonusesOf, gemsEngine, paymentFor, tokenTotal } from '../../../packages/shared/src/games/gems/engine.ts';
import type { CardTier, GemCard, GemColor, GemsAction, GemsState } from '../../../packages/shared/src/games/gems/types.ts';
import type { RoomSeat } from '../../../packages/shared/src/types/common.ts';
import { fileURLToPath } from 'node:url';

const outputDir = fileURLToPath(new URL('.', import.meta.url));
const tiers = [1, 2, 3] as const;
const nGames = Number(process.argv[2] ?? 512);
const variant = process.argv[3] ?? 'baseline';
const namespaceSeed = 0x29c34a57;
const gameCap = 600;

function rand(seed: number) {
  let x = seed >>> 0;
  return () => {
    x += 0x6d2b79f5;
    let z = Math.imul(x ^ (x >>> 15), 1 | x);
    z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z;
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
}

function makeSeats(n: number): RoomSeat[] {
  return Array.from({length:n}, (_, seatIndex) => ({
    seatIndex, userId: 'u'+seatIndex, nickname: 'S'+seatIndex, avatarId:'fox',
    isBot:true, isHost:seatIndex===0, ready:true, connected:true
  }));
}

type Counter = Record<string, number>;
function add(c: Counter, k: string, n = 1) { c[k] = (c[k] ?? 0) + n; }
function tally(to: Counter, from: Counter) { for (const [k, v] of Object.entries(from)) add(to, k, v); }
function family(id: string) { return id.replace(/-[a-z]+-/, '-'); }
function seen(c: Counter, card: GemCard) { add(c, 'seen'+family(card.id)); }
function canBuildFromReserve(s: GemsState, id: string) { return s.players[s.currentTurnIdx].reserved.some(r => r.id===id); }

function patchState(s: GemsState) {
  if (variant === 'patron43') {
    const reduce: Record<string, GemColor> = {p1:'ruby',p2:'sapphire',p3:'amethyst'};
    s.patrons = s.patrons.map(p => reduce[p.id]
      ? {...p, requires:{...p.requires, [reduce[p.id]]:3}} : p);
  }
  if (variant !== 'threecost' && variant !== 'peak6') return;
  function tweak(card: GemCard | null) {
    if (!card) return card;
    const shouldTweak = variant === 'threecost' ? family(card.id)==='t3-0' : family(card.id)!=='t3-0';
    if (!shouldTweak) return card;
    const newCost = { ...card.cost };
    const initial = variant === 'threecost' ? 5 : 7;
    for (const color of GEM_COLORS) if (newCost[color] === initial) newCost[color] = initial-1;
    return { ...card, cost: newCost };
  }
  s.market[3] = s.market[3].map(tweak);
  s.decks[3] = s.decks[3].map(card=>tweak(card)!);
}

// Challenging policy: a single change to the original action, used only in the mixed matches.
// Reserve a visible scoring card if the gold makes it immediately affordable, no equally
// valuable scoring build already exists, and this adds at least two points. The reserve
// remains shielded through the table; the next action again uses normal bot decision rules.
function goldBridge(s: GemsState, legal: GemsAction[], def: GemsAction): GemsAction {
  const p = s.players[s.currentTurnIdx];
  if (s.phase!=='action' || s.bank.gold===0 || p.reserved.length>=3 || tokenTotal(p.tokens)>=10) return def;
  const buildPts = Math.max(0, ...legal.filter(a=>a.type==='build').map(a=>CARD_BY_ID[a.cardId].points));
  const minPts = Math.max(2, 2*buildPts + 1);
  let best: GemCard | undefined;
  for (const tier of tiers) for (const card of s.market[tier]) {
    if (!card || card.points < minPts || (best && card.points<=best.points)) continue;
    if (paymentFor(p, card).goldNeeded === p.tokens.gold+1) best=card;
  }
  return best ? {type:'reserve', cardId:best.id} : def;
}

// A second challenger changes only token collection. It reuses the stock rules for
// buying, reserving and discarding. Cost estimates distinguish concentrated/missing
// colors and reward an accessible workshop while the engine is small.
function collectForReachableCard(s: GemsState, legal: GemsAction[], def: GemsAction): GemsAction {
  if(def.type!=='take') return def;
  const p=s.players[s.currentTurnIdx], bonus=bonusesOf(p);
  const opts=[...tiers.flatMap(t=>s.market[t].filter((x):x is GemCard=>!!x)),
    ...p.reserved.filter((x):x is GemCard=>!('hidden' in x))];
  let goal: GemCard | undefined, bestValue=-Infinity;
  for(const card of opts) {
    const need=GEM_COLORS.map(k=>Math.max(0,(card.cost[k]??0)-bonus[k]-p.tokens[k]));
    const gold=p.tokens.gold;
    const sum=need.reduce((a,b)=>a+b,0);
    const unavailable=need.reduce((v,q,i)=>v+Math.max(0,q-s.bank[GEM_COLORS[i]]),0);
    const raw=GEM_COLORS.reduce((v,k)=>v+Math.max(0,(card.cost[k]??0)-bonus[k]),0);
    let time=0;
    while(time<12) {
      const colorGap=need.reduce((v,q,i)=>{
        const bank=s.bank[GEM_COLORS[i]], doubles=Math.max(0,Math.floor((bank-2)/2));
        return v+Math.max(0,q-time-Math.min(time,doubles));
      },0);
      if(sum-gold<=3*time && colorGap<=gold)break;
      time++;
    }
    time+=Math.max(0,unavailable-gold)*2 + Math.max(0,raw-10)*2;
    const patronHelp=s.patrons.filter(pat=>(pat.requires[card.bonus]??0)>bonus[card.bonus]).length;
    const value=(card.points*3+1+patronHelp+(p.built.length<8?4:0))/(1+time);
    if(value>bestValue) {bestValue=value;goal=card;}
  }
  if(!goal) return def;
  const held=tokenTotal(p.tokens);
  let best=def, score=-Infinity;
  for(const a of legal) if(a.type==='take') {
    const needs=GEM_COLORS.map(k=>Math.max(0,(goal!.cost[k]??0)-bonus[k]-p.tokens[k]));
    let useful=0;
    for(const k of a.colors) {
      const i=GEM_COLORS.indexOf(k);
      if(needs[i]>0) { useful++; needs[i]--; }
    }
    const worth=3*useful+0.3*a.colors.length-2.5*Math.max(0,held+a.colors.length-10)
      + (a.colors.join()===def.colors.join()?0.01:0);
    if(worth>score) {score=worth;best=a;}
  }
  return best;
}

function run(n: number, targetScore: 12|15|18, index: number, challengerSeat?: number) {
  // Disjoint seeds across player counts and game index. Sharing setup and bot streams across
  // targets gives paired target comparisons; each table cell still has distinct random games.
  const seed = (namespaceSeed ^ Math.imul(index+1, 0x85ebca6b) ^ Math.imul(n, 0xc2b2ae35)) >>> 0;
  const setup = rand(seed);
  const bot = rand(seed ^ 0x7feb352d);
  const opener = rand(seed ^ 0xa5a5fa87);
  let s = gemsEngine.createInitialState(makeSeats(n), {targetScore}, setup);
  patchState(s);
  const c:Counter = {};
  const patronsInGame = s.patrons.map(p=>p.id);
  for (const id of patronsInGame) add(c,'on'+id);
  for (const t of tiers) for (const card of s.market[t]) if (card) seen(c,card);
  const supply = gemSupplyFor(n);
  let idleTurns = 0, maxIdleTurns = 0, err = '';
  let firstTrigger = -1;
  while (s.phase!=='finished' && s.turnCount-1 < gameCap*n) {
    const seat = gemsEngine.getCurrentTurnSeat(s)!;
    const legal = gemsEngine.getLegalActions(s,seat);
    if (!legal.length) {err='empty legal set';break;}
    const raw = gemsEngine.chooseBotAction(s,seat,bot);
    if (!raw) {err='bot returned null';break;}
    let a = seat!==challengerSeat ? raw : variant==='reach' ? collectForReachableCard(s,legal,raw) : goldBridge(s,legal,raw);
    if (variant==='opening' && s.phase==='action' && s.turnCount<=n) {
      const alternatives=legal.filter(x=>x.type==='take');
      if(alternatives.length) a=alternatives[Math.floor(opener()*alternatives.length)];
    }
    if (a.type==='take' && raw.type==='take' && a.colors.join()!==raw.colors.join()) add(c,'takeOverrides');
    if (a!==raw && a.type==='reserve' && (raw.type!=='reserve' || raw.cardId!==a.cardId)) add(c,'bridgeOverrides');
    const main = s.phase==='action';
    const p = s.players[seat];
    if (main) {
      add(c,'turns');
      add(c,'zeroGoldAtStart',Number(s.bank.gold===0));
      add(c,'zeroColorSlots',GEM_COLORS.filter(color=>!s.bank[color]).length);
      add(c,'doubleColorSlots',GEM_COLORS.filter(color=>s.bank[color]>=4).length);
      add(c,'capAtStart',Number(tokenTotal(p.tokens)===10));
      add(c,'freeSlots',3-p.reserved.length);
      for (const action of legal) if (action.type==='build') add(c, 'aff'+family(action.cardId));
      idleTurns = a.type==='build' ? 0 : idleTurns+1;
      maxIdleTurns = Math.max(idleTurns,maxIdleTurns);
    }
    add(c,'action'+a.type);
    if (a.type==='take') {
      for (const color of a.colors) add(c,'take'+color);
      if (a.colors.length===2 && a.colors[0]===a.colors[1]) add(c,'doubleTakes');
    }
    if (a.type==='discard') add(c,'drop'+a.color);
    let slot:[CardTier,number]|undefined;
    if (a.type==='build' || a.type==='reserve') {
      const tier=CARD_BY_ID[a.cardId].tier;
      const marketIndex=s.market[tier].findIndex(card=>card?.id===a.cardId);
      if(marketIndex!==-1) slot=[tier,marketIndex];
    }
    if (a.type==='build') {
      const card = (slot ? s.market[slot[0]][slot[1]] : p.reserved.find(r=>r.id===a.cardId)) as GemCard;
      const {pay}=paymentFor(p,card);
      const fam=family(card.id);
      add(c,'buy'+fam);add(c,'tier'+card.tier);add(c,'bonus'+card.bonus);add(c,'price'+fam,tokenTotal(pay));
      add(c,'points'+card.tier,card.points);
      for(const color of TOKEN_COLORS)add(c,'pay'+color,pay[color]);
      add(c,'goldBuy',Number(pay.gold>0));
      add(c,'reservedBuy',Number(canBuildFromReserve(s,card.id)));
      add(c,'freeBuy',Number(tokenTotal(pay)===0));
    }
    if (a.type==='reserve' || a.type==='reserveDeck') {
      add(c,'goldEarned',Number(s.bank.gold>0));
      if(a.type==='reserve')add(c,'reservetier'+CARD_BY_ID[a.cardId].tier);
    }
    const beforeFinal = s.finalRound;
    s = gemsEngine.applyAction(s,seat,a,bot).state;
    if (slot) {const next=s.market[slot[0]][slot[1]];if(next)seen(c,next);}
    if (a.type==='reserveDeck') seen(c,CARD_BY_ID[s.lastMove!.cardId!]);
    if (main && s.phase==='discard') add(c,'overflowTurns');
    if (s.lastMove?.patronId) add(c,'visit'+s.lastMove.patronId);
    if (!beforeFinal && s.finalRound) firstTrigger=seat;
    for (const color of TOKEN_COLORS) {
      const expected=color==='gold'?5:supply;
      if(s.bank[color]+s.players.reduce((v,p)=>v+p.tokens[color],0)!==expected)throw Error('token conservation');
    }
  }
  if (s.phase!=='finished') return { seed, err:err||'turn cap', c, maxIdleTurns, turns:s.turnCount-1 };
  const {participants} = gemsEngine.extractMatchResult(s);
  const winner = participants[0].seatIndex;
  if(s.turnCount-1!==c.turns || c.turns%n!==0 || participants[0].score<targetScore)throw Error('terminal inconsistency');
  const visits = s.players.reduce((v,p)=>v+p.patrons.length,0);
  if(visits!==ALL_PATRONS.reduce((v,p)=>v+(c['visit'+p.id]??0),0))throw Error('patron ledger');
  add(c,'patronVisits',visits);
  add(c,'patronGames',Number(visits>0));
  add(c,'winnerScore',participants[0].score);
  add(c,'sumScore',s.players.reduce((v,p)=>v+p.points,0));
  add(c,'win'+winner);
  add(c,'firstTrigger'+firstTrigger);
  add(c,'triggerLost',Number(firstTrigger!==winner));
  const scoreTied=s.players.filter(p=>p.points===participants[0].score);
  const minBuilt = Math.min(...scoreTied.map(p=>p.built.length));
  const indistinguishable=scoreTied.filter(p=>p.built.length===minBuilt);
  add(c,'topScoreTie',Number(scoreTied.length>1));
  add(c,'seatTie',Number(indistinguishable.length>1));
  for (const p of indistinguishable) add(c,'splitWin'+p.seatIndex,1/indistinguishable.length);
  add(c,'emptyT1Market',Number(s.market[1].every(card=>!card)));
  add(c,'depletedT1Deck',Number(s.decks[1].length===0));
  add(c,'emptyT2Market',Number(s.market[2].every(card=>!card)));
  add(c,'winnerPatrons',s.players[winner].patrons.length);
  for (const tier of tiers) add(c,'winnerTier'+tier,s.players[winner].built.filter(card=>card.tier===tier).length);
  add(c,'unusedReserve',s.players.reduce((v,p)=>v+p.reserved.length,0));
  add(c,'unusedGold',s.players.reduce((v,p)=>v+p.tokens.gold,0));
  if(challengerSeat!==undefined)add(c,'challengerWon',Number(challengerSeat===winner));
  return {seed, c, maxIdleTurns, turns:c.turns, err:''};
}

const cells = [];
const mixed = variant==='bridge' || variant==='reach';
for (const n of (mixed ? [2] : variant==='opening' ? [4] : [2,3,4])) {
  for(const score of (variant==='baseline' ? [12,15,18] : [15]) as Array<12|15|18>) {
    const totals:Counter={};
    const failures:unknown[]=[];
    const rounds:number[]=[];
    const pairWins:number[]=[];
    let maxIdle = 0;
    for(let i=0;i<nGames;i++) {
      const positions = mixed ? [0,1] : [undefined];
      let pairedWins=0, complete=true;
      for (const seat of positions) {
        const result=run(n,score,i,seat);
        if(result.err) { failures.push({seed:result.seed,seat,reason:result.err,turns:result.turns,maxIdle:result.maxIdleTurns});complete=false;continue; }
        tally(totals,result.c);
        maxIdle = Math.max(maxIdle,result.maxIdleTurns);
        rounds.push(result.turns/n);
        pairedWins+=result.c.challengerWon??0;
      }
      if(mixed && complete)pairWins.push(pairedWins);
    }
    cells.push({n,score,trials:nGames*(mixed?2:1),finished:rounds.length,rounds,maxIdle,failures,totals,pairWins});
    console.log(variant,n,score,'finished',rounds.length,'failures',failures.length);
    fs.writeFileSync(outputDir+variant+'.json',JSON.stringify({namespaceSeed,nGames,gameCap,variant,cells},null,2));
  }
}
