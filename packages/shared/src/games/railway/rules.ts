import { RAIL_COLORS, RAIL_PARALLEL, RAIL_ROUTES, RAIL_TICKETS, type RailRoute } from './data.js';
import type { RailAction, RailHand, RailwayView } from './types.js';

export const RAIL_TURN_LIMIT = 600;

export function railAvailable(owners: (number | null)[], count: number, seat: number, id: number) {
  const parallel = RAIL_PARALLEL[id];
  return (
    owners[id] === null &&
    (parallel === undefined || owners[parallel] === null || (count >= 4 && owners[parallel] !== seat))
  );
}

export function railPayments(hand: RailHand, route: RailRoute): Extract<RailAction, { type: 'claim' }>[] {
  const actions: Extract<RailAction, { type: 'claim' }>[] = [];
  for (const color of route.color === 'gray' ? RAIL_COLORS : ([route.color] as const)) {
    for (
      let locos = Math.max(0, route.length - hand[color]);
      locos <= Math.min(hand.loco, route.length);
      locos++
    ) {
      // A payment entirely in locomotives only needs one representation.
      if (route.color === 'gray' && locos === route.length && color !== RAIL_COLORS[0]) continue;
      actions.push({ type: 'claim', route: route.id, color, locos });
    }
  }
  return actions;
}

export function railActions(v: RailwayView): RailAction[] {
  if (v.phase === 'finished' || v.viewer !== v.active || !v.hand) return [];
  if (v.phase === 'setup' || v.phase === 'choose') {
    const choices: RailAction[] = [];
    for (let mask = 1; mask < 1 << v.offer.length; mask++) {
      const ids = v.offer.filter((_, i) => mask & (1 << i));
      if (ids.length >= (v.phase === 'setup' ? 2 : 1)) choices.push({ type: 'keep', ids });
    }
    return choices;
  }
  const actions: RailAction[] = [];
  if (v.supply) actions.push({ type: 'blind' });
  v.market.forEach((color, slot) => {
    if (v.phase !== 'second' || color !== 'loco') actions.push({ type: 'face', slot });
  });
  if (v.phase === 'turn') {
    if (v.ticketsLeft) actions.push({ type: 'tickets' });
    const trains = v.players.find((p) => p.seatIndex === v.active)!.trains;
    for (const route of RAIL_ROUTES) {
      if (route.length <= trains && railAvailable(v.owners, v.players.length, v.active, route.id)) {
        actions.push(...railPayments(v.hand, route));
      }
    }
  }
  return actions.length ? actions : [{ type: 'pass' }];
}

export function railTicketStatus(owners: (number | null)[], seat: number, tickets: number[]) {
  const parent = new Map<string, string>();
  function root(city: string): string {
    while (parent.has(city)) city = parent.get(city)!;
    return city;
  }
  owners.forEach((owner, id) => {
    if (owner !== seat) return;
    const { a, b } = RAIL_ROUTES[id];
    const x = root(a),
      y = root(b);
    if (x !== y) parent.set(x, y);
  });
  return tickets.map((id) => ({ id, done: root(RAIL_TICKETS[id].a) === root(RAIL_TICKETS[id].b) }));
}

/** Enumerate undirected trails. Mark edges (not cities), so loops can feed back into a junction. */
export function railLongest(routes: RailRoute[]) {
  const adjacent = new Map<string, RailRoute[]>();
  for (const route of routes) {
    for (const city of [route.a, route.b]) {
      if (!adjacent.has(city)) adjacent.set(city, []);
      adjacent.get(city)!.push(route);
    }
  }
  let best = { longest: 0, path: [] as number[] };
  const used = new Set<number>(),
    trail: number[] = [];
  function visit(city: string, length: number) {
    if (length > best.longest) best = { longest: length, path: [...trail] };
    for (const route of adjacent.get(city)!) {
      if (used.has(route.id)) continue;
      used.add(route.id);
      trail.push(route.id);
      visit(city === route.a ? route.b : route.a, length + route.length);
      trail.pop();
      used.delete(route.id);
    }
  }
  for (const city of adjacent.keys()) visit(city, 0);
  return best;
}
