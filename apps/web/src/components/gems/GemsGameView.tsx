import { useEffect, useMemo, useRef, useState } from "react";
import { Gem, Bookmark, X, Crown } from "lucide-react";
import {
  bonusesOf,
  sceneOf,
  gemsEngine,
  GEM_COLORS,
  GEM_META,
  isHiddenCard,
  paymentFor,
  TIER_NAMES,
  TOKEN_COLORS,
  TOKEN_LIMIT,
  tokenTotal,
  type CardTier,
  type GemCard,
  type GemColor,
  type GemsAction,
  type GemsPlayerState,
  type GemsState,
  type RoomState,
  type TokenColor,
} from "@partygame/shared";
import { sound } from "../../lib/sound";
import { EmoteButton } from "../EmoteBar";
import { isOnButton, isTypingTarget, useFinePointer, useGameLayout } from "../../lib/gameLayout";
import {
  BonusPip,
  CARD_RATIO,
  CardBack,
  CardFace,
  GemCount,
  GemIcon,
  GemText,
  InlineGem,
  PatronTile,
  TokenChip,
} from "./GemPieces";

interface GemsGameViewProps {
  room: RoomState;
  state: GemsState;
  mySeatIndex: number | null;
  onAction: (action: GemsAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
}

type Sheet =
  | { kind: "card"; card: GemCard; source: "market" | "reserve" }
  | { kind: "deck"; tier: CardTier }
  | null;

const TIERS_TOP_DOWN: CardTier[] = [3, 2, 1];

function sameMultiset(a: GemColor[], b: GemColor[]): boolean {
  if (a.length !== b.length) return false;
  const x = [...a].sort().join();
  const y = [...b].sort().join();
  return x === y;
}

/** Width of the element, kept up to date (a callback ref, so it follows the element when the layout remounts it). */
function useWidth<T extends HTMLElement>(): [(el: T | null) => void, number] {
  const [el, setEl] = useState<T | null>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, [el]);
  return [setEl, w];
}

/* ------------------------------------------------------------------ */
/* Player summaries                                                    */
/* ------------------------------------------------------------------ */

