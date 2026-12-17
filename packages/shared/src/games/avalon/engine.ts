import type { GameEngine } from '../../engine/types.js';
import type { BotLevel, MatchParticipantResult, RoomSeat } from '../../types/common.js';
import {
  AV_FACTION_COUNTS,
  AV_MAX_EVENTS,
  AV_MAX_LOG,
  AV_MAX_PLAYERS,
  AV_MAX_REJECTS,
  AV_MAX_SPEAK_PER_STEP,
  AV_MAX_SPEECHES,
  AV_MIN_PLAYERS,
  AV_MISSION_SIZES,
  AV_MISSIONS_TO_WIN,
  AV_ROLES,
  AV_WIN_REASON_TEXT,
  avMissionFailsRequired,
  avRoleFaction,
  getDefaultAvConfig,
  normalizeAvConfig,
  resolveAvRoles,
} from './data.js';
import {
  avAssassinateTargets,
  avComputeVision,
  avCurrentMission,
  avEvilWins,
  avGoodWins,
  avLadyTargets,
  avLeaderSeat,
  avRenderSay,
  avValidateTeam,
} from './rules.js';
import type {
  AvAction,
  AvConfig,
  AvEvent,
  AvFaction,
  AvMissionRecord,
  AvPlayer,
  AvPublicPlayer,
  AvSayInput,
  AvSpeech,
  AvState,
  AvView,
  AvWinReason,
} from './types.js';
import { avBot } from './bot.js';

