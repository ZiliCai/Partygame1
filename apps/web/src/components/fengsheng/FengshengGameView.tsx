import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Lock, Send, Shuffle, X } from 'lucide-react';
import {
  FS_COLOR_NAMES,
  FS_FACTION_NAMES,
  FS_FUNC_DESC,
  FS_FUNC_NAMES,
  FS_MODE_NAMES,
  fengshengEngine,
  fsCard,
  fsCount,
  fsRole,
  fsRoleArt,
  type FsRoleId,
  type FsAction,
  type FsColor,
  type FsFaction,
  type FsFunc,
  type FsPlayer,
  type FsState,
  type RoomState,
} from '@partygame/shared';
import { useGameLayout } from '../../lib/gameLayout';
import { EmoteButton } from '../EmoteBar';
import { RuleText, type RuleTerm } from '../RuleText';

interface Props {
  room: RoomState;
  state: FsState;
  mySeatIndex: number | null;
  onAction: (action: FsAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
}

export const FS_COLOR_HEX: Record<FsColor, string> = { red: '#B4232A', blue: '#1F4E9C', black: '#2A2522' };
export const FS_FACTION_HEX: Record<FsFaction, string> = { red: '#B4232A', blue: '#1F4E9C', grey: '#6B6459' };
const MODE_SEAL: Record<string, string> = { secret: '密', direct: '直', text: '文' };
const BET_SHORT: Record<FsFaction, string> = { red: '潜伏', blue: '军情', grey: '酱油' };
export const FS_FUNC_ART = (f: FsFunc) => `/assets/fengsheng/func-${f}.png`;

/** Function-card names, message colours and timing in rule text (RuleText). */
const FS_TERMS: readonly RuleTerm[] = [
  { match: /^[^：]{2,16}：/, bg: '#2c241d', fg: '#f6ebd3', label: (w) => w.slice(0, -1) },
  ...(Object.keys(FS_FUNC_NAMES) as FsFunc[]).map((f): RuleTerm => ({
    match: FS_FUNC_NAMES[f],
    icon: <img src={FS_FUNC_ART(f)} alt="" draggable={false} style={{ borderRadius: '50%', background: '#F6EBD3' }} />,
    bg: '#f6ebd3',
    fg: '#4a3720',
  })),
  { match: /红色(?:情报|牌)?/, bg: '#fde2e2', fg: '#b91c1c' },
  { match: /蓝色(?:情报|牌)?/, bg: '#dde8fb', fg: '#1d4ed8' },
  { match: /(?:非)?黑色(?:情报|牌)?/, bg: '#2c2c2c', fg: '#f3f3f3' },
];
const FS_RULE_TERMS: readonly RuleTerm[] = [...FS_TERMS.slice(1), { match: ['密电', '文本', '直达'], bg: '#efe6d3', fg: '#5a4526' }];
const FsText = ({ text, rules }: { text: string; rules?: boolean }) => <RuleText text={text} terms={rules ? FS_RULE_TERMS : FS_TERMS} />;
const FS_BACK_ART = '/assets/fengsheng/card-back.jpg';

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

/** A game card: colour = intel colour, big text = function, seal = how it travels. */
export function FsCardFace({ cardId, width = 62, selected, dim }: { cardId: number; width?: number; selected?: boolean; dim?: boolean }) {
  const h = Math.round(width * 1.42);
  if (cardId < 0) {
    return (
      <span
        className="relative inline-block shrink-0 rounded-[8px]"
        style={{ width, height: h, background: `url(${FS_BACK_ART}) center / cover no-repeat, #4A3826`, boxShadow: '0 2px 4px rgba(40,25,10,0.35)' }}
        role="img"
        aria-label="盖着的情报"
      />
    );
  }
  const c = fsCard(cardId);
  const name = FS_FUNC_NAMES[c.func];
  if (width < 40) {
    // Tiny (intel in front of a player): colour + picture only.
    return (
      <span
        className="relative inline-flex shrink-0 items-center justify-center rounded-[5px]"
        style={{ width, height: h, background: FS_COLOR_HEX[c.color], boxShadow: 'inset 0 0 0 1.5px rgba(255,240,210,0.4)' }}
        aria-label={`${FS_COLOR_NAMES[c.color]}色 ${name}`}
      >
        <img src={FS_FUNC_ART(c.func)} alt="" draggable={false} className="rounded-full bg-[#F6EBD3]" style={{ width: width * 0.78, height: width * 0.78 }} />
      </span>
    );
  }
  return (
    <span
      className={`relative inline-flex shrink-0 flex-col items-center justify-between overflow-hidden rounded-[8px] px-1 py-1 text-white transition ${
        selected ? 'ring-[3px] ring-[#FFC94A] -translate-y-1.5' : ''
      }`}
      style={{
        width,
        height: h,
        background: `linear-gradient(170deg, ${FS_COLOR_HEX[c.color]} 0%, ${FS_COLOR_HEX[c.color]}E6 100%)`,
        boxShadow: 'inset 0 0 0 2px rgba(255,240,210,0.35), 0 2px 4px rgba(40,25,10,0.3)',
        opacity: dim ? 0.45 : 1,
      }}
      aria-label={`${FS_COLOR_NAMES[c.color]}色 ${FS_MODE_NAMES[c.mode]} ${name}`}
    >
      <span className="flex w-full items-start justify-between">
        <span className="text-[9px] font-bold opacity-80">{FS_COLOR_NAMES[c.color]}</span>
        <span
          className="flex items-center justify-center rounded-full border border-white/70 font-black leading-none"
          style={{ width: width * 0.3, height: width * 0.3, fontSize: width * 0.17 }}
        >
          {MODE_SEAL[c.mode]}
        </span>
      </span>
      <img
        src={FS_FUNC_ART(c.func)}
        alt=""
        draggable={false}
        className="rounded-full bg-[#F6EBD3] shadow-[0_1px_2px_rgba(0,0,0,0.3)]"
        style={{ width: width * 0.5, height: width * 0.5 }}
      />
      <span className="text-center font-black leading-tight" style={{ fontSize: name.length > 2 ? width * 0.18 : width * 0.21 }}>
        {name}
      </span>
      <span className="h-[12px] text-[8.5px] leading-[12px] opacity-90">
        {c.probe ? `赌${BET_SHORT[c.probe.bet]}·${c.probe.effect === 'draw2' ? '抽二' : '弃一'}` : ''}
      </span>
    </span>
  );
}

/** Seat number shown on portraits and name tags (1-based table order). */
function SeatNo({ n, dark }: { n: number; dark?: boolean }) {
  return (
    <span
      className={`inline-flex h-[14px] min-w-[14px] items-center justify-center rounded-full px-[3px] text-[9.5px] font-black leading-none ${
        dark ? 'bg-white text-[#2C241D]' : 'bg-[#3D3228] text-white'
      }`}
    >
      {n}
    </span>
  );
}

/** A player's name as a neutral tag: seat number + name. You are shown as a dark "你" tag. */
function NameTag({ idx, players, me }: { idx: number; players: FsPlayer[]; me: number }) {
  const mine = idx === me;
  return (
    <span
      className={`mx-[1px] inline-flex items-center gap-[3px] rounded-[6px] py-[1px] pl-[2px] pr-[5px] align-[1px] font-bold leading-[14px] ${
        mine ? 'bg-[#2C241D] text-white' : 'bg-[#EDE3D1] text-[#2C241D]'
      }`}
    >
      <SeatNo n={idx + 1} dark={mine} />
      {mine ? '你' : players[idx].nickname}
    </span>
  );
}

/** Renders text with every player name replaced by its name tag. */
function Named({ text, players, me }: { text: string; players: FsPlayer[]; me: number }) {
  const names = [...players].filter((p) => p.nickname).sort((a, b) => b.nickname.length - a.nickname.length);
  if (!names.length) return <>{text}</>;
  const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(${names.map((p) => esc(p.nickname)).join('|')})`, 'g');
  return (
    <>
      {text.split(re).map((part, k) => {
        const idx = players.findIndex((p) => p.nickname === part);
        return idx >= 0 ? <NameTag key={k} idx={idx} players={players} me={me} /> : <span key={k}>{part}</span>;
      })}
    </>
  );
}

/** A character portrait (hidden 潜伏 roles show the shared silhouette). */
function RolePortrait({ role, size = 32 }: { role: FsRoleId | null; size?: number }) {
  return (
    <img
      src={fsRoleArt(role)}
      alt={role ? fsRole(role).name : '未亮明的角色'}
      draggable={false}
      className="shrink-0 rounded-full border-2 border-[#5A4632]/70 bg-[#3A2A1E] object-cover shadow-xs"
      style={{ width: size, height: size }}
    />
  );
}

function IntelPills({ p, size = 'sm' }: { p: Pick<FsPlayer, 'intel'>; size?: 'sm' | 'md' }) {
  const big = size === 'md';
  return (
    <span className={`inline-flex items-center ${big ? 'gap-1' : 'gap-[2px]'}`}>
      {(['red', 'blue', 'black'] as FsColor[]).map((color) => {
        const n = fsCount(p, color);
        const danger = color === 'black' && n >= 2;
        return (
          <span
            key={color}
            className={`inline-flex items-center justify-center rounded-[5px] font-black tabular-nums text-white ${danger ? 'animate-pulse' : ''}`}
            style={{
              minWidth: big ? 24 : 15,
              height: big ? 20 : 16,
              fontSize: big ? 12 : 10,
              background: n ? FS_COLOR_HEX[color] : '#D9CFC0',
              boxShadow: danger ? '0 0 0 2px #FFB020' : undefined,
            }}
            aria-label={`${FS_COLOR_NAMES[color]}色情报 ${n} 张`}
          >
            {n}
          </span>
        );
      })}
    </span>
  );
}

function FactionChip({ faction, small }: { faction: FsFaction; small?: boolean }) {
  return (
    <span
      className={`inline-block rounded-full font-bold text-white ${small ? 'px-1.5 text-[9px] leading-[15px]' : 'px-2 text-[11px] leading-[20px]'}`}
      style={{ background: FS_FACTION_HEX[faction] }}
    >
      {FS_FACTION_NAMES[faction]}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Main view                                                           */
/* ------------------------------------------------------------------ */

type Aim = { type: 'send' | 'play'; cardId: number };

export function FengshengGameView({ state, mySeatIndex, onAction, onEmote }: Props) {
  const { ref: rootRef, width, wide, wideH } = useGameLayout<HTMLDivElement>();
  const s = state;
  const me = mySeatIndex === null ? -1 : s.players.findIndex((p) => p.seatIndex === mySeatIndex);
  const my = me >= 0 ? s.players[me] : null;
  const finished = s.phase === 'finished';
  const myPrompt = !finished && me >= 0 && s.prompt.idx === me ? s.prompt.kind : null;
  const legal = useMemo(
    () => (myPrompt && mySeatIndex !== null ? fengshengEngine.getLegalActions(s, mySeatIndex) : []),
    [s, myPrompt, mySeatIndex],
  );

  const [selected, setSelected] = useState<number | null>(null);
  const [aim, setAim] = useState<Aim | null>(null);
  const [busy, setBusy] = useState(false);
  const [showRules, setShowRules] = useState(false);
  /** "Don't ask me again for this intel": auto-pass empty response windows until something changes. */
  const sendCount = s.history.filter((e) => e.t === 'send').length;
  const [quietFor, setQuietFor] = useState<number | null>(null);
  useEffect(() => {
    setAim(null);
    if (selected !== null && my && !my.hand.includes(selected)) setSelected(null);
  }, [s.seq, s.prompt.kind, s.prompt.idx]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (a: FsAction) => {
    if (busy) return;
    setBusy(true);
    try {
      await onAction(a);
      setSelected(null);
      setAim(null);
    } finally {
      setBusy(false);
    }
  };

  const quiet = quietFor === sendCount && !!s.transit;
  useEffect(() => {
    if (!quiet || myPrompt !== 'respond' || busy) return;
    const w0 = s.window;
    // Still ask when someone just played a card, or the intel is in front of me.
    if (!w0 || w0.stack.length > 0 || (s.transit && s.transit.holderIdx === me && s.transit.step === 'arrive')) return;
    const id = setTimeout(() => void act({ type: 'pass' }), 250);
    return () => clearTimeout(id);
  }, [quiet, myPrompt, s.seq, busy]); // eslint-disable-line react-hooks/exhaustive-deps

  const optionsFor = (cardId: number) => ({
    sends: legal.filter((a): a is Extract<FsAction, { type: 'send' }> => a.type === 'send' && a.cardId === cardId),
    plays: legal.filter((a): a is Extract<FsAction, { type: 'play' }> => a.type === 'play' && a.cardId === cardId),
  });
  const aimTargets = useMemo(() => {
    if (!aim) return new Set<number>();
    const o = optionsFor(aim.cardId);
    const list = aim.type === 'send' ? o.sends : o.plays;
    return new Set(list.map((a) => a.target).filter((x): x is number => x !== undefined));
  }, [aim, legal]); // eslint-disable-line react-hooks/exhaustive-deps
  const fireAim = (seat: number) => {
    if (!aim) return;
    const o = optionsFor(aim.cardId);
    const a = (aim.type === 'send' ? o.sends : o.plays).find((x) => x.target === seat);
    if (a) void act(a);
  };

  /* Seats from my point of view: the player after me first. */
  const n = s.players.length;
  const ring = me >= 0 ? Array.from({ length: n - 1 }, (_, k) => (me + 1 + k) % n) : s.players.map((_, i) => i);
  const t = s.transit;
  const w = s.window;

  /* ---------------- players ---------------- */
  const playersEl = (
    <section className={`grid gap-1.5 ${wide ? 'grid-cols-3' : n - 1 > 4 ? 'grid-cols-3' : 'grid-cols-2'}`}>
      {ring.map((i) => {
        const p = s.players[i];
        const isTurn = s.turnIdx === i && !finished;
        const holds = t && t.holderIdx === i && t.hops > 0;
        const locked = s.turnLocks.includes(i);
        const skipped = t?.skipped.includes(i);
        const thinking = !finished && s.prompt.idx === i && s.prompt.kind !== 'respond';
        const targetable = aimTargets.has(p.seatIndex);
        const won = finished && s.winnerSeatIndices.includes(p.seatIndex);
        return (
          <button
            type="button"
            key={p.seatIndex}
            disabled={!targetable}
            data-game-pick={targetable || undefined}
            onClick={() => fireAim(p.seatIndex)}
            className={`relative flex min-w-0 flex-col gap-1 rounded-[14px] border px-2 py-1.5 text-left transition ${
              targetable ? 'border-[#E0A100] bg-[#FFF6D6] ring-2 ring-[#FFC94A] cursor-pointer' : 'border-[#E2D6C2] bg-[#FFFCF6]'
            } ${holds ? 'shadow-[0_0_0_2.5px_#C8102E]' : ''} ${!p.alive ? 'opacity-55' : ''}`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <span className="relative shrink-0" data-seat-avatar={p.seatIndex}>
                <RolePortrait role={p.role} size={wide ? 58 : width < 400 && n > 5 ? 42 : 50} />
                <span
                  className="absolute -bottom-1 -right-1 flex h-[19px] min-w-[14px] items-center justify-center rounded-[3px] border border-[#8A6A3A] bg-[#F2E3C2] px-[2px] text-[10px] font-black text-[#5A3A1E] shadow-[1px_1px_0_#8A6A3A]"
                  aria-label={`手牌 ${p.handCount} 张`}
                  title="手牌"
                >
                  {p.handCount}
                </span>
                <span className="absolute -left-1 -top-1 ring-2 ring-[#FFFCF6] rounded-full">
                  <SeatNo n={i + 1} />
                </span>
                {thinking && <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 animate-pulse rounded-full bg-[#E0A100] ring-2 ring-[#FFFCF6]" />}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="block [overflow-wrap:anywhere] text-[12px] font-bold leading-tight text-[#2C241D]">{p.nickname}</span>
                <IntelPills p={p} />
              </span>
            </span>
            <span className="flex min-h-[15px] flex-wrap items-center gap-1">
              {p.faction && <FactionChip faction={p.faction} small />}
              {!p.alive && <span className="text-[9px] font-bold text-[#7A6E61]">{p.out === 'dead' ? '已牺牲' : '已出局'}</span>}
              {won && <span className="rounded-full bg-[#FFD54A] px-1.5 text-[9px] font-black leading-[15px] text-[#5A3A00]">胜</span>}
              {isTurn && <span className="rounded-full bg-[#2C241D] px-1.5 text-[9px] font-bold leading-[15px] text-white">回合</span>}
              {holds && <span className="rounded-full bg-[#C8102E] px-1.5 text-[9px] font-bold leading-[15px] text-white">情报在此</span>}
              {locked && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-[#7C2D12] px-1.5 text-[9px] font-bold leading-[15px] text-white">
                  <Lock className="h-2.5 w-2.5" />锁定
                </span>
              )}
              {skipped && <span className="rounded-full bg-[#57534E] px-1.5 text-[9px] font-bold leading-[15px] text-white">离山</span>}
            </span>
          </button>
        );
      })}
    </section>
  );

  /* ---------------- transit & stack ---------------- */
  const stepText = t
    ? t.hops === 0
      ? '刚传出'
      : t.step === 'decide'
        ? `等 ${s.players[t.holderIdx].nickname} 决定接不接收`
        : t.step === 'arrive'
          ? `到达 ${s.players[t.holderIdx].nickname} 面前`
          : t.holderIdx !== t.senderIdx && t.mode === 'direct'
            ? `从 ${s.players[t.holderIdx].nickname} 退回 ${s.players[t.senderIdx].nickname}（仍可截获）`
            : `从 ${s.players[t.holderIdx].nickname} 继续往下传`
    : '';
  const transitEl = (t || (w && w.stack.length > 0)) && (
    <section className="rounded-[16px] border border-[#D8C7A8] bg-[#F7EEDC] px-2.5 py-2">
      {t ? (
        <div className="flex items-start gap-2.5">
          <FsCardFace cardId={t.cardId} width={52} />
          <div className="min-w-0 flex-1 text-[11.5px] leading-[17px] text-[#3D3228]">
            <p className="font-bold">
              <Named
                text={`${s.players[t.senderIdx].nickname} 传出的情报 · ${FS_MODE_NAMES[t.mode]}${t.mode === 'direct' && t.targetIdx !== null ? ` → ${s.players[t.targetIdx].nickname}` : ''}`}
                players={s.players}
                me={me}
              />
              {t.mode !== 'direct' && <span className="ml-1 text-[#8C7E6F]">{t.dir === 1 ? '顺位传' : '反向传'}</span>}
            </p>
            <p>
              <Named text={stepText} players={s.players} me={me} />
            </p>

            {s.turnLocks.length > 0 && (
              <p className="text-[10.5px] text-[#7C2D12]">锁定：{s.turnLocks.map((i) => s.players[i].nickname).join('、')}</p>
            )}
            {t.skipped.length > 0 && <p className="text-[10.5px] text-[#57534E]">调虎离山：{t.skipped.map((i) => s.players[i].nickname).join('、')}</p>}
          </div>
        </div>
      ) : null}
      {w && w.stack.length > 0 && (
        <ol className={`flex flex-col gap-0.5 ${t ? 'mt-1.5 border-t border-[#E2D2B2] pt-1.5' : ''}`}>
          {w.stack.map((c, k) => (
            <li key={k} className="flex items-center gap-1.5 text-[11px] text-[#3D3228]" style={{ paddingLeft: k * 8 }}>
              <NameTag idx={c.userIdx} players={s.players} me={me} />
              <span className="rounded bg-[#2C241D] px-1 text-[10px] font-bold text-white">{FS_FUNC_NAMES[c.func]}</span>
              {c.func === 'counter' && c.cancels !== null && (
                <span>
                  → {s.players[w.stack[c.cancels].userIdx].nickname} 的{FS_FUNC_NAMES[w.stack[c.cancels].func]}
                </span>
              )}
              {c.func === 'probe' && c.cardId >= 0 && fsCard(c.cardId).probe && (
                <span className="text-[10px] text-[#7A5A2A]">
                  （赌{FS_FACTION_NAMES[fsCard(c.cardId).probe!.bet]}，{fsCard(c.cardId).probe!.effect === 'draw2' ? '是则抽二' : '是则弃一'}）
                </span>
              )}
              {c.func !== 'counter' && c.targetIdx !== null && <span>→ {s.players[c.targetIdx].nickname}</span>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );

  /* ---------------- me ---------------- */
  const missionRole = my?.faction === 'grey' && my.role ? fsRole(my.role) : null;
  const myEl = my && (
    <section className="rounded-[16px] border border-[#E2D6C2] bg-[#FFFCF6] px-2.5 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <RolePortrait role={my.role} size={wide ? 84 : 68} />
        <span className="flex min-w-0 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="text-[15px] font-black text-[#2C241D]">{my.role ? fsRole(my.role).name : '我'}</span>
            {my.faction && <FactionChip faction={my.faction} />}
            {my.role && fsRole(my.role).latent && !my.roleFaceUp && (
              <span className="inline-block rounded-full bg-[#3D3228] px-2 text-[11px] font-bold leading-[20px] text-white">潜伏中</span>
            )}
            {!my.alive && (
              <span className="inline-block rounded-full bg-[#7A6E61] px-2 text-[11px] font-bold leading-[20px] text-white">{my.out === 'dead' ? '已牺牲' : '已出局'}</span>
            )}
          </span>
          <IntelPills p={my} size="md" />
          {missionRole && <span className="text-[10.5px] leading-[14px] text-[#7A6E61]">任务：<FsText text={missionRole.mission} /></span>}
        </span>
      </div>
      <div className="mt-1.5 flex gap-1.5 overflow-x-auto pb-1.5 pt-2 [&>*]:shrink-0">
        {my.hand.length === 0 && <span className="text-[11px] text-[#A89A88]">没有手牌</span>}
        {my.hand.map((id) => {
          const o = optionsFor(id);
          const usable = o.sends.length + o.plays.length > 0 || myPrompt === 'probeDiscard';
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setAim(null);
                setSelected(selected === id ? null : id);
              }}
              className="rounded-[8px]"
            >
              <FsCardFace cardId={id} width={wide ? 66 : 58} selected={selected === id} dim={!!myPrompt && !usable} />
            </button>
          );
        })}
      </div>
      {s.probeNotes.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-1 text-[10.5px]">
          <span className="text-[#8C7E6F]">试探记录</span>
          {s.probeNotes.map((note, k) => {
            const mine = note.proberIdx === me;
            const who = s.players[mine ? note.targetIdx : note.proberIdx].nickname;
            const text = mine
              ? `${who} ${note.matched ? '是' : '不是'}${FS_FACTION_NAMES[note.bet]}`
              : `${who} 试探过你（赌${FS_FACTION_NAMES[note.bet]}）`;
            return (
              <span key={k} className={`rounded-full px-1.5 leading-[17px] ${note.matched && mine ? 'bg-[#2C241D] text-white' : 'bg-[#EFE6D6] text-[#3D3228]'}`}>
                {text}
              </span>
            );
          })}
        </div>
      )}
      {my.intel.length > 0 && (
        <div className="mt-1 flex items-center gap-1 overflow-x-auto [&>*]:shrink-0">
          <span className="text-[10px] text-[#8C7E6F]">面前情报</span>
          {my.intel.map((id) => (
            <FsCardFace key={id} cardId={id} width={26} />
          ))}
        </div>
      )}
    </section>
  );

  /* ---------------- action bar ---------------- */
  const sel = selected !== null && my?.hand.includes(selected) ? selected : null;
  const selOpts = sel !== null ? optionsFor(sel) : { sends: [], plays: [] };
  const holderName = t ? s.players[t.holderIdx].nickname : '';
  const promptLine = (() => {
    if (finished) return s.winReason ?? '对局结束';
    if (!myPrompt) {
      const who = s.players[s.prompt.idx]?.nickname ?? '';
      if (s.prompt.kind === 'respond') return '等待其他人决定是否出牌…';
      if (s.prompt.kind === 'decide') return `等待 ${who} 决定是否接收情报…`;
      if (s.prompt.kind === 'probeDiscard') return `${who} 被试探，正在弃牌…`;
      return `${who} 正在行动…`;
    }
    if (aim) return aim.type === 'send' ? '点选一名玩家，把情报直达给他' : `点选【${FS_FUNC_NAMES[fsCard(aim.cardId).func]}】的目标`;
    switch (myPrompt) {
      case 'main':
        return '你的回合：可以先使用功能牌，然后必须选一张牌当情报传出';
      case 'post':
        return '情报已经有人收下。你还可以使用功能牌，或结束回合';
      case 'decide':
        return t && t.cardId >= 0
          ? `情报在你面前：${FS_COLOR_NAMES[fsCard(t.cardId).color]}色。接收吗？`
          : '一份盖着的情报在你面前。接收吗？';
      case 'probeDiscard':
        return '你被试探：按身份要弃一张牌，点选一张手牌';
      case 'respond': {
        const top = w?.stack[w.stack.length - 1];
        if (top) return `${s.players[top.userIdx].nickname} 使用了【${FS_FUNC_NAMES[top.func]}】，你要响应吗？`;
        if (t && t.step === 'arrive') return `情报到达 ${holderName} 面前，你可以出牌`;
        if (t) return `情报正在传递（${stepText}），你可以出牌`;
        return '你可以出牌';
      }
      default:
        return '';
    }
  })();

  const btn = 'shrink-0 rounded-2xl h-10 px-3.5 text-[13px] font-bold fx-ripple disabled:opacity-40';
  const barButtons: React.ReactNode[] = [];
  if (myPrompt && !aim) {
    if (myPrompt === 'decide') {
      const canDecline = legal.some((a) => a.type === 'decline');
      barButtons.push(
        <button key="acc" type="button" disabled={busy} onClick={() => void act({ type: 'accept' })} className={`${btn} bg-[#B4232A] text-white`}>
          接收
        </button>,
      );
      if (canDecline)
        barButtons.push(
          <button key="dec" type="button" disabled={busy} onClick={() => void act({ type: 'decline' })} className={`${btn} bg-[#EFE6D6] text-[#2C241D]`}>
            不接收
          </button>,
        );
    } else if (myPrompt === 'probeDiscard') {
      if (sel !== null)
        barButtons.push(
          <button key="disc" type="button" disabled={busy} onClick={() => void act({ type: 'discard', cardId: sel })} className={`${btn} bg-[#2C241D] text-white`}>
            弃掉这张
          </button>,
        );
    } else {
      if (sel !== null) {
        const f: FsFunc = fsCard(sel).func;
        if (selOpts.sends.length) {
          const direct = selOpts.sends[0].target !== undefined;
          barButtons.push(
            <button
              key="send"
              type="button"
              disabled={busy}
              onClick={() => (direct ? setAim({ type: 'send', cardId: sel }) : void act(selOpts.sends[0]))}
              className={`${btn} bg-[#B4232A] text-white inline-flex items-center gap-1`}
            >
              <Send className="h-4 w-4" />
              {direct ? '直达给…' : `传出（${FS_MODE_NAMES[fsCard(sel).mode]}）`}
            </button>,
          );
        }
        if (selOpts.plays.length) {
          const needs = selOpts.plays[0].target !== undefined;
          barButtons.push(
            <button
              key="play"
              type="button"
              disabled={busy}
              onClick={() => (needs ? setAim({ type: 'play', cardId: sel }) : void act(selOpts.plays[0]))}
              className={`${btn} bg-[#2C241D] text-white`}
            >
              使用【{FS_FUNC_NAMES[f]}】{needs ? '…' : ''}
            </button>,
          );
        }
      }
      if (myPrompt === 'respond')
        barButtons.push(
          <button key="pass" type="button" disabled={busy} onClick={() => void act({ type: 'pass' })} className={`${btn} bg-[#EFE6D6] text-[#2C241D]`}>
            不出
          </button>,
        );
      if (myPrompt === 'post')
        barButtons.push(
          <button key="end" type="button" disabled={busy} onClick={() => void act({ type: 'pass' })} className={`${btn} bg-[#EFE6D6] text-[#2C241D]`}>
            结束回合
          </button>,
        );
    }
  }
  if (aim && mySeatIndex !== null && aimTargets.has(mySeatIndex))
    barButtons.push(
      <button key="me" type="button" disabled={busy} onClick={() => fireAim(mySeatIndex)} className={`${btn} bg-[#7C2D12] text-white`}>
        选我自己
      </button>,
    );
  if (myPrompt === 'respond' && s.transit && !aim)
    barButtons.push(
      <button
        key="quiet"
        type="button"
        onClick={() => setQuietFor(quiet ? null : sendCount)}
        className={`${btn} ${quiet ? 'bg-[#3D3228] text-white' : 'bg-[#F3EDE2] text-[#574C41]'}`}
      >
        {quiet ? '已设：这份情报不再问我' : '这份情报不再问我'}
      </button>,
    );
  if (aim)
    barButtons.push(
      <button key="cancel" type="button" onClick={() => setAim(null)} className={`${btn} bg-[#EFE6D6] text-[#2C241D]`}>
        取消
      </button>,
    );
  // Hint which hand cards can be used now.
  const usableNames = myPrompt === 'respond' ? [...new Set(legal.filter((a) => a.type === 'play').map((a) => FS_FUNC_NAMES[fsCard((a as { cardId: number }).cardId).func]))] : [];

  const barEl = (
    <div className={wide ? '' : 'sticky bottom-0 z-30 mt-auto pt-2 safe-bottom'}>
      <div className={`game-bar flex flex-col justify-center gap-1.5 px-3 py-2 ${myPrompt ? 'ring-2 ring-[#E0A100]/70' : ''}`}>
        <p className="text-[12px] font-bold leading-[17px] text-[#3D3228]"><Named text={promptLine} players={s.players} me={me} /></p>
        <div className="flex items-center gap-2 overflow-x-auto">
          {barButtons}
          <span className="ml-auto" />
          <button type="button" onClick={() => setShowRules(true)} className="shrink-0 flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F3EDE2] text-[#786B5D]" aria-label="规则">
            <BookOpen className="h-4 w-4" />
          </button>
          <EmoteButton onSend={onEmote} />
        </div>
      </div>
    </div>
  );

  /* ---------------- log ---------------- */
  const logRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [s.logs.at(-1)?.id]);
  const toneColor: Record<string, string> = { info: '#574C41', good: '#1F4E9C', bad: '#B4232A', card: '#7A4B00', win: '#2F6B1F' };
  const logsEl = (
    <section className="rounded-[16px] border border-[#E7DFD1] bg-[#FFFDF9]/95 px-2.5 py-2">
      <div className="mb-1 flex items-center gap-2 text-[11px] text-[#8C7E6F]">
        <span className="font-black text-[#2C241D]">记录</span>
        <span>牌库 {s.deckCount}</span>
        <span>弃牌 {s.discard.length}</span>
        {s.asideCount > 0 && <span>试探区 {s.asideCount}</span>}
        <span className="inline-flex items-center gap-0.5">
          <Shuffle className="h-3 w-3" />第 {s.turnCount} 回合
        </span>
      </div>
      <ol ref={logRef} className={`flex flex-col gap-0.5 overflow-y-auto ${wide ? 'max-h-none' : 'max-h-[132px]'}`}>
        {s.logs.slice(-40).map((l) => (
          <li key={l.id} className="text-[11px] leading-[16px]" style={{ color: toneColor[l.tone], fontWeight: l.tone === 'win' ? 800 : 400 }}>
            <Named text={l.text} players={s.players} me={me} />
          </li>
        ))}
      </ol>
    </section>
  );

  return (
    <div ref={rootRef} className="flex flex-1 flex-col">
      {wide ? (
        <div className="grid flex-1 gap-3" style={{ gridTemplateColumns: 'minmax(0,1.25fr) minmax(360px,1fr)', height: wideH }}>
          <div className="flex min-h-0 flex-col gap-2 overflow-y-auto pr-1">
            {playersEl}
            {transitEl}
            {logsEl}
          </div>
          <div className="flex min-h-0 flex-col gap-2 overflow-y-auto">
            {myEl}
            {barEl}
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col gap-2">
          {playersEl}
          {transitEl}
          {myEl}
          {logsEl}
          {barEl}
        </div>
      )}
      {showRules && <RulesSheet onClose={() => setShowRules(false)} />}
    </div>
  );
}

