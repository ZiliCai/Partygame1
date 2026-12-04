import { useLayoutEffect, useRef } from 'react';
import { Eye, Mic, PencilLine, Shield, Swords } from 'lucide-react';
import {
  AV_MAX_REJECTS,
  AV_ROLES,
  avCurrentMission,
  type AvPublicPlayer,
  type AvSpeech,
  type AvView,
} from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { guessCorrect, guessFaction, guessLabel, type AvGuess } from './AvGuess';
import { TokenApprove, TokenCrown, TokenFail, TokenLady, TokenReject, TokenSuccess } from './AvPieces';

export interface TableHighlight {
  kind: 'voteReveal' | 'questReveal';
  seq: number;
  mission: number;
  votes?: Record<number, boolean>;
  approved?: boolean;
  successCount?: number;
  failCount?: number;
  passed?: boolean;
}

interface Props {
  view: AvView;
  mySeatIndex: number | null;
  showSecrets: boolean;
  selectedSeats: number[];
  targetableSeats: Set<number>;
  selectMode: 'team' | 'lady' | 'assassinate' | null;
  onSeatClick: (seat: number) => void;
  bubbles: Record<number, AvSpeech>;
  highlight: TableHighlight | null;
  /** Seconds left for a human speaker; null hides the timer. */
  speakLeft: number | null;
  voiceSpeaking: Set<number>;
  /** The leader's crown is still flying over, so it does not show twice. */
  crownInFlight: boolean;
  /** Mission whose medallion just received its result, for the stamp animation. */
  stampMission: number | null;
  /** Private role guesses this viewer has marked, by seat. */
  guesses: Record<number, AvGuess>;
  markMode: boolean;
  onToggleMark: () => void;
}