function clone<T>(x: T): T {
  return structuredClone(x);
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function nameOf(s: AvState, seat: number): string {
  return s.players.find((p) => p.seatIndex === seat)?.nickname ?? '';
}

function pushLog(s: AvState, line: string): void {
  s.log.push(line);
  if (s.log.length > AV_MAX_LOG) s.log.splice(0, s.log.length - AV_MAX_LOG);
}

type DistributiveOmit<T, K extends keyof T> = T extends unknown ? Omit<T, K> : never;

function pushEvent(s: AvState, ev: DistributiveOmit<AvEvent, 'seq' | 'mission'>): void {
  s.seq += 1;
  s.events.push({ ...ev, seq: s.seq, mission: s.missionIndex } as AvEvent);
  if (s.events.length > AV_MAX_EVENTS) s.events.splice(0, s.events.length - AV_MAX_EVENTS);
}

function recordSpeech(s: AvState, seat: number, say: AvSayInput): void {
  const rendered = avRenderSay(say, s.players, seat);
  const seq = s.seq + 1;
  const speech: AvSpeech = {
    seq,
    mission: s.missionIndex,
    seat,
    kind: say.kind,
    target: rendered.target,
    faction: rendered.faction,
    text: rendered.text,
  };
  s.speeches.push(speech);
  if (s.speeches.length > AV_MAX_SPEECHES) {
    s.speeches.splice(0, s.speeches.length - AV_MAX_SPEECHES);
  }
  pushEvent(s, { kind: 'speak', speech });
}

function finishGame(s: AvState, winner: AvFaction, reason: AvWinReason): void {
  s.phase = 'finished';
  s.winner = winner;
  s.winReason = reason;
  for (const p of s.players) {
    p.stats.won = p.faction === winner ? 1 : 0;
  }
  pushEvent(s, { kind: 'finish', winner, reason });
  pushLog(s, `对局结束：${AV_WIN_REASON_TEXT[reason]}`);
}

export function createAvState(
  seats: RoomSeat[],
  config: AvConfig,
  rng: () => number = Math.random,
): AvState {
  const n = seats.length;
  if (n < AV_MIN_PLAYERS || n > AV_MAX_PLAYERS) {
    throw new Error(`圆桌暗影需要 ${AV_MIN_PLAYERS}–${AV_MAX_PLAYERS} 位玩家`);
  }
  const cfg = normalizeAvConfig(config);
  const rolesInPlay = resolveAvRoles(n, cfg);
  const dealtRoles = shuffle(rolesInPlay, rng);
  const sortedSeats = [...seats].sort((a, b) => a.seatIndex - b.seatIndex);
  const order = sortedSeats.map((s) => s.seatIndex);

  const players: AvPlayer[] = sortedSeats.map((seat, idx) => {
    const role = dealtRoles[idx];
    return {
      seatIndex: seat.seatIndex,
      userId: seat.userId,
      nickname: seat.nickname,
      avatarId: seat.avatarId,
      isBot: seat.isBot,
      role,
      faction: avRoleFaction(role),
      stats: {
        won: 0,
        questsJoined: 0,
        questsPassed: 0,
        questsFailed: 0,
        approvedEvilTeams: 0,
        assassinatedMerlin: 0,
      },
    };
  });

  const sizes = AV_MISSION_SIZES[n];
  const missions: AvMissionRecord[] = sizes.map((size, index) => ({
    index,
    size,
    failsRequired: avMissionFailsRequired(n, index),
    status: 'pending',
    leader: null,
    team: [],
    successCount: 0,
    failCount: 0,
  }));

  const leaderPos = Math.floor(rng() * n);
  const firstLeader = order[leaderPos];
  const ladyHolder = cfg.ladyOfLake ? order[(leaderPos - 1 + n) % n] : null;
  const [goodCount, evilCount] = AV_FACTION_COUNTS[n];

  const state: AvState = {
    config: cfg,
    rolesInPlay,
    phase: 'propose',
    players,
    order,
    leaderPos,
    missionIndex: 0,
    rejectTrack: 0,
    missions,
    proposedTeam: [],
    speakQueue: [],
    votes: {},
    questPlays: {},
    proposals: [],
    ladyHolder,
    ladyHistory: ladyHolder !== null ? [ladyHolder] : [],
    ladyChecks: [],
    speeches: [],
    speakCounts: {},
    assassinTarget: null,
    winner: null,
    winReason: null,
    seq: 0,
    events: [],
    log: [],
  };

  pushEvent(state, { kind: 'start', roles: rolesInPlay, firstLeader });
  pushLog(
    state,
    `开局：${n} 人局（${goodCount} 蓝 ${evilCount} 红），随机由 ${nameOf(state, firstLeader)} 担任首任队长` +
      (ladyHolder !== null ? `，湖中仙女交给 ${nameOf(state, ladyHolder)}` : ''),
  );
  return state;
}

export function avActiveSeats(state: AvState): number[] {
  switch (state.phase) {
    case 'propose':
      return [avLeaderSeat(state)];
    case 'discuss':
      return state.speakQueue.length ? [state.speakQueue[0]] : [];
    case 'vote':
      return state.order.filter((seat) => !(seat in state.votes));
    case 'quest':
      return state.proposedTeam.filter((seat) => !(seat in state.questPlays));
    case 'lady':
      return state.ladyHolder !== null ? [state.ladyHolder] : [];
    case 'assassinate': {
      const assassin = state.players.find((p) => p.role === 'assassin');
      return assassin ? [assassin.seatIndex] : [];
    }
    case 'finished':
      return [];
  }
}

export function avLegalActions(state: AvState, seatIndex: number): AvAction[] {
  if (state.phase === 'finished') return [];
  const player = state.players.find((p) => p.seatIndex === seatIndex);
  if (!player) return [];

  if (state.phase === 'propose') {
    if (avLeaderSeat(state) !== seatIndex) return [];
    const size = avCurrentMission(state).size;
    // Enumerate combinations of `size` seats from `order`
    const combos: AvAction[] = [];
    const cur: number[] = [];
    const dfs = (start: number) => {
      if (cur.length === size) {
        combos.push({ type: 'propose', team: [...cur] });
        return;
      }
      for (let i = start; i <= state.order.length - (size - cur.length); i += 1) {
        cur.push(state.order[i]);
        dfs(i + 1);
        cur.pop();
      }
    };
    dfs(0);
    return combos;
  }

  if (state.phase === 'discuss') {
    return state.speakQueue[0] === seatIndex ? [{ type: 'endSpeech' }] : [];
  }

  if (state.phase === 'vote') {
    if (seatIndex in state.votes) return [];
    return [
      { type: 'vote', approve: true },
      { type: 'vote', approve: false },
    ];
  }

  if (state.phase === 'quest') {
    if (!state.proposedTeam.includes(seatIndex) || seatIndex in state.questPlays) return [];
    if (player.faction === 'good') return [{ type: 'quest', success: true }];
    return [
      { type: 'quest', success: true },
      { type: 'quest', success: false },
    ];
  }

  if (state.phase === 'lady') {
    if (state.ladyHolder !== seatIndex) return [];
    return avLadyTargets(state).map((target) => ({ type: 'lady', target }));
  }

  if (state.phase === 'assassinate') {
    if (player.role !== 'assassin') return [];
    return avAssassinateTargets(state, seatIndex).map((target) => ({ type: 'assassinate', target }));
  }

  return [];
}

export function applyAv(
  state: AvState,
  seatIndex: number,
  action: AvAction,
  _rng: () => number = Math.random,
): AvState {
  if (state.phase === 'finished') throw new Error('对局已结束');
  const s = clone(state);
  const player = s.players.find((p) => p.seatIndex === seatIndex);
  if (!player) throw new Error('你不在本局座位中');

  if (action.type === 'speak') {
    const used = s.speakCounts[seatIndex] ?? 0;
    if (used >= AV_MAX_SPEAK_PER_STEP) {
      throw new Error('这一步已经发过不少消息了，先推进局势吧');
    }
    recordSpeech(s, seatIndex, action.say);
    s.speakCounts[seatIndex] = used + 1;
    return s;
  }

  switch (action.type) {
    case 'propose': {
      if (s.phase !== 'propose') throw new Error('现在不是选队阶段');
      const leader = avLeaderSeat(s);
      if (seatIndex !== leader) throw new Error('只有当前队长可以提名队员');
      const check = avValidateTeam(s, action.team);
      if (!check.ok) throw new Error(check.error);

      s.proposedTeam = check.team;
      s.votes = {};
      s.speakCounts = {};
      const attempt = s.rejectTrack + 1;
      pushEvent(s, { kind: 'propose', leader, team: check.team, attempt });
      pushLog(
        s,
        `第 ${s.missionIndex + 1} 轮（第 ${attempt} 次组队）：${nameOf(s, leader)} 提名 ${check.team.map((t) => nameOf(s, t)).join('、')}`,
      );
      if (action.say) recordSpeech(s, seatIndex, action.say);
      if (s.config.discussion) {
        const n = s.order.length;
        s.speakQueue = Array.from({ length: n }, (_, i) => s.order[(s.leaderPos + i) % n]);
        s.phase = 'discuss';
        pushEvent(s, { kind: 'floor', seat: s.speakQueue[0] });
      } else {
        s.phase = 'vote';
      }
      return s;
    }

    case 'endSpeech': {
      if (s.phase !== 'discuss') throw new Error('现在不是轮流发言阶段');
      if (s.speakQueue[0] !== seatIndex) throw new Error('还没轮到你发言');
      if (action.say) recordSpeech(s, seatIndex, action.say);
      s.speakQueue.shift();
      if (s.speakQueue.length) {
        pushEvent(s, { kind: 'floor', seat: s.speakQueue[0] });
      } else {
        s.speakCounts = {};
        s.phase = 'vote';
      }
      return s;
    }

    case 'vote': {
      if (s.phase !== 'vote') throw new Error('现在不是投票阶段');
      if (seatIndex in s.votes) throw new Error('你已经投过票了');
      s.votes[seatIndex] = Boolean(action.approve);
      if (action.say) recordSpeech(s, seatIndex, action.say);

      if (Object.keys(s.votes).length === s.order.length) {
        const leader = avLeaderSeat(s);
        let approves = 0;
        for (const seat of s.order) if (s.votes[seat]) approves += 1;
        const approved = approves * 2 > s.order.length;
        const votesCopy = { ...s.votes };
        const attempt = s.rejectTrack + 1;

        s.proposals.push({
          id: s.proposals.length + 1,
          mission: s.missionIndex,
          attempt,
          leader,
          team: [...s.proposedTeam],
          votes: votesCopy,
          approved,
        });

        const teamHasEvil = s.proposedTeam.some(
          (seat) => s.players.find((p) => p.seatIndex === seat)?.faction === 'evil',
        );
        if (approved && teamHasEvil) {
          for (const seat of s.order) {
            if (votesCopy[seat]) {
              const voter = s.players.find((p) => p.seatIndex === seat);
              if (voter && voter.faction === 'good') voter.stats.approvedEvilTeams += 1;
            }
          }
        }

        if (approved) {
          pushEvent(s, {
            kind: 'voteReveal',
            leader,
            team: [...s.proposedTeam],
            votes: votesCopy,
            approved: true,
            rejectTrack: s.rejectTrack,
          });
          pushLog(
            s,
            `投票通过（${approves} 赞成 / ${s.order.length - approves} 反对），队伍出发执行第 ${s.missionIndex + 1} 轮任务`,
          );
          s.questPlays = {};
          s.speakCounts = {};
          s.phase = 'quest';
        } else {
          s.rejectTrack += 1;
          pushEvent(s, {
            kind: 'voteReveal',
            leader,
            team: [...s.proposedTeam],
            votes: votesCopy,
            approved: false,
            rejectTrack: s.rejectTrack,
          });
          pushLog(
            s,
            `投票否决（${approves} 赞成 / ${s.order.length - approves} 反对），流局 ${s.rejectTrack}/${AV_MAX_REJECTS}`,
          );
          if (s.rejectTrack >= AV_MAX_REJECTS) {
            finishGame(s, 'evil', 'five_rejects');
          } else {
            s.leaderPos = (s.leaderPos + 1) % s.order.length;
            s.proposedTeam = [];
            s.votes = {};
            s.speakCounts = {};
            s.phase = 'propose';
          }
        }
      }
      return s;
    }

    case 'quest': {
      if (s.phase !== 'quest') throw new Error('现在不是执行任务阶段');
      if (!s.proposedTeam.includes(seatIndex)) throw new Error('你不在本轮出征队伍中');
      if (seatIndex in s.questPlays) throw new Error('你已经提交过任务牌了');
      if (player.faction === 'good' && !action.success) {
        throw new Error('蓝方队员执行任务时只能投任务成功');
      }
      s.questPlays[seatIndex] = Boolean(action.success);

      if (Object.keys(s.questPlays).length === s.proposedTeam.length) {
        let successCount = 0;
        let failCount = 0;
        for (const seat of s.proposedTeam) {
          if (s.questPlays[seat]) successCount += 1;
          else failCount += 1;
        }
        const mission = avCurrentMission(s);
        const passed = failCount < mission.failsRequired;
        mission.status = passed ? 'success' : 'fail';
        mission.leader = avLeaderSeat(s);
        mission.team = [...s.proposedTeam];
        mission.successCount = successCount;
        mission.failCount = failCount;

        for (const seat of s.proposedTeam) {
          const member = s.players.find((p) => p.seatIndex === seat);
          if (member) {
            member.stats.questsJoined += 1;
            if (passed) member.stats.questsPassed += 1;
            else member.stats.questsFailed += 1;
          }
        }

        pushEvent(s, {
          kind: 'questReveal',
          team: [...s.proposedTeam],
          successCount,
          failCount,
          passed,
        });
        pushLog(
          s,
          `第 ${s.missionIndex + 1} 轮任务${passed ? '成功' : '失败'}（${successCount} 成功 / ${failCount} 失败）`,
        );

        s.rejectTrack = 0;
        s.votes = {};
        s.questPlays = {};
        s.speakCounts = {};

        const goodWins = avGoodWins(s);
        const evilWins = avEvilWins(s);
        if (evilWins >= AV_MISSIONS_TO_WIN) {
          finishGame(s, 'evil', 'three_fails');
        } else if (goodWins >= AV_MISSIONS_TO_WIN) {
          s.phase = 'assassinate';
          const assassin = s.players.find((p) => p.role === 'assassin');
          pushLog(
            s,
            `蓝方已成功完成 3 轮任务！刺客 ${assassin ? assassin.nickname : ''} 现身，寻找梅林执行终局刺杀`,
          );
        } else if (
          s.config.ladyOfLake &&
          s.ladyHolder !== null &&
          (s.missionIndex === 1 || s.missionIndex === 2 || s.missionIndex === 3) &&
          avLadyTargets(s).length > 0
        ) {
          s.phase = 'lady';
          pushLog(s, `湖中仙女发动：由 ${nameOf(s, s.ladyHolder)} 选择一位玩家查验阵营`);
        } else {
          s.missionIndex += 1;
          s.leaderPos = (s.leaderPos + 1) % s.order.length;
          s.proposedTeam = [];
          s.phase = 'propose';
        }
      }
      return s;
    }

    case 'lady': {
      if (s.phase !== 'lady') throw new Error('现在不是湖中仙女查验阶段');
      if (seatIndex !== s.ladyHolder) throw new Error('只有湖中仙女持有者可以查验');
      const legal = avLadyTargets(s);
      if (!legal.includes(action.target)) {
        throw new Error('只能查验未曾持有过湖中仙女的其他玩家');
      }
      const targetPlayer = s.players.find((p) => p.seatIndex === action.target)!;
      s.ladyChecks.push({
        mission: s.missionIndex,
        by: seatIndex,
        target: action.target,
        faction: targetPlayer.faction,
      });
      s.ladyHolder = action.target;
      s.ladyHistory.push(action.target);
      pushEvent(s, {
        kind: 'lady',
        by: seatIndex,
        target: action.target,
        faction: targetPlayer.faction,
      });
      pushLog(
        s,
        `${nameOf(s, seatIndex)} 使用湖中仙女查验了 ${targetPlayer.nickname}，令牌转交给对方`,
      );
      if (action.say) recordSpeech(s, seatIndex, action.say);

      s.missionIndex += 1;
      s.leaderPos = (s.leaderPos + 1) % s.order.length;
      s.proposedTeam = [];
      s.speakCounts = {};
      s.phase = 'propose';
      return s;
    }

    case 'assassinate': {
      if (s.phase !== 'assassinate') throw new Error('现在不是刺杀阶段');
      if (player.role !== 'assassin') throw new Error('只有刺客可以执行刺杀');
      const legal = avAssassinateTargets(s, seatIndex);
      if (!legal.includes(action.target)) {
        throw new Error('不能选择这位玩家作为刺杀目标');
      }
      const targetPlayer = s.players.find((p) => p.seatIndex === action.target)!;
      const hit = targetPlayer.role === 'merlin';
      s.assassinTarget = action.target;
      if (hit) player.stats.assassinatedMerlin = 1;
      if (action.say) recordSpeech(s, seatIndex, action.say);

      pushEvent(s, {
        kind: 'assassinate',
        assassin: seatIndex,
        target: action.target,
        hit,
        targetRole: targetPlayer.role,
      });
      pushLog(
        s,
        `刺客 ${player.nickname} 刺杀了 ${targetPlayer.nickname}（${AV_ROLES[targetPlayer.role].name}）——${hit ? '命中梅林！' : '刺杀落空！'}`,
      );
      finishGame(s, hit ? 'evil' : 'good', hit ? 'assassinated' : 'quests_and_safe');
      return s;
    }

    default:
      throw new Error('无效操作');
  }
}

export function projectAv(state: AvState, viewerSeatIndex: number | null): AvView {
  const finished = state.phase === 'finished';
  const assassin = state.players.find((p) => p.role === 'assassin');
  const assassinSeat =
    state.phase === 'assassinate' || finished ? (assassin?.seatIndex ?? null) : null;

  const players: AvPublicPlayer[] = state.players.map((p) => ({
    seatIndex: p.seatIndex,
    userId: p.userId,
    nickname: p.nickname,
    avatarId: p.avatarId,
    isBot: p.isBot,
    role: finished ? p.role : null,
    faction: finished ? p.faction : null,
    acted:
      state.phase === 'vote'
        ? p.seatIndex in state.votes
        : state.phase === 'quest'
          ? p.seatIndex in state.questPlays
          : false,
    stats: { ...p.stats },
  }));

  const ladyChecks = state.ladyChecks.map((c) => ({
    mission: c.mission,
    by: c.by,
    target: c.target,
    faction: finished || c.by === viewerSeatIndex ? c.faction : null,
  }));

  const events: AvEvent[] = state.events.map((e) => {
    if (e.kind === 'lady' && !finished && e.by !== viewerSeatIndex) {
      return { ...e, faction: null };
    }
    return e;
  });

  return {
    config: { ...state.config },
    rolesInPlay: [...state.rolesInPlay],
    phase: state.phase,
    players,
    order: [...state.order],
    leaderPos: state.leaderPos,
    missionIndex: state.missionIndex,
    rejectTrack: state.rejectTrack,
    missions: state.missions.map((m) => ({ ...m, team: [...m.team] })),
    proposedTeam: [...state.proposedTeam],
    // Snapshots saved before the discussion phase existed have no queue.
    speakQueue: [...(state.speakQueue ?? [])],
    proposals: state.proposals.map((pr) => ({
      ...pr,
      team: [...pr.team],
      votes: { ...pr.votes },
    })),
    ladyHolder: state.ladyHolder,
    ladyHistory: [...state.ladyHistory],
    ladyChecks,
    speeches: state.speeches.map((sp) => ({ ...sp })),
    assassinTarget: state.assassinTarget,
    winner: state.winner,
    winReason: state.winReason,
    seq: state.seq,
    events,
    log: [...state.log],
    viewer: viewerSeatIndex,
    myVision: viewerSeatIndex !== null ? avComputeVision(state, viewerSeatIndex) : null,
    myVote:
      state.phase === 'vote' && viewerSeatIndex !== null && viewerSeatIndex in state.votes
        ? state.votes[viewerSeatIndex]
        : null,
    myQuest:
      state.phase === 'quest' && viewerSeatIndex !== null && viewerSeatIndex in state.questPlays
        ? state.questPlays[viewerSeatIndex]
        : null,
    leaderSeat: avLeaderSeat(state),
    assassinSeat,
    goodWins: avGoodWins(state),
    evilWins: avEvilWins(state),
  };
}

export const avalonEngine: GameEngine<AvState, AvAction, AvConfig, AvView> = {
  gameType: 'avalon',
  supportsBotLevels: true,
  getDefaultConfig: getDefaultAvConfig,
  normalizeConfig: normalizeAvConfig,
  createInitialState: createAvState,
  isBeginnerRole: (s, seat) => s.players.find((p) => p.seatIndex === seat)?.faction === 'good',
  getLegalActions: avLegalActions,
  applyAction(state, seatIndex, action, rng = Math.random) {
    const next = applyAv(state, seatIndex, action, rng);
    return { state: next, finished: next.phase === 'finished' };
  },
  chooseBotAction(state, seatIndex, rng = Math.random, level: BotLevel = 'normal') {
    if (!avActiveSeats(state).includes(seatIndex)) return null;
    // Bots decide strictly from the projected view of their own seat.
    return avBot(projectAv(state, seatIndex), level, rng);
  },
  getCurrentTurnSeat(state) {
    const active = avActiveSeats(state);
    return active.length ? active[0] : null;
  },
  getActiveSeats: avActiveSeats,
  projectStateForViewer: projectAv,
  extractMatchResult(state) {
    const winner = state.winner ?? 'good';
    const sorted = [...state.players].sort(
      (a, b) =>
        Number(b.faction === winner) - Number(a.faction === winner) ||
        b.stats.questsPassed - a.stats.questsPassed ||
        a.seatIndex - b.seatIndex,
    );
    const participants: MatchParticipantResult[] = sorted.map((p) => {
      const won = p.faction === winner;
      return {
        seatIndex: p.seatIndex,
        userId: p.userId,
        nickname: p.nickname,
        avatarId: p.avatarId,
        isBot: p.isBot,
        rank: won ? 1 : 2,
        score: won ? 1 : 0,
        stats: {
          won: won ? 1 : 0,
          good: p.faction === 'good' ? 1 : 0,
          questsJoined: p.stats.questsJoined,
          questsPassed: p.stats.questsPassed,
          questsFailed: p.stats.questsFailed,
          assassinatedMerlin: p.stats.assassinatedMerlin,
        },
      };
    });
    return {
      winnerSeatIndex: sorted[0].seatIndex,
      participants,
    };
  },
};
