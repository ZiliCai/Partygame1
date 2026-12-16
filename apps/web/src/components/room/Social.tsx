import { useEffect, useRef, useState } from 'react';
import {
  AlarmClock,
  Hand,
  HandHeart,
  Heart,
  MousePointerClick,
  PartyPopper,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { getGrowthTitle, voiceClipUrl, type Reaction, type ReactionKind } from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { useAuth } from '../../context/AuthContext';
import { LevelTag } from '../GrowthBits';
import { sound } from '../../lib/sound';
import { getSocket } from '../../lib/socket';
import { useParty } from './partyContext';

const choices = {
  poke: [MousePointerClick, '戳一戳'],
  hurry: [AlarmClock, '催一催'],
  like: [Heart, '点赞'],
  clap: [HandHeart, '鼓掌'],
  cup: [Trophy, '递奖杯'],
  tap: [Hand, '敲桌子'],
  cheer: [Sparkles, '拍桌庆祝'],
  confetti: [PartyPopper, '撒花'],
} as const;
const table: ReactionKind[] = ['tap', 'cheer', 'confetti'];
function message(r: Reaction) {
  const to = r.target ?? '全桌';
  switch (r.kind) {
    case 'hurry':
      return r.name + ' 提醒 ' + to + '，该出手啦';
    case 'poke':
      return r.name + ' 戳了戳 ' + to;
    case 'like':
      return r.name + ' 给 ' + to + ' 点了赞';
    case 'clap':
      return r.name + ' 为 ' + to + ' 鼓掌';
    case 'cup':
      return r.name + ' 给 ' + to + ' 递上奖杯';
    case 'cheer':
      return r.name + ' 拍桌叫好！';
    case 'confetti':
      return r.name + ' 撒了一把花瓣';
    case 'tap':
      return r.name + ' 轻敲了两下桌子';
  }
}
export function feedback(pattern: number | number[] = 15) {
  if (
    localStorage.getItem('club-vibration') === '1' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    navigator.vibrate?.(pattern);
}

export function ReactionLayer() {
  const { room } = useParty();
  const { user } = useAuth();
  const [reaction, setReaction] = useState<Reaction | null>(null);
  const [entrance, setEntrance] = useState('');
  const seats = useRef(room.seats);
  const arrivals = useRef(new Set<string>());
  useEffect(() => {
    const before = seats.current;
    seats.current = room.seats;
    const entered = room.seats.find(
      (s) =>
        s.entrance &&
        s.connected &&
        !arrivals.current.has(s.userId) &&
        !before.some((p) => p.userId === s.userId && p.connected),
    );
    if (!entered || localStorage.getItem('club-quiet') === '1') return;
    arrivals.current.add(entered.userId);
    setEntrance(entered.nickname);
  }, [room.seats]);
  useEffect(() => {
    if (!entrance) return;
    const id = setTimeout(() => setEntrance(''), 2400);
    return () => clearTimeout(id);
  }, [entrance]);
  useEffect(() => {
    const socket = getSocket();
    let timer: number | undefined;
    function receive(r: Reaction) {
      if (r.code !== room.code || (r.from !== user?.id && localStorage.getItem('club-quiet') === '1')) return;
      setReaction(r);
      if (r.voice) void sound.voice(voiceClipUrl(r.voice, 'nudge'), { force: r.from === user?.id });
      else if (r.kind === 'tap' || r.kind === 'cheer') {
        sound.playDiceHit();
        setTimeout(() => sound.playDiceHit(), 140);
      } else if (r.kind === 'cup') sound.playCoins();
      else sound.playEmote();
      if (r.to === user?.id) feedback([18, 35, 20]);
      clearTimeout(timer);
      timer = window.setTimeout(() => setReaction(null), 2100);
    }
    socket.on('room:reaction', receive);
    return () => {
      socket.off('room:reaction', receive);
      clearTimeout(timer);
    };
  }, [room.code, user?.id]);
  useEffect(() => {
    if (!reaction || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const s = seats.current.find((s) => s.userId === reaction.to);
    if (!s) return;
    document
      .querySelectorAll('[data-seat-avatar="' + s.seatIndex + '"], [data-party-seat="' + s.seatIndex + '"] img')
      .forEach((el) => {
        el.animate(
          [
            { transform: 'rotate(0)' },
            { transform: 'rotate(-10deg) scale(1.13)' },
            { transform: 'rotate(9deg)' },
            { transform: 'rotate(-5deg)' },
            { transform: 'rotate(0)' },
          ],
          { duration: 440 },
        );
      });
  }, [reaction]);
  if (!reaction && !entrance) return null;
  const Icon = reaction ? choices[reaction.kind][0] : Sparkles;
  return (
    <div className="party-feedback" role="status" key={reaction?.kind + ':' + reaction?.from + ':' + entrance}>
      <Icon size={21} />
      <span>{reaction ? message(reaction) : entrance + ' 带着星光入座了'}</span>
      {(entrance || reaction?.kind === 'confetti' || reaction?.kind === 'cheer' || reaction?.kind === 'cup') && (
        <div aria-hidden="true" className="party-flowers">
          {Array.from({ length: 36 }, (_, i) => (
            <i
              key={i}
              style={{
                left: ((i * 47) % 101) + '%',
                animationDelay: (i % 8) * 0.07 + 's',
                background: ['#ee9b59', '#f3cf57', '#fff4bc', '#56b88a', '#ef786c'][i % 5],
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
function Switch({ name, label }: { name: string; label: string }) {
  const [value, set] = useState(localStorage.getItem(name) === '1');
  return (
    <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
      <input
        type="checkbox"
        className="size-4 accent-[#174a39]"
        checked={value}
        onChange={(e) => {
          set(e.target.checked);
          localStorage.setItem(name, e.target.checked ? '1' : '0');
          if (name === 'club-vibration') feedback();
        }}
      />
      {label}
    </label>
  );
}
export function Social({ player }: { player?: string }) {
  const { room, me, open, act } = useParty();
  const who = room.seats.find((s) => s.userId === player);
  const shared = room.party?.companions?.find((c) => c.id === player);
  const report = room.party?.report.players.find((p) => p.id === player);
  const types: ReactionKind[] = !who ? table : ['poke', 'like', 'clap'];
  if (who && room.status === 'playing' && !who.isBot && who.connected && room.gameType !== 'draw')
    types.push('hurry');
  if (who && room.status === 'finished') types.push('cup');
  return (
    <div>
      {who ? (
        <div className="party-namecard">
          <AvatarBadge avatarId={who.avatarId} size="xl" frameId={who.frameId} />
          <h3>{who.nickname}</h3>
          {who.isBot ? (
            '电脑桌友'
          ) : (
            <div className="inline-flex items-center gap-2">
              <LevelTag level={who.level} />
              {getGrowthTitle(who.titleId)?.name ?? (who.isHost ? '本桌房主' : '本桌好友')}
            </div>
          )}
          <p>{report ? '本次聚会 · ' + report.games + ' 局 · ' + report.wins + ' 次第一' : '还没打完第一局'}</p>
          {who.userId !== me?.userId && !who.isBot && me && (
            <p>
              {shared
                ? '一起玩过 ' +
                  shared.games +
                  ' 局 · 我赢 ' +
                  shared.wins +
                  ' 局 · 对方赢 ' +
                  shared.otherWins +
                  ' 局'
                : room.tableHasMember
                  ? '第一次同桌'
                  : '有会员在座可查看长期交手记录'}
            </p>
          )}
        </div>
      ) : (
        <div className="party-social-list">
          {room.seats.map((s) => (
            <button key={s.userId} onClick={() => open({ player: s.userId })}>
              <AvatarBadge avatarId={s.avatarId} frameId={s.frameId} />
              <span>{s.nickname}</span>
            </button>
          ))}
        </div>
      )}
      {me && me.userId !== player && (
        <div className="party-reacts">
          {types.map((kind) => {
            const [Icon, label] = choices[kind];
            return (
              <button
                key={kind}
                onClick={async () => {
                  if (await act({ type: 'react', kind, to: player })) {
                    open(null);
                    feedback();
                  }
                }}
              >
                <Icon size={21} />
                {label}
              </button>
            );
          })}
        </div>
      )}
      {who && (
        <p className="party-hint">
          {types.includes('hurry') ? '对方思考 15 秒后可提醒一次。' : ''}
          <button className="party-link" onClick={() => open('social')}>
            看全部桌友
          </button>
        </p>
      )}
      {!who && (
        <div className="flex flex-wrap gap-4 py-3">
          <Switch name="club-quiet" label="屏蔽桌面互动" />
          {'vibrate' in navigator && <Switch name="club-vibration" label="开启触感反馈" />}
        </div>
      )}
    </div>
  );
}
