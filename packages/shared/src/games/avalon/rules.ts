import { AV_MAX_TEXT_LEN, AV_ROLES } from './data.js';
import type {
  AvFaction,
  AvMissionRecord,
  AvRole,
  AvSayInput,
  AvState,
  AvVisionInfo,
  AvVisionTag,
} from './types.js';

export function avLeaderSeat(s: { order: number[]; leaderPos: number }): number {
  return s.order[s.leaderPos % s.order.length];
}

export function avGoodWins(s: { missions: AvMissionRecord[] }): number {
  let n = 0;
  for (const m of s.missions) if (m.status === 'success') n += 1;
  return n;
}

export function avEvilWins(s: { missions: AvMissionRecord[] }): number {
  let n = 0;
  for (const m of s.missions) if (m.status === 'fail') n += 1;
  return n;
}

export function avCurrentMission(s: { missions: AvMissionRecord[]; missionIndex: number }): AvMissionRecord {
  return s.missions[Math.min(s.missionIndex, s.missions.length - 1)];
}

export function avLadyTargets(s: {
  order: number[];
  ladyHolder: number | null;
  ladyHistory: number[];
}): number[] {
  if (s.ladyHolder === null) return [];
  const used = new Set(s.ladyHistory);
  used.add(s.ladyHolder);
  return s.order.filter((seat) => !used.has(seat));
}

/**
 * Valid assassination targets for the Assassin.
 * Excludes self and known Evil teammates (NOT Oberon, so Oberon's identity is never leaked).
 */
export function avAssassinateTargets(
  s: {
    order: number[];
    players: Array<{ seatIndex: number; role: AvRole | null; faction: AvFaction | null }>;
  },
  assassinSeat: number,
  myVision?: AvVisionInfo | null,
): number[] {
  const knownEvil = new Set<number>([assassinSeat]);
  if (myVision) {
    for (const [k, tag] of Object.entries(myVision.known)) {
      if (tag === 'evil') knownEvil.add(Number(k));
    }
  } else {
    for (const p of s.players) {
      if (p.faction === 'evil' && p.role !== 'oberon') knownEvil.add(p.seatIndex);
    }
  }
  return s.order.filter((seat) => !knownEvil.has(seat));
}

/** Compute the night-phase vision for a single player seat from the full server state. */
export function avComputeVision(state: AvState, viewerSeat: number): AvVisionInfo | null {
  const me = state.players.find((p) => p.seatIndex === viewerSeat);
  if (!me) return null;

  const known: Record<number, AvVisionTag> = {};
  const hasMordred = state.rolesInPlay.includes('mordred');
  const hasOberon = state.rolesInPlay.includes('oberon');
  const hasMorgana = state.rolesInPlay.includes('morgana');
  const nameOf = (seat: number) => state.players.find((p) => p.seatIndex === seat)?.nickname ?? '';

  if (me.role === 'merlin') {
    const seen: number[] = [];
    for (const p of state.players) {
      if (p.seatIndex !== viewerSeat && p.faction === 'evil' && p.role !== 'mordred') {
        known[p.seatIndex] = 'evil';
        seen.push(p.seatIndex);
      }
    }
    const list = seen.map(nameOf).join('、');
    const summary = hasMordred
      ? `视野中的红方：${list || '无'}（注意：莫德雷德对你隐身，切忌暴露身份）。`
      : `视野中的全部红方：${list}。引导蓝方获胜，但务必隐藏自己！`;
    return { role: me.role, faction: me.faction, known, summary };
  }

  if (me.role === 'percival') {
    const seen: number[] = [];
    for (const p of state.players) {
      if (p.seatIndex !== viewerSeat && (p.role === 'merlin' || p.role === 'morgana')) {
        known[p.seatIndex] = 'merlin_candidate';
        seen.push(p.seatIndex);
      }
    }
    const list = seen.map(nameOf).join('、');
    const summary = hasMorgana
      ? `梅林候选人：${list}（一真一假，需分辨梅林与莫甘娜并替真梅林挡刀）。`
      : `视野中的真梅林：${list}，请暗中配合并保护对方。`;
    return { role: me.role, faction: me.faction, known, summary };
  }

  if (me.role === 'servant') {
    return {
      role: me.role,
      faction: me.faction,
      known,
      summary: '你没有开局视野。观察每一轮组队、票型与任务结果，找出潜伏的红方。',
    };
  }

  if (me.role === 'oberon') {
    return {
      role: me.role,
      faction: me.faction,
      known,
      summary: '你是独行红方奥伯伦，看不到红方同伴，同伴也看不到你（但梅林看得到你）。',
    };
  }

  // Assassin, Morgana, Mordred, Minion
  const mates: number[] = [];
  for (const p of state.players) {
    if (p.seatIndex !== viewerSeat && p.faction === 'evil' && p.role !== 'oberon') {
      known[p.seatIndex] = 'evil';
      mates.push(p.seatIndex);
    }
  }
  const list = mates.map(nameOf).join('、');
  const roleHint = AV_ROLES[me.role].shortDesc;
  const summary = hasOberon
    ? `已知红方同伴：${list || '暂仅自己'}（奥伯伦未现身，互不相认）。${roleHint}`
    : `红方同伴：${list || '仅你自己'}。${roleHint}`;
  return { role: me.role, faction: me.faction, known, summary };
}

