import { useEffect, useRef, useState } from 'react';
import { BookOpen, Coins, Hammer, Layers, ScrollText, Shuffle, Skull, Sparkles, Swords, Trophy, X } from 'lucide-react';
import {
  CIT_CHAR_IDS,
  CIT_CHARACTERS,
  citAssassinTargets,
  citBuildableCards,
  citDestroyCost,
  citDistrict,
  citHasDistrict,
  citLivePoints,
  citTaxGold,
  citThiefTargets,
  type CitAction,
  type CitCharId,
  type CitPublicPlayer,
  type CitView,
  type MatchResult,
  type RoomState,
} from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { EmoteButton } from '../EmoteBar';
import { sound } from '../../lib/sound';
import {
  CitDraftSheet,
  CitDrawOfferSheet,
  CitFeed,
  CitRulesModal,
  CitSettlementModal,
  citEventText,
} from './CitPanels';
import {
  CitCardBack,
  CitCharNum,
  CitCharThumb,
  CitCoinIcon,
  CitColorDots,
  CitCrownIcon,
  CitDistrictChip,
  CitHandCard,
} from './CitPieces';
import './citadels.css';

interface Props {
  room: RoomState;
  view: CitView;
  mySeatIndex: number | null;
  result: MatchResult | null;
  isSpectator: boolean;
  onAction: (action: CitAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
  onRematch: () => void;
  onLeave: () => void;
}

/** What the confirm button will do. Everything irreversible goes through a pick first. */
type Pick =
  | { kind: 'card'; idx: number }
  | { kind: 'target'; charId: CitCharId }
  | { kind: 'raze'; seat: number; cardId: string; cost: number }
  | null;
type Mode = 'none' | 'swap' | 'redraw' | 'lab' | 'warlord';
interface Banner {
  key: number;
  text: string;
  tone: 'info' | 'danger' | 'gold' | 'win';
}

const charName = (c: CitCharId) => `${c} 号${CIT_CHARACTERS[c].name}`;

export function CitadelsGameView({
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
  const me = my !== null ? v.players.find((p) => p.seatIndex === my) ?? null : null;
  const hand = v.myHand ?? [];
  const nameOf = (seat: number | null) =>
    seat === null ? '' : seat === my ? '你' : v.players.find((p) => p.seatIndex === seat)?.nickname ?? '';

  const [busy, setBusy] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [settlementOpen, setSettlementOpen] = useState(false);
  const [mode, setMode] = useState<Mode>('none');
  const [pick, setPick] = useState<Pick>(null);
  const [redrawPick, setRedrawPick] = useState<number[]>([]);
  const [peek, setPeek] = useState<CitCharId | null>(null);
  const [draftHidden, setDraftHidden] = useState(false);
  const [banner, setBanner] = useState<Banner | null>(null);

  const t = v.turn;
  // Reset local selections whenever the acting character or phase changes.
  useEffect(() => {
    setMode('none');
    setPick(null);
    setRedrawPick([]);
  }, [v.phase, t?.seat, t?.charId, v.round, t?.abilityUsed, t?.incomeDone]);

  useEffect(() => {
    setDraftHidden(false);
  }, [v.draft?.currentSeat, v.draft?.step, v.round]);

  useEffect(() => {
    if (!finished) {
      setSettlementOpen(false);
      return;
    }
    const id = window.setTimeout(() => setSettlementOpen(true), 1600);
    return () => window.clearTimeout(id);
  }, [finished]);

  // Sounds and banners for fresh events.
  const seenSeq = useRef(v.events.at(-1)?.seq ?? 0);
  useEffect(() => {
    const fresh = v.events.filter((e) => e.seq > seenSeq.current);
    seenSeq.current = v.events.at(-1)?.seq ?? seenSeq.current;
    let next: Banner | null = null;
    const nm = (s: number) => nameOf(s);
    for (const e of fresh) {
      if (e.kind === 'build') sound.playStep();
      else if (e.kind === 'destroy' || e.kind === 'assassinate') sound.playCapture();
      else if (e.kind === 'steal_trigger' || e.kind === 'tax') sound.playMove();
      else if (e.kind === 'finish') sound.playWin();
      else if (e.kind === 'call_char') sound.playDiceHit();

      if (e.kind === 'assassinate' || e.kind === 'destroy' || (e.kind === 'call_char' && e.killed)) {
        next = { key: e.seq, text: citEventText(e, nm), tone: 'danger' };
      } else if (e.kind === 'steal_trigger') {
        next = { key: e.seq, text: citEventText(e, nm), tone: 'gold' };
      } else if (e.kind === 'round_start') {
        next = { key: e.seq, text: `第 ${e.round} 轮 · 暗抽角色`, tone: 'info' };
      } else if (e.kind === 'finish') {
        next = { key: e.seq, text: citEventText(e, nm), tone: 'win' };
      } else if (e.kind === 'magician' && e.mode === 'swap') {
        next = { key: e.seq, text: citEventText(e, nm), tone: 'info' };
      }
    }
    if (!next) return;
    setBanner(next);
    const id = window.setTimeout(() => setBanner((b) => (b?.key === next!.key ? null : b)), 2600);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.events]);

  const act = async (a: CitAction) => {
    setBusy(true);
    try {
      await onAction(a);
    } finally {
      setBusy(false);
    }
  };

  const isMyTurn = v.phase === 'turn' && t !== null && t.seat === my;
  const isMyDraft = v.phase === 'draft' && v.draft?.currentSeat === my;
  const isMyGraveyard = v.phase === 'graveyard' && v.graveyard?.seat === my;
  const isMyDrawOffer = v.phase === 'choose_draw' && t !== null && t.seat === my;
  const myMove = isMyTurn || isMyDraft || isMyGraveyard || isMyDrawOffer;
  const activeSeat =
    v.phase === 'draft' ? v.draft?.currentSeat ?? null : v.phase === 'graveyard' ? v.graveyard?.seat ?? null : t?.seat ?? null;

  const buildable = new Set(isMyTurn && me && t.incomeDone ? citBuildableCards(me, hand, t.buildsLeft) : []);
  const taxAvail = isMyTurn && me && !t.taxCollected ? citTaxGold(me, t.charId) : 0;
  const canLab = isMyTurn && me && t.incomeDone && !t.labUsed && citHasDistrict(me, 'laboratory') && hand.length > 0;
  const canSmithy =
    isMyTurn && me && t.incomeDone && !t.smithyUsed && citHasDistrict(me, 'smithy') && me.gold >= 2 && v.deckCount > 0;
  const targetPicker = isMyTurn && !t.abilityUsed && (t.charId === 1 || t.charId === 2);
  const canMagic = isMyTurn && !t.abilityUsed && t.charId === 3;
  const canRaze = isMyTurn && !t.abilityUsed && t.charId === 8;

  const revealedAll = new Set(v.players.flatMap((p) => p.revealedChars));
  const faceUp = new Set(v.roundFaceUp ?? []);

  /** Raze cost for a district while in Warlord mode, or null. */
  const razeCost = (p: CitPublicPlayer, cardId: string) => {
    if (mode !== 'warlord' || !me) return null;
    const c = citDestroyCost(v, p, cardId);
    return c !== null && c <= me.gold ? c : null;
  };

  const toggleMode = (m: Mode) => {
    setPick(null);
    setRedrawPick([]);
    setMode((cur) => (cur === m ? 'none' : m));
  };

  const onHandTap = (idx: number) => {
    if (busy) return;
    if (mode === 'redraw') {
      setRedrawPick((prev) => (prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]));
      return;
    }
    if (mode === 'lab') {
      setPick({ kind: 'card', idx });
      return;
    }
    if (!buildable.has(hand[idx])) return;
    if (pick?.kind === 'card' && pick.idx === idx) {
      void act({ type: 'build', cardId: hand[idx] });
      return;
    }
    setMode('none');
    setPick({ kind: 'card', idx });
  };

  // ---------- confirm button ----------
  let confirm: { label: string; action: CitAction; tone?: 'danger' } | null = null;
  if (isMyTurn && t) {
    if (pick?.kind === 'target') {
      confirm = {
        label: `${t.charId === 1 ? '刺杀' : '偷'} ${charName(pick.charId)}`,
        action: t.charId === 1 ? { type: 'assassinate', targetChar: pick.charId } : { type: 'steal', targetChar: pick.charId },
        tone: 'danger',
      };
    } else if (pick?.kind === 'raze') {
      confirm = {
        label: `花 ${pick.cost} 金拆掉${pick.seat === my ? '自己' : nameOf(pick.seat)}的【${citDistrict(pick.cardId).name}】`,
        action: { type: 'warlord_destroy', targetSeat: pick.seat, cardId: pick.cardId },
        tone: 'danger',
      };
    } else if (mode === 'redraw' && redrawPick.length > 0) {
      confirm = {
        label: `换掉这 ${redrawPick.length} 张`,
        action: { type: 'magician_redraw', cardIds: redrawPick.map((i) => hand[i]) },
      };
    } else if (pick?.kind === 'card' && mode === 'lab' && hand[pick.idx]) {
      confirm = { label: `弃【${citDistrict(hand[pick.idx]).name}】换 1 金`, action: { type: 'use_lab', cardId: hand[pick.idx] } };
    } else if (pick?.kind === 'card' && hand[pick.idx] && buildable.has(hand[pick.idx])) {
      const def = citDistrict(hand[pick.idx]);
      confirm = { label: `花 ${def.cost} 金建造【${def.name}】`, action: { type: 'build', cardId: hand[pick.idx] } };
    }
  }

  // ---------- status line ----------
  const status = finished
    ? `终局：${nameOf(v.winnerSeat)}以 ${v.scores?.[0]?.total ?? 0} 分获胜`
    : isMyDraft
      ? v.draft?.step === 'discard'
        ? '轮到你暗弃 1 张角色'
        : '轮到你秘密选角色'
      : isMyGraveyard && v.graveyard
        ? `墓地：花 1 金收下被拆的【${citDistrict(v.graveyard.cardId).name}】吗？`
        : isMyDrawOffer
          ? '从摸到的牌里留 1 张'
          : isMyTurn && t
            ? mode === 'warlord'
              ? '点任意城里标着「拆」的建筑，再确认'
              : mode === 'lab'
                ? '点一张手牌弃掉，换 1 枚金币'
                : mode === 'redraw'
                  ? '点选要换掉的手牌，可多选'
                  : mode === 'swap'
                    ? '选一位玩家，和对方交换全部手牌'
                    : targetPicker
                      ? `${t.charId === 1 ? '指定要刺杀的角色' : '指定要偷的角色'}（可以不发动）`
                      : !t.incomeDone
                        ? '先领资源：2 金，或摸牌'
                        : pick?.kind === 'card' && hand[pick.idx]
                          ? (citDistrict(hand[pick.idx]).ability ?? '再点一次，或按下方按钮建造')
                          : t.buildsLeft > 0 && buildable.size > 0
                            ? `点一张亮着的手牌，再按建造（本回合还能建 ${t.buildsLeft} 座）`
                            : '可以结束回合了'
            : '等待其他玩家…';

  const orderedPlayers = v.order.map((s) => v.players.find((p) => p.seatIndex === s)!);
  const myIdx = my !== null ? v.order.indexOf(my) : -1;
  const others = (myIdx >= 0 ? [...v.order.slice(myIdx + 1), ...v.order.slice(0, myIdx)] : v.order).map(
    (s) => v.players.find((p) => p.seatIndex === s)!,
  );

  return (
    <div className="cit-game">
      {/* ---------- character track ---------- */}
      <header className="cit-track">
        <div className="cit-track-top">
          <span className="cit-round">第 {v.round} 轮</span>
          <span className="cit-track-meta">
            牌库 {v.deckCount} · 建满 {v.config.targetDistricts} 座终局
          </span>
          {v.finalRound !== null && !finished && <span className="cit-final">末轮</span>}
          <button type="button" onClick={() => setRulesOpen(true)} className="cit-icon-btn ml-auto" aria-label="规则">
            <BookOpen className="w-4 h-4" />
          </button>
        </div>
        <div className="cit-chars">
          {CIT_CHAR_IDS.map((cid) => {
            const isNow = v.phase !== 'draft' && !finished && v.callingChar === cid;
            const isKilled = v.killedChar === cid;
            const isRobbed = !isKilled && v.robbedChar === cid;
            const isOut = faceUp.has(cid);
            const isDone = !isOut && v.phase !== 'draft' && (v.callingChar > cid || finished) && !isKilled;
            const isMine = !finished && (v.myCharacters ?? []).includes(cid);
            const holder = v.players.find((p) => p.revealedChars.includes(cid));
            return (
              <button
                key={cid}
                type="button"
                className="cit-char"
                data-now={isNow || undefined}
                data-killed={isKilled || undefined}
                data-robbed={isRobbed || undefined}
                data-out={isOut || undefined}
                data-done={isDone || undefined}
                data-mine={isMine || undefined}
                data-peek={peek === cid || undefined}
                onClick={() => setPeek((p) => (p === cid ? null : cid))}
                aria-label={`${charName(cid)}${holder ? `：${nameOf(holder.seatIndex)}` : ''}`}
              >
                <span className="cit-char-face">
                  <CitCharThumb charId={cid} size={34} className="cit-char-img" />
                  {isKilled && (
                    <span className="cit-char-mark cit-char-mark-kill">
                      <Skull className="w-3.5 h-3.5" />
                    </span>
                  )}
                  {isRobbed && (
                    <span className="cit-char-mark cit-char-mark-rob">
                      <Coins className="w-3 h-3" />
                    </span>
                  )}
                </span>
                <span className="cit-char-label">
                  <CitCharNum charId={cid} />
                  <span>{CIT_CHARACTERS[cid].name}</span>
                </span>
              </button>
            );
          })}
        </div>
        {peek !== null && (
          <button type="button" className="cit-peek" onClick={() => setPeek(null)}>
            <b>{charName(peek)}</b>
            {faceUp.has(peek) ? '（本轮明置，没人拿）' : ''}：{CIT_CHARACTERS[peek].shortDesc}
            {(() => {
              const h = v.players.find((p) => p.revealedChars.includes(peek));
              return h ? ` · 本轮是${nameOf(h.seatIndex)}` : '';
            })()}
          </button>
        )}
      </header>

      <div className="cit-main">
        <div className="cit-board">
          {/* ---------- stage: who is acting now ---------- */}
          <section className="cit-stage" data-mine={(myMove && !finished) || undefined}>
            {finished ? (
              <div className="cit-stage-row">
                <span className="cit-stage-crown">
                  <CitCrownIcon size={44} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="cit-stage-kicker">终局</p>
                  <p className="cit-stage-title">{nameOf(v.winnerSeat)}赢得王冠城邦</p>
                  <p className="cit-stage-sub">{v.scores?.[0]?.total ?? 0} 分 · 共 {v.round} 轮</p>
                </div>
                <button type="button" onClick={() => setSettlementOpen(true)} className="cit-btn cit-btn-gold shrink-0">
                  <Trophy className="w-4 h-4" />
                  计分
                </button>
              </div>
            ) : v.phase === 'draft' && v.draft ? (
              <div className="cit-stage-row">
                <span className="cit-stage-backs">
                  <CitCardBack w={34} />
                  <CitCardBack w={34} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="cit-stage-kicker">暗抽角色 · 还剩 {v.draft.poolCount} 张</p>
                  <p className="cit-stage-title">{isMyDraft ? '轮到你选角色' : `${nameOf(v.draft.currentSeat)}正在选角色`}</p>
                  <p className="cit-stage-sub">
                    {v.draft.faceUpDiscards.length > 0
                      ? `明置弃牌：${v.draft.faceUpDiscards.map(charName).join('、')}`
                      : `${nameOf(v.crownSeat)}持皇冠先选`}
                  </p>
                </div>
                {isMyDraft && draftHidden && (
                  <button type="button" onClick={() => setDraftHidden(false)} className="cit-btn cit-btn-gold shrink-0">
                    选角色
                  </button>
                )}
              </div>
            ) : t ? (
              <div className="cit-stage-row" key={`${v.round}-${t.charId}`}>
                <span className="cit-stage-portrait">
                  <CitCharThumb charId={t.charId} size={64} />
                  <CitCharNum charId={t.charId} className="cit-stage-num" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="cit-stage-kicker">{charName(t.charId)}现身</p>
                  <p className="cit-stage-title">{t.seat === my ? '轮到你' : `${nameOf(t.seat)}正在行动`}</p>
                  <p className="cit-stage-sub">{CIT_CHARACTERS[t.charId].shortDesc}</p>
                </div>
              </div>
            ) : (
              <p className="cit-stage-title">准备中…</p>
            )}
            {!finished && (v.killedChar !== null || v.robbedChar !== null) && v.phase !== 'draft' && (
              <div className="cit-stage-tags">
                {v.killedChar !== null && (
                  <span data-tone="kill">
                    <Skull className="w-3 h-3" />
                    刺杀：{charName(v.killedChar)}
                  </span>
                )}
                {v.robbedChar !== null && (
                  <span data-tone="rob">
                    <Coins className="w-3 h-3" />
                    偷窃：{charName(v.robbedChar)}
                  </span>
                )}
              </div>
            )}
            {banner && (
              <div key={banner.key} className="cit-banner" data-tone={banner.tone} role="status">
                {banner.text}
              </div>
            )}
          </section>

          {/* ---------- opponents ---------- */}
          <section className="cit-seats">
            {(me ? [me, ...others] : others).map((p) => (
              <SeatCard
                key={p.seatIndex}
                p={p}
                v={v}
                isMe={p.seatIndex === my}
                active={!finished && activeSeat === p.seatIndex}
                razeCost={razeCost}
                pickedRaze={pick?.kind === 'raze' && pick.seat === p.seatIndex ? pick.cardId : null}
                onRaze={(cardId, cost) => setPick({ kind: 'raze', seat: p.seatIndex, cardId, cost })}
              />
            ))}
          </section>
        </div>

        {/* ---------- my area ---------- */}
        <aside className="cit-side">
          <div className="cit-dock" data-mine={(myMove && !finished) || undefined}>
            {(myMove || finished) && (
              <p className="cit-status" data-mine={(myMove && !finished) || undefined}>
                {status}
              </p>
            )}

            {/* graveyard response */}
            {isMyGraveyard && v.graveyard && (
              <div className="cit-btn-row">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void act({ type: 'graveyard_buy', buy: false })}
                  className="cit-btn cit-btn-ghost"
                >
                  不要
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void act({ type: 'graveyard_buy', buy: true })}
                  className="cit-btn cit-btn-primary"
                >
                  花 1 金收下
                </button>
              </div>
            )}

