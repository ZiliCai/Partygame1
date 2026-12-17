import { STORY_LIBRARY, isStoryGame, type StoryConfig, type StoryId } from '@partygame/shared';
import type { RuleProps } from '../room/HouseRules';
import { GalleryLegend } from './GalleryTraits';
import { storyText } from './StoryText';
import { HANDBOOK } from './rules';

/** Shared by the room settings and the in-game notebook. */
export function StoryHandbook({ id }: { id: StoryId }) {
  return <>
    {HANDBOOK[id].map(([title, rule], i) => (
      <section key={title} className="mt-2">
        <b>{title}</b>
        <p>{storyText(id, rule)}</p>
        {id === 'gallery' && i === 0 && <GalleryLegend />}
      </section>
    ))}
  </>;
}

export function StoryRules({ room, isHost, update }: RuleProps) {
  const id = room.gameType;
  if (!isStoryGame(id)) return null;
  const entry = STORY_LIBRARY[id];
  const current = (room.config as StoryConfig).mode;
  return (
    <div className="space-y-3 text-xs text-[#473a29]">
      <div className="flex items-center gap-2">
        <b>本局玩法</b>
        <span>{!isHost && '由房主选择'}</span>
      </div>
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#f1eadf] p-1">
        {(['standard', 'challenge'] as const).map((mode, j) => (
          <button key={mode} type="button" onClick={() => update({ mode })} disabled={!isHost}
            aria-pressed={current === mode}
            className={'min-h-11 rounded-lg px-1 font-semibold ' + (current === mode ? 'bg-white text-[#1d5647] shadow-sm' : 'text-[#725d49]')}>
            {entry.mode[j]}
          </button>
        ))}
      </div>
      <details className="rounded-xl bg-[#f9f5ec] p-3 leading-relaxed">
        <summary className="cursor-pointer font-semibold">查看完整规则 · {entry.listing.name}</summary>
        <StoryHandbook id={id} />
      </details>
    </div>
  );
}
