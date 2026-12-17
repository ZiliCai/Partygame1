import type { BotLevel, RoomSeat } from '../../types/common.js';
import type { StoryId } from './ids.js';

export interface StoryConfig { mode: 'standard' | 'challenge' }
export interface StoryAction { type: 'decide'; step: number; key: string }
export interface StoryChoice {
  key: string;
  label: string;
  hint: string;
  /** Cascading menus for decisions with several parts. */
  path?: string[];
}
export interface StoryEvent { seq: number; round: number; text: string }
export interface StoryEnding { title: string; text: string; reveal: string[] }
export interface StoryScore {
  win: boolean; score: number; major: number; minor: number;
  /** Solo and team games use win/loss. Ranked competitions can override the rank. */
  rank?: number;
}
export type StoryPlayer = Pick<RoomSeat, 'nickname' | 'seatIndex' | 'avatarId' | 'isBot'>;
interface Progress {
  id: StoryId;
  challenge: boolean;
  round: number;
  step: number;
  phase: string;
  events: StoryEvent[];
  ending: StoryEnding | null;
}
/** Internally all arrays use local, zero-based indices. Only the adapter uses seatIndex. */
export interface StoryState<S> extends Progress {
  players: (StoryPlayer & { userId: string })[];
  answers: (string | null)[];
  scores: StoryScore[];
  data: S;
}
export interface Scene<B> {
  heading: string;
  excerpt: string;
  prompt: string;
  body: B;
  /** Chapter picture, a file name under assets/<game>/scenes/ without the extension. Absent: the cover. */
  art?: string;
}
export interface StoryView<B = unknown> extends Progress, Scene<B> {
  players: StoryPlayer[];
  me: number | null;
  waiting: number[];
  choices: StoryChoice[];
  picked: StoryChoice | null;
}
export type Random = () => number;
export interface StoryGame<S, B> {
  id: StoryId;
  min: number;
  max: number;
  start: (n: number, challenge: boolean, rng: Random) => S;
  firstPhase: string;
  /** Some games have large compound menus. Sample easy mistakes by intent, not by key. */
  randomMoveRate?: number;
  /** Default is simultaneous. Never expose unresolved answers to a chapter or its bot. */
  actors?: (s: StoryState<S>) => number[];
  options: (s: StoryState<S>, i: number) => StoryChoice[];
  scene: (s: StoryState<S>, i: number | null) => Scene<B>;
  resolve: (s: StoryState<S>, picks: string[], rng: Random) => void;
  bot: (v: StoryView<B>, level: BotLevel, rng: Random) => string;
  /** Hidden-role games: false for roles a first-time player should not be dealt in practice. */
  beginner?: (data: S, i: number) => boolean;
}
