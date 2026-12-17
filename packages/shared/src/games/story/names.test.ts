import { describe, expect, it } from 'vitest';
import type { RoomSeat } from '../../types/common.js';
import { actorName } from './engine.js';
import { STORY_ENGINES } from './index.js';
import { rehearseRail, type ExpressBoard } from './rail.js';

function seats(names: string[]): RoomSeat[] {
  return names.map((nickname, i) => ({
    seatIndex: i, userId: 'p' + i, avatarId: 'a01', nickname,
    isBot: false, isHost: i === 0, ready: true, connected: true,
  }));
}
const rng = () => 0.37;

describe('story logs name players', () => {
  it('uses nicknames, adding the seat only to tell two equal nicknames apart', () => {
    const s = { players: seats(['山茶', '海盐', '山茶']).map((p) => ({ ...p })) };
    expect(actorName(s, 1)).toBe('海盐');
    expect(actorName(s, 0)).toBe('山茶（1号）');
    expect(actorName(s, 2)).toBe('山茶（3号）');
  });

  it('云轨快递 logs every beat and the station event by name, including who the event moved', () => {
    const e = STORY_ENGINES.express;
    let state = e.createInitialState(seats(['山茶', '海盐', '松子']), e.getDefaultConfig(), rng);
    // 紧急刹车: everyone inside slides one car toward the front after the first beat.
    state.data.forecast[0] = 3;
    state.data.riders.forEach((p) => { p.car = 2; p.roof = false; });
    for (const seat of [0, 1, 2]) state = e.applyAction(state, seat, { type: 'decide', step: state.step, key: 'RL' }).state;
    const lines = state.events.map((x) => x.text);
    expect(lines.join('\n')).not.toMatch(/\d号/);
    expect(lines[0]).toMatch(/^第 1 拍 · .*山茶到卧铺/);
    expect(lines[1]).toBe('紧急刹车 · 山茶滑到花房，海盐滑到花房，松子滑到花房');
    const slide = state.data.replay.find((f) => f.label === '紧急刹车');
    expect(slide?.notes).toEqual(['山茶滑到花房', '海盐滑到花房', '松子滑到花房']);
  });

  it('云轨快递 rehearsal says where the station event moves you between the two beats', () => {
    const e = STORY_ENGINES.express;
    const state = e.createInitialState(seats(['山茶', '海盐']), e.getDefaultConfig(), rng);
    state.data.forecast[0] = 3;
    state.data.riders[0].car = 1;
    state.data.riders[0].roof = false;
    const board = e.projectStateForViewer(state, 0).body as ExpressBoard;
    const { steps, notes, rider } = rehearseRail(board, 0, 'RP');
    expect(notes[0]).toBe('到花房');
    expect(steps.slice(0, 2)).toEqual(['到花房', '紧急刹车，滑到餐车']);
    expect(rider.car).toBe(1);
  });
});
