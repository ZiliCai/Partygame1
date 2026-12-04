import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Hand, Sparkles, X } from 'lucide-react';
import {
  MAX_HP,
  SPELLS,
  SPELL_IDS,
  spellCopies,
  type CastResult,
  type RoomState,
  type RoundSummary,
  type SpellId,
  type TalismanAction,
  type TalismanPlayerState,
  type TalismanState,
} from '@partygame/shared';
import { sound } from '../../lib/sound';
import { isOnButton, isTypingTarget, useFinePointer, useGameLayout } from '../../lib/gameLayout';
import { AvatarBadge } from '../AvatarBadge';
import { EmoteButton } from '../EmoteBar';
import { CastButton, CopyLegend, EmptySlot, HpPips, SPELL_STYLE, SpellBack, SpellTile, preloadTalismanArt, type SpellCounts } from './TalismanPieces';
import { MarkedLog } from '../LogText';
import { RuleText, type RuleTerm } from '../RuleText';

interface TalismanGameViewProps {
  room: RoomState;
  state: TalismanState;
  mySeatIndex: number | null;
  onAction: (action: TalismanAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Who a talisman hits, as player indices (mirrors the engine). */
function targetIdx(n: number, caster: number, spell: SpellId): number[] {
  const others = Array.from({ length: n }, (_, i) => i).filter((i) => i !== caster);
  const prev = (caster - 1 + n) % n;
  const next = (caster + 1) % n;
  if (spell === 1 || spell === 2) return others;
  if (spell === 5) return [...new Set([prev, next])];
  if (spell === 6) return [prev];
  if (spell === 7) return [next];
  return [];
}

/** Words in spell / rule text that get an icon or a colour (RuleText). */
const TALISMAN_TERMS: readonly RuleTerm[] = [
  {
    match: '元气',
    icon: <span style={{ borderRadius: '50%', background: '#F2A65A', boxShadow: 'inset 0 -1.5px 0 rgba(0,0,0,0.15)' }} />,
    bg: '#fdebdc',
    fg: '#9a4a12',
  },
  { match: ['上家', '下家'], bg: '#e8e0f3', fg: '#4c2f7a' },
  { match: ['符架', '符库', '秘密符', '废符堆', '移出区'], bg: '#efe6d6', fg: '#5a4630' },
  { match: /\d+\s?分/, bg: '#fdf1d2', fg: '#7a4b06' },
];
const TalText = ({ text }: { text: string }) => <RuleText text={text} terms={TALISMAN_TERMS} />;

function effectText(spell: SpellId, names: string[]): string {
  switch (spell) {
    case 1:
      return '其他每人扣 1–3（掷签）';
    case 2:
      return '其他每人 −1，你 +1';
    case 3:
      return '你回 2 元气';
    case 4:
      return '偷看自己架上一张符';
    case 8:
      return '你回 1 元气';
    default:
      return `${names.join('、')} −1`;
  }
}

/* ------------------------------------------------------------------ */
/* Main view                                                           */
/* ------------------------------------------------------------------ */

export function TalismanGameView({ room, state, mySeatIndex, onAction, onEmote }: TalismanGameViewProps) {
  const { ref: rootRef, width, layout, wide, wideH } = useGameLayout<HTMLDivElement>();
  const finePointer = useFinePointer();
  useEffect(() => preloadTalismanArt(), []);

  /* Reveal pacing: hold the old board for a beat after each call, so everyone who can see
     the caster's rack gets their moment before the result lands. */
  const [shown, setShown] = useState(state);
  const shownRef = useRef(state);
  const [chant, setChant] = useState<CastResult | null>(null);
  const [result, setResult] = useState<CastResult | null>(null);
  const queue = useRef<TalismanState[]>([]);
  const running = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    // Strict mode mounts twice in development: re-arm on every mount.
    alive.current = true;
    return () => {
      alive.current = false;
      running.current = false;
    };
  }, []);
  useEffect(() => {
    queue.current.push(state);
    if (running.current) return;
    running.current = true;
    void (async () => {
      while (queue.current.length && alive.current) {
        const next = queue.current.shift()!;
        const prev = shownRef.current;
        const cast = next.lastCast;
        if (cast && cast.seq !== prev.lastCast?.seq) {
          setChant(cast);
          sound.playStep();
          const quick = cast.spell >= 5 && prev.turnCasts >= 2;
          await wait(quick ? 450 : 950);
          if (!alive.current) break;
          setChant(null);
          shownRef.current = next;
          setShown(next);
          setResult(cast);
          if (!cast.success) sound.playDiceHit();
          else if (Object.entries(cast.deltas).some(([s, d]) => Number(s) !== cast.seatIndex && d < 0)) sound.playCapture();
          else sound.playFlight();
          await wait(250);
        } else {
          shownRef.current = next;
          setShown(next);
        }
      }
      running.current = false;
    })();
  }, [state]);
  useEffect(() => {
    if (!result) return;
    const id = setTimeout(() => setResult(null), 1600);
    return () => clearTimeout(id);
  }, [result]);

