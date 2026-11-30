import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeftRight, Check, Hourglass, Landmark, Minus, Plus, X } from 'lucide-react';
import {
  emptyHand,
  handSize,
  ISLE_DEV_NAMES,
  ISLE_DEV_TEXT,
  ISLE_RES,
  ISLE_RES_NAMES,
  canAfford,
  type IsleAction,
  type IsleDev,
  type IsleHand,
  type IsleRes,
  type IsleView,
} from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { devArt, HandChips, IsleText, ResIcon } from './IslePieces';

type Act = (a: IsleAction) => Promise<boolean>;

export function Sheet({ title, onClose, children, wide }: { title: ReactNode; onClose?: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="isle-sheet-backdrop" onClick={onClose}>
      <div className="isle-sheet" data-wide={wide || undefined} role="dialog" onClick={(e) => e.stopPropagation()}>
        <div className="isle-sheet-head">
          <h3>{title}</h3>
          {onClose && (
            <button type="button" className="isle-x" onClick={onClose} aria-label="关闭">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

function Stepper({ r, n, max, onChange, tone }: { r: IsleRes; n: number; max: number; onChange: (n: number) => void; tone?: 'give' | 'get' }) {
  return (
    <div className="isle-stepper" data-on={n > 0 || undefined} data-tone={tone}>
      <ResIcon r={r} size={30} />
      <span className="isle-stepper-name">{ISLE_RES_NAMES[r]}</span>
      <div className="isle-stepper-ctl">
        <button type="button" disabled={n <= 0} onClick={() => onChange(n - 1)} aria-label={'少一张' + ISLE_RES_NAMES[r]}>
          <Minus className="h-3.5 w-3.5" />
        </button>
        <b>{n}</b>
        <button type="button" disabled={n >= max} onClick={() => onChange(n + 1)} aria-label={'多一张' + ISLE_RES_NAMES[r]}>
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- trade */

export function TradeSheet({ v, hand, rates, act, onClose }: { v: IsleView; hand: IsleHand; rates: IsleHand; act: Act; onClose: () => void }) {
  const [tab, setTab] = useState<'player' | 'bank'>('player');
  const [give, setGive] = useState<IsleHand>(emptyHand);
  const [get, setGet] = useState<IsleHand>(emptyHand);
  const [bGive, setBGive] = useState<IsleRes | null>(null);
  const [bGet, setBGet] = useState<IsleRes | null>(null);
  const valid = handSize(give) > 0 && handSize(get) > 0;

  return (
    <Sheet
      title={
        <>
          <ArrowLeftRight className="h-4 w-4" /> 交易
        </>
      }
      onClose={onClose}
    >
      <div className="isle-tabs">
        <button type="button" data-on={tab === 'player' || undefined} onClick={() => setTab('player')}>
          和其他玩家
        </button>
        <button type="button" data-on={tab === 'bank' || undefined} onClick={() => setTab('bank')}>
          银行 · 港口
        </button>
      </div>
      {tab === 'player' ? (
        <>
          <p className="isle-sheet-label">我给出</p>
          <div className="isle-steppers">
            {ISLE_RES.map((r) => (
              <Stepper
                key={r}
                r={r}
                n={give[r]}
                max={hand[r]}
                tone="give"
                onChange={(n) => {
                  setGive({ ...give, [r]: n });
                  if (n) setGet({ ...get, [r]: 0 });
                }}
              />
            ))}
          </div>
          <p className="isle-sheet-label">我想要</p>
          <div className="isle-steppers">
            {ISLE_RES.map((r) => (
              <Stepper
                key={r}
                r={r}
                n={get[r]}
                max={9}
                tone="get"
                onChange={(n) => {
                  setGet({ ...get, [r]: n });
                  if (n) setGive({ ...give, [r]: 0 });
                }}
              />
            ))}
          </div>
          <button
            type="button"
            className="isle-primary mt-3 w-full"
            disabled={!valid}
            onClick={async () => {
              if (await act({ type: 'offer', give, get })) onClose();
            }}
          >
            {valid ? '向所有人报价' : '选好给出和想要的牌'}
          </button>
          <p className="isle-hint">其他玩家各自选择接受或拒绝，你再从接受的人里挑一位成交。</p>
        </>
      ) : (
        <>
          <p className="isle-sheet-label">拿出（数字是兑换比例）</p>
          <div className="isle-bank-row">
            {ISLE_RES.map((r) => (
              <button
                key={r}
                type="button"
                className="isle-bank-pick"
                data-on={bGive === r || undefined}
                disabled={hand[r] < rates[r]}
                onClick={() => {
                  setBGive(r);
                  if (bGet === r) setBGet(null);
                }}
              >
                <ResIcon r={r} size={30} />
                <span>{rates[r]}:1</span>
                <small>有 {hand[r]}</small>
              </button>
            ))}
          </div>
          <p className="isle-sheet-label">换回 1 张</p>
          <div className="isle-bank-row">
            {ISLE_RES.map((r) => (
              <button
                key={r}
                type="button"
                className="isle-bank-pick"
                data-on={bGet === r || undefined}
                disabled={r === bGive || v.bank[r] < 1}
                onClick={() => setBGet(r)}
              >
                <ResIcon r={r} size={30} />
                <span>{ISLE_RES_NAMES[r]}</span>
                <small>银行 {v.bank[r]}</small>
              </button>
            ))}
          </div>
          <button
            type="button"
            className="isle-primary mt-3 w-full"
            disabled={!bGive || !bGet}
            onClick={async () => {
              if (!bGive || !bGet) return;
              if (await act({ type: 'bank', give: bGive, get: bGet })) {
                setBGet(null);
                if (hand[bGive] - rates[bGive] < rates[bGive]) setBGive(null);
              }
            }}
          >
            {bGive && bGet ? `用 ${rates[bGive]} 张${ISLE_RES_NAMES[bGive]}换 1 张${ISLE_RES_NAMES[bGet]}` : '选好拿出和换回的牌'}
          </button>
          <p className="isle-hint">默认 4 换 1；村庄或城镇建在港口旁，可按港口比例兑换。</p>
        </>
      )}
    </Sheet>
  );
}

/** The open offer, as seen by its maker (answers + confirm), by the others (accept / decline) or spectators. */
export function OfferPanel({ v, me, hand, act, busy }: { v: IsleView; me: number | null; hand: IsleHand | null; act: Act; busy: boolean }) {
  const o = v.offer;
  if (!o) return null;
  const from = v.players.find((p) => p.seatIndex === o.from)!;
  const mine = me === o.from;
  const others = v.players.filter((p) => p.seatIndex !== o.from);
  const myAnswer = me === null ? undefined : o.answers[me];
  return (
    <section className="isle-offer" data-mine={mine || undefined}>
      <div className="isle-offer-head">
        <ArrowLeftRight className="h-4 w-4" />
        <span className="[overflow-wrap:anywhere]">{mine ? '你的报价' : from.nickname + ' 想交易'}</span>
      </div>
      <div className="isle-offer-deal">
        <div>
          <small>{mine ? '你给' : '对方给你'}</small>
          <HandChips hand={o.give} size={24} />
        </div>
        <ArrowLeftRight className="h-4 w-4 shrink-0 text-[#9A7B55]" />
        <div>
          <small>{mine ? '你要' : '你给对方'}</small>
          <HandChips hand={o.get} size={24} />
        </div>
      </div>
      {mine ? (
        <>
          <ul className="isle-offer-answers">
            {others.map((p) => {
              const a = o.answers[p.seatIndex];
              return (
                <li key={p.seatIndex} data-a={a === undefined ? 'wait' : a ? 'yes' : 'no'}>
                  <AvatarBadge avatarId={p.avatarId} size="sm" className="shrink-0" />
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{p.nickname}</span>
                  {a === undefined ? (
                    <span className="isle-offer-state">
                      <Hourglass className="h-3 w-3" /> 考虑中
                    </span>
                  ) : a ? (
                    <button type="button" className="isle-primary isle-small" disabled={busy} onClick={() => void act({ type: 'confirm', seat: p.seatIndex })}>
                      <Check className="h-3.5 w-3.5" /> 成交
                    </button>
                  ) : (
                    <span className="isle-offer-state">拒绝</span>
                  )}
                </li>
              );
            })}
          </ul>
          <button type="button" className="isle-ghost-btn w-full" disabled={busy} onClick={() => void act({ type: 'cancel' })}>
            撤回报价
          </button>
        </>
      ) : me !== null && hand ? (
        myAnswer === undefined ? (
          <div className="isle-offer-btns">
            <button type="button" className="isle-ghost-btn" disabled={busy} onClick={() => void act({ type: 'answer', accept: false })}>
              拒绝
            </button>
            <button
              type="button"
              className="isle-primary"
              disabled={busy || !canAfford(hand, o.get)}
              onClick={() => void act({ type: 'answer', accept: true })}
            >
              {canAfford(hand, o.get) ? '接受' : '牌不够'}
            </button>
          </div>
        ) : (
          <p className="isle-hint">
            {myAnswer ? '你已接受，等对方决定和谁成交。' : '你已拒绝。'}
            {myAnswer && (
              <button type="button" className="ml-2 underline" disabled={busy} onClick={() => void act({ type: 'answer', accept: false })}>
                改为拒绝
              </button>
            )}
          </p>
        )
      ) : (
        <p className="isle-hint">
          {others.map((p) => `${p.nickname}：${o.answers[p.seatIndex] === undefined ? '考虑中' : o.answers[p.seatIndex] ? '接受' : '拒绝'}`).join(' · ')}
        </p>
      )}
    </section>
  );
}

/* ---------------------------------------------------------------- 7: discard */

export function DiscardSheet({ hand, need, act }: { hand: IsleHand; need: number; act: Act }) {
  const [pick, setPick] = useState<IsleHand>(emptyHand);
  const n = handSize(pick);
  return (
    <Sheet title={`掷出 7：弃掉 ${need} 张牌`}>
      <p className="isle-hint mb-2">你手里有 {handSize(hand)} 张牌，超过 7 张，要弃掉一半（向下取整）。</p>
      <div className="isle-steppers">
        {ISLE_RES.map((r) => (
          <Stepper key={r} r={r} n={pick[r]} max={Math.min(hand[r], pick[r] + need - n)} onChange={(k) => setPick({ ...pick, [r]: k })} tone="give" />
        ))}
      </div>
      <button type="button" className="isle-primary mt-3 w-full" disabled={n !== need} onClick={() => void act({ type: 'discard', hand: pick })}>
        {n === need ? '弃掉这些' : `还要选 ${need - n} 张`}
      </button>
    </Sheet>
  );
}

/* ---------------------------------------------------------------- steal */

export function StealSheet({ v, act }: { v: IsleView; act: Act }) {
  return (
    <Sheet title="抽一位玩家的牌">
      <p className="isle-hint mb-2">山贼旁边有好几位玩家，选一位，从对方手里随机抽 1 张。</p>
      <div className="flex flex-col gap-2">
        {v.stealFrom.map((seat) => {
          const p = v.players.find((x) => x.seatIndex === seat)!;
          return (
            <button key={seat} type="button" className="isle-steal" onClick={() => void act({ type: 'steal', seat })}>
              <AvatarBadge avatarId={p.avatarId} size="sm" className="shrink-0" />
              <span className="min-w-0 flex-1 text-left font-bold [overflow-wrap:anywhere]">{p.nickname}</span>
              <span className="isle-steal-n">{p.handCount} 张牌</span>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}

/* ---------------------------------------------------------------- development cards */

export function DevCard({ d, fresh, ready, onClick }: { d: IsleDev; fresh?: boolean; ready?: boolean; onClick?: () => void }) {
  return (
    <button type="button" className="isle-dev" data-fresh={fresh || undefined} data-ready={ready || undefined} onClick={onClick} aria-label={ISLE_DEV_NAMES[d]}>
      <img src={devArt(d)} alt="" draggable={false} />
      <span>{ISLE_DEV_NAMES[d]}</span>
      {d === 'point' ? <em data-point>+1 分</em> : fresh ? <em>下回合</em> : null}
    </button>
  );
}

/** Just bought: the card flips over in the middle of the screen, then settles into the 锦囊 row. */
export function DevReveal({ d, onClose }: { d: IsleDev; onClose: () => void }) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const t = window.setTimeout(() => close.current(), 6000);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <div className="isle-reveal-backdrop" onClick={onClose}>
      <div className="isle-reveal" role="dialog" aria-label={'抽到锦囊：' + ISLE_DEV_NAMES[d]} onClick={(e) => e.stopPropagation()}>
        <p className="isle-reveal-title">你买到一张锦囊</p>
        <div className="isle-flip">
          <div className="isle-flip-inner">
            <div className="isle-flip-back" />
            <div className="isle-flip-front">
              <img src={devArt(d)} alt="" />
              <div>
                <b>{ISLE_DEV_NAMES[d]}</b>
                <p><IsleText text={ISLE_DEV_TEXT[d]} /></p>
              </div>
            </div>
          </div>
        </div>
        <p className="isle-hint text-center">
          {d === 'point' ? '牌坊已经算进你的分数，别人看不到。' : '这回合不能用，下回合起点手牌下方「锦囊」一栏里的它就能打出。'}
        </p>
        <button type="button" className="isle-primary w-full" onClick={onClose}>
          收下
        </button>
      </div>
    </div>
  );
}

export function DevSheet({
  d,
  fresh,
  canPlay,
  why,
  bank,
  act,
  onClose,
}: {
  d: IsleDev;
  fresh: boolean;
  canPlay: boolean;
  why: string | null;
  bank: IsleHand;
  act: Act;
  onClose: () => void;
}) {
  const [res, setRes] = useState<IsleRes[]>([]);
  const need = d === 'plenty' ? 2 : d === 'monopoly' ? 1 : 0;
  const left = { ...bank };
  for (const r of res) left[r]--;
  const ready = res.length === need;
  return (
    <Sheet title={'锦囊 · ' + ISLE_DEV_NAMES[d]} onClose={onClose}>
      <div className="isle-dev-big">
        <img src={devArt(d)} alt="" />
        <div>
          <b>{ISLE_DEV_NAMES[d]}</b>
          <p><IsleText text={ISLE_DEV_TEXT[d]} /></p>
        </div>
      </div>
      {d === 'point' ? (
        <p className="isle-hint mt-2">
          <Landmark className="mr-1 inline h-3.5 w-3.5" />
          牌坊已经算进你的分数，别人看不到。
        </p>
      ) : (
        <>
          {need > 0 && canPlay && (
            <>
              <p className="isle-sheet-label">{d === 'plenty' ? `选 2 张（已选 ${res.length}）` : '选一种资源'}</p>
              <div className="isle-bank-row">
                {ISLE_RES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    className="isle-bank-pick"
                    data-on={res.includes(r) || undefined}
                    disabled={d === 'plenty' ? left[r] < 1 && !res.includes(r) : false}
                    onClick={() => {
                      if (d === 'monopoly') setRes([r]);
                      else if (res.length < 2 && left[r] > 0) setRes([...res, r]);
                      else setRes(res.filter((_, i) => i !== res.lastIndexOf(r)));
                    }}
                  >
                    <ResIcon r={r} size={30} />
                    <span>
                      {ISLE_RES_NAMES[r]}
                      {d === 'plenty' && res.filter((x) => x === r).length > 1 ? ' ×2' : ''}
                    </span>
                  </button>
                ))}
              </div>
              {d === 'plenty' && res.length > 0 && (
                <button type="button" className="isle-hint underline" onClick={() => setRes([])}>
                  重选
                </button>
              )}
            </>
          )}
          <button
            type="button"
            className="isle-primary mt-3 w-full"
            disabled={!canPlay || !ready}
            onClick={async () => {
              if (await act({ type: 'dev', card: d as Exclude<IsleDev, 'point'>, res: need ? res : undefined })) onClose();
            }}
          >
            {canPlay ? (ready ? '打出' : d === 'plenty' ? '先选 2 张资源' : '先选一种资源') : fresh ? '这回合刚买，下回合才能用' : why ?? '现在不能打'}
          </button>
        </>
      )}
    </Sheet>
  );
}
