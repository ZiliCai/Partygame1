import type { BotLevel } from '../../types/common.js';
import { MONO_BAIL_COST, MONO_BOARD_SIZE, MONO_TILES } from './board.js';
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
import type { MonoAction, MonoColorGroup, MonoTileState, MonoView } from './types.js';

const GROUP_PRIORITY: Record<MonoColorGroup, number> = {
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
  tiles: readonly MonoTileState[],
  seat: number,
  tileIdx: number,
  level: BotLevel,
): number {
  const def = MONO_TILES[tileIdx];
  if (!def.price) return 0;
  let val = def.price;

  if (def.kind === 'station') {
    const myStations = MONO_TILES.filter(
      (t) => t.kind === 'station' && tiles[t.index].owner === seat,
    ).length;
    return val * (1.08 + myStations * 0.28);
  }

  if (def.group) {
    const groupIds = monoGroupTiles(def.group);
    const myCount = groupIds.filter((i) => tiles[i].owner === seat).length;
    const oppCount = groupIds.filter(
      (i) => tiles[i].owner !== null && tiles[i].owner !== seat,
    ).length;
    if (level === 'hard') val *= GROUP_PRIORITY[def.group];
    if (myCount >= groupIds.length - 1 && oppCount === 0) val *= 1.9;
    else if (oppCount >= groupIds.length - 1) val *= 1.5;
    else if (oppCount > 0) val *= 0.8;
  }
  return val;
}

function maxOpponentDangerRent(view: MonoView, meSeat: number): number {
  let maxRent = 0;
  for (let i = 0; i < MONO_BOARD_SIZE; i++) {
    const st = view.tiles[i];
    if (st.owner !== null && st.owner !== meSeat && !st.mortgaged) {
      const r = monoCalcRent(view.tiles, i);
      if (r > maxRent) maxRent = r;
    }
  }
  return maxRent;
}

