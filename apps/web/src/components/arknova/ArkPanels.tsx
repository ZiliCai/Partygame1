import {RoundExtras} from '../room/RoundExtras';
import { ARK_HEX_BONUS_HELP, ARK_HEX_BONUS_LABEL, arkEffectsText, arkProjectSlotCondition, arkSlotRewardText } from './arkText';
import { useEffect, useRef, useState } from 'react';
import {
  ARK_ACTIONS,
  ARK_ACTION_NAMES,
  ARK_BONUS_TILE_INFO,
  ARK_CONTINENTS,
  ARK_CONTINENT_NAMES,
  ARK_HAND_LIMIT,
  ARK_HAND_LIMIT_UNIVERSITY,
  ARK_MAP_DEFS,
  ARK_UNIVERSITIES,
  ARK_UNIVERSITY_INFO,
  arkCard,
  arkCanTakePartnerZoo,
  arkCanTakeUniversity,
  arkDisplayFoldersInRange,
  arkEndgame,
  arkLegalProjectSupports,
  arkMovableSpecialAnimals,
  arkPlayableSponsors,
  arkSponsor,
  arkSponsorLevel,
  arkTaskValue,
  arkWorkersNeeded,
  type ArkAction,
  type ArkActionId,
  type ArkBonusTileId,
  type ArkContinent,
  type ArkPendingStep,
  type ArkUniversityId,
  type ArkView,
  type MatchResult,
} from '@partygame/shared';
import { Crown, Eye, RotateCcw, Trophy, Undo2, X } from 'lucide-react';
import { AvatarBadge } from '../AvatarBadge';
import {
  ArkIco,
  ARK_ICO_LABEL,
  arkActionArtChain,
  ArkArtImg,
  ARK_ACTION_SHORT_DESC,
  ARK_CONTINENT_ART,
  ARK_HEX_BUILDING_ART,
  ARK_HEX_TERRAIN_ART,
  ARK_RESEARCH_ART,
  ARK_UNIVERSITY_ART,
  ARK_PARTNER_ZOO_SHAPE,
  ARK_UNIVERSITY_CREST,
  ArkCardFace,
  ArkEffect,
  ArkUniReward,
  arkCardArtChain,
} from './ArkPieces';
import { AiMark } from '../AiMark';

