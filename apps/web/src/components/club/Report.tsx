import { useState } from 'react';
import { ArrowDownToLine, Award, Share2, Trophy } from 'lucide-react';
import { awardsFor, GAME_CATALOG, isSupporter, type GameType, type PartyReport } from '@partygame/shared';
import { useAuth } from '../../context/AuthContext';
import { AvatarBadge } from '../AvatarBadge';
import { coverOf } from '../GameCoverArt';

const title = (game: string) => GAME_CATALOG.find((g) => g.id === game)?.name ?? '桌游';
export function duration(total: number) {
  const seconds = Math.floor(total);
  if (seconds < 60) return seconds + ' 秒';
  const minutes = Math.floor((seconds % 3600) / 60);
  if (seconds < 3600) return minutes + ' 分' + (seconds % 60 ? ' ' + (seconds % 60) + ' 秒' : '钟');
  return Math.floor(seconds / 3600) + ' 小时' + (minutes ? ' ' + minutes + ' 分钟' : '');
}
function longDate(t: number) {
  return new Date(t).toLocaleDateString('zh-CN', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function Report({ report }: { report: PartyReport }) {
  const { user, updateProfile } = useAuth();
  const [poster, setPoster] = useState('');
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const [omit, setOmit] = useState(false);
  const [style, setStyle] = useState<'pine' | 'dusk'>('pine');
  const deluxe = !!report.deluxe || isSupporter(user);
  const players = report.players
    .map((p) => (p.id === user?.id ? { ...p, hideAwards: user.hideAwards } : p))
    .sort((a, b) => b.wins - a.wins || b.games - a.games || a.nickname.localeCompare(b.nickname, 'zh-CN'));
  const prizes = omit ? [] : awardsFor({ ...report, players });
  const wins = players[0]?.wins;
  const leaders = players.filter((p) => p.wins === wins && wins > 0).map((p) => p.nickname);
  const total = players.length + ' 位桌友   ·   ' + report.games + ' 局   ·   ' + duration(report.durationSec);
  const countRows = Object.entries(report.counts);
  const posterKey = JSON.stringify([
    report.finishedAt,
    report.games,
    report.tomatoes,
    style,
    deluxe,
    omit,
    players,
    prizes.map((p) => [p.player.id, p.why]),
  ]);
  const [lastKey, setLastKey] = useState('');
  const currentImage = posterKey === lastKey ? poster : '';
  const longest = report.longest
    ? '最长一局《' + title(report.longest.game) + '》用了 ' + duration(report.longest.seconds)
    : '';
  const line =
    '大家送出了 ' +
    players.reduce((n, p) => n + p.cheers, 0) +
    ' 次互动' +
    (report.tomatoes ? '，扔出了 ' + report.tomatoes + ' 个番茄' : '');
  if (!report.games)
    return <div className="club-blank">在这桌打完第一局，就会看到本次聚会的累计战绩和趣味称号。</div>;

  async function createPoster() {
    setWorking(true);
    setError('');
    try {
      const { partyPoster } = await import('./partyPoster');
      const data = await partyPoster({
        players,
        prizes,
        style,
        deluxe,
        total,
        day: longDate(report.finishedAt),
        games: countRows.map(([id, count]) => ({ id: id as GameType, name: title(id), count })),
        summary: [longest, line].filter(Boolean),
      });
      setPoster(data);
      setLastKey(posterKey);
    } catch (e) {
      setError(e instanceof Error ? e.message : '战报生成失败，请重试');
    } finally {
      setWorking(false);
    }
  }
  async function share() {
    try {
      const file = new File(
        [Uint8Array.from(atob(currentImage.split(',')[1]), (c) => c.charCodeAt(0))],
        '聚会战报.png',
        { type: 'image/png' },
      );
      if (!navigator.canShare?.({ files: [file] })) throw new Error();
      await navigator.share({ files: [file], title: '凑一桌 · 聚会战报' });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError('请先保存图片，再从相册分享。');
    }
  }
  return (
    <div className={'party-report ' + style}>
      <div className="report-top">
        <small>{longDate(report.finishedAt)} · 凑一桌</small>
        <h3>
          <Trophy size={25} />{' '}
          {leaders.length ? leaders.join('、') + (leaders.length > 1 ? ' 并列领先' : ' 领跑全桌') : '本桌战绩'}
        </h3>
        <p>{total}</p>
      </div>
      <div className="report-rows">
        {players.map((p) => (
          <div key={p.id}>
            <AvatarBadge avatarId={p.avatarId} size="sm" />
            <strong>{p.nickname}</strong>
            <span>
              {p.games} 局 · {p.wins} 胜
            </span>
          </div>
        ))}
      </div>
      {prizes.length > 0 && (
        <section className="report-prizes">
          <h4>
            <Award size={18} />
            本场趣味奖
          </h4>
          {prizes.map((p) => (
            <div key={p.title + p.player.id}>
              <b>{p.title}</b>
              <span>{p.player.nickname}</span>
              <small>{p.why}</small>
            </div>
          ))}
        </section>
      )}
      <div className="report-games">
        {countRows.map(([id, n]) => (
          <span key={id}>
            <img src={coverOf(id as keyof PartyReport['counts']).src} alt="" />
            {title(id)} × {n}
          </span>
        ))}
      </div>
      <p className="party-hint">
        {longest}
        {longest ? '。' : ''}
        {line}。
      </p>
      <div className="report-options">
        <label>
          <input type="checkbox" checked={omit} onChange={(e) => setOmit(e.target.checked)} />
          收起全部趣味称号
        </label>
        {user && (
          <label>
            <input
              type="checkbox"
              checked={!!user.hideAwards}
              onChange={(e) =>
                void updateProfile({ hideAwards: e.target.checked }).catch(() => setError('设置没有保存，请重试'))
              }
            />
            我不参与趣味评选
          </label>
        )}
      </div>
      {!deluxe && <p className="party-hint">桌上有会员时，战报会是长图，带上每个奖项的理由和整场游戏清单，还能换配色。</p>}
      {deluxe && (
        <div className="club-tabs">
          <button aria-pressed={style === 'pine'} onClick={() => setStyle('pine')}>
            松林绿
          </button>
          <button aria-pressed={style === 'dusk'} onClick={() => setStyle('dusk')}>
            晚霞紫
          </button>
          <small>会员长图含完整奖项理由与游戏清单</small>
        </div>
      )}
      {error && (
        <p role="alert" className="club-warn">
          {error}
        </p>
      )}
      {currentImage ? (
        <div>
          <img
            className="max-w-[260px] w-full mx-auto mb-3 rounded-xl"
            src={currentImage}
            alt="可长按保存的聚会战报"
          />
          <div className="club-actions">
            <a href={currentImage} download="凑一桌-聚会战报.png" className="club-btn">
              <ArrowDownToLine size={17} />
              保存图片
            </a>
            {typeof navigator.share === 'function' && (
              <button className="club-btn subtle" onClick={() => void share()}>
                <Share2 size={17} />
                分享图片
              </button>
            )}
          </div>
          <p className="party-hint">手机也可长按图片保存。图片包含桌友昵称，分享前请确认。</p>
        </div>
      ) : (
        <button className="club-btn w-full" disabled={working} onClick={() => void createPoster()}>
          <Share2 size={16} />
          生成聚会战报图
        </button>
      )}
    </div>
  );
}
