// A process selects one immutable experiment before importing the model.
// Start order arrays index relative initiative, never the absolute seat.
import type { BuildingDef, BuildingKind, LandmarkDef, LandmarkId } from './model/types.js';

type BuildingChanges = Partial<Record<BuildingKind, Partial<Pick<BuildingDef, 'cost' | 'payout' | 'numbers'>>>>;
type LandmarkChanges = Partial<Record<LandmarkId, Partial<Pick<LandmarkDef, 'cost' | 'fame'>>>>;
export interface Rules {
  perTable?: Record<number, Rules>;
  windmill?: number;
  freeMill?: boolean;
  stalls?: number;
  luck?: number;
  target?: 8 | 10 | 12;
  bonus?: number[] | Record<number, number[]>;
  buildings?: BuildingChanges;
  landmarks?: LandmarkChanges;
  personalLandmarks?: boolean;
  fullMarket?: boolean;
  openingStock?: boolean;
  deferBonus?: boolean;
  duelFood?: number;
}

const high: BuildingChanges = {
  pond: { cost: 2, payout: 3 }, tea: { cost: 2, payout: 4 }, mine: { cost: 3, payout: 5 },
  carpenter: { cost: 2, payout: 3 }, pickle: { cost: 2, payout: 3 },
  tavern: { cost: 3 }, noodle: { cost: 2 }, fair: { cost: 3 },
};
const low: BuildingChanges = { rice: { cost: 2 }, ranch: { cost: 2 }, bakery: { cost: 2 } };
const landmarks: LandmarkChanges = { gate: { fame: 5 }, observatory: { cost: 12 }, dock: { cost: 15 } };
const selective: BuildingChanges = {
  pond:{cost:3, payout:3}, mine:{cost:3, payout:4},
  tavern:{cost:3}, noodle:{cost:2},
};
const crossFood: BuildingChanges = {tavern:{cost:4,numbers:[6,7]},teastall:{numbers:[3,9]}};
const farmPrices: BuildingChanges = {rice:{cost:2},ranch:{cost:2}};
const gate: LandmarkChanges = {gate:{fame:5}};
const mid: Rules = {windmill:3,buildings:{...selective,...farmPrices},landmarks:gate};
const kitchen: Rules = {...mid,buildings:{...mid.buildings,...crossFood}};
// Give the starting bakery a second-die outlet. Its single-die activation stays at 2–3.
const bake: BuildingChanges = {bakery:{cost:2,numbers:[2,3,7]}};
const starter: Rules = {windmill:3, buildings:{...bake, ...farmPrices}, landmarks:gate};
const snacks: BuildingChanges = {tavern:{cost:3},noodle:{cost:2},teastall:{numbers:[3,9]}};
const smallBonus = {2:[0,1],3:[0,1,2],4:[0,1,2,3]};
const starterPlus: Rules = {...starter, buildings:{...starter.buildings,...snacks,pond:{cost:3},mine:{cost:3}}};
const entry: Rules = {windmill:3, buildings:bake, landmarks:gate, bonus:smallBonus};
const noodle: BuildingChanges = {noodle:{numbers:[5,10,11]}};
const restaurant: BuildingChanges = {teastall:{numbers:[3,4]}};
const recipe: Rules = {...entry,buildings:{...bake,...noodle,mine:{cost:3}}};
const lean: Rules = {buildings:bake,bonus:smallBonus,landmarks:gate};
const meals: BuildingChanges = {teastall:{cost:1},tavern:{cost:3},noodle:{cost:2}};
const fare: Rules = {...lean,buildings:{...bake,...meals}};
const menu: BuildingChanges = {...bake,...farmPrices,teastall:{cost:1,numbers:[3,4]}};
const menuGame: Rules = {buildings:menu,landmarks:{gate:{cost:18,fame:5}},bonus:smallBonus};
const duoBuildings: BuildingChanges = {...bake,teastall:menu.teastall};
const forDuel: Rules = {windmill:2,buildings:duoBuildings};
const version02: Rules = {...menuGame,perTable:{2:forDuel,3:{},4:{}}};
export const variants: Record<string, Rules> = {
  v02:version02,
  v02NoComp:{...version02,bonus:undefined},
  v02NoBake:{...version02,buildings:{...farmPrices,teastall:menu.teastall},perTable:{2:{windmill:2,buildings:{teastall:menu.teastall}},3:{},4:{}}},
  v02NoFood:{...version02,buildings:{...farmPrices,...bake},perTable:{2:{windmill:2,buildings:bake},3:{},4:{}}},
  v02OldGate:{...version02,landmarks:{}},
  v02BakeryOne:{...version02,buildings:{...menu,bakery:{numbers:[2,3,7]}},perTable:{2:{windmill:2,buildings:{...duoBuildings,bakery:{numbers:[2,3,7]}}},3:{},4:{}}},
  v02FoodTwo:{...version02,buildings:{...menu,teastall:{numbers:[3,4]}},perTable:{2:{windmill:2,buildings:{...duoBuildings,teastall:{numbers:[3,4]}}},3:{},4:{}}},

  pre02:{...menuGame,perTable:{
    2:{windmill:2,buildings:{...bake,teastall:menu.teastall}},
    3:{bonus:[-1,0,1]},4:{bonus:[-1,0,1,2]}
  }},
  menuGame,
  menuOldGate:{...menuGame,landmarks:{}},
  menuNoComp:{...menuGame,bonus:undefined},
  menuNoFarms:{...menuGame,buildings:{...bake,teastall:menu.teastall}},
  menuNoBake:{...menuGame,buildings:{...farmPrices,teastall:menu.teastall}},
  menuNoFood:{...menuGame,buildings:{...farmPrices,...bake}},
  menu3:{...menuGame,windmill:3},
  menuDuo:{...menuGame,windmill:2}, 
  menuLater:{...menuGame,deferBonus:true},
  menuMeals:{...menuGame,buildings:{...meals,...menu}},
  menuMine:{...menuGame,buildings:{...menu,mine:{cost:3}}},
  gate18:{landmarks:{gate:{cost:18,fame:5}}},
  gate16:{landmarks:{gate:{cost:16,fame:4}}},
  lean18:{...lean,landmarks:{gate:{cost:18,fame:5}}},
  fare18:{...fare,landmarks:{gate:{cost:18,fame:5}}},
  lean, fare, meals:{buildings:meals},
  fare3:{...fare,windmill:3},
  fareDual:{...fare,windmill:3,duelFood:1},
  fareDuo:{...fare,duelFood:1},
  fare2:{...fare,windmill:2},
  fareNoBaker:{...fare,buildings:meals},
  fareNoComp:{...fare,bonus:undefined},
  fareExtra:{...fare,buildings:{...bake,...meals,teastall:{cost:1,numbers:[3,4]}}},
  fare3Cheap:{...fare,windmill:3,buildings:{...fare.buildings,bakery:{numbers:[2,3,7]}}},
  entry,
  noodle:{buildings:noodle},
  restaurant:{buildings:restaurant},
  recipe, recipeNoComp:{...recipe,bonus:undefined}, recipeDefer:{...recipe,deferBonus:true},
  recipeSoft:{...recipe,bonus:{2:[0,1],3:[0,0,1],4:[0,1,1,2]}},
  recipeFarm:{...recipe,buildings:{...recipe.buildings,...farmPrices}},
  entryDefer:{...entry,deferBonus:true},
  entryRestaurant:{...entry,buildings:{...bake,...restaurant,mine:{cost:3}}},
  entryGentle:{...entry,bonus:{2:[0,1],3:[0,0,1],4:[0,1,1,2]}},
  bake:{buildings:bake},
  starter, starterPlus,
  starterI:{...starter,bonus:smallBonus},
  starterPlusI:{...starterPlus,bonus:smallBonus},
  starterPlusM:{...starterPlus,bonus:{2:[0,1],3:[0,1,1],4:[0,1,1,2]}},
  starterDuo:{...starterPlus,windmill:2,duelFood:1,bonus:smallBonus},
  starterTavern:{...starterPlus,buildings:{...starterPlus.buildings,tavern:{cost:4,numbers:[6,7]}},bonus:smallBonus},
  selective:{buildings:selective},
  farmPrices:{buildings:farmPrices},
  crossFood:{buildings:crossFood},
  gate:{landmarks:gate},
  mid,
  kitchen,
  midI:{...mid,bonus:[0,1,2,3]},
  kitchenI:{...kitchen,bonus:[0,1,2,3]},
  kitchenM:{...kitchen,bonus:{2:[0,1],3:[0,1,1],4:[0,1,1,2]}},
  kitchen12:{...kitchen,target:12},
  kitchenNoMill:{...kitchen,windmill:4},
  kitchenNoGate:{...kitchen,landmarks:{}},
  base: {},
  initiative: { bonus: [0, 1, 2, 3] },
  modest: { bonus: {2:[0,1],3:[0,1,1],4:[0,1,1,2]} },
  personal: { personalLandmarks: true },
  fullMarket: { fullMarket: true },
  bothPrivate: {personalLandmarks: true, fullMarket: true},
  opening: { openingStock: true },
  openingModest: {openingStock:true, bonus:{2:[0,0],3:[0,0,1],4:[0,0,1,1]}},
  mill2: {windmill:2},
  free: {freeMill:true},
  high: {buildings:high},
  low: {buildings:low},
  monuments: {landmarks},
  stalls6:{stalls:6},
  stalls10:{stalls:10},
  luck1:{luck:1},
  luck0:{luck:0},
  target12:{target:12},
  duelFood:{duelFood:1},
  enginePack:{windmill:2, buildings:{...high,...low}},
  freePack:{freeMill:true, buildings:{...high,...low}},
  trial:{windmill:2, buildings:{...high,...low}, landmarks, bonus:[0,1,2,3]},
};
const variantName = process.env.VALLEY_VARIANT ?? 'base';
if (!Object.hasOwn(variants, variantName)) throw Error('Unknown variant ' + variantName);
const selected = variants[variantName];
const tableSize = Number(process.env.VALLEY_PLAYERS);
if (selected.perTable && !(tableSize in selected.perTable)) throw Error('This variant requires table size 2, 3 or 4');
export const rules: Rules = {...selected,...selected.perTable?.[tableSize]};
