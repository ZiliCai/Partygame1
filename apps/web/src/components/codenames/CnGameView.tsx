import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, Pin, Send, Trophy } from 'lucide-react';
import {
  cnValidateClueWord,
  type CnAction,
  type CnCardRole,
  type CnCardView,
  type CnClueRecord,
  type CnTeam,
  type CnView,
  type RoomState,
} from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { EmoteButton } from '../EmoteBar';
import { sound } from '../../lib/sound';
import { AssassinBadgeIcon, BlueSealIcon, KeyEyeIcon, RedSealIcon } from './CnPieces';
import { RuleText, type RuleTerm } from '../RuleText';
import './codenames.css';

interface Props {
  room: RoomState;
  view: CnView;
  mySeatIndex: number | null;
  onAction: (action: CnAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
}

const ROLE_OVERLAY: Record<CnCardRole, string> = {
  red: '/assets/codenames/agent-red.webp',
  blue: '/assets/codenames/agent-blue.webp',
  neutral: '/assets/codenames/neutral.webp',
  assassin: '/assets/codenames/assassin.webp',
};

const ROLE_BG: Record<CnCardRole, string> = {
  red: '#b91c1c',
  blue: '#1d4ed8',
  neutral: '#a8a29e',
  assassin: '#18181b',
};

const ROLE_TEXT: Record<CnCardRole, string> = {
  red: '红队',
  blue: '蓝队',
  neutral: '路人',
  assassin: '黑牌',
};

const COUNT_CHOICES = [1, 2, 3, 4, 5, 0, -1] as const;

/** Teams, roles and card kinds in the rule sheet (RuleText). */
const CN_TERMS: readonly RuleTerm[] = [
  { match: /红队|红(?=蓝两队)/, icon: <RedSealIcon />, bg: '#fde2e2', fg: '#991b1b' },
  { match: /蓝队|蓝(?=两队)/, icon: <BlueSealIcon />, bg: '#dde8fb', fg: '#1e3a8a' },
  { match: /「?情报官」?/, icon: <KeyEyeIcon />, bg: '#efe6d3', fg: '#4a3720', label: (w) => w.replace(/[「」]/g, '') },
  { match: /「?外勤」?/, bg: '#efe6d3', fg: '#4a3720', label: (w) => w.replace(/[「」]/g, '') },
  { match: '路人', bg: '#ede4d3', fg: '#6b5a3e' },
  { match: '黑牌', icon: <AssassinBadgeIcon />, bg: '#1f1f1f', fg: '#f5f5f5' },
];
const CnText = ({ text }: { text: string }) => <RuleText text={text} terms={CN_TERMS} />;

export function CnGameView({ view, mySeatIndex, onAction, onEmote }: Props) {
  const v = view;
  const me = v.players.find((p) => p.seatIndex === mySeatIndex) ?? null;
  const finished = v.phase === 'finished';

  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [clueWord, setClueWord] = useState('');
  const [clueCount, setClueCount] = useState<number>(2);
  const [busy, setBusy] = useState(false);

  const seenSeqRef = useRef<number>(v.seq);

  useEffect(() => {
    if (v.seq === seenSeqRef.current) return;
    const newEvents = v.events.filter((e) => e.seq > seenSeqRef.current);
    seenSeqRef.current = v.seq;
    for (const ev of newEvents) {
      if (ev.kind === 'clue') sound.playMove();
      else if (ev.kind === 'guess') {
        if (ev.role === ev.team) sound.playFlight();
        else if (ev.role === 'neutral') sound.playStep();
        else sound.playCapture();
      } else if (ev.kind === 'pass') {
        sound.playStep();
      } else if (ev.kind === 'game_end') {
        sound.playWin();
      }
    }
  }, [v.seq, v.events]);

  useEffect(() => {
    if (selectedIndex !== null && v.cards[selectedIndex]?.revealed) {
      setSelectedIndex(null);
    }
    if (v.phase !== 'guess') {
      setSelectedIndex(null);
    }
  }, [v.cards, v.phase, selectedIndex]);

  const send = async (action: CnAction) => {
    setBusy(true);
    try {
      await onAction(action);
      if (action.type === 'clue') {
        setClueWord('');
      } else if (action.type === 'guess') {
        setSelectedIndex(null);
      }
    } finally {
      setBusy(false);
    }
  };

  const mySpymasterTurn =
    !finished &&
    v.phase === 'clue' &&
    me?.team === v.turnTeam &&
    me?.role === 'spymaster';

  const myOperativeTurn =
    !finished &&
    v.phase === 'guess' &&
    me?.team === v.turnTeam &&
    me?.role === 'operative';

  const clueValidationError = clueWord.trim()
    ? cnValidateClueWord(clueWord, v.cards)
    : null;

  const selectedCard: CnCardView | null =
    selectedIndex !== null ? v.cards[selectedIndex] ?? null : null;

  const selectedMarkedByMe =
    selectedCard !== null &&
    mySeatIndex !== null &&
    selectedCard.markedBy.includes(mySeatIndex);

  const turnTeamName = v.turnTeam === 'red' ? '红队' : '蓝队';

  const renderTeamRoster = (team: CnTeam) => {
    const members = v.players.filter((p) => p.team === team);
    const label = team === 'red' ? '红队' : '蓝队';
    return (
      <div className="cn-team-box" data-team={team}>
        <div className="flex items-center justify-between text-xs font-extrabold">
          <span className="inline-flex items-center gap-1">
            {team === 'red' ? <RedSealIcon size={14} /> : <BlueSealIcon size={14} />}
            {label}
          </span>
          <span>余 {v.remaining[team]} 张</span>
        </div>
        {members.map((m) => (
          <div key={m.seatIndex} className="cn-member">
            <AvatarBadge seat={m.seatIndex} avatarId={m.avatarId} size="sm" className="shrink-0" />
            <span className="min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]">
              {m.nickname}
              {m.seatIndex === mySeatIndex ? '（你）' : ''}
            </span>
            <span className="cn-role-chip" data-role={m.role}>
              {m.role === 'spymaster' ? '情报官' : '外勤'}
            </span>
          </div>
        ))}
      </div>
    );
  };

  // Records already present on mount are not flashed as new.
  const mountClueIdRef = useRef<number>(v.clueHistory.length);
  const historyReversed = useMemo(
    () => [...v.clueHistory].reverse(),
    [v.clueHistory],
  );

  return (
    <div className="cn-game">
      <div className="cn-layout">
        <div className="cn-main flex flex-col gap-2.5">
          {/* Score & Active Clue HUD */}
          <div className="cn-panel cn-hud">
            <div className="cn-score-row">
              <span
                className="cn-team-pill"
                data-team="red"
                data-active={!finished && v.turnTeam === 'red' ? 'true' : undefined}
              >
                <RedSealIcon size={14} />
                红队余 {v.remaining.red}
              </span>
              <span
                className="cn-team-pill"
                data-team="blue"
                data-active={!finished && v.turnTeam === 'blue' ? 'true' : undefined}
              >
                <BlueSealIcon size={14} />
                蓝队余 {v.remaining.blue}
              </span>
              <span className="text-[11px] font-bold text-[#6B5B4A]">第 {v.turn} 轮</span>
              <span className="cn-role-badge">
                {me ? (
                  <>
                    <KeyEyeIcon size={13} />
                    {me.team === 'red' ? '红队' : '蓝队'}
                    {me.role === 'spymaster' ? '情报官' : '外勤'}
                  </>
                ) : (
                  '旁观中'
                )}
              </span>
            </div>

            {finished ? (
              <div
                className="cn-clue-banner"
                data-team={v.winnerTeam ?? 'red'}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Trophy className="h-4 w-4" />
                  {v.winnerTeam === 'red' ? '红队获胜！' : '蓝队获胜！'}
                  {v.winReason === 'assassin' ? '（对方触发黑牌）' : '（己方特工全数归位）'}
                </span>
              </div>
            ) : v.phase === 'guess' && v.currentClue ? (
              <div className="cn-clue-banner" data-team={v.currentClue.team}>
                <span>
                  {v.currentClue.team === 'red' ? '红队' : '蓝队'}暗号：
                  <span className="cn-clue-word ml-1">
                    「{v.currentClue.word} · {v.currentClue.count === -1 ? '∞' : v.currentClue.count}」
                  </span>
                </span>
                <span className="text-[11px]">
                  已猜 {v.currentClue.guessesMade}
                  {v.currentClue.count > 0 ? ` / 最多 ${v.currentClue.count + 1} 次` : '（不限）'}
                </span>
              </div>
            ) : (
              <div className="cn-clue-banner" data-wait="true">
                <span>等待{turnTeamName}情报官编写 1 个关联词…</span>
              </div>
            )}
          </div>

          {/* 5x5 Word Grid */}
          <div className="cn-panel cn-board-wrap">
            <div className="cn-grid" role="grid" aria-label="5×5 词板">
              {v.cards.map((card) => {
                const clickable =
                  myOperativeTurn && !card.revealed && !busy;
                const keyRole = !card.revealed ? card.role : null;
                const isSelected = selectedIndex === card.index && !card.revealed;

                return (
                  <button
                    key={card.index}
                    type="button"
                    disabled={!clickable}
                    onClick={() => {
                      if (!clickable) return;
                      setSelectedIndex(
                        selectedIndex === card.index ? null : card.index,
                      );
                    }}
                    className="cn-card"
                    data-revealed={card.revealed || undefined}
                    data-key-role={keyRole ?? undefined}
                    data-selected={isSelected || undefined}
                    style={
                      card.revealed && card.role
                        ? { background: ROLE_BG[card.role] }
                        : undefined
                    }
                    aria-label={
                      card.revealed && card.role
                        ? `${card.word}（已翻开：${ROLE_TEXT[card.role]}）`
                        : card.word
                    }
                  >
                    {card.revealed && card.role && (
                      <img
                        src={ROLE_OVERLAY[card.role]}
                        alt=""
                        className="cn-card-art"
                        draggable={false}
                      />
                    )}
                    {keyRole === 'assassin' && (
                      <span className="cn-spy-tag">
                        <AssassinBadgeIcon size={13} />
                      </span>
                    )}
                    <span className="cn-card-word">{card.word}</span>
                    {!card.revealed && card.markedBy.length > 0 && (
                      <span className="cn-marks" aria-label="候选标记">
                        {card.markedBy.map((seat) => {
                          const marker = v.players.find((p) => p.seatIndex === seat);
                          return (
                            <span
                              key={seat}
                              className="cn-mark-dot"
                              style={{
                                background:
                                  marker?.team === 'blue' ? '#2563EB' : '#DC2626',
                              }}
                              title={marker?.nickname ?? ''}
                            />
                          );
                        })}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sticky Bottom Action Dock */}
          <div className="cn-dock">
            {mySpymasterTurn ? (
              <form
                className="cn-clue-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!clueValidationError && clueWord.trim() && !busy) {
                    void send({ type: 'clue', word: clueWord.trim(), count: clueCount });
                  }
                }}
              >
                <div className="cn-prompt-row">
                  <p className="cn-prompt">轮到你出暗号：给 1 个关联词，再选它对应几张词卡</p>
                  <div className="cn-util-row">
                    <RulesButton />
                    {me && <EmoteButton onSend={onEmote} />}
                  </div>
                </div>
                <div className="cn-clue-input-row">
                  <input
                    type="text"
                    className="cn-clue-input"
                    value={clueWord}
                    maxLength={16}
                    onChange={(e) => setClueWord(e.target.value)}
                    placeholder="输入 1 个关联词，如 海洋"
                    aria-label="输入暗号关联词"
                  />
                  <button
                    type="submit"
                    disabled={busy || !clueWord.trim() || clueValidationError !== null}
                    className="cn-primary-btn flex-none px-4 flex items-center justify-center gap-1.5"
                    data-team={v.turnTeam}
                  >
                    <Send className="h-3.5 w-3.5" />
                    发出暗号
                  </button>
                </div>
                <div className="cn-count-pills">
                  <span className="text-[11px] font-bold text-[#6B5B4A] mr-1">关联词数：</span>
                  {COUNT_CHOICES.map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      className="cn-count-pill"
                      data-active={clueCount === cnt || undefined}
                      onClick={() => setClueCount(cnt)}
                    >
                      {cnt === -1 ? '∞' : cnt}
                    </button>
                  ))}
                </div>
                {clueValidationError && (
                  <p className="text-[11.5px] font-bold text-[#B91C1C]">
                    {clueValidationError}
                  </p>
                )}
              </form>
            ) : myOperativeTurn ? (
              <>
                <div className="cn-prompt-row">
                  <p className="cn-prompt">
                    {selectedCard
                      ? `已选中「${selectedCard.word}」：确认翻开，或先标记给队友看`
                      : `轮到你猜：点一张和「${v.currentClue?.word ?? ''}」有关的词卡`}
                  </p>
                  <div className="cn-util-row">
                    <RulesButton />
                    {me && <EmoteButton onSend={onEmote} />}
                  </div>
                </div>
                <div className="cn-action-row">
                  <button
                    type="button"
                    className="cn-primary-btn"
                    data-team={v.turnTeam}
                    disabled={busy || !selectedCard}
                    onClick={() =>
                      selectedCard && void send({ type: 'guess', index: selectedCard.index })
                    }
                  >
                    {selectedCard ? `翻开「${selectedCard.word}」` : '先点一张词卡'}
                  </button>
                  <button
                    type="button"
                    className="cn-secondary-btn inline-flex items-center gap-1"
                    disabled={busy || !selectedCard}
                    onClick={() =>
                      selectedCard && void send({ type: 'mark', index: selectedCard.index })
                    }
                  >
                    <Pin className="h-3.5 w-3.5" />
                    {selectedMarkedByMe ? '取消标记' : '标记'}
                  </button>
                  <button
                    type="button"
                    className="cn-secondary-btn"
                    disabled={busy || (v.currentClue?.guessesMade ?? 0) < 1}
                    onClick={() => void send({ type: 'pass' })}
                  >
                    {(v.currentClue?.guessesMade ?? 0) < 1 ? '先猜 1 张' : '结束本轮'}
                  </button>
                </div>
              </>
            ) : (
              <div className="cn-prompt-row">
                <p className="cn-prompt">
                  {finished
                    ? '本局已公开全部词板底图，可点击结算弹窗查看或再来一局。'
                    : v.phase === 'clue'
                      ? `等 ${turnTeamName}情报官发出暗号…`
                      : `等 ${turnTeamName}外勤根据「${v.currentClue?.word ?? ''}」猜词…`}
                </p>
                <div className="cn-util-row">
                  <RulesButton />
                  {me && <EmoteButton onSend={onEmote} />}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Team Roster & Clue History */}
        <aside className="cn-side">
          <div className="cn-teams">
            {renderTeamRoster('red')}
            {renderTeamRoster('blue')}
          </div>

          <div className="cn-panel cn-history">
            <div className="cn-history-head">
              <h3>线索记录</h3>
              {v.clueHistory.length > 0 && (
                <span className="cn-history-count">
                  <span data-team="red">红 {v.clueHistory.filter((r) => r.team === 'red').length}</span>
                  <span data-team="blue">蓝 {v.clueHistory.filter((r) => r.team === 'blue').length}</span>
                </span>
              )}
            </div>
            {historyReversed.length === 0 ? (
              <p className="cn-history-empty">情报官发出的暗号和猜词结果会记在这里</p>
            ) : (
              <div className="cn-history-list">
                {historyReversed.map((rec, i) => (
                  <ClueRecordCard
                    key={rec.id}
                    rec={rec}
                    live={i === 0 && !finished && v.phase === 'guess' && v.turnTeam === rec.team}
                    fresh={rec.id > mountClueIdRef.current}
                    giverName={v.players.find((p) => p.seatIndex === rec.seat)?.nickname ?? '情报官'}
                  />
                ))}
              </div>
            )}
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
        className="cn-icon-btn"
        aria-label="查看规则"
      >
        <BookOpen className="h-4 w-4" />
      </button>
      {open && (
        <div className="cn-rules-backdrop" onClick={() => setOpen(false)}>
          <div
            className="cn-rules-dialog"
            role="dialog"
            aria-label="暗语行动规则"
            onClick={(e) => e.stopPropagation()}
          >
            <h3>暗语行动 · 规则说明</h3>
            <ul>
              <li><CnText text="红蓝两队各由 1 名「情报官」和 1–4 名「外勤」组成，共 25 张词卡（先手队 9 张、后手队 8 张、路人 7 张、黑牌 1 张）。" /></li>
              <li><strong>情报官出题</strong>：只有双方情报官能看到 25 张词卡的秘密底图。轮到本队时，给出「1 个中文关联词 + 数字 N」（N 代表本线索相关词数；0 或 ∞ 表示不限次数）。关联词不得与任何<strong>未翻开</strong>词卡重字或包含。</li>
              <li><strong>外勤猜词</strong>：每回合至少猜 1 张。猜中己方颜色可继续猜（最多猜 N + 1 次）；点到路人立即结束本轮；点到敌方颜色帮对面翻开并结束本轮；误翻<strong>黑牌</strong>直接落败。</li>
              <li><CnText text="率先将己方所有词卡全部翻开的队伍获胜。" /></li>
            </ul>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mt-3 w-full rounded-xl bg-[#4338CA] py-2.5 text-sm font-bold text-white"
            >
              知道了
            </button>
          </div>
        </div>
      )}
    </>
  );
}

const GUESS_LABEL: Record<CnCardRole, string> = {
  red: '红队',
  blue: '蓝队',
  neutral: '路人',
  assassin: '黑牌',
};

function ClueRecordCard({
  rec,
  live,
  fresh,
  giverName,
}: {
  rec: CnClueRecord;
  live: boolean;
  fresh: boolean;
  giverName: string;
}) {
  const hits = rec.guesses.filter((g) => g.role === rec.team).length;
  const target = rec.count > 0 ? String(rec.count) : '∞';
  const last = rec.guesses[rec.guesses.length - 1];
  let ending: { text: string; tone: 'ok' | 'bad' | 'muted' } | null = null;
  if (!live) {
    if (!last) ending = { text: '没有猜词', tone: 'muted' };
    else if (last.role === 'assassin') ending = { text: '翻到黑牌，本局落败', tone: 'bad' };
    else if (last.role === 'neutral') ending = { text: '翻到路人，回合结束', tone: 'muted' };
    else if (last.role !== rec.team) ending = { text: '翻到对方的词，回合结束', tone: 'bad' };
    else if (rec.count > 0 && rec.guesses.length >= rec.count + 1) ending = { text: '猜满次数', tone: 'ok' };
    else ending = { text: '见好就收，主动结束', tone: 'ok' };
  }
  return (
    <article className="cn-clue-card" data-team={rec.team} data-live={live || undefined} data-fresh={fresh || undefined}>
      <div className="cn-clue-card-top">
        <span className="cn-clue-giver [overflow-wrap:anywhere]">
          {rec.team === 'red' ? <RedSealIcon size={13} /> : <BlueSealIcon size={13} />}
          <span className="pg-log-name">{giverName}</span>
          <span className="cn-clue-turn">第 {rec.turn} 轮</span>
        </span>
        {live ? (
          <span className="cn-clue-status" data-live="true">猜词中</span>
        ) : (
          <span className="cn-clue-status" data-good={hits > 0 || undefined}>
            猜中 {hits}/{target}
          </span>
        )}
      </div>
      <div className="cn-clue-card-word">
        <span className="cn-clue-card-text">{rec.word}</span>
        <span className="cn-clue-card-num">{target}</span>
      </div>
      {rec.guesses.length > 0 && (
        <div className="cn-guess-chips">
          {rec.guesses.map((g, idx) => {
            const hit = g.role === rec.team;
            return (
              <span key={idx} className="cn-guess-chip" data-role={g.role} data-hit={hit || undefined}>
                {g.word}
                {hit ? (
                  <Check className="h-3 w-3" strokeWidth={3} />
                ) : (
                  <span className="cn-guess-tag">{GUESS_LABEL[g.role]}</span>
                )}
              </span>
            );
          })}
        </div>
      )}
      {ending && (
        <p className="cn-clue-ending" data-tone={ending.tone}>
          {ending.text}
        </p>
      )}
    </article>
  );
}
