import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Lightbulb } from 'lucide-react';
import {
  GD_LEVEL_NAMES,
  gdBeats,
  gdCanGiveBack,
  gdFindPlays,
  gdIsBomb,
  gdIsWild,
  gdPick,
  gdSuit,
  gdValue,
  type GdAction,
  type GdCard,
  type GdView,
  type RoomState,
} from '@partygame/shared';
import { sound } from '../../lib/sound';
import { EmoteButton } from '../EmoteBar';
import { DetailSheet } from '../GrowthArt';
import { ClimbTable, type ClimbSeat } from '../climb/ClimbTable';
import { DyCard } from '../dengyan/DengyanCards';

interface Props {
  room: RoomState;
  view: GdView;
  mySeatIndex: number | null;
  onAction: (action: GdAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
}

const PLACE = ['', '头游', '二游', '三游', '末游'];

export function GdGameView({ room, view, mySeatIndex, onAction, onEmote }: Props) {
  const [busy, setBusy] = useState(false);
  const [guide, setGuide] = useState(false);
  const [selected, setSelected] = useState<GdCard[]>([]);
  const [hintIdx, setHintIdx] = useState(0);
  const prev = useRef({ seq: view.seq, play: view.lastPlay?.seq ?? -1, phase: view.phase });
  const lv = view.level;

  useEffect(() => {
    setSelected([]);
    setHintIdx(0);
  }, [view.seq, view.handNumber]);

  useEffect(() => {
    const p = prev.current;
    const play = view.lastPlay?.seq ?? -1;
    if (view.seq === p.seq) return;
    if (view.phase === 'finished' && p.phase !== 'finished') sound.playWin();
    else if (view.phase === 'hand_over' && p.phase === 'playing') sound.playCapture();
    else if (view.lastPlay && play !== p.play) {
      if (gdIsBomb(view.lastPlay.combo.kind)) sound.playCapture();
      else sound.playMove();
    } else if (view.currentSeat === mySeatIndex && view.phase !== 'hand_over') sound.playStep();
    prev.current = { seq: view.seq, play, phase: view.phase };
  }, [view.seq, view.phase, view.lastPlay, view.currentSeat, mySeatIndex]);

  const me = mySeatIndex !== null ? view.players.find((p) => p.seatIndex === mySeatIndex) ?? null : null;
  const myTurn = me !== null && view.currentSeat === me.seatIndex;
  const playing = view.phase === 'playing';
  const target = view.trick && view.trick.seatIndex !== mySeatIndex ? view.trick.combo : null;
  // Wilds go last, in their own column.
  const hand = useMemo(
    () =>
      [...view.myHand].sort((a, b) => {
        const wa = gdIsWild(a, lv) ? 1 : 0;
        const wb = gdIsWild(b, lv) ? 1 : 0;
        return wa - wb || gdValue(a, lv) - gdValue(b, lv) || gdSuit(a) - gdSuit(b) || a - b;
      }),
    [view.myHand, lv],
  );
  const hints = useMemo(() => (playing && myTurn ? gdFindPlays(view.myHand, target, lv) : []), [playing, myTurn, view.myHand, target, lv]);
  const combo = useMemo(() => (selected.length ? gdPick(selected, target, lv) : null), [selected, target, lv]);
  const canPlay = playing && myTurn && combo !== null && (!target || gdBeats(combo, target));
  const nothing = playing && myTurn && target !== null && hints.length === 0;
  const owedBack = view.phase === 'tribute' && myTurn ? view.tributes.find((t) => t.to === mySeatIndex && t.back === null) ?? null : null;
  const canGive = owedBack !== null && selected.length === 1 && gdCanGiveBack(view.myHand, selected[0], lv);

  const act = async (a: GdAction) => {
    if (busy) return;
    setBusy(true);
    try {
      await onAction(a);
    } finally {
      setBusy(false);
    }
  };

  const myTeam = me?.team ?? 0;
  const nameOf = (seat: number) => view.players.find((p) => p.seatIndex === seat)?.nickname ?? '';
  const seats: ClimbSeat[] = view.players.map((p) => ({
    seatIndex: p.seatIndex,
    nickname: p.nickname,
    avatarId: p.avatarId,
    isBot: p.isBot,
    handCount: p.handCount,
    revealedHand: view.phase === 'hand_over' || view.phase === 'finished' ? p.revealedHand?.map((c) => c) ?? null : null,
    score: `打${GD_LEVEL_NAMES[view.levels[p.team]]}`,
    tag: p.place
      ? { text: PLACE[p.place], tone: p.place === 1 ? 'gold' : 'gray' }
      : me && p.team === myTeam && p.seatIndex !== me.seatIndex
        ? { text: '队友', tone: 'teal' }
        : null,
    lastAction: p.lastAction,
    passed: p.lastAction === '不要',
    details: [
      { label: '剩余手牌', value: `${p.handCount} 张` },
      { label: '所在队', value: me ? (p.team === myTeam ? '我方' : '对方') : p.team === 0 ? '甲队' : '乙队' },
      { label: '队伍级数', value: GD_LEVEL_NAMES[view.levels[p.team]] },
      { label: '头游次数', value: `${p.firstOuts} 次` },
      { label: '炸弹', value: `${p.bombsPlayed} 次` },
      { label: '进贡', value: `${p.tributesPaid} 次` },
    ],
  }));

  const owner = view.trick ? view.players.find((p) => p.seatIndex === view.trick!.seatIndex) : null;
  const actor = view.players.find((p) => p.seatIndex === view.currentSeat);
  const card = (c: number, o: Parameters<Parameters<typeof ClimbTable>[0]['renderCard']>[1]) => (
    <DyCard
      card={c % 54}
      jokerTag={null}
      tag={gdIsWild(c, lv) ? '配' : undefined}
      size={o.size}
      selected={o.selected}
      onClick={o.onClick}
      animate={o.animate}
      delayMs={o.delayMs}
      className={o.className}
    />
  );

  const levelName = GD_LEVEL_NAMES[lv];
  const ourLevel = GD_LEVEL_NAMES[view.levels[myTeam]];
  const theirLevel = GD_LEVEL_NAMES[view.levels[(1 - myTeam) as 0 | 1]];
  const chips = (
    <>
      <span className="dy-mult-pill is-hot">打 {levelName}</span>
      <span className="dy-deck-pill">
        {me ? `我方 ${ourLevel} · 对方 ${theirLevel}` : `甲 ${GD_LEVEL_NAMES[view.levels[0]]} · 乙 ${GD_LEVEL_NAMES[view.levels[1]]}`}
      </span>
    </>
  );

  const board =
    view.phase === 'hand_over' || view.phase === 'finished' ? (
      <div className="dy-round-board">
        <p className="text-xs font-extrabold text-[#FDE68A]">
          {view.phase === 'finished'
            ? `${me ? (view.winnerTeam === myTeam ? '我方' : '对方') : view.winnerTeam === 0 ? '甲队' : '乙队'}赢下整场！`
            : view.lastHand
              ? `第 ${view.handNumber} 副 · ${view.lastHand.steps === 3 ? '双上' : view.lastHand.steps === 2 ? '一三' : '一四'}，升 ${view.lastHand.steps} 级`
              : ''}
        </p>
        <ul className="mt-1.5 space-y-1 text-[11px]">
          {(view.lastHand?.places ?? []).map((seat, i) => (
            <li key={seat} className="flex items-center justify-between gap-2 text-[#FFFDF9]">
              <span className="font-bold [overflow-wrap:anywhere]">{nameOf(seat)}</span>
              <span className={`climb-tag is-inline ${i === 0 ? 'is-gold' : 'is-gray'}`}>{PLACE[i + 1]}</span>
            </li>
          ))}
        </ul>
      </div>
    ) : view.phase === 'tribute' ? (
      <div className="dy-round-board">
        <p className="text-xs font-extrabold text-[#FDE68A]">进贡</p>
        <ul className="mt-1.5 space-y-1.5 text-[11px] text-[#FFFDF9]">
          {view.tributes.map((t) => (
            <li key={`${t.from}-${t.to}`} className="flex items-center gap-1.5">
              <span className="font-bold">{nameOf(t.from)}</span>→<span className="font-bold">{nameOf(t.to)}</span>
              <DyCard card={t.card % 54} jokerTag={null} size="xs" />
              <span className="text-white/70">{t.back === null ? '等还牌' : '已还'}</span>
            </li>
          ))}
        </ul>
      </div>
    ) : view.resisted && !view.trick && view.finishOrder.length === 0 ? (
      <div className="dy-empty-trick">
        <span>抗贡！两张大王在输家手里，这副不用进贡</span>
      </div>
    ) : null;

  const selection = owedBack ? (
    <span className={`dy-sel-chip ${canGive ? '' : 'is-bad'}`}>{selected.length === 1 ? (canGive ? '还这张' : '要 10 或更小') : `还一张给 ${nameOf(owedBack.from)}`}</span>
  ) : combo ? (
    <span className={`dy-sel-chip ${gdIsBomb(combo.kind) ? 'is-bomb' : ''}`}>{combo.label}</span>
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
          <span className="dy-info-chip is-dark">第 {view.handNumber} 副</span>
          <span className="dy-info-chip is-hot">打 {levelName}</span>
          <span className="dy-info-chip is-phone-hidden">目标 {GD_LEVEL_NAMES[view.config.target]}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button type="button" onClick={() => setGuide(true)} className="dy-tool-btn" aria-label="掼蛋规则">
            <BookOpen size={14} />
            <span className="tool-label">规则</span>
          </button>
          <EmoteButton onSend={onEmote} toolClassName="dy-tool-btn" drop="down" />
        </div>
      </div>

      <ClimbTable
        table="guandan"
        players={seats}
        seats={room.seats}
        mySeatIndex={mySeatIndex}
        currentSeat={playing || view.phase === 'tribute' ? view.currentSeat : null}
        turnActive={playing || view.phase === 'tribute'}
        trick={
          view.trick && owner
            ? { cards: view.trick.cards.map((c) => c), label: view.trick.combo.label, owner: owner.nickname, ownerSeat: owner.seatIndex, bomb: gdIsBomb(view.trick.combo.kind), seq: view.lastPlay?.seq ?? view.seq }
            : null
        }
        emptyText={myTurn ? '你先出，任意牌型都行' : `等 ${actor?.nickname ?? ''} 出牌…`}
        centerChips={chips}
        discards={view.discards ?? []}
        board={board}
        renderCard={card}
        hand={hand}
        groupOf={(c) => (gdIsWild(c, lv) ? 99 : gdValue(c, lv))}
        selected={selected}
        onToggle={(c) => setSelected((s) => (owedBack ? (s.includes(c) ? [] : [c]) : s.includes(c) ? s.filter((x) => x !== c) : [...s, c]))}
        handEnabled={playing || owedBack !== null}
        meScore={me ? `打${ourLevel}` : ''}
        meTag={me?.place ? { text: PLACE[me.place], tone: me.place === 1 ? 'gold' : 'gray' } : null}
        selection={selection}
      />

      <div className={`dy-dock ${myTurn ? 'is-my-turn' : ''}`}>
        <div className="dy-action-bar">
          {!me ? (
            <div className="dy-wait-pill">观战中</div>
          ) : view.phase === 'finished' ? (
            <div className="dy-wait-pill">打完了，看结算</div>
          ) : view.phase === 'hand_over' ? (
            view.readyNext.includes(me.seatIndex) ? (
              <div className="dy-wait-pill">等其他人（{ready}/{humans.length}）…</div>
            ) : (
              <button type="button" disabled={busy} onClick={() => void act({ type: 'next_hand' })} className="dy-btn dy-btn-primary w-full">
                下一副
              </button>
            )
          ) : owedBack ? (
            <button
              type="button"
              disabled={busy || !canGive}
              onClick={() => void act({ type: 'give_back', card: selected[0] })}
              className="dy-btn dy-btn-primary w-full"
            >
              还牌给 {nameOf(owedBack.from)}
            </button>
          ) : playing && myTurn ? (
            <div className="grid w-full grid-cols-3 gap-2">
              <button type="button" disabled={busy || !target} onClick={() => void act({ type: 'pass' })} className={`dy-btn dy-btn-pass ${nothing ? 'is-emphasis' : ''}`}>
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
                className={`dy-btn ${combo && gdIsBomb(combo.kind) ? 'dy-btn-bomb' : 'dy-btn-primary'}`}
              >
                {combo && gdIsBomb(combo.kind) ? '炸！' : '出牌'}
              </button>
            </div>
          ) : (
            <div className="dy-wait-pill">
              {view.phase === 'tribute' ? '进贡还牌中…' : me.place ? `你是${PLACE[me.place]}，看队友的` : actor ? `等 ${actor.nickname}…` : '发牌中…'}
            </div>
          )}
        </div>
      </div>

      {guide && (
        <DetailSheet onClose={() => setGuide(false)}>
          <p className="text-base font-extrabold text-[#2C241D]">掼蛋怎么玩</p>
          <ul className="mt-3 space-y-2 text-left text-xs leading-relaxed text-[#574C41]">
            <li>四人两队，对家是搭档，两副牌每人 27 张。从 2 打起，这副打几，几就是级牌：比 A 大，只比大小王小。红桃级牌百搭（标着「配」），能当除了王以外的任何牌。</li>
            <li>牌型：单张、对子、三张、三带二、顺子（正好 5 张）、三连对、钢板（两个连着的三张）。A 可以当 1 也可以当 14。</li>
            <li>炸弹：4 到 10 张一样的，张数多的大；同花顺比 5 张炸大、比 6 张炸小；四个王（天王炸）最大。</li>
            <li>一家出完后，如果他的牌没人要，他的队友接着出（接风）。最先出完的叫头游，队友二游升 3 级、三游升 2 级、末游升 1 级。</li>
            <li>下一副开始前，输家把手里最大的牌（红桃级牌除外）进贡给赢家，赢家还一张 10 或更小的牌；输家两张大王都在手里可以抗贡。</li>
            <li>升到目标级后，要在自己的级上赢一副、而且队友不是末游，才算赢下整场。</li>
          </ul>
        </DetailSheet>
      )}
    </div>
  );
}
