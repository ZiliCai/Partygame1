import type { BotLevel } from '../../types/common.js';
import { RAIL_ADJ, RAIL_COLORS, RAIL_POINTS, RAIL_ROUTES, RAIL_TICKETS, type RailRoute } from './data.js';
import { railActions, railAvailable } from './rules.js';
import type { RailAction, RailHand, RailVisiblePlayer, RailwayView } from './types.js';

export const RAIL_BOT_DESCRIPTIONS: Record<BotLevel, string> = {
  easy: '先连最短的车票，爱摸暗牌。原路被占后，常会先铺别处。',
  normal: '沿车票收需要的颜色，遇到堵路会绕行。余车充足时偶尔再接一张票。',
  hard: '会把几张车票串起来铺，顺手延长自己的线路，留足车厢再接新票。',
};

function bestColor(r: RailRoute, hand: RailHand) {
  if (r.color !== 'gray') return r.color;
  return RAIL_COLORS.reduce((a, b) => (hand[a] >= hand[b] ? a : b));
}

/** Cheapest remaining connection on this viewer's board. Owned links cost zero. */
function plan(v: RailwayView, id: number, costs: number[]) {
  const t = RAIL_TICKETS[id],
    queue = new Set([t.a]);
  const distance = new Map([[t.a, 0]]),
    previous = new Map<string, RailRoute>();
  while (queue.size) {
    let city = '',
      cost = Infinity;
    for (const c of queue) {
      const d = distance.get(c)!;
      if (d < cost) {
        city = c;
        cost = d;
      }
    }
    if (city === t.b) break;
    queue.delete(city);
    for (const r of RAIL_ADJ.get(city)!) {
      const next = city === r.a ? r.b : r.a;
      const d = cost + costs[r.id];
      if (d >= (distance.get(next) ?? Infinity)) continue;
      distance.set(next, d);
      previous.set(next, r);
      queue.add(next);
    }
  }
  const routes: number[] = [];
  let end = t.b;
  while (previous.has(end)) {
    const r = previous.get(end)!;
    if (v.owners[r.id] !== v.viewer) routes.push(r.id);
    end = end === r.a ? r.b : r.a;
  }
  return { id, routes, distance: distance.get(t.b) ?? Infinity };
}

function ticketPoints(id: number) {
  return RAIL_TICKETS[id].points;
}

function planNextTicket(v: RailwayView, me: RailVisiblePlayer, hand: RailHand, beginner: boolean) {
  const unfinished = (me.tickets ?? [])
    .filter((t) => !t.done)
    .sort((a, b) => ticketPoints(a.id) - ticketPoints(b.id));
  if (!unfinished.length) return [];

  const available = (id: number) => railAvailable(v.owners, v.players.length, me.seatIndex, id);
  const costs = RAIL_ROUTES.map((r) => {
    if (v.owners[r.id] === v.viewer) return 0;
    // Beginners trace the printed map, even if an opponent already holds a link.
    if (beginner) return r.length;
    if (!available(r.id)) return Infinity;
    const missing = Math.max(0, r.length - hand[bestColor(r, hand)] - hand.loco);
    return r.length + 0.35 * missing;
  });
  for (const ticket of unfinished) {
    const { routes, distance } = plan(v, ticket.id, costs);
    if (beginner) {
      if (unfinished.length === 1 || routes.some(available)) return routes;
    } else if (Number.isFinite(distance)) {
      const trainsNeeded = routes.reduce((sum, id) => sum + RAIL_ROUTES[id].length, 0);
      if (trainsNeeded <= me.trains) return routes;
    }
  }
  return [];
}