  /* Round summary when a round ends. */
  const [summary, setSummary] = useState<RoundSummary | null>(null);
  const seenRound = useRef(state.lastRound?.seq ?? 0);
  useEffect(() => {
    const lr = shown.lastRound;
    if (!lr || lr.seq === seenRound.current) return;
    seenRound.current = lr.seq;
    setSummary(lr);
    if (lr.finisher === mySeatIndex || shown.phase === 'finished') sound.playWin();
    else sound.playFinalRound();
  }, [shown.lastRound, shown.phase, mySeatIndex]);
  useEffect(() => {
    if (!summary || shown.phase === 'finished') return;
    const id = setTimeout(() => setSummary(null), 6500);
    return () => clearTimeout(id);
  }, [summary, shown.phase]);

  const n = shown.players.length;
  const meIdx = shown.players.findIndex((p) => p.seatIndex === mySeatIndex);
  const me = meIdx >= 0 ? shown.players[meIdx] : null;
  const current = shown.players[shown.currentTurnIdx];
  const [busy, setBusy] = useState(false);
  const isMyTurn = Boolean(me && current && current.seatIndex === me.seatIndex && shown.phase === 'cast' && !chant && state.turnCount === shown.turnCount);
  const [selected, setSelected] = useState<SpellId | null>(null);
  const [hoverSpell, setHoverSpell] = useState<SpellId | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  useEffect(() => setSelected(null), [shown.turnCount, shown.turnCasts]);

  /* Seats from my point of view: the player after me first. */
  const ring = useMemo(() => {
    if (meIdx < 0) return shown.players.map((_, i) => i);
    return Array.from({ length: n - 1 }, (_, k) => (meIdx + 1 + k) % n);
  }, [meIdx, n, shown.players]);
  const relation = (i: number): string | null => {
    if (meIdx < 0) return null;
    if (n === 2) return '对手';
    if (i === (meIdx - 1 + n) % n) return '上家';
    if (i === (meIdx + 1) % n) return '下家';
    return '对家';
  };

  /* Counting helper, per talisman: used up / on other racks / peeked on mine / not seen anywhere. */
  const counts = useMemo(() => {
    const out = {} as Record<SpellId, SpellCounts>;
    for (const id of SPELL_IDS) {
      const used = shown.removed.filter((x) => x === id).length + shown.discard.filter((x) => x === id).length;
      let others = 0;
      let mine = 0;
      shown.players.forEach((p, i) => {
        for (const s of p.rack) {
          if (!s || s.spell !== id) continue;
          if (i !== meIdx) others += 1;
          else if (s.known) mine += 1;
        }
      });
      out[id] = { used, others, mine, unknown: Math.max(0, spellCopies(id) - used - others - mine) };
    }
    return out;
  }, [shown, meIdx]);
  const ruledOut = (id: SpellId) => {
    if (!me) return false;
    const slots = me.rack.filter(Boolean);
    return slots.length > 0 && slots.every((s) => (s!.known ? s!.spell !== id : s!.ruled.includes(id)));
  };

