import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { RoomSeat } from '../../../packages/shared/src/types/common.js';
import { ALL_CARDS, ALL_PATRONS, GEM_COLORS, TOKEN_COLORS, gemSupplyFor } from '../../../packages/shared/src/games/gems/data.js';
import { bonusesOf, gemsEngine, isHiddenCard, tokenTotal } from '../../../packages/shared/src/games/gems/engine.js';
import type { CardTier, GemCard, GemCounts, GemsAction, GemsConfig, GemsState, GemPatron } from '../../../packages/shared/src/games/gems/types.js';

const dir = fileURLToPath(new URL('./', import.meta.url));
const tiers = [1, 2, 3] as const;
const variant = process.argv[2] ?? 'baseline';
const games = Number(process.argv[3] ?? 600);
const targets = (process.argv[4] ?? '12,15,18').split(',').map(Number) as GemsConfig['targetScore'][];
const people = (process.argv[5] ?? '2,3,4').split(',').map(Number);
const maxRounds = Number(process.argv[6] ?? 300);
const zeros = (size: number) => Array.from({length: size}, () => 0);
const pattern = (id: string) => id.split('-')[0] + '-' + id.split('-')[2];
const keys = tiers.flatMap(t => ALL_CARDS[t].filter(c => c.bonus === 'ruby').map(c => pattern(c.id)));
const keyIndex = new Map(keys.map((k, i) => [k, i]));
function rngFrom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let n = Math.imul(state ^ (state >>> 15), state | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}
function makeSeats(n: number): RoomSeat[] {
  return Array.from({length: n}, (_, i) => ({seatIndex: i, userId: 'bot'+i, nickname: '机'+i, avatarId: 'fox', isBot:true,isHost:i===0,ready:true,connected:true}));
}
function stats(n: number) {
  return {n, attempted:0, finished:0, noLegal:0, passExamples:[] as object[], censored:[] as object[], wins:zeros(n), points:zeros(n), scoreWinners:0, drawsOnPoints:0, seatTiebreak:0, fractionalWins:zeros(n),
    rounds:[] as number[], main:0, take:0, doubleTake:0, reserve:0, blind:0, pass:0, overflow:0, discards:zeros(6), receivedGold:0, paidGold:0, builtFromReserve:0,
    legalReservesFreeOfGold:0, goldEmptyAtStart:0, scarcity:zeros(6), takeColors:zeros(5), payColors:zeros(5), bonusColors:zeros(5), built:zeros(3), pointsByTier:zeros(3), 
    exposed:zeros(keys.length), purchased:zeros(keys.length), eligible:zeros(keys.length), cardOffers:zeros(keys.length), spentTokens:zeros(keys.length), marketEmpty:zeros(3), deckEmpty:zeros(3), goldHeldBySeat:zeros(n), cardsBySeat:zeros(n), bySeatTier:zeros(n*3), bySeatGuests:zeros(n), bySeatGold:zeros(n), bySeatReserves:zeros(n), bySeatTake:zeros(n), bySeatZeroCards:zeros(n),
    visits:zeros(10), patronOffers:zeros(10), gamesWithVisit:0, longestPlateau:0, modes:[] as number[][]};
}
type Stats = ReturnType<typeof stats>;
function vary(s: GemsState, seed: number) {
  const rule = ['peak6','wide4','peakengine','cyclic43'].find(v=>variant===v || variant.startsWith(v+'-')) ?? (variant === 'racer-all' ? 'baseline' : variant);
  if (rule === 'bank8') {
    for(const c of GEM_COLORS) s.bank[c] = 8;
    return;
  }
  if ((rule === 'baseline' || rule === 'paired') || rule.startsWith('challenger-')) return;
  if (['guests','guests-cyclic','cyclic43'].includes(rule)) {
    const extra: GemPatron[] = [
      {...ALL_PATRONS[0], id:'p9', name:'测试客9', requires:{amber:4,jade:4}},
      {...ALL_PATRONS[0], id:'p10', name:'测试客10', requires:{sapphire:4,amethyst:4}},
    ];
    const patrons = ALL_PATRONS.map(p => {
      if (rule === 'guests') return p;
      if (p.id==='p6') return {...p, requires:{jade:3,sapphire:3,amethyst:3}};
      if (p.id==='p7') return {...p, requires:{amethyst:3,ruby:3,amber:3}};
      return p;
    });
    const rng = rngFrom(seed);
    for (const cards of Object.values(ALL_CARDS)) for(let j=1;j<cards.length;j++) rng();
    for (let i = patrons.length-1; i > 0; i--) {
      const j = Math.floor(rng()*(i+1));
      [patrons[i], patrons[j]] = [patrons[j], patrons[i]];
    }
    for (const p of extra) patrons.splice(Math.floor(rng()*(patrons.length+1)),0,p);
    s.patrons = patrons.slice(0,s.players.length+1).map(p => {
      if (rule!=='cyclic43') return p;
      const start:Record<string, number>={p1:0,p9:1,p2:2,p10:3,p3:4};
      if (!(p.id in start)) return p;
      const j=start[p.id];
      return {...p, requires:{[GEM_COLORS[j]]:4, [GEM_COLORS[(j+1)%5]]:3}};
    });
    return;
  }
  if (!['spread11','spread10','peak6','tier2mix','peakengine','wide4'].includes(rule)) throw new Error('unknown rule');
  function change(card: GemCard): GemCard {
    const idx = GEM_COLORS.indexOf(card.bonus);
    const cost: Partial<GemCounts> = {};
    const k = pattern(card.id);
    let amounts: [number, number][];
    if (rule === 'wide4' && k === 't3-0') return {...card, points:4};
    if (rule === 'peakengine' && k === 't3-1') amounts=[[4,6],[0,3],[2,2]];
    else if (rule === 'peakengine' && k === 't3-2') amounts=[[4,6],[0,4],[2,2]];
    else if (rule === 'peak6' && k === 't3-1') amounts = [[4,6]];
    else if (rule === 'peak6' && k === 't3-2') amounts = [[0,3],[4,6]];
    else if (rule === 'tier2mix' && k === 't2-1') amounts = [[0,2],[3,2],[4,2]];
    else if (rule === 'tier2mix' && k === 't2-3') amounts = [[1,3],[2,2],[4,1]];
    else if (rule.startsWith('spread') && k === 't3-0') amounts = [[1,2],[2,rule === 'spread11'?3:2],[3,4],[4,2]];
    else return card;
    for (const [offset, v] of amounts) cost[GEM_COLORS[(idx+offset)%5]] = v;
    return {...card, cost};
  }
  for (const tier of tiers) {
    s.market[tier] = s.market[tier].map(c => c && change(c));
    s.decks[tier] = s.decks[tier].map(change);
  }
}
function add(to: number[], from: number[]) {
  from.forEach((v, i) => to[i] += v);
}
function bump(target: number[], id: string, by = 1) {
  target[keyIndex.get(pattern(id))!] += by;
}
// A contrasting point-focused heuristic. It reads only public cards plus its own reserves.
function chooseRacer(s: GemsState, legal: GemsAction[], rng: () => number): GemsAction {
  const p = s.players[s.currentTurnIdx];
  const discounts = bonusesOf(p);
  const visible = [...tiers.flatMap(t => s.market[t].filter((c): c is GemCard => !!c)),
    ...p.reserved.filter((r): r is GemCard => !isHiddenCard(r))];
  const held = tokenTotal(p.tokens);
  function project(card: GemCard) {
    const deficit = GEM_COLORS.map(c => Math.max(0,(card.cost[c]??0)-discounts[c]-p.tokens[c]));
    const remain = [...deficit];
    for(let g=0;g<p.tokens.gold;g++) {
      const priority = remain.map((v,i) => v>0 ? 5*Math.max(0,v-s.bank[GEM_COLORS[i]])+v : -1);
      const j = priority.indexOf(Math.max(...priority));
      if(remain[j]===0) break;
      remain[j]--;
    }
    let bankMissing=0, colorTurns=0, totalTokens=0;
    for(let j=0;j<5;j++) {
      const bank=s.bank[GEM_COLORS[j]];
      const available=Math.min(bank,remain[j]);
      const doubles=Math.min(Math.floor(available/2),Math.max(0,Math.floor((bank-2)/2)));
      bankMissing+=remain[j]-available;
      colorTurns=Math.max(colorTurns,available-doubles);
      totalTokens+=available;
    }
    const canReserve=Math.min(3-p.reserved.length,s.bank.gold);
    const totalNeed=GEM_COLORS.reduce((n,c)=>n+Math.max(0,(card.cost[c]??0)-discounts[c]),0);
    const turns=1+Math.max(colorTurns,Math.ceil(totalTokens/3))+bankMissing+Math.max(0,bankMissing-canReserve)*2+Math.max(0,totalNeed-10)*3;
    const before=Math.min(12,...s.patrons.map(g=>GEM_COLORS.reduce((n,c)=>n+Math.max(0,(g.requires[c]??0)-discounts[c]),0)));
    const after=Math.min(12,...s.patrons.map(g=>GEM_COLORS.reduce((n,c)=>n+Math.max(0,(g.requires[c]??0)-discounts[c]-Number(c===card.bonus)),0)));
    const instantGuest=before===1 && after===0 ? 3 : 0;
    const closing=p.points+card.points+instantGuest>=s.config.targetScore ? 3 : 0;
    const engineValue=(p.built.length<7?1.4:0.5)/(1+0.4*discounts[card.bonus]);
    const gain=card.points+instantGuest+closing+engineValue+Math.max(0,before-after)*(0.3+0.9/Math.max(1,after));
    return {card, deficit, score:gain/turns};
  }
  const options=visible.map(project).sort((a,b)=>b.score-a.score);
  const goal=options[0];
  if(!goal) return legal[0];
  if(s.phase==='discard') {
    let best=legal[0], rank=-Infinity;
    for(const l of legal) if(l.type==='discard') {
      const keep=l.color==='gold'?99:Math.max(0,(goal.card.cost[l.color]??0)-discounts[l.color]);
      const score=p.tokens[l.color]-keep+rng()*0.1;
      if(score>rank) {best=l;rank=score;}
    }
    return best;
  }
  const build=legal.find(l=>l.type==='build' && l.cardId===goal.card.id);
  if(build) return build;
  const takes=legal.filter((l):l is Extract<GemsAction,{type:'take'}>=>l.type==='take');
  let bestTake:GemsAction|undefined, high=-Infinity;
  for(const take of takes) {
    const picks=GEM_COLORS.map(c=>take.colors.filter(g=>g===c).length);
    const progress=picks.reduce((v,k,j)=>v+Math.min(k,goal.deficit[j])*(1+0.25*goal.deficit[j]),0);
    const surplus=picks.reduce((v,k,j)=>v+Math.min(k,options[1]?.deficit[j]??0),0);
    const value=progress+surplus*0.04+take.colors.length*0.02+rng()*0.01;
    if(value>high) {high=value; bestTake=take;}
  }
  const reserves=legal.filter((l):l is Extract<GemsAction,{type:'reserve'}>=>l.type==='reserve');
  if(s.bank.gold>0 && reserves.length && (high<1 || (held>=9 && high<2))) {
    for(const opt of options) {
      const res=reserves.find(l=>l.cardId===opt.card.id);
      if(res) return res;
    }
  }
  if(high<1 || held===10) {
    for(const opt of options) {
      const l=legal.find(l=>l.type==='build' && l.cardId===opt.card.id);
      if(l) return l;
    }
  }
  return bestTake ?? legal[0];
}
function simulate(n: number, goal: GemsConfig['targetScore'], index: number, total: Stats) {
  const seed = (0xa1b2c387 ^ Math.imul(n, 0x632be59b) ^ Math.imul(index+1, 0x9e3779b1)) >>> 0;
  const board = rngFrom(seed), bot = rngFrom(seed ^ 0xbd319c27);
  const seats = makeSeats(n);
  let s = gemsEngine.createInitialState(seats, {targetScore:goal}, board);
  vary(s, seed);
  const a = stats(n), shown = new Set<string>();
  for (const p of s.patrons) a.patronOffers[Number(p.id.slice(1))-1]++;
  let sinceBuild = 0;
  while (s.phase !== 'finished' && s.turnCount <= n*maxRounds) {
    const i = gemsEngine.getCurrentTurnSeat(s)!;
    const legal = gemsEngine.getLegalActions(s,i);
    const racer = variant === 'racer-all' || variant.endsWith('-racers') || variant.endsWith('challenger-'+i);
    const action = racer ? chooseRacer(s,legal,bot) : gemsEngine.chooseBotAction(s,i,bot);
    if (!legal.length || !action) {
      total.noLegal++;
      break;
    }
    if (!legal.some(l => l.type === action.type && JSON.stringify(l) === JSON.stringify(action))) throw Error('unlisted action');
    if (s.phase === 'action') {
      a.main++;
      sinceBuild++;
      const remaining = GEM_COLORS.filter(c => s.bank[c]>0).length;
      a.scarcity[remaining]++;
      if (s.bank.gold === 0) a.goldEmptyAtStart++;
      if (s.bank.gold === 0 && legal.some(l => l.type==='reserve')) a.legalReservesFreeOfGold++;
      for (const tier of tiers) for (const c of s.market[tier]) if (c) {
        shown.add(c.id);
        bump(a.cardOffers, c.id);
      }
      for (const l of legal) if (l.type === 'build' && !s.players[i].reserved.some(r=>r.id===l.cardId)) bump(a.eligible, l.cardId);
    }
    if (action.type === 'take') {
      a.take++;
      total.bySeatTake[i]++;
      for (const color of action.colors) a.takeColors[GEM_COLORS.indexOf(color)]++;
      if(action.colors[0]===action.colors[1]) a.doubleTake++;
    }
    if (action.type==='reserve' || action.type==='reserveDeck') {
      a.reserve++;
      total.bySeatReserves[i]++;
      if (action.type==='reserveDeck') a.blind++;
      if (s.bank.gold>0) a.receivedGold++;
    }
    if(action.type==='pass') {
      a.pass++;
      if (total.passExamples.length < 5) total.passExamples.push({index,seed,seat:i,turn:s.turnCount,bank:s.bank,held:s.players.map(p=>p.tokens),reserved:s.players[i].reserved.length});
    }
    if(action.type==='discard') a.discards[TOKEN_COLORS.indexOf(action.color)]++;
    const next = gemsEngine.applyAction(s,i,action,bot).state;
    if(next.phase==='discard' && s.phase==='action') a.overflow++;
    if(action.type==='build') {
      a.longestPlateau = Math.max(a.longestPlateau,sinceBuild-1);
      sinceBuild=0;
      const card = next.players[i].built.at(-1)!;
      a.built[card.tier-1]++;
      a.pointsByTier[card.tier-1]+=card.points;
      a.bonusColors[GEM_COLORS.indexOf(card.bonus)]++;
      bump(a.purchased,card.id);
      if (s.players[i].reserved.some(r => r.id===card.id)) a.builtFromReserve++;
      for (const c of next.lastMove?.colors ?? []) {
        bump(a.spentTokens,card.id);
        if(c==='gold') { a.paidGold++; total.bySeatGold[i]++; }
        else a.payColors[GEM_COLORS.indexOf(c)]++;
      }
    }
    for (const color of TOKEN_COLORS) {
      const supply = color==='gold'?5:variant==='bank8'?8:gemSupplyFor(n);
      if (next.bank[color]<0 || next.bank[color]+next.players.reduce((v,p)=>v+p.tokens[color],0)!==supply) throw Error('bank conservation');
    }
    if(next.phase!=='discard' && next.players.some(p=>tokenTotal(p.tokens)>10)) throw Error('cap');
    s = next;
  }
  total.attempted++;
  if(s.phase!=='finished') {
    total.censored.push({index,seed,turn:s.turnCount,sinceBuild,points:s.players.map(p=>p.points),pass:a.pass,overflow:a.overflow,lastBank:s.bank,wholeRounds:(s.turnCount-1)/n});
    return;
  }
  for(const id of shown) bump(a.exposed,id);
  const result = gemsEngine.extractMatchResult(s);
  const winner = result.winnerSeatIndex;
  const best = s.players[winner];
  const samePoints = s.players.filter(p=>p.points===best.points);
  const exact = samePoints.filter(p=>p.built.length===best.built.length);
  for(const p of exact) total.fractionalWins[p.seatIndex]+=1/exact.length;
  total.drawsOnPoints+=Number(samePoints.length>1);
  total.seatTiebreak+=Number(exact.length>1);
  total.wins[winner]++;
  total.scoreWinners+=best.points;
  total.rounds.push((s.turnCount-1)/n);
  if ((s.turnCount-1)!==a.main || a.main%n!==0) throw Error('round count');
  total.finished++;
  for (const tier of tiers) {
    total.deckEmpty[tier-1]+=Number(s.deckCounts[tier]===0);
    total.marketEmpty[tier-1]+=Number(s.market[tier].every(c=>c===null));
  }
  for(const p of s.players) {
    for (const c of p.built) total.bySeatTier[p.seatIndex*3+c.tier-1]++;
    total.bySeatGuests[p.seatIndex]+=p.patrons.length;
    total.bySeatZeroCards[p.seatIndex]+=p.built.filter(c=>c.points===0).length;
    total.cardsBySeat[p.seatIndex]+=p.built.length;
    total.goldHeldBySeat[p.seatIndex]+=p.tokens.gold;
    total.points[p.seatIndex]+=p.points;
    for(const guest of p.patrons) a.visits[Number(guest.id.slice(1))-1]++;
  }
  const visits=a.visits.reduce((v,x)=>v+x,0);
  total.gamesWithVisit+=Number(visits>0);
  total.longestPlateau = Math.max(total.longestPlateau, a.longestPlateau, sinceBuild);
  total.modes.push([index,(s.turnCount-1)/n,winner,best.points,visits,...a.built,...a.purchased.slice(-3)]);
  for(const k of ['exposed','purchased','eligible','cardOffers','spentTokens','patronOffers','visits','built','pointsByTier','scarcity','takeColors','payColors','bonusColors','discards'] as const) add(total[k],a[k]);
  for(const k of ['main','take','doubleTake','reserve','blind','pass','overflow','receivedGold','paidGold','builtFromReserve','goldEmptyAtStart','legalReservesFreeOfGold'] as const) total[k]+=a[k];
}
for (const n of people) for(const goal of targets) {
  const t=stats(n);
  for(let index=0;index<games;index++) simulate(n,goal,index,t);
  writeFileSync(dir+variant+'-'+n+'-'+goal+'.json',JSON.stringify({variant,games,goal,keys,maxRounds,...t}));
  console.log(variant,n,goal,'completed',t.finished,'censored',t.censored.length);
}
