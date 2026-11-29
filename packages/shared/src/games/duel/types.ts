export type DuelResource = 'wood' | 'stone' | 'clay' | 'glass' | 'scroll';

export type DuelCardColor =
  | 'raw'
  | 'crafted'
  | 'civic'
  | 'science'
  | 'military'
  | 'commerce'
  | 'guild';

export type DuelScienceSymbol =
  | 'compass'
  | 'gear'
  | 'tablet'
  | 'scale'
  | 'quill'
  | 'astrolabe'
  | 'law';

export type DuelWonderDraftMode = 'snake' | 'random';

export interface DuelConfig {
  wonderDraft: DuelWonderDraftMode;
}

export type DuelPhase =
  | 'wonder_draft'
  | 'play'
  | 'pick_token'
  | 'pick_destroy'
  | 'pick_discard'
  | 'choose_starter'
  | 'finished';

export type DuelWinReason = 'military' | 'science' | 'civilian';

export type DuelGuildRule =
  | 'builders'
  | 'moneylenders'
  | 'merchants'
  | 'magistrates'
  | 'tacticians'
  | 'scientists';

export interface DuelCardDef {
  id: string;
  age: 1 | 2 | 3;
  name: string;
  color: DuelCardColor;
  costCoins?: number;
  costRes?: Partial<Record<DuelResource, number>>;
  chainFrom?: string;
  chainSymbol?: string;
  produces?: Partial<Record<DuelResource, number>>;
  wildcardRaw?: boolean;
  wildcardCrafted?: boolean;
  discountRes?: DuelResource[];
  vp?: number;
  shields?: number;
  science?: Exclude<DuelScienceSymbol, 'law'>;
  coinsNow?: number;
  coinsPerColor?: { color: DuelCardColor; amount: number; bothPlayers?: boolean };
  guildRule?: DuelGuildRule;
}

export interface DuelWonderDef {
  id: string;
  name: string;
  summary: string;
  costRes: Partial<Record<DuelResource, number>>;
  vp?: number;
  shields?: number;
  coinsNow?: number;
  oppLoseCoins?: number;
  playAgain?: boolean;
  wildcardRaw?: boolean;
  wildcardCrafted?: boolean;
  destroyColor?: 'raw' | 'crafted';
  drawFromReserve?: boolean;
  buildFromDiscard?: boolean;
}

export interface DuelTokenDef {
  id: string;
  name: string;
  desc: string;
}

export interface DuelPyramidNode {
  slot: number;
  row: number;
  col: number;
  faceUp: boolean;
  taken: boolean;
  coveredBy: number[];
  cardId: string | null;
}

export interface DuelPlayerWonder {
  id: string;
  built: boolean;
  retired: boolean;
}

export interface DuelPlayerStats {
  vp: number;
  cardsBuilt: number;
  wondersBuilt: number;
  shields: number;
  scienceSymbols: number;
  tokens: number;
  coins: number;
}

export interface DuelPlayerState {
  seatIndex: number;
  userId: string;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  coins: number;
  builtCards: string[];
  wonders: DuelPlayerWonder[];
  tokens: string[];
  stats: DuelPlayerStats;
}

export type DuelPending =
  | { kind: 'pick_token'; fromReserve: boolean; choices: string[] }
  | { kind: 'pick_destroy'; targetSeat: number; color: 'raw' | 'crafted'; choices: string[] }
  | { kind: 'pick_discard'; choices: string[] };

export type DuelAction =
  | { type: 'draft_wonder'; wonderId: string }
  | { type: 'build'; slot: number }
  | { type: 'discard'; slot: number }
  | { type: 'wonder'; slot: number; wonderId: string }
  | { type: 'pick_token'; tokenId: string }
  | { type: 'destroy_card'; cardId: string }
  | { type: 'build_discard'; cardId: string }
  | { type: 'choose_starter'; seat: number };

export type DuelEvent =
  | { seq: number; age: number; kind: 'draft_wonder'; seat: number; wonderId: string }
  | { seq: number; age: number; kind: 'build'; seat: number; cardId: string; paid: number; extraTurn?: boolean }
  | { seq: number; age: number; kind: 'discard'; seat: number; cardId: string; gained: number }
  | { seq: number; age: number; kind: 'wonder'; seat: number; wonderId: string; paid: number; extraTurn?: boolean }
  | { seq: number; age: number; kind: 'token'; seat: number; tokenId: string }
  | { seq: number; age: number; kind: 'destroy'; seat: number; targetSeat: number; cardId: string }
  | { seq: number; age: number; kind: 'loot'; victim: number; coinsLost: number }
  | { seq: number; age: 1 | 2 | 3; kind: 'age_start' }
  | { seq: number; age: number; kind: 'game_end'; winners: number[]; reason: DuelWinReason };

export interface DuelState {
  phase: DuelPhase;
  config: DuelConfig;
  age: 1 | 2 | 3;
  turnCount: number;
  seq: number;
  currentSeat: number;
  draftWave: 1 | 2;
  draftPool: string[];
  draftStep: number;
  /** Positive pushes toward seat 1's capital (+9 wins for seat 0); negative toward seat 0 (-9 wins for seat 1). */
  milPos: number;
  lootClaimed: {
    s0_3: boolean;
    s0_6: boolean;
    s1_3: boolean;
    s1_6: boolean;
  };
  pyramid: DuelPyramidNode[];
  publicTokens: string[];
  reserveTokens: string[];
  discardPile: string[];
  ageDecks: { age1: string[]; age2: string[]; age3: string[] };
  pending: DuelPending | null;
  lastWinnerReason: DuelWinReason | null;
  winners: number[];
  events: DuelEvent[];
  log: string[];
  players: DuelPlayerState[];
}

export interface DuelView {
  phase: DuelPhase;
  config: DuelConfig;
  age: 1 | 2 | 3;
  turnCount: number;
  seq: number;
  currentSeat: number;
  draftWave: 1 | 2;
  draftPool: string[];
  draftStep: number;
  milPos: number;
  lootClaimed: {
    s0_3: boolean;
    s0_6: boolean;
    s1_3: boolean;
    s1_6: boolean;
  };
  pyramid: DuelPyramidNode[];
  publicTokens: string[];
  reserveTokenCount: number;
  discardPile: string[];
  pending: DuelPending | null;
  lastWinnerReason: DuelWinReason | null;
  winners: number[];
  events: DuelEvent[];
  log: string[];
  players: DuelPlayerState[];
  viewer: number | null;
}
