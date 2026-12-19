import {RoundExtras} from '../room/RoundExtras';
import { useEffect, useState } from 'react';
import {
  Archive,
  BookOpen,
  ChevronRight,
  Coins,
  Eye,
  FlaskConical,
  Hammer,
  Home,
  Layers,
  RotateCcw,
  ScrollText,
  Shuffle,
  Skull,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
import {
  CIT_CHAR_IDS,
  CIT_CHARACTERS,
  CIT_COLORS,
  CIT_COLOR_META,
  CIT_DISTRICTS,
  citDistrict,
  citTaxGold,
  type CitAction,
  type CitCharId,
  type CitColor,
  type CitEvent,
  type CitPublicPlayer,
  type CitView,
  type MatchResult,
} from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { useLogMarker, type LogMarker } from '../LogText';
import { CitCharNum, CitCharThumb, CitColorDots, CitCrownIcon, CitDistrictChip, CitHandCard, CitText } from './CitPieces';
import { AiMark } from '../AiMark';

/* ------------------------------------------------------------------ */
/* Secret character draft sheet: tap to look, confirm to take          */
/* ------------------------------------------------------------------ */

export function CitDraftSheet({
  view,
  me,
  busy,
  onAction,
  onHide,
}: {
  view: CitView;
  me: CitPublicPlayer | null;
  busy: boolean;
  onAction: (a: CitAction) => Promise<void>;
  onHide: () => void;
}) {
  const d = view.draft;
  const [sel, setSel] = useState<CitCharId | null>(null);
  if (!d || !d.myPool || d.currentSeat !== view.viewer) return null;
  const isDiscard = d.step === 'discard';
  const picked = sel !== null && d.myPool.includes(sel) ? sel : null;
  const mine = view.myCharacters ?? [];

  return (
    <div className="cit-modal-backdrop">
      <div className="cit-modal cit-sheet">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="cit-kicker">第 {view.round} 轮 · {isDiscard ? '暗弃角色' : '暗抽角色'}</span>
            <h3 className="cit-sheet-title">{isDiscard ? '挑 1 张角色暗弃，对手看不到' : '秘密选择你本轮的角色'}</h3>
          </div>
          <button type="button" onClick={onHide} className="cit-sheet-hide">
            <Eye className="w-3.5 h-3.5" />
            看牌桌
          </button>
        </div>

        {(d.faceUpDiscards.length > 0 || mine.length > 0) && (
          <div className="cit-sheet-facts">
            {d.faceUpDiscards.length > 0 && (
              <span>
                明置弃牌
                {d.faceUpDiscards.map((c) => (
                  <b key={c}>
                    {c} 号{CIT_CHARACTERS[c].name}
                  </b>
                ))}
              </span>
            )}
            {mine.length > 0 && (
              <span>
                你已选
                {mine.map((c) => (
                  <b key={c}>
                    {c} 号{CIT_CHARACTERS[c].name}
                  </b>
                ))}
              </span>
            )}
          </div>
        )}

        <div className="cit-draft-grid">
          {d.myPool.map((charId) => (
            <DraftCharCard
              key={charId}
              charId={charId}
              tax={me ? citTaxGold(me, charId) : 0}
              selected={picked === charId}
              onSelect={() => setSel(charId)}
            />
          ))}
        </div>

        <div className="cit-sheet-foot">
          <p className="cit-sheet-desc">
            {picked !== null ? (
              <>
                <b>
                  {picked} 号{CIT_CHARACTERS[picked].name}
                </b>
                ：<CitText text={CIT_CHARACTERS[picked].shortDesc} />
              </>
            ) : (
              '点一张角色查看能力，再确认。'
            )}
          </p>
          <button
            type="button"
            disabled={busy || picked === null}
            onClick={() =>
              picked !== null &&
              void onAction(isDiscard ? { type: 'draft_discard', charId: picked } : { type: 'draft_pick', charId: picked })
            }
            className={`cit-btn ${isDiscard ? 'cit-btn-dark' : 'cit-btn-primary'} w-full`}
          >
            {picked === null
              ? isDiscard
                ? '先选要暗弃的角色'
                : '先选一个角色'
              : `${isDiscard ? '暗弃' : '选择'} ${picked} 号${CIT_CHARACTERS[picked].name}`}
          </button>
        </div>
      </div>
    </div>
  );
}

function DraftCharCard({
  charId,
  tax,
  selected,
  onSelect,
}: {
  charId: CitCharId;
  tax: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const [err, setErr] = useState(false);
  const meta = CIT_CHARACTERS[charId];
  return (
    <button type="button" onClick={onSelect} className="cit-char-card" data-selected={selected || undefined}>
      <div className="cit-char-card-art">
        {!err ? (
          <img src={meta.art} alt={meta.name} draggable={false} onError={() => setErr(true)} />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <CitCharThumb charId={charId} size={56} />
          </div>
        )}
        <CitCharNum charId={charId} className="cit-char-card-num" />
        {tax > 0 && <span className="cit-char-card-tax">收税 +{tax}</span>}
      </div>
      <span className="cit-char-card-name">{meta.name}</span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Draw-2-keep-1 (Observatory: draw 3)                                 */
/* ------------------------------------------------------------------ */

export function CitDrawOfferSheet({
  view,
  busy,
  onKeep,
}: {
  view: CitView;
  busy: boolean;
  onKeep: (cardId: string) => Promise<void>;
}) {
  const [sel, setSel] = useState<number | null>(null);
  const offer = view.turn?.drawOffer;
  if (view.phase !== 'choose_draw' || !offer || offer.length === 0) return null;
  const me = view.players.find((p) => p.seatIndex === view.viewer);
  const picked = sel !== null && sel < offer.length ? offer[sel] : null;

  return (
    <div className="cit-modal-backdrop">
      <div className="cit-modal cit-sheet">
        <div>
          <span className="cit-kicker">摸牌</span>
          <h3 className="cit-sheet-title">摸到 {offer.length} 张，保留 1 张</h3>
          <p className="text-xs text-[#6f5f4d] mt-0.5">其余的放回牌库底。</p>
        </div>
        <div className="flex flex-wrap justify-center gap-2.5 py-1">
          {offer.map((cardId, idx) => {
            const dup = me ? me.city.some((d) => d.cardId === cardId) : false;
            return (
              <CitHandCard
                key={`${cardId}-${idx}`}
                cardId={cardId}
                playable
                selected={sel === idx}
                badge={dup ? '城里已有' : undefined}
                onClick={() => setSel(idx)}
              />
            );
          })}
        </div>
        <button
          type="button"
          disabled={busy || picked === null}
          onClick={() => picked && void onKeep(picked)}
          className="cit-btn cit-btn-primary w-full"
        >
          {picked ? `保留【${citDistrict(picked).name}】` : '先点一张要保留的牌'}
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Event text (feed + banners)                                         */
/* ------------------------------------------------------------------ */

const charName = (c: CitCharId) => `${c} 号${CIT_CHARACTERS[c].name}`;

export function citEventText(e: CitEvent, nameOf: (seat: number) => string): string {
  switch (e.kind) {
    case 'round_start':
      return `第 ${e.round} 轮开始 · ${nameOf(e.crownSeat)}持皇冠先选`;
    case 'call_char':
      return e.killed ? `${charName(e.charId)}已被刺杀，跳过回合` : `${charName(e.charId)}现身：${e.seat !== null ? nameOf(e.seat) : ''}`;
    case 'income':
      return `${nameOf(e.seat)}${e.mode === 'gold' ? `领取 ${e.amount} 枚金币` : `摸牌，留下 ${e.amount} 张`}`;
    case 'tax':
      return `${nameOf(e.seat)}收税 ${e.gold} 金`;
    case 'assassinate':
      return `${nameOf(e.by)}刺杀了${charName(e.targetChar)}`;
    case 'steal_declare':
      return `${nameOf(e.by)}盯上了${charName(e.targetChar)}的钱袋`;
    case 'steal_trigger':
      return `盗贼${nameOf(e.thief)}偷走${nameOf(e.victim)}全部 ${e.gold} 金`;
    case 'magician':
      return e.mode === 'swap'
        ? `${nameOf(e.seat)}与${nameOf(e.targetSeat!)}交换了全部手牌`
        : `${nameOf(e.seat)}换掉了 ${e.count} 张手牌`;
    case 'build':
      return `${nameOf(e.seat)}花 ${e.cost} 金建成【${citDistrict(e.cardId).name}】`;
    case 'destroy':
      return `${nameOf(e.by)}花 ${e.paid} 金拆掉了${nameOf(e.targetSeat)}的【${citDistrict(e.cardId).name}】`;
    case 'graveyard':
      return e.bought ? `${nameOf(e.seat)}用墓地花 1 金收回【${citDistrict(e.cardId).name}】` : `${nameOf(e.seat)}没有用墓地`;
    case 'lab':
      return `${nameOf(e.seat)}用实验室弃 1 张牌换 1 金`;
    case 'smithy':
      return `${nameOf(e.seat)}用铁匠铺花 2 金摸 3 张`;
    case 'crown':
      return `${nameOf(e.seat)}拿到皇冠`;
    case 'finish':
      return `终局：${nameOf(e.winnerSeat)}赢得富饶之城！`;
  }
}

function eventIcon(e: CitEvent) {
  const cls = 'w-3.5 h-3.5';
  switch (e.kind) {
    case 'round_start':
    case 'crown':
      return <CitCrownIcon size={15} />;
    case 'call_char':
      return <CitCharThumb charId={e.charId} size={20} className="cit-feed-thumb" />;
    case 'income':
      return e.mode === 'gold' ? <Coins className={cls} /> : <Layers className={cls} />;
    case 'tax':
      return <Coins className={cls} />;
    case 'assassinate':
      return <Skull className={cls} />;
    case 'steal_declare':
    case 'steal_trigger':
      return <Eye className={cls} />;
    case 'magician':
      return <Shuffle className={cls} />;
    case 'build':
      return <Hammer className={cls} />;
    case 'destroy':
      return <Swords className={cls} />;
    case 'graveyard':
      return <Archive className={cls} />;
    case 'lab':
    case 'smithy':
      return <FlaskConical className={cls} />;
    case 'finish':
      return <Trophy className={cls} />;
  }
}

function eventSeats(e: CitEvent): number[] {
  switch (e.kind) {
    case 'round_start':
      return [e.crownSeat];
    case 'call_char':
      return e.seat !== null ? [e.seat] : [];
    case 'assassinate':
    case 'steal_declare':
      return [e.by];
    case 'steal_trigger':
      return [e.thief, e.victim];
    case 'magician':
      return e.targetSeat !== undefined ? [e.seat, e.targetSeat] : [e.seat];
    case 'destroy':
      return [e.by, e.targetSeat];
    case 'finish':
      return [e.winnerSeat];
    default:
      return [e.seat];
  }
}

const eventTone = (e: CitEvent) =>
  e.kind === 'assassinate' || e.kind === 'destroy' || e.kind === 'steal_trigger'
    ? 'bad'
    : e.kind === 'build' || e.kind === 'finish'
      ? 'good'
      : undefined;

function FeedRow({ e, nameOf, mySeatIndex, mark }: { e: CitEvent; nameOf: (seat: number) => string; mySeatIndex: number | null; mark: LogMarker }) {
  const mine = mySeatIndex !== null && eventSeats(e).includes(mySeatIndex);
  return (
    <li className="cit-feed-row" data-tone={eventTone(e)} data-mine={mine || undefined}>
      <span className="cit-feed-icon">{eventIcon(e)}</span>
      <span className="cit-feed-text">{mark(citEventText(e, nameOf))}</span>
    </li>
  );
}

/** Compact feed card: the latest two events; tapping opens the full log in a frosted-glass popup. */
export function CitLogCard({ view, mySeatIndex }: { view: CitView; mySeatIndex: number | null }) {
  const [open, setOpen] = useState(false);
  const nameOf = (seat: number) =>
    seat === mySeatIndex ? '你' : view.players.find((p) => p.seatIndex === seat)?.nickname ?? `玩家${seat + 1}`;
  const mark = useLogMarker(
    [...view.players.filter((p) => p.seatIndex !== mySeatIndex).map((p) => ({ name: p.nickname })), ...(mySeatIndex !== null ? [{ name: '你', color: '#9A3412' }] : [])],
    (Object.keys(CIT_CHARACTERS) as unknown as CitCharId[]).map((c) => charName(Number(c) as CitCharId)),
  );
  const latest = view.events.slice(-2).reverse();
  return (
    <>
      <button type="button" className="cit-logcard" onClick={() => setOpen(true)}>
        <span className="cit-logcard-head">
          <ScrollText className="w-3.5 h-3.5" />
          城邦动态
          <span className="cit-logcard-round">第 {view.round} 轮</span>
          <span className="cit-logcard-more">
            全部
            <ChevronRight className="w-3.5 h-3.5" />
          </span>
        </span>
        {latest.length === 0 ? (
          <span className="cit-logcard-empty">对局即将开始…</span>
        ) : (
          <ol className="cit-feed cit-feed-compact">
            {latest.map((e) => (
              <FeedRow key={e.seq} e={e} nameOf={nameOf} mySeatIndex={mySeatIndex} mark={mark} />
            ))}
          </ol>
        )}
      </button>
      {open && <CitLogModal view={view} mySeatIndex={mySeatIndex} nameOf={nameOf} mark={mark} onClose={() => setOpen(false)} />}
    </>
  );
}

function CitLogModal({
  view,
  mySeatIndex,
  nameOf,
  mark,
  onClose,
}: {
  view: CitView;
  mySeatIndex: number | null;
  nameOf: (seat: number) => string;
  mark: LogMarker;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => ev.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Newest round first; inside a round, newest event first.
  const rounds = new Map<number, CitEvent[]>();
  for (const e of view.events) {
    const list = rounds.get(e.round) ?? [];
    list.push(e);
    rounds.set(e.round, list);
  }
  const groups = [...rounds.entries()].sort((a, b) => b[0] - a[0]);

  return (
    <div className="cit-glass-backdrop" onClick={onClose}>
      <div className="cit-glass" role="dialog" aria-label="城邦动态" onClick={(ev) => ev.stopPropagation()}>
        <div className="cit-glass-head">
          <ScrollText className="w-4 h-4" />
          <h3>城邦动态</h3>
          <span className="cit-glass-hint">点外面关闭</span>
          <button type="button" className="cit-icon-btn" onClick={onClose} aria-label="关闭">
            <X className="w-4 h-4" />
          </button>
        </div>
        {groups.length === 0 ? (
          <p className="cit-logcard-empty">对局即将开始…</p>
        ) : (
          <div className="cit-glass-body">
            {groups.map(([round, list]) => (
              <section key={round} className="cit-glass-round">
                <h4>第 {round} 轮</h4>
                <ol className="cit-feed">
                  {[...list].reverse().map((e) => (
                    <FeedRow key={e.seq} e={e} nameOf={nameOf} mySeatIndex={mySeatIndex} mark={mark} />
                  ))}
                </ol>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Rules Reference Modal                                               */
/* ------------------------------------------------------------------ */

type RulesTab = 'flow' | 'chars' | 'districts' | 'score';
const RULES_TABS: Array<{ id: RulesTab; label: string }> = [
  { id: 'flow', label: '流程' },
  { id: 'chars', label: '角色' },
  { id: 'districts', label: '地区牌' },
  { id: 'score', label: '计分' },
];

const DRAFT_ROWS: Array<{ n: number[]; text: string }> = [
  { n: [2], text: '每人 2 个角色。暗扣 1 张；第 2、3 次选完，选的人各再暗弃 1 张，最后剩下的也暗扣。' },
  { n: [3], text: '每人 2 个角色，轮两圈。暗扣 1 张，剩下 1 张也暗扣。' },
  { n: [4], text: '每人 1 个。暗扣 1 张，再明置 2 张（国王不会被明置）。' },
  { n: [5], text: '每人 1 个。暗扣 1 张，再明置 1 张（国王不会被明置）。' },
  { n: [6], text: '每人 1 个。暗扣 1 张。' },
  { n: [7], text: '每人 1 个。暗扣 1 张；最后一人把剩下那张和暗扣的合起来，二选一。' },
];

const CHAR_NOTES: Partial<Record<CitCharId, string>> = {
  1: '可以不发动。被刺杀的角色本轮不现身。',
  2: '不能偷刺客和被刺杀的角色；可以不发动。',
  4: '被刺杀时不能行动，但仍拿到皇冠。',
  5: '被刺杀时失去保护。',
  6: '现身时先拿 1 金。',
  7: '领完资源后再多摸 2 张。',
  8: '回合内随时可拆，自己的城也可以；建满的城不能拆。',
};

const COLOR_COUNTS: Record<CitColor, number> = { noble: 12, religious: 11, trade: 20, military: 11, unique: 12 };

export function CitRulesModal({
  targetDistricts,
  playerCount,
  onClose,
}: {
  targetDistricts: number;
  playerCount: number;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<RulesTab>('flow');
  return (
    <div className="cit-modal-backdrop" onClick={onClose}>
      <div className="cit-modal cit-rules" onClick={(e) => e.stopPropagation()}>
        <div className="cit-rules-top">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="cit-kicker">规则速查</span>
              <h3 className="cit-sheet-title flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-[#8b5a2b]" />
                富饶之城
              </h3>
            </div>
            <button type="button" onClick={onClose} className="cit-icon-btn" aria-label="关闭">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="cit-tabs" role="tablist">
            {RULES_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                data-on={tab === t.id || undefined}
                onClick={(e) => {
                  setTab(t.id);
                  const box = e.currentTarget.closest('.cit-modal');
                  if (box) box.scrollTop = 0;
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="cit-rules-body" key={tab}>
          {tab === 'flow' && (
            <ol className="cit-steps">
              <li>
                <b>开局</b>
                <p><CitText text="每人 2 枚金币、4 张地区牌，随机一人拿皇冠。" /></p>
              </li>
              <li>
                <b>暗抽角色</b>
                <p><CitText text="皇冠玩家先选，按座位轮流，从剩下的角色里秘密挑一张。" /></p>
                <div className="cit-draft-table">
                  {DRAFT_ROWS.map((r) => (
                    <div key={r.n[0]} data-on={r.n.includes(playerCount) || undefined}>
                      <span>{r.n[0]} 人</span>
                      <p>{r.text}</p>
                    </div>
                  ))}
                </div>
              </li>
              <li>
                <b>按 1–8 号叫号</b>
                <p>拿到这个角色的人现身行动：</p>
                <ul>
                  <li>先领资源：拿 2 金，或摸 2 张留 1 张；</li>
                  <li>最多建 1 座地区（建筑师 3 座），城里不能有同名建筑；</li>
                  <li>角色能力和收税在回合内随时用，忘了收税结束时会自动补上；</li>
                  <li>被刺杀的角色跳过；被偷的角色一现身，金币全归盗贼。</li>
                </ul>
              </li>
              <li>
                <b>终局</b>
                <p>有人建满 {targetDistricts} 座，这一轮打完就计分。</p>
              </li>
            </ol>
          )}

          {tab === 'chars' && (
            <div className="cit-rules-chars">
              {CIT_CHAR_IDS.map((id) => {
                const meta = CIT_CHARACTERS[id];
                const tc = meta.taxColor ? CIT_COLOR_META[meta.taxColor] : null;
                return (
                  <div key={id} className="cit-rules-char">
                    <span className="cit-rules-char-art">
                      <CitCharThumb charId={id} size={52} />
                      <CitCharNum charId={id} className="cit-rules-char-num" />
                    </span>
                    <div className="min-w-0">
                      <p className="cit-rules-char-name">
                        {meta.name}
                        {tc && (
                          <span style={{ background: tc.soft, color: tc.hex, borderColor: tc.border }}>收{tc.name}税</span>
                        )}
                      </p>
                      <p className="cit-rules-char-desc"><CitText text={meta.shortDesc} /></p>
                      {CHAR_NOTES[id] && <p className="cit-rules-char-note">{CHAR_NOTES[id]}</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'districts' && (
            <div className="cit-rules-colors">
              {CIT_COLORS.map((c) => {
                const meta = CIT_COLOR_META[c];
                const list = CIT_DISTRICTS.filter((d) => d.color === c);
                return (
                  <section key={c} className="cit-rules-color" style={{ ['--dc-hex' as string]: meta.hex, ['--dc-soft' as string]: meta.soft, ['--dc-border' as string]: meta.border } as React.CSSProperties}>
                    <header>
                      <img src={meta.art} alt="" draggable={false} />
                      <b>{meta.name}</b>
                      <span>{COLOR_COUNTS[c]} 张</span>
                    </header>
                    {c !== 'unique' ? (
                      <p className="cit-rules-dlist">
                        {list.map((d) => (
                          <span key={d.id}>
                            <i>{d.cost}</i>
                            {d.name}
                            <small>×{d.copies}</small>
                          </span>
                        ))}
                      </p>
                    ) : (
                      <ul className="cit-rules-unique">
                        {list.map((d) => (
                          <li key={d.id}>
                            <i>{d.cost}</i>
                            <b>
                              {d.name}
                              {d.copies > 1 && <small>×{d.copies}</small>}
                            </b>
                            <span><CitText text={d.ability ?? ''} /></span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                );
              })}
            </div>
          )}

          {tab === 'score' && (
            <div className="cit-rules-score">
              {[
                { k: 'd', t: '地区', v: '城里每座建筑按造价计分' },
                { k: 'u', t: '奇迹', v: '大学、龙门各再 +2' },
                { k: 'c', t: '五色齐全', v: '+3。幽灵城不是末轮建的，可以当任一色' },
                { k: 'f', t: '率先建满', v: `第一个建满 ${targetDistricts} 座 +4` },
                { k: 'o', t: '其余建满', v: `末轮结束时也建满 ${targetDistricts} 座 +2` },
              ].map((x) => (
                <div key={x.k}>
                  <i data-part={x.k} />
                  <b>{x.t}</b>
                  <span>{x.v}</span>
                </div>
              ))}
              <p className="cit-rules-tie">同分时，比末轮现身的最大角色编号（被刺杀的不算）。</p>
            </div>
          )}
        </div>

        <div className="cit-rules-foot">
          <button type="button" onClick={onClose} className="cit-btn cit-btn-primary w-full">
            知道了
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Score Breakdown Settlement Modal                                    */
/* ------------------------------------------------------------------ */

export function CitSettlementModal({
  view,
  result,
  isSpectator,
  onDismiss,
  onRematch,
  onLeave,
}: {
  view: CitView;
  result: MatchResult | null;
  isSpectator: boolean;
  onDismiss: () => void;
  onRematch: () => void;
  onLeave: () => void;
}) {
  const scores = view.scores ?? [];
  const winner = view.players.find((p) => p.seatIndex === view.winnerSeat);
  const top = scores[0];
  const maxTotal = Math.max(1, ...scores.map((sc) => sc.total));
  const tied = scores.length > 1 && scores[0].total === scores[1].total;
  const maxChar = (seat: number) => {
    const p = view.players.find((pl) => pl.seatIndex === seat);
    // At the end every character is shown; the tie-break only counts the ones that were revealed (not killed).
    const shown = (p?.revealedChars ?? []).filter((c) => c !== view.killedChar);
    return shown.length ? Math.max(...shown) : null;
  };
  const tieChar = tied && top ? maxChar(top.seat) : null;
  const you = (seat: number) => seat === view.viewer;
  const name = (seat: number) => (you(seat) ? '你' : view.players.find((p) => p.seatIndex === seat)?.nickname ?? '');

  return (
    <div className="cit-modal-backdrop" onClick={onDismiss}>
      <div className="cit-modal cit-result" onClick={(e) => e.stopPropagation()}>
        <div className="cit-result-hero">
          <button type="button" onClick={onDismiss} className="cit-result-close" aria-label="关闭">
            <X className="w-4 h-4" />
          </button>
          {winner && (
            <span className="cit-result-avatar">
              <AvatarBadge seat={winner.seatIndex} avatarId={winner.avatarId} size="lg" />
              <span className="cit-result-crown">
                <CitCrownIcon size={30} />
              </span>
            </span>
          )}
          <p className="cit-stage-kicker">终局计分</p>
          <h2 className="cit-result-title">{winner ? `${you(winner.seatIndex) ? '你' : winner.nickname}赢得富饶之城` : '终局结算'}</h2>
          <p className="cit-result-sub">
            {top ? `${top.total} 分` : ''}
            {` · 共 ${view.round} 轮`}
            {result ? ` · 用时 ${Math.floor(result.durationSec / 60)} 分 ${result.durationSec % 60} 秒` : ''}
          </p>
        </div>

        <ol className="cit-result-list">
          {scores.map((sc, idx) => {
            const p = view.players.find((pl) => pl.seatIndex === sc.seat)!;
            const parts = [
              { key: 'd', label: '地区', value: sc.districtPoints },
              { key: 'u', label: '奇迹', value: sc.uniqueBonus },
              { key: 'c', label: '五色', value: sc.allColorsBonus },
              { key: 'f', label: '率先建满', value: sc.firstFinishBonus },
              { key: 'o', label: '建满', value: sc.otherFinishBonus },
            ].filter((x) => x.value > 0);
            return (
              <li key={sc.seat} className="cit-result-row" data-win={idx === 0 || undefined} data-me={you(sc.seat) || undefined}>
                <div className="cit-result-head">
                  <span className="cit-result-rank" data-rank={idx + 1}>
                    {idx + 1}
                  </span>
                  <AvatarBadge seat={p.seatIndex} avatarId={p.avatarId} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="cit-result-name">
                      {p.nickname}
                      {you(sc.seat) && <span className="cit-seat-you">你</span>}
                      {p.isBot && <AiMark size={14} />}
                    </p>
                    <p className="cit-result-chars">
                      {p.revealedChars.map((cid) => (
                        <span key={cid} data-killed={view.killedChar === cid || undefined} title={`${cid} 号${CIT_CHARACTERS[cid].name}`}>
                          <CitCharThumb charId={cid} size={18} />
                          {CIT_CHARACTERS[cid].name}
                        </span>
                      ))}
                    </p>
                  </div>
                  <span className="cit-result-total">
                    {sc.total}
                    <small>分</small>
                  </span>
                </div>

                <div className="cit-result-bar" style={{ width: `${(sc.total / maxTotal) * 100}%` }}>
                  {parts.map((x) => (
                    <span key={x.key} data-part={x.key} style={{ flexGrow: x.value }} />
                  ))}
                </div>
                <p className="cit-result-parts">
                  {parts.map((x) => (
                    <span key={x.key}>
                      <i data-part={x.key} />
                      {x.label} {x.key === 'd' ? x.value : `+${x.value}`}
                    </span>
                  ))}
                </p>

                <div className="cit-result-city">
                  <span className="cit-me-count">
                    {p.city.length} 座
                    <CitColorDots city={p.city} />
                  </span>
                  {p.city.map((d) => (
                    <CitDistrictChip key={d.cardId} cardId={d.cardId} />
                  ))}
                </div>
              </li>
            );
          })}
        </ol>

        {tied && top && (
          <p className="cit-result-note">
            前两名同分，比末轮现身的最大角色：{name(top.seat)}
            {tieChar ? `亮出了 ${tieChar} 号${CIT_CHARACTERS[tieChar as CitCharId].name}` : '的角色更大'}。
          </p>
        )}

        <RoundExtras/>
        <div className="cit-result-foot">
          <button type="button" onClick={onDismiss} className="cit-btn cit-btn-ghost">
            <Eye className="w-4 h-4" />
            看牌桌
          </button>
          {!isSpectator ? (
            <button type="button" onClick={onRematch} className="cit-btn cit-btn-primary">
              <RotateCcw className="w-4 h-4" />
              再来一局
            </button>
          ) : (
            <button type="button" onClick={onLeave} className="cit-btn cit-btn-primary">
              <Home className="w-4 h-4" />
              返回大厅
            </button>
          )}
          {!isSpectator && (
            <button type="button" onClick={onLeave} className="cit-result-leave">
              离开房间
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