function OpponentCard({
  player,
  isTurn,
  pulse,
}: {
  player: GemsPlayerState;
  isTurn: boolean;
  pulse?: string;
}) {
  const bonus = bonusesOf(player);
  return (
    <div
      className="relative rounded-xl px-1.5 pt-1.5 pb-1 bg-[#FBF8F2] border"
      style={{ borderColor: isTurn ? "#2C241D" : "transparent" }}
    >
      {isTurn && (
        <span className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-[#2C241D] px-1.5 text-[9px] font-bold text-white leading-[15px] whitespace-nowrap">
          行动中
        </span>
      )}
      <div className="flex items-center gap-1 min-w-0">
        <span data-seat-avatar={player.seatIndex} className="text-[11px] font-bold leading-tight text-[#2C241D] [overflow-wrap:anywhere] flex-1 min-w-0">
          {player.nickname}
        </span>
        <span className="text-base font-black text-[#2C241D] tabular-nums leading-none">
          {player.points}
        </span>
      </div>
      <div
        key={pulse}
        className={`mt-1 flex justify-between ${pulse ? "animate-token-pop" : ""}`}
      >
        {GEM_COLORS.map((c) => (
          <div key={c} className="flex flex-col items-center gap-[2px]">
            <BonusPip color={c} n={bonus[c]} size={16} />
            <GemCount
              color={c}
              n={player.tokens[c]}
              size={17}
              muted={player.tokens[c] === 0}
            />
          </div>
        ))}
        <div className="flex flex-col items-center gap-[2px]">
          <span className="h-[16px]" />
          <GemCount
            color="gold"
            n={player.tokens.gold}
            size={17}
            muted={player.tokens.gold === 0}
          />
        </div>
      </div>
      <div className="mt-1 flex items-center gap-2 text-[11px] text-[#8C7E6F] font-semibold">
        <span className="inline-flex items-center gap-0.5">
          <Bookmark className="w-3.5 h-3.5" />
          {player.reserved.length}
        </span>
        <span className="inline-flex items-center gap-0.5">
          <Crown className="w-3.5 h-3.5" />
          {player.patrons.length}
        </span>
        <span className="ml-auto tabular-nums">
          {tokenTotal(player.tokens)}/{TOKEN_LIMIT}
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main view                                                           */
/* ------------------------------------------------------------------ */

export function GemsGameView({
  room,
  state,
  mySeatIndex,
  onAction,
  onEmote,
}: GemsGameViewProps) {
  const [selection, setSelection] = useState<GemColor[]>([]);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [busy, setBusy] = useState(false);
  const [marketRef, marketW] = useWidth<HTMLDivElement>();
  const [viewH, setViewH] = useState(() =>
    typeof window !== "undefined" ? window.innerHeight : 800,
  );
  useEffect(() => {
    const onResize = () => setViewH(window.innerHeight);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const current = state.players[state.currentTurnIdx];
  const me = state.players.find((p) => p.seatIndex === mySeatIndex) ?? null;
  const isMyTurn = Boolean(
    me &&
    current &&
    current.seatIndex === me.seatIndex &&
    state.phase !== "finished",
  );
  const others = me
    ? state.players.filter((p) => p.seatIndex !== me.seatIndex)
    : state.players;

  const legal = useMemo(
    () =>
      isMyTurn && mySeatIndex !== null
        ? gemsEngine.getLegalActions(state, mySeatIndex)
        : [],
    [isMyTurn, mySeatIndex, state],
  );
  const canTake =
    selection.length > 0 &&
    legal.some((a) => a.type === "take" && sameMultiset(a.colors, selection));
  const onlyPass = legal.length === 1 && legal[0].type === "pass";

  // Reset the selection whenever the turn moves on
  useEffect(() => {
    setSelection([]);
    setSheet(null);
  }, [state.turnCount, state.phase]);

  // Feedback for the latest move: sounds + pulses + dealt cards
  const lastSeq = useRef(state.lastMove?.seq ?? 0);
  const [patronFlash, setPatronFlash] = useState<string | null>(null);
  useEffect(() => {
    const lm = state.lastMove;
    if (!lm || lm.seq === lastSeq.current) return;
    lastSeq.current = lm.seq;
    if (lm.kind === "build") sound.playFlight();
    else if (lm.kind === "reserve") sound.playDiceHit();
    else if (lm.kind === "take" || lm.kind === "discard") sound.playStep();
    if (lm.patronId) {
      setPatronFlash(lm.patronId);
      sound.playWin();
      const id = setTimeout(() => setPatronFlash(null), 1800);
      return () => clearTimeout(id);
    }
  }, [state.lastMove]);

  const seenCards = useRef<Set<string> | null>(null);
  const currentIds = TIERS_TOP_DOWN.flatMap((t) =>
    state.market[t].map((c) => c?.id ?? ""),
  );
  const firstRender = seenCards.current === null;
  if (firstRender) seenCards.current = new Set(currentIds);
  const freshCards = new Set(
    currentIds.filter((id) => id && !seenCards.current!.has(id)),
  );
  useEffect(() => {
    for (const id of currentIds) seenCards.current!.add(id);
  });

  const lm = state.lastMove;
  const pulseFor = (seat: number) =>
    lm && lm.seatIndex === seat ? `p${lm.seq}` : undefined;
  const bankPulse = (c: TokenColor) =>
    lm &&
    (lm.kind === "take" || lm.kind === "discard" || lm.kind === "build") &&
    lm.colors?.includes(c)
      ? `b${lm.seq}`
      : undefined;

  const act = async (action: GemsAction) => {
    if (busy) return;
    setBusy(true);
    try {
      await onAction(action);
      setSelection([]);
      setSheet(null);
    } catch {
      // toast shown by the room page
    } finally {
      setBusy(false);
    }
  };

  const tapBank = (c: TokenColor) => {
    if (!isMyTurn || state.phase !== "action") return;
    if (c === "gold") return;
    setSelection((cur) => {
      if (cur.includes(c)) {
        if (cur.length === 1 && state.bank[c] >= 4) return [c, c];
        const idx = cur.lastIndexOf(c);
        return cur.filter((_, i) => i !== idx);
      }
      if (cur.length === 2 && cur[0] === cur[1]) return [c];
      if (cur.length >= 3 || state.bank[c] <= 0) return cur;
      return [...cur, c];
    });
  };

  // Sizing.
  // Cards also shrink on short screens so the whole game fits without scrolling:
  // table ≈ patron row + 3 card rows + ~84px; everything else outside the table ≈ OUTSIDE
  // plus my reserved-cards row, which takes whatever height is left (within limits).
  // Five equal columns: the deck pile is a card like the others.
  const GAP = 4;
  const DECK_RATIO = 1;
  // Short screens (iPhone SE etc.): reserved cards sit beside my tokens instead of in their own row
  const { ref: rootRef, width, layout, wide, short, wideH } = useGameLayout<HTMLDivElement>();
  const finePointer = useFinePointer();
  const compact = wide ? short : viewH < 760;
  const OUTSIDE = compact ? 300 : 328;
  const patronW = marketW > 0 ? Math.floor((marketW - 4 * GAP) / 5) : 60;
  const patronH = patronW + 24;
  const widthBased =
    marketW > 0 ? Math.floor((marketW - 4 * GAP) / (4 + DECK_RATIO)) : 64;
  const cardsBudget = viewH - OUTSIDE - patronH - 84; // 3 card rows + my reserved row
  const MIN_RES_W = compact ? 0 : 44;
  const heightBased = Math.floor(
    (cardsBudget - MIN_RES_W * CARD_RATIO) / (3 * CARD_RATIO),
  );
  // Wide screens: side panel (me + actions) beside the table; desktops add a column for the opponents.
  const SIDE_W = 320;
  const OPP_W = 280;
  const tableW = width - SIDE_W - 12 - (layout === "wide3" ? OPP_W + 12 : 0);
  const cardW = wide
    ? Math.max(
        46,
        Math.min(
          170,
          Math.floor((tableW - 16 - 4 * GAP) / 5),
          Math.floor((wideH - 140) / (3 * CARD_RATIO + 1)),
        ),
      )
    : Math.max(46, Math.min(widthBased, heightBased));
  const deckW = Math.round(cardW * DECK_RATIO);
  const cardH = Math.round(cardW * CARD_RATIO);
  const reservedW = wide && !short
    ? 76
    : compact
    ? 34
    : Math.max(
        MIN_RES_W,
        Math.min(cardW, 76, Math.floor((cardsBudget - 3 * cardH) / CARD_RATIO)),
      );
  // Patrons span exactly the same width as a market row (deck + 4 cards), so edges line up
  const patronCardW = wide ? cardW : Math.min(patronW, Math.floor((deckW + 4 * cardW) / 5));
  const marketCardStatus = (card: GemCard) =>
    me && paymentFor(me, card).affordable
      ? ("affordable" as const)
      : ("none" as const);

  const discardNeeded = me ? tokenTotal(me.tokens) - TOKEN_LIMIT : 0;
  const myDiscardTurn = isMyTurn && state.phase === "discard";
  const latestLog = state.logs[state.logs.length - 1];
  const flashPatron = patronFlash
    ? state.players.flatMap((p) => p.patrons).find((p) => p.id === patronFlash)
    : null;

  /* Keyboard: Enter/Space takes the picked gems (or passes), Esc closes or clears. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e)) return;
      if (e.key === "Escape") {
        if (sheet) setSheet(null);
        else setSelection([]);
        return;
      }
      const primary = e.key === " " || e.key === "Enter";
      if (!primary || sheet || busy || isOnButton(e)) return;
      if (!isMyTurn || state.phase !== "action") return;
      if (onlyPass) {
        e.preventDefault();
        void act({ type: "pass" });
      } else if (selection.length > 0 && canTake) {
        e.preventDefault();
        void act({ type: "take", colors: selection });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const reservedSlots = me && (
    <div className={`flex ${compact ? "gap-1" : "gap-1.5"}`}>
      {[0, 1, 2].map((i) => {
        const r = me.reserved[i];
        if (!r) {
          return (
            <div
              key={i}
              style={{
                width: reservedW,
                height: Math.round(reservedW * CARD_RATIO),
              }}
              className="rounded-[6px] border border-dashed border-[#D8CEBE]"
            />
          );
        }
        if (isHiddenCard(r))
          return <CardBack key={r.id} tier={r.tier} width={reservedW} />;
        return (
          <button
            key={r.id}
            type="button"
            onClick={() =>
              setSheet({ kind: "card", card: r, source: "reserve" })
            }
            className="active:scale-95 transition"
          >
            <CardFace
              card={r}
              width={reservedW}
              status={
                isMyTurn && paymentFor(me, r).affordable ? "affordable" : "none"
              }
            />
          </button>
        );
      })}
    </div>
  );

  const opponentsEl = (
    <div className={wide ? (layout === "wide3" ? "flex flex-col gap-3 pt-2" : "grid grid-cols-2 gap-x-2 gap-y-3 pt-2") : "flex justify-start gap-1.5"}>
      {others.map((p) => (
        <div
          key={p.seatIndex}
          className="shrink-0"
          style={{
            width: wide
              ? undefined
              : others.length >= 4
                ? "calc((100% - 18px) / 4)"
                : "calc((100% - 12px) / 3)",
          }}
        >
          <OpponentCard
            player={p}
            isTurn={
              state.phase !== "finished" && current?.seatIndex === p.seatIndex
            }
            pulse={pulseFor(p.seatIndex)}
          />
        </div>
      ))}
    </div>
  );
  const tableEl = (
    <div className={`gems-table rounded-[18px] px-1 py-1.5 flex flex-col gap-1.5 ${wide ? "min-h-full justify-center px-2 py-3 gap-3" : ""}`}>
      <div className="flex justify-center-safe gap-[4px] overflow-x-auto no-scrollbar">
        {state.patrons.map((p) => (
          <PatronTile key={p.id} patron={p} width={patronCardW} />
        ))}
        {state.patrons.length === 0 && (
          <span className="text-[11px] text-white/80 py-2">贵客都已登门</span>
        )}
      </div>

      <div ref={marketRef} className={`flex flex-col ${wide ? "gap-2" : "gap-1.5"}`}>
        {TIERS_TOP_DOWN.map((tier) => (
          <div key={tier} className="flex justify-center gap-[4px]">
            <button
              type="button"
              onClick={() =>
                isMyTurn &&
                state.phase === "action" &&
                state.deckCounts[tier] > 0 &&
                setSheet({ kind: "deck", tier })
              }
              className="shrink-0 active:scale-95 transition"
              aria-label={`${tier} 星牌堆`}
            >
              {state.deckCounts[tier] > 0 ? (
                <CardBack
                  tier={tier}
                  width={deckW}
                  height={cardH}
                  count={state.deckCounts[tier]}
                />
              ) : (
                <div
                  style={{ width: deckW, height: cardH }}
                  className="rounded-[6px] border border-dashed border-white/30"
                />
              )}
            </button>
            {state.market[tier].map((card, i) =>
              card ? (
                <button
                  key={`${tier}-${i}`}
                  type="button"
                  onClick={() =>
                    setSheet({ kind: "card", card, source: "market" })
                  }
                  className="shrink-0 active:scale-95 transition"
                >
                  <CardFace
                    card={card}
                    width={cardW}
                    status={isMyTurn ? marketCardStatus(card) : "none"}
                    selected={
                      sheet?.kind === "card" && sheet.card.id === card.id
                    }
                    dealKey={freshCards.has(card.id) ? card.id : undefined}
                  />
                </button>
              ) : (
                <div
                  key={`${tier}-${i}`}
                  style={{ width: cardW, height: cardW * CARD_RATIO }}
                  className="rounded-[6px] border border-dashed border-white/25"
                />
              ),
            )}
          </div>
        ))}
      </div>

      <div className={`flex items-center px-1 pt-0.5 ${wide ? "justify-center gap-4" : "justify-between"}`}>
        {TOKEN_COLORS.map((c) => {
          const selectedCount =
            c === "gold" ? 0 : selection.filter((x) => x === c).length;
          return (
            <button
              key={c}
              type="button"
              data-coach={isMyTurn&&state.phase==="action"&&c!=="gold"&&state.bank[c]>0&&legal.some(a=>a.type==='take'&&a.colors.includes(c))||undefined}
              data-coach-reason={c==="gold"?"黄金不能直接拿。先保留一张牌，有库存时就能获得黄金。":state.bank[c]===0?"供应区暂时没有这种宝石。":undefined}
              onClick={() => tapBank(c)}
              className={`relative rounded-full transition ${selectedCount ? "-translate-y-1" : ""} ${
                isMyTurn && state.phase === "action" && c !== "gold"
                  ? "active:scale-90"
                  : "cursor-default"
              }`}
              aria-label={`${GEM_META[c].name} 剩 ${state.bank[c]}`}
            >
              <TokenChip
                color={c}
                count={state.bank[c]}
                size={wide && !short ? 52 : compact ? 38 : 44}
                outlined
                dim={state.bank[c] === 0}
                selected={selectedCount}
                pulseKey={bankPulse(c)}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
  const meEl = (
    me && (
      <div
        className={`rounded-xl bg-[#FBF8F2] border px-2 py-1.5 flex flex-col gap-1.5 ${
          isMyTurn ? "border-[#2C241D]" : "border-transparent"
        }`}
      >
        <div className="flex items-center gap-2">
          <div className="flex flex-col items-center shrink-0 w-11">
            <span className="text-[26px] font-black text-[#2C241D] leading-none tabular-nums">
              {me.points}
            </span>
            <span className="text-[10px] text-[#8C7E6F] font-semibold">
              分
            </span>
            <span className="text-[10px] text-[#8C7E6F] inline-flex items-center gap-0.5">
              <Crown className="w-3 h-3" />
              {me.patrons.length}
            </span>
          </div>
          <div
            key={pulseFor(me.seatIndex)}
            className={`flex-1 flex justify-between ${pulseFor(me.seatIndex) ? "animate-token-pop" : ""}`}
          >
            {TOKEN_COLORS.map((c) => {
              const bonus = c === "gold" ? null : bonusesOf(me)[c];
              const clickable = myDiscardTurn && me.tokens[c] > 0;
              return (
                <button
                  key={c}
                  type="button"
                  disabled={!clickable || busy}
                  onClick={() =>
                    clickable && void act({ type: "discard", color: c })
                  }
                  className={`flex flex-col items-center gap-1 ${clickable ? "animate-pulse" : ""}`}
                >
                  {bonus !== null ? (
                    <BonusPip
                      color={c as GemColor}
                      n={bonus}
                      size={compact ? 16 : 20}
                    />
                  ) : (
                    <span
                      className={`${compact ? "h-4 leading-4" : "h-5 leading-5"} text-[10px] text-[#8C7E6F]`}
                    >
                      万能
                    </span>
                  )}
                  <TokenChip
                    color={c}
                    count={me.tokens[c]}
                    size={compact ? 28 : 36}
                    dim={me.tokens[c] === 0}
                  />
                </button>
              );
            })}
          </div>
          {compact && reservedSlots}
        </div>

        {!compact && (
          <div className="flex items-center gap-2 border-t border-[#EDE5D8] pt-1.5">
            <div className="shrink-0 w-11 flex flex-col items-center text-[#8C7E6F]">
              <Bookmark className="w-4 h-4" />
              <span className="text-[10px] font-semibold leading-4">
                预留
              </span>
              <span className="text-[10px] tabular-nums leading-3">
                {me.reserved.length}/3
              </span>
            </div>
            {reservedSlots}
            {me.reserved.length === 0 && (
              <span className="flex-1 min-w-0 text-[11px] leading-4 text-[#A89A8A]">
                点卡牌或牌堆可预留，同时得 1 枚<InlineGem color="gold" size={13} />
              </span>
            )}
          </div>
        )}
      </div>
    )
  );
  const barEl = (
    <div className={wide ? "pb-2" : "sticky bottom-0 z-30 mt-auto pt-2 safe-bottom"}>
      <div className="game-bar flex items-center gap-2 pl-3 pr-1.5 py-1.5">
        <div className="flex-1 min-w-0">
          {latestLog && (
            <div
              key={latestLog.id}
              className="animate-log-in text-xs font-semibold text-[#2C241D] truncate leading-5"
            >
              <GemText text={latestLog.text} names={state.players.map((p) => ({ name: p.nickname }))} />
            </div>
          )}
          <div className="text-[11px] leading-4 text-[#8C7E6F] whitespace-nowrap overflow-hidden text-ellipsis">
            {state.phase === "finished" ? (
              "对局已结束"
            ) : myDiscardTurn ? (
              <span className="font-bold text-[#B45309]">
                宝石超过 {TOKEN_LIMIT} 枚 · 点自己的宝石归还 {discardNeeded}{" "}
                枚
              </span>
            ) : isMyTurn ? (
              selection.length ? (
                <span className="font-bold text-[#137556]">
                  已选 {selection.map((c, i) => <InlineGem key={i} color={c} size={14} />)}
                </span>
              ) : (
                <span className="font-bold text-[#137556]">
                  轮到你：拿宝石，或点卡牌购入 / 预留
                </span>
              )
            ) : (
              `${current?.nickname ?? ""} 思考中…`
            )}
            {state.finalRound && state.phase !== "finished" && (
              <span className="ml-1 text-[#B45309] font-bold">
                · 最后一轮
              </span>
            )}
          </div>
        </div>

        {isMyTurn && state.phase === "action" && selection.length > 0 && (
          <button
            type="button"
            onClick={() => setSelection([])}
            className="shrink-0 w-8 h-8 rounded-full bg-[#F3EDE2] text-[#786B5D] flex items-center justify-center"
            aria-label="清空选择"
          >
            <X className="w-4 h-4" />
          </button>
        )}
        {isMyTurn &&
          state.phase === "action" &&
          (selection.length > 0 || onlyPass) && (
            <button
              type="button"
              data-coach={canTake||onlyPass||undefined}
              data-coach-reason={!canTake&&!onlyPass?'通常选三种不同颜色；同色拿两颗时，原库存至少要有四颗。':undefined}
              disabled={busy || (!canTake && !onlyPass)}
              onClick={() =>
                void act(
                  onlyPass
                    ? { type: "pass" }
                    : { type: "take", colors: selection },
                )
              }
              className="shrink-0 flex items-center gap-1.5 rounded-2xl px-4 h-11 text-white text-sm font-bold active:scale-[0.96] transition disabled:opacity-40 fx-ripple"
              style={{ background: "#2C241D" }}
            >
              <Gem className="w-4 h-4" />
              <span>{onlyPass ? "跳过" : "拿取"}</span>
              {finePointer && (
                <kbd className="ml-0.5 rounded-[5px] bg-white/20 px-1 font-sans text-[10px] leading-[16px]">回车</kbd>
              )}
            </button>
          )}
        <EmoteButton onSend={onEmote} />
      </div>
    </div>
  );

  return (
    <div
      ref={rootRef}
      className={wide ? "grid gap-3 min-h-0" : "flex-1 flex flex-col gap-1.5 min-h-0"}
      style={
        wide
          ? {
              height: wideH,
              gridTemplateColumns:
                layout === "wide3"
                  ? `${SIDE_W}px minmax(0, 1fr) ${OPP_W}px`
                  : `${SIDE_W}px minmax(0, 1fr)`,
            }
          : undefined
      }
    >
      {wide ? (
        <>
          {/* Side panel: (opponents on tablets), my gems and reserved cards, actions */}
          <div className="min-h-0 overflow-y-auto flex flex-col gap-2.5 pt-2 px-0.5 [&>*]:shrink-0">
            {layout === "wide2" && opponentsEl}
            {meEl}
            {finePointer && !short && (
              <p className="px-1 text-[11px] text-[#FFF3DD]/90 drop-shadow">
                键盘：回车 拿取宝石，Esc 清空选择 / 关闭弹窗
              </p>
            )}
            <div className="sticky bottom-0 z-10 mt-auto">{barEl}</div>
          </div>
          <div className="min-h-0 overflow-y-auto">{tableEl}</div>
          {layout === "wide3" && (
            <div className="min-h-0 overflow-y-auto px-0.5 pt-1">{opponentsEl}</div>
          )}
        </>
      ) : (
        <>
          {/* Opponents */}
          {opponentsEl}
          {/* Table: patrons + market */}
          {tableEl}
          {/* Me */}
          {meEl}
          {/* Bottom bar */}
          {barEl}
        </>
      )}

      {/* Card / deck sheet */}
      {sheet && (
        <CardSheet
          sheet={sheet}
          me={me}
          legal={legal}
          busy={busy}
          onClose={() => setSheet(null)}
          onAction={(a) => void act(a)}
        />
      )}

      {/* Patron visit */}
      {flashPatron && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center">
          <div className="animate-turn-banner flex flex-col items-center gap-2 rounded-2xl bg-[#FBF8F2] px-6 py-4 shadow-lg">
            <img
              src={`/assets/gems/patron-${flashPatron.portrait}.jpg`}
              alt=""
              className="w-24 h-24 rounded-lg object-cover"
            />
            <span className="text-base font-bold text-[#2C241D]">
              {flashPatron.name} 登门
            </span>
            <span className="text-xs text-[#786B5D]">
              “{flashPatron.quote}” · +{flashPatron.points} 分
            </span>
          </div>
        </div>
      )}

      <span className="hidden">{room.code}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Bottom sheet for a card or a deck                                   */
/* ------------------------------------------------------------------ */

function CardSheet({
  sheet,
  me,
  legal,
  busy,
  onClose,
  onAction,
}: {
  sheet: NonNullable<Sheet>;
  me: GemsPlayerState | null;
  legal: GemsAction[];
  busy: boolean;
  onClose: () => void;
  onAction: (a: GemsAction) => void;
}) {
  const canBuild =
    sheet.kind === "card" &&
    legal.some((a) => a.type === "build" && a.cardId === sheet.card.id);
  const canReserve =
    sheet.kind === "card"
      ? sheet.source === "market" &&
        legal.some((a) => a.type === "reserve" && a.cardId === sheet.card.id)
      : legal.some((a) => a.type === "reserveDeck" && a.tier === sheet.tier);
  const payment =
    sheet.kind === "card" && me ? paymentFor(me, sheet.card) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-[2px] md:items-center md:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-3xl md:rounded-3xl bg-[#FFFDF9] p-4 pb-5 safe-bottom shadow-2xl animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex gap-4">
          {sheet.kind === "card" ? (
            <CardFace card={sheet.card} width={104} />
          ) : (
            <CardBack tier={sheet.tier} width={104} />
          )}
          <div className="flex-1 min-w-0 flex flex-col gap-1.5">
            {sheet.kind === "card" ? (
              <>
                <p className="text-base font-bold text-[#2C241D]">
                  {sceneOf(sheet.card).name}
                </p>
                <p className="text-xs text-[#786B5D]">
                  {TIER_NAMES[sheet.card.tier]} ·{" "}
                  {sheet.card.points ? `${sheet.card.points} 分` : "不计分"} ·
                  购入后每次少付 1 枚<InlineGem color={sheet.card.bonus} size={14} />
                </p>
                {payment && me && sheet.kind === "card" && (
                  <div className="mt-1 rounded-xl bg-[#F7F3EC] px-2.5 py-2">
                    {payment.affordable ? (
                      <>
                        <p className="text-[11px] font-semibold text-[#574C41] mb-1">
                          购入需支付
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {TOKEN_COLORS.filter((c) => payment.pay[c] > 0).map(
                            (c) => (
                              <span
                                key={c}
                                className="inline-flex items-center gap-0.5 text-xs font-bold text-[#2C241D]"
                              >
                                <GemIcon color={c} size={16} />×{payment.pay[c]}
                              </span>
                            ),
                          )}
                          {TOKEN_COLORS.every((c) => payment.pay[c] === 0) && (
                            <span className="text-xs font-bold text-[#137556]">
                              免费（已有卡牌抵扣）
                            </span>
                          )}
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="text-[11px] font-semibold text-[#574C41] mb-1">
                          扣除卡牌折扣后需要
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          {GEM_COLORS.map((c) => {
                            const need = Math.max(
                              0,
                              (sheet.card.cost[c] ?? 0) - bonusesOf(me)[c],
                            );
                            if (!need) return null;
                            const lack = Math.max(0, need - me.tokens[c]);
                            return (
                              <span
                                key={c}
                                className="inline-flex items-center gap-0.5 text-xs font-bold text-[#2C241D]"
                              >
                                <GemIcon color={c} size={16} />×{need}
                                {lack > 0 && (
                                  <span className="text-[10px] text-[#B45309]">
                                    （缺 {lack}）
                                  </span>
                                )}
                              </span>
                            );
                          })}
                        </div>
                        <p className="mt-1 text-[11px] font-semibold text-[#B45309]">
                          共缺 {payment.goldNeeded} 枚
                          {me.tokens.gold > 0 && (
                            <>
                              ，<InlineGem color="gold" size={13} />可抵 {me.tokens.gold} 枚
                            </>
                          )}
                          ，暂时买不起
                        </p>
                      </>
                    )}
                  </div>
                )}
              </>
            ) : (
              <>
                <p className="text-base font-bold text-[#2C241D]">
                  {TIER_NAMES[sheet.tier]} 牌堆
                </p>
                <p className="text-xs text-[#786B5D]">
                  暗中预留最上面一张，别人看不到是什么卡。
                </p>
              </>
            )}
          </div>
        </div>

        <div className="mt-4 flex gap-2">
          {sheet.kind === "card" && (
            <button
              type="button"
              disabled={!canBuild || busy}
              onClick={() => onAction({ type: "build", cardId: sheet.card.id })}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-2xl h-12 text-white font-bold disabled:opacity-35 active:scale-[0.97] transition fx-ripple press-soft"
              style={{ background: "#2C241D" }}
            >
              购入
            </button>
          )}
          {(sheet.kind === "deck" || sheet.source === "market") && (
            <button
              type="button"
              disabled={!canReserve || busy}
              onClick={() =>
                onAction(
                  sheet.kind === "card"
                    ? { type: "reserve", cardId: sheet.card.id }
                    : { type: "reserveDeck", tier: sheet.tier },
                )
              }
              className="flex-1 flex items-center justify-center gap-1.5 fx-ripple press-soft rounded-2xl h-12 font-bold border border-[#E9BE2A] text-[#7E5F06] bg-transparent disabled:opacity-35 active:scale-[0.97] transition"
            >
              <Bookmark className="w-4 h-4" />
              预留 +1<InlineGem color="gold" size={18} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="w-12 h-12 shrink-0 rounded-2xl bg-[#F3EDE2] text-[#786B5D] flex items-center justify-center"
            aria-label="关闭"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        {!legal.length && (
          <p className="mt-2 text-center text-[11px] text-[#8C7E6F]">
            还没轮到你
          </p>
        )}
      </div>
    </div>
  );
}
