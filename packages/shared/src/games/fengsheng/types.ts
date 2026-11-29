/** 风声（本机自用复刻，规则依据 docs/fengsheng/RULES.md）. */

/** 潜伏战线 / 军情处 / 打酱油的. */
export type FsFaction = 'red' | 'blue' | 'grey';
export type FsColor = 'red' | 'blue' | 'black';
/** 密电 / 直达 / 文本. */
export type FsMode = 'secret' | 'direct' | 'text';
export type FsFunc = 'intercept' | 'return' | 'counter' | 'probe' | 'decode' | 'burn' | 'chaos' | 'lock' | 'divert';

export interface FsProbe {
  /** 我打赌你是…… */
  bet: FsFaction;
  /** 是的话：抽二张 / 弃一张（不是的话分别宣称「其实我是卧底」/「我是一个好人」）. */
  effect: 'draw2' | 'discard1';
}

export interface FsCard {
  id: number;
  func: FsFunc;
  color: FsColor;
  mode: FsMode;
  probe?: FsProbe;
}

export type FsRoleId =
  | 'laogui' | 'yidianyuan' | 'laoqiang' | 'shanling' | 'heimeigui' | 'emeifeng' | 'laojin'
  | 'chuzhang' | 'shashou' | 'qibai' | 'daofeng' | 'liujie' | 'xiaomage' | 'aashi' | 'beileimao' | 'xiaobai'
  | 'mengmian' | 'dameinv';

export interface FsConfig {
  /** 简易版：4 人、6 人局不放打酱油的. */
  simple: boolean;
}

export interface FsPlayer {
  seatIndex: number;
  userId: string;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  /** null when hidden from the viewer. */
  faction: FsFaction | null;
  /** null when it's a face-down (潜伏) role the viewer can't see. */
  role: FsRoleId | null;
  roleFaceUp: boolean;
  /** Card ids; empty in projections of other players' hands. */
  hand: number[];
  handCount: number;
  /** Intel in front of the player, face up. */
  intel: number[];
  alive: boolean;
  out: 'dead' | 'lost' | null;
  /** 1 for the first player to die, 2 for the second… */
  deathOrder: number | null;
}

export type FsTiming = 'main' | 'pass' | 'arrive' | 'post';

/** A card declared but not yet resolved (后发先至: the last one resolves first). */
export interface FsPending {
  /** -1 when it's a 试探 the viewer may not see. */
  cardId: number;
  func: FsFunc;
  userIdx: number;
  targetIdx: number | null;
  /** 烧毁: the black intel to burn. */
  targetCard: number | null;
  /** 识破: index in the stack of the card it cancels. */
  cancels: number | null;
  canceled: boolean;
}

export interface FsTransit {
  /** -1 when it's face down and the viewer hasn't seen it. */
  cardId: number;
  mode: FsMode;
  senderIdx: number;
  /** Seat order step: +1 or -1. */
  dir: 1 | -1;
  /** Who the intel is in front of right now (sender while it hasn't left yet). */
  holderIdx: number;
  /** 直达 target. */
  targetIdx: number | null;
  faceUp: boolean;
  /** Player indexes who know what it is (sender, decoders). */
  seenBy: number[];
  /** 调虎离山. */
  skipped: number[];
  step: 'pass' | 'arrive' | 'decide';
  /** Number of stops so far, for the UI. */
  hops: number;
}

export interface FsWindow {
  timing: FsTiming;
  stack: FsPending[];
  /** Player indexes still to be asked, in priority order. */
  queue: number[];
}

export type FsPrompt =
  | { kind: 'main'; idx: number }
  | { kind: 'post'; idx: number }
  | { kind: 'respond'; idx: number }
  | { kind: 'decide'; idx: number }
  | { kind: 'probeDiscard'; idx: number }
  /** Another player is making a private choice (viewer projection only). */
  | { kind: 'waiting'; idx: number }
  | { kind: 'none'; idx: -1 };

/** What the two participants learned from a probe. */
export interface FsProbeNote {
  proberIdx: number;
  targetIdx: number;
  bet: FsFaction;
  matched: boolean;
}

/** Structured history; a probe result is private to its participants. */
export type FsEvent =
  | { t: 'send'; by: number; mode: FsMode; target: number | null; faceUpCard: number | null }
  | { t: 'decline'; by: number; sender: number; card: number | null; locked: boolean }
  | { t: 'obtain'; by: number; sender: number; card: number; how: 'accept' | 'forced' | 'intercept' | 'chaos' | 'locked'; knew: boolean; mode: FsMode | null }
  | { t: 'play'; by: number; func: FsFunc; target: number | null; card: number | null }
  | { t: 'canceled'; by: number; func: FsFunc }
  | { t: 'probeResult'; by?: number; target: number; shown: 'draw2' | 'discard1' | 'spy' | 'good' }
  | { t: 'out'; who: number; faction: FsFaction; how: 'dead' | 'lost' };

export interface FsLog {
  privateTo?: number[];
  id: string;
  seatIndex: number;
  text: string;
  tone: 'info' | 'good' | 'bad' | 'card' | 'win';
}

export interface FsState {
  config: FsConfig;
  phase: 'playing' | 'finished';
  players: FsPlayer[];
  turnIdx: number;
  turnCount: number;
  /** 锁定 played this turn (applies to this turn's intel). */
  turnLocks: number[];
  deck: number[];
  deckCount: number;
  discard: number[];
  /** Used 试探 cards stay face down for the rest of the game. */
  aside: number[];
  /** Older room snapshots mixed canceled probes into the public discard. */
  privateProbeRecords?: true;
  asideCount: number;
  transit: FsTransit | null;
  window: FsWindow | null;
  prompt: FsPrompt;
  /** Where to pick up after a 试探 discard (the window that resolved it). */
  resume: FsTiming | null;
  probeNotes: FsProbeNote[];
  history: FsEvent[];
  logs: FsLog[];
  deaths: number;
  winnerSeatIndices: number[];
  winReason: string | null;
  seq: number;
  startedAt: number;
}

export type FsAction =
  | { type: 'play'; cardId: number; target?: number; targetCard?: number }
  | { type: 'send'; cardId: number; target?: number }
  | { type: 'pass' }
  | { type: 'accept' }
  | { type: 'decline' }
  | { type: 'discard'; cardId: number };
