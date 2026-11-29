/** 《丰饶岛》: faithful replica of the classic hex-island trading game (base rules). Rules: docs/isle/RULES.md */
import type { RoomSeat } from '../../types/common.js';

export type IsleRes = 'wood' | 'brick' | 'cotton' | 'wheat' | 'ore';
export type IsleTerrain = IsleRes | 'desert';
export type IsleHand = Record<IsleRes, number>;
export type IsleDev = 'knight' | 'road' | 'plenty' | 'monopoly' | 'point';
export type IslePortKind = IsleRes | 'any';

export interface IsleBoard {
  /** Per hex (see ISLE_HEXES). */
  terrain: IsleTerrain[];
  /** Number token per hex; null on the desert. */
  numbers: (number | null)[];
  /** Harbours on coastal edges. */
  ports: { edge: number; kind: IslePortKind }[];
}

export interface IsleBuilding {
  seat: number;
  kind: 'settlement' | 'city';
}

/** An open offer from the player whose turn it is to everyone else. */
export interface IsleOffer {
  id: number;
  from: number;
  /** What the proposer hands over. */
  give: IsleHand;
  /** What the proposer wants back. */
  get: IsleHand;
  /** seat → accepted? (missing = not answered yet). */
  answers: Record<number, boolean>;
}

export type IsleEvent = { seq: number; seat: number } & (
  | { kind: 'roll'; dice: [number, number]; gains: { seat: number; hand: IsleHand }[]; blocked: number | null; short: IsleRes[] }
  | { kind: 'build'; piece: 'road' | 'settlement' | 'city'; at: number; free?: boolean }
  | { kind: 'robber'; hex: number }
  /** `res` is only visible to the two players involved. */
  | { kind: 'steal'; from: number; res: IsleRes | null }
  | { kind: 'discard'; n: number; hand: IsleHand | null }
  | { kind: 'buy' }
  | { kind: 'dev'; card: Exclude<IsleDev, 'point'>; res?: IsleRes[]; taken?: number }
  | { kind: 'bank'; give: IsleRes; n: number; get: IsleRes }
  | { kind: 'trade'; with: number; give: IsleHand; get: IsleHand }
  | { kind: 'setupGain'; hand: IsleHand }
  | { kind: 'award'; award: 'road' | 'army'; length: number; prev: number | null }
  | { kind: 'turn'; turn: number }
);

export type IsleAction =
  | { type: 'settle'; vertex: number }
  | { type: 'road'; edge: number }
  | { type: 'city'; vertex: number }
  | { type: 'roll' }
  | { type: 'discard'; hand: IsleHand }
  | { type: 'robber'; hex: number }
  | { type: 'steal'; seat: number }
  | { type: 'buy' }
  | { type: 'dev'; card: 'knight' | 'road' | 'plenty' | 'monopoly'; res?: IsleRes[] }
  | { type: 'bank'; give: IsleRes; get: IsleRes }
  | { type: 'offer'; give: IsleHand; get: IsleHand }
  | { type: 'answer'; accept: boolean }
  | { type: 'confirm'; seat: number }
  | { type: 'cancel' }
  | { type: 'end' };

export type IslePhase = 'setup' | 'roll' | 'discard' | 'robber' | 'steal' | 'main' | 'finished';

interface IslePublicPlayer extends Pick<RoomSeat, 'seatIndex' | 'userId' | 'nickname' | 'avatarId' | 'isBot'> {
  knights: number;
  /** Longest continuous road of this player right now. */
  roadLength: number;
  pieces: { road: number; settlement: number; city: number };
  stats: { rolled7: number; stolen: number; trades: number; produced: number };
}

export interface IslePlayer extends IslePublicPlayer {
  hand: IsleHand;
  /** Development cards that can be played (bought before this turn) — point cards included. */
  dev: IsleDev[];
  /** Bought this turn: not playable yet. */
  fresh: IsleDev[];
}

export interface IsleState {
  phase: IslePhase;
  board: IsleBoard;
  robber: number;
  /** Per vertex. */
  buildings: (IsleBuilding | null)[];
  /** Per edge: owner seat. */
  roads: (number | null)[];
  bank: IsleHand;
  devDeck: IsleDev[];
  /** Seats in turn order. */
  order: number[];
  current: number;
  turn: number;
  /** Setup placements done so far (each = settlement + road); `vertex` = settlement waiting for its road. */
  setup: { step: number; vertex: number | null };
  dice: [number, number] | null;
  /** Seats that still have to discard on a 7, and how many cards. */
  discards: Record<number, number>;
  /** Where to return after the robber / steal (a knight can be played before rolling). */
  resume: 'roll' | 'main';
  stealFrom: number[];
  /** Roads left from a road-building card. */
  freeRoads: number;
  devPlayed: boolean;
  offer: IsleOffer | null;
  offerSeq: number;
  /** Offers made this turn (bots stop after a couple). */
  offersThisTurn: number;
  longestRoad: number | null;
  largestArmy: number | null;
  target: number;
  winner: number | null;
  seq: number;
  events: IsleEvent[];
  log: string[];
  players: IslePlayer[];
}

export interface IsleViewPlayer extends IslePublicPlayer {
  handCount: number;
  devCount: number;
  /** Points everyone can see (no hidden point cards). */
  points: number;
  /** Played knights are public; revealed at game end: total points including point cards. */
  finalPoints: number | null;
}

export interface IsleView extends Omit<IsleState, 'players' | 'devDeck' | 'events'> {
  devLeft: number;
  events: IsleEvent[];
  players: IsleViewPlayer[];
  viewer: number | null;
  /** The viewer's private info. */
  hand: IsleHand | null;
  dev: IsleDev[] | null;
  fresh: IsleDev[] | null;
  /** The viewer's own total including point cards. */
  myPoints: number | null;
}
