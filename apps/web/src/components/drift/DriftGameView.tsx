import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  BookOpen, BriefcaseMedical, CloudRain, Compass, Droplet, Eye, Flame, Gem, Heart, HeartCrack, LifeBuoy, Moon, Package,
  Layers, Sailboat, Skull, Sun, Swords, TriangleAlert, Undo2, Waves, Wheat, Wind, X,
} from 'lucide-react';
import {
  DRIFT_CHARS,
  DRIFT_SEAS,
  DRIFT_SUPPLIES,
  DRIFT_SUPPLY_ORDER,
  driftMyRowMiles,
  driftSharkVictims,
  driftStrengthOf,
  type DriftAction,
  type DriftBond,
  type DriftCard,
  type DriftCharId,
  type DriftPlayerView,
  type DriftSeaKind,
  type DriftSupplyKind,
  type DriftView,
  type RoomState,
} from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { useLogMarker } from '../LogText';
import { RuleText, type RuleTerm } from '../RuleText';
import { EmoteButton } from '../EmoteBar';
import { sound } from '../../lib/sound';
import './drift.css';

interface Props {
  room: RoomState;
  view: DriftView;
  mySeatIndex: number | null;
  onAction: (action: DriftAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
}

const SUPPLY_ICON: Record<DriftSupplyKind, (size: number) => ReactNode> = {
  water: (s) => <Droplet size={s} />,
  ration: (s) => <Wheat size={s} />,
  oar: (s) => <Sailboat size={s} />,
  harpoon: (s) => <Swords size={s} />,
  buoy: (s) => <LifeBuoy size={s} />,
  medkit: (s) => <BriefcaseMedical size={s} />,
  flare: (s) => <Flame size={s} />,
  treasure: (s) => <Gem size={s} />,
};

const SEA_ICON: Record<DriftSeaKind, (size: number) => ReactNode> = {
  gulls: (s) => <Wind size={s} />,
  calm: (s) => <Moon size={s} />,
  sun: (s) => <Sun size={s} />,
  wave: (s) => <Waves size={s} />,
  sharks: (s) => <TriangleAlert size={s} />,
  current: (s) => <Undo2 size={s} />,
  crate: (s) => <Package size={s} />,
  rain: (s) => <CloudRain size={s} />,
};

/** A painted asset that falls back to the vector icon until (or unless) the file exists. */
function Painted({ src, alt, className, fallback }: { src: string; alt: string; className?: string; fallback: ReactNode }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <>{fallback}</>;
  return <img src={src} alt={alt} className={className} draggable={false} onError={() => setFailed(true)} />;
}

const charArt = (id: DriftCharId) => `/assets/drift/char-${id}.webp`;

const dImg = (name: string) => <img src={`/assets/drift/${name}.webp`} alt="" draggable={false} />;
/** Words in skill / supply / sea text that get their icon or a colour (RuleText). */
const DRIFT_TERMS: readonly RuleTerm[] = [
  { match: '体力', icon: dImg('stat-stamina'), bg: '#fde4e1', fg: '#9f2d2d' },
  { match: '力量', icon: dImg('stat-strength'), bg: '#f3e6d8', fg: '#6b3f1d' },
  { match: ['航程', '海里'], icon: dImg('stat-miles'), bg: '#dcebf7', fg: '#1e4f73' },
  { match: '手牌', icon: dImg('stat-hand'), bg: '#ece7dc', fg: '#4a3f30' },
  { match: ['掌舵者', '掌舵', '抢舵', '转舵'], icon: dImg('stat-helm'), bg: '#e2ecef', fg: '#1e5a7a' },
  { match: '牵挂', icon: dImg('stat-love'), bg: '#fde7ef', fg: '#9d2b5a' },
  { match: ['宿怨', '记恨'], icon: dImg('stat-hate'), bg: '#ebe4f3', fg: '#4b2e6e' },
  ...(['water', 'ration', 'oar', 'harpoon', 'buoy', 'medkit', 'flare', 'treasure'] as const).map(
    (k): RuleTerm => ({ match: DRIFT_SUPPLIES[k].name, icon: dImg(`supply-${k}`), bg: '#f4efe3', fg: '#4a3a22' }),
  ),
  { match: '口粮', bg: '#efe6cf', fg: '#6a5321' },
  { match: ['清晨', '白天', '黄昏', '入夜'], bg: '#1e3a4c', fg: '#f3e3b3' },
];
const DriftText = ({ text }: { text: string }) => <RuleText text={text} terms={DRIFT_TERMS} />;

type Detail =
  | { kind: 'seat'; seat: number }
  | { kind: 'supply'; card: DriftCard }
  | { kind: 'sea'; sea: DriftSeaKind };

type Mode =
  | null
  | { kind: 'use'; cardId: string }
  | { kind: 'give'; cardId: string }
  | { kind: 'grab' }
  | { kind: 'skill' }
  | { kind: 'peek'; target: number }
  | { kind: 'wave' }
  | { kind: 'sharks' }
  | { kind: 'crate'; picks: number[] };

function SupplyChip({ card, selected, onClick, disabled }: { card: DriftCard; selected?: boolean; onClick?: () => void; disabled?: boolean }) {
  const def = DRIFT_SUPPLIES[card.kind];
  return (
    <button
      type="button"
      className="drift-card"
      data-kind={card.kind}
      data-selected={selected || undefined}
      disabled={disabled || !onClick}
      onClick={onClick}
      title={def.desc}
    >
      <span className="drift-card-icon">
        <Painted src={`/assets/drift/supply-${card.kind}.webp`} alt="" className="drift-card-img" fallback={SUPPLY_ICON[card.kind](18)} />
      </span>
      <span className="drift-card-name">{def.name}{card.kind === 'treasure' ? ` ${card.value}` : ''}</span>
    </button>
  );
}

type StatKind = 'strength' | 'stamina' | 'stamina-empty' | 'hand' | 'helm' | 'love' | 'hate' | 'miles';

const STAT_LABEL: Record<StatKind, string> = {
  strength: '力量', stamina: '体力', 'stamina-empty': '失去的体力', hand: '手牌', helm: '掌舵', love: '牵挂', hate: '宿怨', miles: '航程',
};

const STAT_FALLBACK: Record<StatKind, (size: number) => ReactNode> = {
  strength: (s) => <Swords size={s} />,
  stamina: (s) => <Heart size={s} className="drift-heart-full" />,
  'stamina-empty': (s) => <Heart size={s} className="drift-heart-empty" />,
  hand: (s) => <Layers size={s} />,
  helm: (s) => <Compass size={s} />,
  love: (s) => <Heart size={s} />,
  hate: (s) => <HeartCrack size={s} />,
  miles: (s) => <Compass size={s} />,
};

/** A painted attribute icon (stat-*.webp) standing in for words such as 「力量」. */
function StatIcon({ kind, size = 16 }: { kind: StatKind; size?: number }) {
  return (
    <span className="drift-stat-icon" style={{ width: size, height: size }} title={STAT_LABEL[kind]}>
      <Painted src={`/assets/drift/stat-${kind}.webp`} alt={STAT_LABEL[kind]} className="drift-stat-img" fallback={STAT_FALLBACK[kind](size - 2)} />
    </span>
  );
}

function Hearts({ hp, max, size = 14 }: { hp: number; max: number; size?: number }) {
  return (
    <span className="drift-hearts" aria-label={`体力 ${hp} / ${max}`}>
      {Array.from({ length: max }, (_, i) => (
        <StatIcon key={i} kind={i < hp ? 'stamina' : 'stamina-empty'} size={size} />
      ))}
    </span>
  );
}

export function DriftGameView({ view: v, mySeatIndex, onAction, onEmote }: Props) {
  const me = v.players.find((p) => p.seatIndex === mySeatIndex) ?? null;
  const done = v.phase === 'finished';
  const myTurn = !done && me !== null && me.alive && v.actor === me.seatIndex;
  const [mode, setMode] = useState<Mode>(null);
  const [want, setWant] = useState<DriftSupplyKind | ''>('');
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [salvageOpen, setSalvageOpen] = useState(false);
  const [detail, setDetail] = useState<Detail | null>(null);

  const mark = useLogMarker(
    v.players.map((p) => ({ name: p.nickname, color: DRIFT_CHARS[p.char].color })),
    [
      ...Object.values(DRIFT_SUPPLIES).map((x) => x.name),
      ...Object.values(DRIFT_SEAS).map((x) => x.name),
      '口粮', '船舵', '救生圈', '信号弹',
    ],
  );
  const nameOf = (seat: number) => v.players.find((p) => p.seatIndex === seat)?.nickname ?? `座位 ${seat + 1}`;
  const charOf = (seat: number) => {
    const p = v.players.find((x) => x.seatIndex === seat);
    return p ? DRIFT_CHARS[p.char].name : '';
  };  /** A passenger's name in their character colour with a tiny portrait, for "whose turn" lines. */
  const whoChip = (seat: number) => {
    const p = v.players.find((x) => x.seatIndex === seat);
    if (!p) return <b>{nameOf(seat)}</b>;
    return (
      <span className="drift-who" style={{ ['--drift-char' as string]: DRIFT_CHARS[p.char].color }}>
        <Painted src={charArt(p.char)} alt="" className="drift-who-img" fallback={null} />
        {p.nickname}
        {seat === mySeatIndex ? '（你）' : ''}
      </span>
    );
  };


  // Reset any half-made choice when the turn moves on.
  const turnKey = `${v.phase}-${v.day}-${v.actor}-${v.turn}-${v.seaCard?.id ?? ''}`;
  useEffect(() => {
    setMode(null);
    setSelected(null);
    setWant('');
  }, [turnKey]);

  const wasMyTurn = useRef(false);
  useEffect(() => {
    if (myTurn && !wasMyTurn.current) sound.playStep();
    setSalvageOpen(myTurn && v.phase === 'salvage');
    wasMyTurn.current = myTurn;
  }, [myTurn, v.phase]);
  const wasDone = useRef(done);
  useEffect(() => {
    if (done && !wasDone.current) sound.playWin();
    wasDone.current = done;
  }, [done]);

  const send = async (action: DriftAction) => {
    if (busy) return;
    setBusy(true);
    try {
      await onAction(action);
      setMode(null);
      setSelected(null);
    } finally {
      setBusy(false);
    }
  };

  const alive = v.players.filter((p) => p.alive);
  const sharkVictims = useMemo(() => driftSharkVictims(v), [v]);

  /** Seats the current choice can land on. */
  const targets = useMemo<Set<number>>(() => {
    if (!mode || !me) return new Set();
    const others = alive.filter((p) => p.seatIndex !== me.seatIndex);
    switch (mode.kind) {
      case 'use':
        return new Set(alive.map((p) => p.seatIndex));
      case 'give':
        return new Set(others.map((p) => p.seatIndex));
      case 'grab':
        return new Set(others.filter((p) => p.handCount > 0).map((p) => p.seatIndex));
      case 'skill':
        return new Set((me.char === 'medic' ? alive : others).map((p) => p.seatIndex));
      case 'wave':
        return new Set(others.map((p) => p.seatIndex));
      case 'sharks':
        return new Set(sharkVictims);
      case 'crate':
        return new Set(alive.map((p) => p.seatIndex));
      default:
        return new Set();
    }
  }, [mode, me, alive, sharkVictims]);

  const onSeat = (seat: number) => {
    if (!mode || !targets.has(seat) || busy) return;
    switch (mode.kind) {
      case 'use':
        void send({ type: 'use', cardId: mode.cardId, target: seat });
        return;
      case 'give':
        void send({ type: 'give', cardId: mode.cardId, target: seat });
        return;
      case 'grab':
        void send(want && me?.char === 'smith' ? { type: 'grab', target: seat, want } : { type: 'grab', target: seat });
        return;
      case 'skill':
        if (me?.char === 'teller') setMode({ kind: 'peek', target: seat });
        else void send({ type: 'skill', target: seat });
        return;
      case 'wave':
      case 'sharks':
        void send({ type: 'resolve', target: seat });
        return;
      case 'crate': {
        const picks = [...mode.picks, seat];
        if (picks.length >= 2) void send({ type: 'resolve', give: picks });
        else setMode({ kind: 'crate', picks });
        return;
      }
    }
  };

  const myHand = me?.hand ?? [];
  const selectedCard = myHand.find((c) => c.id === selected) ?? null;
  const myLove = me?.love ?? null;
  const myHate = me?.hate ?? null;

  // ---- prompt ------------------------------------------------------------------------------
  let prompt: string;
  if (done) {
    prompt = { landed: '靠岸了！看看每个人藏着的牵挂与宿怨。', adrift: '一艘货船救起了幸存者。', last: '只剩一人被救起。', wiped: '小艇上一个人也没剩下。' }[v.endReason ?? 'landed'];
  } else if (!me) {
    prompt = '旁观中：只能看到公开的信息。';
  } else if (!me.alive) {
    prompt = '你已葬身雾海，但牵挂与宿怨仍会在终局计分。';
  } else if (!myTurn) {
    const who = v.actor !== null ? `${nameOf(v.actor)}（${charOf(v.actor)}）` : '';
    prompt = v.phase === 'salvage' ? `等待${who}挑选漂流物…` : v.phase === 'day' ? `等待${who}行动…` : `等待掌舵的${who}应对海况…`;
  } else if (mode) {
    const hint: Record<string, string> = {
      use: '点一名乘客，把这件补给用在对方身上（也可以点自己）。',
      give: '点一名乘客，把这张牌悄悄塞给对方。',
      grab: '点一名乘客，和对方比力量：你更大就抢走一张牌，否则你体力 -1。',
      skill: me.char === 'medic' ? '点一名乘客为其包扎（可以点自己）。' : '点一名乘客，暗中打听对方的心事。',
      peek: '想打听对方的哪一件心事？',
      wave: '巨浪打来：点一名其他乘客，对方失去 2 点体力。',
      sharks: '几个人一样虚弱：点一人承受鲨鳍。',
      crate: mode.kind === 'crate' && mode.picks.length === 1 ? `第一件给了${nameOf(mode.picks[0])}，再点一人拿第二件。` : '木箱里有两件补给，依次点两名乘客（可以重复、可以是自己）。',
    };
    prompt = hint[mode.kind];
  } else if (v.phase === 'salvage') {
    prompt = '清晨打捞：从漂流物里挑一件。';
  } else if (v.phase === 'day') {
    prompt = '白天行动：划桨、使用手牌、抢夺、夺舵，或者按兵不动。';
  } else {
    prompt = '你在掌舵：处理这张海况，或花 1 点体力转舵换一张。';
  }

  // ---- seat cards -------------------------------------------------------------------------
  const knownAbout = (seat: number, which: DriftBond) => v.intel.find((i) => i.seat === seat && i.which === which);

  const seatCard = (p: DriftPlayerView) => {
    const strength = driftStrengthOf(p.char, p.hp, false);
    const def = DRIFT_CHARS[p.char];
    const isTarget = targets.has(p.seatIndex);
    const loveIntel = knownAbout(p.seatIndex, 'love');
    const hateIntel = knownAbout(p.seatIndex, 'hate');
    return (
      <button
        key={p.seatIndex}
        type="button"
        className="drift-seat"
        data-dead={!p.alive || undefined}
        data-actor={v.actor === p.seatIndex && !done ? true : undefined}
        data-target={isTarget || undefined}
        data-game-pick={isTarget || undefined}
        data-me={p.seatIndex === mySeatIndex || undefined}
        onClick={() => (isTarget ? onSeat(p.seatIndex) : setDetail({ kind: 'seat', seat: p.seatIndex }))}
        disabled={busy && isTarget}
        aria-label={`${p.nickname}，${def.name}，点开看详情`}
        style={{ ['--drift-char' as string]: def.color }}
      >
        {v.actor === p.seatIndex && !done && (
          <span className="drift-seat-turn" data-me={p.seatIndex === mySeatIndex || undefined}>
            {p.seatIndex === mySeatIndex ? '轮到你' : v.phase === 'dusk' ? '处理海况' : v.phase === 'salvage' ? '挑选中' : '行动中'}
          </span>
        )}
        <div className="drift-seat-head">
          <span className="drift-portrait">
            <Painted src={charArt(p.char)} alt={def.name} className="drift-portrait-img" fallback={<span className="drift-portrait-fallback">{def.name.slice(-1)}</span>} />
            <AvatarBadge seat={p.seatIndex} avatarId={p.avatarId} size="sm" className="drift-portrait-avatar" />
          </span>
          <div className="drift-seat-names">
            <span className="drift-seat-nick">{p.nickname}{p.seatIndex === mySeatIndex ? '（你）' : ''}</span>
            <span className="drift-seat-char">{def.name}</span>
          </div>
        </div>
        <div className="drift-seat-stats">
          {p.alive ? (
            <>
              <span className="drift-stat"><StatIcon kind="strength" />{strength}</span>
              <Hearts hp={p.hp} max={p.maxHp} />
              <span className="drift-stat"><StatIcon kind="hand" />{p.handCount}</span>
            </>
          ) : (
            <span className="drift-dead"><Skull size={13} /> 第 {p.diedDay} 天遇难</span>
          )}
        </div>
        <div className="drift-seat-tags">
          {v.helm === p.seatIndex && p.alive && <span className="drift-tag" data-tone="helm"><StatIcon kind="helm" size={14} />掌舵</span>}
          {!done && p.seatIndex !== mySeatIndex && myLove === p.seatIndex && <span className="drift-tag" data-tone="love"><StatIcon kind="love" size={14} />你的牵挂</span>}
          {!done && p.seatIndex !== mySeatIndex && myHate === p.seatIndex && <span className="drift-tag" data-tone="hate"><StatIcon kind="hate" size={14} />你的宿怨</span>}
          {!done && (loveIntel || hateIntel) && <span className="drift-tag" data-tone="intel"><Eye size={12} />听到过心事</span>}
          {done && p.love !== null && p.hate !== null && (
            <>
              <span className="drift-tag" data-tone="love"><StatIcon kind="love" size={14} />{nameOf(p.love)}</span>
              <span className="drift-tag" data-tone="hate"><StatIcon kind="hate" size={14} />{nameOf(p.hate)}</span>
            </>
          )}
        </div>
      </button>
    );
  };

  // ---- action dock ------------------------------------------------------------------------
  const dayButtons = me && myTurn && v.phase === 'day' && (
    <div className="drift-actions">
      <button type="button" className="drift-btn" data-tone="primary" disabled={busy} onClick={() => void send({ type: 'row' })}>
        划桨 +{driftMyRowMiles(me)}
      </button>
      <button type="button" className="drift-btn" disabled={busy || !alive.some((p) => p.seatIndex !== me.seatIndex && p.handCount > 0)} onClick={() => setMode({ kind: 'grab' })}>
        抢夺
      </button>
      {v.helm !== me.seatIndex && (
        <button type="button" className="drift-btn" disabled={busy} onClick={() => void send({ type: 'seize' })} title="和掌舵者比力量，赢了你来掌舵，输了体力 -1">
          夺舵（对方力量 {(() => { const h = v.players.find((p) => p.seatIndex === v.helm); return h ? driftStrengthOf(h.char, h.hp, false) : '?'; })()}+）
        </button>
      )}
      {DRIFT_CHARS[me.char].active && (
        <button
          type="button"
          className="drift-btn"
          data-tone="skill"
          disabled={busy}
          onClick={() => (me.char === 'fisher' ? void send({ type: 'skill' }) : setMode({ kind: 'skill' }))}
        >
          {DRIFT_CHARS[me.char].skill}
        </button>
      )}
      <button type="button" className="drift-btn" data-tone="quiet" disabled={busy} onClick={() => void send({ type: 'wait' })}>
        观望
      </button>
      {mode?.kind === 'grab' && me.char === 'smith' && (
        <label className="drift-want">
          点名要
          <select value={want} onChange={(e) => setWant(e.target.value as DriftSupplyKind | '')}>
            <option value="">随机</option>
            {DRIFT_SUPPLY_ORDER.map((k) => (
              <option key={k} value={k}>{DRIFT_SUPPLIES[k].name}</option>
            ))}
          </select>
        </label>
      )}
      {mode?.kind === 'peek' && (
        <>
          <button type="button" className="drift-btn" data-tone="skill" disabled={busy} onClick={() => void send({ type: 'skill', target: mode.target, which: 'love' })}>打听牵挂</button>
          <button type="button" className="drift-btn" data-tone="skill" disabled={busy} onClick={() => void send({ type: 'skill', target: mode.target, which: 'hate' })}>打听宿怨</button>
        </>
      )}
      {mode && (
        <button type="button" className="drift-btn" data-tone="quiet" onClick={() => setMode(null)}>取消</button>
      )}
    </div>
  );

  const cardButtons = me && myTurn && v.phase === 'day' && selectedCard && (
    <div className="drift-actions">
      <p className="drift-selected-desc">
        <b>{DRIFT_SUPPLIES[selectedCard.kind].name}{selectedCard.kind === 'treasure' ? ` · ${selectedCard.value} 分` : ''}</b>　<DriftText text={DRIFT_SUPPLIES[selectedCard.kind].desc} />
      </p>
      {(selectedCard.kind === 'water' || selectedCard.kind === 'ration' || selectedCard.kind === 'medkit') && (
        <>
          <button type="button" className="drift-btn" data-tone="primary" disabled={busy || me.hp >= me.maxHp} onClick={() => void send({ type: 'use', cardId: selectedCard.id, target: me.seatIndex })}>
            自己用（+{selectedCard.kind === 'medkit' ? 2 : 1}）
          </button>
          <button type="button" className="drift-btn" disabled={busy} onClick={() => setMode({ kind: 'use', cardId: selectedCard.id })}>用在别人身上</button>
        </>
      )}
      {selectedCard.kind === 'flare' && (
        <button type="button" className="drift-btn" data-tone="primary" disabled={busy} onClick={() => void send({ type: 'use', cardId: selectedCard.id })}>打出（航程 +2）</button>
      )}
      {alive.length > 1 && (
        <button type="button" className="drift-btn" disabled={busy} onClick={() => setMode({ kind: 'give', cardId: selectedCard.id })}>送给别人</button>
      )}
      <button type="button" className="drift-btn" data-tone="quiet" onClick={() => { setSelected(null); setMode(null); }}>收起</button>
    </div>
  );

  const duskButtons = me && myTurn && v.phase === 'dusk' && v.seaCard && (
    <div className="drift-actions">
      {v.seaCard.kind === 'wave' && <button type="button" className="drift-btn" data-tone="primary" disabled={busy} onClick={() => setMode({ kind: 'wave' })}>指定受浪者</button>}
      {v.seaCard.kind === 'sharks' && sharkVictims.length > 1 && <button type="button" className="drift-btn" data-tone="primary" disabled={busy} onClick={() => setMode({ kind: 'sharks' })}>指定一人</button>}
      {v.seaCard.kind === 'crate' && <button type="button" className="drift-btn" data-tone="primary" disabled={busy} onClick={() => setMode({ kind: 'crate', picks: [] })}>分配木箱</button>}
      {!(v.seaCard.kind === 'wave' || v.seaCard.kind === 'crate' || (v.seaCard.kind === 'sharks' && sharkVictims.length > 1)) && (
        <button type="button" className="drift-btn" data-tone="primary" disabled={busy} onClick={() => void send({ type: 'resolve' })}>就这样吧</button>
      )}
      {!v.steered && me.hp >= 2 && (
        <button type="button" className="drift-btn" disabled={busy} onClick={() => void send({ type: 'steer' })}>转舵换一张（体力 -1）</button>
      )}
      {mode && <button type="button" className="drift-btn" data-tone="quiet" onClick={() => setMode(null)}>取消</button>}
    </div>
  );

  const left = Math.max(0, v.target - v.progress);
  const phaseLabel = done ? '终局' : v.phase === 'salvage' ? '清晨 · 打捞' : v.phase === 'day' ? '白天 · 行动' : '黄昏 · 海况';

  return (
    <div className="drift-game">
      <div className="drift-layout">
        <div className="drift-main">
          <section className="drift-panel drift-hud">
            <div className="drift-hud-top">
              <span className="drift-day">第 {v.day} 天</span>
              <span className="drift-pill">{phaseLabel}</span>
              <span className="drift-pill"><StatIcon kind="miles" size={14} />离陆地还有 {left} 海里</span>
              <span className="drift-pill" data-tone="muted">第 {v.maxDays} 天货船必经</span>
            </div>
            <div className="drift-track" aria-label={`航程 ${v.progress} / ${v.target}`}>
              {Array.from({ length: v.target + 1 }, (_, i) => (
                <span key={i} className="drift-track-cell" data-passed={i <= v.progress || undefined} data-land={i === v.target || undefined}>
                  {i === v.target ? (
                    <Painted src="/assets/drift/track-shore.webp" alt="陆地" className="drift-track-shore" fallback="岸" />
                  ) : i === v.progress ? (
                    <Painted src="/assets/drift/track-boat.webp" alt="小艇" className="drift-track-boat" fallback={<Sailboat size={16} />} />
                  ) : null}
                </span>
              ))}
            </div>
          </section>

          <section className="drift-panel drift-stage" data-phase={v.phase} data-myturn={myTurn || undefined}>
            {v.phase === 'dusk' && v.seaCard ? (
              <>
                <button type="button" className="drift-stage-art-btn" aria-label="查看海况详情" onClick={() => setDetail({ kind: 'sea', sea: v.seaCard!.kind })}>
                  <Painted
                    key={v.seaCard.kind}
                    src={`/assets/drift/sea-${v.seaCard.kind}.webp`}
                    alt={DRIFT_SEAS[v.seaCard.kind].name}
                    className="drift-stage-art"
                    fallback={<span className="drift-stage-icon" data-kind={v.seaCard.kind}>{SEA_ICON[v.seaCard.kind](30)}</span>}
                  />
                </button>
                <div className="drift-stage-body">
                  <span className="drift-stage-kicker">黄昏海况 · {whoChip(v.helm)} 掌舵</span>
                  <h3 className="drift-stage-title">{DRIFT_SEAS[v.seaCard.kind].name}</h3>
                  <p className="drift-stage-text" data-full><DriftText text={DRIFT_SEAS[v.seaCard.kind].desc} /></p>
                  <p className="drift-stage-note">处理完后每人吃一份口粮，没有就体力 -1。</p>
                </div>
              </>
            ) : v.phase === 'salvage' ? (
              <>
                <span className="drift-stage-icon" data-kind="salvage"><Package size={28} /></span>
                <div className="drift-stage-body">
                  <span className="drift-stage-kicker">清晨打捞 · 从掌舵者起依次挑一件</span>
                  <h3 className="drift-stage-title">{v.actor !== null ? (myTurn ? '轮到你挑选' : <>{whoChip(v.actor)} 正在挑选</>) : '打捞中'}</h3>
                  <div className="drift-stage-chips">
                    {v.salvage.map((c) => (
                      <button key={c.id} type="button" className="drift-mini-chip" data-kind={c.kind} onClick={() => setDetail({ kind: 'supply', card: c })}>
                        {DRIFT_SUPPLIES[c.kind].name}{c.kind === 'treasure' ? ` ${c.value}` : ''}
                      </button>
                    ))}
                  </div>
                  {myTurn && !salvageOpen && (
                    <button type="button" className="drift-btn drift-stage-btn" data-tone="primary" onClick={() => setSalvageOpen(true)}>打开漂流物</button>
                  )}
                </div>
              </>
            ) : (
              <>
                <span className="drift-stage-icon" data-kind={done ? 'end' : 'day'}>{done ? <Compass size={28} /> : <Sun size={28} />}</span>
                <div className="drift-stage-body">
                  <span className="drift-stage-kicker">{done ? '终局' : '白天行动 · 从掌舵者起每人做一件事'}</span>
                  <h3 className="drift-stage-title">
                    {done ? prompt : v.actor !== null ? (myTurn ? '轮到你行动' : <>轮到 {whoChip(v.actor)} 行动</>) : ''}
                  </h3>
                  {v.log.length > 0 && <p className="drift-stage-text">{mark(v.log[v.log.length - 1])}</p>}
                </div>
              </>
            )}
          </section>

          <section className="drift-seats">{v.players.map(seatCard)}</section>

          {done && (
            <section className="drift-panel">
              <h3 className="drift-h">终局计分</h3>
              <div className="drift-final">
                {[...v.scores].sort((a, b) => b.total - a.total).map((sc, rank) => {
                  const p = v.players.find((x) => x.seatIndex === sc.seat)!;
                  const def = DRIFT_CHARS[p.char];
                  const bond = (kind: 'love' | 'hate', target: number | null, pts: number) => (
                    <span className="drift-sc-chip" data-tone={kind} data-miss={pts ? undefined : true}>
                      <StatIcon kind={kind} size={16} />
                      <b>{kind === 'love' ? '牵挂' : '宿怨'}</b>
                      <span className="drift-sc-who">{target !== null ? nameOf(target) : '—'}</span>
                      <em>{pts ? `+${pts}` : kind === 'love' ? '对方遇难' : '对方生还'}</em>
                    </span>
                  );
                  return (
                    <div key={sc.seat} className="drift-final-card" data-rank={rank + 1} data-me={sc.seat === mySeatIndex || undefined} style={{ ['--drift-char' as string]: def.color }}>
                      <div className="drift-final-head">
                        <span className="drift-final-rank">{rank + 1}</span>
                        <Painted src={charArt(p.char)} alt={def.name} className="drift-final-portrait" fallback={null} />
                        <span className="drift-final-names">
                          <span className="drift-final-nick">{p.nickname}{sc.seat === mySeatIndex ? '（你）' : ''}</span>
                          <span className="drift-final-char">{def.name}</span>
                        </span>
                        <span className="drift-final-total"><b>{sc.total}</b>分</span>
                      </div>
                      <div className="drift-final-chips">
                        <span className="drift-sc-chip" data-tone="survive" data-miss={sc.survival ? undefined : true}>
                          <StatIcon kind="stamina" size={16} />
                          <b>{sc.survival ? '生还' : '遇难'}</b>
                          <em>{sc.survival ? `+${sc.survival}` : p.diedDay ? `第 ${p.diedDay} 天` : '—'}</em>
                        </span>
                        {bond('love', p.love, sc.love)}
                        {bond('hate', p.hate, sc.hate)}
                        <span className="drift-sc-chip" data-tone="treasure" data-miss={sc.treasure ? undefined : true}>
                          <img src="/assets/drift/supply-treasure.webp" alt="" className="drift-sc-img" />
                          <b>珍宝</b>
                          <em>{sc.treasure ? `+${sc.treasure}` : '0'}</em>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {me && me.alive && !done && (
            <section className="drift-panel drift-mine">
              <div className="drift-mine-top">
                <Painted src={charArt(me.char)} alt={DRIFT_CHARS[me.char].name} className="drift-mine-portrait" fallback={null} />
                <div className="drift-mine-head">
                  <span className="drift-h">你是{DRIFT_CHARS[me.char].name}</span>
                  <span className="drift-skill">「{DRIFT_CHARS[me.char].skill}」<DriftText text={DRIFT_CHARS[me.char].skillDesc} /></span>
                </div>
              </div>
              <div className="drift-secret">
                <span data-bond="love"><Heart size={13} /> 暗中牵挂：{myLove !== null ? `${nameOf(myLove)}（${charOf(myLove)}）` : '—'}，对方活着上岸 +4</span>
                <span data-bond="hate"><HeartCrack size={13} /> 暗中记恨：{myHate !== null ? `${nameOf(myHate)}（${charOf(myHate)}）` : '—'}，对方葬身大海 +4</span>
              </div>
              <div className="drift-cards">
                {myHand.length === 0 && <span className="drift-empty">两手空空</span>}
                {myHand.map((c) => (
                  <SupplyChip
                    key={c.id}
                    card={c}
                    selected={selected === c.id}
                    onClick={myTurn && v.phase === 'day' ? () => { setSelected(selected === c.id ? null : c.id); setMode(null); } : () => setDetail({ kind: 'supply', card: c })}
                  />
                ))}
              </div>
            </section>
          )}

          <div className="drift-dock">
            <div className="drift-prompt-row">
              <p className="drift-prompt">{prompt}</p>
              <div className="drift-util">
                <RulesButton />
                {me && <EmoteButton onSend={onEmote} />}
              </div>
            </div>
            {cardButtons || dayButtons || duskButtons}
          </div>
        </div>

        <aside className="drift-panel drift-log">
          <h3 className="drift-h">航海日志</h3>
          <ol>
            {[...v.log].reverse().map((line, i) => (
              <li key={`${v.log.length - i}`} data-day={line.startsWith('——') || undefined}>{mark(line)}</li>
            ))}
          </ol>
        </aside>
      </div>

      {detail && (
        <DetailSheet
          detail={detail}
          view={v}
          mySeatIndex={mySeatIndex}
          nameOf={nameOf}
          onClose={() => setDetail(null)}
        />
      )}

      {salvageOpen && myTurn && v.phase === 'salvage' && (
        <div className="drift-glass-backdrop" onClick={() => setSalvageOpen(false)}>
          <div className="drift-glass" role="dialog" aria-label="挑选漂流物" onClick={(e) => e.stopPropagation()}>
            <div className="drift-glass-head">
              <h3>清晨打捞 · 挑一件</h3>
              <button type="button" className="drift-icon-btn" aria-label="先看看牌桌" onClick={() => setSalvageOpen(false)}><X className="h-4 w-4" /></button>
            </div>
            <p className="drift-glass-sub">从掌舵者起依次挑选，最后剩下的一件会漂走。</p>
            <div className="drift-glass-grid">
              {v.salvage.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="drift-offer"
                  data-kind={c.kind}
                  disabled={busy}
                  onClick={() => void send({ type: 'pick', cardId: c.id })}
                >
                  <span className="drift-offer-art">
                    <Painted src={`/assets/drift/supply-${c.kind}.webp`} alt="" className="drift-offer-img" fallback={SUPPLY_ICON[c.kind](30)} />
                  </span>
                  <span className="drift-offer-name">{DRIFT_SUPPLIES[c.kind].name}{c.kind === 'treasure' ? ` · ${c.value} 分` : ''}</span>
                  <span className="drift-offer-desc"><DriftText text={DRIFT_SUPPLIES[c.kind].desc} /></span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DetailSheet({ detail, view: v, mySeatIndex, nameOf, onClose }: {
  detail: Detail;
  view: DriftView;
  mySeatIndex: number | null;
  nameOf: (seat: number) => string;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  let body: ReactNode = null;
  let title = '';
  if (detail.kind === 'seat') {
    const p = v.players.find((x) => x.seatIndex === detail.seat);
    if (!p) return null;
    const def = DRIFT_CHARS[p.char];
    const me = v.players.find((x) => x.seatIndex === mySeatIndex) ?? null;
    const isMe = p.seatIndex === mySeatIndex;
    const hasHarpoon = isMe && !!p.hand?.some((c) => c.kind === 'harpoon');
    const strength = driftStrengthOf(p.char, p.hp, hasHarpoon);
    const intel = v.intel.filter((i) => i.seat === p.seatIndex);
    title = `${p.nickname}${isMe ? '（你）' : ''}`;
    body = (
      <>
        <div className="drift-detail-hero">
          <Painted src={charArt(p.char)} alt={def.name} className="drift-detail-portrait" fallback={<span className="drift-portrait-fallback drift-detail-portrait" style={{ background: def.color }}>{def.name.slice(-1)}</span>} />
          <div>
            <p className="drift-detail-role">{def.name}</p>
            <p className="drift-detail-skill"><b>「{def.skill}」</b><DriftText text={def.skillDesc} /></p>
          </div>
        </div>
        <ul className="drift-detail-stats">
          <li><StatIcon kind="strength" size={20} /><b>力量 {strength}</b><span>基础 {def.strength}；握着鱼叉 +2，体力只剩 1 时 -1。{isMe ? '' : '对方手里有没有鱼叉，你看不到。'}</span></li>
          <li><StatIcon kind="stamina" size={20} /><b>体力 {p.alive ? `${p.hp} / ${p.maxHp}` : '0'}</b><span>{p.alive ? '归零就会遇难。入夜没有口粮会掉 1 点。' : `第 ${p.diedDay} 天遇难。`}</span></li>
          <li><StatIcon kind="hand" size={20} /><b>手牌 {p.handCount} 张</b><span>{isMe ? '你的手牌在下方。' : '别人的手牌不公开，抢夺时随机拿走一张。'}</span></li>
          {v.helm === p.seatIndex && p.alive && <li><StatIcon kind="helm" size={20} /><b>掌舵</b><span>清晨和白天从掌舵者开始，黄昏由掌舵者处理海况。</span></li>}
          {me && !isMe && me.love === p.seatIndex && <li><StatIcon kind="love" size={20} /><b>你的牵挂</b><span>对方活着上岸，你 +4。</span></li>}
          {me && !isMe && me.hate === p.seatIndex && <li><StatIcon kind="hate" size={20} /><b>你的宿怨</b><span>对方葬身大海，你 +4。</span></li>}
          {isMe && p.love !== null && <li><StatIcon kind="love" size={20} /><b>牵挂 {nameOf(p.love)}</b><span>对方活着上岸，你 +4。</span></li>}
          {isMe && p.hate !== null && <li><StatIcon kind="hate" size={20} /><b>宿怨 {nameOf(p.hate)}</b><span>对方葬身大海，你 +4。</span></li>}
          {intel.map((i) => (
            <li key={i.which}><Eye size={18} /><b>{i.which === 'love' ? '牵挂' : '记恨'} {nameOf(i.target)}</b><span>{v.phase === 'finished' ? '终局公开。' : '说书人打听到的心事。'}</span></li>
          ))}
        </ul>
        <p className="drift-detail-foot">战绩：划桨 {p.stats.rowed} 海里 · 抢夺 {p.stats.grabWins}/{p.stats.grabs} 次得手 · 照料别人 {p.stats.fed} 次</p>
      </>
    );
  } else if (detail.kind === 'supply') {
    const def = DRIFT_SUPPLIES[detail.card.kind];
    title = `${def.name}${detail.card.kind === 'treasure' ? ` · ${detail.card.value} 分` : ''}`;
    body = (
      <div className="drift-detail-hero">
        <span className="drift-detail-icon">
          <Painted src={`/assets/drift/supply-${detail.card.kind}.webp`} alt="" className="drift-offer-img" fallback={SUPPLY_ICON[detail.card.kind](36)} />
        </span>
        <div>
          <p className="drift-detail-skill"><DriftText text={def.desc} /></p>
          <p className="drift-detail-foot"><DriftText text={def.food ? '算作口粮：入夜自动吃掉一份（干粮优先，烈日只能喝淡水）。' : '握在手里就生效的物品不用打出；可以在白天送给别人。'} /></p>
        </div>
      </div>
    );
  } else {
    const def = DRIFT_SEAS[detail.sea];
    title = def.name;
    body = (
      <>
        <Painted src={`/assets/drift/sea-${detail.sea}.webp`} alt={def.name} className="drift-detail-sea" fallback={null} />
        <p className="drift-detail-skill"><DriftText text={def.desc} /></p>
        <p className="drift-detail-foot"><DriftText text="掌舵者可以花 1 点体力转舵，换一张海况（每晚一次）。处理完后每人吃一份口粮。" /></p>
      </>
    );
  }

  return (
    <div className="drift-glass-backdrop" onClick={onClose}>
      <div className="drift-glass drift-detail" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="drift-glass-head">
          <h3>{title}</h3>
          <button type="button" className="drift-icon-btn" aria-label="关闭" onClick={onClose}><X className="h-4 w-4" /></button>
        </div>
        {body}
      </div>
    </div>
  );
}

function RulesButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="drift-icon-btn" aria-label="查看规则">
        <BookOpen className="h-4 w-4" />
      </button>
      {open && (
        <div className="drift-rules-backdrop" onClick={() => setOpen(false)}>
          <div className="drift-rules" role="dialog" aria-label="雾海孤舟规则" onClick={(e) => e.stopPropagation()}>
            <h3>雾海孤舟 · 规则</h3>
            <div className="drift-legend">
              {(['strength', 'stamina', 'hand', 'helm', 'love', 'hate', 'miles'] as StatKind[]).map((k) => (
                <span key={k}><StatIcon kind={k} size={18} />{STAT_LABEL[k]}</span>
              ))}
            </div>
            <ul>
              <li>每人暗中牵挂一位乘客、记恨另一位。终局时：自己活着上岸 +5，牵挂的人活着 +4，记恨的人遇难 +4，活着的人再加手中珍宝面值。</li>
              <li><b>清晨打捞</b>：翻开「在世人数 + 1」件漂流物，从掌舵者起每人挑一件，剩下的漂走。</li>
              <li><b>白天行动</b>：从掌舵者起每人做一件事——划桨推进航程；用掉或送出一张手牌；抢夺（力量大于对方才抢到一张，否则自己体力 -1）；夺舵（力量大于掌舵者就换你掌舵，否则体力 -1）；用角色特技；或观望。</li>
              <li><b>力量</b>：角色基础力量，握着鱼叉 +2，体力只剩 1 时 -1。别人手里有没有鱼叉，你看不到。</li>
              <li><b>黄昏海况</b>：掌舵者翻一张海况并处理，可以花 1 点体力转舵换一张（每晚一次）。之后每人吃一份口粮，没有就体力 -1；烈日那晚只能喝淡水。</li>
              <li>体力归零即遇难，手牌沉海。航程到达终点立刻靠岸；只剩一人或漂到第 12 天也会结束。</li>
            </ul>
            <button type="button" className="drift-btn" data-tone="primary" onClick={() => setOpen(false)}>知道了</button>
          </div>
        </div>
      )}
    </>
  );
}

export default DriftGameView;