  const act = async (action: TalismanAction) => {
    if (busy || !isMyTurn) return;
    setBusy(true);
    try {
      await onAction(action);
    } finally {
      setBusy(false);
      setSelected(null);
    }
  };
  const castSelected = () => selected && void act({ type: 'cast', spell: selected });
  const canStop = isMyTurn && shown.turnCasts > 0;

  /* Keyboard: 1–8 pick, Enter/Space call it, S or Backspace stops. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e) || !isMyTurn) return;
      const num = Number(e.key);
      if (num >= 1 && num <= 8) {
        if (num >= shown.minNext) setSelected(num as SpellId);
        return;
      }
      if ((e.key === 'Enter' || e.key === ' ') && !isOnButton(e) && selected) {
        e.preventDefault();
        castSelected();
      } else if ((e.key === 's' || e.key === 'Backspace') && canStop) {
        e.preventDefault();
        void act({ type: 'stop' });
      } else if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  /* Sizes. */
  const SIDE_W = 380;
  const mainW = wide ? width - SIDE_W - 12 : width;
  const oppTile = Math.round(Math.max(30, Math.min(wide ? 64 : 46, (mainW - (wide ? 190 : 128) - 4 * 4) / 5)));
  const myTile = Math.round(Math.max(40, Math.min(58, ((wide ? SIDE_W : width) - 40 - 4 * 8) / 5)));
  const highlight = chant?.spell ?? hoverSpell ?? selected;
  const previewTargets = selected && meIdx >= 0 ? targetIdx(n, meIdx, selected) : [];
  const latestLog = shown.logs[shown.logs.length - 1];

  const statusText =
    shown.phase === 'finished'
      ? '对局已结束'
      : chant
        ? `${shown.players.find((p) => p.seatIndex === chant.seatIndex)?.nickname ?? ''} 念 ${chant.spell} ${SPELLS[chant.spell].name}……`
        : isMyTurn
          ? shown.turnCasts > 0
            ? `念中了！可以继续念 ${shown.minNext} 号或更大的，或收手`
            : '轮到你：看看同门的架子，猜一道你有的符'
          : `${current?.nickname ?? ''} 思考中…`;

  /* ---------------- pieces ---------------- */