export function avValidateTeam(
  s: { order: number[]; missions: AvMissionRecord[]; missionIndex: number },
  team: number[],
): { ok: true; team: number[] } | { ok: false; error: string } {
  const mission = avCurrentMission(s);
  if (!Array.isArray(team)) return { ok: false, error: '请选择出征队员' };
  const unique = Array.from(new Set(team.map(Number)));
  if (unique.length !== team.length) return { ok: false, error: '不能重复选择同一位玩家' };
  if (unique.length !== mission.size) {
    return { ok: false, error: `本轮任务需要选择 ${mission.size} 位队员` };
  }
  const valid = new Set(s.order);
  for (const seat of unique) {
    if (!valid.has(seat)) return { ok: false, error: '选中的座位无效' };
  }
  // Preserve table order for consistent display
  const ordered = s.order.filter((seat) => unique.includes(seat));
  return { ok: true, team: ordered };
}

export function avRenderSay(
  say: AvSayInput,
  players: Array<{ seatIndex: number; nickname: string }>,
  speakerSeat: number,
): { target: number | null; faction: AvFaction | null; text: string } {
  const nameOf = (seat: number) => players.find((p) => p.seatIndex === seat)?.nickname ?? '';
  const hasSeat = (seat: number | undefined): seat is number =>
    typeof seat === 'number' && players.some((p) => p.seatIndex === seat);

  switch (say.kind) {
    case 'trust': {
      if (!hasSeat(say.target) || say.target === speakerSeat) {
        throw new Error('请选择一位其他玩家表态');
      }
      return { target: say.target, faction: null, text: `信任 ${nameOf(say.target)}` };
    }
    case 'suspect': {
      if (!hasSeat(say.target) || say.target === speakerSeat) {
        throw new Error('请选择一位其他玩家表态');
      }
      return { target: say.target, faction: null, text: `怀疑 ${nameOf(say.target)}` };
    }
    case 'good_team':
      return { target: null, faction: null, text: '这队看着稳，赞成发车' };
    case 'bad_team':
      return { target: null, faction: null, text: '这队有疑点，建议否决' };
    case 'claim_lady': {
      if (!hasSeat(say.target) || say.target === speakerSeat) {
        throw new Error('请指定你查验的玩家');
      }
      if (say.faction !== 'good' && say.faction !== 'evil') {
        throw new Error('请指明宣称的阵营');
      }
      return {
        target: say.target,
        faction: say.faction,
        text: `查验 ${nameOf(say.target)}：对方是${say.faction === 'good' ? '蓝方好人' : '红方坏人'}`,
      };
    }
    case 'text': {
      const cleaned = String(say.text ?? '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, AV_MAX_TEXT_LEN);
      if (!cleaned) throw new Error('发言内容不能为空');
      return { target: null, faction: null, text: cleaned };
    }
    default:
      throw new Error('无效的表态类型');
  }
}