const fmtClock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
const calm = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function AvRoundTable({
  view,
  mySeatIndex,
  showSecrets,
  selectedSeats,
  targetableSeats,
  selectMode,
  onSeatClick,
  bubbles,
  highlight,
  speakLeft,
  voiceSpeaking,
  crownInFlight,
  stampMission,
  guesses,
  markMode,
  onToggleMark,
}: Props) {
  const n = view.order.length;
  const finished = view.phase === 'finished';
  const mission = avCurrentMission(view);
  const speaker = view.phase === 'discuss' ? (view.speakQueue[0] ?? null) : null;
  const nameOf = (seat: number | null) =>
    seat === null
      ? ''
      : seat === mySeatIndex
        ? '你'
        : (view.players.find((p) => p.seatIndex === seat)?.nickname ?? '');
  const orderedPlayers = view.order.map((s) => view.players.find((p) => p.seatIndex === s)!);
  // While cards flip in the centre the medallion must not spoil the result.
  const revealingQuest = highlight?.kind === 'questReveal' ? highlight.mission : null;

  // ---- Who sits in the front row, and what that row means right now ----
  const front = (() => {
    if (finished) {
      return {
        label: view.winner === 'good' ? '获胜 · 蓝方' : '获胜 · 红方',
        tone: view.winner === 'good' ? 'good' : 'evil',
        seats: view.players.filter((p) => p.faction === view.winner).map((p) => p.seatIndex),
        slots: 0,
      };
    }
    if (view.phase === 'assassinate') {
      return { label: '刺杀目标', tone: 'evil', seats: selectMode === 'assassinate' ? selectedSeats : [], slots: 1 };
    }
    if (view.phase === 'lady') {
      return { label: '查验对象', tone: 'lady', seats: selectMode === 'lady' ? selectedSeats : [], slots: 1 };
    }
    if (view.phase === 'propose') {
      const picked = selectMode === 'team' ? selectedSeats : [];
      return { label: `出征队伍 ${picked.length}/${mission.size}`, tone: 'team', seats: picked, slots: mission.size };
    }
    return { label: `出征队伍 ${view.proposedTeam.length}/${mission.size}`, tone: 'team', seats: view.proposedTeam, slots: mission.size };
  })();
  const frontSet = new Set(front.seats);
  const frontPlayers = front.seats
    .map((s) => orderedPlayers.find((p) => p.seatIndex === s))
    .filter((p): p is AvPublicPlayer => Boolean(p));
  const restPlayers = orderedPlayers.filter((p) => !frontSet.has(p.seatIndex));
  const emptySlots = Math.max(0, front.slots - frontPlayers.length);

  // ---- Layout effects: equal card heights, then slide cards that changed rows ----
  const arenaRef = useRef<HTMLDivElement>(null);
  const lastPos = useRef(new Map<string, { x: number; y: number }>());
  useLayoutEffect(() => {
    const arena = arenaRef.current;
    if (!arena) return;
    arena.style.setProperty('--av-seat-h', 'auto');
    let max = 0;
    arena.querySelectorAll<HTMLElement>('.av-seat').forEach((c) => {
      max = Math.max(max, c.offsetHeight);
    });
    arena.style.setProperty('--av-seat-h', `${max}px`);

    const base = arena.getBoundingClientRect();
    const next = new Map<string, { x: number; y: number }>();
    arena.querySelectorAll<HTMLElement>('.av-seat-slot[data-key]').forEach((el) => {
      const r = el.getBoundingClientRect();
      const key = el.dataset.key!;
      const pos = { x: r.left - base.left, y: r.top - base.top };
      next.set(key, pos);
      const prev = lastPos.current.get(key);
      if (!prev || calm()) return;
      const dx = prev.x - pos.x;
      const dy = prev.y - pos.y;
      if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }], {
        duration: 420,
        easing: 'cubic-bezier(.3,.8,.3,1)',
      });
    });
    lastPos.current = next;
  });

  const renderToken = (p: AvPublicPlayer) => {
    if (finished) return null;
    const revealed = highlight?.kind === 'voteReveal' ? highlight.votes?.[p.seatIndex] : undefined;
    if (revealed !== undefined) {
      return (
        <span className="av-seat-token av-token-flip" title={revealed ? '赞成' : '反对'}>
          <span className="av-token-back" />
          <span className="av-token-front">
            {revealed ? <TokenApprove size={22} /> : <TokenReject size={22} />}
          </span>
        </span>
      );
    }
    if (view.phase === 'vote' && p.acted) {
      return <span className="av-seat-token av-token-down" title="已投票（暗置）" />;
    }
    if (view.phase === 'quest' && p.acted) {
      return <span className="av-seat-token av-token-card" title="已出任务牌（暗置）" />;
    }
    return null;
  };

  const renderSeatCard = (p: AvPublicPlayer, inFront: boolean) => {
    const seat = p.seatIndex;
    const isMe = seat === mySeatIndex;
    const isLeader = !finished && seat === view.leaderSeat;
    const isLady = view.ladyHolder === seat;
    const canClick = targetableSeats.has(seat);
    const visionTag = showSecrets && !finished ? view.myVision?.known[seat] : undefined;
    const bubble = bubbles[seat];
    const isAssassinNow = view.phase === 'assassinate' && view.assassinSeat === seat;
    const isSpeaker = speaker === seat;
    const myLadyCheck =
      showSecrets && !finished
        ? view.ladyChecks.find((c) => c.target === seat && c.faction !== null)
        : undefined;

    return (
      <button
        type="button"
        disabled={!canClick}
        onClick={() => canClick && onSeatClick(seat)}
        className="av-seat"
        data-av-seat={seat}
        data-clickable={canClick || undefined}
        data-game-pick={canClick || undefined}
        data-marking={(markMode && canClick) || undefined}
        data-front={inFront ? front.tone : undefined}
        data-speaking={isSpeaker || undefined}
        data-revealed={finished && p.faction ? p.faction : undefined}
      >
        {bubble && (
          <span key={bubble.seq} className="av-bubble">
            {bubble.text}
          </span>
        )}

        <div className="av-seat-avatar-wrap">
          <AvatarBadge seat={p.seatIndex} avatarId={p.avatarId} size="md" />
          <span className="av-seat-num">{seat + 1}</span>
          {renderToken(p)}
          {isLeader && !crownInFlight && (
            <span className="av-seat-crown" title="当前队长">
              <TokenCrown size={20} />
            </span>
          )}
          {isLady && (
            <span className="av-seat-lady" title="湖中仙女持有者">
              <TokenLady size={18} />
            </span>
          )}
          {isSpeaker && (
            <span className="av-seat-mic" data-live={voiceSpeaking.has(seat) || undefined} title="正在发言">
              <Mic className="w-3 h-3" strokeWidth={2.6} />
            </span>
          )}
        </div>

        <div className="av-seat-name">{p.nickname}</div>
        <div className="av-seat-tags">
          {isMe && <span className="av-tag av-tag-me">你</span>}
          {isAssassinNow && (
            <span className="av-tag av-tag-evil">
              <Swords className="w-2.5 h-2.5" />
              刺客
            </span>
          )}
          {finished && p.role && (
            <span className={`av-tag ${p.faction === 'good' ? 'av-tag-good' : 'av-tag-evil'}`}>
              {AV_ROLES[p.role].name}
            </span>
          )}
          {visionTag === 'evil' && (
            <span className="av-tag av-tag-evil">
              <Eye className="w-2.5 h-2.5" />
              红方
            </span>
          )}
          {visionTag === 'merlin_candidate' && (
            <span className="av-tag av-tag-merlin">
              <Eye className="w-2.5 h-2.5" />
              梅林?
            </span>
          )}
          {myLadyCheck && (
            <span className={`av-tag ${myLadyCheck.faction === 'good' ? 'av-tag-good' : 'av-tag-evil'}`}>
              验:{myLadyCheck.faction === 'good' ? '蓝' : '红'}
            </span>
          )}
          {guesses[seat] && (
            <span className="av-tag av-tag-guess" data-faction={guessFaction(guesses[seat])}>
              猜·{guessLabel(guesses[seat])}
              {finished && (guessCorrect(guesses[seat], p.role, p.faction) ? ' ✓' : ' ✗')}
            </span>
          )}
        </div>
      </button>
    );
  };

  const renderStage = () => {
    if (highlight?.kind === 'questReveal') {
      const cards: boolean[] = [
        ...Array<boolean>(highlight.successCount ?? 0).fill(true),
        ...Array<boolean>(highlight.failCount ?? 0).fill(false),
      ];
      return (
        <div className="av-stage" key={`q${highlight.seq}`}>
          <p className="av-stage-kicker">任务牌洗混翻开</p>
          <div className="av-quest-cards">
            {cards.map((ok, idx) => (
              <span key={idx} className="av-qcard" style={{ ['--d' as string]: `${700 + idx * 260}ms` }}>
                <span className="av-qcard-back" />
                <span className="av-qcard-front" data-ok={ok}>
                  {ok ? <TokenSuccess size={20} /> : <TokenFail size={20} />}
                </span>
              </span>
            ))}
          </div>
          <p
            className="av-stage-result av-late"
            data-good={highlight.passed || undefined}
            style={{ ['--d' as string]: `${900 + cards.length * 260}ms` }}
          >
            {highlight.passed ? '任务成功' : '任务失败'}
          </p>
        </div>
      );
    }

    if (highlight?.kind === 'voteReveal' && highlight.votes) {
      const yes = Object.values(highlight.votes).filter(Boolean).length;
      const no = Object.values(highlight.votes).length - yes;
      return (
        <div className="av-stage" key={`v${highlight.seq}`}>
          <p className="av-stage-kicker">亮票</p>
          <div className="av-tally">
            <span data-kind="yes">
              <TokenApprove size={20} />
              {yes}
            </span>
            <span data-kind="no">
              <TokenReject size={20} />
              {no}
            </span>
          </div>
          <p className="av-stage-result" data-good={highlight.approved || undefined}>
            {highlight.approved ? '通过 · 出发' : '否决 · 换队长'}
          </p>
        </div>
      );
    }

    if (finished) {
      return (
        <div className="av-stage">
          {view.winner === 'good' ? <TokenSuccess size={30} /> : <TokenFail size={30} />}
          <p className="av-stage-result" data-good={view.winner === 'good' || undefined}>
            {view.winner === 'good' ? '蓝方获胜' : '红方获胜'}
          </p>
          <p className="av-stage-sub">全员身份已揭晓</p>
        </div>
      );
    }

    if (view.phase === 'assassinate') {
      return (
        <div className="av-stage">
          <Swords className="w-6 h-6 text-[#9e2a2b]" />
          <p className="av-stage-title text-[#9e2a2b]">终局刺杀</p>
          <p className="av-stage-sub">刺客正在寻找梅林</p>
        </div>
      );
    }

    if (view.phase === 'lady') {
      return (
        <div className="av-stage">
          <TokenLady size={28} />
          <p className="av-stage-title">湖中仙女</p>
          <p className="av-stage-sub">{nameOf(view.ladyHolder)} 秘密查验一人</p>
        </div>
      );
    }

    if (view.phase === 'discuss' && speaker !== null) {
      const spoken = n - view.speakQueue.length + 1;
      const isBot = view.players.find((p) => p.seatIndex === speaker)?.isBot;
      return (
        <div className="av-stage">
          <p className="av-stage-kicker">
            轮流发言 {spoken}/{n}
          </p>
          <p className="av-stage-title">
            <Mic className="w-4 h-4 text-[#9a7235]" />
            {nameOf(speaker)}
          </p>
          <p className="av-stage-clock" data-low={(speakLeft !== null && speakLeft <= 10 && !isBot) || undefined}>
            {speakLeft !== null && !isBot ? fmtClock(speakLeft) : '发言中'}
          </p>
        </div>
      );
    }

    if (view.phase === 'vote') {
      const voted = view.players.filter((p) => p.acted).length;
      return (
        <div className="av-stage">
          <p className="av-stage-kicker">全员表决</p>
          <div className="av-pile">
            {Array.from({ length: voted }, (_, i) => (
              <span key={i} className="av-pile-token" />
            ))}
          </div>
          <p className="av-stage-sub">
            已投 {voted}/{n}
          </p>
        </div>
      );
    }

    if (view.phase === 'quest') {
      const played = view.players.filter((p) => p.acted).length;
      return (
        <div className="av-stage">
          <p className="av-stage-kicker">执行任务</p>
          <div className="av-pile">
            {Array.from({ length: played }, (_, i) => (
              <span key={i} className="av-pile-card" />
            ))}
          </div>
          <p className="av-stage-sub">
            暗出 {played}/{view.proposedTeam.length}
          </p>
        </div>
      );
    }

    return (
      <div className="av-stage">
        <p className="av-stage-kicker">第 {view.rejectTrack + 1} 次组队</p>
        <p className="av-stage-title">
          <TokenCrown size={18} />
          {nameOf(view.leaderSeat)}
        </p>
        <p className="av-stage-sub">挑选 {mission.size} 人出征</p>
      </div>
    );
  };

  const slot = (p: AvPublicPlayer, inFront: boolean) => (
    <div key={p.seatIndex} className="av-seat-slot" data-key={p.seatIndex}>
      {renderSeatCard(p, inFront)}
    </div>
  );

  return (
    <div ref={arenaRef} className="av-arena">
      <div className="av-scene" data-mood={view.phase === 'assassinate' ? 'dusk' : undefined}>
        <button
          type="button"
          className="av-mark-btn"
          data-on={markMode || undefined}
          onClick={onToggleMark}
          aria-pressed={markMode}
        >
          <PencilLine className="w-3.5 h-3.5" />
          {markMode ? '标完了' : '猜身份'}
        </button>
        <div className="av-scene-center">
          {renderStage()}
          <div className="av-board" aria-label="五轮任务进度">
            {view.missions.map((m) => {
              const hidden = m.index === revealingQuest;
              const status = hidden || m.status === 'pending' ? undefined : m.status;
              const active = !finished && m.index === view.missionIndex && !hidden;
              return (
                <span
                  key={m.index}
                  className="av-orb"
                  data-active={active || undefined}
                  data-status={status}
                  data-stamp={(status && m.index === stampMission) || undefined}
                  title={`第 ${m.index + 1} 轮：${m.size} 人${m.failsRequired >= 2 ? '，需 2 张失败' : ''}`}
                >
                  {status === 'success' ? (
                    <TokenSuccess size={30} />
                  ) : status === 'fail' ? (
                    <TokenFail size={30} />
                  ) : (
                    <span className="av-orb-num">{m.size}</span>
                  )}
                  {m.failsRequired >= 2 && !status && <span className="av-orb-two">2败</span>}
                </span>
              );
            })}
          </div>
          <div className="av-rejects" aria-label={`流局 ${view.rejectTrack}/${AV_MAX_REJECTS}`}>
            <span>流局</span>
            {Array.from({ length: AV_MAX_REJECTS }, (_, i) => (
              <span
                key={i}
                className="av-reject-dot"
                data-lit={i < view.rejectTrack || undefined}
                data-danger={i === AV_MAX_REJECTS - 1 || undefined}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="av-row av-row-front" data-tone={front.tone} data-empty={frontPlayers.length === 0 || undefined}>
        <p className="av-row-label">
          {front.tone === 'team' && <Shield className="w-3 h-3" />}
          {front.label}
        </p>
        {frontPlayers.length === 0 ? (
          // Nobody up front yet: a thin strip, so the full lower row still fits on a phone.
          <div className="av-row-hint">
            {Array.from({ length: emptySlots }, (_, i) => (
              <span key={i} className="av-slot-dot" />
            ))}
            {selectMode ? <span>点下排的玩家放到这里</span> : null}
          </div>
        ) : (
          <div className="av-row-seats">
            {frontPlayers.map((p) => slot(p, true))}
            {Array.from({ length: emptySlots }, (_, i) => (
              <div key={`empty-${i}`} className="av-seat-slot">
                <div className="av-seat-empty" />
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="av-row av-row-rest">
        <div className="av-row-seats">{restPlayers.map((p) => slot(p, false))}</div>
      </div>
    </div>
  );
}
