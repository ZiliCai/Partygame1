import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FOUNDRY_CITIES,
  foundryActiveEdges,
  foundryIsCityActive,
  foundryPreviewBuild,
  foundryPreviewNetwork,
  type FoundryAction,
  type FoundryIndustry,
  type FoundryView,
  type RoomState,
} from '@partygame/shared';
import { BookOpen, Eye, Layers, Trophy } from 'lucide-react';
import { AvatarBadge } from '../AvatarBadge';
import { EmoteButton } from '../EmoteBar';
import { sound } from '../../lib/sound';
import { FoundryActionDock, type FoundryIntent } from './FoundryActionDock';
import { FoundryCityModal } from './FoundryCityModal';
import { FoundryMap } from './FoundryMap';
import { FoundryMarketBar } from './FoundryMarketBar';
import { FoundryMatPanel } from './FoundryMatPanel';
import { FoundryLogCard, FoundryRulesModal } from './FoundryPanels';
import { FOUNDRY_SEAT_META, foundryViewAsSimState } from './FoundryPieces';
import './foundry.css';

interface Props {
  room: RoomState;
  view: FoundryView;
  mySeatIndex: number | null;
  onAction: (action: FoundryAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
}

export function FoundryGameView({ view, mySeatIndex, onAction, onEmote }: Props) {
  const [intent, setIntent] = useState<FoundryIntent>('build');
  const [selectedCards, setSelectedCards] = useState<number[]>([]);
  const [selectedCityId, setSelectedCityId] = useState<string | null>('birmingham');
  const [modalNodeId, setModalNodeId] = useState<string | null>(null);
  const [selectedEdges, setSelectedEdges] = useState<string[]>([]);
  const [selectedIndustry, setSelectedIndustry] = useState<FoundryIndustry | null>(null);
  const [inspectSeat, setInspectSeat] = useState<number>(mySeatIndex ?? 0);
  const [showRules, setShowRules] = useState(false);
  const [busy, setBusy] = useState(false);

  const prevSeqRef = useRef(view.seq);
  const prevPhaseRef = useRef(view.phase);

  useEffect(() => {
    if (view.seq > prevSeqRef.current) {
      const fresh = view.events.filter((e) => e.seq > prevSeqRef.current);
      for (const ev of fresh) {
        if (ev.kind === 'era_score') sound.playFlight();
        else if (ev.kind === 'build' || ev.kind === 'network' || ev.kind === 'sell') sound.playStep();
        else if (ev.kind === 'round_end') sound.playMove();
      }
      prevSeqRef.current = view.seq;
      setSelectedCards([]);
      setSelectedEdges([]);
    }
    if (view.phase === 'finished' && prevPhaseRef.current !== 'finished') {
      sound.playWin();
    }
    prevPhaseRef.current = view.phase;
  }, [view.seq, view.events, view.phase]);

  const simState = useMemo(() => foundryViewAsSimState(view, mySeatIndex), [view, mySeatIndex]);
  const validCards = useMemo(
    () => selectedCards.filter((idx) => idx >= 0 && idx < view.myHand.length),
    [selectedCards, view.myHand.length],
  );

  // Highlight legal target cities when building
  const candidateCities = useMemo(() => {
    const out = new Set<string>();
    if (mySeatIndex === null || view.phase !== 'play' || view.currentSeat !== mySeatIndex) return out;
    if (intent === 'build' && validCards.length > 0) {
      for (const c of FOUNDRY_CITIES) {
        if (!foundryIsCityActive(c.id, view.playerCount)) continue;
        let ok = false;
        c.slots.forEach((allowed, si) => {
          if (ok) return;
          for (const ind of allowed) {
            if (selectedIndustry && selectedIndustry !== ind) continue;
            if (foundryPreviewBuild(simState, mySeatIndex, validCards, c.id, si, ind).ok) {
              ok = true;
              break;
            }
          }
        });
        if (ok) out.add(c.id);
      }
    }
    return out;
  }, [mySeatIndex, view.phase, view.currentSeat, view.playerCount, intent, validCards, selectedIndustry, simState]);

  // Highlight legal candidate edges when networking
  const candidateEdges = useMemo(() => {
    const out = new Set<string>();
    if (mySeatIndex === null || view.phase !== 'play' || view.currentSeat !== mySeatIndex) return out;
    if (intent !== 'network') return out;
    if (view.era === 'canal' && selectedEdges.length >= 1) return out;
    if (view.era === 'rail' && selectedEdges.length >= 2) return out;
    for (const e of foundryActiveEdges(view.playerCount)) {
      if (selectedEdges.includes(e.id)) continue;
      const trial = [...selectedEdges, e.id];
      if (foundryPreviewNetwork(simState, mySeatIndex, trial).ok) {
        out.add(e.id);
      }
    }
    return out;
  }, [mySeatIndex, view.phase, view.currentSeat, view.era, view.playerCount, intent, selectedEdges, simState]);

  const submit = async (action: FoundryAction) => {
    if (busy) return;
    setBusy(true);
    try {
      await onAction(action);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleCard = (idx: number) => {
    setSelectedCards((prev) => {
      if (prev.includes(idx)) return prev.filter((x) => x !== idx);
      const maxPick = intent === 'scout' ? 3 : intent === 'build' ? 2 : 1;
      if (prev.length >= maxPick) return [...prev.slice(1), idx];
      return [...prev, idx];
    });
  };

  const handleSelectEdge = (edgeId: string) => {
    setSelectedEdges((prev) => {
      if (prev.includes(edgeId)) return prev.filter((id) => id !== edgeId);
      const limit = view.era === 'canal' ? 1 : 2;
      if (prev.length >= limit) return [edgeId];
      return [...prev, edgeId];
    });
  };

  return (
    <div className="foundry-game">
      {/* Top Status Banner */}
      <div className="foundry-panel px-3 py-2 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold ${
              view.era === 'canal' ? 'bg-sky-100 text-sky-900' : 'bg-amber-900 text-amber-100'
            }`}
          >
            <Layers size={13} />
            {view.era === 'canal' ? '运河时代' : '铁路时代'}
          </span>
          <span className="text-xs font-bold text-[#5C4F42] tabular-nums">第 {view.round} 轮</span>
          <span className="text-xs font-semibold text-[#786B5D] tabular-nums">牌库余 {view.drawDeckCount} 张</span>
          {view.config.mode === 'quick' && (
            <span className="rounded-full bg-[#F3EDE2] px-2 py-0.5 text-[10px] font-bold text-[#78350F]">
              精简双时代
            </span>
          )}
          {view.phase === 'finished' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
              <Trophy size={13} /> 已结算
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <EmoteButton onSend={onEmote} />
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="inline-flex items-center gap-1 rounded-xl border border-[#DFD2BC] bg-[#FAF5EC] px-2.5 py-1.5 text-xs font-bold text-[#5C4F42] hover:bg-[#F3EDE2] cursor-pointer"
          >
            <BookOpen size={14} /> 规则
          </button>
        </div>
      </div>

      {/* Player Strips */}
      <div className="foundry-players-row">
        {view.players.map((p) => {
          const meta = FOUNDRY_SEAT_META[p.seatIndex % FOUNDRY_SEAT_META.length];
          const isTurn = view.phase !== 'finished' && view.currentSeat === p.seatIndex;
          const isMe = mySeatIndex === p.seatIndex;
          return (
            <div
              key={p.seatIndex}
              className="foundry-player-card"
              style={{
                borderColor: isTurn ? meta.color : undefined,
                boxShadow: isTurn ? `0 0 0 2px ${meta.ring}` : undefined,
              }}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <AvatarBadge avatarId={p.avatarId} size="sm" />
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: meta.color }} />
                <span className="min-w-0 flex-1 text-xs font-bold text-[#2C241D] [overflow-wrap:anywhere] leading-tight">{p.nickname}</span>
                {isMe && (
                  <span className="rounded-full bg-[#2C241D] text-white px-1.5 py-0.5 text-[10px] font-bold shrink-0">
                    你
                  </span>
                )}
              </div>
              <div className="foundry-player-stats">
                <span className="font-extrabold text-[#0F766E]">£{p.cash}</span>
                <span className="font-extrabold text-[#7C2D12]">{p.vp} 分</span>
                <span className="text-[#5C4F42]">收 {p.income >= 0 ? `+${p.income}` : p.income}</span>
                <span className="text-[#786B5D]">手牌 {p.handCount} · 路 {p.linksLeft}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Wide: map on the left, everything you act on in one column on the right.
          Narrow: the side column dissolves (display: contents) so the dock can pin to the screen bottom. */}
      <div className="foundry-layout">
        <div className="foundry-main">
          <FoundryMap
            view={view}
            selectedCityId={selectedCityId}
            candidateCities={candidateCities}
            candidateEdges={candidateEdges}
            selectedEdges={selectedEdges}
            onSelectCity={setSelectedCityId}
            onOpenCityModal={setModalNodeId}
            onSelectEdge={handleSelectEdge}
          />
        </div>

        <div className="foundry-side">
          <div className="foundry-dock">
          {mySeatIndex !== null ? (
            <FoundryActionDock
              view={view}
              mySeatIndex={mySeatIndex}
              selectedCards={validCards}
              intent={intent}
              selectedIndustry={selectedIndustry}
              selectedCityId={selectedCityId}
              selectedEdges={selectedEdges}
              busy={busy}
              onSetIntent={setIntent}
              onToggleCard={handleToggleCard}
              onSelectIndustry={(ind) => setSelectedIndustry((cur) => (cur === ind ? null : ind))}
              onClearEdges={() => setSelectedEdges([])}
              onAction={submit}
            />
          ) : (
            <div className="foundry-panel px-3 py-2 flex items-center gap-2 text-xs text-[#6B5D4D]">
              <Eye size={14} /> 正在观战：所有玩家手牌与抽牌堆对你保密。
            </div>
          )}
          </div>
          <div className="foundry-market-slot">
            <FoundryMarketBar view={view} />
          </div>
          <div className="foundry-log-slot">
            <FoundryLogCard view={view} mySeatIndex={mySeatIndex} />
          </div>
          <div className="foundry-mat-slot">
          <FoundryMatPanel
            view={view}
            inspectSeat={inspectSeat}
            onChangeInspectSeat={setInspectSeat}
            selectedIndustry={selectedIndustry}
            onSelectIndustry={(ind) => {
              setSelectedIndustry((cur) => (cur === ind ? null : ind));
              setIntent('build');
            }}
          />
          </div>
        </div>
      </div>

      {modalNodeId && (
        <FoundryCityModal
          view={view}
          nodeId={modalNodeId}
          mySeatIndex={mySeatIndex}
          selectedCards={validCards}
          busy={busy}
          onClose={() => setModalNodeId(null)}
          onAction={submit}
        />
      )}

      {showRules && <FoundryRulesModal onClose={() => setShowRules(false)} />}
    </div>
  );
}