function RulesSheet({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-[2px] md:items-center md:p-6" onClick={onClose}>
      <div
        className="w-full max-w-lg max-h-[85dvh] overflow-y-auto rounded-t-3xl md:rounded-3xl bg-[#FFFDF9] p-4 pb-5 safe-bottom shadow-2xl animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-2 flex items-center gap-2">
          <h3 className="text-base font-black text-[#2C241D]">暗电 · 规则速查</h3>
          <button type="button" onClick={onClose} className="ml-auto flex h-9 w-9 items-center justify-center rounded-xl bg-[#F3EDE2] text-[#786B5D]" aria-label="关闭">
            <X className="h-4 w-4" />
          </button>
        </div>
        <ul className="flex flex-col gap-1 rounded-xl bg-[#F7F3EC] px-3 py-2 text-[12px] leading-[20px] text-[#574C41]">
          <li><FsText rules text="身份保密，连队友也不知道是谁。潜伏战线任一人集齐 3 张红色情报、军情处任一人集齐 3 张蓝色情报，全阵营获胜；打酱油的完成机密任务单独获胜。" /></li>
          <li><FsText rules text="收到 3 张黑色情报立即牺牲。" /></li>
          <li><FsText rules text="回合：抽 2 张 → 可用功能牌 → 必须传出一张手牌当情报 → 还可以再用功能牌。" /></li>
          <li><FsText rules text="密电、文本从下一位开始依次传，每人决定收不收；没人收回到你面前必须收。直达只给指定的人，他不收就退回给你。" /></li>
          <li><FsText rules text="每到一站：传递时可用调虎离山、截获、锁定；到达时可用破译、退回；决定收不收时不能出牌。" /></li>
          <li><FsText rules text="识破可以识破识破；最后出的牌先结算（后发先至）。" /></li>
        </ul>
        <div className="mt-2 flex flex-col gap-1.5">
          {(Object.keys(FS_FUNC_NAMES) as FsFunc[]).map((f) => (
            <div key={f} className="flex items-start gap-2 text-[12px]">
              <img src={FS_FUNC_ART(f)} alt="" className="h-7 w-7 shrink-0 rounded-full bg-[#F6EBD3]" />
              <span className="w-[62px] shrink-0 font-black text-[#2C241D]">{FS_FUNC_NAMES[f]}</span>
              <span className="text-[#574C41] leading-[20px]"><FsText text={FS_FUNC_DESC[f]} /></span>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-[#8C7E6F]">角色技能暂未实现，打酱油的只用角色牌上的机密任务。</p>
      </div>
    </div>
  );
}
