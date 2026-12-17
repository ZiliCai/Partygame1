import { Dices, BookOpen, Clock3, Users, Star, GraduationCap, Plus } from 'lucide-react';
import { GUIDES, isStoryGame, gameAllowsBots, type GameCatalogEntry } from '@partygame/shared';
import { Sheet } from './Sheet';
import { Album } from '../story/Album';
import { storyText } from '../story/StoryText';
import { keepWords } from '../../lib/keepWords';
import { coverOf } from '../GameCoverArt';

export function GameInfo({ game }: { game: GameCatalogEntry }) {
  const { minPlayers: min, maxPlayers: max } = game;
  return (
    <span className="game-meta">
      <span>
        <Users />
        {min === max ? min : min + '–' + max} 人
      </span>
      <span>
        <Clock3 />
        {game.estimatedMinutes.replace('-', '–')}
      </span>
    </span>
  );
}

export function Primer({ game }: { game: GameCatalogEntry }) {
  const guide = GUIDES[game.id];
  return (
    <section className="primer">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h3 className="inline-flex gap-1.5 items-center font-bold">
          <BookOpen size={17} /> 30 秒看懂玩法
        </h3>
        <span className="flex items-center gap-0.5 text-xs" aria-label={'难度 ' + guide.difficulty + ' 星'}>
          难度&nbsp;
          {[1, 2, 3, 4, 5].map((n) => (
            <Star
              key={n}
              size={13}
              color={n <= guide.difficulty ? '#bd651c' : '#cfc5b5'}
              fill={n <= guide.difficulty ? '#f5ad40' : 'none'}
            />
          ))}
        </span>
      </div>
      <ol>
        {guide.steps.map((s, i) => (
          <li key={i}>
            <b>{i + 1}</b>
            <span className="min-w-0">{storyText(game.id, s)}</span>
          </li>
        ))}
      </ol>
      <p className="text-xs text-[#615b4b]">
        推荐 {guide.best} 人 · {gameAllowsBots(game.id) ? '可与电脑陪练' : '需要真人桌友'}
      </p>
    </section>
  );
}

export function GameIntro({
  game,
  close,
  launch,
  busy,
  reroll,
}: {
  reroll?: () => void;
  game: GameCatalogEntry;
  close: () => void;
  launch: (practice: boolean) => void;
  busy: boolean;
}) {
  const cover = coverOf(game.id);
  return (
    <Sheet title={game.name} onClose={close}>
      <img className="w-full aspect-[2.4] object-cover rounded-2xl" src={cover.src} alt={cover.alt}
        style={isStoryGame(game.id) ? { objectPosition: '50% 30%' } : undefined} />
      <div className="flex items-center justify-between flex-wrap mt-3 gap-1 text-sm">
        <b>{game.subtitle}</b>
        <GameInfo game={game} />
      </div>
      {isStoryGame(game.id) && <p className="mt-3 text-sm leading-relaxed text-[#554334] [text-wrap:pretty]">{keepWords(game.description)}</p>}
      <Primer game={game} />
      {isStoryGame(game.id) && <Album key={game.id} id={game.id} />}
      {!isStoryGame(game.id) && <details className="text-[13px] leading-6 text-[#625746] mb-3">
        <summary className="cursor-pointer font-semibold">更多玩法介绍</summary>
        {keepWords(game.description)}
      </details>}
      {reroll && (
        <button className="party-link mb-3" disabled={busy} onClick={reroll}>
          <Dices size={16} />
          再抽一款
        </button>
      )}
      <div className="club-actions">
        {gameAllowsBots(game.id) && (
          <button disabled={busy} className="club-btn subtle" onClick={() => launch(true)}>
            <GraduationCap size={19} />
            教我玩
          </button>
        )}
        <button disabled={busy} className="club-btn" onClick={() => launch(false)}>
          <Plus size={18} />
          {busy ? '建房中…' : '创建房间'}
        </button>
      </div>
    </Sheet>
  );
}
