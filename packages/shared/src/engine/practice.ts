import type { RoomSeat } from '../types/common.js';
import type { GameEngine } from './types.js';

/**
 * Start a practice (教我玩) table: in hidden-role games, deal again until the learner's seat gets a role
 * that suits a first game, so nobody learns a game as its lone traitor. Gives up after `tries` deals.
 */
export function dealForLearner<S, C>(
  engine: Pick<GameEngine<S, unknown, C, unknown>, 'createInitialState' | 'isBeginnerRole'>,
  seats: RoomSeat[],
  config: C,
  learnerSeat: number,
  rng: () => number = Math.random,
  tries = 64,
): S {
  let state = engine.createInitialState(seats, config, rng);
  for (let i = 1; i < tries && engine.isBeginnerRole && !engine.isBeginnerRole(state, learnerSeat); i++) {
    state = engine.createInitialState(seats, config, rng);
  }
  return state;
}
