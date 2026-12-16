import { describe, expect, it } from 'vitest';
import type { RoomSeat } from '../../types/common.js';
import type { GameEngine } from '../../engine/types.js';
import {
  archiveEngine, beaconEngine, duetEngine, expressEngine, galleryEngine, pilgrimEngine, rewindEngine, skyliftEngine,
  starlitEngine, undertowEngine, consistentCases, endingPaths, enumerateCases, makeDossiers, rehearseRail,
  type StoryAction, type StoryConfig, type StoryState, type StoryView,
} from './index.js';

function seats(n: number): RoomSeat[] {
  return Array.from({ length: n }, (_, seatIndex) => ({
    seatIndex, nickname: '玩家' + seatIndex, userId: 'player' + seatIndex, avatarId: 'a02',
    connected: true, ready: true, isBot: false, isHost: seatIndex === 0,
  }));
}
const standard = { mode: 'standard' } as const;
const dice = () => 0.35;
function wave<S, B>(engine: GameEngine<StoryState<S>, StoryAction, StoryConfig, StoryView<B>>,
  s: StoryState<S>, picks: string[], rng = dice) {
  return engine.getActiveSeats!(s).reduce((state, seat) => engine.applyAction(state, seat, {
    type: 'decide', step: s.step, key: picks[seat],
  }, rng).state, s);
}

