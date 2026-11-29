import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Mic, MicOff, Shield, Swords, Trophy } from 'lucide-react';
import {
  AV_SPEAK_SECONDS,
  AV_WIN_REASON_TEXT,
  avAssassinateTargets,
  avCurrentMission,
  avLadyTargets,
  type AvAction,
  type AvSayInput,
  type AvSpeech,
  type AvView,
  type MatchResult,
  type RoomState,
} from '@partygame/shared';
import { sound } from '../../lib/sound';
import { voice } from '../../lib/voice';
import {
  AvFeed,
  AvLadyClaimBanner,
  AvRoleModal,
  AvSettlementModal,
  AvTalkBar,
  AvVoteMatrix,
} from './AvPanels';
import { AvGuessSheet, loadGuesses, saveGuesses, type AvGuess } from './AvGuess';
import { AvRoleCard, AvRoleDeal } from './AvIdentity';
import { TokenApprove, TokenFail, TokenLady, TokenReject, TokenSuccess } from './AvPieces';
import { AvRoundTable, type TableHighlight } from './AvRoundTable';
import './avalon.css';

interface Props {
  room: RoomState;
  view: AvView;
  mySeatIndex: number | null;
  result: MatchResult | null;
  isSpectator: boolean;
  onAction: (action: AvAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
  onRematch: () => void;
  onLeave: () => void;
}

const calm = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const VISION_PREF_KEY = 'av-always-show-vision';
const readPref = (key: string) => {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
};
const writePref = (key: string, on: boolean) => {
  try {
    window.localStorage.setItem(key, on ? '1' : '0');
  } catch {
    /* storage unavailable: the choice just lasts for this page */
  }
};
const seenDeal = (key: string) => {
  try {
    return window.sessionStorage.getItem(key) === '1';
  } catch {
    return false;
  }
};
const markDeal = (key: string) => {
  try {
    window.sessionStorage.setItem(key, '1');
  } catch {
    /* ignore */
  }
};

const seatAnchor = (seat: number | null) =>
  seat === null ? null : document.querySelector(`[data-av-seat="${seat}"] .av-seat-avatar-wrap`);

/** Fly a throwaway element from one place to another; it removes itself on landing. */
function flyBetween(
  make: () => HTMLElement,
  from: Element | DOMRect | null,
  to: Element | null,
  { delay = 0, ms = 700, endScale = 0.8 }: { delay?: number; ms?: number; endScale?: number } = {},
) {
  if (!from || !to || calm()) return;
  window.setTimeout(() => {
    const a = from instanceof DOMRect ? from : from.getBoundingClientRect();
    const b = to.getBoundingClientRect();
    if (!a.width || !b.width) return;
    const el = make();
    el.classList.add('av-fly');
    document.body.appendChild(el);
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const ax = a.left + a.width / 2 - w / 2;
    const ay = a.top + a.height / 2 - h / 2;
    const bx = b.left + b.width / 2 - w / 2;
    const by = b.top + b.height / 2 - h / 2;
    Object.assign(el.style, { left: `${ax}px`, top: `${ay}px` });
    el.animate(
      [
        { transform: 'translate(0,0) scale(.6)', opacity: 0 },
        { transform: 'translate(0,-14px) scale(1.1)', opacity: 1, offset: 0.2 },
        { transform: `translate(${bx - ax}px,${by - ay}px) scale(${endScale})`, opacity: 1 },
      ],
      { duration: ms, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'forwards' },
    );
    window.setTimeout(() => el.remove(), ms + 60);
  }, delay);
}

const imgEl = (src: string, cls: string) => () => {
  const el = document.createElement('img');
  el.src = src;
  el.alt = '';
  el.className = cls;
  return el;
};
const divEl = (cls: string) => () => {
  const el = document.createElement('div');
  el.className = cls;
  return el;
};

export function AvalonGameView({
  room,
  view: v,
  mySeatIndex,
  result,
  isSpectator,
  onAction,
  onEmote,
  onRematch,
  onLeave,
}: Props) {
  const my = mySeatIndex;
  const finished = v.phase === 'finished';
  const mission = avCurrentMission(v);
  const nameOf = (seat: number | null) =>
    seat === null
      ? ''
      : seat === my
        ? '你'
        : (v.players.find((p) => p.seatIndex === seat)?.nickname ?? '');

  const [busy, setBusy] = useState(false);
  // ---- Private role guesses (this device only) ----
  const [markMode, setMarkMode] = useState(false);
  const [guessSeat, setGuessSeat] = useState<number | null>(null);
  const [guesses, setGuesses] = useState<Record<number, AvGuess>>(() => loadGuesses(room.code, v));
  const guessGame = `${room.code}:${v.log[0] ?? ''}`;
  useEffect(() => {
    setGuesses(loadGuesses(room.code, v));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guessGame]);
  const setGuess = (seat: number, guess: AvGuess | null) => {
    setGuesses((prev) => {
      const next = { ...prev };
      if (guess === null) delete next[seat];
      else next[seat] = guess;
      saveGuesses(room.code, v, next);
      return next;
    });
  };
  const [selected, setSelected] = useState<number[]>([]);
  const [peeking, setPeeking] = useState(false);
  const [alwaysShowVision, setAlwaysShowVision] = useState(() => readPref(VISION_PREF_KEY));
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [settlementOpen, setSettlementOpen] = useState(false);
  const [tab, setTab] = useState<'matrix' | 'feed'>('matrix');
  const [bubbles, setBubbles] = useState<Record<number, AvSpeech>>({});
  const [highlight, setHighlight] = useState<TableHighlight | null>(null);
  const [stampMission, setStampMission] = useState<number | null>(null);
  const [crownInFlight, setCrownInFlight] = useState(false);
  const [voiceSpeaking, setVoiceSpeaking] = useState<Set<number>>(() => new Set());
  const roleSlotRef = useRef<HTMLDivElement>(null);
  const showSecrets = finished || peeking || alwaysShowVision;

  // ---- Opening ritual: draw the identity card once per game ----
  const dealKey =
    my !== null && v.myVision ? `av-deal:${room.code}:${v.log[0] ?? ''}:${v.myVision.role}` : null;
  const atStart = !finished && v.missionIndex === 0 && v.proposals.length === 0;
  const [dealOpen, setDealOpen] = useState(false);
  useEffect(() => {
    if (dealKey && atStart && !seenDeal(dealKey)) setDealOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dealKey]);
  const finishDeal = (from: DOMRect | null) => {
    if (dealKey) markDeal(dealKey);
    setDealOpen(false);
    flyBetween(imgEl('/assets/avalon/card-back.webp', 'av-fly-card'), from, roleSlotRef.current, {
      ms: 650,
      endScale: 0.4,
    });
  };

  // ---- Voice: reserved channel; the mic is only meant to open for the player holding the floor ----
  const speaker = v.phase === 'discuss' ? (v.speakQueue[0] ?? null) : null;
  useEffect(() => {
    void voice.join(room.code, my);
    const off = voice.onSpeaking((seat, on) =>
      setVoiceSpeaking((prev) => {
        const next = new Set(prev);
        if (on) next.add(seat);
        else next.delete(seat);
        return next;
      }),
    );
    return () => {
      off();
      voice.leave();
    };
  }, [room.code, my]);
  const [micOpen, setMicOpen] = useState(false);
  useEffect(() => {
    if (speaker !== my) setMicOpen(false);
  }, [speaker, my]);
  useEffect(() => voice.setMicOpen(micOpen && speaker === my), [micOpen, speaker, my]);

  // ---- Speaking clock: counted locally from the moment the floor changed hands ----
  const floorSeq = speaker === null ? null : ([...v.events].reverse().find((e) => e.kind === 'floor')?.seq ?? 0);
  const [floorAt, setFloorAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setFloorAt(Date.now());
    setNow(Date.now());
  }, [floorSeq]);
  useEffect(() => {
    if (speaker === null) return;
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(t);
  }, [speaker]);
  const speakLeft =
    speaker === null ? null : Math.max(0, AV_SPEAK_SECONDS - Math.floor((now - floorAt) / 1000));
  const autoPassed = useRef<number | null>(null);