function chooseHardTrade(view: MonoView, meSeat: number, safetyReserve: number): MonoAction | null {
  if (view.tradesThisTurn > 0) return null;
  const me = view.players.find((p) => p.seatIndex === meSeat);
  if (!me || me.bankrupt || me.cash < safetyReserve + 100) return null;

  for (const tDef of MONO_TILES) {
    if (tDef.kind !== 'property' || !tDef.group || !tDef.price) continue;
    const groupIds = monoGroupTiles(tDef.group);
    const partnerTile = groupIds.find((i) => {
      const o = view.tiles[i].owner;
      return o !== null && o !== meSeat;
    });
    if (partnerTile === undefined) continue;
    const myOwnedInGroup = groupIds.filter((i) => view.tiles[i].owner === meSeat).length;
    if (myOwnedInGroup !== groupIds.length - 1) continue;
    if (view.tiles[partnerTile].mortgaged || monoGroupHasHouses(view.tiles, tDef.group)) continue;

    const partnerSeat = view.tiles[partnerTile].owner!;
    const partner = view.players.find((p) => p.seatIndex === partnerSeat);
    if (!partner || partner.bankrupt) continue;

    const wantDef = MONO_TILES[partnerTile];
    // Find a blocked singleton tile to sweeten the deal without giving partner a monopoly.
    const giveSingleton = MONO_TILES.findIndex((cand) => {
      const st = view.tiles[cand.index];
      if (st.owner !== meSeat || st.mortgaged || !cand.group) return false;
      if (monoOwnsFullGroup(view.tiles, meSeat, cand.group)) return false;
      if (monoGroupHasHouses(view.tiles, cand.group)) return false;
      const gIds = monoGroupTiles(cand.group);
      const partnerCount = gIds.filter((id) => view.tiles[id].owner === partnerSeat).length;
      return partnerCount === 0;
    });

    if (giveSingleton >= 0) {
      const givePrice = MONO_TILES[giveSingleton].price ?? 100;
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
  if (view.phase === 'finished') return null;

  if (view.phase === 'trade' && view.trade) {
    if (view.viewer !== view.trade.toSeat) return null;
    const tr = view.trade;
    const myVal = tr.wantTiles.reduce(
      (s, id) => s + tileStrategicValue(view.tiles, view.viewer!, id, level),
      tr.wantCash,
    );
    const inVal = tr.giveTiles.reduce(
      (s, id) => s + tileStrategicValue(view.tiles, view.viewer!, id, level),
      tr.giveCash,
    );

    const giftsMonopoly = tr.wantTiles.some((id) => {
      const grp = MONO_TILES[id]?.group;
      if (!grp) return false;
      const gTiles = monoGroupTiles(grp);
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

  if (view.viewer === null || view.viewer !== view.currentSeat) return null;
  const seat = view.viewer;
  const me = view.players.find((p) => p.seatIndex === seat);
  if (!me || me.bankrupt) return null;

  if (view.phase === 'debt' && view.debt) {
    if (me.cash >= view.debt.amount) return { type: 'pay_debt' };
    if (monoLiquidationCapacity(me, view.tiles) < view.debt.amount) {
      return { type: 'bankrupt' };
    }

    const mortgagable: Array<{ tile: number; score: number }> = [];
    for (let i = 0; i < MONO_BOARD_SIZE; i++) {
      if (monoCanMortgage(view.tiles, seat, i) === null) {
        const grp = MONO_TILES[i].group;
        const isMono = grp ? monoOwnsFullGroup(view.tiles, seat, grp) : false;
        mortgagable.push({
          tile: i,
          score: (isMono ? 2000 : 0) + tileStrategicValue(view.tiles, seat, i, level),
        });
      }
    }
    if (mortgagable.length > 0) {
      mortgagable.sort((a, b) => a.score - b.score);
      return { type: 'mortgage', tile: mortgagable[0].tile };
    }

    const sellable: Array<{ tile: number; score: number }> = [];
    for (let i = 0; i < MONO_BOARD_SIZE; i++) {
      if (monoCanSellHouse(view.tiles, seat, i) === null) {
        sellable.push({ tile: i, score: MONO_TILES[i].price ?? 0 });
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
          (MONO_TILES[idx].kind === 'property' || MONO_TILES[idx].kind === 'station') &&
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
    const def = MONO_TILES[me.pos];
    if (!def.price || me.cash < def.price) return { type: 'decline_buy' };

    if (level === 'easy') {
      // Easy bot passes ~25% of random properties and buys blindly without reserve otherwise.
      if (rng() < 0.25) return { type: 'decline_buy' };
      return { type: 'buy' };
    }

    const groupIds = def.group ? monoGroupTiles(def.group) : [];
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
        for (let i = 0; i < MONO_BOARD_SIZE; i++) {
          if (monoCanBuild(view.tiles, me.cash, seat, i) === null) {
            return { type: 'build', tile: i };
          }
        }
      }
      return { type: 'end_turn' };
    }

    const buildReserve = level === 'normal' ? 220 : hardReserve;
    const maxTargetHouses = level === 'normal' ? 3 : 4;

    const buildOptions: Array<{ tile: number; score: number }> = [];
    for (let i = 0; i < MONO_BOARD_SIZE; i++) {
      if (monoCanBuild(view.tiles, me.cash, seat, i) === null) {
        const def = MONO_TILES[i];
        const curH = view.tiles[i].houses;
        if (curH >= maxTargetHouses && me.cash - (def.buildCost ?? 0) < buildReserve + 220) {
          continue;
        }
        const reqReserve = level === 'hard' && curH < 3 ? Math.max(70, Math.round(hardReserve * 0.65)) : buildReserve;
        if (me.cash - (def.buildCost ?? 0) >= reqReserve) {
          const prio = def.group ? GROUP_PRIORITY[def.group] : 1;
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
    for (let i = 0; i < MONO_BOARD_SIZE; i++) {
      if (monoCanUnmortgage(view.tiles, me.cash, seat, i) === null) {
        const cost = monoUnmortgageCost(i);
        const cushion = level === 'hard' ? hardReserve + 60 : 320;
        if (me.cash - cost >= cushion) {
          return { type: 'unmortgage', tile: i };
        }
      }
    }

    // Hard: only mortgage low-value singletons if far enough ahead on cash safety and missing 3rd house.
    if (level === 'hard' && view.round <= view.maxRounds - 6) {
      const readyMono = MONO_TILES.find(
        (t) =>
          t.kind === 'property' &&
          t.group &&
          monoOwnsFullGroup(view.tiles, seat, t.group) &&
          view.tiles[t.index].houses < 3 &&
          !view.tiles[t.index].mortgaged &&
          me.cash < (t.buildCost ?? 150) + hardReserve &&
          me.cash + 90 >= (t.buildCost ?? 150) + hardReserve,
      );
      if (readyMono) {
        for (let i = 0; i < MONO_BOARD_SIZE; i++) {
          const def = MONO_TILES[i];
          if (monoCanMortgage(view.tiles, seat, i) !== null) continue;
          if (def.group && monoOwnsFullGroup(view.tiles, seat, def.group)) continue;
          if (def.kind === 'station') continue;
          if (monoMortgageValue(i) >= 40) return { type: 'mortgage', tile: i };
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
