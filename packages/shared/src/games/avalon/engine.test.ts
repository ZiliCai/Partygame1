import { describe, expect, it } from 'vitest';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import {
  AV_FACTION_COUNTS,
  AV_MAX_EVENTS,
  AV_MISSION_SIZES,
  avMissionFailsRequired,
  getDefaultAvConfig,
  resolveAvRoles,
} from './data.js';
import { applyAv, avActiveSeats, avalonEngine, createAvState, projectAv } from './engine.js';
import { avAssassinateTargets, avLadyTargets, avLeaderSeat } from './rules.js';
import { avBot } from './bot.js';
import type { AvConfig, AvState } from './types.js';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeSeats(n: number): RoomSeat[] {
  return Array.from({ length: n }, (_, i) => ({
    seatIndex: i,
    userId: `u${i}`,
    nickname: `玩家${i + 1}`,
    avatarId: 'a01',
    isBot: i > 0,
    isHost: i === 0,
    ready: true,
    connected: true,
  }));
}

/** Rule tests below jump straight from proposal to vote; discussion has its own test. */
const quiet = (extra: Partial<AvConfig> = {}): AvConfig => ({ ...getDefaultAvConfig(), discussion: false, ...extra });

function voteAll(s: AvState, approveFn: (seat: number) => boolean): AvState {
  let st = s;
  for (const seat of st.order) {
    st = applyAv(st, seat, { type: 'vote', approve: approveFn(seat) });
  }
  return st;
}

function runQuest(s: AvState, failSeats: number[] = []): AvState {
  let st = s;
  const fails = new Set(failSeats);
  for (const seat of st.proposedTeam) {
    st = applyAv(st, seat, { type: 'quest', success: !fails.has(seat) });
  }
  return st;
}

