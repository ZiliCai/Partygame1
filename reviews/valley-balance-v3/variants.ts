import { readFileSync } from 'node:fs';
import type { BuildingDef, BuildingKind, LandmarkDef, LandmarkId } from './model/types.js';
type Prices = Partial<Record<BuildingKind, Partial<Pick<BuildingDef, 'cost' | 'duelCost' | 'payout' | 'copies' | 'numbers'>>>>;
interface Rules {
  buildings?: Prices;
  landmarks?: Partial<Record<LandmarkId, Partial<Pick<LandmarkDef, 'cost' | 'fame'>>>>;
  landmarkAdd?: number;
  windmill?: Record<number, number>;
  startCoins?: Record<number, number[]>;
  target?: 8 | 10 | 12;
  targetByCount?: Record<number, 8 | 10 | 12>;
  rowStalls?: number;
}
const mill = { 2: 1, 3: 2, 4: 2 };
const scarcity: Prices = { rice: { copies: 3 }, ranch: { copies: 3 }, bamboo: { copies: 4 }, bakery: { copies: 4 }, grocery: { copies: 4 } };
const pond: Prices = { pond: { cost: 3, payout: 3 }, tavern: { cost: 3 }, mine: { cost: 4 } };
const lean: Prices = { ...scarcity, rice: { copies: 3, cost: 3, duelCost: 2 }, ranch: { copies: 3, cost: 3, duelCost: 2 }, grocery: { copies: 4, payout: 2 } };
const civic: Rules['landmarks'] = {
  bridge: { cost: 5, fame: 1 }, granary: { cost: 5, fame: 1 }, bell: { cost: 6, fame: 1 },
  post: { cost: 8, fame: 2 }, dock: { cost: 10, fame: 2 }, teahouse: { cost: 9, fame: 2 },
};
const light: Prices = {
  rice: { copies: 4 }, ranch: { copies: 4 }, bamboo: { copies: 4 },
  weaver: { payout: 1 }, carpenter: { payout: 1 }, pickle: { payout: 1 }, pond: { cost: 3 },
  tavern: { cost: 3 }, grocery: { payout: 2 }, bakery: { cost: 3 }
};
const costlier: Prices = {
  ...light, rice: { copies: 4, cost: 4, duelCost: 2 }, ranch: { copies: 4, cost: 4, duelCost: 2 },
  bamboo: { copies: 4, cost: 4, duelCost: 2 }, pawn: { cost: 6 }, tea: { cost: 4 }, teastall: { cost: 2 }
};
const stable: Prices = { ...costlier, bakery: { cost: 4, duelCost: 3, numbers: [2, 3, 7, 8] } };
const starterGold = { 2: [4, 5], 3: [4, 5, 6], 4: [4, 5, 6, 7] };
const graded = { 2: 8, 3: 8, 4: 12 } as const;
const foodMarket: Prices = {
  ...costlier, teastall: { cost: 1, numbers: [3, 4, 7] }, pickle: { cost: 2, payout: 2 },
  ranch: { cost: 4, duelCost: 1, copies: 4 }, rice: { cost: 4, duelCost: 1, copies: 4 }
};
const charter: Rules = { windmill: mill, buildings: foodMarket, landmarks: civic, targetByCount: graded };
const civicSmall: Rules['landmarks'] = { bridge: civic.bridge, granary: civic.granary, post: civic.post };
const seated = { 2: [5, 6], 3: [4, 5, 5], 4: [3, 4, 5, 5] };
const stallsLite: Prices = {
  rice: { cost: 4, duelCost: 2, copies: 4 }, ranch: { cost: 4, duelCost: 2, copies: 4 },
  bamboo: { cost: 3, copies: 4 }, grocery: { payout: 2 }, pond: { cost: 3 }, teastall: { numbers: [3, 4, 7], cost: 2 }, pawn: { cost: 6 }
};
const banks: Rules = {
  windmill: mill, buildings: { ...costlier, teastall: { cost: 1 } }, landmarks: civic, targetByCount: graded,
  startCoins: { 2: [5, 6], 3: [4, 5, 6], 4: [3, 4, 5, 6] }
};
const pantry: Prices = { ...banks.buildings, teastall: { cost: 2, numbers: [3, 4, 11] }, carpenter: { cost: 3, payout: 2 } };
const bazaars: Prices = { ...stallsLite, teastall: { cost: 2, numbers: [3, 4, 11] }, weaver: { cost: 4, payout: 1 } };
const boost: Rules['landmarks'] = { ...civic, bridge: { cost: 6, fame: 2 }, granary: { cost: 7, fame: 2 }, bell: { cost: 7, fame: 2 } };
const funded: Rules['landmarks'] = { bridge: { cost: 6, fame: 2 }, granary: { cost: 7, fame: 2 }, bell: { cost: 7, fame: 2 }, post: { cost: 10, fame: 3 } };
const opening = { 2: [5, 7], 3: [3, 4, 5], 4: [3, 4, 5, 6] };
const produce: Prices = {
  ...costlier, tea: { cost: 3 }, mine: { cost: 4, payout: 3, numbers: [9, 11, 12] },
  teastall: { cost: 1, numbers: [3, 4, 10] }, tavern: { cost: 3, payout: 3 }, bakery: { cost: 3 }
};
const mature: Rules = { ...banks, buildings: produce, startCoins: opening, landmarks: funded, targetByCount: { 2: 8, 3: 8, 4: 10 } };
const stock: Prices = { ...produce, pond: { cost: 3 }, carpenter: { cost: 2, payout: 1 }, pickle: { cost: 2, payout: 1 } };
const moderate = { ...funded, dock: { cost: 12, fame: 3 }, teahouse: { cost: 11, fame: 3 } };
const kitchens = { ...costlier, teastall: { cost: 2, payout: 2 }, tavern: { cost: 3 }, noodle: { cost: 2 } };
const guild: Rules = { ...mature, buildings: kitchens, landmarks: funded };
const central: Rules['landmarks'] = {
  bridge: { cost: 6, fame: 2 }, granary: { cost: 6, fame: 2 }, post: { cost: 10, fame: 3 }, bell: { cost: 7, fame: 2 },
  lantern: { cost: 13, fame: 3 }, dock: { cost: 15, fame: 3 }, gate: { cost: 20, fame: 5 }, observatory: { cost: 15, fame: 3 }
};
const diners: Prices = { ...kitchens, teastall: { cost: 2, payout: 2, copies: 4 }, tavern: { cost: 2, numbers: [7, 8] }, noodle: { cost: 2, numbers: [9, 10, 11] }, pickle: { cost: 2, payout: 1 }, fair: { cost: 5, payout: 2 }, pawn: { cost: 6, payout: 3 } };
const nightMarket: Rules = {
  ...guild, buildings: diners, landmarks: { ...funded, lantern: { cost: 7, fame: 2 } }, windmill: { 2: 1, 3: 2, 4: 3 },
  startCoins: { 2: [5, 7], 3: [3, 4, 5], 4: [3, 4, 5, 5] }
};
const vendors: Prices = { ...diners, tavern: { cost: 2, numbers: [7, 8, 9] }, noodle: { cost: 2, numbers: [10, 11, 12] }, fair: { cost: 6 }, rice: { cost: 4, duelCost: 2, copies: 4 } };
const charcoal: Prices = { ...diners, teastall: { cost: 2, payout: 2, copies: 4, numbers: [3, 4, 6] }, tavern: { cost: 3, numbers: [7, 8] } };
const square: Rules = { ...nightMarket, buildings: charcoal, targetByCount: graded, startCoins: { 2: [5, 7], 3: [3, 4, 5], 4: [3, 4, 5, 7] } };
const simple: Prices = { ...charcoal, tea: { cost: 3 }, mine: { cost: 5 }, fair: { cost: 5 }, pawn: { cost: 5, payout: 3 }, rice: { cost: 4, duelCost: 2, copies: 6 }, ranch: { cost: 4, duelCost: 2, copies: 6 }, bamboo: { cost: 4, duelCost: 2, copies: 6 } };
const scale: Rules = { ...square, windmill: mill, startCoins: { 2: [5, 7], 3: [2, 4, 5], 4: [2, 4, 6, 7] } };
const guildhall: Rules = {
  ...scale, landmarks: { ...funded, lantern: { cost: 8, fame: 2 }, gate: { cost: 19, fame: 5 } },
  buildings: { ...charcoal, teastall: { cost: 3, duelCost: 2, payout: 2, copies: 4, numbers: [3, 4, 6] }, pickle: { cost: 1, payout: 1 } }
};
const harvestStart = { 2: [5, 7], 3: [3, 4, 5], 4: [3, 5, 6, 7] };
const harvest: Rules = {
  ...guildhall, startCoins: harvestStart,
  buildings: { ...guildhall.buildings, ranch: { cost: 4, duelCost: 2, copies: 3 }, rice: { cost: 4, duelCost: 2, copies: 3 }, pond: { cost: 2, payout: 2 }, tea: { cost: 3 } }
};
const harvest2: Rules = {
  ...harvest, buildings: { ...harvest.buildings, bamboo: { cost: 4, duelCost: 2, copies: 3 }, carpenter: { cost: 2, payout: 1 } },
  landmarks: { ...guildhall.landmarks, observatory: { cost: 12, fame: 3 } }
};
const pottery: Rules = {
  ...harvest2, landmarks: { ...harvest2.landmarks, shrine: { cost: 14, fame: 4 } },
  buildings: { ...harvest2.buildings, grocery: { cost: 2, payout: 3, copies: 3 }, pond: { cost: 3 }, tea: { cost: 3 } },
  startCoins: { 2: [5, 6], 3: [3, 5, 6], 4: [3, 5, 6, 7] }
};
const finishStart = { 2: [5, 6], 3: [3, 5, 6], 4: [3, 5, 7, 8] };
const granary: Rules = { ...pottery, buildings: { ...pottery.buildings, pond: { cost: 4 }, tea: { cost: 4 }, teastall: { cost: 3, duelCost: 2, payout: 2, copies: 4, numbers: [3, 4, 6] } }, startCoins: finishStart };
const stalls: Rules = { ...granary, buildings: { ...granary.buildings, teastall: { cost: 2, payout: 2, copies: 4, numbers: [3, 4] }, tavern: { cost: 2, numbers: [7, 8] } } };
const exchange: Rules = {
  ...banks, buildings: { ...banks.buildings, teastall: { cost: 2, duelCost: 1, numbers: [3, 4, 6] }, pickle: { cost: 2, payout: 1 }, tavern: { cost: 3, numbers: [7, 8] }, noodle: { cost: 2, numbers: [9, 10, 11] } },
  startCoins: { 2: [5, 7], 3: [3, 4, 5], 4: [3, 4, 5, 6] }, landmarks: { ...civic, post: { cost: 9, fame: 3 }, gate: { cost: 19, fame: 5 } }
};
const savings: Rules = { ...exchange, buildings: { ...exchange.buildings, teastall: { cost: 2, payout: 2, copies: 4 }, carpenter: { cost: 2, payout: 1 }, pawn: { cost: 5, payout: 3 } }, landmarks: { ...exchange.landmarks, lantern: { cost: 8, fame: 2 } } };
const depot: Rules = {
  ...banks, buildings: { ...banks.buildings, teastall: { cost: 1 }, pond: { cost: 3, duelCost: 2 }, mine: { cost: 4, duelCost: 3 }, carpenter: { cost: 2, payout: 1 }, pickle: { cost: 2, payout: 1 } },
  landmarks: { ...civic, gate: { cost: 18, fame: 5 }, shrine: { cost: 14, fame: 4 } }, startCoins: { 2: [5, 7], 3: [4, 5, 6], 4: [3, 4, 5, 6] }
};
const depot2: Rules = { ...depot, buildings: { ...depot.buildings, teastall: { cost: 1, numbers: [3, 4, 11] }, pawn: { cost: 5, payout: 3 }, rice: { cost: 4, duelCost: 2, copies: 3 }, pond: { cost: 3, duelCost: 2 } } };
const mart: Rules = { ...depot2, landmarks: { ...depot2.landmarks, post: { cost: 9, fame: 3 } }, buildings: { ...depot2.buildings, teastall: { cost: 1 }, mine: { cost: 4, payout: 4 }, pond: { cost: 3, duelCost: 2 } } };
const lateLand = {
  ...mart.landmarks, bridge: { cost: 6, fame: 1 }, granary: { cost: 6, fame: 1 }, bell: { cost: 8, fame: 2 },
  dock: { cost: 12, fame: 3 }, post: { cost: 11, fame: 3 }
};
const fairDay: Rules = { ...mart, landmarks: lateLand, buildings: { ...mart.buildings, noodle: { cost: 2, numbers: [9, 10, 11] } }, startCoins: { 2: [5, 6], 3: [4, 5, 6], 4: [3, 4, 5, 6] } };
const fairWeek: Rules = { ...fairDay, buildings: { ...fairDay.buildings, teastall: { cost: 2, payout: 2, copies: 4 } }, startCoins: { 2: [5, 6], 3: [4, 5, 6], 4: [3, 5, 6, 7] } };
const arcade: Rules = { ...depot, buildings: { ...depot.buildings, tavern: { cost: 3, numbers: [7, 8] }, noodle: { cost: 2 } } };
const arcade2: Rules = {
  ...arcade, buildings: { ...arcade.buildings, teastall: { cost: 2, payout: 2, copies: 4 }, pawn: { cost: 6, payout: 3 }, grocery: { cost: 2, payout: 2, copies: 4 } },
  startCoins: { 2: [5, 6], 3: [4, 5, 6], 4: [3, 4, 5, 6] }
};
const gallery: Rules = {
  ...arcade2, landmarks: { ...depot.landmarks, post: { cost: 10, fame: 3 }, dock: { cost: 11, fame: 3 } },
  buildings: { ...arcade2.buildings, pond: { cost: 3, duelCost: 2 }, mine: { cost: 4, duelCost: 3, payout: 4 } }
};
const finalStock: Prices = { ...gallery.buildings, rice: { cost: 4, duelCost: 2, copies: 3 }, tea: { cost: 3 }, noodle: { cost: 2, numbers: [10, 11] } };
const spring: Rules = { ...gallery, buildings: finalStock, startCoins: { 2: [5, 7], 3: [4, 5, 6], 4: [3, 4, 5, 6] } };
const summer: Rules = {
  ...spring, buildings: { ...finalStock, ranch: { cost: 4, duelCost: 2, copies: 3 } },
  landmarks: { ...gallery.landmarks, shrine: { cost: 14, fame: 4 }, observatory: { cost: 12, fame: 3 } }
};
const seatsA = { 2: [4, 6], 3: [4, 5, 7], 4: [3, 5, 6, 7] };
const seatsB = { 2: [4, 6], 3: [4, 5, 7], 4: [3, 4, 6, 6] };
export const variants: Record<string, Rules> = {
  base: {},
  river: { ...summer, startCoins: { 2: [5, 8], 3: seatsA[3], 4: [3, 4, 5, 6] } },
  hill: { ...summer, startCoins: { 2: [4, 7], 3: seatsA[3], 4: [3, 4, 5, 6] } },

  sunA: { ...summer, startCoins: seatsA }, sunB: { ...summer, startCoins: seatsB },
  galA: { ...gallery, startCoins: seatsA }, galB: { ...gallery, startCoins: seatsB },

  spring,
  summer,
  fall: { ...spring, buildings: { ...finalStock, ranch: { cost: 4, duelCost: 2, copies: 3 }, carpenter: { cost: 3, payout: 1 }, pickle: { cost: 1, payout: 1 } }, landmarks: { ...gallery.landmarks, observatory: { cost: 12, fame: 3 } } },

  arcade, arcade2,
  gallery,
  lane: { ...arcade2, landmarks: { ...depot.landmarks, post: { cost: 10, fame: 3 } }, buildings: { ...arcade2.buildings, teastall: { cost: 2, payout: 2, copies: 3 }, noodle: { cost: 2, numbers: [9, 10, 11] } } },

  fairDay, fairWeek,
  awning: { ...fairDay, buildings: { ...fairDay.buildings, noodle: { cost: 2, numbers: [9, 10, 11] }, tavern: { cost: 3, numbers: [7, 8] } }, startCoins: { 2: [5, 6], 3: [4, 5, 6], 4: [2, 4, 5, 6] } },
  awning2: { ...fairDay, buildings: { ...fairDay.buildings, pond: { cost: 3, duelCost: 2 }, tavern: { cost: 3, payout: 3 } }, landmarks: { ...lateLand, lantern: { cost: 9, fame: 2 } } },
  bankFair: { ...depot, landmarks: lateLand, buildings: { ...depot.buildings, noodle: { cost: 2, numbers: [9, 10, 11] }, tavern: { cost: 3, numbers: [7, 8] } }, startCoins: fairDay.startCoins },

  depot, depot2, mart,
  mart2: { ...mart, buildings: { ...mart.buildings, tea: { cost: 3 }, tavern: { cost: 2, numbers: [7, 8] }, noodle: { cost: 2, numbers: [9, 10, 11] } } },
  mart3: { ...mart, buildings: { ...mart.buildings, tavern: { cost: 2, numbers: [7, 8] }, noodle: { cost: 2, numbers: [9, 10, 11] }, teastall: { cost: 2, payout: 2, copies: 3 } } },

  exchange, savings,
  interest: { ...exchange, buildings: { ...exchange.buildings, teastall: { cost: 2, duelCost: 1, numbers: [3, 4, 6] }, pawn: { cost: 6, payout: 3 }, mine: { cost: 4, payout: 4 } }, landmarks: { ...exchange.landmarks, lantern: { cost: 8, fame: 2 } } },
  shares: { ...savings, buildings: { ...savings.buildings, teastall: { cost: 3, duelCost: 2, numbers: [3, 4, 6], payout: 2, copies: 4 }, grocery: { cost: 2, payout: 3, copies: 4 } } },
  saverules: { ...banks, buildings: { ...banks.buildings, teastall: { cost: 1, numbers: [3, 4, 6] }, tavern: { cost: 2, numbers: [7, 8] }, noodle: { cost: 2, numbers: [9, 10, 11] } }, startCoins: { 2: [5, 7], 3: [4, 5, 6], 4: [3, 4, 5, 6] } },

  granary, stalls,
  counter: { ...stalls, targetByCount: { 2: 8, 3: 8, 4: 10 } },
  tin: { ...pottery, buildings: { ...pottery.buildings, teastall: { cost: 2, payout: 1, copies: 4, numbers: [3, 4, 6] } }, startCoins: finishStart },
  timber: { ...pottery, buildings: { ...pottery.buildings, bamboo: { cost: 4, duelCost: 2, copies: 4 }, pond: { cost: 4 }, carpenter: { cost: 2, payout: 1 } }, startCoins: finishStart },

  pottery,
  wheel: { ...pottery, windmill: { 2: 1, 3: 2, 4: 3 } },
  loom: { ...pottery, buildings: { ...pottery.buildings, pond: { cost: 4 }, mine: { cost: 4, payout: 4 } } },
  arch: { ...pottery, buildings: { ...pottery.buildings, pond: { cost: 3 }, carpenter: { cost: 2, payout: 1 }, pickle: { cost: 2, payout: 1 } }, landmarks: { ...pottery.landmarks, gate: { cost: 18, fame: 5 } } },

  harvest, harvest2,
  orchard: { ...harvest2, buildings: { ...harvest2.buildings, mine: { cost: 4, payout: 4 } } },
  autumn: { ...harvest2, startCoins: { ...harvestStart, 4: [3, 5, 6, 8] }, landmarks: { ...harvest2.landmarks, shrine: { cost: 14, fame: 4 } } },
  kiln: { ...harvest2, landmarks: { ...harvest2.landmarks, shrine: { cost: 14, fame: 4 } }, buildings: { ...harvest2.buildings, bamboo: { cost: 4, duelCost: 2, copies: 3 }, grocery: { cost: 2, payout: 3, copies: 3 } } },
  cache: { ...harvest2, landmarks: { ...harvest2.landmarks, shrine: { cost: 14, fame: 4 }, gate: { cost: 18, fame: 5 } } },

  scale,
  step: { ...scale, startCoins: { 2: [5, 7], 3: [2, 4, 5], 4: [1, 3, 5, 7] } },
  guildhall,
  forum: { ...guildhall, startCoins: { 2: [5, 7], 3: [2, 4, 5], 4: [2, 4, 6, 8] } },
  pier: { ...guildhall, buildings: { ...guildhall.buildings, pond: { cost: 3, payout: 3 } }, startCoins: { 2: [5, 7], 3: [2, 4, 5], 4: [2, 4, 6, 7] } },
  plaza: { ...scale, landmarks: { ...funded, lantern: { cost: 8, fame: 2 } }, buildings: { ...charcoal, teastall: { cost: 3, duelCost: 2, payout: 2, copies: 4, numbers: [3, 4, 6] }, carpenter: { cost: 2, payout: 1 }, pickle: { cost: 2, payout: 1 } } },

  square,
  booth: { ...square, startCoins: { 2: [5, 7], 3: [3, 4, 5], 4: [3, 4, 5, 6] } },
  festival: { ...square, windmill: mill, landmarks: { ...funded, lantern: { cost: 8, fame: 2 }, gate: { cost: 20, fame: 5 } } },
  embers: { ...square, windmill: mill, buildings: { ...charcoal, teastall: { cost: 3, payout: 2, copies: 4, numbers: [3, 4, 6] }, carpenter: { cost: 3, payout: 2 } } },
  simple: { ...square, buildings: simple },
  inn: { ...square, buildings: { ...simple, tea: { cost: 3 }, teastall: { cost: 3, payout: 2, copies: 4, numbers: [3, 4, 6] }, pickle: { cost: 2, payout: 2 } }, windmill: mill },

  night: nightMarket,
  vendors: { ...nightMarket, buildings: vendors },
  grill: { ...nightMarket, buildings: { ...diners, teastall: { cost: 2, payout: 2, copies: 4, numbers: [3, 4, 6] }, tavern: { cost: 3, numbers: [7, 8] } } },
  bistro: { ...nightMarket, buildings: { ...diners, noodle: { cost: 2, numbers: [8, 10, 11] }, rice: { cost: 4, duelCost: 2, copies: 4 }, carpenter: { cost: 3, payout: 2 } } },
  deli: { ...nightMarket, buildings: { ...diners, tavern: { cost: 3, numbers: [7] }, noodle: { cost: 3, numbers: [5, 10, 11] } }, landmarks: { ...funded, lantern: { cost: 6, fame: 2 } } },
  canteen: { ...nightMarket, buildings: { ...diners, tavern: { cost: 3, numbers: [7, 8] }, noodle: { cost: 3, numbers: [5, 10, 11] } } },

  guild,
  collect: { ...guild, landmarks: central },
  guild12: { ...guild, targetByCount: graded },
  supper: { ...guild, buildings: { ...kitchens, teastall: { cost: 2, payout: 2, copies: 4 }, pickle: { cost: 2, payout: 1 }, carpenter: { cost: 2, payout: 1 } }, landmarks: central },
  fare: { ...guild, buildings: { ...kitchens, teastall: { cost: 2, payout: 2, copies: 4 }, bakery: { cost: 3, numbers: [2, 3, 7, 8] } }, landmarks: central },
  lunch: { ...guild, buildings: { ...kitchens, teastall: { cost: 2, payout: 2, copies: 4 }, bakery: { cost: 3, numbers: [2, 3, 7, 8] } }, landmarks: civic, targetByCount: graded },

  mature,
  stock: { ...mature, buildings: stock },
  coops: { ...mature, landmarks: moderate, buildings: { ...stock, teastall: { cost: 1, numbers: [3, 4, 9] }, ranch: { cost: 4, duelCost: 2, copies: 3 } } },
  acreage: { ...mature, buildings: { ...stock, pawn: { cost: 6, payout: 3 }, tea: { cost: 3 }, rice: { cost: 4, duelCost: 2, copies: 3 } } },
  permit10: { ...mature, buildings: { ...stock, mine: { cost: 4 }, teastall: { cost: 1 } }, landmarks: moderate },
  stamp: { ...mature, buildings: { ...stock, mine: { cost: 4 }, teastall: { cost: 1 }, pawn: { cost: 6, payout: 3 } }, landmarks: moderate },

  banks,
  pantry: { ...banks, buildings: pantry },
  bazaar: { ...banks, buildings: bazaars },
  quay: { ...banks, buildings: { ...bazaars, pond: { cost: 4, payout: 3 } }, landmarks: boost },
  budget: { ...banks, buildings: { ...costlier, teastall: { cost: 1 }, rice: { cost: 4, duelCost: 1, copies: 4 }, ranch: { cost: 4, duelCost: 1, copies: 4 } }, landmarks: boost },
  quaylight: { ...banks, buildings: { ...bazaars, pond: { cost: 3 } }, landmarks: boost },

  charter,
  village: { ...charter, startCoins: seated },
  council: { ...charter, landmarks: civicSmall, startCoins: seated },
  coupon: { ...charter, buildings: { ...foodMarket, bakery: { numbers: [2, 3, 7, 8], cost: 4, duelCost: 2 } }, startCoins: seated },
  season: { ...charter, buildings: stallsLite, startCoins: seated },
  feast: { ...charter, buildings: { ...stallsLite, teastall: { cost: 1, numbers: [3, 4, 7] }, weaver: { cost: 4, payout: 1 } }, startCoins: seated },

  civic: { windmill: mill, buildings: light, landmarks: civic },
  permit: { windmill: mill, buildings: costlier, landmarks: civic },
  passbook: { windmill: mill, buildings: stable, landmarks: civic, startCoins: starterGold },
  levy: { windmill: mill, buildings: stable, landmarks: civic, startCoins: starterGold, target: 12 },
  licenses: { windmill: mill, buildings: costlier, target: 12 },
  licenses10: { windmill: mill, buildings: costlier },

  mill: { windmill: mill },
  supply: { windmill: mill, buildings: scarcity },
  crossing: { windmill: mill, buildings: { ...scarcity, ...pond } },
  lean: { windmill: mill, buildings: { ...lean, ...pond } },
  toll: { windmill: mill, buildings: { ...lean, ...pond }, landmarkAdd: 2 },
  narrow: { windmill: mill, buildings: { ...pond }, rowStalls: 3, landmarkAdd: 2 },
};
export const variant = process.env.VALLEY_VARIANT ?? 'base';
if (variant === 'v03') {
  const v = JSON.parse(readFileSync(new URL('./v03.json', import.meta.url), 'utf8'));
  if (v.rowStalls.low !== v.rowStalls.high || v.hardRoute[2] !== 'expert' || v.hardRoute[3] !== 'expert' || v.hardRoute[4] !== 'tactBroker') throw Error('Unsupported deployment config');
  variants.v03 = {
    buildings: v.buildings, landmarks: v.landmarks, windmill: v.windmill, startCoins: v.startCoins,
    rowStalls: v.rowStalls.low, targetByCount: v.targetFame
  };
}
if (!Object.hasOwn(variants, variant)) throw Error('Unknown variant ' + variant);
export const rules = variants[variant];