  const opponentsEl = (
    <section className="talisman-hall rounded-[18px] p-1.5 flex flex-col gap-1.5">
      {ring.map((i) => {
        const p = shown.players[i];
        const isTurn = shown.phase === 'cast' && shown.currentTurnIdx === i;
        const casting = chant?.seatIndex === p.seatIndex;
        const targeted = previewTargets.includes(i);
        const delta = result?.deltas[p.seatIndex];
        const missed = result && !result.success && result.seatIndex === p.seatIndex;
        return (
          <div
            key={p.seatIndex}
            className={`relative flex items-center gap-2 rounded-[14px] px-2 py-1.5 transition ${
              targeted ? 'bg-[#FFE7D6] shadow-[0_0_0_2px_#E4572E]' : isTurn ? 'bg-[#FFF6D8] shadow-[0_0_0_2px_#E9A23B]' : 'bg-[#FFFDF8]/90'
            }`}
          >
            <div className="relative flex w-[104px] shrink-0 flex-col gap-0.5" style={wide ? { width: 168 } : undefined}>
              <div className="flex items-center gap-1 min-w-0">
                <span className={`relative ${isTurn ? 'animate-seat-bob' : ''}`}>
                  <AvatarBadge seat={p.seatIndex} avatarId={p.avatarId} size="sm" className="!w-[24px] !h-[24px] !text-[14px]" />
                  {missed && <span className="absolute -inset-1 animate-talisman-smoke rounded-full" />}
                </span>
                <span className="min-w-0 [overflow-wrap:anywhere] text-[12px] font-bold leading-tight text-[#2C241D]">{p.nickname}</span>
              </div>
              <div className="flex items-center gap-1">
                <HpPips hp={p.hp} size={wide ? 9 : 7} />
                <span className="ml-auto text-[11px] font-black text-[#7A4B00] tabular-nums">{p.score} 分</span>
              </div>
              <div className="flex items-center gap-1 text-[10px] font-bold">
                {relation(i) && <span className="rounded-full bg-[#2C241D]/80 px-1.5 leading-[15px] text-white">{relation(i)}</span>}
                {isTurn && <span className="rounded-full bg-[#C2410C] px-1.5 leading-[15px] text-white">{casting ? '念符中' : '行动中'}</span>}
              </div>
              {delta ? (
                <span
                  key={`d${result!.seq}`}
                  className={`pointer-events-none absolute left-8 -top-2 z-10 animate-coin-float rounded-full px-1.5 text-[12px] font-black leading-[18px] shadow ${
                    delta > 0 ? 'bg-[#E8F5DA] text-[#3F7A1F]' : 'bg-[#FBE0E3] text-[#9B1C2C]'
                  }`}
                >
                  {delta > 0 ? `+${delta}` : delta}
                </span>
              ) : null}
            </div>
            <div className="flex flex-1 justify-end gap-1">
              {p.rack.map((s, k) =>
                s && s.spell ? (
                  <SpellTile key={s.id} spell={s.spell} width={oppTile} glow={highlight === s.spell && (!chant || casting)} dim={Boolean(chant && casting && chant.spell !== s.spell)} />
                ) : (
                  <EmptySlot key={`e${k}`} width={oppTile} />
                ),
              )}
            </div>
          </div>
        );
      })}
    </section>
  );

  const tableEl = (
    <section className="relative rounded-[16px] bg-[#FFFDF9]/92 border border-[#E7DFD1] px-2.5 py-1.5 text-[11px] text-[#574C41]">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="font-black text-[#2C241D]">第 {shown.round} 小局</span>
        <span>先到 {shown.targetScore} 分</span>
        <span className="inline-flex items-center gap-1">
          符库 <b className="tabular-nums text-[#2C241D]">{shown.deckCount}</b>
        </span>
        <span className="inline-flex items-center gap-1">
          秘密符
          {Array.from({ length: shown.secretCount }, (_, i) => (
            <i key={i} className="block h-[12px] w-[9px] rounded-[2px] bg-gradient-to-b from-[#D9A273] to-[#B9784A]" />
          ))}
        </span>
        <button type="button" onClick={() => setRulesOpen(true)} className="ml-auto inline-flex items-center gap-0.5 font-bold text-[#C2410C]">
          <BookOpen className="w-3.5 h-3.5" />
          符表
        </button>
      </div>
      {(shown.removed.length > 0 || shown.discard.length > 0) && (
        <div className="mt-1 flex flex-col gap-0.5">
          {shown.removed.length > 0 && <PileRow label="开局移出" spells={shown.removed} />}
          <PileRow label="废符堆" spells={shown.discard} />
        </div>
      )}
      {chant && <ChantBanner cast={chant} players={shown.players} />}
      {!chant && result && <ResultBanner cast={result} players={shown.players} />}
    </section>
  );

