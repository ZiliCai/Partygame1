import { describe, expect, it } from 'vitest';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import {
  CIT_MAX_EVENTS,
  buildCitDeck,
  getDefaultCitConfig,
} from './data.js';
import {
  applyCit,
  citCurrentSeat,
  citadelsEngine,
  createCitState,
  projectCit,
} from './engine.js';
import { citDestroyCost, citRankScores, citScorePlayer } from './rules.js';
import { citBot } from './bot.js';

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

describe('富饶之城引擎', () => {
  it('66 张经典地区牌库完整，2–7 人开局与暗抽规则（国王不明置、2–3 人双角、7 人合池）正确', () => {
    expect(buildCitDeck()).toHaveLength(66);
    expect(() => createCitState(makeSeats(1), getDefaultCitConfig())).toThrow('2–7');
    expect(() => createCitState(makeSeats(8), getDefaultCitConfig())).toThrow('2–7');

    // 4-player & 5-player face-up discards NEVER include King (4)
    for (let seed = 1; seed <= 40; seed += 1) {
      const s4 = createCitState(makeSeats(4), getDefaultCitConfig(), mulberry32(seed));
      expect(s4.draft!.faceUpDiscards).toHaveLength(2);
      expect(s4.draft!.faceUpDiscards).not.toContain(4);
      expect(s4.draft!.pool).toHaveLength(5);

      const s5 = createCitState(makeSeats(5), getDefaultCitConfig(), mulberry32(seed + 100));
      expect(s5.draft!.faceUpDiscards).toHaveLength(1);
      expect(s5.draft!.faceUpDiscards).not.toContain(4);
      expect(s5.draft!.pool).toHaveLength(6);
    }

    // 2-player draft: each player ends up with 2 characters
    let s2 = createCitState(makeSeats(2), getDefaultCitConfig(), mulberry32(7));
    while (s2.phase === 'draft') {
      const seat = citCurrentSeat(s2)!;
      const d = s2.draft!;
      const act =
        d.step === 'pick'
          ? ({ type: 'draft_pick', charId: d.pool[0] } as const)
          : ({ type: 'draft_discard', charId: d.pool[0] } as const);
      s2 = applyCit(s2, seat, act, mulberry32(7));
    }
    expect(s2.players[0].characters).toHaveLength(2);
    expect(s2.players[1].characters).toHaveLength(2);

    // 7-player draft: 7th player sees 2 choices (last card + initial face-down discard)
    let s7 = createCitState(makeSeats(7), getDefaultCitConfig(), mulberry32(19));
    for (let i = 0; i < 6; i += 1) {
      const seat = citCurrentSeat(s7)!;
      s7 = applyCit(s7, seat, { type: 'draft_pick', charId: s7.draft!.pool[0] }, mulberry32(19));
    }
    expect(s7.phase).toBe('draft');
    expect(s7.draft!.pool).toHaveLength(2);
  });

  it('严格隐藏手牌、暗抽池、未现身角色与摸牌候选，观战者无隐私泄露', () => {
    const s = createCitState(makeSeats(4), getDefaultCitConfig(), mulberry32(33));
    const picker = citCurrentSeat(s)!;
    const other = (picker + 1) % 4;

    const pickerView = projectCit(s, picker);
    const otherView = projectCit(s, other);
    const specView = projectCit(s, null);

    expect(pickerView.draft?.myPool).toHaveLength(5);
    expect(otherView.draft?.myPool).toBeNull();
    expect(specView.draft?.myPool).toBeNull();
    expect(pickerView.myHand).toHaveLength(4);
    expect(specView.myHand).toBeNull();
    expect(specView.myCharacters).toBeNull();
    expect('deck' in specView).toBe(false);
    expect(specView.players.every((p) => !('hand' in p) && !('characters' in p))).toBe(true);
  });

  it('检验刺客、盗贼、国王皇冠、建筑师多建、军阀拆迁保护（堡垒/长城/主教）与墓地响应', () => {
    const s = createCitState(makeSeats(4), getDefaultCitConfig(), mulberry32(55));
    // Construct deterministic action state: seat 0 = Assassin(1), seat 1 = Thief(2), seat 2 = Bishop(5), seat 3 = Warlord(8)
    s.draft = null;
    s.players[0].characters = [1];
    s.players[1].characters = [2];
    s.players[2].characters = [5];
    s.players[2].gold = 5;
    s.players[2].city = [
      { cardId: 'keep', builtRound: 1 },
      { cardId: 'great_wall', builtRound: 1 },
      { cardId: 'manor', builtRound: 1 },
    ];
    s.players[3].characters = [8];
    s.players[3].gold = 6;
    s.players[0].city = [{ cardId: 'graveyard', builtRound: 1 }];
    s.players[0].gold = 2;

    // Start calling at 1 (Assassin)
    s.callingChar = 1;
    s.players[0].revealedChars = [1];
    s.turn = {
      charId: 1,
      seat: 0,
      incomeDone: false,
      drawOffer: [],
      buildsLeft: 1,
      abilityUsed: false,
      taxCollected: false,
      labUsed: false,
      smithyUsed: false,
    };
    s.phase = 'turn';

    // Declaring a target is optional: ending the turn right away is legal
    let st = applyCit(s, 0, { type: 'income_gold' });
    expect(citadelsEngine.getLegalActions(st, 0)).toContainEqual({ type: 'end_turn' });
    // Kill Bishop (5) -> Bishop loses Warlord protection!
    st = applyCit(st, 0, { type: 'assassinate', targetChar: 5 });
    st = applyCit(st, 0, { type: 'end_turn' });

    // Now Thief (seat 1) cannot target killed Bishop (5)
    expect(st.turn?.charId).toBe(2);
    expect(() => applyCit(st, 1, { type: 'steal', targetChar: 5 })).toThrow('不能偷取');
    st = applyCit(st, 1, { type: 'steal', targetChar: 8 });
    st = applyCit(st, 1, { type: 'income_gold' });
    st = applyCit(st, 1, { type: 'end_turn' });

    // Bishop (5) is skipped -> Warlord (8, seat 3) is called and robbed of all 6 gold!
    expect(st.turn?.charId).toBe(8);
    expect(st.players[3].gold).toBe(0);
    expect(st.players[1].gold).toBe(10); // 2 start + 2 income + 6 stolen

    // Give Warlord enough gold to test Keep (immune), Great Wall (+1 cost), and Graveyard response
    st.players[3].gold = 5;
    st = applyCit(st, 3, { type: 'income_gold' });
    // Keep cannot be destroyed
    expect(citDestroyCost(st, st.players[2], 'keep')).toBeNull();
    // Manor (cost 3) behind Great Wall costs 3 (not 2!)
    expect(citDestroyCost(st, st.players[2], 'manor')).toBe(3);

    st = applyCit(st, 3, { type: 'warlord_destroy', targetSeat: 2, cardId: 'manor' });
    // Graveyard owner (seat 0) gets prompted!
    expect(st.phase).toBe('graveyard');
    expect(st.graveyard?.seat).toBe(0);
    const beforeHand = st.players[0].hand.length;
    st = applyCit(st, 0, { type: 'graveyard_buy', buy: true });
    expect(st.phase).toBe('turn');
    expect(st.players[0].hand.length).toBe(beforeHand + 1);
    expect(st.players[0].hand).toContain('manor');
  });

  it('原版时机：军阀可先拆后领、可拆自己城里的建筑；建筑师领完资源才多摸 2 张；同分比末轮现身的最大角色', () => {
    const s = createCitState(makeSeats(3), getDefaultCitConfig(), mulberry32(77));
    s.draft = null;
    s.players[0].characters = [8, 3];
    s.players[0].revealedChars = [8];
    s.players[0].gold = 4;
    s.players[0].city = [{ cardId: 'tavern', builtRound: 1 }, { cardId: 'manor', builtRound: 1 }];
    s.callingChar = 8;
    s.turn = {
      charId: 8, seat: 0, incomeDone: false, drawOffer: [], buildsLeft: 1,
      abilityUsed: false, taxCollected: false, labUsed: false, smithyUsed: false,
    };
    s.phase = 'turn';
    const legal = citadelsEngine.getLegalActions(s, 0);
    expect(legal).toContainEqual({ type: 'warlord_destroy', targetSeat: 0, cardId: 'tavern' });
    const st = applyCit(s, 0, { type: 'warlord_destroy', targetSeat: 0, cardId: 'tavern' });
    expect(st.players[0].city.map((d) => d.cardId)).toEqual(['manor']);
    expect(st.players[0].gold).toBe(4);
    // Bots still never raze their own city
    for (let i = 0; i < 20; i += 1) {
      const act = citBot(projectCit(s, 0), i % 2 ? 'hard' : 'normal', mulberry32(i));
      if (act?.type === 'warlord_destroy') expect(act.targetSeat).not.toBe(0);
    }

    const a = createCitState(makeSeats(3), getDefaultCitConfig(), mulberry32(78));
    a.draft = null;
    a.players[1].characters = [7];
    a.callingChar = 6;
    a.phase = 'turn';
    a.turn = { ...s.turn!, charId: 6, seat: 2, incomeDone: true };
    a.players[2].characters = [6];
    const before = a.players[1].hand.length;
    let at = applyCit(a, 2, { type: 'end_turn' }, mulberry32(1));
    expect(at.turn?.charId).toBe(7);
    expect(at.players[1].hand.length).toBe(before);
    at = applyCit(at, 1, { type: 'income_gold' });
    expect(at.players[1].hand.length).toBe(before + 2);

    const tie = createCitState(makeSeats(2), getDefaultCitConfig(), mulberry32(79));
    tie.players[0].city = [{ cardId: 'palace', builtRound: 1 }];
    tie.players[1].city = [{ cardId: 'temple', builtRound: 1 }, { cardId: 'castle', builtRound: 1 }];
    tie.players[0].characters = [2, 8];
    tie.players[0].revealedChars = [2];
    tie.players[1].characters = [4, 5];
    tie.players[1].revealedChars = [4, 5];
    // Both on 5 points; seat 0 holds the Warlord but it was killed, so seat 1's Bishop wins.
    expect(citRankScores(tie)[0].seat).toBe(1);
  });

  it('终局计分准确计算地区造价、大学/龙门加分、五色奖励（含幽灵城）与率先建成奖', () => {
    const score = citScorePlayer(
      {
        seatIndex: 0,
        city: [
          { cardId: 'manor', builtRound: 1 },        // noble 3
          { cardId: 'temple', builtRound: 1 },       // religious 1
          { cardId: 'tavern', builtRound: 1 },       // trade 1
          { cardId: 'haunted_city', builtRound: 2 }, // unique 2 -> acts as military (built before final round 4)
          { cardId: 'university', builtRound: 3 },   // unique 6 + 2
          { cardId: 'castle', builtRound: 3 },       // noble 4
          { cardId: 'market', builtRound: 4 },       // trade 2
        ],
      },
      7,
      0,
      4,
    );
    expect(score.districtPoints).toBe(3 + 1 + 1 + 2 + 6 + 4 + 2);
    expect(score.uniqueBonus).toBe(2);
    expect(score.allColorsBonus).toBe(3);
    expect(score.firstFinishBonus).toBe(4);
    expect(score.total).toBe(19 + 2 + 3 + 4);
  });

  it('混合等级电脑在 2–7 人局中均能顺畅打完且不卡死、事件长度受限', () => {
    const levels: BotLevel[] = ['easy', 'normal', 'hard'];
    for (let n = 2; n <= 7; n += 1) {
      const rng = mulberry32(900 + n);
      let s = createCitState(makeSeats(n), { targetDistricts: 7 }, rng);
      let steps = 0;
      while (s.phase !== 'finished' && steps < 1200) {
        const seat = citCurrentSeat(s);
        expect(seat).not.toBeNull();
        const act = citadelsEngine.chooseBotAction(s, seat!, rng, levels[seat! % 3]);
        expect(act).not.toBeNull();
        s = applyCit(s, seat!, act!, rng);
        expect(s.events.length).toBeLessThanOrEqual(CIT_MAX_EVENTS);
        steps += 1;
      }
      expect(s.phase).toBe('finished');
      const res = citadelsEngine.extractMatchResult(s);
      expect(res.participants).toHaveLength(n);
    }
  });

  it('明置弃牌整轮可见，普通和高手电脑不会刺杀或偷窃明置的角色', () => {
    let checked = 0;
    for (const n of [4, 5]) {
      for (let g = 0; g < 30; g += 1) {
        const rng = mulberry32(3_000 + n * 100 + g);
        let s = createCitState(makeSeats(n), getDefaultCitConfig(), rng);
        let steps = 0;
        while (s.phase !== 'finished' && steps < 1500) {
          const seat = citCurrentSeat(s)!;
          const level: BotLevel = seat % 2 ? 'hard' : 'normal';
          const view = projectCit(s, seat);
          if (s.phase !== 'draft') {
            expect(view.roundFaceUp).toHaveLength(n === 4 ? 2 : 1);
            expect(projectCit(s, null).roundFaceUp).toEqual(s.roundFaceUp);
          }
          const act = citBot(view, level, rng)!;
          if (act.type === 'assassinate' || act.type === 'steal') {
            expect(s.roundFaceUp).not.toContain(act.targetChar);
            checked += 1;
          }
          s = applyCit(s, seat, act, rng);
          steps += 1;
        }
      }
    }
    expect(checked).toBeGreaterThan(50);
  }, 30_000);

  it('三档电脑强度满足 高手 > 普通 > 入门', () => {
    const games = 120;
    const levels: BotLevel[] = ['hard', 'normal', 'easy', 'normal'];
    const wins: Record<BotLevel, number> = { hard: 0, normal: 0, easy: 0 };
    const seatsPlayed: Record<BotLevel, number> = { hard: 0, normal: 0, easy: 0 };

    for (let i = 0; i < games; i += 1) {
      const rng = mulberry32(20_000 + i);
      const seatLvl: BotLevel[] = [0, 1, 2, 3].map((k) => levels[(k + i) % 4]);
      let s = createCitState(makeSeats(4), { targetDistricts: 7 }, rng);
      let steps = 0;
      while (s.phase !== 'finished' && steps < 900) {
        const seat = citCurrentSeat(s)!;
        const act = citBot(projectCit(s, seat), seatLvl[seat], rng)!;
        s = applyCit(s, seat, act, rng);
        steps += 1;
      }
      for (let seat = 0; seat < 4; seat += 1) {
        seatsPlayed[seatLvl[seat]] += 1;
        if (s.winnerSeat === seat) wins[seatLvl[seat]] += 1;
      }
    }

    const rHard = wins.hard / seatsPlayed.hard;
    const rNormal = wins.normal / seatsPlayed.normal;
    const rEasy = wins.easy / seatsPlayed.easy;
    expect(rHard).toBeGreaterThan(rNormal);
    expect(rNormal).toBeGreaterThan(rEasy);
  }, 60_000);
});
