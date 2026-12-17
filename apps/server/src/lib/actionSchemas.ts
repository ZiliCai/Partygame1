import {
  ARK_BONUS_TILE_INFO, ARK_CONTINENTS, ARK_UNIVERSITY_INFO, BUILDING_KINDS, GEM_COLORS, ISLE_RES, LANDMARKS, LC_COLORS, RAIL_COLORS, TOKEN_COLORS,
  storyMap,
  type GameType,
} from '@partygame/shared';

/**
 * The exact shape of every action a client may send. Engines check the rules; TypeScript types do not exist
 * at run time, and a string or an unexpected key where a number or an enum belongs has let players skip
 * costs, win at once or freeze a table. Fields not listed here are dropped.
 */
type Check = (v: unknown) => boolean;
type Field = Check | { optional: Check };
type Shape = Record<string, Field>;
type GameSchema = Record<string, Shape>;

const int = (min: number, max: number): Check => (v) => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const oneOf = (...values: ReadonlyArray<string | number>): Check => (v) => (typeof v === 'string' || typeof v === 'number') && values.includes(v);
const bool: Check = (v) => typeof v === 'boolean';
const id: Check = (v) => typeof v === 'string' && /^[A-Za-z0-9_:.-]{1,48}$/.test(v) && !(v in Object.prototype);
const list = (item: Check, max: number): Check => (v) => Array.isArray(v) && v.length <= max && v.every(item);
const distinct = (item: Check, max: number): Check => (v) => list(item, max)(v) && new Set(v as unknown[]).size === (v as unknown[]).length;
const object = (shape: Shape): Check => (v) =>
  !!v && typeof v === 'object' && !Array.isArray(v) &&
  Object.keys(v).every((k) => Object.hasOwn(shape, k)) &&
  Object.entries(shape).every(([k, f]) => fits(f, (v as Record<string, unknown>)[k]));
const opt = (check: Check): Field => ({ optional: check });

function fits(field: Field, value: unknown): boolean {
  if (typeof field === 'function') return field(value);
  return value === undefined || value === null || field.optional(value);
}

const seat = int(0, 11);
const index = int(0, 400);
/** A hex on a map. Cells are compared as joined strings, so one entry must never hold several. */
const cell: Check = (v) => typeof v === 'string' && /^-?\d{1,3},-?\d{1,3}$/.test(v);
const hand = object(Object.fromEntries(ISLE_RES.map((r) => [r, int(0, 99)])));
const res = oneOf(...ISLE_RES);
const charId = int(1, 9);

export const SPEECH_MAX = 60;
const say = object({
  kind: oneOf('trust', 'suspect', 'good_team', 'bad_team', 'claim_lady', 'text'),
  target: opt(seat),
  faction: opt(oneOf('good', 'evil')),
  text: opt((v) => typeof v === 'string' && v.length <= 200),
});

const arkAction = oneOf('animals', 'build', 'cards', 'association', 'sponsors');
const arkActionOrSkip = oneOf('animals', 'build', 'cards', 'association', 'sponsors', 'skip');
const arkKind = oneOf('enclosure', 'kiosk', 'pavilion', 'petting_zoo', 'reptile_house', 'aviary', 'unique');
const arkBuild: Shape = { kind: arkKind, size: int(1, 12), cells: distinct(cell, 12) };
const folder = int(0, 5);
const university = oneOf(...Object.keys(ARK_UNIVERSITY_INFO));
const continent = oneOf(...ARK_CONTINENTS);

const NONE: Shape = {};