describe('lantern fleet', () => {
  const e = skyliftEngine;
  it('prevents dimming with a ward, spends boosts once and keeps counts private', () => {
    const s = e.createInitialState(seats(4), standard, dice);
    const shade = s.data.crew.findIndex((p) => p.shade), ward = (shade + 1) % 4;
    const lane = s.data.fog;
    const picks = s.data.crew.map((_, i) => lane + ':' + (i === shade ? 'dim' : i === ward ? 'guard' : 'boost'));
    expect(() => wave(e, s, picks.map(() => lane + ':dim'))).toThrow();
    const next = wave(e, s, picks);
    expect(next.data.speed[lane]).toBe(5);
    expect(next.data.crew[ward].watch).toContain('1 位雾灵');
    expect(e.projectStateForViewer(next, null).body.mine).toBeNull();
    expect(e.projectStateForViewer(next, shade).body.mine?.watch).toBe('');
    const used = (shade + 2) % 4;
    expect(e.getLegalActions(next, used).some((a) => a.key.endsWith('boost'))).toBe(false);
  });
  it('only converts passengers at four or more, and forces rest on a cooperative boat', () => {
    for (const n of [1, 3, 4, 9]) {
      const s = e.createInitialState(seats(n), standard, dice);
      const i = s.data.crew.findIndex((p) => !p.shade);
      s.data.crew[i].mist = 2;
      const next = wave(e, s, s.players.map(() => s.data.fog + ':row'));
      expect(next.data.crew[i].shade).toBe(n >= 4);
      if (n < 4) expect(e.getLegalActions(next, i).every((a) => a.key.endsWith('guard'))).toBe(true);
    }
  });
});
describe('lost colours', () => {
  it('always removes exactly one exposure when the lights go out', () => {
    for (let n = 4; n <= 12; n++) {
      const a = galleryEngine.createInitialState(seats(n), standard, dice);
      const b = galleryEngine.createInitialState(seats(n), { mode: 'challenge' }, dice);
      expect(a.data.scans - b.data.scans).toBe(1);
    }
  });
  it('only the restorer and thief see the hiding place, and ink blocks the private analysis', () => {
    const e = galleryEngine, s = e.createInitialState(seats(6), standard, dice);
    const { keeper, thief, walls } = s.data;
    const key = String(walls[thief][0]);
    const scan = wave(e, s, s.players.map(() => key));
    const player = scan.players.findIndex((_, i) => i !== keeper && i !== thief);
    expect(e.projectStateForViewer(scan, player).body.secret).toBeNull();
    expect(e.projectStateForViewer(scan, null).body.secret).toBeNull();
    for (const i of [keeper, thief]) expect(e.projectStateForViewer(scan, i).body.secret).toBe(Number(key));
    const second = wave(e, scan, scan.players.map((_, i) => i === keeper ? '1' : key));
    expect(second.data.checks[player][0].match).toBeNull();
    const vote = wave(e, second, second.players.map((_, i) => i === keeper ? '2' : i === thief ? String(walls[player][0]) : key));
    expect(vote.data.checks[player][1].match).toBe(5);
    expect(e.projectStateForViewer(vote, null).body.checks).toEqual([]);
    expect(e.getActiveSeats!(vote)).not.toContain(keeper);
    const end = wave(e, vote, vote.players.map(() => key));
    expect(end.scores[thief].win).toBe(false);
    expect(end.scores[player].win).toBe(true);
  });
});
describe('snowline postal service', () => {
  const e = pilgrimEngine;
  it('uses the first tied vote from the rotating lead, not packet arrival', () => {
    const s = e.createInitialState(seats(2), standard, dice);
    s.data.lead = 1;
    const next = wave(e, s, ['0', '1']);
    expect(next.data.page).toBe('house');
    expect(next.data.lead).toBe(0);
    expect(next.data.items).toContain('半张照片');
  });
  it('has seven reachable endings, no empty scenes and no circular route', () => {
    const endings = new Set<string>(), visited = new Set<string>(), pages = new Set<string>();
    function visit(s: ReturnType<typeof e.createInitialState>) {
      if (s.ending) { endings.add(s.ending.title); return; }
      const fingerprint = JSON.stringify([s.data.page, s.data.items, s.data.hours, s.data.supplies, s.data.weather]);
      if (visited.has(fingerprint)) return;
      visited.add(fingerprint);
      pages.add(s.data.page);
      const actions = e.getLegalActions(s, 0);
      if (!actions.length || s.round > 11) throw new Error('No exit at ' + s.data.page);
      for (const a of actions) visit(e.applyAction(s, 0, a, dice).state);
    }
    for (const mode of ['standard', 'challenge'] as const) {
      for (const weather of [0.2, 0.8]) visit(e.createInitialState(seats(1), { mode }, () => weather));
    }
    expect(endings.size).toBe(7);
    expect([...endings].sort()).toEqual(endingPaths('pilgrim').map((p) => p.title).sort());
    expect([...pages]).toEqual(expect.arrayContaining(['relay', 'chimney', 'freight', 'night']));
  });
});
describe('abyssal currents', () => {
  it('honours charge and cooldown, protects a silent dive and prioritizes a full alarm', () => {
    const e = undertowEngine, s = e.createInitialState(seats(3), standard, dice);
    s.data.ray = 0;
    s.data.tide = 0;
    s.data.power = 2;
    const next = wave(e, s, ['0:arc', '0:hush', '3:dive']);
    expect(next.data.alarm).toBe(2);
    expect(next.data.signal).toBe(3);
    expect(next.data.hit).toEqual([2]);
    expect(next.data.power).toBe(0);
    expect(e.getLegalActions(next, 1).some((a) => a.key.startsWith('0:') || a.key.endsWith('hush'))).toBe(false);
    expect(e.projectStateForViewer(next, 0).body.charge).toBeNull();
    next.data.alarm = next.data.ceiling - 2;
    next.data.signal = next.data.target - 1;
    const end = wave(e, next, ['4:ping', '4:dive', '0:dive']);
    expect(end.scores[0].win).toBe(true);
  });
});
describe('railway plans', () => {
  it('opens with all contract destinations available and no same-car deliveries', () => {
    let seed = 1357;
    const rng = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
    for (let k = 0; k < 100; k++) {
      const { data } = expressEngine.createInitialState(seats(2 + k % 5), standard, rng);
      expect(data.stock.map(([p]) => p.to).sort()).toEqual([0, 1, 2, 3, 4]);
      data.stock.forEach((pile, at) => expect(pile.some((p) => p.to === at)).toBe(false));
      data.contracts.forEach((to, i) => expect(to).not.toBe(data.riders[i].bag?.to));
    }
  });
  it('hides unfinished plans, intercepts in priority order and records each frame separately', () => {
    const e = expressEngine, s = e.createInitialState(seats(2), standard, dice);
    s.data.priority = 0;
    s.data.forecast[0] = 2;
    s.data.riders[0].bag = null;
    s.data.riders[1].car = 1;
    s.data.riders[1].bag = { to: 2, value: 3 };
    s.data.contracts[0] = 2;
    const view = e.projectStateForViewer(s, 0);
    expect(rehearseRail(view.body, 0, 'SR').rider.car).toBe(2);
    expect(s.data.riders[0].car).toBe(1);
    const mid = e.applyAction(s, 0, { type: 'decide', step: 1, key: 'SR' }, dice).state;
    expect(e.projectStateForViewer(mid, 1).body.contract).toBe(s.data.contracts[1]);
    expect(e.projectStateForViewer(mid, 1).picked).toBeNull();
    const next = wave(e, mid, ['', 'UR']);
    expect(next.data.replay).toHaveLength(4);
    expect(next.data.replay[0].riders[0].bag).toBeNull();
    expect(next.data.riders[0].bag?.to).toBe(2);
    expect(next.data.riders[1].roof).toBe(false);
    const deliver = wave(e, next, ['PP', 'UU']);
    expect(deliver.data.riders[0].bonuses).toBe(1);
    expect(deliver.data.riders[0].score).toBeGreaterThanOrEqual(5);
  });
});