  const myRackEl = me && (
    <section className={`rounded-[18px] bg-[#FBF4E6] border px-2.5 pt-1.5 pb-2 ${isMyTurn ? 'border-[#C2410C] shadow-[0_0_0_2px_rgba(194,65,12,0.25)]' : 'border-[#E7DFD1]'}`}>
      <div className="flex items-center gap-2 mb-1">
        <span className="relative">
          <AvatarBadge seat={me.seatIndex} avatarId={me.avatarId} size="sm" className="!w-[24px] !h-[24px] !text-[14px]" />
          {result && !result.success && result.seatIndex === me.seatIndex && <span className="absolute -inset-1 animate-talisman-smoke rounded-full" />}
          {result?.deltas[me.seatIndex] ? (
            <span
              key={`md${result.seq}`}
              className={`pointer-events-none absolute left-5 -top-2 z-10 animate-coin-float rounded-full px-1.5 text-[12px] font-black leading-[18px] shadow ${
                result.deltas[me.seatIndex] > 0 ? 'bg-[#E8F5DA] text-[#3F7A1F]' : 'bg-[#FBE0E3] text-[#9B1C2C]'
              }`}
            >
              {result.deltas[me.seatIndex] > 0 ? `+${result.deltas[me.seatIndex]}` : result.deltas[me.seatIndex]}
            </span>
          ) : null}
        </span>
        <span className="text-[12px] font-black text-[#2C241D]">我的符架</span>
        <span className="text-[10px] text-[#8C7E6F]">符面朝外，只有同门看得见</span>
        <span className="ml-auto flex items-center gap-1.5">
          <HpPips hp={me.hp} size={10} />
          <span className="text-[12px] font-black text-[#7A4B00] tabular-nums">{me.score} 分</span>
        </span>
      </div>
      <div className="flex justify-center gap-2">
        {me.rack.map((s, k) => (
          <div key={s?.id ?? `e${k}`} className="flex flex-col items-center gap-0.5">
            {!s ? (
              <EmptySlot width={myTile} />
            ) : s.known && s.spell ? (
              <SpellTile spell={s.spell} width={myTile} badge="照" glow={result?.peekSlot === k && result.seatIndex === me.seatIndex} />
            ) : (
              <SpellBack width={myTile} glow={chant?.seatIndex === me.seatIndex} />
            )}
            <span className="h-[12px] text-[9px] leading-[12px] text-[#8C7E6F] whitespace-nowrap">
              {s && !s.known && s.ruled.length ? `非 ${s.ruled.slice(-3).join('、')}` : ''}
            </span>
          </div>
        ))}
      </div>
    </section>
  );

  const padEl = me && (
    <section className="flex flex-col gap-1">
    {shown.config.helper && <CopyLegend />}
    <div className="grid grid-cols-4 gap-1.5">
      {SPELL_IDS.map((id) => (
        <CastButton
          key={id}
          spell={id}
          disabled={!isMyTurn || busy || id < shown.minNext}
          selected={selected === id}
          counts={shown.config.helper ? counts[id] : null}
          ruledOut={ruledOut(id)}
          onHover={(on) => setHoverSpell(on ? id : null)}
          onClick={() => (selected === id ? castSelected() : setSelected(id))}
        />
      ))}
    </div>
    </section>
  );

