import type { BotLevel } from '../../types/common.js';
import { monoGetMap, monoPassTolls } from './maps/index.js';
import { monoFestivalMultiplier, monoMetroTargets, monoPortCharge, monoRollRoutes } from './features.js';
import { MONO_BAIL_COST, MONO_BID_STEPS } from './board.js';
import {
  monoCalcRent,
  monoCanBuild,
  monoCanMortgage,
  monoCanSellHouse,
  monoCanUnmortgage,
  monoGroupHasHouses,
  monoGroupTiles,
  monoLiquidationCapacity,
  monoMortgageValue,
  monoOwnsFullGroup,
  monoUnmortgageCost,
} from './rules.js';
import type { MonoFeatureState, MonoMapDef, MonoAction, MonoTileState, MonoView } from './types.js';

const GROUP_PRIORITY: Record<string, number> = {
  orange: 1.38,
  red: 1.34,
  yellow: 1.26,
  green: 1.22,
  magenta: 1.2,
  blue: 1.15,
  sky: 1.06,
  brown: 0.92,
};

function tileStrategicValue(
  map: MonoMapDef,
  tiles: readonly MonoTileState[],
  seat: number,
  tileIdx: number,
  level: BotLevel,
  feat?: MonoFeatureState | null,
): number {
  const def = map.nodes[tileIdx];
  if (!def.price) return 0;
  let val = def.price;

  if (def.kind === 'station') {
    const myStations = map.nodes.filter(
      (t) => t.kind === 'station' && tiles[t.index].owner === seat,
    ).length;
    // Ports also collect ship fares, so they are worth more than a plain station.
    const port = map.features?.portFee?.ports.includes(tileIdx) ? 1.3 : 1;
    return val * (1.08 + myStations * 0.28) * port;
  }
  if (level !== 'easy' && monoFestivalMultiplier(map, feat, tileIdx) > 1) val *= 1.25;

  if (def.group) {
    const groupIds = monoGroupTiles(map, def.group);
    const myCount = groupIds.filter((i) => tiles[i].owner === seat).length;
    const oppCount = groupIds.filter(
      (i) => tiles[i].owner !== null && tiles[i].owner !== seat,
    ).length;
    if (level === 'hard') val *= GROUP_PRIORITY[def.group] ?? 1;
    if (myCount >= groupIds.length - 1 && oppCount === 0) val *= groupIds.length === 3 ? 2.35 : 1.9;
    else if (oppCount >= groupIds.length - 1) val *= 1.5;
    else if (oppCount > 0) val *= 0.8;
  }
  return val;
}

function maxOpponentDangerRent(view: MonoView, meSeat: number): number {
  const map = monoGetMap(view.mapId);
  let maxRent = 0;
  for (let i = 0; i < map.nodes.length; i++) {
    const st = view.tiles[i];
    if (st.owner !== null && st.owner !== meSeat && !st.mortgaged) {
      const r = monoCalcRent(map, view.tiles, i);
      if (r > maxRent) maxRent = r;
    }
  }
  return maxRent;
}

function chooseHardTrade(view: MonoView, meSeat: number, safetyReserve: number): MonoAction | null {
  const map = monoGetMap(view.mapId);
  if (view.tradesThisTurn > 0) return null;
  const me = view.players.find((p) => p.seatIndex === meSeat);
  if (!me || me.bankrupt || me.cash < safetyReserve + 100) return null;

  for (const tDef of map.nodes) {
    if (tDef.kind !== 'property' || !tDef.group || !tDef.price) continue;
    const groupIds = monoGroupTiles(map, tDef.group);
    const partnerTile = groupIds.find((i) => {
      const o = view.tiles[i].owner;
      return o !== null && o !== meSeat;
    });
    if (partnerTile === undefined) continue;
    const myOwnedInGroup = groupIds.filter((i) => view.tiles[i].owner === meSeat).length;
    if (myOwnedInGroup !== groupIds.length - 1) continue;
    if (view.tiles[partnerTile].mortgaged || monoGroupHasHouses(map, view.tiles, tDef.group)) continue;

    const partnerSeat = view.tiles[partnerTile].owner!;
    const partner = view.players.find((p) => p.seatIndex === partnerSeat);
    if (!partner || partner.bankrupt) continue;

    const wantDef = map.nodes[partnerTile];
    // Find a blocked singleton tile to sweeten the deal without giving partner a monopoly.
    const giveSingleton = map.nodes.findIndex((cand) => {
      const st = view.tiles[cand.index];
      if (st.owner !== meSeat || st.mortgaged || !cand.group) return false;
      if (monoOwnsFullGroup(map, view.tiles, meSeat, cand.group)) return false;
      if (monoGroupHasHouses(map, view.tiles, cand.group)) return false;
      const gIds = monoGroupTiles(map, cand.group);
      const partnerCount = gIds.filter((id) => view.tiles[id].owner === partnerSeat).length;
      return partnerCount === 0;
    });

    if (giveSingleton >= 0) {
      const givePrice = map.nodes[giveSingleton].price ?? 100;
      const cashDelta = Math.max(20, Math.round(((wantDef.price ?? 120) - givePrice) * 1.1 + 50));
      if (me.cash - cashDelta >= safetyReserve) {
        return {
          type: 'offer_trade',
          toSeat: partnerSeat,
          giveCash: cashDelta,
          wantCash: 0,
          giveTiles: [giveSingleton],
          wantTiles: [partnerTile],
        };
      }
    }

    const cashOffer = Math.round((wantDef.price ?? 120) * 1.35 + 40);
    if (me.cash - cashOffer >= safetyReserve) {
      return {
        type: 'offer_trade',
        toSeat: partnerSeat,
        giveCash: cashOffer,
        wantCash: 0,
        giveTiles: [],
        wantTiles: [partnerTile],
      };
    }
  }
  return null;
}