export function ArkPromptSheet({
  view,
  mySeat,
  pending,
  busy,
  onAction,
  onHide,
}: {
  view: ArkView;
  mySeat: number;
  pending: ArkPendingStep | null;
  busy: boolean;
  onAction: (a: ArkAction) => Promise<void>;
  onHide: () => void;
}) {
  const cancelBtn = view.canCancelAction ? (
    <button
      type="button"
      disabled={busy}
      onClick={() => void onAction({ type: 'cancel_action' })}
      className="ark-btn ark-btn-ghost ark-cancel-act"
      title="撤回这次行动，回到选行动牌"
    >
      <Undo2 className="w-4 h-4" />
      <span>撤回重选</span>
    </button>
  ) : null;
  const me = view.players.find((p) => p.seatIndex === mySeat)!;
  const [pickedCards, setPickedCards] = useState<string[]>([]);
  const [pickedAction, setPickedAction] = useState<ArkAction | null>(null);
  const [assocTokenIdx, setAssocTokenIdx] = useState<number>(() => me.leftTokens.findIndex(Boolean));

  const resetKey = `${view.phase}:${pending?.kind ?? ''}:${view.myHand.length}:${view.turnCount}`;
  useEffect(() => {
    setPickedCards([]);
    setPickedAction(null);
    const firstTok = me.leftTokens.findIndex(Boolean);
    setAssocTokenIdx(firstTok >= 0 ? firstTok : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  const Header = ({ kicker, title }: { kicker: string; title: string }) => (
    <div className="ark-sheet-head">
      <div>
        <span className="ark-kicker">{kicker}</span>
        <h3 className="ark-sheet-title">{title}</h3>
      </div>
      <button type="button" onClick={onHide} className="ark-sheet-hide">
        <Eye className="w-3.5 h-3.5" />
        <span>看牌桌</span>
      </button>
    </div>
  );

  // 1. Opening Draft (8 choose 4)
  if (view.phase === 'opening_draft' && !me.keptOpening) {
    const toggle = (cid: string) => {
      setPickedCards((prev) => {
        if (prev.includes(cid)) return prev.filter((x) => x !== cid);
        if (prev.length >= 4) return [...prev.slice(1), cid];
        return [...prev, cid];
      });
    };
    return (
      <div className="ark-modal-backdrop">
        <div className="ark-modal ark-sheet" role="dialog" aria-label="起手 8 选 4">
          <p className="guide-only">先留容易入园的小动物，再找图标相配的项目。点已选牌可取消。</p>
          <Header kicker="开局选牌" title={`从 8 张起手牌中选择 4 张保留（已选 ${pickedCards.length}/4）`} />
          <div className="ark-endgame-hint">
            <span>你的终局计分牌（参考配合方向）：</span>
            <div className="ark-mini-endgames">
              {view.myFinalCards.map((fc) => (
                <div key={fc} className="ark-mini-eg-pill">
                  <b>{arkCard(fc).name}</b>
                  <small>{arkEndgame(fc).text}</small>
                </div>
              ))}
            </div>
          </div>
          <div className="ark-sheet-grid">
            {view.myHand.map((cid) => (
              <ArkCardFace
                key={cid}
                cardId={cid}
                variant="market"
                selected={pickedCards.includes(cid)}
                playable
                onClick={() => toggle(cid)}
              />
            ))}
          </div>
          <div className="ark-sheet-foot">
            <div className="ark-sheet-desc">
              {pickedCards.length === 4
                ? `已选：${pickedCards.map((c) => arkCard(c).name).join('、')}`
                : `再点选 ${4 - pickedCards.length} 张牌；可随时点右上「看牌桌」核对基础保护项目与展示区。`}
            </div>
            <button
              type="button"
              disabled={busy || pickedCards.length !== 4}
              onClick={() => void onAction({ type: 'keep_opening', cards: pickedCards })}
              className="ark-btn ark-btn-primary w-full"
            >
              {pickedCards.length === 4 ? '确认保留这 4 张起手牌' : `还需选 ${4 - pickedCards.length} 张牌`}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Break Hand-Limit Discard
  if (view.phase === 'break_discard') {
    const limit = me.universities.includes('hand') ? ARK_HAND_LIMIT_UNIVERSITY : ARK_HAND_LIMIT;
    const excess = Math.max(0, view.myHand.length - limit);
    if (excess === 0) return null;
    const sel = pickedCards[0] ?? null;
    return (
      <div className="ark-modal-backdrop">
        <div className="ark-modal ark-sheet" role="dialog" aria-label="中场休息弃牌">
          <Header kicker="中场休息" title={`手牌超过上限 ${limit} 张，请弃掉 ${excess} 张`} />
          <div className="ark-sheet-grid">
            {view.myHand.map((cid, i) => (
              <ArkCardFace
                key={`${cid}-${i}`}
                cardId={cid}
                variant="market"
                selected={sel === cid}
                playable
                onClick={() => setPickedCards([cid])}
              />
            ))}
          </div>
          <div className="ark-sheet-foot">
            <div className="ark-sheet-desc">
              {sel ? `将弃掉【${arkCard(sel).name}】` : '点选 1 张需要弃掉的手牌。'}
            </div>
            <button
              type="button"
              disabled={busy || !sel}
              onClick={() => sel && void onAction({ type: 'discard_hand', cardId: sel })}
              className="ark-btn ark-btn-danger w-full"
            >
              {sel ? `确认弃掉【${arkCard(sel).name}】` : '先点选 1 张牌'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. 10 CP / Final Endgame Discard Barrier
  if (view.phase === 'cp10_discard' && !me.discardedFinal && view.myFinalCards.length > 1) {
    const sel = pickedCards[0] ?? null;
    return (
      <div className="ark-modal-backdrop">
        <div className="ark-modal ark-sheet" role="dialog" aria-label="终局计分牌二选一弃掉">
          <Header kicker="10 保护点里程碑" title="选择 1 张终局计分牌暗中弃掉（保留其余计分）" />
          <div className="ark-sheet-grid ark-sheet-grid-2">
            {view.myFinalCards.map((fc) => (
              <ArkCardFace
                key={fc}
                cardId={fc}
                variant="market"
                selected={sel === fc}
                playable
                onClick={() => setPickedCards([fc])}
              />
            ))}
          </div>
          <div className="ark-sheet-foot">
            <div className="ark-sheet-desc">
              {sel ? `将弃掉【${arkCard(sel).name}】（${arkEndgame(sel).text}）` : '点选 1 张不需要的终局计分牌弃掉。'}
            </div>
            <button
              type="button"
              disabled={busy || !sel}
              onClick={() => sel && void onAction({ type: 'discard_final', cardId: sel })}
              className="ark-btn ark-btn-danger w-full"
            >
              {sel ? `确认弃掉【${arkCard(sel).name}】` : '先点选 1 张终局计分牌'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!pending) return null;

  // Build steps are handled directly on ArkZooMap (with 2-step preview + dock)
  if (pending.kind === 'turn' || pending.kind === 'act_build' || pending.kind === 'free_build' || pending.kind === 'sponsor_building') {
    return null;
  }

  // Generic modal for remaining pending decisions
  const renderPendingBody = () => {
    switch (pending.kind) {
      case 'act_cards': {
        const folders = pending.upgraded ? arkDisplayFoldersInRange(view, me) : [];
        const allDisplay = view.display.map((c, idx) => (c ? { cid: c, idx } : null)).filter(Boolean) as Array<{ cid: string; idx: number }>;
        return (
          <>
            <Header
              kicker="行动 · 抽牌"
              title={`已拿 ${pending.drawn}/${pending.draw} 张${pending.discard > 0 ? `（完成后须弃 ${pending.discard} 张）` : ''}`}
            />
            <div className="ark-choice-list">
              <button
                type="button"
                className="ark-choice-btn"
                data-selected={pickedAction?.type === 'cards_draw_deck' || undefined}
                onClick={() => setPickedAction({ type: 'cards_draw_deck' })}
              >
                <b>从牌库顶暗抽</b>
                <small>{pending.upgraded ? '抽 1 张放入手牌' : `一次抓取 ${pending.draw} 张`}</small>
              </button>
              {folders.map((idx) => (
                <button
                  key={`disp-${idx}`}
                  type="button"
                  className="ark-choice-btn"
                  data-selected={
                    (pickedAction?.type === 'cards_take_display' && !pickedAction.snap && pickedAction.folderIndex === idx) || undefined
                  }
                  onClick={() => setPickedAction({ type: 'cards_take_display', folderIndex: idx })}
                >
                  <b>从 {idx + 1} 号位拿【{arkCard(view.display[idx]!).name}】</b>
                  <small>声望范围内直接拿入</small>
                </button>
              ))}
              {pending.maySnap && pending.drawn === 0 && allDisplay.map(({ cid, idx }) => (
                <button
                  key={`snap-${idx}`}
                  type="button"
                  data-tone="gold"
                  className="ark-choice-btn"
                  data-selected={
                    (pickedAction?.type === 'cards_take_display' && pickedAction.snap && pickedAction.folderIndex === idx) || undefined
                  }
                  onClick={() => setPickedAction({ type: 'cards_take_display', folderIndex: idx, snap: true })}
                >
                  <b>快拍 {idx + 1} 号位【{arkCard(cid).name}】</b>
                  <small>无视声望限制直接拿入并结束本次抽牌</small>
                </button>
              ))}
            </div>
          </>
        );
      }

      case 'act_association': {
        const supports = arkLegalProjectSupports({ state: view, player: me, hand: view.myHand, side2: pending.side2 });
        const freeTokens = me.leftTokens.map((on, idx) => (on ? idx : -1)).filter((i) => i !== -1);
        const taskState = (k: 'reputation' | 'partner_zoo' | 'university' | 'project') => {
          const need = arkTaskValue(me, k);
          const workers = arkWorkersNeeded(me, k);
          const reason = pending.used.includes(k)
            ? '本次已做过'
            : need > pending.remaining
              ? `强度不够（需 ${need}）`
              : workers === null
                ? '协会事务员不够'
                : null;
          return { need, workers, ok: reason === null, reason };
        };
        const rep = taskState('reputation');
        const zoo = taskState('partner_zoo');
        const uni = taskState('university');
        const proj = taskState('project');
        const canDonate = pending.side2 && pending.used.length > 0 && !pending.donated && me.money >= view.nextDonationCost;
        const sel = pickedAction;

        const GroupHead = ({ title, t, hint }: { title: string; t: ReturnType<typeof taskState>; hint?: string }) => (
          <div className="ark-ap-head">
            <b>{title}</b>
            <span className="ark-ap-need" title={`协会强度 ${t.need}`}>
              强度 {t.need}
            </span>
            {t.workers !== null && t.workers > 0 && (
              <span className="ark-ap-workers" title={`派出 ${t.workers} 名协会事务员`}>
                {Array.from({ length: t.workers }, (_, i) => (
                  <ArkIco key={i} name="worker" size={14} />
                ))}
              </span>
            )}
            {t.reason ? <small className="ark-ap-off">{t.reason}</small> : hint ? <small>{hint}</small> : null}
          </div>
        );

        return (
          <>
            <Header kicker={`行动 · 协会${pending.side2 ? ' II' : ' I'}`} title={`协会强度还剩 ${pending.remaining}，选一项任务`} />
            <div className="ark-ap">
              <div className="ark-ap-quick">
                <button
                  type="button"
                  className="ark-ap-tile"
                  data-shape="medal"
                  disabled={!rep.ok}
                  data-selected={sel?.type === 'assoc_reputation' || undefined}
                  onClick={() => setPickedAction({ type: 'assoc_reputation' })}
                  title={rep.reason ?? `声望任务：强度 ${rep.need}，派 ${rep.workers} 名协会事务员`}
                >
                  <ArkIco name="reputation" size={30} />
                  <span>声望 +2</span>
                  <small>强度 {rep.need}</small>
                </button>
                {pending.side2 && (
                  <button
                    type="button"
                    className="ark-ap-tile"
                    data-shape="medal"
                    disabled={!canDonate}
                    data-selected={sel?.type === 'assoc_donate' || undefined}
                    onClick={() => setPickedAction({ type: 'assoc_donate' })}
                    title={pending.used.length === 0 ? '先做一项任务才能捐款' : `付 ${view.nextDonationCost} 金，保护 +1`}
                  >
                    <span className="ark-ap-donate">
                      <ArkEffect k="money" n={view.nextDonationCost} size={18} />
                      <span>→</span>
                      <ArkEffect k="conservation" n={1} size={18} />
                    </span>
                    <span>捐款</span>
                    <small>{pending.used.length === 0 ? '先做一项任务' : '每次限 1 次'}</small>
                  </button>
                )}
                {pending.used.length > 0 && (
                  <button
                    type="button"
                    className="ark-ap-tile"
                    data-shape="done"
                    data-selected={sel?.type === 'assoc_done' || undefined}
                    onClick={() => setPickedAction({ type: 'assoc_done' })}
                  >
                    <span className="ark-ap-done-mark">✓</span>
                    <span>结束协会</span>
                    <small>余下强度作废</small>
                  </button>
                )}
              </div>

              <section className="ark-ap-group" data-off={!zoo.ok || undefined}>
                <GroupHead title="友好动物园" t={zoo} hint="该洲动物 −3 金" />
                <div className="ark-ap-row" data-n="5">
                  {ARK_CONTINENTS.map((c: ArkContinent) => {
                    const avail = zoo.ok && arkCanTakePartnerZoo(view, me, c);
                    const owned = me.partnerZoos.includes(c);
                    return (
                      <button
                        key={c}
                        type="button"
                        className="ark-ap-tile"
                        data-shape="continent"
                        disabled={!avail}
                        data-owned={owned || undefined}
                        data-selected={(sel?.type === 'assoc_partner_zoo' && sel.continent === c) || undefined}
                        onClick={() => setPickedAction({ type: 'assoc_partner_zoo', continent: c })}
                        title={owned ? `已有${ARK_CONTINENT_NAMES[c]}友好动物园` : !view.partnerZoosAvailable.includes(c) ? '已被拿走' : `${ARK_CONTINENT_NAMES[c]}友好动物园`}
                      >
                        <ArkArtImg srcs={ARK_PARTNER_ZOO_SHAPE[c]} alt="" className="ark-ap-shape" lazy={false} />
                        <span>{ARK_CONTINENT_NAMES[c]}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="ark-ap-group" data-off={!uni.ok || undefined}>
                <GroupHead title="合作大学" t={uni} />
                <div className="ark-ap-row" data-n="3">
                  {ARK_UNIVERSITIES.map((u: ArkUniversityId) => {
                    const avail = uni.ok && arkCanTakeUniversity(view, me, u);
                    return (
                      <button
                        key={u}
                        type="button"
                        className="ark-ap-tile"
                        data-shape="crest"
                        disabled={!avail}
                        data-selected={(sel?.type === 'assoc_university' && sel.university === u) || undefined}
                        onClick={() => setPickedAction({ type: 'assoc_university', university: u })}
                        title={ARK_UNIVERSITY_INFO[u].desc}
                      >
                        <ArkArtImg srcs={ARK_UNIVERSITY_CREST[u]} alt="" className="ark-ap-shape" lazy={false} />
                        <ArkUniReward u={u} size={15} />
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="ark-ap-group" data-off={!proj.ok || supports.length === 0 || undefined}>
                <GroupHead title="支持保护项目" t={proj.ok && supports.length === 0 ? { ...proj, reason: '没有能支持的项目' } : proj} />
                {proj.ok && supports.length > 0 && (
                  <>
                    <div className="ark-ap-toks">
                      <span>拿走第几枚项目标记</span>
                      {freeTokens.map((tIdx) => {
                        const effs = ARK_MAP_DEFS[me.mapId].tokens[tIdx]?.effects ?? [];
                        const repeat = ARK_MAP_DEFS[me.mapId].tokens[tIdx]?.repeats;
                        return (
                          <button
                            key={tIdx}
                            type="button"
                            className="ark-tok-chip"
                            data-on={assocTokenIdx === tIdx || undefined}
                            onClick={() => setAssocTokenIdx(tIdx)}
                            title={`${arkEffectsText(effs)}${repeat && effs.length > 0 ? '（之后每次休息再给）' : ''}`}
                          >
                            <b>{tIdx + 1}</b>
                            {effs.length > 0 ? effs.map(([k, n], i) => <ArkEffect key={i} k={k} n={n} size={14} />) : <i>无</i>}
                          </button>
                        );
                      })}
                    </div>
                    <div className="ark-ap-projs">
                      {supports.map((s, idx) => {
                        const pj = arkCard(s.projectId);
                        const slot = pj.type === 'project' ? pj.slots.find((sl) => sl.position === s.position) : null;
                        const rel = s.releaseOptions?.[0];
                        const breed = s.breedingOptions?.[0];
                        const isSel =
                          sel?.type === 'assoc_project' &&
                          sel.projectId === s.projectId &&
                          sel.position === s.position &&
                          sel.source === s.source;
                        return (
                          <button
                            key={`${s.projectId}-${s.position}-${s.source}-${idx}`}
                            type="button"
                            className="ark-ap-proj"
                            data-selected={isSel || undefined}
                            onClick={() =>
                              setPickedAction({
                                type: 'assoc_project',
                                projectId: s.projectId,
                                position: s.position,
                                leftTokenIndex: freeTokens.includes(assocTokenIdx) ? assocTokenIdx : freeTokens[0],
                                source: s.source,
                                ...(s.displayIndex !== undefined ? { displayIndex: s.displayIndex } : {}),
                                ...(rel ? { releaseAnimalId: rel } : {}),
                                ...(breed ? { breedingCardId: breed } : {}),
                              })
                            }
                          >
                            <span className="ark-ap-proj-thumb">
                              <ArkArtImg srcs={arkCardArtChain(s.projectId)} alt="" />
                            </span>
                            <span className="ark-ap-proj-main">
                              <b>
                                {pj.name} · 第 {s.position} 档
                                {s.source === 'hand' ? ' · 手牌' : s.source === 'display' ? ` · 展示区 ${(s.displayIndex ?? 0) + 1} 号` : ''}
                              </b>
                              <small>
                                {slot ? arkSlotRewardText(slot) : ''}
                                {slot && pj.type === 'project' ? ` · 条件：${arkProjectSlotCondition(pj, slot)}` : ''}
                                {rel ? ` · 放归【${arkCard(rel).name}】` : ''}
                                {breed ? ` · 用【${arkCard(breed).name}】的标记` : ''}
                              </small>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </section>
            </div>
          </>
        );
      }

      case 'act_sponsors': {
        const up = view.turn ? me.upgraded.includes('sponsors') : me.upgraded.includes('sponsors');
        const list = arkPlayableSponsors({ state: view, player: me, hand: view.myHand, budget: pending.budget, allowDisplay: up });
        return (
          <>
            <Header kicker="行动 · 赞助商" title={`可用等级预算 ${pending.budget}`} />
            <div className="ark-choice-list">
              {pending.played === 0 && (
                <button
                  type="button"
                  data-tone="gold"
                  className="ark-choice-btn"
                  data-selected={pickedAction?.type === 'sponsors_break' || undefined}
                  onClick={() => setPickedAction({ type: 'sponsors_break' })}
                >
                  <b>跳过赞助商：领 {pending.strength * (up ? 2 : 1)} 金并推进休息 {pending.strength} 格</b>
                  <small>不打出赞助商牌直接补充资金</small>
                </button>
              )}
              {list.map((sp, i) => (
                <button
                  key={`${sp.cardId}-${i}`}
                  type="button"
                  className="ark-choice-btn"
                  data-selected={
                    (pickedAction?.type === 'play_sponsor' && pickedAction.cardId === sp.cardId && pickedAction.displayIndex === sp.displayIndex) || undefined
                  }
                  onClick={() => setPickedAction({ type: 'play_sponsor', cardId: sp.cardId, ...(sp.displayIndex !== undefined ? { displayIndex: sp.displayIndex } : {}) })}
                >
                  <b>
                    打出【{arkCard(sp.cardId).name}】（等级 {sp.level}
                    {sp.extraCost > 0 ? ` + 展示位 ${sp.extraCost} 金` : ''}）
                  </b>
                  <small>{arkSponsor(sp.cardId).effects.map((e) => e.text).join(' ')}</small>
                </button>
              ))}
              {pending.played > 0 && (
                <button
                  type="button"
                  className="ark-choice-btn"
                  data-selected={pickedAction?.type === 'sponsors_done' || undefined}
                  onClick={() => setPickedAction({ type: 'sponsors_done' })}
                >
                  <b>完成赞助商行动</b>
                  <small>保留剩余预算不打牌</small>
                </button>
              )}
            </div>
          </>
        );
      }

      case 'upgrade':
      case 'upgrade_or_worker': {
        return (
          <>
            <Header
              kicker={pending.kind === 'upgrade_or_worker' ? '2 保护点里程碑' : '升级行动牌'}
              title={pending.kind === 'upgrade_or_worker' ? '升级 1 张行动牌至 II 面，或雇佣 1 名协会事务员' : '选择 1 张行动牌翻至 II 面'}
            />
            <div className="ark-choice-list">
              {ARK_ACTIONS.filter((a) => !me.upgraded.includes(a)).map((act) => (
                <button
                  key={act}
                  type="button"
                  className="ark-choice-btn ark-up-btn"
                  data-selected={(pickedAction?.type === 'choose_upgrade' && pickedAction.action === act) || undefined}
                  onClick={() => setPickedAction({ type: 'choose_upgrade', action: act })}
                >
                  <ArkArtImg srcs={arkActionArtChain(act, true)} alt="" className="ark-up-thumb" lazy={false} />
                  <div>
                    <b>升级【{ARK_ACTION_NAMES[act]} I → II】</b>
                    <small>{ARK_ACTION_SHORT_DESC[act].ii}</small>
                  </div>
                </button>
              ))}
              {pending.kind === 'upgrade_or_worker' && me.workers < 4 && (
                <button
                  type="button"
                  data-tone="gold"
                  className="ark-choice-btn"
                  data-selected={pickedAction?.type === 'choose_worker' || undefined}
                  onClick={() => setPickedAction({ type: 'choose_worker' })}
                >
                  <b>雇佣 1 位额外协会事务员（当前 {me.workers}/4）</b>
                  <small>立即增加 1 位可派遣的协会事务员</small>
                </button>
              )}
            </div>
          </>
        );
      }

      case 'conservation_tile': {
        const tiles: Array<ArkBonusTileId | 'money5'> = ['money5', ...(view.bonusTiles[pending.space] ?? [])];
        return (
          <>
            <Header kicker={`${pending.space} 保护点里程碑`} title="挑选 1 枚奖励板块或领取 5 金" />
            <div className="ark-choice-list">
              {tiles.map((t) => (
                <button
                  key={t}
                  type="button"
                  data-tone={t === 'money5' ? undefined : 'gold'}
                  className="ark-choice-btn"
                  data-selected={(pickedAction?.type === 'choose_cp_tile' && pickedAction.tile === t) || undefined}
                  onClick={() => setPickedAction({ type: 'choose_cp_tile', tile: t })}
                >
                  <b>{t === 'money5' ? '领取 5 金币（常驻选项）' : `板块：${ARK_BONUS_TILE_INFO[t].name}`}</b>
                  <small>{t === 'money5' ? '立即获得 5 金' : ARK_BONUS_TILE_INFO[t].desc}</small>
                </button>
              ))}
            </div>
          </>
        );
      }

      case 'ab_pick':
      case 'ab_hunter':
      case 'ab_resist': {
        const cards = pending.cards;
        const canSkip = pending.kind === 'ab_hunter';
        return (
          <>
            <Header
              kicker={pending.kind === 'ab_resist' ? '坚韧' : pending.sourceLabel}
              title={pending.kind === 'ab_pick' ? `选留 ${pending.count} 张加入手牌` : pending.kind === 'ab_resist' ? '挑选 1 张终局计分牌保留' : '挑选 1 张翻出的动物牌加入手牌'}
            />
            <div className="ark-sheet-grid">
              {cards.map((cid) => {
                const isAnimal = arkCard(cid).type === 'animal';
                const disabled = pending.kind === 'ab_hunter' && !isAnimal;
                const selected =
                  (pickedAction?.type === 'ab_pick_card' && pickedAction.cardId === cid) ||
                  (pickedAction?.type === 'ab_hunter_take' && pickedAction.cardId === cid) ||
                  (pickedAction?.type === 'ab_resist_keep' && pickedAction.cardId === cid);
                return (
                  <ArkCardFace
                    key={cid}
                    cardId={cid}
                    variant="market"
                    selected={selected}
                    playable={!disabled}
                    dim={disabled}
                    onClick={
                      disabled
                        ? undefined
                        : () =>
                            setPickedAction(
                              pending.kind === 'ab_pick'
                                ? { type: 'ab_pick_card', cardId: cid }
                                : pending.kind === 'ab_resist'
                                  ? { type: 'ab_resist_keep', cardId: cid }
                                  : { type: 'ab_hunter_take', cardId: cid },
                            )
                    }
                  />
                );
              })}
            </div>
            {canSkip && (
              <button
                type="button"
                className="ark-choice-btn mt-1"
                data-selected={(pickedAction?.type === 'ab_hunter_take' && pickedAction.cardId === 'skip') || undefined}
                onClick={() => setPickedAction({ type: 'ab_hunter_take', cardId: 'skip' })}
              >
                <b>放弃拿牌（跳过）</b>
              </button>
            )}
          </>
        );
      }

      case 'ab_snap': {
        return (
          <>
            <Header kicker="动物技能 · 快拍" title={`可从展示区直接拿取 ${pending.left} 张牌`} />
            <div className="ark-sheet-grid">
              {view.display.map((cid, idx) =>
                cid ? (
                  <ArkCardFace
                    key={`${cid}-${idx}`}
                    cardId={cid}
                    variant="market"
                    extraBadge={`${idx + 1} 号位`}
                    playable
                    selected={pickedAction?.type === 'ab_snap_take' && pickedAction.folderIndex === idx}
                    onClick={() => setPickedAction({ type: 'ab_snap_take', folderIndex: idx })}
                  />
                ) : null,
              )}
            </div>
            <div className="ark-choice-list">
              {pending.canReplenish && (
                <button
                  type="button"
                  data-tone="gold"
                  className="ark-choice-btn"
                  data-selected={pickedAction?.type === 'ab_snap_replenish' || undefined}
                  onClick={() => setPickedAction({ type: 'ab_snap_replenish' })}
                >
                  <b>先补充展示区空白文件夹</b>
                </button>
              )}
              <button
                type="button"
                className="ark-choice-btn"
                data-selected={pickedAction?.type === 'ab_snap_skip' || undefined}
                onClick={() => setPickedAction({ type: 'ab_snap_skip' })}
              >
                <b>跳过拿牌</b>
              </button>
            </div>
          </>
        );
      }

      case 'ab_sun':
      case 'ab_pouch':
      case 'discard_hand': {
        const isSun = pending.kind === 'ab_sun';
        const isPouch = pending.kind === 'ab_pouch';
        return (
          <>
            <Header
              kicker={isSun ? '日光浴' : isPouch ? '育儿袋' : '弃掉手牌'}
              title={
                isSun
                  ? `还可卖出手牌换 4 金/张（剩余 ${pending.left} 次）`
                  : isPouch
                    ? `还可将手牌压入卡下换 +2 魅力/张（剩余 ${pending.left} 次）`
                    : `请选择 1 张手牌弃掉（还需弃 ${pending.count} 张）`
              }
            />
            <div className="ark-sheet-grid">
              {view.myHand.map((cid, i) => (
                <ArkCardFace
                  key={`${cid}-${i}`}
                  cardId={cid}
                  variant="market"
                  playable
                  selected={
                    (pickedAction?.type === 'ab_sun_sell' && pickedAction.cardId === cid) ||
                    (pickedAction?.type === 'ab_pouch_tuck' && pickedAction.cardId === cid) ||
                    (pickedAction?.type === 'discard_hand' && pickedAction.cardId === cid)
                  }
                  onClick={() =>
                    setPickedAction(
                      isSun
                        ? { type: 'ab_sun_sell', cardId: cid }
                        : isPouch
                          ? { type: 'ab_pouch_tuck', cardId: cid }
                          : { type: 'discard_hand', cardId: cid },
                    )
                  }
                />
              ))}
            </div>
            {(isSun || isPouch) && (
              <button
                type="button"
                className="ark-choice-btn"
                data-selected={
                  (pickedAction?.type === 'ab_sun_sell' && pickedAction.cardId === 'done') ||
                  (pickedAction?.type === 'ab_pouch_tuck' && pickedAction.cardId === 'done') || undefined
                }
                onClick={() =>
                  setPickedAction(
                    isSun ? { type: 'ab_sun_sell', cardId: 'done' } : { type: 'ab_pouch_tuck', cardId: 'done' },
                  )
                }
              >
                <b>不再继续（完成）</b>
              </button>
            )}
          </>
        );
      }

      case 'take_card': {
        const folders = arkDisplayFoldersInRange(view, me);
        return (
          <>
            <Header kicker="奖励抽牌" title="从牌库抽 1 张，或从声望范围内拿 1 张展示牌" />
            <div className="ark-choice-list">
              <button
                type="button"
                className="ark-choice-btn"
                data-selected={pickedAction?.type === 'take_card_deck' || undefined}
                onClick={() => setPickedAction({ type: 'take_card_deck' })}
              >
                <b>从牌库顶暗抽 1 张</b>
              </button>
              {folders.map((idx) => (
                <button
                  key={idx}
                  type="button"
                  data-tone="gold"
                  className="ark-choice-btn"
                  data-selected={(pickedAction?.type === 'take_card_display' && pickedAction.folderIndex === idx) || undefined}
                  onClick={() => setPickedAction({ type: 'take_card_display', folderIndex: idx })}
                >
                  <b>拿展示区 {idx + 1} 号位【{arkCard(view.display[idx]!).name}】</b>
                </button>
              ))}
            </div>
          </>
        );
      }

      case 'clever':
      case 'ab_boost':
      case 'place_multiplier':
      case 'multiplier_repeat':
      case 'extra_action':
      case 'gain_partner_zoo':
      case 'gain_university':
      case 'paid_sponsor':
      case 'move_animals':
      case 'ab_project':
      case 'ab_dig':
      case 'ab_pilfer_pick':
      case 'ab_hypnosis_pick':
      case 'ab_pilfer':
      case 'waza_kind':
      case 'okapi_stable': {
        const options = buildQuickOptions(view, me, pending);
        return (
          <>
            <Header kicker="特效抉择" title={quickTitle(pending)} />
            <div className="ark-choice-list">
              {options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  data-tone={opt.gold ? 'gold' : undefined}
                  className={opt.thumb ? 'ark-choice-btn ark-choice-row' : 'ark-choice-btn'}
                  data-selected={JSON.stringify(pickedAction) === JSON.stringify(opt.action) || undefined}
                  onClick={() => setPickedAction(opt.action)}
                >
                  {opt.thumb && <ArkArtImg srcs={Array.isArray(opt.thumb) ? opt.thumb : [opt.thumb]} alt="" className="ark-choice-thumb" lazy={false} />}
                  <div>
                    <b>{opt.label}</b>
                    {opt.sub && <small>{opt.sub}</small>}
                  </div>
                </button>
              ))}
            </div>
          </>
        );
      }

      default:
        return null;
    }
  };

  return (
    <div className="ark-modal-backdrop">
      <div className="ark-modal ark-sheet" role="dialog" aria-label="行动决策">
        {renderPendingBody()}
        <div className="ark-sheet-foot">
          <div className="ark-sheet-actions">
            {cancelBtn}
            <button
              type="button"
              disabled={busy || !pickedAction}
              onClick={() => pickedAction && void onAction(pickedAction)}
              className="ark-btn ark-btn-primary flex-1"
            >
              {pickedAction ? '确认执行' : '先点选一个选项'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function quickTitle(step: ArkPendingStep): string {
  switch (step.kind) {
    case 'clever': return '「机灵」：可将任意 1 张行动牌移到 1 号位';
    case 'ab_boost': return `「推进」：可将「${ARK_ACTION_NAMES[step.action]}」放到 1 号位或 5 号位`;
    case 'place_multiplier': return '放置 ×2 倍增标记到任意 1 张行动牌';
    case 'multiplier_repeat': return '是否消耗 ×2 倍增标记再执行一次刚才的行动？';
    case 'extra_action': return step.label;
    case 'gain_partner_zoo': return '免费选择 1 座可用友好动物园';
    case 'gain_university': return '免费选择 1 所可用合作大学';
    case 'paid_sponsor': return '付费打出 1 张手牌中的赞助商（支付等于等级的金币）';
    case 'move_animals': return '是否将已有标准围栏中的动物免费迁入新的特殊围栏？';
    case 'ab_project': return '抽取 1 项未上场的基础保护项目加入手牌';
    case 'ab_dig': return `「挖掘」：剩余 ${step.left} 次，可丢弃展示区或手牌重抽`;
    case 'ab_pilfer_pick': return '选择 1 位顺手牵羊目标玩家';
    case 'ab_hypnosis_pick': return '选择 1 位催眠借牌目标玩家';
    case 'ab_pilfer': return '你成为「顺手牵羊」目标：交出 1 张随机手牌或 5 金';
    case 'waza_kind': return '「世界动物园协会特别任务」：选定专攻小型或大型动物';
    case 'okapi_stable': return '是否移除霍加狓棚厩 1 枚标记并付费打 1 张赞助商？';
    default: return '请选择';
  }
}

function buildQuickOptions(
  view: ArkView,
  me: ArkView['players'][number],
  step: ArkPendingStep,
): Array<{ label: string; sub?: string; gold?: boolean; thumb?: string | string[]; action: ArkAction }> {
  const out: Array<{ label: string; sub?: string; gold?: boolean; thumb?: string | string[]; action: ArkAction }> = [];
  if (step.kind === 'clever') {
    for (const a of me.slots.slice(1)) {
      out.push({ label: `把「${ARK_ACTION_NAMES[a]}」移至 1 号位`, action: { type: 'clever_move', action: a } });
    }
    out.push({ label: '不移动（跳过）', action: { type: 'clever_move', action: 'skip' } });
  } else if (step.kind === 'ab_boost') {
    out.push(
      { label: `将「${ARK_ACTION_NAMES[step.action]}」放至 1 号位`, gold: true, action: { type: 'ab_boost_place', slot: 1 } },
      { label: `将「${ARK_ACTION_NAMES[step.action]}」放至 5 号位`, gold: true, action: { type: 'ab_boost_place', slot: 5 } },
      { label: '保持原位（跳过）', action: { type: 'ab_boost_place', slot: 'skip' } },
    );
  } else if (step.kind === 'place_multiplier') {
    for (const a of ARK_ACTIONS) {
      out.push({ label: `放在「${ARK_ACTION_NAMES[a]}」上 (×2)`, gold: true, action: { type: 'place_multiplier', action: a } });
    }
  } else if (step.kind === 'multiplier_repeat') {
    out.push(
      { label: '发动 ×2 倍增重复执行', gold: true, action: { type: 'multiplier_repeat', repeat: true } },
      { label: '放弃重复（浪费本次倍增）', action: { type: 'multiplier_repeat', repeat: false } },
    );
  } else if (step.kind === 'extra_action') {
    const owner = view.players[step.owner] ?? me;
    for (const a of step.actions) {
      const s = owner.slots.indexOf(a) + 1;
      out.push({ label: `以强度 ${s} 执行「${ARK_ACTION_NAMES[a]}」`, gold: true, action: { type: 'extra_action_play', action: a, xTokens: 0 } });
    }
    if (step.optional || out.length === 0) {
      out.push({ label: '跳过额外行动', action: { type: 'extra_action_play', action: 'skip', xTokens: 0 } });
    }
  } else if (step.kind === 'gain_partner_zoo') {
    for (const c of ARK_CONTINENTS) {
      if (arkCanTakePartnerZoo(view, me, c)) {
        out.push({ label: `${ARK_CONTINENT_NAMES[c]}友好动物园`, gold: true, thumb: ARK_PARTNER_ZOO_SHAPE[c], action: { type: 'gain_partner_zoo', continent: c } });
      }
    }
  } else if (step.kind === 'gain_university') {
    for (const u of ARK_UNIVERSITIES) {
      if (arkCanTakeUniversity(view, me, u)) {
        out.push({ label: ARK_UNIVERSITY_INFO[u].name, sub: ARK_UNIVERSITY_INFO[u].desc, gold: true, thumb: ARK_UNIVERSITY_CREST[u], action: { type: 'gain_university', university: u } });
      }
    }
  } else if (step.kind === 'paid_sponsor') {
    for (const cid of view.myHand) {
      if (arkCard(cid).type === 'sponsor' && me.money >= arkSponsorLevel(me, cid)) {
        out.push({ label: `花 ${arkSponsorLevel(me, cid)} 金打出【${arkCard(cid).name}】`, gold: true, action: { type: 'paid_sponsor_play', cardId: cid } });
      }
    }
    out.push({ label: '放弃（跳过）', action: { type: 'paid_sponsor_skip' } });
  } else if (step.kind === 'move_animals') {
    const b = me.buildings[step.buildingId];
    if (b) {
      for (const m of arkMovableSpecialAnimals(me, b)) {
        out.push({ label: `将【${arkCard(m.cardId).name}】迁入并腾出原围栏`, gold: true, action: { type: 'move_animal', cardId: m.cardId } });
      }
    }
    out.push({ label: '完成搬迁', action: { type: 'move_animal_done' } });
  } else if (step.kind === 'ab_project') {
    for (const p of step.only ?? ['101', '102', '103', '104', '105', '106', '107', '108', '109', '110', '111', '112']) {
      if (!view.baseProjects.includes(p)) {
        out.push({ label: `拿取基础项目【${arkCard(p).name}】`, gold: true, action: { type: 'ab_project_take', projectId: p } });
      }
    }
    out.push({ label: '跳过', action: { type: 'ab_project_take', projectId: 'skip' } });
  } else if (step.kind === 'ab_dig') {
    view.display.forEach((cid, idx) => {
      if (cid) out.push({ label: `弃掉展示区 ${idx + 1} 号【${arkCard(cid).name}】并补充`, action: { type: 'ab_dig_display', folderIndex: idx } });
    });
    view.myHand.forEach((cid) => {
      out.push({ label: `弃掉手牌【${arkCard(cid).name}】并暗抽 1 张`, action: { type: 'ab_dig_hand', cardId: cid } });
    });
    out.push({ label: '结束挖掘', action: { type: 'ab_dig_done' } });
  } else if (step.kind === 'ab_pilfer_pick' || step.kind === 'ab_hypnosis_pick') {
    for (const s of step.candidates) {
      out.push({ label: `目标：${view.players[s]?.nickname ?? `玩家 ${s + 1}`}`, gold: true, action: { type: 'ab_pick_target', targetSeat: s } });
    }
  } else if (step.kind === 'ab_pilfer') {
    if (view.myHand.length > 0) out.push({ label: '随机交出 1 张手牌', action: { type: 'ab_pilfer_respond', mode: 'card' } });
    out.push({ label: `交出 ${Math.min(5, me.money)} 金`, action: { type: 'ab_pilfer_respond', mode: 'money' } });
  } else if (step.kind === 'waza_kind') {
    out.push(
      { label: '专攻小型动物（≤ 2 格），每只 +2 魅力', gold: true, action: { type: 'waza_choose_kind', kind: 'small' } },
      { label: '专攻大型动物（≥ 4 格），每只 +4 魅力', gold: true, action: { type: 'waza_choose_kind', kind: 'large' } },
    );
  } else if (step.kind === 'okapi_stable') {
    out.push(
      { label: '移除 1 枚标记并付费打出赞助商', gold: true, action: { type: 'okapi_respond', use: true } },
      { label: '暂不使用', action: { type: 'okapi_respond', use: false } },
    );
  }
  return out;
}

export type ArkRulesTab = 'flow' | 'icons' | 'actions' | 'tracks' | 'build' | 'score';
type RulesTab = ArkRulesTab;

export function ArkRulesModal({
  playerCount,
  initialTab = 'flow',
  onClose,
}: {
  playerCount: number;
  initialTab?: RulesTab;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<RulesTab>(initialTab);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (boxRef.current) boxRef.current.scrollTop = 0;
  }, [tab]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="ark-modal-backdrop" onClick={onClose}>
      <div ref={boxRef} className="ark-modal ark-rules" role="dialog" aria-label="方舟动物园规则" onClick={(e) => e.stopPropagation()}>
        <div className="ark-rules-top">
          <div className="flex items-center justify-between">
            <h3 className="ark-sheet-title">《方舟动物园》规则速查</h3>
            <button type="button" onClick={onClose} className="ark-icon-close" aria-label="关闭">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="ark-tabs" role="tablist">
            {(
              [
                ['flow', '流程'],
                ['icons', '图标说明'],
                ['actions', '五大行动'],
                ['tracks', '轨道休息'],
                ['build', '建筑图标'],
                ['score', '计分'],
              ] as const
            ).map(([k, lbl]) => (
              <button key={k} type="button" data-on={tab === k || undefined} onClick={() => setTab(k)}>
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div key={tab} className="ark-rules-body">
          {tab === 'flow' && (
            <ol className="ark-steps">
              <li>
                <b>开局准备</b>
                <ul>
                  <li>每人 25 金、1 声望、1 位协会事务员、5 张按「1 动物 / 2 抽牌 / 3 建造 / 4 协会 / 5 赞助」排布的 I 面行动牌。</li>
                  <li>暗抽 2 张终局计分牌与 8 张起始牌，从 8 张中选留 4 张。</li>
                </ul>
              </li>
              <li>
                <b>轮流回合</b>
                <ul>
                  <li>选择 1 张行动牌按当前号位强度（1–5）执行；或把任意卡放回 1 号位拿取 1 枚 X 标记。</li>
                  <li>可用 X 标记临时为行动强度 +1/枚（最多携带 5 枚）。用完的行动牌回到 1 号位，其余顺移右滑。</li>
                </ul>
              </li>
              <li>
                <b>多人人数与休息轨长度</b>
                <div className="ark-table-list">
                  {[
                    [1, '单人 27 回合 · 6 轮（7/6/5/4/3/2 回合），每轮后休息并自动捐款'],
                    [2, '2 人 · 休息轨 9 格，3 个基础项目开局预封 1 / 2 / 3 档'],
                    [3, '3 人 · 休息轨 12 格，3 个基础项目，展示区上方 3 项目槽'],
                    [4, '4 人 · 休息轨 15 格，4 个基础项目，展示区上方 4 项目槽'],
                  ].map(([n, txt]) => (
                    <div key={n} data-on={playerCount === n || undefined}>
                      <span>{n} 人</span>
                      <div>{txt}</div>
                    </div>
                  ))}
                </div>
              </li>
            </ol>
          )}

          {tab === 'icons' && (
            <div className="ark-rules-plain">
              <div className="ark-rules-legend-head">资源与标记</div>
              <div className="ark-ico-legend">
                {(
                  [
                    ['money', '金币', '建造、放养动物、打赞助商都要花。'],
                    ['xtoken', 'X 标记', '执行行动前每用 1 枚，强度 +1，最多存 5 枚。也可以把 1 张行动牌放回 1 号位、不执行，换 1 枚。'],
                    ['appeal', '魅力', '主要分数来源；每次中场休息按魅力拿金币。'],
                    ['conservation', '保护点', '越高，终局线越低（见下方「进度轨」）。'],
                    ['reputation', '声望', '决定能拿展示区第几号位的牌，经过 5、8、10–15 有奖励。'],
                    ['worker', '协会事务员', '做协会行动时派出去，中场休息时回来。暗色的是已派出的。'],
                    ['projectToken', '项目标记', '地图左侧 7 枚。支持 1 个保护项目就拿走 1 枚，露出的奖励立即获得。'],
                    ['card', '拿 1 张牌', '从牌库摸，或拿声望范围内的展示区牌。'],
                    ['upgrade', '升级', '把 1 张行动牌翻到 II 面。'],
                    ['break', '中场休息', '休息轨走满时全员结算：弃到手牌上限、收回协会事务员、领收入。'],
                  ] as const
                ).map(([k, name, desc]) => (
                  <div key={k} className="ark-ico-legend-item">
                    <ArkIco name={k} size={30} />
                    <div>
                      <b>{name}</b>
                      <small>{desc}</small>
                    </div>
                  </div>
                ))}
                <div className="ark-ico-legend-item">
                  <span className="ark-ico-legend-sym"><RotateCcw className="w-4 h-4" /></span>
                  <div>
                    <b>循环图标</b>
                    <small>这个奖励拿到后，之后每次中场休息再给一次。</small>
                  </div>
                </div>
              </div>

              <div className="ark-rules-legend-head">动物类别、科研与地形</div>
              <div className="ark-ico-legend ark-ico-legend-tight">
                {(['bird', 'herbivore', 'predator', 'primate', 'reptile', 'bear', 'pet', 'science', 'water', 'rock'] as const).map((k) => (
                  <div key={k} className="ark-ico-legend-item">
                    <ArkIco name={k} size={26} />
                    <b>{ARK_ICO_LABEL[k]}</b>
                  </div>
                ))}
              </div>
              <p>大洲用风景小图加名字表示（非洲、美洲、亚洲、澳洲、欧洲）。友好动物园让同一大洲的动物便宜 3 金。</p>

              <div className="ark-rules-legend-head">怎么看卡面</div>
              <ul className="ark-rules-list">
                <li>左上：动物的价格，或赞助商的等级（「赞助」行动强度至少要这么高）。</li>
                <li>插画右下：这只动物要住多大的围栏（或只能住宠物园等特殊围栏）。</li>
                <li>名字下面第一行：这张牌放进园区后提供的图标。</li>
                <li>「需」一行：打出条件。水域、岩石图标表示围栏要紧挨这种地形格，×2 表示 2 格。</li>
                <li>最下面的图标和数字：打出就得的魅力、保护、声望。</li>
                <li>右上角放大镜：看大卡和完整说明，还会标出你哪些条件还没满足。</li>
              </ul>

              <div className="ark-rules-legend-head">进度轨</div>
              <ul className="ark-rules-list">
                <li>终局线：终局时魅力要达到的分数。保护每 +1，终局线降 2；超过 10 点后每 +1 降 3。有人魅力追上自己的终局线就触发终局。</li>
                <li>保护到 2 点：升级 1 张行动牌，或多 1 名协会事务员。到 5、8 点：拿 1 块奖励板块，或拿 5 金。</li>
                <li>全场第一个到 10 点保护时，所有人各弃 1 张终局计分牌。</li>
                <li>声望轨是 S 形：上排 0→7 从左往右，下排 8→15 从右往左。格子下面是经过时的奖励，再下面的「N号」是这个声望能拿到展示区第几号位。「抽牌」没升级到 II 面时，声望最高 9；15 以后每多 1 点改为魅力 +1。</li>
                <li>友好动物园、合作大学那一行：拿到第几座友好动物园、第几所合作大学、第 4 名协会事务员时，地图额外给的奖励。</li>
              </ul>

              <div className="ark-rules-legend-head">地图标记</div>
              <ul className="ark-rules-list">
                <li>水域、岩石：不能盖建筑；有些动物的围栏要紧挨它们。</li>
                <li>需建造 II：「建造」升级到 II 面后才能在这里盖。</li>
                <li>
                  带文字的格子：盖住时立即获得——
                  {Object.entries(ARK_HEX_BONUS_LABEL)
                    .map(([k, lbl]) => `「${lbl}」${ARK_HEX_BONUS_HELP[k] ?? ''}`)
                    .join('；')}
                  。
                </li>
                <li>建筑上的「4 格围栏」下面一行是住在里面的动物，「空」表示还能放；「爬行馆 2/5」表示已住 2 个位置，最多 5 个（宠物园最多 3 个）。</li>
                <li>售货亭：中场休息时，紧挨它的每座休憩亭、特殊围栏、独特建筑，以及住了动物的标准围栏，各给 1 金。休憩亭：建好立刻魅力 +1。</li>
              </ul>

              <div className="ark-rules-legend-head">协会公共区</div>
              <p>四个任务格：声望 +2、友好动物园、合作大学、保护项目，左上角的数字是需要的「协会」行动强度。格子里的彩色方块是各玩家派出去的协会事务员，中场休息时收回。同一任务格已经有你的协会事务员时，再做这项任务要派 2 位。下面两行是还能拿的友好动物园和合作大学，最后一格是研究捐款。</p>

              <div className="ark-rules-legend-head">保护项目的小方格</div>
              <p>数字 = 这一档空着；彩色方块 = 被这个颜色的玩家占了（玩家名字旁的小方块就是这位玩家的颜色）；× = 本局人数少，这一档封闭。点项目可以看每一档的条件。支持项目要用「协会」行动派协会事务员（一般需要强度 5）；同一个项目通常每人只能支持一次，每一档只放一个人。</p>
            </div>
          )}

          {tab === 'actions' && (
            <div className="ark-rules-actions">
              {ARK_ACTIONS.map((a) => (
                <div key={a} className="ark-rules-act-card">
                  <span className="ark-rules-act-art">
                    <ArkArtImg srcs={arkActionArtChain(a, false)} alt="I 面" />
                    <ArkArtImg srcs={arkActionArtChain(a, true)} alt="II 面" />
                  </span>
                  <div>
                    <b>{ARK_ACTION_NAMES[a]}</b>
                    <p><span className="ark-side-badge" data-side="I">I 面</span> {ARK_ACTION_SHORT_DESC[a].i}</p>
                    <p><span className="ark-side-badge" data-side="II">II 面</span> {ARK_ACTION_SHORT_DESC[a].ii}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'tracks' && (
            <div className="ark-rules-plain">
              <p><b>声望轨（0–15）：</b>「抽牌」没升级到 II 面时最高 9。声望 0–1 / 2–3 / 4–6 / 7–9 / 10–12 / 13–15 分别能拿展示区第 1 / 1–2 / 1–3 / 1–4 / 1–5 / 1–6 号位。到 5 升级 1 张行动牌，到 8 多 1 名协会事务员，到 10、13 拿 1 张牌，到 11、14 保护 +1，到 12、15 得 1 枚 X 标记；15 以后每多 1 点声望改为魅力 +1。</p>
              <p><b>保护轨（0–41）：</b>到 2 点升级 1 张行动牌或多 1 名协会事务员；到 5、8 点拿 1 块奖励板块或 5 金；全场第一个到 10 点时，所有人各暗弃 1 张终局计分牌。</p>
              <p><b>中场休息 5 步：</b>① 手牌超过上限（平时 3 张，有手牌大学 5 张）的弃掉 → ② 清掉行动牌上的毒液、缠绕、倍增标记 → ③ 收回协会事务员，补满友好动物园和大学 → ④ 弃掉展示区 1、2 号位，其余左移并补满 → ⑤ 领魅力收入、售货亭收入、赞助商和项目标记的循环奖励。</p>
            </div>
          )}

          {tab === 'build' && (
            <div className="ark-rules-plain">
              <p><b>六角格建造规则：</b>每格花费 2 金，首建须碰地图边界，后续必须与己方建筑邻接。岩石与水域格不能直接盖住（综合研究员除外）。</p>
              <p><b>售货亭与休憩亭：</b>售货亭相互间距必须 ≥ 3 格，休息时每个相邻的休憩亭、独特建筑、特殊围栏或已入住标准围栏各赚 1 金；休憩亭立即 +1 魅力。</p>
              <p><b>特殊围栏：</b>宠物园（3 格，I 面即可）、爬行馆（5 格，II 面解锁）、大型鸟舍（5 格，II 面解锁），建成时可将标准围栏中的对应动物迁入并腾出旧围栏。</p>

              <div className="ark-rules-legend-head">地图地形与建筑格图鉴</div>
              <div className="ark-rules-legend">
                {[
                  [ARK_HEX_TERRAIN_ART.plain, '普通草地', '基础可建造地基'],
                  [ARK_HEX_TERRAIN_ART.water, '水域地形', '相邻放养需水动物'],
                  [ARK_HEX_TERRAIN_ART.rock, '岩石地形', '相邻放养需岩动物'],
                  [ARK_HEX_TERRAIN_ART.build2, '建造 II 格', '仅升级建造 II 可用'],
                  [ARK_HEX_BUILDING_ART.enclosureEmpty, '空标准围栏', '待放养对应大小动物'],
                  [ARK_HEX_BUILDING_ART.enclosureOccupied, '已入住围栏', '供相邻售货亭计费'],
                  [ARK_HEX_BUILDING_ART.kiosk, '售货亭', '间距 ≥3，休息时相邻+1金'],
                  [ARK_HEX_BUILDING_ART.pavilion, '休憩亭', '建成+1魅力并助邻售货亭'],
                  [ARK_HEX_BUILDING_ART.petting_zoo, '宠物园', '3格可养3只宠物动物'],
                  [ARK_HEX_BUILDING_ART.reptile_house, '爬行馆', '5格容纳爬行类动物'],
                  [ARK_HEX_BUILDING_ART.aviary, '大型鸟舍', '5格容纳鸟类动物'],
                  [ARK_HEX_BUILDING_ART.unique, '独特建筑', '赞助商专属地图板块'],
                ].map(([src, name, desc]) => (
                  <div key={name} className="ark-legend-item">
                    <img src={src} alt={name} draggable={false} />
                    <div>
                      <b>{name}</b>
                      <small>{desc}</small>
                    </div>
                  </div>
                ))}
              </div>

              <div className="ark-rules-legend-head">五大洲友好动物园、合作大学与科研所图鉴</div>
              <div className="ark-rules-legend">
                {ARK_CONTINENTS.map((c) => (
                  <div key={c} className="ark-legend-item">
                    <img src={ARK_CONTINENT_ART[c]} alt={ARK_CONTINENT_NAMES[c]} draggable={false} />
                    <div>
                      <b>{ARK_CONTINENT_NAMES[c]}园</b>
                      <small>提供大洲标记并 -3 金</small>
                    </div>
                  </div>
                ))}
                {ARK_UNIVERSITIES.map((u) => (
                  <div key={u} className="ark-legend-item">
                    <img src={ARK_UNIVERSITY_ART[u]} alt={ARK_UNIVERSITY_INFO[u].name} draggable={false} />
                    <div>
                      <b>{ARK_UNIVERSITY_INFO[u].name}</b>
                      <small>{ARK_UNIVERSITY_INFO[u].desc}</small>
                    </div>
                  </div>
                ))}
                <div className="ark-legend-item">
                  <img src={ARK_RESEARCH_ART.institute} alt="科研所" draggable={false} />
                  <div>
                    <b>科研所（地图 6 / 赞助）</b>
                    <small>盖住连接格后，打出动物可以无视 1 项前置条件</small>
                  </div>
                </div>
                <div className="ark-legend-item">
                  <img src={ARK_RESEARCH_ART.icon} alt="科研图标" draggable={false} />
                  <div>
                    <b>科研图标</b>
                    <small>满足实验室及保护项目科技需求</small>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'score' && (
            <div className="ark-rules-plain">
              <p><b>终局触发：</b>当有人满足「魅力 ≥ 目标魅力（由保护点决定）」时触发最后一轮（保护 ≤ 10 时目标为 114 - 2×CP；大于 10 时为 124 - 3×CP）。</p>
              <p><b>总分计算：</b>采用官方新版 100 分基准：<br /><code>总分 = 100 + 最终魅力 - 目标魅力（由最终保护点决定）</code>。</p>
              <p><b>终局加分：</b>先结算保有终局计分牌（每张最高 4 保护点）与已打出赞助商的棕色终局效果，再比较总分高低。</p>
              <div className="ark-rules-tie">平局判负顺序：先比已支持保护项目数，再比最终保护点，仍平比剩余金币。</div>
            </div>
          )}
        </div>

        <div className="ark-rules-foot">
          <button type="button" onClick={onClose} className="ark-btn ark-btn-primary w-full">知道了</button>
        </div>
      </div>
    </div>
  );
}

export function ArkSettlementModal({
  view,
  result,
  isSpectator,
  onDismiss,
  onRematch,
  onLeave,
}: {
  view: ArkView;
  result: MatchResult | null;
  isSpectator: boolean;
  onDismiss: () => void;
  onRematch: () => void;
  onLeave: () => void;
}) {
  const ranked = [...view.players].sort((a, b) => {
    const sa = a.scoreBreakdown?.finalScore ?? a.stats.score;
    const sb = b.scoreBreakdown?.finalScore ?? b.stats.score;
    if (sb !== sa) return sb - sa;
    return (b.scoreBreakdown?.projectsSupported ?? b.stats.projects) - (a.scoreBreakdown?.projectsSupported ?? a.stats.projects);
  });
  const topScore = Math.max(1, ranked[0]?.scoreBreakdown?.finalScore ?? ranked[0]?.stats.score ?? 100);
  const winner = ranked[0];
  const tiedTop =
    ranked.length >= 2 &&
    (ranked[1].scoreBreakdown?.finalScore ?? ranked[1].stats.score) ===
      (winner.scoreBreakdown?.finalScore ?? winner.stats.score);

  void result;

  return (
    <div className="ark-modal-backdrop" onClick={onDismiss}>
      <div className="ark-modal ark-result" role="dialog" aria-label="方舟动物园终局结算" onClick={(e) => e.stopPropagation()}>
        <div className="ark-result-hero">
          <button type="button" onClick={onDismiss} className="ark-result-close" aria-label="回到棋盘查看">
            <X className="w-4 h-4" />
          </button>
          <div className="ark-result-avatar">
            <Crown className="w-7 h-7 text-[#FDE68A] ark-result-crown" />
            <AvatarBadge seat={winner.seatIndex} avatarId={winner.avatarId} size="lg" />
          </div>
          <h3 className="ark-result-title">{winner.nickname} 夺得最佳生态园！</h3>
          <p className="ark-result-sub">
            官方 100 分制得分 {winner.scoreBreakdown?.finalScore ?? winner.stats.score} 分
            （净交汇 {winner.scoreBreakdown && winner.scoreBreakdown.netCrossover >= 0 ? `+${winner.scoreBreakdown.netCrossover}` : winner.scoreBreakdown?.netCrossover ?? 0}）
          </p>
        </div>

        <div className="ark-result-list">
          {ranked.map((pl, idx) => {
            const bd = pl.scoreBreakdown;
            const sc = bd?.finalScore ?? pl.stats.score;
            const pct = Math.max(8, Math.round((sc / topScore) * 100));
            return (
              <div
                key={pl.seatIndex}
                className="ark-result-row"
                data-win={idx === 0 || undefined}
                data-me={pl.seatIndex === view.mySeatIndex || undefined}
              >
                <div className="ark-result-head">
                  <span className="ark-result-rank" data-rank={idx + 1} data-seat-avatar={pl.seatIndex}>{idx + 1}</span>
                  <div className="flex-1 min-w-0">
                    <div className="ark-result-name">
                      <span>{pl.nickname}</span>
                      {pl.isBot && <AiMark size={14} />}
                    </div>
                    <div className="ark-result-meta">
                      魅力 {bd?.appeal ?? pl.appeal} · 保护 {bd?.finalCp ?? pl.conservation}（含终局计分牌 +{bd?.finalCardCp ?? 0} · 赞助 +{bd?.sponsorEndgameCp ?? 0}）· 支持项目 {bd?.projectsSupported ?? pl.stats.projects} 项
                    </div>
                  </div>
                  <div className="ark-result-total">
                    {sc}<small>分</small>
                  </div>
                </div>
                <div className="ark-result-bar" style={{ width: `${pct}%` }}>
                  <span data-part="appeal" style={{ flex: Math.max(1, bd?.appeal ?? pl.appeal) }} title="魅力" />
                  <span data-part="cp" style={{ flex: Math.max(1, (bd?.cpBeforeEndgame ?? 0) * 2.5) }} title="基础保护" />
                  <span data-part="eg" style={{ flex: Math.max(0.2, ((bd?.finalCardCp ?? 0) + (bd?.sponsorEndgameCp ?? 0)) * 2.5) }} title="终局加分" />
                </div>
                {pl.revealedFinalCards && pl.revealedFinalCards.length > 0 && (
                  <div className="ark-result-eg">
                    终局计分牌：{pl.revealedFinalCards.map((fc) => arkCard(fc).name).join('、')}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {tiedTop && (
          <div className="ark-result-note">
            出现最高分平局：依据规则按已支持保护项目数量（{winner.stats.projects} 项）决出胜负。
          </div>
        )}

        <RoundExtras/>
        <div className="ark-result-foot">
          {!isSpectator ? (
            <button type="button" onClick={onRematch} className="ark-btn ark-btn-primary">
              <RotateCcw className="w-4 h-4" />
              <span>再来一局</span>
            </button>
          ) : (
            <button type="button" onClick={onDismiss} className="ark-btn ark-btn-ghost">
              <span>查看终局棋盘</span>
            </button>
          )}
          <button type="button" onClick={onLeave} className="ark-btn ark-btn-ghost">
            <Trophy className="w-4 h-4" />
            <span>返回大厅</span>
          </button>
        </div>
      </div>
    </div>
  );
}
