import type { GameEngine } from '../../engine/types.js';
import type { Random, StoryAction, StoryChoice, StoryConfig, StoryGame, StoryScore, StoryState, StoryView } from './types.js';

export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
export const one = <T>(list: readonly T[], rng: Random): T => list[Math.floor(rng() * list.length)];
export function shuffle<T>(list: readonly T[], rng: Random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function best<T>(list: readonly T[], value: (x: T) => number, rng: Random): T {
  const weights = list.map(value), top = Math.max(...weights);
  return one(list.filter((_, i) => weights[i] === top), rng);
}
export function option(key: string, label: string, hint: string, ...path: string[]): StoryChoice {
  return path.length ? { key, label, hint, path } : { key, label, hint };
}
/** Players are named in logs and labels. Two players with the same nickname get their seat added to tell them apart. */
export function actorName<S>(s: Pick<StoryState<S>, 'players'>, i: number) {
  const name = s.players[i].nickname;
  return s.players.some((p, j) => j !== i && p.nickname === name) ? name + '（' + (i + 1) + '号）' : name;
}
export function log<S>(s: StoryState<S>, text: string) {
  s.events.push({ seq: (s.events.at(-1)?.seq ?? 0) + 1, round: s.round, text });
  s.events = s.events.slice(-60);
}
export function finish<S>(
  s: StoryState<S>, title: string, text: string, reveal: string[], scores: StoryScore[],
) {
  s.ending = { title, text, reveal };
  s.phase = 'finished';
  s.scores = scores;
}
export function rankByScore(scores: Omit<StoryScore, 'rank' | 'win'>[], soloTarget: number): StoryScore[] {
  return scores.map((x) => {
    const rank = scores.length === 1 ? (x.score >= soloTarget ? 1 : 2) : 1 + scores.filter((y) => y.score > x.score).length;
    return { ...x, rank, win: rank === 1 };
  });
}
function normalizeConfig(raw: unknown): StoryConfig {
  return { mode: (raw as Partial<StoryConfig> | null)?.mode === 'challenge' ? 'challenge' : 'standard' };
}

/** Collect one intent per eligible seat. Commit the wave atomically and reject stale packets. */
export function storyEngine<S, B>(g: StoryGame<S, B>): GameEngine<StoryState<S>, StoryAction, StoryConfig, StoryView<B>> {
  const actors = (s: StoryState<S>) => s.ending ? [] : g.actors?.(s) ?? range(s.players.length);
  const pending = (s: StoryState<S>) => actors(s).filter((i) => s.answers[i] === null);
  const active = (s: StoryState<S>) => pending(s).map((i) => s.players[i].seatIndex);
  const local = (s: StoryState<S>, seat: number | null) => s.players.findIndex((p) => p.seatIndex === seat);
  const actions = (s: StoryState<S>, seat: number): StoryAction[] => {
    const me = local(s, seat);
    return pending(s).includes(me) ? g.options(s, me).map(({ key }) => ({ type: 'decide', step: s.step, key })) : [];
  };
  const project = (s: StoryState<S>, seat: number | null): StoryView<B> => {
    const i = local(s, seat);
    const me = i < 0 ? null : i;
    const choices = me !== null && actors(s).includes(me) ? g.options(s, me) : [];
    const picked = me !== null ? choices.find((x) => x.key === s.answers[me]) ?? null : null;
    return {
      id: s.id, phase: s.phase, step: s.step, challenge: s.challenge, round: s.round,
      events: s.events, ending: s.ending, me, waiting: pending(s),
      players: s.players.map(({ seatIndex, nickname, avatarId, isBot }) => ({ seatIndex, nickname, avatarId, isBot })),
      choices: picked ? [] : choices, picked, ...g.scene(s, me),
    };
  };
  return {
    gameType: g.id,
    supportsBotLevels: true,
    getDefaultConfig: () => ({ mode: 'standard' }),
    normalizeConfig,
    createInitialState(seats, config, rng = Math.random) {
      if (seats.length < g.min || seats.length > g.max) throw new Error('当前人数不符合本局要求');
      const challenge = normalizeConfig(config).mode === 'challenge';
      return {
        id: g.id, challenge, phase: g.firstPhase, round: 1, step: 1, events: [], ending: null, scores: [],
        players: seats.map(({ seatIndex, nickname, userId, avatarId, isBot }) => ({ seatIndex, nickname, userId, avatarId, isBot })),
        answers: seats.map(() => null), data: g.start(seats.length, challenge, rng),
      };
    },
    ...(g.beginner && { isBeginnerRole: (s: StoryState<S>, seat: number) => g.beginner!(s.data, local(s, seat)) }),
    getActiveSeats: active,
    getCurrentTurnSeat: (s) => active(s)[0] ?? null,
    getLegalActions: actions,
    projectStateForViewer: project,
    applyAction(s, seat, action, rng = Math.random) {
      if (s.ending || s.id !== g.id) throw new Error('本局故事已结束');
      if (action?.type !== 'decide' || action.step !== s.step) throw new Error('场景已更新，请重新选择');
      if (!actions(s, seat).some((a) => a.key === action.key)) throw new Error('不能这样选择，或你已经提交过了');
      const next = structuredClone(s);
      next.answers[local(s, seat)] = action.key;
      if (!pending(next).length) {
        const picks = next.answers.map((x) => x ?? '');
        next.answers.fill(null);
        g.resolve(next, picks, rng);
        next.step++;
      }
      return { state: next, finished: !!next.ending };
    },
    chooseBotAction(s, seat, rng = Math.random, level = 'normal') {
      if (!pending(s).includes(local(s, seat))) return null;
      const v = project(s, seat);
      const key = level === 'easy' && rng() < (g.randomMoveRate ?? 0.72) ? one(v.choices, rng).key : g.bot(v, level, rng);
      if (!v.choices.some((o) => o.key === key)) throw new Error('电脑未找到可执行的选择');
      return { type: 'decide', step: v.step, key };
    },
    extractMatchResult(s) {
      if (!s.ending) throw new Error('故事尚未结束');
      const participants = s.players.map((p, i) => {
        const { rank, win, score, major, minor } = s.scores[i];
        return {
          ...p, rank: rank ?? (win ? 1 : 2), score,
          stats: { win: Number(win), score, major, minor, rounds: s.round },
        };
      }).sort((a, b) => a.rank - b.rank || b.score - a.score || a.seatIndex - b.seatIndex);
      return { winnerSeatIndex: participants.find((x) => x.rank === 1)?.seatIndex ?? -1, participants };
    },
  };
}