  const barEl = (
    <div className={wide ? '' : 'talisman-dock sticky bottom-0 z-30 mt-auto pt-2 safe-bottom'}>
      <div className="game-bar flex flex-col justify-center gap-1.5 px-3 py-2">
        {selected && isMyTurn && (
          <div className="flex items-center gap-2 text-[12px] text-[#574C41]">
            <span className="font-black" style={{ color: SPELL_STYLE[selected].dark }}>
              {selected} {SPELLS[selected].name}
            </span>
            <span className="truncate">{effectText(selected, previewTargets.map((i) => shown.players[i].nickname))}</span>
            <span className="ml-auto shrink-0 text-[10px] text-[#8C7E6F]">念错 −{SPELLS[selected].failLoss}</span>
          </div>
        )}
        <div className="flex items-center gap-2">
          <div className="flex-1 min-w-0">
            {latestLog && (
              <div key={latestLog.id} className="animate-log-in truncate text-xs font-semibold leading-5 text-[#2C241D]">
                <MarkedLog text={latestLog.text} names={shown.players.map((p) => ({ name: p.nickname }))} terms={Object.values(SPELLS).map((x) => x.name)} />
              </div>
            )}
            <div className={`truncate text-[11px] leading-4 ${isMyTurn ? 'font-bold text-[#C2410C]' : 'text-[#8C7E6F]'}`}>{statusText}</div>
          </div>
          {canStop && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void act({ type: 'stop' })}
              className="shrink-0 flex items-center gap-1 rounded-2xl border border-[#2C241D] px-3 h-11 text-sm font-bold text-[#2C241D] fx-ripple disabled:opacity-40"
            >
              <Hand className="w-4 h-4" />
              收手
              {finePointer && <kbd className="ml-0.5 rounded-[5px] bg-black/10 px-1 font-sans text-[10px] leading-[16px]">S</kbd>}
            </button>
          )}
          {isMyTurn && selected && (
            <button
              type="button"
              disabled={busy}
              onClick={castSelected}
              className="shrink-0 flex items-center gap-1 rounded-2xl px-4 h-11 text-white text-sm font-bold fx-ripple disabled:opacity-40"
              style={{ background: SPELL_STYLE[selected].color }}
            >
              <Sparkles className="w-4 h-4" />念！
              {finePointer && <kbd className="ml-0.5 rounded-[5px] bg-white/20 px-1 font-sans text-[10px] leading-[16px]">回车</kbd>}
            </button>
          )}
          <EmoteButton onSend={onEmote} />
        </div>
      </div>
    </div>
  );

  const logsEl = (
    <section className="rounded-[18px] bg-[#FFFDF9]/92 border border-[#E7DFD1] px-3 py-2.5">
      <h3 className="mb-1 text-[12px] font-black text-[#2C241D]">念符记录</h3>
      <ol className="flex flex-col gap-1">
        {[...shown.logs].reverse().slice(0, 12).map((log) => (
          <li key={log.id} className="border-b border-dashed border-[#EDE5D8] pb-1 text-[12px] leading-[17px] text-[#574C41] last:border-0">
            <MarkedLog text={log.text} names={shown.players.map((p) => ({ name: p.nickname }))} terms={Object.values(SPELLS).map((x) => x.name)} />
          </li>
        ))}
      </ol>
      {finePointer && <p className="mt-1.5 text-[11px] text-[#A89A8A]">键盘：1–8 选符，回车念，S 收手，Esc 取消</p>}
    </section>
  );

  return (
    <div
      ref={rootRef}
      className={wide ? 'grid gap-3 min-h-0' : 'flex-1 flex flex-col gap-1.5 min-h-0'}
      style={wide ? { height: wideH, gridTemplateColumns: `${SIDE_W}px minmax(0, 1fr)` } : undefined}
    >
      {wide ? (
        <>
          <div className="min-h-0 overflow-y-auto flex flex-col gap-2 pt-1 px-0.5 [&>*]:shrink-0">
            {myRackEl}
            {padEl}
            <div className="sticky bottom-0 z-10 mt-auto">{barEl}</div>
          </div>
          <div className="min-h-0 overflow-y-auto flex flex-col gap-2 pt-1 [&>*]:shrink-0">
            {opponentsEl}
            {tableEl}
            {layout === 'wide3' || layout === 'wide2' ? logsEl : null}
          </div>
        </>
      ) : (
        <>
          {opponentsEl}
          {tableEl}
          {myRackEl}
          {padEl}
          {!me && logsEl}
          {barEl}
        </>
      )}

      {summary && (
        <RoundSummarySheet summary={summary} players={shown.players} mySeatIndex={mySeatIndex} finished={shown.phase === 'finished'} onClose={() => setSummary(null)} />
      )}
      {rulesOpen && <RulesSheet onClose={() => setRulesOpen(false)} />}
      <span className="hidden">{room.code}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

function PileRow({ label, spells }: { label: string; spells: SpellId[] }) {
  const byId = SPELL_IDS.map((id) => ({ id, n: spells.filter((x) => x === id).length })).filter((x) => x.n > 0);
  return (
    <div className="flex items-center gap-1 flex-wrap">
      <span className="w-[52px] shrink-0 text-[10px] text-[#8C7E6F]">{label}</span>
      {byId.length === 0 && <span className="text-[10px] text-[#B9AD9C]">还没有</span>}
      {byId.map(({ id, n }) => (
        <span key={id} className="inline-flex items-center gap-[2px] text-[10px] font-bold text-[#574C41]" title={SPELLS[id].name}>
          <SpellTile spell={id} width={14} />×{n}
        </span>
      ))}
    </div>
  );
}

function nameOf(players: TalismanPlayerState[], seat: number) {
  return players.find((p) => p.seatIndex === seat)?.nickname ?? '';
}

function ChantBanner({ cast, players }: { cast: CastResult; players: TalismanPlayerState[] }) {
  return (
    <div className="pointer-events-none absolute inset-x-2 -top-3 z-20 flex justify-center">
      <div className="flex items-center gap-2 rounded-full bg-[#2C241D]/90 py-1 pl-1 pr-3 text-white shadow-lg animate-log-in">
        <span className="animate-talisman-chant">
          <SpellTile spell={cast.spell} width={26} />
        </span>
        <span className="text-[13px] font-black">
          {nameOf(players, cast.seatIndex)} 念「{SPELLS[cast.spell].name}」
        </span>
        <span className="thinking-dots" aria-hidden>
          <i />
          <i />
          <i />
        </span>
      </div>
    </div>
  );
}

function ResultBanner({ cast, players }: { cast: CastResult; players: TalismanPlayerState[] }) {
  const who = nameOf(players, cast.seatIndex);
  return (
    <div className="pointer-events-none absolute inset-x-2 -top-3 z-20 flex justify-center">
      <div
        className={`rounded-full px-3 py-1 text-[13px] font-black shadow-lg animate-turn-banner ${
          cast.success ? 'bg-[#FFF3C4] text-[#7A4B00]' : 'bg-[#2C241D] text-white'
        }`}
      >
        {cast.success
          ? `念成了！${cast.roll ? `掷出 ${cast.roll}` : SPELLS[cast.spell].name}`
          : `念空了，${who} 被符纸糊了一脸 −${SPELLS[cast.spell].failLoss}`}
      </div>
    </div>
  );
}

function SheetFrame({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-[2px] md:items-center md:p-6" onClick={onClose}>
      <div
        className="w-full max-w-lg max-h-[85dvh] overflow-y-auto rounded-t-3xl md:rounded-3xl bg-[#FFFDF9] p-4 pb-5 safe-bottom shadow-2xl animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

function RoundSummarySheet({
  summary,
  players,
  mySeatIndex,
  finished,
  onClose,
}: {
  summary: RoundSummary;
  players: TalismanPlayerState[];
  mySeatIndex: number | null;
  finished: boolean;
  onClose: () => void;
}) {
  const ender = nameOf(players, summary.endedBy);
  const headline =
    summary.kind === 'ko'
      ? `${ender} 收官！`
      : summary.kind === 'empty'
        ? `${ender} 打空符架，一人通吃！`
        : `${ender} 念错倒下了`;
  return (
    <SheetFrame onClose={onClose}>
      <div className="flex items-center gap-2">
        <h3 className="text-base font-black text-[#2C241D]">第 {summary.round} 小局结束</h3>
        <button type="button" onClick={onClose} className="ml-auto w-9 h-9 rounded-xl bg-[#F3EDE2] text-[#786B5D] flex items-center justify-center" aria-label="关闭">
          <X className="w-4 h-4" />
        </button>
      </div>
      <p className="mt-0.5 text-[13px] font-bold text-[#C2410C]">{headline}</p>
      <div className="mt-3 flex flex-col gap-2">
        {players.map((p) => (
          <div key={p.seatIndex} className="flex items-center gap-2">
            <AvatarBadge seat={p.seatIndex} avatarId={p.avatarId} size="sm" />
            <span className="w-[88px] shrink-0 [overflow-wrap:anywhere] text-[12px] font-bold leading-tight text-[#2C241D]">
              {p.nickname}
              {p.seatIndex === mySeatIndex ? '（我）' : ''}
            </span>
            <span className={`w-[34px] text-[13px] font-black tabular-nums ${summary.points[p.seatIndex] ? 'text-[#3F7A1F]' : 'text-[#B9AD9C]'}`}>
              +{summary.points[p.seatIndex] ?? 0}
            </span>
            <span className="flex flex-1 flex-wrap justify-end gap-1">
              {(summary.racks[p.seatIndex] ?? []).map((s, i) => (
                <SpellTile key={i} spell={s} width={22} />
              ))}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-2 rounded-xl bg-[#F7F3EC] px-3 py-2">
        <span className="text-[12px] font-bold text-[#574C41]">秘密符原来是</span>
        <span className="flex gap-1">
          {summary.secret.map((s, i) => (
            <SpellTile key={i} spell={s} width={22} />
          ))}
        </span>
      </div>
      <div className="mt-3 flex items-center justify-between text-[12px] text-[#574C41]">
        <span>
          总分：
          {players.map((p) => `${p.nickname} ${p.score}`).join(' · ')}
        </span>
      </div>
      {!finished && (
        <button type="button" onClick={onClose} className="mt-3 w-full rounded-2xl bg-[#C2410C] h-11 text-sm font-bold text-white fx-ripple">
          看下一小局
        </button>
      )}
    </SheetFrame>
  );
}

function RulesSheet({ onClose }: { onClose: () => void }) {
  return (
    <SheetFrame onClose={onClose}>
      <div className="flex items-center gap-2 mb-2">
        <h3 className="text-base font-black text-[#2C241D]">八道符</h3>
        <span className="text-[11px] text-[#8C7E6F]">编号是几就有几张，共 36 张</span>
        <button type="button" onClick={onClose} className="ml-auto w-9 h-9 rounded-xl bg-[#F3EDE2] text-[#786B5D] flex items-center justify-center" aria-label="关闭">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="flex flex-col gap-1.5">
        {SPELL_IDS.map((id) => (
          <div key={id} className="flex items-center gap-2">
            <SpellTile spell={id} width={30} />
            <span className="w-[52px] text-[13px] font-black text-[#2C241D]">{SPELLS[id].name}</span>
            <span className="flex-1 text-[12px] text-[#574C41]"><TalText text={SPELLS[id].desc} /></span>
            <span className="text-[11px] text-[#8C7E6F]">念错 −{SPELLS[id].failLoss}</span>
          </div>
        ))}
      </div>
      <ul className="mt-3 flex flex-col gap-1 rounded-xl bg-[#F7F3EC] px-3 py-2 text-[12px] leading-[20px] text-[#574C41]">
        <li><TalText text="每回合至少念一次；念中可以接着念，但编号只能持平或变大。念错扣元气，回合结束。" /></li>
        <li><TalText text="回合结束把符架补到 5 张。符架上的符你自己看不见，同门都看得见。" /></li>
        <li><TalText text="有人元气归零，或有人打出最后一张，这一小局立刻结束。" /></li>
        <li><TalText text="收官者合计 +3，其他站着的各 +1；打空符架收官时其他人不得分；自己念错倒下，其他人各 +1。" /></li>
        <li><TalText text="先到 8 分获胜。每小局开局还有 4 张秘密符扣在一旁，谁也看不到。" /></li>
      </ul>
      <p className="mt-2 text-[11px] leading-[16px] text-[#8C7E6F]">元气上限 {MAX_HP}。念符按钮右上的「符背 ×N」：这种符还有 N 张没露面（不在废符堆、移出区和同门架上），可能在你架上、符库里或秘密符里；×0 就说明你架上肯定没有。照架看到过的显示「你有」，刚念错还没补符的显示「念空」。</p>
    </SheetFrame>
  );
}
