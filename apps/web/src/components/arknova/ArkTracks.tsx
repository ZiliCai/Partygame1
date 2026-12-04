import { forwardRef } from 'react';
import {
  ARK_BONUS_TILE_INFO,
  ARK_INCOME_STARTS,
  ARK_MAP_DEFS,
  ARK_REPUTATION_BONUS,
  ARK_REPUTATION_CAP_I,
  ARK_REPUTATION_MAX,
  arkAppealIncome,
  arkReputationMaxFolder,
  arkTargetAppeal,
  type ArkView,
} from '@partygame/shared';
import { Check, CircleHelp, Lock, RotateCw } from 'lucide-react';
import { ArkEffect, ArkIco, type ArkIcoName } from './ArkPieces';

const REP_ICO: Record<string, ArkIcoName> = {
  upgrade: 'upgrade',
  worker: 'worker',
  card: 'card',
  conservation: 'conservation',
  xtoken: 'xtoken',
};

/** One player's board progress, kept visual; the rules modal explains every icon. */
export const ArkTracks = forwardRef<HTMLElement, { view: ArkView; seat: number; onHelp: () => void }>(
  function ArkTracks({ view, seat, onHelp }, ref) {
    const p = view.players.find((x) => x.seatIndex === seat) ?? view.players[0];
    const isMe = p.seatIndex === view.mySeatIndex;
    const mapDef = ARK_MAP_DEFS[p.mapId];
    const cp = p.conservation;
    const rep = p.reputation;
    const target = arkTargetAppeal(cp);
    const diff = p.appeal - target;
    const repCap = p.upgraded.includes('cards') ? ARK_REPUTATION_MAX : ARK_REPUTATION_CAP_I;
    const income = arkAppealIncome(p.appeal);
    const nextIncomeAt = ARK_INCOME_STARTS.find((start) => start > p.appeal);

    const repBands: Array<{ folder: number; from: number; to: number }> = [];
    for (let i = 0; i <= ARK_REPUTATION_MAX; i++) {
      const f = arkReputationMaxFolder(i);
      const last = repBands[repBands.length - 1];
      if (last && last.folder === f) last.to = i;
      else repBands.push({ folder: f, from: i, to: i });
    }

    const tileLine = (space: 5 | 8) => {
      const tiles = view.bonusTiles[space] ?? [];
      return (
        <>
          <span className="ark-tiles-lbl">{space} 点板块</span>
          {tiles.length > 0 ? (
            tiles.map((t, i) => (
              <span key={`${space}-${t}-${i}`} className="ark-mile-tile" title={ARK_BONUS_TILE_INFO[t].desc}>
                {ARK_BONUS_TILE_INFO[t].name}
              </span>
            ))
          ) : (
            <span className="ark-mile-tile" data-empty>
              已拿完
            </span>
          )}
        </>
      );
    };

    return (
      <section className="ark-tracks" ref={ref} aria-label="进度与奖励">
        <div className="ark-sec-head">
          <b>进度与奖励</b>
          <span>{isMe ? `${p.nickname}（你）` : p.nickname}</span>
          <button type="button" className="ark-help" onClick={onHelp}>
            <CircleHelp className="w-3.5 h-3.5" />
            图标说明
          </button>
        </div>

        {/* Conservation */}
        <div className="ark-track" data-k="cp">
          <div className="ark-track-top">
            <ArkIco name="conservation" size={20} />
            <b>保护</b>
            <span className="ark-track-now">{cp}</span>
            <span className="ark-track-sub">
              终局线 {target} · {diff >= 0 ? '魅力已追上' : `魅力还差 ${-diff}`}
            </span>
          </div>
          <div className="ark-cells" style={{ ['--n' as string]: 11 }}>
            <span className="ark-arrow" aria-hidden="true" />
            {Array.from({ length: 11 }, (_, i) => (
              <span
                key={i}
                className="ark-cell"
                data-passed={i < Math.min(cp, 10) || undefined}
                data-here={(i === cp || (cp > 10 && i === 10)) || undefined}
                data-mile={[2, 5, 8, 10].includes(i) || undefined}
              >
                {i === 10 && cp > 10 ? `${cp}` : i}
              </span>
            ))}
            <span className="ark-cell-rw" style={{ gridColumn: '2 / span 3' }} data-done={cp >= 2 || undefined} title="2 点：升级 1 张行动牌，或多 1 名协会事务员">
              <ArkIco name="upgrade" size={19} />
              <i>或</i>
              <ArkIco name="worker" size={19} />
            </span>
            <span className="ark-cell-rw" style={{ gridColumn: '5 / span 3' }} data-done={cp >= 5 || undefined} title="5 点：拿 1 块奖励板块，或 5 金">
              板块<i>或</i>
              <ArkEffect k="money" n={5} size={17} />
            </span>
            <span className="ark-cell-rw" style={{ gridColumn: '8 / span 3' }} data-done={cp >= 8 || undefined} title="8 点：拿 1 块奖励板块，或 5 金">
              板块<i>或</i>
              <ArkEffect k="money" n={5} size={17} />
            </span>
            <span
              className="ark-cell-rw"
              style={{ gridColumn: '11 / span 1' }}
              data-done={view.finalCardDiscarded || undefined}
              title="全场第一个到 10 点时，所有人各弃 1 张终局计分牌"
            >
              弃牌
            </span>
          </div>
          <div className="ark-tiles-line">
            {tileLine(5)}
            {tileLine(8)}
          </div>
        </div>

        {/* Reputation */}
        <div className="ark-track" data-k="rep">
          <div className="ark-track-top">
            <ArkIco name="reputation" size={20} />
            <b>声望</b>
            <span className="ark-track-now">{rep}</span>
            <span className="ark-track-sub">
              可拿展示区 1–{arkReputationMaxFolder(rep)} 号
              {repCap < ARK_REPUTATION_MAX && ' · 升级抽牌前最高 9'}
            </span>
          </div>
          {/* S-shaped track: 0→7 left to right, then 8→15 right to left */}
          <div className="ark-snake">
            {[0, 8].map((start) => {
              const cells = Array.from({ length: 8 }, (_, j) => start + j);
              const col = (i: number) => i - start + 1;
              return (
                <div key={start} className="ark-snake-row" data-dir={start === 0 ? 'ltr' : 'rtl'}>
                  {cells.map((i) => (
                    <span
                      key={i}
                      className="ark-cell"
                      style={{ gridColumn: col(i) }}
                      data-passed={i < rep || undefined}
                      data-here={i === rep || undefined}
                      data-mile={ARK_REPUTATION_BONUS[i] ? true : undefined}
                      data-lock={i > repCap || undefined}
                    >
                      {i > repCap ? <Lock className="w-3 h-3" /> : i}
                    </span>
                  ))}
                  {cells.map((i) => {
                    const k = ARK_REPUTATION_BONUS[i];
                    if (!k) return null;
                    return (
                      <span
                        key={`rw${i}`}
                        className="ark-cell-rw"
                        style={{ gridColumn: col(i) }}
                        data-done={rep >= i || undefined}
                        title={`声望 ${i}`}
                      >
                        {k === 'conservation' ? <ArkEffect k="conservation" n={1} size={15} /> : <ArkIco name={REP_ICO[k] ?? 'card'} size={18} />}
                      </span>
                    );
                  })}
                  {repBands
                    .filter((bd) => bd.to >= start && bd.from <= start + 7)
                    .map((bd) => {
                      const from = Math.max(bd.from, start);
                      const to = Math.min(bd.to, start + 7);
                      return (
                        <span
                          key={`b${bd.folder}`}
                          className="ark-band"
                          data-on={(rep >= bd.from && rep <= bd.to) || undefined}
                          style={{ gridColumn: `${col(from)} / ${col(to) + 1}` }}
                          title={`声望 ${bd.from}–${bd.to}：可拿展示区第 1–${bd.folder} 号位`}
                        >
                          {bd.folder}号
                        </span>
                      );
                    })}
                </div>
              );
            })}
          </div>
        </div>

        {/* Project tokens */}
        <div className="ark-track" data-k="tokens">
          <div className="ark-track-top">
            <ArkIco name="projectToken" size={20} />
            <b>项目标记</b>
            <span className="ark-track-sub">支持项目时拿走 1 枚，得下面的奖励</span>
          </div>
          <ol className="ark-tokens">
            {mapDef.tokens.map((t, i) => {
              const taken = !p.leftTokens[i];
              return (
                <li key={i} data-taken={taken || undefined}>
                  <span className="ark-token-no">{taken ? <Check className="w-3 h-3" /> : i + 1}</span>
                  <span className="ark-token-rw">
                    {t.effects.length > 0 ? t.effects.map(([k, v]) => <ArkEffect key={k} k={k} n={v} size={19} />) : '—'}
                  </span>
                  {t.repeats && t.effects.length > 0 && (
                    <span className="ark-token-rep" title="之后每次中场休息再给一次">
                      <RotateCw className="w-3 h-3" />
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </div>

        {/* Extra rewards for the 2nd/3rd/4th partner zoo, university and worker; appeal income */}
        <div className="ark-track" data-k="slots">
          <div className="ark-slot-line">
            <span className="ark-slot-lbl">友好园</span>
            {mapDef.partnerZooSlots.map((effs, i) =>
              effs.length === 0 ? null : (
                <span key={`pz${i}`} className="ark-slot-rw" data-done={p.partnerZoos.length > i || undefined} title={`第 ${i + 1} 座友好动物园`}>
                  <i>第{i + 1}座</i>
                  {effs.map(([k, v]) => (
                    <ArkEffect key={k} k={k} n={v} size={18} />
                  ))}
                </span>
              ),
            )}
          </div>
          <div className="ark-slot-line">
            <span className="ark-slot-lbl">大学</span>
            {mapDef.universitySlots.map((effs, i) =>
              effs.length === 0 ? null : (
                <span key={`u${i}`} className="ark-slot-rw" data-done={p.universities.length > i || undefined} title={`第 ${i + 1} 所合作大学`}>
                  <i>第{i + 1}所</i>
                  {effs.map(([k, v]) => (
                    <ArkEffect key={k} k={k} n={v} size={18} />
                  ))}
                </span>
              ),
            )}
            {mapDef.lastWorker.length > 0 && (
              <span className="ark-slot-rw" data-done={p.workers >= 4 || undefined} title="雇满第 4 名协会事务员">
                <ArkIco name="worker" size={18} />
                <i>第4名</i>
                {mapDef.lastWorker.map(([k, v]) => (
                  <ArkEffect key={k} k={k} n={v} size={18} />
                ))}
              </span>
            )}
          </div>
          <div className="ark-slot-line">
            <span className="ark-slot-lbl">每次休息</span>
            <span className="ark-slot-rw" data-done>
              <ArkEffect k="money" n={income} size={18} />
            </span>
            {nextIncomeAt !== undefined && (
              <span className="ark-track-sub">
                魅力到 {nextIncomeAt} 变 {income + 1} 金
              </span>
            )}
          </div>
        </div>
      </section>
    );
  },
);