describe('阿瓦隆引擎', () => {
  it('为 5–10 人按原版配置阵营、任务人数与双败门槛', () => {
    for (let n = 5; n <= 10; n += 1) {
      const cfg = getDefaultAvConfig();
      const s = createAvState(makeSeats(n), cfg, mulberry32(100 + n));
      const [g, e] = AV_FACTION_COUNTS[n];
      expect(s.players.filter((p) => p.faction === 'good')).toHaveLength(g);
      expect(s.players.filter((p) => p.faction === 'evil')).toHaveLength(e);
      expect(s.missions.map((m) => m.size)).toEqual([...AV_MISSION_SIZES[n]]);
      expect(s.missions.map((m) => m.failsRequired)).toEqual([
        1,
        1,
        1,
        avMissionFailsRequired(n, 3),
        1,
      ]);
      expect(s.missions[3].failsRequired).toBe(n >= 7 ? 2 : 1);
      expect(s.rolesInPlay).toContain('merlin');
      expect(s.rolesInPlay).toContain('assassin');
    }

    // Rejects invalid player counts
    expect(() => createAvState(makeSeats(4), getDefaultAvConfig())).toThrow('5–10');
    expect(() => createAvState(makeSeats(11), getDefaultAvConfig())).toThrow('5–10');
  });

  it('严格执行夜晚视野（梅林、派西维尔、莫德雷德、奥伯伦）且不向旁观者和其他人泄露隐私', () => {
    const cfg: AvConfig = {
      preset: 'custom',
      percival: true,
      morgana: true,
      mordred: true,
      oberon: true,
      ladyOfLake: true,
      discussion: false,
    };
    const s = createAvState(makeSeats(10), cfg, mulberry32(77));
    expect(resolveAvRoles(10, cfg)).toEqual([
      'merlin',
      'percival',
      'servant',
      'servant',
      'servant',
      'servant',
      'assassin',
      'morgana',
      'mordred',
      'oberon',
    ]);

    const byRole = (r: string) => s.players.find((p) => p.role === r)!;
    const merlin = byRole('merlin');
    const percival = byRole('percival');
    const servant = byRole('servant');
    const assassin = byRole('assassin');
    const morgana = byRole('morgana');
    const mordred = byRole('mordred');
    const oberon = byRole('oberon');

    // Merlin sees Assassin, Morgana, Oberon — NOT Mordred!
    const merlinView = projectAv(s, merlin.seatIndex);
    expect(merlinView.myVision?.known[assassin.seatIndex]).toBe('evil');
    expect(merlinView.myVision?.known[morgana.seatIndex]).toBe('evil');
    expect(merlinView.myVision?.known[oberon.seatIndex]).toBe('evil');
    expect(merlinView.myVision?.known[mordred.seatIndex]).toBeUndefined();

    // Percival sees Merlin & Morgana as identical 'merlin_candidate'
    const percView = projectAv(s, percival.seatIndex);
    expect(percView.myVision?.known[merlin.seatIndex]).toBe('merlin_candidate');
    expect(percView.myVision?.known[morgana.seatIndex]).toBe('merlin_candidate');
    expect(Object.keys(percView.myVision?.known ?? {})).toHaveLength(2);

    // Servant & Oberon see nobody
    expect(Object.keys(projectAv(s, servant.seatIndex).myVision?.known ?? {})).toHaveLength(0);
    expect(Object.keys(projectAv(s, oberon.seatIndex).myVision?.known ?? {})).toHaveLength(0);

    // Assassin sees Morgana & Mordred, NOT Oberon
    const assView = projectAv(s, assassin.seatIndex);
    expect(assView.myVision?.known[morgana.seatIndex]).toBe('evil');
    expect(assView.myVision?.known[mordred.seatIndex]).toBe('evil');
    expect(assView.myVision?.known[oberon.seatIndex]).toBeUndefined();

    // Assassin CAN target Oberon (must not leak Oberon via legal target list!)
    const assTargets = avAssassinateTargets(s, assassin.seatIndex);
    expect(assTargets).toContain(oberon.seatIndex);
    expect(assTargets).not.toContain(morgana.seatIndex);
    expect(assTargets).not.toContain(mordred.seatIndex);
    expect(assTargets).not.toContain(assassin.seatIndex);

    // Spectator sees no roles, no vision, no votes
    const spec = projectAv(s, null);
    expect(spec.myVision).toBeNull();
    expect(spec.assassinSeat).toBeNull();
    expect(spec.players.every((p) => p.role === null && p.faction === null)).toBe(true);
    expect('votes' in spec).toBe(false);
    expect('questPlays' in spec).toBe(false);
  });

  it('检验投票隐藏、蓝方强制成功、非法操作报错、连续 5 次流局红方直胜', () => {
    let s = createAvState(makeSeats(5), quiet(), mulberry32(12));
    const leader = avLeaderSeat(s);
    const nonLeader = (leader + 1) % 5;

    // Illegal propose by non-leader or wrong team size
    expect(() => applyAv(s, nonLeader, { type: 'propose', team: [0, 1] })).toThrow('队长');
    expect(() => applyAv(s, leader, { type: 'propose', team: [0, 1, 2] })).toThrow('2 位');
    expect(() => applyAv(s, leader, { type: 'propose', team: [0, 0] })).toThrow('重复');

    // Propose valid team -> enters vote
    s = applyAv(s, leader, { type: 'propose', team: [0, 1] });
    expect(s.phase).toBe('vote');
    // Partial vote stays hidden from other players
    s = applyAv(s, 0, { type: 'vote', approve: false });
    expect(() => applyAv(s, 0, { type: 'vote', approve: true })).toThrow('已经投过票');
    const v0 = projectAv(s, 0);
    const v1 = projectAv(s, 1);
    expect(v0.myVote).toBe(false);
    expect(v1.myVote).toBeNull();
    expect(v1.players.find((p) => p.seatIndex === 0)!.acted).toBe(true);
    expect(v1.proposals).toHaveLength(0);

    // Reject 5 consecutive proposals -> Evil wins immediately
    for (const seat of [1, 2, 3, 4]) s = applyAv(s, seat, { type: 'vote', approve: false });
    expect(s.rejectTrack).toBe(1);
    expect(s.phase).toBe('propose');
    expect(s.proposals).toHaveLength(1);

    for (let k = 2; k <= 5; k += 1) {
      s = applyAv(s, avLeaderSeat(s), { type: 'propose', team: [0, 1] });
      s = voteAll(s, () => false);
    }
    expect(s.phase).toBe('finished');
    expect(s.winner).toBe('evil');
    expect(s.winReason).toBe('five_rejects');
    expect(() => applyAv(s, 0, { type: 'speak', say: { kind: 'good_team' } })).toThrow('对局已结束');
  });

  it('蓝方执行任务不能投失败；7 人局第 4 轮需 2 张失败才算任务失败', () => {
    let s = createAvState(makeSeats(7), quiet(), mulberry32(42));
    const goods = s.players.filter((p) => p.faction === 'good').map((p) => p.seatIndex);
    const evils = s.players.filter((p) => p.faction === 'evil').map((p) => p.seatIndex);

    // Missions 1, 2: Good passes; Mission 3: Evil fails (so 2-1, game reaches Mission 4)
    for (let m = 0; m < 3; m += 1) {
      const size = s.missions[m].size;
      const team = m === 2 ? [evils[0], ...goods.slice(0, size - 1)] : goods.slice(0, size);
      s = applyAv(s, avLeaderSeat(s), { type: 'propose', team });
      s = voteAll(s, () => true);
      expect(s.phase).toBe('quest');
      if (m === 0) {
        // Good cannot play fail
        expect(() => applyAv(s, goods[0], { type: 'quest', success: false })).toThrow('蓝方队员');
      }
      s = runQuest(s, m === 2 ? [evils[0]] : []);
    }
    expect(s.missionIndex).toBe(3);
    expect(s.missions[3].failsRequired).toBe(2);

    // Mission 4 (size 4, failsRequired 2): 1 Evil plays fail -> STILL PASSES!
    const team4 = [evils[0], goods[0], goods[1], goods[2]];
    s = applyAv(s, avLeaderSeat(s), { type: 'propose', team: team4 });
    s = voteAll(s, () => true);
    s = runQuest(s, [evils[0]]);
    expect(s.missions[3].failCount).toBe(1);
    expect(s.missions[3].status).toBe('success');
    // Now Good has 3 wins -> enters assassinate!
    expect(s.phase).toBe('assassinate');
    const assassin = s.players.find((p) => p.role === 'assassin')!;
    const merlin = s.players.find((p) => p.role === 'merlin')!;
    expect(projectAv(s, null).assassinSeat).toBe(assassin.seatIndex);

    // Assassin kills Merlin -> Evil steals victory!
    const hitState = applyAv(s, assassin.seatIndex, { type: 'assassinate', target: merlin.seatIndex });
    expect(hitState.phase).toBe('finished');
    expect(hitState.winner).toBe('evil');
    expect(hitState.winReason).toBe('assassinated');

    // Or Assassin misses -> Good wins!
    const wrongTarget = goods.find((g) => g !== merlin.seatIndex)!;
    const missState = applyAv(s, assassin.seatIndex, { type: 'assassinate', target: wrongTarget });
    expect(missState.phase).toBe('finished');
    expect(missState.winner).toBe('good');
    expect(missState.winReason).toBe('quests_and_safe');
    expect(projectAv(missState, null).players.every((p) => p.role !== null)).toBe(true);
  });

  it('湖中仙女在第 2、3、4 轮后触发，查验结果仅查验者可见且不重复查验已持有者', () => {
    const cfg: AvConfig = quiet({ ladyOfLake: true });
    let s = createAvState(makeSeats(6), cfg, mulberry32(99));
    expect(s.ladyHolder).toBe(s.order[(s.leaderPos - 1 + 6) % 6]);
    const goods = s.players.filter((p) => p.faction === 'good').map((p) => p.seatIndex);
    const evils = s.players.filter((p) => p.faction === 'evil').map((p) => p.seatIndex);

    // Mission 1 (index 0): Good passes -> no Lady
    s = applyAv(s, avLeaderSeat(s), { type: 'propose', team: goods.slice(0, 2) });
    s = voteAll(s, () => true);
    s = runQuest(s);
    expect(s.phase).toBe('propose');
    expect(s.missionIndex).toBe(1);

    // Mission 2 (index 1): Evil fails (score 1-1) -> triggers Lady!
    s = applyAv(s, avLeaderSeat(s), { type: 'propose', team: [evils[0], goods[0], goods[1]] });
    s = voteAll(s, () => true);
    s = runQuest(s, [evils[0]]);
    expect(s.phase).toBe('lady');

    const holder1 = s.ladyHolder!;
    const legal1 = avLadyTargets(s);
    expect(legal1).not.toContain(holder1);
    expect(() => applyAv(s, holder1, { type: 'lady', target: holder1 })).toThrow('只能查验');

    const target1 = legal1[0];
    s = applyAv(s, holder1, { type: 'lady', target: target1 });
    expect(s.phase).toBe('propose');
    expect(s.missionIndex).toBe(2);
    expect(s.ladyHolder).toBe(target1);

    // Privacy check: only holder1 sees the faction of target1
    const holderView = projectAv(s, holder1);
    const otherSeat = s.order.find((seat) => seat !== holder1)!;
    const otherView = projectAv(s, otherSeat);
    const specView = projectAv(s, null);
    expect(holderView.ladyChecks[0].faction).toBe(
      s.players.find((p) => p.seatIndex === target1)!.faction,
    );
    expect(otherView.ladyChecks[0].faction).toBeNull();
    expect(specView.ladyChecks[0].faction).toBeNull();
    expect(otherView.events.find((e) => e.kind === 'lady')).toMatchObject({ faction: null });
    expect(avLadyTargets(s)).not.toContain(holder1);
    expect(avLadyTargets(s)).not.toContain(target1);
  });

  it('提名后从队长起按座次轮流发言，发完才进入表决；只有当前发言人能交出发言权', () => {
    let s = createAvState(makeSeats(6), getDefaultAvConfig(), mulberry32(7));
    const leader = avLeaderSeat(s);
    s = applyAv(s, leader, { type: 'propose', team: [0, 1] });
    expect(s.phase).toBe('discuss');
    const expected = Array.from({ length: 6 }, (_, i) => s.order[(s.leaderPos + i) % 6]);
    expect(s.speakQueue).toEqual(expected);
    expect(avActiveSeats(s)).toEqual([leader]);

    const other = expected[1];
    expect(() => applyAv(s, other, { type: 'endSpeech' })).toThrow('还没轮到你');
    expect(() => applyAv(s, other, { type: 'vote', approve: true })).toThrow('不是投票');
    // Anyone may still chat while someone else holds the floor.
    s = applyAv(s, other, { type: 'speak', say: { kind: 'text', text: '我插一句' } });

    const floors: number[] = [];
    for (const seat of expected) {
      const before = s.seq;
      s = applyAv(s, seat, { type: 'endSpeech', say: seat === leader ? { kind: 'good_team' } : undefined });
      for (const e of s.events) if (e.seq > before && e.kind === 'floor') floors.push(e.seat);
    }
    expect(floors).toEqual(expected.slice(1));
    expect(s.phase).toBe('vote');
    expect(s.speakQueue).toEqual([]);
    expect(projectAv(s, null).speakQueue).toEqual([]);
    expect(s.speeches.some((sp) => sp.seat === leader && sp.kind === 'good_team')).toBe(true);

    // With discussion switched off the proposal goes straight to the vote.
    let q = createAvState(makeSeats(5), quiet(), mulberry32(7));
    q = applyAv(q, avLeaderSeat(q), { type: 'propose', team: [0, 1] });
    expect(q.phase).toBe('vote');
  });

  it('混合等级电脑在 5–10 人局中均能顺畅打完且不卡死、事件长度受限', () => {
    const levels: BotLevel[] = ['easy', 'normal', 'hard'];
    for (let n = 5; n <= 10; n += 1) {
      const rng = mulberry32(500 + n);
      const cfg: AvConfig = { ...getDefaultAvConfig(), ladyOfLake: n >= 7 };
      let s = createAvState(makeSeats(n), cfg, rng);
      let steps = 0;
      while (s.phase !== 'finished' && steps < 1200) {
        const active = avActiveSeats(s);
        expect(active.length).toBeGreaterThan(0);
        const seat = active[0];
        const act = avalonEngine.chooseBotAction(s, seat, rng, levels[seat % 3]);
        expect(act).not.toBeNull();
        s = applyAv(s, seat, act!, rng);
        expect(s.events.length).toBeLessThanOrEqual(AV_MAX_EVENTS);
        steps += 1;
      }
      expect(s.phase).toBe('finished');
      const res = avalonEngine.extractMatchResult(s);
      expect(res.participants).toHaveLength(n);
      const winners = res.participants.filter((p) => p.rank === 1);
      expect(winners.length).toBe(AV_FACTION_COUNTS[n][s.winner === 'good' ? 0 : 1]);
    }
  });

  it('三档电脑强度满足 高手 > 普通 > 入门（好人侧与坏人侧均成立）', () => {
    const playMatch = (
      n: number,
      goodLevel: BotLevel,
      evilLevel: BotLevel,
      seed: number,
    ): { winner: 'good' | 'evil'; assassinated: boolean } => {
      const rng = mulberry32(seed);
      let s = createAvState(makeSeats(n), getDefaultAvConfig(), rng);
      let steps = 0;
      while (s.phase !== 'finished' && steps < 1200) {
        const active = avActiveSeats(s);
        const seat = active[0];
        const faction = s.players.find((p) => p.seatIndex === seat)!.faction;
        const lvl = faction === 'good' ? goodLevel : evilLevel;
        const act = avBot(projectAv(s, seat), lvl, rng)!;
        s = applyAv(s, seat, act, rng);
        steps += 1;
      }
      return { winner: s.winner!, assassinated: s.winReason === 'assassinated' };
    };

    const games = 160;
    const goodWinRate = (gLvl: BotLevel, eLvl: BotLevel) => {
      let wins = 0;
      for (let i = 0; i < games; i += 1) {
        if (playMatch(6, gLvl, eLvl, 10_000 + i).winner === 'good') wins += 1;
      }
      return wins / games;
    };

    const gEasy = goodWinRate('easy', 'normal');
    const gNormal = goodWinRate('normal', 'normal');
    const gHard = goodWinRate('hard', 'normal');
    expect(gHard).toBeGreaterThan(gNormal);
    expect(gNormal).toBeGreaterThan(gEasy);

    const eEasy = 1 - goodWinRate('normal', 'easy');
    const eNormal = 1 - goodWinRate('normal', 'normal');
    const eHard = 1 - goodWinRate('normal', 'hard');
    expect(eHard).toBeGreaterThan(eNormal);
    expect(eNormal).toBeGreaterThan(eEasy);
  }, 60_000);
});
