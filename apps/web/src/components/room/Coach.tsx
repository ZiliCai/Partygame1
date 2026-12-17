import { TurnClock } from './TurnClock';
import { useEffect, useRef, useState } from 'react';
import { BookOpenCheck, X } from 'lucide-react';
import { GUIDES, isStoryGame, type StoryView, type RoomState, type ArkView, type IsleView } from '@partygame/shared';
import { useParty } from './partyContext';
import { feedback } from './Social';
import { storyText } from '../story/StoryText';

function prompt(room: RoomState) {
  if (isStoryGame(room.gameType) && room.game && room.myTurn) return (room.game as StoryView).prompt;
  if (room.gameType === 'draw') return GUIDES.draw.hint;
  if (room.myTurn === false) return '现在由其他桌友行动。可以先看看桌面，轮到你时这里会提醒。';
  const view = room.game as { phase?: string };
  if (room.gameType === 'gems')
    return view.phase === 'discard'
      ? '手中的宝石超过上限。点自己面前的宝石交回多出的部分。'
      : '点供应区亮起的宝石，凑齐可用组合后点「拿取」。也可点卡牌查看购买条件。';
  if (room.gameType === 'isle') {
    const v = room.game as IsleView;
    switch (v.phase) {
      case 'setup':
        return v.setup.vertex === null
          ? '点发光的空交点建村。相邻地块决定你能收到什么资源。'
          : '从刚建好的村庄出发，点亮起的边铺一条路。';
      case 'roll':
        return '掷骰决定资源产出。点数对应的地块给附近有建筑的玩家发资源。';
      case 'discard':
        return '掷出了 7，按提示选出需要交回的资源。';
      case 'robber':
        return '选一块新的地块移动山贼，所在的地块将暂停生产。';
      case 'steal':
        return '选择山贼附近的一位玩家，拿走一张随机资源。';
      case 'main':
        return '看下方资源，能建造就选一种建筑再点地图。资源不够时可以交易或结束回合。';
    }
  }
  if (room.gameType === 'arknova') {
    const v = room.game as ArkView;
    if (v.phase === 'opening_draft') return '挑四张起手牌，先留建起来便宜的小动物和目标相近的项目。';
    if (v.pending?.kind === 'act_build') return '选馆舍大小，再点空地，可以旋转。第一座建筑要靠边。';
    if (v.pending?.kind === 'act_animals') return '检查馆舍、资金和图标条件，再从手牌里选动物入园。';
    if (v.pending?.kind === 'turn') return '点一张行动牌，越靠右越强。试试先建馆舍，再让动物入园。';
  }
  return GUIDES[room.gameType].hint;
}
export function Coach({ enabled, stop }: { enabled: boolean; stop: () => void }) {
  const { room, me, open } = useParty();
  const [explanation, setExplanation] = useState('');
  // A hint seen on an earlier turn shrinks to one line so it stops pushing the table down; tap to reread.
  const seen = useRef(new Map<string, number>());
  const [expanded, setExpanded] = useState('');
  const text = room.status === 'playing' && me ? prompt(room) : '';
  const turn = isStoryGame(room.gameType) && room.game ? (room.game as StoryView).step : 0;
  if (text && !seen.current.has(text)) seen.current.set(text, turn);
  const brief = !!text && turn > (seen.current.get(text) ?? turn) && expanded !== text;
  useEffect(() => {
    if (!enabled || !me || room.status !== 'playing') return;
    const tap = (event: PointerEvent) => {
      const el = (event.target as Element)?.closest?.(
        'button:disabled,[aria-disabled="true"],[data-coach-reason]',
      );
      if (!el || el.closest('dialog,.party-dock,.club-surface')) return;
      const reason = el.getAttribute('data-coach-reason') || el.getAttribute('title');
      setExplanation(reason || prompt(room));
    };
    document.addEventListener('pointerdown', tap, true);
    return () => document.removeEventListener('pointerdown', tap, true);
  }, [enabled, me, room]);
  useEffect(() => {
    if (!explanation) return;
    const id = setTimeout(() => setExplanation(''), 3600);
    return () => clearTimeout(id);
  }, [explanation]);
  useEffect(() => {
    if (room.myTurn) feedback();
  }, [room.myTurn]);
  if (room.status !== 'playing' || !me) return null;
  if (!enabled) return <TurnClock />;
  return (
    <div className={'party-coach' + (brief ? ' is-brief' : '')} role="status">
      <button onClick={() => open('guide')} aria-label="查看完整教学">
        <BookOpenCheck size={19} />
      </button>
      <div className="coach-text" onClick={() => setExpanded(brief ? text : '')}>
        <b>{room.party?.practice ? '电脑陪练' : room.myTurn ? '轮到你了' : '首局引导'}</b> · {storyText(room.gameType, text)}{' '}
        <TurnClock compact />
      </div>
      <button onClick={stop} aria-label="关闭引导">
        <X size={16} />
      </button>
      {explanation && <div className="coach-why">{storyText(room.gameType, explanation)}</div>}
    </div>
  );
}