export function monoBot(
  view: MonoView,
  level: BotLevel,
  rng: () => number = Math.random,
): MonoAction | null {
  const map = monoGetMap(view.mapId);
  if (view.phase === 'finished') return null;

  if (view.phase === 'trade' && view.trade) {
    if (view.viewer !== view.trade.toSeat) return null;
    const tr = view.trade;
    const myVal = tr.wantTiles.reduce(
      (s, id) => s + tileStrategicValue(map, view.tiles, view.viewer!, id, level, view.feat),
      tr.wantCash,
    );
    const inVal = tr.giveTiles.reduce(
      (s, id) => s + tileStrategicValue(map, view.tiles, view.viewer!, id, level, view.feat),
      tr.giveCash,
    );

    const giftsMonopoly = tr.wantTiles.some((id) => {
      const grp = map.nodes[id]?.group;
      if (!grp) return false;
      const gTiles = monoGroupTiles(map, grp);
      return gTiles.every(
        (gt) => gt === id || view.tiles[gt].owner === tr.fromSeat || tr.wantTiles.includes(gt),
      );
    });

    if (level === 'easy') {
      return { type: inVal >= myVal * 0.65 ? 'accept_trade' : 'reject_trade' };
    }
    if (level === 'normal') {
      if (giftsMonopoly && inVal < myVal * 1.55) return { type: 'reject_trade' };
      return { type: inVal >= myVal + 35 ? 'accept_trade' : 'reject_trade' };
    }
    if (giftsMonopoly && inVal < myVal * 1.85) return { type: 'reject_trade' };
    return { type: inVal >= myVal * 1.15 + 25 ? 'accept_trade' : 'reject_trade' };
  }

  if (view.phase === 'auction' && view.auction) {
    const { tile, bidder, amount } = view.auction;
    if (bidder !== view.viewer) return null;
    const cash = view.players.find(p => p.seatIndex === bidder)!.cash;
    const price = map.nodes[tile].price!;
    if (level === 'easy' && rng() < 0.45) return { type: 'pass_bid' };
    const value = tileStrategicValue(map, view.tiles, bidder, tile, level, view.feat);
    const reserve = Math.min(180, Math.max(40, maxOpponentDangerRent(view, bidder) * 0.4));
    const ceiling = level === 'hard' ? Math.min(value * 1.15, cash - reserve) :
      level === 'normal' ? Math.min(price * 0.8, cash - 75) : price * (0.6 + rng());
    const bids = MONO_BID_STEPS.map(step => amount + step).filter(bid => bid <= cash && bid <= ceiling);
    if (!bids.length) return { type: 'pass_bid' };
    return { type: 'bid', amount: level === 'easy' ? bids[Math.floor(rng() * bids.length)] : bids[0] };
  }
  if (view.viewer === null || view.viewer !== (view.debt?.debtor ?? view.currentSeat)) return null;
  const seat = view.viewer;
  const me = view.players.find((p) => p.seatIndex === seat);
  if (!me || me.bankrupt) return null;

  if (view.phase === 'route' && view.lastDice) {
    const dice = view.lastDice[0] + view.lastDice[1];
    const routes = monoRollRoutes(map, view.feat, view.round, me.pos, dice);
    if (level === 'easy') return { type: 'choose_route', to: routes[Math.floor(rng() * routes.length)].to };
    const scored = routes.map(({ to, path }) => {
      const def = map.nodes[to];
      const rent = view.tiles[to].owner === seat ? 0 :
        Math.round(monoCalcRent(map, view.tiles, to, dice) * monoFestivalMultiplier(map, view.feat, to));
      const toll = monoPassTolls(map, path) + (monoPortCharge(map, view.tiles, seat, me.pos, path)?.amount ?? 0);
      let score = rng() * 12 - rent - (def.taxAmount ?? 0) - toll;
      if (level === 'hard') {
        const salary = path.some(i => map.banks.includes(i)) ? map.salary : 0;
        score += salary + (def.kind === 'free' ? view.pot : 0);
        if (def.kind === 'sight') score += map.sightBonus ?? 50;
        if (def.kind === 'gotojail') score -= 65;
        if (def.price && view.tiles[to].owner === null && me.cash + salary - toll >= def.price) {
          score += tileStrategicValue(map, view.tiles, seat, to, level, view.feat) - def.price * 0.65;
        }
      }
      return { to, score };
    });
    return { type: 'choose_route', to: scored.sort((a, b) => b.score - a.score)[0].to };
  }

  if (view.phase === 'metro') {
    const fare = map.features?.metro?.fare ?? 0;
    // Score each stop as if landing there: buying a free station is good, paying rent is bad.
    const stopScore = (tile: number, cost: number) => {
      const st = view.tiles[tile];
      if (st.owner === seat || st.mortgaged) return -cost;
      if (st.owner === null) {
        return me.cash - cost >= map.nodes[tile].price! + 60
          ? tileStrategicValue(map, view.tiles, seat, tile, level, view.feat) - map.nodes[tile].price! * 0.6 - cost : -cost;
      }
      return -monoCalcRent(map, view.tiles, tile, 7) - cost;
    };
    const stay = stopScore(me.pos, 0);
    if (level === 'easy') {
      const targets = monoMetroTargets(map, me.pos);
      return rng() < 0.3 ? { type: 'ride_metro', to: targets[Math.floor(rng() * targets.length)] } : { type: 'skip_metro' };
    }
    const best = monoMetroTargets(map, me.pos)
      .map(to => ({ to, score: stopScore(to, fare) }))
      .sort((a, b) => b.score - a.score)[0];
    return best && best.score > stay + 15 ? { type: 'ride_metro', to: best.to } : { type: 'skip_metro' };
  }

  if (view.phase === 'debt' && view.debt) {
    if (me.cash >= view.debt.amount) return { type: 'pay_debt' };
    if (monoLiquidationCapacity(map, me, view.tiles) < view.debt.amount) {
      return { type: 'bankrupt' };
    }

    const mortgagable: Array<{ tile: number; score: number }> = [];
    for (let i = 0; i < map.nodes.length; i++) {
      if (monoCanMortgage(map, view.tiles, seat, i) === null) {
        const grp = map.nodes[i].group;
        const isMono = grp ? monoOwnsFullGroup(map, view.tiles, seat, grp) : false;
        mortgagable.push({
          tile: i,
          score: (isMono ? 2000 : 0) + tileStrategicValue(map, view.tiles, seat, i, level, view.feat),
        });
      }
    }
    if (mortgagable.length > 0) {
      mortgagable.sort((a, b) => a.score - b.score);
      return { type: 'mortgage', tile: mortgagable[0].tile };
    }

    const sellable: Array<{ tile: number; score: number }> = [];
    for (let i = 0; i < map.nodes.length; i++) {
      if (monoCanSellHouse(map, view.tiles, seat, i) === null) {
        sellable.push({ tile: i, score: map.nodes[i].price ?? 0 });
      }
    }
    if (sellable.length > 0) {
      sellable.sort((a, b) => a.score - b.score);
      return { type: 'sell_house', tile: sellable[0].tile };
    }
    return { type: 'bankrupt' };
  }

  const danger = maxOpponentDangerRent(view, seat);
  const hardReserve = Math.min(260, Math.max(95, Math.round(danger * 0.55)));

  if (view.phase === 'roll') {
    if (me.inJail) {
      const unownedCount = view.tiles.filter(
        (t, idx) =>
          map.nodes[idx].price &&
          t.owner === null,
      ).length;
      const wantQuickOut =
        level === 'easy'
          ? true
          : level === 'normal'
            ? unownedCount >= 5 && view.round < 14
            : unownedCount >= 4 && danger < 140 && view.round < view.maxRounds * 0.65;

      if (wantQuickOut) {
        if (me.bailCards > 0) return { type: 'use_card' };
        if (me.cash >= MONO_BAIL_COST + (level === 'hard' ? 75 : 30)) return { type: 'pay_bail' };
      }
    }
    return { type: 'roll' };
  }

  if (view.phase === 'buy') {
    const def = map.nodes[me.pos];
    if (!def.price || me.cash < def.price) return { type: 'decline_buy' };

    if (level === 'easy') {
      // Easy bot passes ~25% of random properties and buys blindly without reserve otherwise.
      if (rng() < 0.25) return { type: 'decline_buy' };
      return { type: 'buy' };
    }

    const groupIds = def.group ? monoGroupTiles(map, def.group) : [];
    const completesGroup =
      def.group !== undefined &&
      groupIds.every((idx) => idx === def.index || view.tiles[idx].owner === seat);
    const blocksGroup =
      def.group !== undefined &&
      groupIds.filter((idx) => view.tiles[idx].owner !== null && view.tiles[idx].owner !== seat)
        .length >=
        groupIds.length - 1;

    if (level === 'normal') {
      const reserve = completesGroup ? 60 : 180;
      return { type: me.cash - def.price >= reserve ? 'buy' : 'decline_buy' };
    }

    // Hard: buys almost every unowned property early to prevent monopolies, keeping smart danger cushion.
    const buyBuffer = completesGroup || blocksGroup ? 20 : Math.min(180, Math.round(danger * 0.35));
    if (me.cash - def.price >= buyBuffer) return { type: 'buy' };
    if (completesGroup && me.cash >= def.price) return { type: 'buy' };
    return { type: 'decline_buy' };
  }

  if (view.phase === 'manage') {
    if (level === 'easy') {
      if (rng() < 0.15 && me.cash > 650) {
        for (let i = 0; i < map.nodes.length; i++) {
          if (monoCanBuild(map, view.tiles, me.cash, seat, i, view.bank) === null) {
            return { type: 'build', tile: i };
          }
        }
      }
      return { type: 'end_turn' };
    }

    const buildReserve = level === 'normal' ? 220 : hardReserve;
    const maxTargetHouses = level === 'normal' ? 3 : 4;

    const buildOptions: Array<{ tile: number; score: number }> = [];
    for (let i = 0; i < map.nodes.length; i++) {
      if (monoCanBuild(map, view.tiles, me.cash, seat, i, view.bank) === null) {
        const def = map.nodes[i];
        const curH = view.tiles[i].houses;
        if (curH >= maxTargetHouses && me.cash - (def.buildCost ?? 0) < buildReserve + 220) {
          continue;
        }
        const reqReserve = level === 'hard' && curH < 3 ? Math.max(70, Math.round(hardReserve * 0.65)) : buildReserve;
        if (me.cash - (def.buildCost ?? 0) >= reqReserve) {
          const prio = (def.group ? GROUP_PRIORITY[def.group] ?? 1 : 1) * monoFestivalMultiplier(map, view.feat, i);
          const levelBonus = curH < 3 ? 220 : curH === 3 ? 90 : 10;
          buildOptions.push({ tile: i, score: prio * 100 + levelBonus });
        }
      }
    }
    if (buildOptions.length > 0) {
      buildOptions.sort((a, b) => b.score - a.score);
      return { type: 'build', tile: buildOptions[0].tile };
    }

    // Hard: unmortgage mortgaged properties whenever cash exceeds safe cushion.
    for (let i = 0; i < map.nodes.length; i++) {
      if (monoCanUnmortgage(map, view.tiles, me.cash, seat, i) === null) {
        const cost = monoUnmortgageCost(map, i);
        const cushion = level === 'hard' ? hardReserve + 60 : 320;
        if (me.cash - cost >= cushion) {
          return { type: 'unmortgage', tile: i };
        }
      }
    }

    // Hard: only mortgage low-value singletons if far enough ahead on cash safety and missing 3rd house.
    if (level === 'hard' && view.round <= view.maxRounds - 6) {
      const readyMono = map.nodes.find(
        (t) =>
          t.kind === 'property' &&
          t.group &&
          monoOwnsFullGroup(map, view.tiles, seat, t.group) &&
          view.tiles[t.index].houses < 3 &&
          !view.tiles[t.index].mortgaged &&
          me.cash < (t.buildCost ?? 150) + hardReserve &&
          me.cash + 90 >= (t.buildCost ?? 150) + hardReserve,
      );
      if (readyMono) {
        for (let i = 0; i < map.nodes.length; i++) {
          const def = map.nodes[i];
          if (monoCanMortgage(map, view.tiles, seat, i) !== null) continue;
          if (def.group && monoOwnsFullGroup(map, view.tiles, seat, def.group)) continue;
          if (def.kind === 'station') continue;
          if (monoMortgageValue(map, i) >= 40) return { type: 'mortgage', tile: i };
        }
      }
    }

    if (level === 'hard') {
      const trade = chooseHardTrade(view, seat, hardReserve);
      if (trade) return trade;
    }

    return { type: 'end_turn' };
  }

  return null;
}
