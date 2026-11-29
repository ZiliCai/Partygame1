import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, Hourglass, Lock, ShieldAlert, Trophy } from 'lucide-react';
import {
  GREED_COPIES_PER_HAZARD,
  GREED_HAZARDS,
  GREED_HAZARD_META,
  greedPathGems,
  greedRelicValue,
  greedSeenHazardCounts,
  greedUnclaimedRelics,
  type GreedAction,
  type GreedHazardKind,
  type GreedPathCard,
  type GreedStepReveal,
  type GreedView,
  type RoomState,
} from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { EmoteButton } from '../EmoteBar';
import { sound } from '../../lib/sound';
import { CampIcon, ChestIcon, GemIcon, HazardIcon, RelicIcon, TorchIcon } from './GreedPieces';
import './greed.css';

interface Props {
  room: RoomState;
  view: GreedView;
  mySeatIndex: number | null;
  onAction: (action: GreedAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
}

const calm = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function cardArtSrc(item: GreedPathCard): string {
  if (item.card.kind === 'treasure') return '/assets/greed/treasure.webp';
  if (item.card.kind === 'relic') return '/assets/greed/relic.webp';
  return GREED_HAZARD_META[item.card.hazard].asset;
}

function cardFallbackBg(item: GreedPathCard): string {
  if (item.card.kind === 'treasure') {
    return 'linear-gradient(155deg, #134e4a 0%, #0f766e 50%, #92400e 100%)';
  }
  if (item.card.kind === 'relic') {
    return 'linear-gradient(155deg, #78350f 0%, #d97706 52%, #065f46 100%)';
  }
  const map: Record<GreedHazardKind, string> = {
    boulder: 'linear-gradient(155deg, #7c2d12 0%, #9a4b1b 100%)',
    arrows: 'linear-gradient(155deg, #450a0a 0%, #991b1b 100%)',
    lava: 'linear-gradient(155deg, #431407 0%, #ea580c 100%)',
    mist: 'linear-gradient(155deg, #2e1065 0%, #6d28d9 100%)',
    abyss: 'linear-gradient(155deg, #0f172a 0%, #1d4ed8 100%)',
  };
  return map[item.card.hazard];
}

export function GreedGameView({ room, view, mySeatIndex, onAction, onEmote }: Props) {
  const v = view;
  const me = v.players.find((p) => p.seatIndex === mySeatIndex) ?? null;
  const finished = v.phase === 'finished';
  const nameOf = (seat: number) =>
    v.players.find((p) => p.seatIndex === seat)?.nickname ?? `座位 ${seat + 1}`;

  // Track seen step seq so mounting mid-match does not replay historical animations.
  const seenSeqRef = useRef<number>(v.lastStep?.seq ?? v.seq);
  const prevRoundRef = useRef<number>(v.round);
  const [activeReveal, setActiveReveal] = useState<GreedStepReveal | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const step = v.lastStep;
    if (!step || step.seq === seenSeqRef.current) return;
    seenSeqRef.current = step.seq;

    setActiveReveal(step);
    const ms = calm() ? 90 : step.roundEnd ? 2400 : 1450;

    if (step.bustHazard) {
      sound.playCapture();
    } else if (step.retreaters.some((r) => r.relicsClaimed.length > 0)) {
      sound.playFlight();
    } else if (step.retreaters.length > 0) {
      sound.playMove();
    } else if (step.flipped) {
      sound.playStep();
    }

    const timer = window.setTimeout(() => {
      setActiveReveal(null);
    }, ms);
    return () => window.clearTimeout(timer);
  }, [v.lastStep]);

  useEffect(() => {
    if (v.phase === 'finished') {
      sound.playWin();
      return;
    }
    if (v.round !== prevRoundRef.current) {
      prevRoundRef.current = v.round;
      if (v.round === v.totalRounds) {
        sound.playFinalRound();
      }
    }
  }, [v.round, v.totalRounds, v.phase]);

  // Display the ending round's path snapshot cleanly while the round-end banner animates.
  const showingRoundEndReplay = Boolean(activeReveal?.roundEnd);
  const shownPath = useMemo(() => {
    if (showingRoundEndReplay && activeReveal) {
      return activeReveal.pathSnapshot;
    }
    return v.path;
  }, [showingRoundEndReplay, activeReveal, v.path]);

  const pathGems = greedPathGems(shownPath);
  const unclaimedRelics = greedUnclaimedRelics(shownPath);
  const seenHazards = greedSeenHazardCounts(shownPath);
  const totalUnclaimedRelicValue = unclaimedRelics.reduce(
    (sum, _, idx) => sum + greedRelicValue(v.relicsClaimedTotal + idx, v.totalRounds),
    0,
  );

  const sendDecision = async (go: boolean) => {
    setBusy(true);
    try {
      await onAction({ type: 'decide', go });
    } finally {
      setBusy(false);
    }
  };

  const activeExplorers = v.players.filter((p) => p.inTemple);
  const pendingExplorers = activeExplorers.filter((p) => !p.decided);
  const canDecide = Boolean(me && me.inTemple && !finished && !showingRoundEndReplay);

  let prompt = '本局探险已结束';
  if (!finished) {
    if (showingRoundEndReplay && activeReveal?.roundEnd) {
      prompt =
        activeReveal.roundEnd.endReason === 'bust'
          ? `遭遇二次「${GREED_HAZARD_META[activeReveal.roundEnd.bustHazard!].name}」塌方！即将开启第 ${v.round} 座秘境…`
          : `第 ${activeReveal.roundEnd.round} 座秘境结束！即将开启第 ${v.round} 座秘境…`;
    } else if (!me) {
      prompt = pendingExplorers.length
        ? `旁观中 · 等待 ${pendingExplorers.length} 位探险者做决定`
        : '正在揭晓本步选择…';
    } else if (!me.inTemple) {
      prompt = me.bustedThisRound
        ? '本轮遭遇塌方失手，等待其余探险者本轮结束…'
        : '你已安全返回营地，静候本轮结束…';
    } else if (v.myChoice !== null) {
      const choiceText = v.myChoice === 'explore' ? '继续深入' : '见好就收';
      const waitNames = pendingExplorers.map((p) => p.nickname).join('、');
      prompt = waitNames
        ? `你已暗选「${choiceText}」，等待 ${waitNames}（点击另一按钮可改选）`
        : '全员决定完毕，正在翻开下一张…';
    } else {
      const shareIfEveryoneExits =
        activeExplorers.length > 0 ? Math.floor(pathGems / activeExplorers.length) : 0;
      prompt = `你手头有 ${me.pocket} 颗宝石；若此刻独自撤退可带走 ${me.pocket + pathGems}${
        totalUnclaimedRelicValue > 0 ? `（含圣物 +${totalUnclaimedRelicValue}）` : ''
      }，众人同撤则至少分得 ${me.pocket + shareIfEveryoneExits}`;
    }
  }

  const playersEl = (
    <div className="greed-players">
      {v.players.map((p) => {
        const winner = finished && v.winners.includes(p.seatIndex);
        let badgeState: 'in' | 'ready' | 'retreated' | 'busted' = 'in';
        let badgeLabel = '探险中';
        if (!p.inTemple) {
          if (p.bustedThisRound) {
            badgeState = 'busted';
            badgeLabel = '塌方出局';
          } else {
            badgeState = 'retreated';
            badgeLabel = '已撤退';
          }
        } else if (p.decided) {
          badgeState = 'ready';
          badgeLabel = '已暗选';
        }

        return (
          <div
            key={p.seatIndex}
            className="greed-player-card"
            data-me={p.seatIndex === mySeatIndex || undefined}
            data-out={!p.inTemple || undefined}
            data-win={winner || undefined}
          >
            <div className="greed-player-head">
              <AvatarBadge avatarId={p.avatarId} size="md" className="shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="greed-player-name [overflow-wrap:anywhere]">
                  {winner && <Trophy className="mr-1 inline h-3.5 w-3.5 text-[#D97706]" />}
                  {p.nickname}
                </div>
                {!finished && (
                  <span className="greed-status-badge" data-state={badgeState}>
                    {badgeState === 'ready' ? (
                      <Check className="h-3 w-3" />
                    ) : badgeState === 'in' ? (
                      <Hourglass className="h-3 w-3" />
                    ) : badgeState === 'busted' ? (
                      <ShieldAlert className="h-3 w-3" />
                    ) : null}
                    {badgeLabel}
                  </span>
                )}
              </div>
            </div>
            <div className="greed-player-stats">
              <span className="inline-flex items-center gap-1 text-[#0F766E]">
                <GemIcon size={14} /> 手头 {p.pocket}
              </span>
              <span className="inline-flex items-center gap-1 text-[#92400E]">
                <ChestIcon size={14} />{' '}
                {p.bank === null ? (
                  <span className="inline-flex items-center gap-0.5 text-[#8C7A65]">
                    <Lock className="h-3 w-3" /> ?
                  </span>
                ) : (
                  `宝箱 ${p.bank}`
                )}
              </span>
              {p.relicsClaimed > 0 && (
                <span className="inline-flex items-center gap-1 text-[#B45309]">
                  <RelicIcon size={13} /> {p.relicsClaimed}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );

  const visibleLogs = useMemo(() => {
    const list = [...v.log].reverse();
    return list.slice(0, 18);
  }, [v.log]);

  const sortedFinal = useMemo(() => {
    if (!finished) return [];
    return [...v.players].sort((a, b) => {
      const sa = a.bank ?? 0;
      const sb = b.bank ?? 0;
      if (sb !== sa) return sb - sa;
      if (b.relicsClaimed !== a.relicsClaimed) return b.relicsClaimed - a.relicsClaimed;
      return a.stats.busts - b.stats.busts;
    });
  }, [finished, v.players]);

  const retreatButtonSub = me
    ? me.inTemple
      ? `保底带走 ${me.pocket} 颗${pathGems > 0 ? ' + 分路宝' : ''}${
          totalUnclaimedRelicValue > 0 ? ' + 争圣物' : ''
        }`
      : '已离场'
    : '旁观模式';

  return (
    <div className="greed-game">
      <div className="greed-layout">
        <div className="greed-main flex flex-col gap-2.5">
          {/* Temple HUD */}
          <div className="greed-panel greed-hud">
            <div className="greed-hud-top">
              <span className="greed-round-title">
                第 {showingRoundEndReplay && activeReveal ? activeReveal.round : v.round} / {v.totalRounds} 座秘境
              </span>
              <span className="greed-pill">余牌 {v.deckCount} 张</span>
              <span className="greed-pill" data-tone="relic">
                <RelicIcon size={13} />
                下件圣物 +{v.nextRelicValue}（牌库余 {v.relicsInDeckCount}）
              </span>
              {v.config.hideBank && !finished && (
                <span className="greed-pill">暗箱计分（终局公开）</span>
              )}
            </div>

            <div className="greed-hazard-strip" aria-label="陷阱警戒栏">
              {GREED_HAZARDS.map((kind) => {
                const meta = GREED_HAZARD_META[kind];
                const seen = seenHazards[kind] ?? 0;
                const removed = v.removedHazards[kind] ?? 0;
                const left = Math.max(0, GREED_COPIES_PER_HAZARD - removed);
                const busted =
                  showingRoundEndReplay && activeReveal?.bustHazard === kind;
                return (
                  <div
                    key={kind}
                    className="greed-hazard-chip"
                    data-warn={seen === 1 && !busted ? 'true' : undefined}
                    data-bust={busted || undefined}
                    title={`${meta.name}：本轮已出 ${seen} 次，牌库共余 ${left} 张`}
                  >
                    <span className="greed-hazard-label">
                      <HazardIcon kind={kind} size={13} className="shrink-0" />
                      {meta.name.slice(0, 2)}
                    </span>
                    <span className="text-[10.5px] opacity-90">
                      {seen > 0 ? `${seen}/2` : `余${left}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Expedition Trail */}
          <div
            className="greed-panel greed-stage"
            data-bust={Boolean(activeReveal?.bustHazard) || undefined}
          >
            <div className="greed-loot-bar">
              <span className="inline-flex items-center gap-1.5">
                <GemIcon size={15} />
                通道余宝：{pathGems} 颗
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#92400E]">
                <RelicIcon size={15} />
                通道圣物：{unclaimedRelics.length} 件
                {unclaimedRelics.length > 0 ? `（独退可吞 +${totalUnclaimedRelicValue}）` : ''}
              </span>
            </div>

            {activeReveal && (
              <div
                className="greed-banner"
                data-kind={
                  activeReveal.bustHazard
                    ? 'bust'
                    : activeReveal.retreaters.length > 0
                      ? 'safe'
                      : 'flip'
                }
                role="status"
              >
                {activeReveal.retreaters.length > 0 && (
                  <p className="font-bold">
                    {activeReveal.retreaters
                      .map((r) => {
                        const haul = r.pocket + r.pathShare + r.relicGems;
                        const rel =
                          r.relicsClaimed.length > 0
                            ? `（独吞 ${r.relicsClaimed.join('、')}！）`
                            : '';
                        return `${nameOf(r.seat)} 撤退 +${haul}${rel}`;
                      })
                      .join(' · ')}
                  </p>
                )}
                {activeReveal.bustHazard ? (
                  <p className="font-bold">
                    二次触发「{GREED_HAZARD_META[activeReveal.bustHazard].name}」，通道塌方！
                    {activeReveal.bustedSeats.length > 0
                      ? ` ${activeReveal.bustedSeats
                          .map((b) => `${nameOf(b.seat)} 损失 ${b.lost}`)
                          .join('、')}`
                      : ''}
                  </p>
                ) : activeReveal.flipped ? (
                  <p>
                    翻开第 {activeReveal.flipped.step} 步：
                    {activeReveal.flipped.card.kind === 'treasure'
                      ? `${activeReveal.flipped.card.value} 宝石（每人 +${activeReveal.explorerShare}，路留 ${activeReveal.explorerRemainder}）`
                      : activeReveal.flipped.card.kind === 'relic'
                        ? `圣物「${activeReveal.flipped.card.name}」`
                        : `${GREED_HAZARD_META[activeReveal.flipped.card.hazard].name}（安全警告 1/2）`}
                  </p>
                ) : null}
              </div>
            )}

            <div className="greed-trail">
              {shownPath.map((item, idx) => {
                const isLatest = idx === shownPath.length - 1;
                const isBust = Boolean(item.bust);
                const isClaimed = item.claimedBy !== null;
                let titleText = '';
                let subTag: { text: string; tone: 'path' | 'relic' | 'warn' | 'bust' } | null = null;

                if (item.card.kind === 'treasure') {
                  titleText = `${item.card.value}`;
                  subTag =
                    item.gemsLeft > 0
                      ? { text: `留路 ${item.gemsLeft}`, tone: 'path' }
                      : null;
                } else if (item.card.kind === 'relic') {
                  titleText = item.card.name;
                  subTag =
                    item.claimedBy !== null
                      ? { text: `归 ${nameOf(item.claimedBy)}`, tone: 'relic' }
                      : { text: '待独吞', tone: 'relic' };
                } else {
                  titleText = GREED_HAZARD_META[item.card.hazard].name;
                  subTag = isBust
                    ? { text: '塌方！', tone: 'bust' }
                    : { text: '警告 1/2', tone: 'warn' };
                }

                return (
                  <div
                    key={`${item.card.id}-${item.step}`}
                    className="greed-card"
                    data-latest={isLatest || undefined}
                    data-bust={isBust || undefined}
                    data-claimed={isClaimed || undefined}
                    style={{ background: cardFallbackBg(item) }}
                  >
                    <img
                      src={cardArtSrc(item)}
                      alt={titleText}
                      className="greed-card-img"
                      draggable={false}
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                    <span className="greed-card-step">#{item.step}</span>
                    <div className="greed-card-value">
                      {item.card.kind === 'treasure' ? (
                        <span className="greed-card-num">+{titleText}</span>
                      ) : (
                        <span className="text-[11px] font-extrabold leading-tight [overflow-wrap:anywhere]">
                          {titleText}
                        </span>
                      )}
                      {subTag && (
                        <span className="greed-card-tag" data-tone={subTag.tone}>
                          {subTag.text}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Players */}
          {playersEl}

          {/* Final Scoreboard */}
          {finished && (
            <section className="greed-panel greed-final">
              <h3 className="mb-2 flex items-center gap-1.5 font-bold text-[#451A03] text-sm">
                <Trophy className="h-4 w-4 text-[#D97706]" />
                探险最终战绩（宝箱宝石多者胜）
              </h3>
              <table>
                <thead>
                  <tr>
                    <th>探险者</th>
                    {Array.from({ length: v.totalRounds }, (_, i) => (
                      <th key={i}>第 {i + 1} 轮</th>
                    ))}
                    <th>圣物</th>
                    <th>总宝箱</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedFinal.map((p) => (
                    <tr key={p.seatIndex} data-win={v.winners.includes(p.seatIndex) || undefined}>
                      <td className="[overflow-wrap:anywhere]">{p.nickname}</td>
                      {p.history.map((h, i) => (
                        <td key={i}>
                          {h.busted ? (
                            <span className="text-[#B91C1C]">塌方</span>
                          ) : (
                            <span>+{h.gained ?? 0}</span>
                          )}
                        </td>
                      ))}
                      <td>{p.relicsClaimed} 件</td>
                      <td className="font-black text-[#92400E]">{p.bank ?? 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* Mobile/Sticky Action Dock */}
          <div className="greed-dock-wrap">
            <p className="greed-prompt">{prompt}</p>
            <div className="greed-actions">
              <button
                type="button"
                className="greed-choice-btn"
                data-kind="explore"
                data-selected={v.myChoice === 'explore' || undefined}
                disabled={!canDecide || busy}
                onClick={() => void sendDecision(true)}
              >
                <TorchIcon size={20} className="shrink-0" />
                <span className="text-left leading-tight">
                  <span className="block text-[14px]">继续深入</span>
                  <span className="greed-choice-sub">再翻一张秘境牌</span>
                </span>
              </button>
              <button
                type="button"
                className="greed-choice-btn"
                data-kind="retreat"
                data-selected={v.myChoice === 'retreat' || undefined}
                disabled={!canDecide || busy}
                onClick={() => void sendDecision(false)}
              >
                <CampIcon size={20} className="shrink-0" />
                <span className="text-left leading-tight">
                  <span className="block text-[14px]">见好就收</span>
                  <span className="greed-choice-sub">{retreatButtonSub}</span>
                </span>
              </button>
              <div className="greed-util-row">
                <RulesButton />
                {me && <EmoteButton onSend={onEmote} />}
              </div>
            </div>
          </div>
        </div>

        {/* Side Log */}
        <aside className="greed-side">
          <div className="greed-panel greed-feed">
            <div className="greed-feed-title">最近动态 · 第 {v.round} 轮</div>
            <div className="greed-feed-list">
              {visibleLogs.map((line, i) => (
                <div key={i} className="greed-feed-item">
                  {line}
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function RulesButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="greed-icon-btn"
        aria-label="查看规则"
      >
        <BookOpen className="h-4 w-4" />
      </button>
      {open && (
        <div className="greed-rules-backdrop" onClick={() => setOpen(false)}>
          <div
            className="greed-rules-dialog"
            role="dialog"
            aria-label="贪心秘境规则"
            onClick={(e) => e.stopPropagation()}
          >
            <h3>贪心秘境 · 规则说明</h3>
            <ul>
              <li>共进行 5 座（快局 3 座）远古秘境探险，每座秘境包含 15 张宝石牌、5 种共 15 张陷阱牌，以及每轮新加入的 1 件秘境圣物。</li>
              <li>每步仍留在秘境内的玩家同时暗选「继续深入」或「见好就收」。全员选定后同时揭晓。</li>
              <li><strong>见好就收</strong>：安全把手头宝石存入个人宝箱，并与本步同撤的玩家均分通道上留下的宝石零头；若本步<strong>只有你 1 人撤退</strong>，可独吞通道上尚未被拿走的全部圣物（前 3 件各 5 分，第 4、5 件各 10 分；3 轮快局前 2 件各 5 分，第 3 件 10 分）。</li>
              <li><strong>继续深入</strong>：留守者共同翻开下一张牌。若为宝石则平分入袋，余数留通道；若为已出现过 1 次的同类陷阱，秘境立刻<strong>塌方</strong>！所有留守者手头宝石归零，且导致塌方的那 1 张陷阱牌会在后续几轮中永久移除。</li>
              <li>全部秘境结束后，宝箱内宝石总数最多者获胜；若宝石相同，依次比较圣物数量与塌方次数（少者胜）。</li>
            </ul>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mt-4 w-full rounded-xl bg-[#9E5B14] py-2.5 text-sm font-bold text-white"
            >
              知道了
            </button>
          </div>
        </div>
      )}
    </>
  );
}
