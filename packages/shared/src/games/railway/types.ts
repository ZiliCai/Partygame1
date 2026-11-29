import type { RoomSeat } from '../../types/common.js';
import type { RailCard, RailColor } from './data.js';

export type RailHand = Record<RailCard, number>;
export type RailAction =
  | { type: 'keep'; ids: number[] }
  | { type: 'blind' | 'tickets' | 'pass' }
  | { type: 'face'; slot: number }
  | { type: 'claim'; route: number; color: RailColor; locos: number };

export interface RailFinal {
  completed: number;
  ticketPoints: number;
  longest: number;
  path: number[];
  bonus: number;
  total: number;
}

interface RailTable {
  phase: 'setup' | 'turn' | 'second' | 'choose' | 'finished';
  active: number;
  turns: number;
  remainingTurns: number | null;
  endReason: 'trains' | 'limit' | 'blocked' | null;
  owners: (number | null)[];
  market: RailCard[];
  log: string[];
}

interface RailPublicPlayer extends Pick<
  RoomSeat,
  'seatIndex' | 'userId' | 'nickname' | 'avatarId' | 'isBot'
> {
  trains: number;
  points: number;
  final: RailFinal | null;
}

export interface RailPlayer extends RailPublicPlayer {
  hand: RailHand;
  tickets: number[];
  offer: number[];
}

export interface RailwayState extends RailTable {
  players: RailPlayer[];
  deck: RailCard[];
  discard: RailCard[];
  ticketDeck: number[];
  passes: number;
}

export interface RailVisiblePlayer extends RailPublicPlayer {
  handCount: number;
  ticketCount: number;
  tickets?: { id: number; done: boolean }[];
}

export interface RailwayView extends RailTable {
  players: RailVisiblePlayer[];
  viewer: number | null;
  hand: RailHand | null;
  offer: number[];
  supply: number;
  ticketsLeft: number;
}
