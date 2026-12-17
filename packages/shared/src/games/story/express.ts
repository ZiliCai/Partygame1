import { actorName, best, finish, log, one, range, rankByScore, shuffle, storyEngine } from './engine.js';
import { RAIL_CARS, RAIL_WEATHER, executeRail, railMoves, rehearseRail, wind, windMoves } from './rail.js';
import type { ExpressBoard, Frame, Train } from './rail.js';
import type { Random } from './types.js';

interface Route extends Train {
  forecast: number[]; priority: number; beats: number; contracts: number[]; replay: Frame[]; limit: number;
}
function parcel(at: number, rng: Random, to = one(range(RAIL_CARS.length).filter((l) => at !== l), rng)) {
  return { to, value: 2 + Math.abs(at - to) };
}
function snap(d: Train, label: string, notes: string[]): Frame {
  return { label, notes, stock: structuredClone(d.stock), riders: structuredClone(d.riders) };
}
const stops = ['清晨报馆', '薄雾溪桥', '山腰花市', '风车小镇', '琥珀谷地', '云端总站'];
export const expressEngine = storyEngine<Route, ExpressBoard>({
  id: 'express', min: 2, max: 6, firstPhase: 'plan', randomMoveRate: 0.28,
  start(n, challenge, rng) {
    const riders = range(n).map((i) => {
      const car = 1 + i % 3;
      return { car, roof: false, bag: parcel(car, rng), score: 0, sent: 0, bonuses: 0 };
    });
    // A shuffled circuit makes every contract available from the face-up parcels at departure.
    const circuit = shuffle(range(RAIL_CARS.length), rng);
    const stock = range(RAIL_CARS.length).map((at) => {
      const to = circuit[(circuit.indexOf(at) + 1) % circuit.length];
      return [parcel(at, rng, to), parcel(at, rng)];
    });
    return {
      riders, stock,
      forecast: shuffle(range(6), rng), priority: one(range(n), rng),
      contracts: riders.map((p) => one(range(5).filter((l) => l !== p.bag.to), rng)),
      beats: challenge ? 3 : 2, replay: [], limit: 6,
    };
  },
  options: (s) => railMoves(s.data.beats),
  scene(s, i) {
    const { riders, stock, forecast, priority, beats, contracts, replay, limit } = s.data;
    const weather = forecast[s.round - 1];
    return {
      heading: stops[s.round - 1] + ' · 第 ' + s.round + ' / ' + limit + ' 站',
      excerpt: RAIL_WEATHER[weather].name + ' · 首拍后，' + RAIL_WEATHER[weather].text,
      prompt: '按顺序点满 ' + beats + ' 拍再发车。收发要在车内，包裹上的地名是目的地。',
      body: { riders, stock, weather, priority, beats, contract: i === null ? null : contracts[i], replay, limit },
    };
  },
  resolve(s, plans, rng) {
    const d = s.data, n = d.riders.length;
    const weather = d.forecast[s.round - 1];
    const order = range(n).map((i) => (d.priority + i) % n);
    d.replay = [snap(d, stops[s.round - 1] + ' · 整装', [])];
    for (const beat of range(d.beats)) {
      const notes: string[] = [];
      for (const i of order) {
        const result = executeRail(d, i, plans[i][beat], d.contracts[i], weather, (j) => actorName(s, j));
        notes.push(actorName(s, i) + result);
      }
      const label = '第 ' + (beat + 1) + ' 拍';
      d.replay.push(snap(d, label, notes));
      log(s, label + ' · ' + notes.join('，'));
      if (!beat) {
        if (weather === 4) order.reverse();
        const before = snap(d, '', []);
        wind(d, weather);
        // Say who the event moved, so a courier who "arrived" in beat one is not a mystery in beat two.
        const moved = windMoves(before, d, (j) => actorName(s, j));
        const said = moved.length ? moved : [RAIL_WEATHER[weather].text.replace(/。$/, '')];
        d.replay.push(snap(d, RAIL_WEATHER[weather].name, said));
        log(s, RAIL_WEATHER[weather].name + ' · ' + said.join('，'));
      }
    }
    if (s.round === d.limit) {
      const scores = rankByScore(d.riders.map((p) => ({ score: p.score, major: p.sent, minor: p.bonuses })), 1);
      finish(s, '云端的挂号章', '最晚的一封信赶在关门前送到了。总站把金色邮戳交给了' +
        scores.flatMap((p, i) => p.win ? [actorName(s, i)] : []).join('、') + '。明早，风还会把你们吹向下一站。',
        d.contracts.map((l, i) => actorName(s, i) + ' · 专送' + RAIL_CARS[l] + '，兑现 ' + d.riders[i].bonuses + ' 次'), scores);
    } else {
      d.priority = (d.priority + 1) % n;
      d.stock.forEach((a, i) => { while (a.length < 2) a.push(parcel(i, rng)); });
      s.round++;
    }
  },
  bot(v, level, rng) {
    const b = v.body, i = v.me!;
    return best(v.choices, (c) => {
      const { rider: p, notes } = rehearseRail(b, i, c.key);
      let score = (p.score - b.riders[i].score) * 4;
      if (p.bag) {
        const distance = Math.abs(p.car - p.bag.to);
        score += 3 - distance * 1.4 + (p.bag.value - 2) * 0.6 + (p.bag.to === b.contract ? 1 : 0);
        if (p.roof && distance <= 1) score -= 1;
      }
      if (level === 'hard') {
        score -= notes.filter((t) => /不能|还没|截了个空|无法/.test(t)).length * 1.5;
        if (!p.bag && b.stock[p.car][0]?.to === b.contract) score += 1.2;
        if (p.roof && !p.bag) score -= 1;
      }
      return score + rng() * (level === 'hard' ? 0.7 : level === 'normal' ? 4 : 6);
    }, rng).key;
  },
});