  // Reset local selection when phase, mission, or leader changes
  useEffect(() => {
    setSelected([]);
  }, [v.phase, v.missionIndex, v.leaderSeat, v.rejectTrack]);

  // Open settlement modal shortly after finish so players see the last reveal
  useEffect(() => {
    if (!finished) {
      setSettlementOpen(false);
      return;
    }
    // Long enough for a final quest flip to finish before the popup covers the table.
    const t = window.setTimeout(() => setSettlementOpen(true), calm() ? 0 : 3200);
    return () => window.clearTimeout(t);
  }, [finished]);

  // ---- Crown passes visibly from the old leader to the new one ----
  const prevLeader = useRef(v.leaderSeat);
  useEffect(() => {
    const from = prevLeader.current;
    prevLeader.current = v.leaderSeat;
    if (from === v.leaderSeat || finished || calm()) return;
    setCrownInFlight(true);
    flyBetween(imgEl('/assets/avalon/token-crown.webp', 'av-fly-token'), seatAnchor(from), seatAnchor(v.leaderSeat), {
      delay: 250,
      ms: 750,
      endScale: 0.75,
    });
    const t = window.setTimeout(() => setCrownInFlight(false), 1050);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.leaderSeat]);

  // Event-driven animations, speech bubbles, and sound cues (strictly new seq only).
  // Timers live in a ref and are only cleared on unmount: clearing them on every new event
  // left the previous reveal stuck in the table centre once the next event arrived.
  const seenSeq = useRef(v.events.at(-1)?.seq ?? 0);
  const timersRef = useRef<number[]>([]);
  useEffect(() => () => timersRef.current.forEach((t) => window.clearTimeout(t)), []);
  useEffect(() => {
    const fresh = v.events.filter((e) => e.seq > seenSeq.current);
    seenSeq.current = v.events.at(-1)?.seq ?? seenSeq.current;
    if (!fresh.length) return;
    const later = (ms: number, fn: () => void) =>
      timersRef.current.push(window.setTimeout(fn, calm() ? 0 : ms));
    const disc = () => document.querySelector('.av-scene-center');

    for (const e of fresh) {
      if (e.kind === 'propose') {
        sound.playStep();
        // A new team on the table makes any earlier reveal stale.
        setHighlight(null);
        e.team.forEach((seat, i) =>
          flyBetween(divEl('av-fly-shield'), seatAnchor(e.leader), seatAnchor(seat), { delay: i * 140, ms: 620 }),
        );
      } else if (e.kind === 'floor') {
        if (e.seat === my) sound.playHeartbeat();
      } else if (e.kind === 'voteReveal') {
        if (e.approved) sound.playMove();
        else sound.playCapture();
        setHighlight({ kind: 'voteReveal', seq: e.seq, mission: e.mission, votes: e.votes, approved: e.approved });
        later(2400, () => setHighlight((h) => (h?.seq === e.seq ? null : h)));
      } else if (e.kind === 'questReveal') {
        // Face-down cards slide in from each member, then flip in the centre.
        e.team.forEach((seat, i) =>
          flyBetween(divEl('av-fly-qcard'), seatAnchor(seat), disc(), { delay: i * 90, ms: 560, endScale: 0.7 }),
        );
        later(700, () => (e.passed ? sound.playFlight() : sound.playTension()));
        const total = 900 + (e.successCount + e.failCount) * 260 + 1400;
        setHighlight({
          kind: 'questReveal',
          seq: e.seq,
          mission: e.mission,
          successCount: e.successCount,
          failCount: e.failCount,
          passed: e.passed,
        });
        later(total, () => {
          setHighlight((h) => (h?.seq === e.seq ? null : h));
          setStampMission(e.mission);
        });
      } else if (e.kind === 'lady') {
        sound.playEmote();
        flyBetween(imgEl('/assets/avalon/token-lady.webp', 'av-fly-token'), seatAnchor(e.by), seatAnchor(e.target), {
          ms: 800,
        });
      } else if (e.kind === 'assassinate') {
        if (e.hit) sound.playTension();
        else sound.playWin();
      } else if (e.kind === 'finish') {
        if (v.myVision && v.myVision.faction === e.winner) sound.playWin();
        else sound.playFinalRound();
      } else if (e.kind === 'speak') {
        const sp = e.speech;
        setBubbles((prev) => ({ ...prev, [sp.seat]: sp }));
        later(4800, () =>
          setBubbles((prev) => (prev[sp.seat]?.seq === sp.seq ? omitKey(prev, sp.seat) : prev)),
        );
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.events]);

  const act = async (a: AvAction) => {
    setBusy(true);
    try {
      await onAction(a);
    } finally {
      setBusy(false);
    }
  };

  // Hand the floor on when a human speaker's time runs out (only this client's own turn).
  useEffect(() => {
    if (speaker !== my || speakLeft !== 0 || floorSeq === null) return;
    if (autoPassed.current === floorSeq) return;
    autoPassed.current = floorSeq;
    void act({ type: 'endSpeech' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speakLeft, speaker, my, floorSeq]);

  // Interactive selection mode & valid clickable seats
  const isMyPropose = v.phase === 'propose' && my !== null && v.leaderSeat === my;
  const isMySpeech = v.phase === 'discuss' && my !== null && speaker === my;
  const isMyVote = v.phase === 'vote' && my !== null && v.myVote === null;
  const isMyQuest =
    v.phase === 'quest' && my !== null && v.proposedTeam.includes(my) && v.myQuest === null;
  const isMyLady = v.phase === 'lady' && my !== null && v.ladyHolder === my;
  const isMyAssassinate = v.phase === 'assassinate' && my !== null && v.assassinSeat === my;
  const isMyTurn = isMyPropose || isMySpeech || isMyVote || isMyQuest || isMyLady || isMyAssassinate;

  const selectMode: 'team' | 'lady' | 'assassinate' | null = isMyPropose
    ? 'team'
    : isMyLady
      ? 'lady'
      : isMyAssassinate
        ? 'assassinate'
        : null;

  const targetableSeats = useMemo(() => {
    if (markMode) return new Set(v.order.filter((s) => s !== my));
    if (isMyPropose) return new Set(v.order);
    if (isMyLady) return new Set(avLadyTargets(v));
    if (isMyAssassinate && my !== null) return new Set(avAssassinateTargets(v, my, v.myVision));
    return new Set<number>();
  }, [markMode, isMyPropose, isMyLady, isMyAssassinate, my, v]);

  const handleSeatClick = (seat: number) => {
    if (markMode) {
      setGuessSeat(seat);
      return;
    }
    if (!targetableSeats.has(seat) || busy) return;
    if (selectMode === 'team') {
      setSelected((prev) => {
        if (prev.includes(seat)) return prev.filter((s) => s !== seat);
        if (prev.length >= mission.size) return [...prev.slice(1), seat];
        return [...prev, seat];
      });
    } else if (selectMode === 'lady' || selectMode === 'assassinate') {
      setSelected([seat]);
    }
  };

  // Actionable Chinese prompt
  const waitingVoters = v.players.filter((p) => !p.acted).map((p) => nameOf(p.seatIndex));
  const waitingQuest = v.proposedTeam
    .filter((s) => !v.players.find((p) => p.seatIndex === s)?.acted)
    .map((s) => nameOf(s));
  const teamText = v.proposedTeam.map(nameOf).join('、');
  const fifth = v.rejectTrack === 4;

  const prompt = markMode
    ? '猜身份：点一位玩家，标记你猜的角色（只有你看得到），标完点桌上的「标完了」'
    : finished
    ? `${v.winReason ? AV_WIN_REASON_TEXT[v.winReason] : '对局结束'}`
    : v.phase === 'propose'
      ? isMyPropose
        ? `轮到你当队长：点下排的玩家，选 ${mission.size} 人进出征队伍` + (fifth ? '（第 5 次组队，再被否决红方直接获胜）' : '')
        : `等 ${nameOf(v.leaderSeat)} 挑选第 ${v.missionIndex + 1} 轮出征队员（${mission.size} 人）`
      : v.phase === 'discuss'
        ? isMySpeech
          ? `轮到你发言：说说你怎么看 ${teamText} 这支队伍，说完点「结束发言」`
          : `${nameOf(speaker)} 正在发言，提名队伍：${teamText}`
        : v.phase === 'vote'
          ? isMyVote
            ? `表决${v.leaderSeat === my ? '你' : ` ${nameOf(v.leaderSeat)} `}的队伍：${teamText}` +
              (fifth ? '（第 5 次组队，否决即红方胜）' : '')
            : `你已投票，等 ${waitingVoters.slice(0, 3).join('、')}${waitingVoters.length > 3 ? ` 等 ${waitingVoters.length} 人` : ''} 表决`
          : v.phase === 'quest'
            ? isMyQuest
              ? `你在第 ${v.missionIndex + 1} 轮出征队伍里：秘密打出一张任务牌`
              : `等出征队员 ${waitingQuest.join('、')} 秘密出牌`
            : v.phase === 'lady'
              ? isMyLady
                ? '点一位没拿过湖中仙女的玩家放到上排，秘密查验对方阵营'
                : `等 ${nameOf(v.ladyHolder)} 用湖中仙女查验阵营`
              : isMyAssassinate
                ? '终局刺杀：点一位你认为的梅林，命中即红方反胜'
                : `蓝方已成 3 轮，刺客 ${nameOf(v.assassinSeat)} 正在寻找梅林`;

  const needMore = mission.size - selected.length;
  const feedCount = v.events.filter((e) => e.kind !== 'start' && e.kind !== 'floor').length;
  const fmtClock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

  const actions = (
    <>
      {isMyPropose && (
        <div className="av-actions">
          <div className="av-picked">
            <span>
              已选 {selected.length}/{mission.size}：
              <b>{selected.length ? selected.map(nameOf).join('、') : '点下排的头像'}</b>
            </span>
            {selected.length > 0 && (
              <button type="button" onClick={() => setSelected([])} className="av-link">
                重选
              </button>
            )}
          </div>
          <button
            type="button"
            disabled={busy || needMore > 0}
            onClick={() => void act({ type: 'propose', team: selected })}
            className="av-btn av-btn-blue w-full"
          >
            <Shield className="w-4 h-4" />
            <span>{needMore > 0 ? `还要选 ${needMore} 位队员` : '提名这支队伍'}</span>
          </button>
        </div>
      )}

      {isMySpeech && (
        <div className="av-btn-row">
          <button
            type="button"
            disabled={!voice.available}
            onClick={() => setMicOpen((o) => !o)}
            className="av-btn av-btn-ghost"
            title={voice.available ? undefined : voice.unavailableReason}
          >
            {micOpen ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            <span>{voice.available ? (micOpen ? '关麦' : '开麦') : voice.unavailableReason}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void act({ type: 'endSpeech' })}
            className="av-btn av-btn-gold"
          >
            <span>结束发言</span>
            {speakLeft !== null && <span className="av-btn-clock">{fmtClock(speakLeft)}</span>}
          </button>
        </div>
      )}

      {isMyVote && (
        <div className="av-btn-row">
          <button
            type="button"
            disabled={busy}
            onClick={() => void act({ type: 'vote', approve: true })}
            className="av-btn av-btn-approve"
          >
            <TokenApprove size={20} />
            <span>赞成发车</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void act({ type: 'vote', approve: false })}
            className="av-btn av-btn-reject"
          >
            <TokenReject size={20} />
            <span>反对组队</span>
          </button>
        </div>
      )}

      {isMyQuest && (
        <div className={v.myVision?.faction === 'evil' ? 'av-btn-row' : ''}>
          <button
            type="button"
            disabled={busy}
            onClick={() => void act({ type: 'quest', success: true })}
            className="av-btn av-btn-blue w-full"
          >
            <TokenSuccess size={20} />
            <span>任务成功</span>
          </button>
          {v.myVision?.faction === 'evil' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void act({ type: 'quest', success: false })}
              className="av-btn av-btn-red w-full"
            >
              <TokenFail size={20} />
              <span>破坏任务</span>
            </button>
          )}
        </div>
      )}

      {isMyLady && (
        <button
          type="button"
          disabled={busy || selected.length !== 1}
          onClick={() => void act({ type: 'lady', target: selected[0] })}
          className="av-btn av-btn-blue w-full"
        >
          <TokenLady size={20} />
          <span>{selected.length === 1 ? `查验 ${nameOf(selected[0])}` : '先点一位玩家'}</span>
        </button>
      )}

      {isMyAssassinate && (
        <button
          type="button"
          disabled={busy || selected.length !== 1}
          onClick={() => void act({ type: 'assassinate', target: selected[0] })}
          className="av-btn av-btn-red w-full"
        >
          <Swords className="w-4 h-4" />
          <span>{selected.length === 1 ? `刺杀 ${nameOf(selected[0])}` : '先点你认为的梅林'}</span>
        </button>
      )}

      {finished && (
        <button type="button" onClick={() => setSettlementOpen(true)} className="av-btn av-btn-blue w-full">
          <Trophy className="w-4 h-4" />
          <span>查看全员身份与结算</span>
        </button>
      )}
    </>
  );

  return (
    <div className="av-game">
      <div className="av-main">
        <div className="av-board-col">
          <AvRoundTable
            view={v}
            mySeatIndex={my}
            showSecrets={showSecrets}
            selectedSeats={selected}
            targetableSeats={targetableSeats}
            selectMode={selectMode}
            onSeatClick={handleSeatClick}
            bubbles={bubbles}
            highlight={highlight}
            speakLeft={speakLeft}
            voiceSpeaking={voiceSpeaking}
            crownInFlight={crownInFlight}
            stampMission={stampMission}
            guesses={guesses}
            markMode={markMode}
            onToggleMark={() => setMarkMode((m) => !m)}
          />
        </div>

        <div className="av-side">
          {/* Sticky bottom dock on phones, top of the side column on wide screens */}
          <div className="av-dock">
            <div className="av-dock-main">
              <div ref={roleSlotRef} className="av-dock-card">
                {v.myVision ? (
                  <AvRoleCard
                    view={v}
                    faceUp={finished}
                    onPeekChange={setPeeking}
                    onOpenDetails={() => setRoleModalOpen(true)}
                  />
                ) : (
                  <button type="button" className="av-lineup-btn" onClick={() => setRoleModalOpen(true)}>
                    <BookOpen className="w-4 h-4" />
                    <span>板子</span>
                  </button>
                )}
              </div>
              <div className="av-dock-body">
                <div
                  className="av-prompt"
                  data-mine={(isMyTurn && !isMyAssassinate) || undefined}
                  data-marking={markMode || undefined}
                  data-danger={(isMyAssassinate || (!finished && fifth)) || undefined}
                  data-done={finished || undefined}
                >
                  {prompt}
                </div>
                {actions}
              </div>
            </div>

            <AvLadyClaimBanner
              view={v}
              mySeatIndex={my}
              busy={busy}
              onSpeak={(say: AvSayInput) => act({ type: 'speak', say })}
            />

            <AvTalkBar
              view={v}
              mySeatIndex={my}
              busy={busy}
              onSpeak={(say) => act({ type: 'speak', say })}
              onEmote={onEmote}
            />
          </div>

          <div className="av-panel">
            <div className="av-tabs">
              <button
                type="button"
                className="av-tab"
                data-active={tab === 'matrix' || undefined}
                onClick={() => setTab('matrix')}
              >
                票型记录 ({v.proposals.length})
              </button>
              <button
                type="button"
                className="av-tab"
                data-active={tab === 'feed' || undefined}
                onClick={() => setTab('feed')}
              >
                圆桌动态 ({feedCount})
              </button>
            </div>
            {tab === 'matrix' ? <AvVoteMatrix view={v} /> : <AvFeed view={v} mySeatIndex={my} />}
          </div>
        </div>
      </div>

      {dealOpen && my !== null && v.myVision && (
        <AvRoleDeal view={v} mySeatIndex={my} onDone={finishDeal} />
      )}

      {guessSeat !== null && (
        <AvGuessSheet
          view={v}
          seat={guessSeat}
          current={guesses[guessSeat]}
          onPick={(g) => {
            setGuess(guessSeat, g);
            setGuessSeat(null);
          }}
          onClose={() => setGuessSeat(null)}
        />
      )}

      {roleModalOpen && (
        <AvRoleModal
          view={v}
          onClose={() => setRoleModalOpen(false)}
          alwaysShowVision={alwaysShowVision}
          onToggleVision={(on) => {
            setAlwaysShowVision(on);
            writePref(VISION_PREF_KEY, on);
          }}
        />
      )}

      {finished && settlementOpen && (
        <AvSettlementModal
          view={v}
          result={result}
          isSpectator={isSpectator}
          onDismiss={() => setSettlementOpen(false)}
          onRematch={onRematch}
          onLeave={onLeave}
        />
      )}
    </div>
  );
}

function omitKey<T>(obj: Record<number, T>, key: number): Record<number, T> {
  const next = { ...obj };
  delete next[key];
  return next;
}
