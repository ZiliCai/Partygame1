import { challenge } from './challenger.ts';
import { writeFileSync } from 'node:fs';
import { ALL_PATRONS, GEM_COLORS as colors, TOKEN_COLORS, gemSupplyFor } from '../../../packages/shared/src/games/gems/data.ts';
import { gemsEngine as game, paymentFor, tokenTotal } from '../../../packages/shared/src/games/gems/engine.ts';
import type { CardTier, GemCard, GemsState, GemsConfig } from '../../../packages/shared/src/games/gems/types.ts';
import type { RoomSeat } from '../../../packages/shared/src/types/common.ts';

const tiers = [1, 2, 3] as const;
const zeros = (n: number) => Array<number>(n).fill(0);
const seedsPerCell = Number(process.argv[2] ?? 500);
const variant = process.argv[3] ?? 'baseline';
const hasChallenger = variant.startsWith('challenger');
const directory = new URL('./', import.meta.url);
function seeded(seed: number) {
  let word = seed >>> 0;
  return () => {
    word = (word + 0x6d2b79f5) >>> 0;
    let t = Math.imul(word ^ (word >>> 15), word | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pattern = (c: GemCard) => Number(c.id.split('-')[2]) + (c.tier === 3 ? 12 : c.tier === 2 ? 7 : 0);
function alternativeCard(c: GemCard): GemCard {
  if ((variant === 'peak' || variant === 'challengerPeak') && (pattern(c) === 13 || pattern(c) === 14)) {
    const i = (colors.indexOf(c.bonus) + 4) % 5;
    return { ...c, cost: { ...c.cost, [colors[i]]: 6 } };
  }
  if ((variant === 'challengerMid' || variant === 'mid') && (pattern(c) === 9 || pattern(c) === 11)) {
    const splitColor = colors[(colors.indexOf(c.bonus) + 1) % 5];
    return { ...c, cost: { ...c.cost, [splitColor]: 2 } };
  }
  if ((variant !== 't3price' && variant !== 'challengerSpread') || pattern(c) !== 12) return c;
  const cost = { ...c.cost };
  const i = colors.indexOf(c.bonus);
  for (const offset of [2, 3]) cost[colors[(i + offset) % 5]]! -= 1;
  return { ...c, cost };
}
function patchInitialState(s: GemsState) {
  if (variant === 'duo43' || variant === 'challenger43') {
    s.patrons = s.patrons.map(p => {
      const color = ({p1: 'ruby', p2: 'jade', p3: 'amethyst'} as const)[p.id as 'p1' | 'p2' | 'p3'];
      return color ? {...p, requires: {...p.requires, [color]: 3}} : p;
    });
  }
  for (const tier of tiers) {
    s.market[tier] = s.market[tier].map(c => c && alternativeCard(c));
    s.decks[tier] = s.decks[tier].map(alternativeCard);
  }
}
function run(n: number, target: GemsConfig['targetScore']) {
  const summary = {
    n, target, trials: seedsPerCell, completed: 0, failureSeeds: [] as unknown[], noLegal: 0, nullBot: 0, passes: 0,
    invariantFailures: 0, cutoff: 0, deadlock: 0, rounds: [] as number[], winBySeat: zeros(n), scoresBySeat: zeros(n),
    challengerWins: 0, challengerBuilt: zeros(3), challengerPatterns: zeros(15), challengerGold: 0, challengerReserves: 0, challengerPoints: 0, challengerPatrons: 0, challengerSeats: zeros(n), challengerSeatWins: zeros(n), winnerScore: 0, pointTies: 0, finalTies: 0, tieEquityBySeat: zeros(n), take: zeros(5), paid: zeros(5), bonuses: zeros(5),
    main: 0, discards: 0, overflows: 0, goldPaid: 0, goldGained: 0, goldSpentBuilds: 0, zeroGold: 0, reserve: 0, blind: 0, reserveBuilt: 0,
    reserveFull: 0, at10: 0, takeActions: 0, doubles: 0, drained: 0, patronShows: zeros(8), patronVisits: zeros(8), patronAtLeastOne: 0,
    patronRounds: zeros(8), patronCards: zeros(8), reveals: zeros(15), affordableCards: zeros(15), builds: zeros(15),
    printedCost: zeros(15), paidCost: zeros(15), builtRound: zeros(15), fromReserve: zeros(15), tiersByWinner: zeros(3),
    pointsByTier: zeros(3), largestNoBuild: 0,
  };
  const seats: RoomSeat[] = Array.from({length:n}, (_,i) => ({seatIndex:i,userId:String(i),nickname:String(i),avatarId:'fox',isBot:true,isHost:i===0,ready:true,connected:true}));
  for (let rep=0; rep<seedsPerCell; rep++) {
    const seed = (0x3af961e7 + Math.imul(n, 0x85ebca6b) + Math.imul(rep, 0x9e3779b9)) >>> 0;
    const rng = seeded(seed);
    let s = game.createInitialState(seats, {targetScore:target}, rng);
    patchInitialState(s);
    const idMap = new Map<string, GemCard>();
    for (const tier of tiers) for (const c of [...s.market[tier], ...s.decks[tier]]) if(c) idMap.set(c.id,c);
    let challengerGold = 0, challengerReserves = 0;
    const shown = new Set<string>();
    const affordable = new Set<string>();
    const availablePatrons = [...s.patrons];
    let main = 0, discarded = 0, sinceBuild = 0, passesInRow = 0, largestNoBuild = 0, reason = '';
    // Only completed runs contribute gameplay rates. Failed runs keep their diagnostic counters.
    const counts = { take:zeros(5), paid:zeros(5), bonuses:zeros(5), patronVisits:zeros(8), patronRounds:zeros(8), patronCards:zeros(8), builds:zeros(15), printedCost:zeros(15), paidCost:zeros(15), builtRound:zeros(15), fromReserve:zeros(15), pointsByTier:zeros(3) };
    const scalars = {overflows:0,goldPaid:0,goldGained:0,goldSpentBuilds:0,zeroGold:0,reserve:0,blind:0,reserveBuilt:0,reserveFull:0,at10:0,takeActions:0,doubles:0,drained:0};
    while(s.phase !== 'finished') {
      if(main >= 450*n) {summary.cutoff++; reason = '450-round cutoff'; break;}
      const seat = game.getCurrentTurnSeat(s)!;
      const p = s.players[seat];
      const legal = game.getLegalActions(s,seat);
      if(!legal.length) { summary.noLegal++; reason='no legal action'; break; }
      let a = hasChallenger && seat === rep % n ? challenge(s,legal,rng) : game.chooseBotAction(s,seat,rng);
      if (variant === 'opening' && main < n && s.phase === 'action') {
        const takes = legal.filter(item => item.type === 'take');
        a = takes[Math.floor(rng() * takes.length)];
      }
      if(!a) { summary.nullBot++; reason='null bot decision'; break; }
      if(!legal.some(l => JSON.stringify(l)===JSON.stringify(a))) throw new Error('Illegal bot action');
      const isMain = s.phase === 'action';
      if (isMain) {
        main++;
        for(const tier of tiers) for(const c of s.market[tier]) if(c) shown.add(c.id);
        for(const l of legal) if(l.type === 'build') affordable.add(l.cardId);
        if(s.bank.gold === 0) scalars.zeroGold++;
        if(p.reserved.length===3) scalars.reserveFull++;
        if(tokenTotal(p.tokens)===10) scalars.at10++;
        if(colors.some(c => s.bank[c]===0)) scalars.drained++;
        sinceBuild = a.type==='build' ? 0 : sinceBuild + 1;
        largestNoBuild = Math.max(largestNoBuild,sinceBuild);
        passesInRow = a.type==='pass' ? passesInRow+1 : 0;
      } else discarded++;
      if(a.type === 'pass') summary.passes++;
      if(a.type === 'take') {
        scalars.takeActions++;
        if(a.colors.length===2 && a.colors[0]===a.colors[1]) scalars.doubles++;
        for(const c of a.colors) counts.take[colors.indexOf(c)]++;
      } else if(a.type === 'build') {
        const c=idMap.get(a.cardId)!;
        const k=pattern(c);
        const {pay}=paymentFor(p,c);
        counts.bonuses[colors.indexOf(c.bonus)]++;
        counts.builds[k]++;
        counts.pointsByTier[c.tier-1]+=c.points;
        counts.paidCost[k]+=tokenTotal(pay);
        counts.printedCost[k]+=Object.values(c.cost).reduce((sum,x)=>sum+x,0);
        counts.builtRound[k]+=Math.ceil(main/n);
        if(p.reserved.some(r=>r.id===c.id)) {scalars.reserveBuilt++; counts.fromReserve[k]++;}
        for(let i=0;i<colors.length;i++) counts.paid[i]+=pay[colors[i]];
        scalars.goldPaid+=pay.gold;
        if (hasChallenger && seat===rep%n) challengerGold+=pay.gold;
        if(pay.gold>0) scalars.goldSpentBuilds++;
      } else if(a.type==='reserve'||a.type==='reserveDeck') {
        scalars.reserve++;
        if (hasChallenger && seat===rep%n) challengerReserves++;
        if(a.type==='reserveDeck') scalars.blind++;
        if(s.bank.gold>0) scalars.goldGained++;
      }
      const next = game.applyAction(s,seat,a,rng).state;
      if(isMain && next.phase==='discard') scalars.overflows++;
      const visitor = next.players[seat].patrons.length>p.patrons.length ? next.players[seat].patrons.at(-1) : null;
      if(visitor) {const i=ALL_PATRONS.findIndex(g=>g.id===visitor.id);counts.patronVisits[i]++;counts.patronRounds[i]+=Math.ceil(main/n);counts.patronCards[i]+=next.players[seat].built.length;passesInRow=0;}
      for(const c of TOKEN_COLORS) {
        const total=next.players.reduce((sum, pl)=>sum+pl.tokens[c],next.bank[c]);
        if(total!==(c==='gold'?5:gemSupplyFor(n))) throw new Error('Token conservation failed');
      }
      if(next.phase!=='discard'&&next.players.some(pl => tokenTotal(pl.tokens)>10)) throw new Error('Hand cap exceeded');
      s=next;
      if(passesInRow>=n && s.phase!=='finished') { summary.deadlock++; reason='all seats forced to pass';break; }
    }
    if (reason) {
      summary.failureSeeds.push({seed,rep,reason,main,discarded,sinceBuild,bank:s.bank,players:s.players.map(pl=>({points:pl.points,built:pl.built.length,reserved:pl.reserved.map(c=>c.id),tokens:pl.tokens})),market:tiers.map(t=>s.market[t].map(c=>c?.id))});
      continue;
    }
    if(s.turnCount-1!==main||main%n!==0) throw new Error('Unequal turns');
    const winning = s.players[s.winnerSeatIndex!];
    if (hasChallenger) {
      const position = rep % n, challenger = s.players[position];
      summary.challengerSeats[position]++;
      summary.challengerGold+=challengerGold; summary.challengerReserves+=challengerReserves;
      if (winning.seatIndex === position) {summary.challengerWins++; summary.challengerSeatWins[position]++;}
      for (const c of challenger.built) {summary.challengerBuilt[c.tier-1]++; summary.challengerPatterns[pattern(c)]++;}
      summary.challengerPatrons+=challenger.patrons.length;
      summary.challengerPoints+=challenger.points;
    }
    const tied = s.players.filter(pl=>pl.points===winning.points);
    const finalTie = tied.filter(pl=>pl.built.length===winning.built.length);
    summary.completed++;
    summary.main+=main;
    summary.rounds.push(main/n);
    summary.discards+=discarded;
    summary.largestNoBuild=Math.max(summary.largestNoBuild,largestNoBuild);
    summary.winBySeat[winning.seatIndex]++;
    for(const pl of s.players) summary.scoresBySeat[pl.seatIndex]+=pl.points;
    summary.winnerScore+=winning.points;
    if(tied.length>1) summary.pointTies++;
    if(finalTie.length>1) summary.finalTies++;
    for(const pl of finalTie) summary.tieEquityBySeat[pl.seatIndex]+=1/finalTie.length;
    for(const c of winning.built) summary.tiersByWinner[c.tier-1]++;
    for(const g of availablePatrons) summary.patronShows[ALL_PATRONS.findIndex(p=>p.id===g.id)]++;
    if(s.players.some(pl=>pl.patrons.length>0)) summary.patronAtLeastOne++;
    for(const id of shown) summary.reveals[pattern(idMap.get(id)!)]++;
    for(const id of affordable) summary.affordableCards[pattern(idMap.get(id)!)]++;
    for(const name of Object.keys(counts) as (keyof typeof counts)[]) counts[name].forEach((v,i)=>summary[name][i]+=v);
    for(const name of Object.keys(scalars) as (keyof typeof scalars)[]) summary[name]+=scalars[name];
  }
  return summary;
}
const output = [];
for(const n of [2,3,4]) for(const target of (variant==='baseline'?[12,15,18]:[15]) as GemsConfig['targetScore'][]) {
  const row = run(n,target);
  output.push(row);
  console.log(n,target,row.completed,row.failureSeeds.length);
  writeFileSync(new URL(variant+'.json',directory),JSON.stringify(output,null,2)+'\n');
}