export function railBot(v: RailwayView, level: BotLevel = 'normal', rng = Math.random): RailAction | null {
  const actions = railActions(v);
  if (!actions.length) return null;
  const me = v.players.find((p) => p.seatIndex === v.viewer)!;
  const hand = v.hand!;
  const claims = actions.filter((a) => a.type === 'claim');
  const draws = actions.filter((a) => a.type === 'face' || a.type === 'blind');
  const keep = actions.filter((a) => a.type === 'keep');
  if (level !== 'hard') {
    const beginner = level === 'easy';
    if (keep.length) {
      const sorted = [...v.offer].sort((a, b) => ticketPoints(a) - ticketPoints(b));
      const ids = [sorted[0]];
      if (v.phase === 'setup') {
        // The higher reward sometimes tempts a regular player into the longer second ticket.
        ids.push(!beginner && sorted.length > 2 && rng() < 0.36 ? sorted[2] : sorted[1]);
      }
      return { type: 'keep', ids };
    }

    const path = planNextTicket(v, me, hand, beginner);
    const targetClaims = claims.filter((a) => path.includes(a.route));
    if (targetClaims.length) {
      if (beginner) return targetClaims[Math.floor(rng() * targetClaims.length)];
      return targetClaims.sort(
        (a, b) => a.locos - b.locos || RAIL_ROUTES[b.route].length - RAIL_ROUTES[a.route].length,
      )[0];
    }

    const closing = v.remainingTurns !== null || v.players.some((p) => p.trains <= 6);
    if (
      !beginner &&
      v.phase === 'turn' &&
      v.ticketsLeft > 0 &&
      v.remainingTurns === null &&
      me.trains >= 22 &&
      v.players.every((p) => p.trains >= 15) &&
      me.tickets?.every((t) => t.done) &&
      rng() < 0.15
    ) return { type: 'tickets' };

    const sideClaim = beginner && rng() < 0.78
      ? claims[Math.floor(rng() * claims.length)]
      : claims.sort(
          (a, b) => RAIL_ROUTES[b.route].length - RAIL_ROUTES[a.route].length || a.locos - b.locos,
        )[0];
    if (sideClaim) {
      if (!draws.length || closing || me.handCount >= 11) return sideClaim;
      // While a ticket is open, save locomotives unless the diversion is worth at least ten points.
      const minLength = path.length ? (sideClaim.locos ? 5 : 4) : 3;
      if (beginner ? rng() < 0.17 : RAIL_ROUTES[sideClaim.route].length >= minLength) return sideClaim;
    }

    if (draws.length) {
      const wanted = new Map<string, number>();
      for (const id of path) {
        const r = RAIL_ROUTES[id];
        const color = bestColor(r, hand);
        const missing = r.length - hand[color] - hand.loco;
        if (missing > 0) wanted.set(color, Math.max(wanted.get(color) ?? 0, 5 - 0.4 * missing));
      }
      const blind = draws.find((a) => a.type === 'blind');
      if (beginner && blind && rng() < 0.44) return blind;
      const ranked = draws.map((a) => {
        const c = a.type === 'face' ? v.market[a.slot] : null;
        let value = 1;
        if (c === 'loco') value = hand.loco < 2 ? 4 : 1;
        else if (c) value = wanted.get(c) ?? (hand[c] < 6 ? hand[c] * 0.6 : 0);
        return { a, score: value + rng() };
      });
      return ranked.sort((a, b) => b.score - a.score)[0].a;
    }
    return sideClaim ?? actions[0];
  }

  const costs = RAIL_ROUTES.map((r) => {
    if (v.owners[r.id] === v.viewer) return 0;
    if (!railAvailable(v.owners, v.players.length, me.seatIndex, r.id)) return Infinity;
    const missing = Math.max(0, r.length - hand[bestColor(r, hand)] - hand.loco);
    return r.length + 0.65 * missing + 0.8;
  });
  if (keep.length) {
    const ranked = v.offer.map((id) => plan(v, id, costs));
    const distanceWeight = v.phase === 'choose' ? 1.65 : 1.12;
    const values = new Map(ranked.map((p) => [p.id, ticketPoints(p.id) - p.distance * distanceWeight]));
    function value(ids: number[]) {
      let score = ids.reduce((sum, id) => sum + values.get(id)!, 0);
      const seen = new Set<number>();
      for (const id of ids)
        for (const r of ranked.find((p) => p.id === id)!.routes) {
          if (seen.has(r)) score += RAIL_ROUTES[r].length * 0.9;
          seen.add(r);
        }
      return score;
    }
    return keep.sort((a, b) => value(b.ids) - value(a.ids))[0];
  }

  const targets = new Map<number, number>();
  for (const t of me.tickets ?? []) {
    if (t.done) continue;
    const p = plan(v, t.id, costs);
    if (p.routes.reduce((n, id) => n + RAIL_ROUTES[id].length, 0) > me.trains) continue;
    const priority = 10 + Math.min(5, RAIL_TICKETS[t.id].points / Math.max(1, p.routes.length));
    for (const id of p.routes) targets.set(id, (targets.get(id) ?? 0) + priority);
  }
  const ownedCities = new Set<string>();
  for (const r of RAIL_ROUTES)
    if (v.owners[r.id] === v.viewer) {
      ownedCities.add(r.a);
      ownedCities.add(r.b);
    }
  function value(r: RailRoute) {
    const adjacent = ownedCities.has(r.a) || ownedCities.has(r.b);
    return (targets.get(r.id) ?? 0) + (RAIL_POINTS[r.length] / r.length) * 2 + (adjacent ? 1.5 : 0);
  }
  const claim = claims
    .map((a) => ({ a, score: value(RAIL_ROUTES[a.route]) - a.locos * 0.62 + rng() * 0.4 }))
    .sort((a, b) => b.score - a.score)[0];
  const closing = v.remainingTurns !== null || me.trains <= 6;
  if (
    claim &&
    (targets.has(claim.a.route) ||
      closing ||
      me.handCount >= 13 ||
      !draws.length ||
      (!targets.size && (RAIL_ROUTES[claim.a.route].length >= 4 || me.handCount >= 9)))
  )
    return claim.a;
  if (
    !targets.size &&
    !closing &&
    me.trains >= 22 &&
    (me.tickets ?? []).every((t) => t.done) &&
    v.players.every((p) => p.trains >= 17) &&
    v.ticketsLeft &&
    v.phase === 'turn'
  )
    return { type: 'tickets' };
  const wanted: Partial<Record<keyof RailHand, number>> = {};
  for (const r of RAIL_ROUTES) {
    if (!Number.isFinite(costs[r.id]) || !costs[r.id] || r.length > me.trains) continue;
    const c = bestColor(r, hand);
    const missing = r.length - hand[c] - hand.loco;
    if (missing <= 0) continue;
    wanted[c] = Math.max(wanted[c] ?? 0, value(r) / (1 + 0.28 * missing));
  }
  if (draws.length) {
    return draws
      .map((a) => {
        const c = a.type === 'face' ? v.market[a.slot] : null;
        const value =
          c === null
            ? 2.8
            : c === 'loco'
              ? hand.loco < 2
                ? Math.max(4, ...Object.values(wanted)) * 0.8
                : 2
              : (wanted[c] ?? 0);
        return { a, score: value + rng() * 0.5 };
      })
      .sort((a, b) => b.score - a.score)[0].a;
  }
  return claim?.a ?? actions[0];
}