export const ACTION_SCHEMAS: Record<GameType, GameSchema> = {
  ...storyMap(() => ({ decide: { step: int(1, 200), key: id } })),
  ludo: { roll: NONE, move: { pieceId: int(0, 3) } },
  gems: {
    take: { colors: list(oneOf(...GEM_COLORS), 3) },
    reserve: { cardId: id },
    reserveDeck: { tier: int(1, 3) },
    build: { cardId: id },
    discard: { color: oneOf(...TOKEN_COLORS) },
    pass: NONE,
  },
  valley: {
    roll: { dice: int(1, 2) },
    reroll: NONE,
    keep: NONE,
    steal: { target: seat },
    swap: { target: seat, give: oneOf(...BUILDING_KINDS), take: oneOf(...BUILDING_KINDS) },
    skipSwap: NONE,
    buy: { kind: oneOf(...BUILDING_KINDS) },
    landmark: { id: oneOf(...LANDMARKS.map((l) => l.id)) },
    pass: NONE,
  },
  talisman: { cast: { spell: int(1, 8) }, stop: NONE },
  fengsheng: {
    play: { cardId: index, target: opt(seat), targetCard: opt(index) },
    send: { cardId: index, target: opt(seat) },
    pass: NONE,
    accept: NONE,
    decline: NONE,
    discard: { cardId: index },
  },
  luckybox: {
    draft: { keep: distinct(index, 6) },
    mark: { box: int(0, 20), cell: int(0, 8) },
    bonus: { pending: int(0, 60), box: int(0, 20), cell: int(0, 8) },
    skip: NONE,
  },
  railway: {
    keep: { ids: distinct(index, 5) },
    blind: NONE,
    tickets: NONE,
    pass: NONE,
    face: { slot: int(0, 4) },
    claim: { route: index, color: oneOf(...RAIL_COLORS), locos: int(0, 12) },
  },
  sixth: { play: { card: int(1, 104) }, row: { row: int(0, 3) } },
  isle: {
    settle: { vertex: index },
    road: { edge: index },
    city: { vertex: index },
    roll: NONE,
    discard: { hand },
    robber: { hex: index },
    steal: { seat },
    buy: NONE,
    dev: { card: oneOf('knight', 'road', 'plenty', 'monopoly'), res: opt(list(res, 2)) },
    bank: { give: res, get: res },
    offer: { give: hand, get: hand },
    answer: { accept: bool },
    confirm: { seat },
    cancel: NONE,
    end: NONE,
  },
  avalon: {
    propose: { team: distinct(seat, 10), say: opt(say) },
    vote: { approve: bool, say: opt(say) },
    quest: { success: bool },
    lady: { target: seat, say: opt(say) },
    assassinate: { target: seat, say: opt(say) },
    speak: { say },
    endSpeech: { say: opt(say) },
  },
  lastcard: {
    play: { card: index, color: opt(oneOf(...LC_COLORS)), call: opt(bool) },
    draw: NONE,
    pass: NONE,
    challenge: NONE,
  },
  citadels: {
    draft_pick: { charId },
    draft_discard: { charId },
    income_gold: NONE,
    income_cards: NONE,
    keep_card: { cardId: id },
    collect_tax: NONE,
    assassinate: { targetChar: charId },
    steal: { targetChar: charId },
    magician_swap: { targetSeat: seat },
    magician_redraw: { cardIds: list(id, 60) },
    build: { cardId: id },
    warlord_destroy: { targetSeat: seat, cardId: id },
    use_lab: { cardId: id },
    use_smithy: NONE,
    graveyard_buy: { buy: bool },
    end_turn: NONE,
  },
  arknova: {
    keep_opening: { cards: distinct(id, 8) },
    discard_final: { cardId: id },
    discard_hand: { cardId: id },
    harbor_discard: { cardId: id },
    play_action: { action: arkAction, xTokens: int(0, 5), asXToken: opt(bool) },
    cancel_action: NONE,
    cards_draw_deck: NONE,
    cards_take_display: { folderIndex: folder, snap: opt(bool) },
    cards_skip: NONE,
    build_place: { ...arkBuild, asEngineer: opt(bool) },
    build_done: NONE,
    play_animal: { cardId: id, buildingId: int(-1, 400), displayIndex: opt(folder) },
    animals_take_small: { displayIndex: folder },
    animals_done: NONE,
    assoc_reputation: NONE,
    assoc_partner_zoo: { continent },
    assoc_university: { university },
    assoc_project: {
      projectId: id,
      position: int(1, 3),
      leftTokenIndex: int(0, 6),
      source: oneOf('board', 'hand', 'display'),
      displayIndex: opt(folder),
      releaseAnimalId: opt(id),
      breedingCardId: opt(id),
    },
    assoc_donate: NONE,
    assoc_done: NONE,
    sponsors_break: NONE,
    play_sponsor: { cardId: id, displayIndex: opt(folder) },
    sponsors_done: NONE,
    place_sponsor_building: { cells: distinct(cell, 12) },
    paid_sponsor_play: { cardId: id },
    paid_sponsor_skip: NONE,
    free_build_place: arkBuild,
    free_build_skip: NONE,
    move_animal: { cardId: id },
    move_animal_done: NONE,
    choose_upgrade: { action: arkAction },
    choose_worker: NONE,
    choose_cp_tile: { tile: oneOf(...Object.keys(ARK_BONUS_TILE_INFO), 'money5') },
    take_card_deck: NONE,
    take_card_display: { folderIndex: folder },
    clever_move: { action: arkActionOrSkip },
    place_multiplier: { action: arkAction },
    gain_partner_zoo: { continent },
    gain_university: { university },
    ab_pick_card: { cardId: id },
    ab_hunter_take: { cardId: id },
    ab_snap_take: { folderIndex: folder },
    ab_snap_replenish: NONE,
    ab_snap_skip: NONE,
    ab_sun_sell: { cardId: id },
    ab_dig_display: { folderIndex: folder },
    ab_dig_hand: { cardId: id },
    ab_dig_done: NONE,
    ab_pouch_tuck: { cardId: id },
    ab_resist_keep: { cardId: id },
    ab_project_take: { projectId: id },
    ab_boost_place: { slot: oneOf(1, 5, 'skip') },
    ab_pick_target: { targetSeat: seat },
    ab_pilfer_respond: { mode: oneOf('card', 'money') },
    waza_choose_kind: { kind: oneOf('small', 'large') },
    okapi_respond: { use: bool },
    multiplier_repeat: { repeat: bool },
    extra_action_play: { action: arkActionOrSkip, xTokens: int(0, 5) },
  },
  greed: {
    decide: { go: bool },
  },
  codenames: {
    clue: { word: (v) => typeof v === 'string' && v.trim().length >= 1 && v.length <= 24, count: int(-1, 9) },
    guess: { index: int(0, 24) },
    mark: { index: int(0, 24) },
    pass: NONE,
  },
  monopoly: {
    choose_route: { to: int(0, 99) },
    ride_metro: { to: int(0, 99) },
    skip_metro: NONE,
    roll: NONE,
    buy: NONE,
    decline_buy: NONE,
    bid: { amount: int(10, 1_000_000) },
    pass_bid: NONE,
    build: { tile: int(0, 99) },
    sell_house: { tile: int(0, 99) },
    mortgage: { tile: int(0, 99) },
    unmortgage: { tile: int(0, 99) },
    pay_bail: NONE,
    use_card: NONE,
    pay_debt: NONE,
    bankrupt: NONE,
    offer_trade: {
      toSeat: seat,
      giveCash: int(0, 50_000),
      wantCash: int(0, 50_000),
      giveTiles: distinct(int(0, 99), 100),
      wantTiles: distinct(int(0, 99), 100),
    },
    accept_trade: NONE,
    reject_trade: NONE,
    cancel_trade: NONE,
    end_turn: NONE,
  },
  mosaic: {
    pick: {
      source: (v) => v === 'center' || (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 8),
      color: oneOf('cobalt', 'amber', 'crimson', 'jade', 'ink'),
      targetRow: int(-1, 4),
    },
  },
  duel: {
    draft_wonder: { wonderId: (v) => typeof v === 'string' && v.length >= 2 && v.length <= 32 },
    build: { slot: int(0, 19) },
    discard: { slot: int(0, 19) },
    wonder: {
      slot: int(0, 19),
      wonderId: (v) => typeof v === 'string' && v.length >= 2 && v.length <= 32,
    },
    pick_token: { tokenId: (v) => typeof v === 'string' && v.length >= 2 && v.length <= 32 },
    destroy_card: { cardId: (v) => typeof v === 'string' && v.length >= 2 && v.length <= 32 },
    build_discard: { cardId: (v) => typeof v === 'string' && v.length >= 2 && v.length <= 32 },
    choose_starter: { seat: oneOf(0, 1) },
  },
  foundry: {
    build: {
      cardIndices: list(int(0, 11), 2),
      cityId: (v) => typeof v === 'string' && v.length >= 2 && v.length <= 32,
      slotIdx: int(0, 3),
      industry: oneOf('coal', 'iron', 'brewery', 'cotton', 'goods', 'pottery'),
    },
    network: {
      cardIndex: int(0, 11),
      edgeIds: list((v) => typeof v === 'string' && v.length >= 3 && v.length <= 32, 2),
    },
    develop: {
      cardIndex: int(0, 11),
      industries: list(oneOf('coal', 'iron', 'brewery', 'cotton', 'goods', 'pottery'), 2),
    },
    sell: {
      cardIndex: int(0, 11),
      sales: list(
        object({
          cityId: id,
          slotIdx: int(0, 3),
          merchantId: id,
        }),
        6,
      ),
    },
    loan: { cardIndex: int(0, 11) },
    scout: { cardIndices: distinct(int(0, 11), 3) },
    pass: { cardIndex: int(-1, 11) },
    bonus_develop: {
      industry: (v) => v === null || (typeof v === 'string' && ['coal', 'iron', 'brewery', 'cotton', 'goods', 'pottery'].includes(v)),
    },
    liquidate: {
      cityId: (v) => typeof v === 'string' && v.length >= 2 && v.length <= 32,
      slotIdx: int(0, 3),
    },
  },
  drift: {
    pick: { cardId: id },
    row: NONE,
    use: { cardId: id, target: opt(seat) },
    give: { cardId: id, target: seat },
    grab: { target: seat, want: opt(oneOf('water', 'ration', 'oar', 'harpoon', 'buoy', 'medkit', 'flare', 'treasure')) },
    seize: NONE,
    skill: { target: opt(seat), which: opt(oneOf('love', 'hate')) },
    wait: NONE,
    steer: NONE,
    resolve: { target: opt(seat), give: opt(list(seat, 2)) },
  },
  gomoku: {
    place: { idx: int(0, 224) },
    request: { kind: oneOf('undo', 'draw') },
    respond: { accept: bool },
    cancel_request: NONE,
    resign: NONE,
  },
  xiangqi: {
    move: { from: int(0, 89), to: int(0, 89) },
    request: { kind: oneOf('undo', 'draw') },
    respond: { accept: bool },
    cancel_request: NONE,
    resign: NONE,
  },
  holdem: {
    fold: NONE,
    check: NONE,
    call: NONE,
    raise: { to: int(1, 200_000) },
    next_hand: NONE,
  },
  dengyan: {
    play: { cards: distinct(int(0, 53), 12), rank: opt(int(0, 13)) },
    pass: NONE,
    next_round: NONE,
  },  // 你画我猜. Strokes use their own event (game:stroke); `tick` is the server's clock and has no schema on purpose.
  draw: {
    choose: { index: int(0, 2) },
    guess: { text: (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= 60 },
    undo: NONE,
    clear: NONE,
    end: NONE,
  },
  doudizhu: {
    bid: { take: bool },
    play: { cards: distinct(int(0, 53), 20) },
    pass: NONE,
    next_round: NONE,
  },
  guandan: {
    play: { cards: distinct(int(0, 107), 27) },
    pass: NONE,
    give_back: { card: int(0, 107) },
    next_hand: NONE,
  },
};

/** A clean copy holding only the known fields, or null when the action does not have the right shape. */
export function parseAction(gameType: GameType, raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !Object.hasOwn(ACTION_SCHEMAS, gameType)) return null;
  const input = raw as Record<string, unknown>;
  const schema = ACTION_SCHEMAS[gameType];
  if (typeof input.type !== 'string' || !Object.hasOwn(schema, input.type)) return null;
  const out: Record<string, unknown> = { type: input.type };
  for (const [key, field] of Object.entries(schema[input.type])) {
    const value = Object.hasOwn(input, key) ? input[key] : undefined;
    if (!fits(field, value)) return null;
    if (value !== undefined && value !== null) out[key] = value;
  }
  return out;
}
