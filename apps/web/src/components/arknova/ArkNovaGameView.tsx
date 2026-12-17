import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ARK_ACTION_NAMES,
  ARK_ANIMALS_TABLE,
  ARK_CARDS_TABLE,
  ARK_CONTINENTS,
  ARK_CONTINENT_NAMES,
  ARK_MAX_XTOKENS,
  ARK_UNIVERSITIES,
  ARK_UNIVERSITY_INFO,
  arkAnimal,
  arkAnimalCost,
  arkBuildActionFeasible,
  arkCard,
  arkCardStrength,
  arkDisplayFoldersInRange,
  arkEngineerCandidates,
  arkLegalPlacements,
  arkPlayableAnimals,
  arkSponsor,
  arkTargetAppeal,
  arkAppealIncome,
  axialToPixel,
  parseCellKey,
  type ArkAction,
  type ArkActionId,
  type ArkBuildingKind,
  type ArkView,
  type MatchResult,
  type RoomState,
} from '@partygame/shared';
import {
  BookOpen,
  ChevronRight,
  Coffee,
  Coins,
  GraduationCap,
  Eye,
  Minus,
  Plus,
  RotateCw,
  Lightbulb,
  ShieldCheck,
  Undo2,
  Ticket,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { EmoteButton } from '../EmoteBar';
import { sound } from '../../lib/sound';
import {
  ArkArtImg,
  arkCardArtChain,
  ArkCube,
  ArkEffect,
  ArkIco,
  arkActionArtChain,
  ARK_ACTION_SHORT_DESC,
  ARK_RESEARCH_ART,
  ARK_PARTNER_ZOO_SHAPE,
  ARK_UNIVERSITY_CREST,
  ArkUniReward,
  ArkCardFace,
  arkBuildingLabel,
  arkBuildingTileArt,
} from './ArkPieces';
import { ArkZooMap } from './ArkZooMap';
import { ArkCardDetail } from './ArkCardDetail';
import { ArkTracks } from './ArkTracks';
import { ArkZoomContext } from './arkZoom';
import { ArkPromptSheet, ArkRulesModal, ArkSettlementModal, type ArkRulesTab } from './ArkPanels';
import './arknova.css';
import './arknova-v2.css';
import { MarkedLog } from '../LogText';
import { AiMark } from '../AiMark';

interface Props {
  room: RoomState;
  coaching?: boolean;
  view: ArkView;
  mySeatIndex: number | null;
  result: MatchResult | null;
  isSpectator: boolean;
  onAction: (action: ArkAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
  onRematch: () => void;
  onLeave: () => void;
}

const calm = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Eased page scroll to an element, run after the current render commits.
 * Hand-rolled because a native smooth scroll gets cancelled by the re-render that follows;
 * a timer finishes the jump if animation frames are throttled.
 */
function glideTo(el: HTMLElement | null) {
  if (!el || typeof window === 'undefined') return;
  window.setTimeout(() => {
    const from = window.scrollY;
    const target = Math.max(0, el.getBoundingClientRect().top + from - 8);
    const dist = target - from;
    if (Math.abs(dist) < 4) return;
    if (calm()) {
      window.scrollTo(0, target);
      return;
    }
    const dur = 340;
    const t0 = performance.now();
    let done = false;
    const step = (now: number) => {
      if (done) return;
      const k = Math.min(1, (now - t0) / dur);
      window.scrollTo(0, from + dist * (1 - Math.pow(1 - k, 3)));
      if (k < 1) window.requestAnimationFrame(step);
      else done = true;
    };
    window.requestAnimationFrame(step);
    window.setTimeout(() => {
      if (done) return;
      done = true;
      window.scrollTo(0, target);
    }, dur + 160);
  }, 0);
}

type Pick =
  | { kind: 'action'; action: ArkActionId; xTokens: number; asXToken: boolean }
  | { kind: 'handCard'; cardId: string; buildingId?: number }
  | { kind: 'displayAnimal'; cardId: string; folderIndex: number; buildingId?: number }
  | { kind: 'harborDiscard'; cardId: string }
  | null;

export function ArkNovaGameView({
  view: v,
  coaching = false,
  mySeatIndex,
  result,
  isSpectator,
  onAction,
  onEmote,
  onRematch,
  onLeave,
}: Props) {
  const my = mySeatIndex;
  const me = my !== null ? v.players.find((p) => p.seatIndex === my) ?? null : null;
  const finished = v.phase === 'finished';

  const [busy, setBusy] = useState(false);
  const [shownZooSeat, setShownZooSeat] = useState<number>(() => my ?? v.currentSeat);
  const [pick, setPick] = useState<Pick>(null);
  const [detailCardId, setDetailCardId] = useState<string | null>(null);
  const tracksRef = useRef<HTMLElement>(null);
  const [handTab, setHandTab] = useState<'hand' | 'final'>('hand');
  const [promptHidden, setPromptHidden] = useState(false);
  const [rulesTab, setRulesTab] = useState<ArkRulesTab | null>(null);
  const [settlementOpen, setSettlementOpen] = useState(false);
  const [tracksOpen, setTracksOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  // Hex the player last tapped while placing: the rotate button turns the building around it.
  const [buildAnchor, setBuildAnchor] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ seq: number; text: string } | null>(null);
  const gameRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const handRef = useRef<HTMLElement>(null);
  const marketRef = useRef<HTMLElement>(null);

  // Building placement local pick (2-step ghost footprint preview + confirm)
  const [buildKindIdx, setBuildKindIdx] = useState(0);
  const [buildPlaceIdx, setBuildPlaceIdx] = useState(0);

  // Clear local pick when state turns over
  useEffect(() => {
    setPick(null);
    setPromptHidden(false);
    setBuildKindIdx(0);
    setBuildPlaceIdx(0);
    setBuildAnchor(null);
  }, [v.phase, v.currentSeat, v.pending?.kind, v.turnCount]);

  // Open settlement modal shortly after finish
  useEffect(() => {
    if (!finished) {
      setSettlementOpen(false);
      return;
    }
    const t = window.setTimeout(() => setSettlementOpen(true), calm() ? 0 : 1800);
    return () => window.clearTimeout(t);
  }, [finished]);

  // Event-driven floating banners & sound cues
  const seenSeq = useRef(v.events.at(-1)?.seq ?? 0);
  useEffect(() => {
    const fresh = v.events.filter((e) => e.seq > seenSeq.current);
    seenSeq.current = v.events.at(-1)?.seq ?? seenSeq.current;
    if (!fresh.length) return;
    const latest = fresh[fresh.length - 1];
    if (latest.kind === 'animal' || latest.kind === 'project') sound.playFlight();
    else if (latest.kind === 'break' || latest.kind === 'end_trigger') sound.playTension();
    else if (latest.kind === 'finish') sound.playWin();
    else sound.playStep();

    setBanner({ seq: latest.seq, text: latest.text });
    const t = window.setTimeout(() => setBanner((b) => (b?.seq === latest.seq ? null : b)), 2600);
    return () => window.clearTimeout(t);
  }, [v.events]);

  const act = async (a: ArkAction) => {
    setBusy(true);
    try {
      await onAction(a);
    } catch {
      // The room page already shows the reason.
    } finally {
      setBusy(false);
    }
  };

  const pending = v.pending;
  const isMyActiveTurn = my !== null && v.activeSeats.includes(my);

  // Switch zoo view to self automatically when entering build placement
  useEffect(() => {
    if (
      my !== null &&
      pending &&
      (pending.kind === 'act_build' || pending.kind === 'free_build' || pending.kind === 'sponsor_building')
    ) {
      setShownZooSeat(my);
    }
  }, [my, pending]);

  // Phone: bring the area the current step needs into view (map for building, hand for animals).
  const focusKey =
    isMyActiveTurn && pending
      ? pending.kind === 'act_build' || pending.kind === 'free_build' || pending.kind === 'sponsor_building'
        ? 'map'
        : pending.kind === 'act_animals'
          ? pending.phase === 'take'
            ? 'market'
            : 'hand'
          : null
      : null;
  useEffect(() => {
    if (!focusKey) return;
    const narrow = (gameRef.current?.clientWidth ?? 0) < 760;
    if (!narrow) return;
    glideTo(focusKey === 'map' ? boardRef.current : focusKey === 'hand' ? handRef.current : marketRef.current);
  }, [focusKey, v.turnCount]);

  // Build options during build steps
  const buildCandidates = useMemo(() => {
    type BuildCand = { kind: ArkBuildingKind; size: number; placements: string[][]; asEngineer?: boolean; label: string };
    const wrap = (arr: BuildCand[]): BuildCand[] => arr;
    if (!me || !pending) return wrap([]);
    if (pending.kind === 'act_build') {
      const normal: BuildCand[] = pending.normalDone
        ? []
        : arkBuildActionFeasible(me, pending.budget, pending.built, pending.upgraded).map((c) => ({
            ...c,
            asEngineer: false,
            label: `${arkBuildingLabel(c.kind, c.size)} (${c.size * 2} 金)`,
          }));
      const eng: BuildCand[] = pending.engineerUsed
        ? []
        : arkEngineerCandidates(me, pending.built, pending.upgraded).map((c) => ({
            ...c,
            asEngineer: true,
            label: `工程师加建 ${arkBuildingLabel(c.kind, c.size)} (${c.size * 2} 金)`,
          }));
      return [...normal, ...eng];
    }
    if (pending.kind === 'free_build') {
      const list: BuildCand[] = [];
      for (const k of pending.kinds) {
        const pls = arkLegalPlacements({
          mapId: me.mapId,
          buildings: me.buildings,
          kind: k.kind,
          size: k.size,
          build2: me.upgraded.includes('build'),
          anyTerrain: me.zooCards.includes('219'),
        });
        if (pls.length > 0) {
          list.push({
            kind: k.kind,
            size: k.size,
            placements: pls,
            label: `免费 ${arkBuildingLabel(k.kind, k.size)}`,
          });
        }
      }
      return list;
    }
    if (pending.kind === 'sponsor_building') {
      const sp = arkSponsor(pending.cardId);
      const pls = arkLegalPlacements({
        mapId: me.mapId,
        buildings: me.buildings,
        kind: 'unique',
        size: sp.building?.size ?? 1,
        build2: me.upgraded.includes('build'),
        shape: sp.building?.shape,
        needRock: sp.building?.rock ?? 0,
        needWater: sp.building?.water ?? 0,
        minBorder: sp.building?.minBorder ?? 0,
        adjacent: sp.building?.needsAdjacency ?? true,
        anyTerrain: me.zooCards.includes('219'),
      });
      if (pls.length > 0) {
        return wrap([{ kind: 'unique', size: pls[0].length, placements: pls, label: `独特建筑：${sp.name}` }]);
      }
    }
    return wrap([]);
  }, [me, pending]);

  const activeBuildCand = buildCandidates[Math.min(buildKindIdx, Math.max(0, buildCandidates.length - 1))] ?? null;
  const activeBuildCells = activeBuildCand?.placements[Math.min(buildPlaceIdx, Math.max(0, activeBuildCand.placements.length - 1))] ?? null;

  /**
   * Turn the building around the pivot hex (the one last tapped, else the footprint's first hex):
   * the next placement that still covers the pivot, ordered clockwise by where its body points.
   */
  const rotateBuild = () => {
    if (!activeBuildCand || !activeBuildCells) return;
    const pivot = buildAnchor && activeBuildCells.includes(buildAnchor) ? buildAnchor : activeBuildCells[0];
    const [pq, pr] = parseCellKey(pivot);
    const pp = axialToPixel(pq, pr);
    const angleOf = (cells: string[]) => {
      let x = 0;
      let y = 0;
      for (const ck of cells) {
        const [q, r] = parseCellKey(ck);
        const c = axialToPixel(q, r);
        x += c.x - pp.x;
        y += c.y - pp.y;
      }
      return Math.atan2(y, x);
    };
    const around = activeBuildCand.placements
      .map((cells, idx) => ({ idx, cells }))
      .filter((o) => o.cells.includes(pivot))
      .map((o) => ({ ...o, a: angleOf(o.cells) }))
      .sort((a, b) => a.a - b.a || a.idx - b.idx);
    if (around.length < 2) {
      setBuildPlaceIdx((i) => (i + 1) % activeBuildCand.placements.length);
      return;
    }
    const at = around.findIndex((o) => o.idx === buildPlaceIdx);
    setBuildAnchor(pivot);
    setBuildPlaceIdx(around[(at + 1) % around.length].idx);
  };
  /** Tap a hex: move the building there keeping its turn; tap the same hex again to rotate. */
  const shapeSig = (cells: string[]) => {
    const pts = cells.map(parseCellKey).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    return pts.map(([q, r]) => `${q - pts[0][0]},${r - pts[0][1]}`).join('|');
  };
  const tapBuildCell = (ck: string) => {
    if (!activeBuildCand) return;
    if (ck === buildAnchor && activeBuildCells?.includes(ck)) {
      rotateBuild();
      return;
    }
    const covering = activeBuildCand.placements.map((cells, idx) => ({ cells, idx })).filter((o) => o.cells.includes(ck));
    if (covering.length === 0) return;
    const want = activeBuildCells ? shapeSig(activeBuildCells) : '';
    const same = covering.find((o) => shapeSig(o.cells) === want);
    setBuildAnchor(ck);
    setBuildPlaceIdx((same ?? covering[0]).idx);
  };
  const rotateCount = (() => {
    if (!activeBuildCand || !activeBuildCells) return 0;
    const pivot = buildAnchor && activeBuildCells.includes(buildAnchor) ? buildAnchor : activeBuildCells[0];
    return activeBuildCand.placements.filter((cells) => cells.includes(pivot)).length;
  })();

  // Animal plays available during act_animals
  const playableAnimals = useMemo(() => {
    if (!me || pending?.kind !== 'act_animals' || pending.phase === 'take') return [];
    const up =
      v.turn?.borrowedOwner !== null && v.turn?.borrowedOwner !== undefined
        ? v.players[v.turn.borrowedOwner].upgraded.includes('animals')
        : me.upgraded.includes('animals');
    return arkPlayableAnimals({
      state: v,
      player: me,
      hand: v.myHand,
      allowDisplay: up && pending.phase === 'play',
      smallOnly: pending.phase === 'bonus',
    });
  }, [me, pending, v]);

  const hasBlockingSheet =
    !finished &&
    isMyActiveTurn &&
    (v.phase === 'opening_draft' ||
      v.phase === 'break_discard' ||
      v.phase === 'cp10_discard' ||
      (pending !== null &&
        pending.kind !== 'turn' &&
        pending.kind !== 'act_build' &&
        pending.kind !== 'free_build' &&
        pending.kind !== 'sponsor_building' &&
        pending.kind !== 'act_animals'));

  const currentActorName =
    v.phase === 'opening_draft'
      ? '全员同时选牌'
      : v.phase === 'break_discard'
        ? '中场休息弃牌'
        : v.phase === 'cp10_discard'
          ? '10 保护点弃牌'
          : (v.players[v.currentSeat]?.nickname ?? '');

  const stageHeadline = finished
    ? `${v.players[v.winnerSeatIndex ?? 0]?.nickname} 获胜`
    : isMyActiveTurn
      ? pending?.kind === 'act_build'
        ? '点地图上的格子选位置，下方「旋转」换朝向，再确认建造'
        : pending?.kind === 'free_build' || pending?.kind === 'sponsor_building'
          ? '请在自己园区地图选择合法格子放置免费/独特建筑'
          : pending?.kind === 'act_animals'
            ? pending.phase === 'take'
              ? '点选展示区声望范围内的小型动物加入手牌'
              : `请从手牌${me?.upgraded.includes('animals') && pending.phase === 'play' ? '或声望范围内展示区' : ''}挑选动物放养（还可放养 ${pending.remaining} 只）`
            : pending?.kind === 'turn'
              ? '你的回合：点 1 张行动牌，再在下方确认发动'
              : '看完牌桌后，点下方「继续选择」回到选项'
      : `等待 ${currentActorName} 行动…`;

  const latestEventText = v.events.at(-1)?.text ?? '对局开始';

  const cancelBtn =
    v.canCancelAction && isMyActiveTurn ? (
      <button
        type="button"
        disabled={busy}
        onClick={() => void act({ type: 'cancel_action' })}
        className="ark-btn ark-btn-ghost ark-cancel-act"
        title="撤回这次行动，回到选行动牌"
      >
        <Undo2 className="w-4 h-4" />
        <span>撤回</span>
      </button>
    ) : null;

  const myTarget = me ? arkTargetAppeal(me.conservation) : 0;
  const myDiff = me ? me.appeal - myTarget : 0;
  const myRange = me ? arkDisplayFoldersInRange(v, me) : [];
  const openTracks = () => setTracksOpen(true);
  void tracksRef;

  // During guided play, keep the bulb available without covering the in-flow coach.
  const guideKey = `${stageHeadline}|${v.turnCount}`;
  useEffect(() => {
    if (finished || coaching) {
      setGuideOpen(false);
      return;
    }
    setGuideOpen(true);
    const t = window.setTimeout(() => setGuideOpen(false), 4200);
    return () => window.clearTimeout(t);
  }, [guideKey, finished, coaching]);

  return (
    <ArkZoomContext.Provider value={setDetailCardId}>
    <div className="ark-game" ref={gameRef}>
      {/* Top Focal Stage & Transient Event Banner */}
      <header className="ark-stage">
        <div className="ark-stage-main">
          <span className="ark-stage-kicker">
            {v.playerCount === 1
              ? `单人第 ${v.round}/6 轮 · 余 ${v.soloTurnsLeft} 回合`
              : `第 ${v.round} 阶段 · 回合 ${v.turnCount}`}
            {v.endBy !== null && ' · 终局倒计时'}
          </span>
          <span className="ark-stage-who" data-mine={isMyActiveTurn || undefined}>
            {finished ? stageHeadline : isMyActiveTurn ? '轮到你' : `${currentActorName} 行动中`}
          </span>
        </div>

        {/* Progress at a glance: tap any block for the full tracks and rewards */}
        {me && (
          <div className="ark-stage-stats ark-prog">
            <button type="button" className="ark-prog-blk" data-k="cp" onClick={openTracks} title="保护轨与奖励">
              <span className="ark-prog-top">
                <ArkIco name="conservation" size={18} />
                <b>{me.conservation}</b>
              </span>
              <span className="ark-prog-bar" aria-hidden="true">
                <i style={{ width: `${Math.min(100, me.conservation * 10)}%` }} />
                {[2, 5, 8].map((m) => (
                  <em key={m} style={{ left: `${m * 10}%` }} data-hit={me.conservation >= m || undefined} />
                ))}
              </span>
              <small>
                {me.conservation < 2 ? '2 点升级' : me.conservation < 5 ? '5 点拿板块' : me.conservation < 8 ? '8 点拿板块' : me.conservation < 10 ? '10 点弃终局牌' : '奖励已拿齐'}
              </small>
            </button>
            <button type="button" className="ark-prog-blk" data-k="rep" onClick={openTracks} title="声望轨与奖励">
              <span className="ark-prog-top">
                <ArkIco name="reputation" size={18} />
                <b>{me.reputation}</b>
              </span>
              <span className="ark-prog-bar" aria-hidden="true">
                <i style={{ width: `${Math.min(100, (me.reputation / 15) * 100)}%` }} />
              </span>
              <small>展示区 1–{myRange.length > 0 ? Math.max(...myRange) + 1 : 1} 号</small>
            </button>
            <button type="button" className="ark-prog-blk" data-k="appeal" onClick={openTracks} title={`魅力 ${me.appeal}，终局线 ${myTarget}；每次休息拿 ${arkAppealIncome(me.appeal)} 金`}>
              <span className="ark-prog-top">
                <ArkIco name="appeal" size={18} />
                <b>{me.appeal}</b>
              </span>
              <span className="ark-prog-bar" data-diff={myDiff >= 0 ? 'pos' : 'neg'} aria-hidden="true">
                <i style={{ width: `${Math.max(0, Math.min(100, (me.appeal / Math.max(1, myTarget)) * 100))}%` }} />
              </span>
              <small data-diff={myDiff >= 0 ? 'pos' : 'neg'}>离终局线 {myDiff >= 0 ? `+${myDiff}` : myDiff}</small>
            </button>
            <span className="ark-prog-blk" data-k="money" data-wide>
              <span className="ark-prog-top">
                <ArkIco name="money" size={18} />
                <b>{me.money}</b>
              </span>
              <small>休息 +{arkAppealIncome(me.appeal)}</small>
            </span>
            <span className="ark-prog-blk" data-k="x" data-wide>
              <span className="ark-prog-top">
                <ArkIco name="xtoken" size={18} />
                <b>{me.xtokens}<i>/{ARK_MAX_XTOKENS}</i></b>
              </span>
              <small>X 标记</small>
            </span>
          </div>
        )}

        <div className="ark-stage-right">
          {v.playerCount > 1 && (
            <div className="ark-break-pill" title={`中场休息进度 ${v.breakPos}/${v.breakLimit}`}>
              <Coffee className="w-3.5 h-3.5" />
              <span>{v.breakPos}/{v.breakLimit}</span>
              <span className="ark-break-meter" aria-hidden="true">
                <i style={{ width: `${Math.min(100, (v.breakPos / Math.max(1, v.breakLimit)) * 100)}%` }} />
              </span>
            </div>
          )}
          {!finished && (
            <button type="button" onClick={() => setGuideOpen((o) => !o)} className="ark-stage-btn" data-on={guideOpen || undefined} aria-label="显示操作提示">
              <Lightbulb className="w-3.5 h-3.5" />
            </button>
          )}
          <button type="button" onClick={() => setRulesTab('flow')} className="ark-stage-btn">
            <BookOpen className="w-3.5 h-3.5" />
            <span>规则</span>
          </button>
        </div>

        {banner && (
          <div key={banner.seq} className="ark-banner" role="status">
            {banner.text}
          </div>
        )}
      </header>

      {/* What to do now, as a frosted hint that floats over the page instead of taking a row */}
      {!finished && guideOpen && !(hasBlockingSheet && !promptHidden) && (
        <button type="button" className="ark-guide" data-mine={isMyActiveTurn || undefined} onClick={() => setGuideOpen(false)}>
          <Lightbulb className="w-4 h-4 shrink-0" />
          <span>{stageHeadline}</span>
        </button>
      )}

      {/* Main Responsive Split Container */}
      <div className="ark-main">
        {/* Left Column: Zoo Map */}
        <div className="ark-board-col" ref={boardRef}>
          <ArkZooMap
            view={v}
            shownSeat={shownZooSeat}
            onSelectSeat={setShownZooSeat}
            onHelp={() => setRulesTab('icons')}
            buildPreview={
              activeBuildCand
                ? {
                    placements: activeBuildCand.placements,
                    selectedPlacementIdx: Math.min(buildPlaceIdx, Math.max(0, activeBuildCand.placements.length - 1)),
                    onSelectPlacement: (idx) => setBuildPlaceIdx(idx),
                    onTapCell: tapBuildCell,
                    pivot: buildAnchor,
                  }
                : null
            }
          />

        </div>

        {/* Right / Bottom Side Column */}
        <div className="ark-side">
          {/* Bottom Sticky Dock */}
          <div className="ark-dock">
            {/* Phone: my numbers ride along with the action bar instead of the header */}
            {me && (
              <button type="button" className="ark-dock-stats" onClick={openTracks} aria-label="我的资源，点开看进度与奖励">
                <span><ArkIco name="money" size={20} />{me.money}</span>
                <span><ArkIco name="xtoken" size={20} />{me.xtokens}<i>/{ARK_MAX_XTOKENS}</i></span>
                <span><ArkIco name="reputation" size={20} />{me.reputation}</span>
                <span><ArkIco name="appeal" size={20} />{me.appeal}</span>
                <span><ArkIco name="conservation" size={20} />{me.conservation}</span>
                <span data-diff={myDiff >= 0 ? 'pos' : 'neg'} title="离终局线">
                  <small>差</small>
                  {myDiff >= 0 ? `+${myDiff}` : myDiff}
                </span>
              </button>
            )}
            {/* Reopen button when blocking modal is temporarily hidden to inspect board */}
            {hasBlockingSheet && promptHidden && (
              <div className="ark-reopen-bar">
                <span>你暂收起了选择窗，看清牌桌后点右侧恢复</span>
                <button type="button" onClick={() => setPromptHidden(false)} className="ark-btn ark-btn-primary">
                  继续选择 <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Build Controls inside Dock when placing buildings */}
            {pending && (pending.kind === 'act_build' || pending.kind === 'free_build' || pending.kind === 'sponsor_building') && isMyActiveTurn && (
              <div className="ark-build-panel">
                <div className="ark-tools">
                  {buildCandidates.map((c, idx) => (
                    <button
                      key={`${c.kind}-${c.size}-${c.asEngineer ? 'e' : 'n'}`}
                      type="button"
                      className="ark-tool"
                      data-on={idx === buildKindIdx || undefined}
                      onClick={() => {
                        setBuildKindIdx(idx);
                        setBuildPlaceIdx(0);
                      }}
                    >
                      <img src={arkBuildingTileArt(c.kind, false)} alt="" className="ark-tool-thumb" draggable={false} />
                      <span>{c.label}</span>
                    </button>
                  ))}
                  {activeBuildCand && rotateCount > 1 && (
                    <button type="button" className="ark-tool ark-tool-rotate" data-tone="gold" onClick={rotateBuild}>
                      <RotateCw className="w-3.5 h-3.5" />
                      <span>旋转</span>
                    </button>
                  )}
                  {activeBuildCand && activeBuildCand.placements.length > 1 && (
                    <button
                      type="button"
                      className="ark-tool"
                      onClick={() => {
                        setBuildAnchor(null);
                        setBuildPlaceIdx((i) => (i + 1) % activeBuildCand.placements.length);
                      }}
                    >
                      <ChevronRight className="w-3 h-3" />
                      <span>下一个位置 ({buildPlaceIdx + 1}/{activeBuildCand.placements.length})</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* 5-Slot Action Cards Track (folded on phone while a placement step needs the space) */}
            {me && (
              <div className="ark-actions-track" data-fold={focusKey !== null || undefined}>
                <div className="ark-track-head">
                  <span>你的行动牌轨（点选 1 张预演，再确认发动）</span>
                  <span><Zap className="w-3 h-3 inline text-[#7C3AED]" /> {me.xtokens}/{ARK_MAX_XTOKENS}</span>
                </div>
                <div className="ark-slots-row">
                  {me.slots.map((actId, idx) => {
                    const slotNum = idx + 1;
                    const isUp = me.upgraded.includes(actId);
                    const toks = me.actionTokens[actId] ?? [];
                    const effStr = arkCardStrength(me, actId);
                    const isSelected = pick?.kind === 'action' && pick.action === actId;
                    const canPick = pending?.kind === 'turn' && isMyActiveTurn;

                    return (
                      <button
                        key={actId}
                        type="button"
                        data-coach={canPick||undefined}
                        disabled={!canPick}
                        data-up={isUp || undefined}
                        data-selected={isSelected || undefined}
                        className="ark-slot-card"
                        onClick={() =>
                          setPick((cur) =>
                            cur?.kind === 'action' && cur.action === actId
                              ? null
                              : { kind: 'action', action: actId, xTokens: 0, asXToken: false },
                          )
                        }
                      >
                        <div className="ark-slot-art">
                          <ArkArtImg srcs={arkActionArtChain(actId, isUp)} alt="" lazy={false} />
                          <span className="ark-slot-num">{slotNum}{effStr !== slotNum ? `(${effStr})` : ''}</span>
                          <span className="ark-slot-lvl">{isUp ? 'II' : 'I'}</span>
                        </div>
                        <div className="ark-slot-name">{ARK_ACTION_NAMES[actId]}</div>
                        {toks.length > 0 && (
                          <div className="ark-slot-toks">
                            {toks.map((t, ti) => (
                              <span key={ti} className="ark-act-tok" data-t={t}>
                                {t === 'multiplier' ? '×2' : t === 'venom' ? '毒' : '缠'}
                              </span>
                            ))}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Preview & X-Token Controls when an Action Card is Selected */}
                {pick?.kind === 'action' && (
                  <div className="ark-act-preview">
                    <p>
                      <b>{ARK_ACTION_NAMES[pick.action]} {me.upgraded.includes(pick.action) ? 'II' : 'I'}</b>：
                      {me.upgraded.includes(pick.action)
                        ? ARK_ACTION_SHORT_DESC[pick.action].ii
                        : ARK_ACTION_SHORT_DESC[pick.action].i}
                    </p>
                    <div className="ark-act-xrow">
                      <button
                        type="button"
                        className="ark-tool"
                        data-on={!pick.asXToken || undefined}
                        onClick={() => setPick({ ...pick, asXToken: false })}
                      >
                        执行行动（强度 {arkCardStrength(me, pick.action) + pick.xTokens}）
                      </button>
                      {me.xtokens < ARK_MAX_XTOKENS && (
                        <button
                          type="button"
                          className="ark-tool"
                          data-tone="gold"
                          data-on={pick.asXToken || undefined}
                          onClick={() => setPick({ ...pick, asXToken: true, xTokens: 0 })}
                        >
                          回 1 号位拿 1 X
                        </button>
                      )}
                      {!pick.asXToken && me.xtokens > 0 && (
                        <div className="ark-x-stepper">
                          <button
                            type="button"
                            disabled={pick.xTokens <= 0}
                            onClick={() => setPick({ ...pick, xTokens: Math.max(0, pick.xTokens - 1) })}
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span>+{pick.xTokens} X</span>
                          <button
                            type="button"
                            disabled={pick.xTokens >= me.xtokens}
                            onClick={() => setPick({ ...pick, xTokens: Math.min(me.xtokens, pick.xTokens + 1) })}
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}


            {/* Single Unified Bottom Action Bar */}
            <div className="ark-bar">
              <EmoteButton onSend={onEmote} />

              {finished ? (
                <button type="button" onClick={() => setSettlementOpen(true)} className="ark-btn ark-btn-primary flex-1">
                  <Trophy className="w-4 h-4" />
                  <span>查看完整终局结算</span>
                </button>
              ) : pick?.kind === 'action' ? (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void act({
                        type: 'play_action',
                        action: pick.action,
                        xTokens: pick.xTokens,
                        ...(pick.asXToken ? { asXToken: true } : {}),
                      })
                    }
                    className="ark-btn ark-btn-primary flex-1"
                  >
                    {pick.asXToken
                      ? `确认将「${ARK_ACTION_NAMES[pick.action]}」回 1 号位拿 1X`
                      : `确认发动【${ARK_ACTION_NAMES[pick.action]}】（强度 ${arkCardStrength(me!, pick.action) + pick.xTokens}）`}
                  </button>
                  <button type="button" onClick={() => setPick(null)} className="ark-btn ark-btn-ghost">
                    <X className="w-4 h-4" />
                  </button>
                </>
              ) : pick?.kind === 'handCard' && pick.buildingId !== undefined ? (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void act({ type: 'play_animal', cardId: pick.cardId, buildingId: pick.buildingId! })
                    }
                    className="ark-btn ark-btn-primary flex-1"
                  >
                    花 {arkAnimalCost(me!, pick.cardId)} 金放养【{arkCard(pick.cardId).name}】
                  </button>
                  <button type="button" onClick={() => setPick(null)} className="ark-btn ark-btn-ghost">
                    <X className="w-4 h-4" />
                  </button>
                </>
              ) : pick?.kind === 'displayAnimal' && pick.buildingId !== undefined ? (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void act({
                        type: 'play_animal',
                        cardId: pick.cardId,
                        buildingId: pick.buildingId!,
                        displayIndex: pick.folderIndex,
                      })
                    }
                    className="ark-btn ark-btn-primary flex-1"
                  >
                    花 {arkAnimalCost(me!, pick.cardId) + pick.folderIndex + 1} 金从展示区放养【{arkCard(pick.cardId).name}】
                  </button>
                  <button type="button" onClick={() => setPick(null)} className="ark-btn ark-btn-ghost">
                    <X className="w-4 h-4" />
                  </button>
                </>
              ) : pick?.kind === 'harborDiscard' ? (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void act({ type: 'harbor_discard', cardId: pick.cardId })}
                    className="ark-btn ark-btn-gold flex-1"
                  >
                    商业港弃【{arkCard(pick.cardId).name}】换 3 金
                  </button>
                  <button type="button" onClick={() => setPick(null)} className="ark-btn ark-btn-ghost">
                    <X className="w-4 h-4" />
                  </button>
                </>
              ) : pending?.kind === 'act_build' && isMyActiveTurn ? (
                <>
                  <button
                    type="button"
                    disabled={busy || !activeBuildCand || !activeBuildCells}
                    onClick={() =>
                      activeBuildCand &&
                      activeBuildCells &&
                      void act({
                        type: 'build_place',
                        kind: activeBuildCand.kind,
                        size: activeBuildCand.size,
                        cells: activeBuildCells,
                        ...(activeBuildCand.asEngineer ? { asEngineer: true } : {}),
                      })
                    }
                    className="ark-btn ark-btn-primary flex-1"
                  >
                    {activeBuildCand ? `花 ${activeBuildCand.size * 2} 金建造 ${arkBuildingLabel(activeBuildCand.kind, activeBuildCand.size)}` : '无合适位置'}
                  </button>
                  {pending.built.length > 0 && (
                    <button type="button" disabled={busy} onClick={() => void act({ type: 'build_done' })} className="ark-btn ark-btn-ghost">
                      完成建造
                    </button>
                  )}
                  {cancelBtn}
                </>
              ) : (pending?.kind === 'free_build' || pending?.kind === 'sponsor_building') && isMyActiveTurn ? (
                <>
                  <button
                    type="button"
                    disabled={busy || !activeBuildCand || !activeBuildCells}
                    onClick={() => {
                      if (!activeBuildCand || !activeBuildCells) return;
                      if (pending.kind === 'sponsor_building') {
                        void act({ type: 'place_sponsor_building', cells: activeBuildCells });
                      } else {
                        void act({
                          type: 'free_build_place',
                          kind: activeBuildCand.kind,
                          size: activeBuildCand.size,
                          cells: activeBuildCells,
                        });
                      }
                    }}
                    className="ark-btn ark-btn-primary flex-1"
                  >
                    确认放置{activeBuildCand ? ` ${activeBuildCand.label}` : ''}
                  </button>
                  {pending.kind === 'free_build' && (
                    <button type="button" disabled={busy} onClick={() => void act({ type: 'free_build_skip' })} className="ark-btn ark-btn-ghost">
                      放弃
                    </button>
                  )}
                </>
              ) : pending?.kind === 'act_animals' && isMyActiveTurn && (pending.played > 0 || pending.phase !== 'play') ? (
                <button type="button" disabled={busy} onClick={() => void act({ type: 'animals_done' })} className="ark-btn ark-btn-ghost flex-1">
                  完成本次动物行动
                </button>
              ) : cancelBtn && pending?.kind === 'act_animals' ? (
                <>
                  <div className="ark-bar-wait">点一张能放养的动物牌</div>
                  {cancelBtn}
                </>
              ) : (
                <div className="ark-bar-wait">
                  {isMyActiveTurn ? '上方点选卡牌与行动后在此确认' : `等待 ${currentActorName} 行动…`}
                </div>
              )}
            </div>
          </div>

          {/* Viewer's Hand + Secret Final Scoring Cards */}
          {me && (
            <section className="ark-hand" ref={handRef} aria-label="我的手牌">
              <div className="ark-hand-head">
                <button
                  type="button"
                  data-on={handTab === 'hand' || undefined}
                  onClick={() => setHandTab('hand')}
                >
                  手牌 {v.myHand.length} 张（上限 {me.universities.includes('hand') ? 5 : 3}）
                </button>
                <button
                  type="button"
                  data-on={handTab === 'final' || undefined}
                  onClick={() => setHandTab('final')}
                >
                  终局计分牌 {v.myFinalCards.length} 张
                </button>
                {v.harborAvailable && (
                  <span className="text-[#0369A1] font-bold ml-auto">商业港就绪</span>
                )}
              </div>
              <div className="ark-hand-row">
                {(handTab === 'hand' ? v.myHand.length : v.myFinalCards.length) === 0 && (
                  <div className="ark-hand-empty">{handTab === 'hand' ? '手牌为空' : '没有终局计分牌'}</div>
                )}
                {handTab === 'hand'
                  ? v.myHand.map((cid, idx) => {
                      const playAni =
                        pending?.kind === 'act_animals'
                          ? playableAnimals.find((pl) => pl.cardId === cid && pl.displayIndex === undefined)
                          : undefined;
                      const isSel =
                        (pick?.kind === 'handCard' && pick.cardId === cid) ||
                        (pick?.kind === 'harborDiscard' && pick.cardId === cid);
                      const a = arkCard(cid);
                      const discount =
                        a.type === 'animal' && arkAnimalCost(me, cid) < arkAnimal(cid).cost
                          ? `折后 ${arkAnimalCost(me, cid)}`
                          : undefined;
                      return (
                        <ArkCardFace
                          key={`${cid}-${idx}`}
                          cardId={cid}
                          variant="hand"
                          discountText={discount}
                          playable={Boolean(playAni)}
                          selected={isSel}
                          onClick={() => {
                            if (playAni) {
                              if (isSel && pick?.kind === 'handCard') {
                                void act({ type: 'play_animal', cardId: cid, buildingId: playAni.buildingId });
                              } else {
                                setPick({ kind: 'handCard', cardId: cid, buildingId: playAni.buildingId });
                              }
                            } else if (v.harborAvailable && pending?.kind === 'turn') {
                              setPick((cur) =>
                                cur?.kind === 'harborDiscard' && cur.cardId === cid
                                  ? null
                                  : { kind: 'harborDiscard', cardId: cid },
                              );
                            } else {
                              setDetailCardId(cid);
                            }
                          }}
                        />
                      );
                    })
                  : v.myFinalCards.map((fc) => (
                      <ArkCardFace
                        key={fc}
                        cardId={fc}
                        variant="hand"
                        onClick={() => setDetailCardId(fc)}
                      />
                    ))}
              </div>
            </section>
          )}

          {/* Central Card Display, Conservation Projects & Association Board */}
          <section className="ark-market" ref={marketRef} aria-label="公共牌桌">
            <div className="ark-sec-head">
              <b>展示区</b>
              <span>牌库 {v.deckCount} · 弃牌 {v.discardCount}</span>
              {me && (
                <span className="ark-sec-note">
                  你的声望范围：1–{myRange.length > 0 ? Math.max(...myRange) + 1 : 1} 号位（总上限 {me.reputation >= 13 ? 6 : me.reputation >= 10 ? 5 : me.reputation >= 7 ? 4 : me.reputation >= 4 ? 3 : me.reputation >= 2 ? 2 : 1}）
                </span>
              )}
            </div>
            <div className="ark-display-grid">
              {v.display.map((cid, idx) => {
                if (!cid) return <div key={`empty-${idx}`} className="ark-display-empty">{idx + 1} 号 · 空</div>;
                const inRange = me ? myRange.includes(idx) : false;
                const matchPlay = playableAnimals.find((pl) => pl.cardId === cid && pl.displayIndex === idx);
                const isTakeSmall = pending?.kind === 'act_animals' && pending.phase === 'take' && inRange && arkCard(cid).type === 'animal' && arkAnimal(cid).size <= 2;
                return (
                  <ArkCardFace
                    key={`${cid}-${idx}`}
                    cardId={cid}
                    variant="market"
                    extraBadge={`${idx + 1} 号${inRange ? '✓' : ''}`}
                    playable={Boolean(matchPlay) || isTakeSmall}
                    selected={pick?.kind === 'displayAnimal' && pick.folderIndex === idx}
                    onClick={() => {
                      if (isTakeSmall) {
                        void act({ type: 'animals_take_small', displayIndex: idx });
                      } else if (matchPlay) {
                        setPick({ kind: 'displayAnimal', cardId: cid, folderIndex: idx, buildingId: matchPlay.buildingId });
                      } else {
                        setDetailCardId(cid);
                      }
                    }}
                  />
                );
              })}
            </div>

            {/* Conservation projects stacked on the left, association task spaces on the right */}
            <div className="ark-pa-split">
              <div className="ark-pa-col">
                <div className="ark-sec-head">
                  <b>保护项目</b>
                  <span>板块 5 保 {(v.bonusTiles[5] ?? []).length} · 8 保 {(v.bonusTiles[8] ?? []).length}</span>
                </div>
                <div className="ark-proj-stack">
                  {[...v.baseProjects, ...v.projects].map((pid) => {
                    const p = arkCard(pid);
                    const taken = v.projectTokens[pid] ?? {};
                    return (
                      <button
                        key={pid}
                        type="button"
                        className="ark-proj-pill"
                        data-base={v.baseProjects.includes(pid) || undefined}
                        onClick={() => setDetailCardId(pid)}
                      >
                        <span className="ark-proj-thumb">
                          <ArkArtImg srcs={arkCardArtChain(pid)} alt="" />
                        </span>
                        <b>{p.name}</b>
                        <span className="ark-proj-pips">
                          {([1, 2, 3] as const).map((pos) => {
                            const holder = taken[pos];
                            return (
                              <span
                                key={pos}
                                className="ark-proj-pip"
                                data-state={holder === 'blocked' ? 'blocked' : holder !== undefined ? 'taken' : 'open'}
                              >
                                {holder === 'blocked' ? (
                                  '×'
                                ) : holder !== undefined ? (
                                  <ArkCube seat={Number(holder)} size={16} title={`${v.players.find((x) => x.seatIndex === Number(holder))?.nickname ?? ''} 占了第 ${pos} 档`} />
                                ) : (
                                  pos
                                )}
                              </span>
                            );
                          })}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="ark-pa-col">
                <div className="ark-sec-head">
                  <b>协会任务</b>
                  <span>休息时收回协会事务员</span>
                </div>
                <div className="ark-assoc-tasks">
                  {(
                    [
                      ['reputation', 2, '声望 +2', <ArkIco key="i" name="reputation" size={24} />],
                      ['partner_zoo', 3, '友好园', <ArkArtImg key="i" srcs={ARK_PARTNER_ZOO_SHAPE.africa} alt="" className="ark-assoc-task-img" data-shape="continent" lazy={false} />],
                      ['university', 4, '大学', <ArkArtImg key="i" srcs={ARK_UNIVERSITY_CREST.science2} alt="" className="ark-assoc-task-img" data-shape="crest" lazy={false} />],
                      ['project', 5, '保护项目', <ArkIco key="i" name="projectToken" size={24} />],
                    ] as const
                  ).map(([k, val, name, ico]) => {
                    const cubes = v.players.flatMap((pl) =>
                      Array.from({ length: pl.workersOut[k] ?? 0 }, (_, i) => ({ seat: pl.seatIndex, i, nick: pl.nickname })),
                    );
                    return (
                      <div key={k} className="ark-assoc-task" title={`${name}：协会强度 ${val}`}>
                        <span className="ark-assoc-val">{val}</span>
                        <span className="ark-assoc-task-head">
                          {ico}
                          <b>{name}</b>
                        </span>
                        <span className="ark-assoc-cubes">
                          {cubes.map((c) => (
                            <ArkCube key={`${c.seat}-${c.i}`} seat={c.seat} size={14} title={`${c.nick} 的协会事务员`} />
                          ))}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Partner zoos are continent shapes, universities are crests, the donation is a round medal */}
            <div className="ark-inst-board">
              <div className="ark-inst-line" aria-label="友好动物园">
                <span className="ark-assoc-lbl">友好园</span>
                <div className="ark-inst-tiles" data-n="5">
                  {ARK_CONTINENTS.map((c) => {
                    const avail = v.partnerZoosAvailable.includes(c);
                    return (
                      <div key={c} className="ark-inst-tile" data-shape="continent" data-taken={!avail || undefined} title={avail ? `${ARK_CONTINENT_NAMES[c]}友好动物园：该洲动物便宜 3 金` : `${ARK_CONTINENT_NAMES[c]}友好园已被拿走`}>
                        <ArkArtImg srcs={ARK_PARTNER_ZOO_SHAPE[c]} alt="" className="ark-inst-shape" lazy={false} />
                        <span>{ARK_CONTINENT_NAMES[c]}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="ark-inst-line" aria-label="合作大学与捐款">
                <span className="ark-assoc-lbl">大学</span>
                <div className="ark-inst-tiles" data-n="4">
                  {ARK_UNIVERSITIES.map((u) => {
                    const avail = v.universitiesAvailable.includes(u);
                    return (
                      <div key={u} className="ark-inst-tile" data-shape="crest" data-taken={!avail || undefined} title={ARK_UNIVERSITY_INFO[u].desc}>
                        <ArkArtImg srcs={ARK_UNIVERSITY_CREST[u]} alt="" className="ark-inst-shape" lazy={false} />
                        <ArkUniReward u={u} size={15} />
                      </div>
                    );
                  })}
                  <div className="ark-inst-tile" data-shape="medal" title={`科研捐款：付 ${v.nextDonationCost} 金，保护 +1（已捐 ${v.donations} 次）`}>
                    <span className="ark-inst-medal">
                      <ArkIco name="science" size={26} />
                    </span>
                    <span className="ark-uni-rw">
                      <ArkEffect k="money" n={v.nextDonationCost} size={15} />→<ArkEffect k="conservation" n={1} size={15} />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Players overview (phone): full stats for everyone; tap a row to view that zoo */}
          <section className="ark-players" aria-label="玩家概况">
            <div className="ark-sec-head">
              <b>玩家概况</b>
              <span>点一行查看该玩家的园区</span>
            </div>
            {[...v.players]
              .sort((a, b) => (a.seatIndex === my ? -1 : b.seatIndex === my ? 1 : a.seatIndex - b.seatIndex))
              .map((pl) => {
                const target = arkTargetAppeal(pl.conservation);
                const diff = pl.appeal - target;
                const isMe = pl.seatIndex === my;
                return (
                  <button
                    key={pl.seatIndex}
                    type="button"
                    className="ark-player-row"
                    data-on={pl.seatIndex === shownZooSeat || undefined}
                    data-turn={(pl.seatIndex === v.currentSeat && !finished) || undefined}
                    onClick={() => {
                      setShownZooSeat(pl.seatIndex);
                      glideTo(boardRef.current);
                    }}
                  >
                    <span className="ark-player-name">
                      <span data-seat-avatar={pl.seatIndex} className="inline-flex">
                        <ArkCube seat={pl.seatIndex} size={16} />
                      </span>
                      {isMe ? `${pl.nickname}（你）` : pl.nickname}
                      {pl.isBot && <AiMark size={14} />}
                      {pl.seatIndex === v.currentSeat && !finished && <span className="ark-turn-dot" title="当前行动" />}
                    </span>
                    <span className="ark-player-diff" data-diff={diff >= 0 ? 'pos' : 'neg'}>
                      离终局线 {diff >= 0 ? `+${diff}` : diff}
                    </span>
                    <span className="ark-seat-metrics">
                      <span><ArkIco name="appeal" size={18} />{pl.appeal}</span>
                      <span><ArkIco name="conservation" size={18} />{pl.conservation}</span>
                      <span><ArkIco name="reputation" size={18} />{pl.reputation}</span>
                      <span><ArkIco name="money" size={18} />{pl.money}</span>
                      <span><ArkIco name="xtoken" size={18} />{pl.xtokens}</span>
                      <span title="手牌"><ArkIco name="card" size={15} label="手牌" />{isMe ? v.myHand.length : pl.handCount}</span>
                      <span title="终局计分牌 / 园区里的牌">终局牌 {isMe ? v.myFinalCards.length : pl.finalCardCount} · 园区 {pl.zooCards.length}</span>
                    </span>
                  </button>
                );
              })}
          </section>

          {/* Collapsible Activity Log with 1-line live preview */}
          <details className="ark-log">
            <summary>
              <span>园区动态 ({v.events.length})</span>
              <span className="ark-log-last"><MarkedLog text={latestEventText} names={v.players.map((p) => ({ name: p.nickname }))} /></span>
            </summary>
            <ul className="ark-feed">
              {[...v.events].reverse().map((ev) => (
                <li key={ev.seq} data-highlight={ev.kind === 'break' || ev.kind === 'end_trigger' || undefined}>
                  <span className="ark-feed-r">R{ev.round}</span>
                  <span><MarkedLog text={ev.text} names={v.players.map((p) => ({ name: p.nickname }))} /></span>
                </li>
              ))}
            </ul>
          </details>
        </div>
      </div>

      {/* Enlarged card view (above prompt sheets) */}
      {detailCardId && (
        <ArkCardDetail key={detailCardId} cardId={detailCardId} view={v} onClose={() => setDetailCardId(null)} />
      )}

      {/* Blocking Interactive Sheet with 看牌桌 Escape Hatch */}
      {hasBlockingSheet && !promptHidden && my !== null && (
        <ArkPromptSheet
          view={v}
          mySeat={my}
          pending={pending}
          busy={busy}
          onAction={act}
          onHide={() => setPromptHidden(true)}
        />
      )}

      {tracksOpen && (
        <div className="ark-modal-backdrop ark-glass-backdrop" onClick={() => setTracksOpen(false)}>
          <div className="ark-modal ark-tracks-modal" role="dialog" aria-label="进度与奖励" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="ark-tracks-close" onClick={() => setTracksOpen(false)} aria-label="关闭">
              <X className="w-4 h-4" />
            </button>
            <ArkTracks ref={tracksRef} view={v} seat={shownZooSeat} onHelp={() => setRulesTab('icons')} />
          </div>
        </div>
      )}

      {rulesTab && <ArkRulesModal playerCount={v.playerCount} initialTab={rulesTab} onClose={() => setRulesTab(null)} />}

      {finished && settlementOpen && (
        <ArkSettlementModal
          view={v}
          result={result}
          isSpectator={isSpectator}
          onDismiss={() => setSettlementOpen(false)}
          onRematch={onRematch}
          onLeave={onLeave}
        />
      )}
    </div>
    </ArkZoomContext.Provider>
  );
}

void ARK_ANIMALS_TABLE;
void ARK_CARDS_TABLE;
