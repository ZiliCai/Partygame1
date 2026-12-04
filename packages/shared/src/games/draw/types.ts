/**
 * 你画我猜：每轮每人轮流画一次。画的人从 3 个词里挑 1 个，其他人在输入框里猜。
 *
 * 时间都存成服务端的毫秒时间戳（phaseEndsAt / hintAt）。引擎本身没有计时器：服务端按
 * `drawNextDeadline` 定时发一个只有服务端能发的 `tick`，引擎看当前时间推进阶段。
 */

export interface DrawConfig {
  /** 轮数：每轮每人画一次。 */
  rounds: number;
  /** 每次画画的秒数。 */
  drawSeconds: number;
}

export type DrawPhase = 'choose' | 'draw' | 'reveal' | 'finished';

export interface DrawWord {
  /** 词。 */
  w: string;
  /** 类别，时间过半后作为提示。 */
  c: string;
}

/**
 * 一笔。坐标按画布归一化成 0–1000 的整数（x 按宽、y 按高），画布固定 4:3。
 * `p` 是扁平数组 [x0, y0, x1, y1, ...]，省下传输和存储。
 */
export interface DrawStroke {
  /** 颜色在 DRAW_PALETTE 里的序号。 */
  c: number;
  /** 粗细：千分之几个画布宽。 */
  w: number;
  /** 橡皮擦（画成纸的颜色）。 */
  e?: boolean;
  p: number[];
}

/** 一批笔画点，画的人用 `game:stroke` 事件发来，服务端原样转给全桌。 */
export interface DrawStrokeMsg {
  /** 第几次画画（turnNo），换人后迟到的点会被丢掉。 */
  turn: number;
  /** 第几笔（strokes 里的下标）。只能开新的一笔，或接着画最后一笔。 */
  id: number;
  /** 这批点在这一笔里从第几个点开始；0 表示新开一笔，这时要带颜色和粗细。 */
  from: number;
  pts: number[];
  c?: number;
  w?: number;
  e?: boolean;
}

export interface DrawPlayer {
  seatIndex: number;
  userId: string;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  score: number;
  /** 猜对的次数。 */
  guessed: number;
  /** 第一个猜对的次数。 */
  firsts: number;
  /** 自己画的时候，一共有多少人次猜对。 */
  drawHits: number;
}

/**
 * 桌上的话。
 * - guess：猜错的话，全桌可见；
 * - correct：猜对了。只有能看到答案的人看得到原话，其他人只看到「某某猜对了」；
 * - close：很接近。猜的人会收到「接近了」；`open` 为假时（里面带着答案）别人看不到这句；
 * - inner：已经知道答案的人（画的人和猜对的人）之间的话，别人看不到；
 * - chat：选词和公布答案时的闲聊；
 * - system：系统消息。
 */
export type DrawMessageKind = 'guess' | 'correct' | 'close' | 'inner' | 'chat' | 'system';

export interface DrawMessage {
  id: number;
  /** 说这句话时是第几次画画；那次的答案公布以后，这句话对谁都不用藏了。 */
  turn: number;
  /** 系统消息为 -1。 */
  seat: number;
  kind: DrawMessageKind;
  text: string;
  /** correct：这次得了几分。 */
  points?: number;
  /** close：别人能不能看到这句话。 */
  open?: boolean;
}

export interface DrawTurnResult {
  turnNo: number;
  drawerSeat: number;
  word: DrawWord;
  /** 这次各人得分（只列得分的人），按猜对先后，画的人在最后。 */
  gains: Array<{ seat: number; points: number }>;
  guessedCount: number;
  /** 画的人不在，跳过了。 */
  skipped?: boolean;
}

export type DrawAction =
  | { type: 'choose'; index: number }
  | { type: 'guess'; text: string }
  | { type: 'undo' }
  | { type: 'clear' }
  /** 画的人提前结束这次（已经得的分照算）。 */
  | { type: 'end' }
  /** 只有服务端发：到点推进。`away` 是掉线的座位。 */
  | { type: 'tick'; away?: number[] };

export interface DrawState {
  phase: DrawPhase;
  config: DrawConfig;
  players: DrawPlayer[];
  /** 画画的顺序（座位号）。 */
  order: number[];
  /** 第几次画画，从 0 开始；一共 rounds × 人数 次。 */
  turnNo: number;
  /** 第几轮，从 1 开始。 */
  round: number;
  drawerSeat: number;
  /** 选词阶段给画的人的 3 个词。 */
  choices: DrawWord[];
  /** 这次的答案（选好以后）。 */
  word: DrawWord | null;
  /** 当前阶段到点的时间（服务端毫秒）。 */
  phaseEndsAt: number;
  /** 画画阶段开始的时间。 */
  drawStartedAt: number;
  /** 到这个时间提示字数和类别。 */
  hintAt: number;
  hinted: boolean;
  /** 这次猜对的人，按先后。 */
  guessedSeats: number[];
  strokes: DrawStroke[];
  /** 这次一共画了多少个点（上限防止刷爆）。 */
  inkPoints: number;
  messages: DrawMessage[];
  msgSeq: number;
  /** 这局用过的词，不再出现。 */
  usedWords: string[];
  lastTurn: DrawTurnResult | null;
  /** 每次状态变化加一。 */
  seq: number;
}

/** 给某个人看的样子：答案和候选词只给该看的人。 */
export interface DrawView extends Omit<DrawState, 'word' | 'choices' | 'usedWords'> {
  viewer: number | null;
  /** 看的人能看到的答案（画的人、已经猜对的人、公布答案以后）。 */
  word: DrawWord | null;
  /** 只有画的人在选词时看得到。 */
  choices: DrawWord[];
  /** 时间过半后的提示（能看到答案的人一直有）。 */
  hint: { length: number; category: string } | null;
  /** 投影时服务端的时间，客户端用来校准倒计时。 */
  serverNow: number;
}