describe('stellar artisan', () => {
  it('keeps destinies secret, charges only the selected fuel and grants the shared road bonus', () => {
    const e = starlitEngine;
    const start = e.createInitialState(seats(2), standard, dice);
    const trial = wave(e, start, ['0', '0']);
    expect(e.projectStateForViewer(trial, null).body.fate).toBeNull();
    expect(e.projectStateForViewer(trial, 0).body.people[1]).not.toHaveProperty('fate');
    trial.data.chapters[0][0].dc = 5;
    trial.data.people[0].fire = 0;
    expect(e.getLegalActions(trial, 0).every((a) => a.key.endsWith(':0'))).toBe(true);
    const next = wave(e, trial, ['0:0', '0:2'], () => 0);
    expect(next.data.people[0].fame).toBeGreaterThan(0);
    expect(next.data.people[0].skills[0]).toBe(4);
    expect(next.data.people[0].fire).toBe(1);
    expect(next.data.people[1].fire).toBe(2);
  });
});
describe('duet', () => {
  it('uses earlier choices for the second scene and checks the opposite player on recall', () => {
    const e = duetEngine;
    const opening = wave(e, e.createInitialState(seats(2), standard, dice), ['0', '1']);
    expect(e.projectStateForViewer(opening, 0).body.wish?.id).toBe(0);
    expect(e.projectStateForViewer(opening, 1).body.wish?.id).toBe(1);
    expect(e.projectStateForViewer(opening, null).body.wish).toBeNull();
    const cat = wave(e, opening, ['0', '1']);
    const show = wave(e, opening, ['1', '1']);
    expect(e.projectStateForViewer(cat, 0).heading).not.toBe(e.projectStateForViewer(show, 0).heading);
    const recall = wave(e, wave(e, cat, ['0', '1']), ['0', '1']);
    expect(recall.phase).toBe('recall');
    expect(wave(e, recall, ['1', '0']).data.memories).toEqual([1, 1]);
    expect(wave(e, recall, ['0', '1']).data.memories).toEqual([0, 0]);
  });
});
describe('polar lighthouse', () => {
  it('publishes evidence, not the dissenter, then closes sabotage after a majority audit', () => {
    const e = beaconEngine, s = e.createInitialState(seats(3), standard, dice);
    s.data.crew.forEach((p, i) => { p.vow = i ? 0 : 4; });
    s.round = 2;
    s.data.stores = [8, 8, 9, 9];
    const first = wave(e, s, ['4', '1', '1']);
    expect(first.data.trail[0]).toContain(0);
    expect(first.data.stores.slice(0, 2)).toEqual([6, 9]);
    expect(e.projectStateForViewer(first, null).body.vow).toBeNull();
    expect(e.projectStateForViewer(first, 1).body.exposed).toBeNull();
    const audit = wave(e, wave(e, first, ['2', '0', '1']), ['0', '1', '1']);
    expect(audit.phase).toBe('audit');
    const next = wave(e, audit, ['pass', '0', '0']);
    expect(e.getLegalActions(next, 0).map((a) => a.key)).toEqual(['0','1','2','3']);
    expect(e.projectStateForViewer(next, 1).body.exposed).toBe(0);
  });
  it('turns shortages into damage and never credits a failed cooperative escape as a win', () => {
    const e = beaconEngine, s = e.createInitialState(seats(2), standard, dice);
    s.phase = 'crisis';
    s.data.stores = [0, 0, 2, 2];
    const loss = wave(e, s, ['0', '1']);
    expect(loss.ending).toBeTruthy();
    expect(e.extractMatchResult(loss).winnerSeatIndex).toBe(-1);
    expect(e.extractMatchResult(loss).participants.every((p) => p.rank > 1)).toBe(true);
  });
});
describe('midnight investigation', () => {
  it('builds a unique solvable case for all 100 possible answers over many shuffles', () => {
    let seed = 834;
    const rng = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
    for (const answer of enumerateCases()) {
      for (let run = 0; run < 10; run++) {
        const files = makeDossiers(answer, rng);
        expect(consistentCases(files)).toEqual([answer]);
        expect(consistentCases([files[0]]).length).toBeGreaterThan(1);
      }
    }
  });
  it('exchanges copies from the original hands, hides contents and enforces the mistake cost', () => {
    const e = archiveEngine, s = e.createInitialState(seats(2), standard, dice);
    const first = wave(e, s, ['file:1', 'file:2']);
    expect(e.projectStateForViewer(first, 0).body.files.map((f) => f.id)).toEqual([0, 1]);
    expect(e.projectStateForViewer(first, null).body.files.map((f) => f.id)).toEqual([0]);
    expect(e.projectStateForViewer(first, 0).body).not.toHaveProperty('answer');
    const next = wave(e, first, ['swap:1', 'file:3']);
    expect(next.data.owned).toEqual([[0, 1, 2], [0, 2, 1, 3]]);
    const wrong = wave(e, next, ['solve:4:4:3', 'file:4']);
    expect(wrong.data.cooling[0]).toBe(true);
    expect(e.getLegalActions(wrong, 0).every((a) => a.key.startsWith('file:'))).toBe(true);
    const end = wave(e, wrong, ['file:3', 'solve:' + wrong.data.answer.join(':')]);
    expect(e.extractMatchResult(end).winnerSeatIndex).toBe(1);
  });
  it('retains exact private feedback, shows the latest file and forbids repeat mistakes', () => {
    const e = archiveEngine, s = e.createInitialState(seats(2), standard, dice);
    const [a, b, c] = s.data.answer, answer = [a, b, (c + 1) % 4], key = 'solve:' + answer.join(':');
    const wrong = wave(e, wave(e, s, ['file:6', 'file:2']), [key, 'file:4']);
    const next = wave(e, wrong, ['file:1', 'file:5']);
    const me = e.projectStateForViewer(next, 0);
    expect(me.body.files.at(-1)?.id).toBe(1);
    expect(me.body.past).toEqual([{ answer, hits: 2 }]);
    expect(consistentCases(me.body.files, me.body.past)).toContainEqual(s.data.answer);
    expect(e.projectStateForViewer(next, 1).body.past).toEqual([]);
    expect(e.projectStateForViewer(next, null).body.past).toEqual([]);
    expect(me.choices.some((a) => a.key === key)).toBe(false);
    expect(e.getLegalActions(next, 1).some((a) => a.key === key)).toBe(true);
  });
});
describe('clock tower', () => {
  const e = rewindEngine;
  it('resets pressure and powers, preserves verified history and hides the script', () => {
    const s = e.createInitialState(seats(2), standard, dice);
    s.data.keeper = 0;
    s.data.key = [0, 0, 0];
    expect(e.projectStateForViewer(s, 1).body.key).toBeNull();
    expect(e.projectStateForViewer(s, null).body.key).toBeNull();
    expect(e.projectStateForViewer(s, 0).body.key).toEqual([0, 0, 0]);
    const day2 = wave(e, s, ['rush:0', 'ask:0']);
    expect(day2.data.possible[0]).toEqual([0]);
    expect(e.getLegalActions(day2, 1).some((a) => a.key.startsWith('ask:'))).toBe(false);
    const loop2 = wave(e, wave(e, day2, ['push:0', 'ease:1']), ['push:0', 'seal:1']);
    expect(loop2.data).toMatchObject({ loop: 2, hits: 0, pressure: [2, 2, 2, 2], charged: true });
    expect(loop2.data.trace).toHaveLength(3);
    expect(loop2.data.possible[0]).toEqual([0]);
    expect(loop2.data.research[1]).toBe(true);
  });
  it('resolves the final chain by category and never asks the keeper to vote', () => {
    const s = e.createInitialState(seats(4), standard, dice);
    s.phase = 'truth';
    s.data.keeper = 0;
    s.data.key = [2, 3, 1];
    expect(e.getActiveSeats!(s)).toEqual([1, 2, 3]);
    const end = wave(e, s, ['', '0:3:1', '2:0:1', '2:3:0']);
    expect(end.scores.map((x) => x.win)).toEqual([false,true,true,true]);
  });
});

