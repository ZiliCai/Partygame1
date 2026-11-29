// Matched normal-bot experiment: first-market opportunity and first public landmark.
// Seed is mixed before each new game. Split RNG streams keep dice independent of market draws.
import {valleyEngine as engine} from './model/engine.js';
import type {RoomSeat} from '../../packages/shared/src/types/common.js';
import {writeFileSync} from 'node:fs';

function random(seed:number) {
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let x = Math.imul(seed ^ seed >>> 15, seed | 1);
    x ^= x + Math.imul(x ^ x >>> 7, x | 61);
    return ((x ^ x >>> 14) >>> 0) / 4294967296;
  };
}
const n=Number(process.argv[2]), games=Number(process.argv[3]??2016);
if (![2,3,4].includes(n)) throw Error('Specify player count');
const variant=process.env.VALLEY_VARIANT??'base';
const seats:RoomSeat[]=Array.from({length:n},(_,i)=>({seatIndex:i,userId:String(i),nickname:String(i),avatarId:'fox',isBot:true,isHost:i===0,ready:true,connected:true}));
const seatWins=Array(n).fill(0), firstLandmark=Array(n).fill(0);
const opens=Array.from({length:n},()=>({coreLeft:0,coreBought:0,openingCoins:0,noAffordableBuilding:0}));
const split=Array.from({length:4},()=>({games:0,firstWins:0})); // neither / just rice / just ranch / both
let stalled=0;
let firstStall: unknown = null;
let firstBuyerWins=0, firstThenOtherWins=0, rounds=0;
for(let i=0;i<games;i++){
  const mix=random((i+1)*101035 + n*397 + 15649);
  const board=random(Math.floor(mix()*2**32)), dice=random(Math.floor(mix()*2**32)), policy=random(Math.floor(mix()*2**32));
  const s=engine.createInitialState(seats,engine.getDefaultConfig(),board);
  const subset=Number(s.market.some(x=>x.kind==='rice'))+2*Number(s.market.some(x=>x.kind==='ranch'));
  const played=Array(n).fill(false);
  let claimant=-1, count=0;
  while(s.phase!=='finished') {
    const idx=s.currentTurnIdx, pos=(idx-s.startTurnIdx+n)%n;
    const action=engine.chooseBotAction(s,idx,policy,'normal')!;
    if(s.phase==='build'){
      if(!played[pos]){
        const core=(k:string)=>k==='rice'||k==='ranch';
        const legal=engine.getLegalActions(s,idx);
        opens[pos].coreLeft+=Number(legal.some(a=>a.type==='buy'&&core(a.kind)));
        opens[pos].coreBought+=Number(action.type==='buy'&&core(action.kind));
        opens[pos].noAffordableBuilding+=Number(!legal.some(a=>a.type==='buy'));
        opens[pos].openingCoins+=s.players[idx].coins;
        played[pos]=true;
      }
      if(action.type==='landmark' && claimant<0){claimant=pos;firstLandmark[pos]++;}
      count++;
    }
    engine.applyAction(s,idx,action,dice);
    if(count>=n*200) break;
  }
  if(s.winnerSeatIndex===null) {
    if(claimant>=0) firstLandmark[claimant]--;
    stalled++;
    firstStall ??= {index:i,turns:count,players:s.players.map(p=>({fame:p.fame,coins:p.coins,buildings:p.buildings}))};
    continue;
  }
  const winner=(s.winnerSeatIndex!-s.startTurnIdx+n)%n;
  seatWins[winner]++;
  firstBuyerWins+=Number(winner===claimant);
  firstThenOtherWins+=Number(winner===0&&claimant!==0);
  rounds+=count/n;
  split[subset].games++; split[subset].firstWins+=Number(winner===0);
}
const result={n,games,completed:games-stalled,stalled,firstStall,variant,seatWins,firstLandmark,firstBuyerWins,firstThenOtherWins,opens,split,turnEquivalents:rounds};
writeFileSync(new URL('./results/'+variant+'-initiative-'+n+'.json',import.meta.url),JSON.stringify(result)+'\n');
console.log(variant,n,seatWins.map(x=>(100*x/(games-stalled)).toFixed(1)).join('/'));
