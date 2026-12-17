import { renderToStaticMarkup as render } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  GAME_CATALOG, GALLERY_FEATURES, STORY_ENGINES, STORY_IDS,
  type GameEngine, type GalleryBoard, type RoomSeat, type RoomState,
  type StoryAction, type StoryConfig, type StoryState, type StoryView,
} from '@partygame/shared';
import { Primer } from '../club/GameIntro';
import { makeLogMarker } from '../LogText';
import { StoryHandbook } from './StoryRules';
import { StoryGameView } from './StoryGameView';
import { storyText } from './StoryText';
import { Gallery } from './Journeys';
import type { Controls } from './common';

vi.mock('../../lib/sound', () => ({ sound: {} }));

function seats(n: number): RoomSeat[] {
  return ['山茶', '海盐', '松子', '朱砂'].slice(0, n).map((nickname, i) => ({
    nickname, seatIndex: i, userId: 'p' + i, avatarId: 'a01', isHost: i === 0,
    ready: true, connected: true, isBot: false,
  }));
}
function seeded(seed: number) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}

describe('story vocabulary', () => {
  it.each(STORY_IDS)('%s uses the regular rule chips in the introduction and room rules', (id) => {
    const game = GAME_CATALOG.find((g) => g.id === id)!;
    expect(render(<Primer game={game} />)).toContain('class="pg-rt"');
    expect(render(<StoryHandbook id={id} />)).toContain('class="pg-rt"');
  });

  it.each(STORY_IDS)('%s renders its terms in play and keeps the log readable through the ending', (id) => {
    const game = GAME_CATALOG.find((g) => g.id === id)!;
    const e: GameEngine<StoryState<unknown>, StoryAction, StoryConfig, StoryView> = STORY_ENGINES[id];
    const rng = seeded(1903);
    let state = e.createInitialState(seats(Math.min(4, game.maxPlayers)), e.getDefaultConfig(), rng);
    const draw = (seat: number | null) => {
      const room = { game: e.projectStateForViewer(state, seat), gameType: id } as RoomState;
      return render(<StoryGameView room={room} coaching={false} onAction={async () => {}}
        onLeave={() => {}} onRematch={() => {}} />);
    };
    let sawTerm = false;
    for (let round = 0; !state.ending && round < 50; round++) {
      const active = e.getActiveSeats!(state);
      expect(active.length).toBeGreaterThan(0);
      const html = draw(active[0]);
      if (html.includes('class="pg-rt"')) sawTerm = true;
      if (state.events.length) expect(html).toContain('class="tale-latest"');
      for (const seat of active) {
        const action = e.chooseBotAction(state, seat, rng)!;
        state = e.applyAction(state, seat, action, rng).state;
      }
    }
    expect(sawTerm).toBe(true);
    expect(draw(null)).toContain('结局揭秘');
  });

  it('keeps terms local to a game and signed changes inside a single chip', () => {
    // Words outside a game's vocabulary stay plain text, only kept whole across line breaks.
    const plain = (html: string) => html.replace(/<span class="pg-kw">([^<]*)<\/span>/g, '$1');
    expect(render(storyText('starlit', '朱砂'))).toBe('<span class="pg-kw">朱砂</span>');
    expect(plain(render(storyText('ludo', '朱砂 星火')))).toBe('朱砂 星火');
    expect(render(storyText('ludo', '朱砂 星火'))).not.toContain('pg-rt');
    const changes = render(storyText('beacon', '灯油 −2，士气 +1'));
    expect(changes).toContain('title="灯油 −2"');
    expect(changes).toContain('title="士气 +1"');
    expect(render(storyText('starlit', '太阳印'))).toContain('title="太阳印"');
  });

  it('keeps Chinese words, counts and a chip with its word on one line', () => {
    const html = render(storyText('duet', '结局时店资至少 5，最后选留下或两地生活。'));
    expect(html).toContain('<span class="pg-kw">至少</span>\u00a05，');
    expect(html).toContain('<span class="pg-kw">生活</span>。');
    // A chip at the end travels with the word before it, so it is never alone on the last line.
    expect(render(storyText('duet', '答对一次对方的回忆。'))).toMatch(/<span class="pg-kw">的<span class="pg-rt"[^>]*title="回忆"/);
    // Words the dictionary misses still keep together before a comma, and a count keeps its measure word.
    expect(render(storyText('starlit', '修补星帆，'))).toContain('<span class="pg-kw">星帆</span>，');
    expect(render(storyText('duet', '两盏灯'))).toContain('<span class="pg-kw">两盏</span>');
  });

  it('preserves nicknames, item titles and the default non-story log renderer', () => {
    const names = [{ name: '点亮星火' }];
    const mark = makeLogMarker(names, [], (s) => storyText('starlit', s));
    const text = '点亮星火选择「太阳印」，星火 +3';
    const html = render(mark(text));
    expect(html).toContain('class="pg-log-name">点亮星火</span>');
    expect(html).toContain('class="pg-log-item">太阳印</span>');
    expect(html.match(/class="pg-rt"/g)).toHaveLength(1);
    expect(render(makeLogMarker(names)(text))).not.toContain('pg-rt');
  });
});