describe('collectible endings', () => {
  it('reaches all six tea house conclusions through seven scenes and both recollections', () => {
    const paths = [
      '00 00 11 11 10 02 10 20 11 20', '00 00 10 01 10 20 10 12 11 22',
      '00 12 10 01 21 10 21 11 01 10', '00 10 10 22 20 10 00 22 10 00',
      '00 11 21 10 02 22 02 02 11 20', '00 20 00 22 20 11 00 12 02 11',
    ];
    const endings = paths.map((replies) => {
      let s = duetEngine.createInitialState(seats(2), standard, dice);
      for (const pair of replies.split(' ')) s = wave(duetEngine, s, [...pair]);
      return s.ending?.title;
    });
    expect(new Set(endings).size).toBe(6);
    expect(endings.sort()).toEqual(endingPaths('duet').map((p) => p.title).sort());
  });
  it('awards all three marks and the unfinished chart in solo play', () => {
    const titles = [0, 1, 2, -1].map((mark) => {
      const initial = starlitEngine.createInitialState(seats(1), standard, () => 0);
      let s = wave(starlitEngine, initial, ['3']);
      for (let j = 0; j < 6; j++) {
        const b = starlitEngine.projectStateForViewer(s, 0).body;
        const choice = mark < 0 ? '0:0' : b.trials.findIndex((t) => t.mark === mark) + ':1';
        s = wave(starlitEngine, s, [choice], () => mark < 0 ? 0 : 0.99);
      }
      return s.ending?.title;
    });
    expect(new Set(titles).size).toBe(4);
    expect(titles.sort()).toEqual(endingPaths('starlit').map((p) => p.title).sort());
  });
});