            {/* assassin / thief targets */}
            {targetPicker && t && (
              <div className="cit-targets">
                {(t.charId === 1 ? citAssassinTargets() : citThiefTargets(v.killedChar)).map((cid) => {
                  const pointless = faceUp.has(cid) || revealedAll.has(cid) || (v.myCharacters ?? []).includes(cid);
                  return (
                    <button
                      key={cid}
                      type="button"
                      disabled={busy}
                      className="cit-target"
                      data-pointless={pointless || undefined}
                      data-picked={(pick?.kind === 'target' && pick.charId === cid) || undefined}
                      onClick={() => {
                        setMode('none');
                        setPick({ kind: 'target', charId: cid });
                      }}
                    >
                      <CitCharThumb charId={cid} size={30} />
                      <span>
                        {cid}
                        <br />
                        {CIT_CHARACTERS[cid].name}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* magician: swap with whom */}
            {mode === 'swap' && (
              <div className="cit-swap">
                {orderedPlayers
                  .filter((p) => p.seatIndex !== my)
                  .map((p) => (
                    <button
                      key={p.seatIndex}
                      type="button"
                      disabled={busy}
                      onClick={() => void act({ type: 'magician_swap', targetSeat: p.seatIndex })}
                      className="cit-swap-btn"
                    >
                      <AvatarBadge avatarId={p.avatarId} size="sm" />
                      <span className="min-w-0 [overflow-wrap:anywhere]">{p.nickname}</span>
                      <b>{p.handCount} 张</b>
                    </button>
                  ))}
              </div>
            )}

            {/* tools */}
            {isMyTurn && t && (taxAvail > 0 || canRaze || canLab || canSmithy || canMagic) && (
              <div className="cit-tools">
                {taxAvail > 0 && (
                  <button type="button" disabled={busy} onClick={() => void act({ type: 'collect_tax' })} className="cit-tool" data-tone="gold">
                    <CitCoinIcon size={15} />
                    收税 +{taxAvail}
                  </button>
                )}
                {canMagic && (
                  <>
                    <button type="button" onClick={() => toggleMode('swap')} className="cit-tool" data-on={mode === 'swap' || undefined}>
                      <Shuffle className="w-3.5 h-3.5" />
                      换手牌
                    </button>
                    <button
                      type="button"
                      disabled={hand.length === 0 || v.deckCount === 0}
                      onClick={() => toggleMode('redraw')}
                      className="cit-tool"
                      data-on={mode === 'redraw' || undefined}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      弃牌重摸
                    </button>
                  </>
                )}
                {canRaze && (
                  <button type="button" onClick={() => toggleMode('warlord')} className="cit-tool" data-tone="danger" data-on={mode === 'warlord' || undefined}>
                    <Swords className="w-3.5 h-3.5" />
                    拆城
                  </button>
                )}
                {canLab && (
                  <button type="button" onClick={() => toggleMode('lab')} className="cit-tool" data-on={mode === 'lab' || undefined}>
                    <Sparkles className="w-3.5 h-3.5" />
                    实验室
                  </button>
                )}
                {canSmithy && (
                  <button type="button" disabled={busy} onClick={() => void act({ type: 'use_smithy' })} className="cit-tool">
                    <Hammer className="w-3.5 h-3.5" />
                    铁匠铺 2 金摸 3
                  </button>
                )}
              </div>
            )}

            {/* hand */}
            {me && (
              <div className="cit-hand">
                <div className="cit-hand-head">
                  <span>手牌 {hand.length}</span>
                  <span className="cit-gold">
                    <CitCoinIcon size={14} />
                    {me.gold} 金
                  </span>
                </div>
                {hand.length === 0 ? (
                  <p className="cit-empty py-2">手牌已空</p>
                ) : (
                  <div className="cit-hand-row">
                    {hand.map((cardId, idx) => {
                      const inRedraw = mode === 'redraw' && redrawPick.includes(idx);
                      const canBuild = isMyTurn && mode === 'none' && buildable.has(cardId);
                      const tappable = !busy && (canBuild || mode === 'lab' || mode === 'redraw');
                      return (
                        <CitHandCard
                          key={`${cardId}-${idx}`}
                          cardId={cardId}
                          playable={tappable}
                          selected={inRedraw || (pick?.kind === 'card' && pick.idx === idx)}
                          dim={isMyTurn && t?.incomeDone && !tappable}
                          badge={inRedraw ? '换掉' : me && citHasDistrict(me, cardId) ? '城里已有' : undefined}
                          onClick={() => onHandTap(idx)}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* bottom bar */}
            <div className="cit-bar">
              <EmoteButton onSend={onEmote} />
              {finished ? (
                <button type="button" onClick={() => setSettlementOpen(true)} className="cit-btn cit-btn-primary flex-1">
                  <Trophy className="w-4 h-4" />
                  查看终局计分
                </button>
              ) : isMyTurn && t ? (
                confirm ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setPick(null);
                        setRedrawPick([]);
                      }}
                      className="cit-btn cit-btn-ghost"
                      aria-label="取消"
                    >
                      <X className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        const a = confirm!.action;
                        setPick(null);
                        setRedrawPick([]);
                        if (a.type !== 'build') setMode('none');
                        void act(a);
                      }}
                      className={`cit-btn flex-1 ${confirm.tone === 'danger' ? 'cit-btn-danger' : 'cit-btn-primary'}`}
                    >
                      {confirm.label}
                    </button>
                  </>
                ) : !t.incomeDone ? (
                  <>
                    <button type="button" disabled={busy} onClick={() => void act({ type: 'income_gold' })} className="cit-btn cit-btn-gold flex-1">
                      <CitCoinIcon size={17} />
                      领 2 金
                    </button>
                    <button
                      type="button"
                      disabled={busy || v.deckCount === 0}
                      onClick={() => void act({ type: 'income_cards' })}
                      className="cit-btn cit-btn-primary flex-1"
                    >
                      <Layers className="w-4 h-4" />
                      {me && citHasDistrict(me, 'library')
                        ? `摸 ${me && citHasDistrict(me, 'observatory') ? 3 : 2} 张全留`
                        : `摸 ${me && citHasDistrict(me, 'observatory') ? 3 : 2} 留 1`}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void act({ type: 'end_turn' })}
                    className={`cit-btn flex-1 ${buildable.size > 0 && t.buildsLeft > 0 ? 'cit-btn-ghost' : 'cit-btn-primary'}`}
                  >
                    {targetPicker ? '不发动，结束回合' : '结束回合'}
                  </button>
                )
              ) : (
                <span className="cit-bar-wait">
                  {isMyDraft && draftHidden ? (
                    <button type="button" onClick={() => setDraftHidden(false)} className="cit-btn cit-btn-primary w-full">
                      继续选角色
                    </button>
                  ) : myMove ? (
                    '请在弹窗中操作'
                  ) : (
                    '等待其他玩家…'
                  )}
                </span>
              )}
            </div>
          </div>

          <details className="cit-log">
            <summary>
              <ScrollText className="w-3.5 h-3.5" />
              城邦动态
              <span className="cit-log-last">
                {v.events.length > 0 ? citEventText(v.events[v.events.length - 1], (s) => nameOf(s)) : ''}
              </span>
            </summary>
            <CitFeed view={v} mySeatIndex={my} />
          </details>
        </aside>
      </div>

      {isMyDraft && !draftHidden && (
        <CitDraftSheet view={v} me={me} busy={busy} onAction={act} onHide={() => setDraftHidden(true)} />
      )}
      {isMyDrawOffer && <CitDrawOfferSheet view={v} busy={busy} onKeep={(cardId) => act({ type: 'keep_card', cardId })} />}
      {rulesOpen && <CitRulesModal targetDistricts={v.config.targetDistricts} playerCount={v.order.length} onClose={() => setRulesOpen(false)} />}
      {finished && settlementOpen && (
        <CitSettlementModal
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

function SeatCard({
  p,
  v,
  isMe,
  active,
  razeCost,
  pickedRaze,
  onRaze,
}: {
  p: CitPublicPlayer;
  v: CitView;
  isMe: boolean;
  active: boolean;
  razeCost: (p: CitPublicPlayer, cardId: string) => number | null;
  pickedRaze: string | null;
  onRaze: (cardId: string, cost: number) => void;
}) {
  const pts = citLivePoints(p, v.config.targetDistricts, v.firstFinisher, v.finalRound);
  const done = p.city.length >= v.config.targetDistricts;
  return (
    <div className="cit-seat" data-active={active || undefined} data-me={isMe || undefined}>
      <div className="cit-seat-head">
        <AvatarBadge avatarId={p.avatarId} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="cit-seat-name">
            {p.nickname}
            {isMe && <span className="cit-seat-you">你</span>}
            {v.crownSeat === p.seatIndex && <CitCrownIcon size={15} />}
            {done && <span className="cit-seat-done">建满</span>}
          </p>
          <p className="cit-seat-stats">
            <span className="cit-gold">
              <CitCoinIcon size={13} />
              {p.gold}
            </span>
            <span>手牌 {p.handCount}</span>
            <span>
              <Trophy className="w-3 h-3" />
              {pts}
            </span>
          </p>
        </div>
        <div className="cit-seat-chars">
          {(isMe && v.phase !== 'finished' ? v.myCharacters ?? [] : p.revealedChars).map((cid) => (
            <span
              key={cid}
              className="cit-seat-char"
              title={charName(cid)}
              data-hidden={(isMe && !p.revealedChars.includes(cid)) || undefined}
              data-killed={(v.killedChar === cid && v.phase !== 'draft') || undefined}
            >
              <CitCharThumb charId={cid} size={26} />
              <CitCharNum charId={cid} className="cit-seat-char-num" />
            </span>
          ))}
          {Array.from({ length: isMe ? 0 : p.hiddenCharCount }, (_, i) => (
            <CitCardBack key={i} w={18} />
          ))}
        </div>
      </div>
      <div className="cit-seat-city">
        <span className="cit-me-count">
          {p.city.length}/{v.config.targetDistricts}
          <CitColorDots city={p.city} />
        </span>
        {p.city.length === 0 ? (
          <span className="cit-empty">还没有建筑</span>
        ) : (
          p.city.map((d) => {
            const cost = razeCost(p, d.cardId);
            return (
              <CitDistrictChip
                key={d.cardId}
                cardId={d.cardId}
                destroyCost={cost}
                picked={pickedRaze === d.cardId}
                onClick={() => cost !== null && onRaze(d.cardId, cost)}
              />
            );
          })
        )}
      </div>
    </div>
  );
}