const engine = STORY_ENGINES.gallery;
function scan(seed: number) {
  const rng = seeded(seed);
  const start = engine.createInitialState(seats(4), engine.getDefaultConfig(), rng);
  const thief = engine.getCurrentTurnSeat(start)!;
  return engine.applyAction(start, thief, engine.getLegalActions(start, thief)[0], rng).state;
}
function table(v: StoryView<GalleryBoard>, key = '') {
  const noop = () => {};
  const c: Controls = { key, path: [], pick: noop, open: noop, group: noop, commit: noop, busy: false, coaching: false };
  return render(<Gallery v={v} c={c} />);
}

describe('失色画廊', () => {
  it('illustrates both values of every field on the hand and in the public reference', () => {
    const handbook = render(<StoryHandbook id="gallery" />);
    // These deals hide paintings 0 and 31, which have opposite values in every field.
    const hands = [467, 80].map((seed) => {
      const state = scan(seed);
      const html = table(engine.projectStateForViewer(state, state.data.keeper));
      expect(html.match(/class="tale-trait-card"/g)).toHaveLength(5);
      return html.split('class="tale-trait-hand"')[1].split('class="tale-commit"')[0];
    }).join('');
    for (const { values } of GALLERY_FEATURES) {
      for (const word of values) {
        for (const html of [handbook, hands]) {
          expect(html).toContain('title="' + word + '"><span class="pg-rt-ico"><svg');
        }
      }
    }
  });

  it('keeps the selected clue private until resolution, including when key 0 is also a painting id', () => {
    let state = scan(467);
    const { keeper, thief } = state.data;
    const other = state.players.findIndex((_, i) => i !== keeper && i !== thief);
    const view = (i: number | null) => engine.projectStateForViewer(state, i);
    const preview = table(view(keeper), '0');
    expect(preview).toContain('公开「朱砂」');
    expect(preview).toContain('class="is-match"');
    expect(preview).not.toMatch(/aria-pressed="true"[^>]*class="tale-piece/);
    const clue = engine.getLegalActions(state, keeper).find((a) => a.key === '0')!;
    state = engine.applyAction(state, keeper, clue).state;
    expect(table(view(keeper))).toContain('已锁定');
    expect(table(view(keeper))).not.toContain('tale-trait-hand');
    for (const seat of [other, thief, null]) {
      const v = view(seat);
      if (seat !== thief) expect(v.body.secret).toBeNull();
      expect(v.body.clues).toEqual([]);
      expect(v.picked).toBeFalsy();
      expect(table(v, '0')).not.toMatch(/tale-trait-hand|is-match|公开「/);
    }
    for (const seat of engine.getActiveSeats!(state)) {
      state = engine.applyAction(state, seat, engine.getLegalActions(state, seat)[0]).state;
    }
    const spectator = view(null);
    expect(spectator.body.clues[0].label).toBe('颜料 · 朱砂');
    const html = table(spectator);
    expect(html.split('class="tale-clues"')[1].split('</div>')[0]).toContain('title="朱砂"');
    expect(html.split('class="tale-latest"')[1]).toContain('title="朱砂"');
    expect(table(view(keeper)).match(/class="tale-trait-card"/g)).toHaveLength(4);
  });
});
