import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Lightbulb } from 'lucide-react';
import {
  ddzBeats,
  ddzFindPlays,
  ddzIsBomb,
  ddzPick,
  dyCardOrder,
  type DdzAction,
  type DdzCard,
  type DdzView,
  type RoomState,
} from '@partygame/shared';
import { sound } from '../../lib/sound';
import { EmoteButton } from '../EmoteBar';
import { DetailSheet } from '../GrowthArt';
import { ClimbTable, type ClimbSeat } from '../climb/ClimbTable';
import { DyCard } from '../dengyan/DengyanCards';

interface Props {
  room: RoomState;
  view: DdzView;
  mySeatIndex: number | null;
  onAction: (action: DdzAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
}

const signed = (n: number) => (n >= 0 ? `+${n}` : String(n));

export function DdzGameView({ room, view, mySeatIndex, onAction, onEmote }: Props) {
  const [busy, setBusy] = useState(false);
  const [guide, setGuide] = useState(false);
  const [selected, setSelected] = useState<DdzCard[]>([]);
  const [hintIdx, setHintIdx] = useState(0);
  const prev = useRef({ seq: view.seq, play: view.lastPlay?.seq ?? -1, phase: view.phase });

  useEffect(() => {
    setSelected([]);
    setHintIdx(0);
  }, [view.seq, view.roundNumber]);

  useEffect(() => {
    const p = prev.current;
    const play = view.lastPlay?.seq ?? -1;
    if (view.seq === p.seq) return;
    if (view.phase === 'finished' && p.phase !== 'finished') sound.playWin();
    else if (view.phase === 'round_over' && p.phase === 'playing') sound.playCapture();
    else if (view.lastPlay && play !== p.play) {
      if (ddzIsBomb(view.lastPlay.combo.kind)) sound.playCapture();
      else sound.playMove();
    } else if (view.currentSeat === mySeatIndex && (view.phase === 'playing' || view.phase === 'bidding')) sound.playStep();
    prev.current = { seq: view.seq, play, phase: view.phase };
  }, [view.seq, view.phase, view.lastPlay, view.currentSeat, mySeatIndex]);

  const me = mySeatIndex !== null ? view.players.find((p) => p.seatIndex === mySeatIndex) ?? null : null;
  const myTurn = me !== null && view.currentSeat === me.seatIndex;
  const playing = view.phase === 'playing';
  const target = view.trick && view.trick.seatIndex !== mySeatIndex ? view.trick.combo : null;
  const hints = useMemo(() => (playing && myTurn ? ddzFindPlays(view.myHand, target) : []), [playing, myTurn, view.myHand, target]);
  const combo = useMemo(() => (selected.length ? ddzPick(selected, target) : null), [selected, target]);
  const canPlay = playing && myTurn && combo !== null && (!target || ddzBeats(combo, target));
  const nothing = playing && myTurn && target !== null && hints.length === 0;

  const act = async (a: DdzAction) => {
    if (busy) return;
    setBusy(true);
    try {
      await onAction(a);
    } finally {
      setBusy(false);
    }
  };

  const landlord = view.landlord;
  const seats: ClimbSeat[] = view.players.map((p) => ({
    seatIndex: p.seatIndex,
    nickname: p.nickname,
    avatarId: p.avatarId,
    isBot: p.isBot,
    handCount: p.handCount,
    revealedHand: p.revealedHand,
    score: `${signed(p.totalScore)} 分`,
    tag: landlord === null ? null : p.seatIndex === landlord ? { text: '地主', tone: 'gold' } : { text: '农民', tone: 'teal' },
    lastAction: p.lastAction,
    passed: p.lastAction === '不要' || p.lastAction === '不叫' || p.lastAction === '不抢',
    details: [
      { label: '剩余手牌', value: `${p.handCount} 张` },
      { label: '累计积分', value: signed(p.totalScore) },
      { label: '赢下局数', value: `${p.roundsWon} 局` },
      { label: '当地主 / 地主赢', value: `${p.landlordRounds} / ${p.landlordWins}` },
      { label: '炸弹', value: `${p.bombsPlayed} 次` },
      { label: '春天', value: `${p.springs} 次` },
    ],
  }));

  const owner = view.trick ? view.players.find((p) => p.seatIndex === view.trick!.seatIndex) : null;
  const actor = view.players.find((p) => p.seatIndex === view.currentSeat);
  const card = (c: number, o: Parameters<Parameters<typeof ClimbTable>[0]['renderCard']>[1]) => (
    <DyCard card={c} jokerTag={null} size={o.size} selected={o.selected} onClick={o.onClick} animate={o.animate} delayMs={o.delayMs} className={o.className} />
  );

  // The three bottom cards sit apart at the top of the felt: face down while bidding, turned up for everyone
  // once the landlord takes them.
  const bottom = (
    <div className="climb-bottom" aria-label={view.bottom.length ? '底牌已亮出' : '底牌'}>
      <span className="climb-bottom-label">{view.bottom.length ? '底牌 · 归地主' : '底牌'}</span>
      <span className="climb-bottom-cards">
        {view.bottom.length
          ? view.bottom.map((c, i) => <DyCard key={c} card={c} jokerTag={null} size="sm" animate delayMs={i * 90} />)
          : [0, 1, 2].map((k) => <DyCard key={k} faceDown size="sm" />)}
      </span>
    </div>
  );

  const board =
    view.phase === 'round_over' || view.phase === 'finished' ? (
      <div className="dy-round-board">
        <p className="text-xs font-extrabold text-[#FDE68A]">
          第 {view.roundNumber} 局 · {view.lastRoundWinners.includes(landlord ?? -1) ? '地主赢' : '农民赢'}
          {view.spring === 'spring' ? ' · 春天' : view.spring === 'anti' ? ' · 反春' : ''} · ×{view.multiplier}
        </p>
        <ul className="mt-1.5 space-y-1 text-[11px]">
          {view.lastRoundRows.map((r) => {
            const pl = view.players.find((p) => p.seatIndex === r.seatIndex)!;
            return (
              <li key={r.seatIndex} className="flex items-center justify-between gap-2 text-[#FFFDF9]">
                <span className="flex min-w-0 items-center gap-1">
                  <span className="font-bold [overflow-wrap:anywhere]">{pl.nickname}</span>
                  {r.isLandlord && <span className="climb-tag is-gold is-inline">地主</span>}
                </span>
                <span className={`font-extrabold tabular-nums ${r.roundDelta >= 0 ? 'text-[#86EFAC]' : 'text-[#FCA5A5]'}`}>{signed(r.roundDelta)}</span>
              </li>
            );
          })}
        </ul>
      </div>
    ) : view.phase === 'bidding' ? (
      <div className="dy-empty-trick">
        <span>{view.bidding?.stage === 'grab' ? '抢地主中…' : '叫地主中…'}</span>
      </div>
    ) : null;

  const selection = combo ? (
    <span className={`dy-sel-chip ${ddzIsBomb(combo.kind) ? 'is-bomb' : ''}`}>{combo.label}</span>
  ) : selected.length ? (
    <span className="dy-sel-chip is-bad">{target ? '压不过' : '不成牌型'}</span>
  ) : nothing ? (
    <span className="dy-sel-chip is-bad">要不起</span>
  ) : myTurn && playing ? (
    <span className="dy-sel-chip is-turn">{target ? '轮到你压牌' : '你先出'}</span>
  ) : null;

  const humans = view.players.filter((p) => !p.isBot);
  const ready = humans.filter((p) => view.readyNext.includes(p.seatIndex)).length;

  return (
    <div className="dy-root">
      <div className="dy-topbar">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="dy-info-chip is-dark">
            第 {view.roundNumber} / {view.config.totalRounds} 局
          </span>
          <span className={`dy-info-chip ${view.multiplier > 1 ? 'is-hot' : ''}`}>倍数 ×{view.multiplier}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button type="button" onClick={() => setGuide(true)} className="dy-tool-btn" aria-label="斗地主规则">
            <BookOpen size={14} />
            <span className="tool-label">规则</span>
          </button>
          <EmoteButton onSend={onEmote} toolClassName="dy-tool-btn" drop="down" />
        </div>
      </div>

      <ClimbTable
        table="doudizhu"
        players={seats}
        seats={room.seats}
        mySeatIndex={mySeatIndex}
        currentSeat={view.phase === 'bidding' || playing ? view.currentSeat : null}
        turnActive={view.phase === 'bidding' || playing}
        trick={
          view.trick && owner
            ? { cards: view.trick.cards, label: view.trick.combo.label, owner: owner.nickname, ownerSeat: owner.seatIndex, bomb: ddzIsBomb(view.trick.combo.kind), seq: view.lastPlay?.seq ?? view.seq }
            : null
        }
        emptyText={myTurn ? '你先出，任意牌型都行' : `等 ${actor?.nickname ?? ''} 出牌…`}
        discards={view.discards ?? []}
        topSlot={bottom}
        board={board}
        renderCard={card}
        hand={view.myHand}
        groupOf={dyCardOrder}
        selected={selected}
        onToggle={(c) => setSelected((s) => (s.includes(c) ? s.filter((x) => x !== c) : [...s, c]))}
        handEnabled={playing}
        meScore={me ? `${signed(me.totalScore)} 分` : ''}
        meTag={landlord === null || !me ? null : me.seatIndex === landlord ? { text: '地主', tone: 'gold' } : { text: '农民', tone: 'teal' }}
        selection={selection}
      />

      <div className={`dy-dock ${myTurn ? 'is-my-turn' : ''}`}>
        <div className="dy-action-bar">
          {!me ? (
            <div className="dy-wait-pill">观战中</div>
          ) : view.phase === 'finished' ? (
            <div className="dy-wait-pill">打完了，看结算</div>
          ) : view.phase === 'round_over' ? (
            view.readyNext.includes(me.seatIndex) ? (
              <div className="dy-wait-pill">等其他人（{ready}/{humans.length}）…</div>
            ) : (
              <button type="button" disabled={busy} onClick={() => void act({ type: 'next_round' })} className="dy-btn dy-btn-primary w-full">
                下一局（第 {view.roundNumber + 1} 局）
              </button>
            )
          ) : view.phase === 'bidding' && myTurn ? (
            <div className="grid w-full grid-cols-2 gap-2">
              <button type="button" disabled={busy} onClick={() => void act({ type: 'bid', take: false })} className="dy-btn dy-btn-pass">
                {view.bidding?.stage === 'grab' ? '不抢' : '不叫'}
              </button>
              <button type="button" disabled={busy} onClick={() => void act({ type: 'bid', take: true })} className="dy-btn dy-btn-primary">
                {view.bidding?.stage === 'grab' ? '抢地主' : '叫地主'}
              </button>
            </div>
          ) : playing && myTurn ? (
            <div className="grid w-full grid-cols-3 gap-2">
              <button
                type="button"
                disabled={busy || !target}
                onClick={() => void act({ type: 'pass' })}
                className={`dy-btn dy-btn-pass ${nothing ? 'is-emphasis' : ''}`}
              >
                不要
              </button>
              <button
                type="button"
                disabled={busy || hints.length === 0}
                onClick={() => {
                  setSelected(hints[hintIdx % hints.length].cards);
                  setHintIdx((i) => i + 1);
                }}
                className="dy-btn dy-btn-hint"
              >
                <Lightbulb size={14} />
                <span>提示</span>
              </button>
              <button
                type="button"
                disabled={busy || !canPlay}
                onClick={() => void act({ type: 'play', cards: selected })}
                className={`dy-btn ${combo && ddzIsBomb(combo.kind) ? 'dy-btn-bomb' : 'dy-btn-primary'}`}
              >
                {combo && ddzIsBomb(combo.kind) ? '炸！' : '出牌'}
              </button>
            </div>
          ) : (
            <div className="dy-wait-pill">{actor ? `等 ${actor.nickname}…` : '发牌中…'}</div>
          )}
        </div>
      </div>

      {guide && (
        <DetailSheet onClose={() => setGuide(false)}>
          <p className="text-base font-extrabold text-[#2C241D]">斗地主怎么玩</p>
          <ul className="mt-3 space-y-2 text-left text-xs leading-relaxed text-[#574C41]">
            <li>三人一桌，每人 17 张，留 3 张底牌。先叫地主：有人叫了，后面的人可以抢，每抢一次倍数 ×2；有人抢了，叫地主的人还能再抢回来。没人叫就重发，连续三次没人叫，首叫的人直接当地主。</li>
            <li>地主拿走底牌，先出。之后每人只能出同样牌型、更大的牌，或者不要；两家都不要，最后出牌的人接着先出。</li>
            <li>牌型：单张、对子、三张、三带一、三带二、顺子（5 张起，到 A）、连对（3 对起）、飞机（连着的三张，可以带同样数量的单张或对子）、四带二、炸弹、王炸。2 和王不能进顺子。</li>
            <li>炸弹能压任何非炸弹，王炸最大。每出一个炸弹或王炸，倍数 ×2；地主一张没让农民出就赢叫春天，农民赢时地主只出过一手叫反春，各再 ×2。</li>
            <li>地主赢：地主 +2×倍数，两个农民各 −倍数；农民赢反过来。打满设定的局数，分高的赢。</li>
          </ul>
        </DetailSheet>
      )}
    </div>
  );
}
