import { useEffect, useState, type ReactNode } from 'react';
import { BookOpen, Check, FileSearch, RotateCcw, X } from 'lucide-react';
import {
  ARCHIVE_FIELDS, ARCHIVE_FILES, ARCHIVE_OPTIONS, agrees, caseName, countMatches, testimony,
  type ArchiveBoard, type Dossier,
} from '@partygame/shared';
import { Sheet } from '../club/Sheet';
import { Choices, namedGroup, Segments, Tile, Tiles, type TableProps } from './common';
import { Table } from './Table';
import { storyText } from './StoryText';

function Evidence({ file, theory, aside }: { file: Dossier; theory?: number[]; aside?: ReactNode }) {
  return (
    <section className="tale-evidence">
      <header><b>卷 {file.id} · {ARCHIVE_FILES[file.id]}</b>{aside}</header>
      {file.details.map((clue, i) => {
        const yes = theory && agrees(clue, theory);
        return (
          <p key={i}>
            {theory && <strong className={yes ? 'agree' : 'conflict'}>{yes ? '相符' : '矛盾'}</strong>}
            {storyText('archive', testimony(clue))}
          </p>
        );
      })}
    </section>
  );
}
type Notes = { guess: number[]; marked: string[] };
const empty = (): Notes => ({ guess: [-1, -1, -1], marked: [] });
export function Archive({ v, c }: TableProps<ArchiveBoard>) {
  const b = v.body, inHand = b.files, last = v.round === b.limit;
  const [notesOpen, setNotesOpen] = useState(false);
  const [crossOut, setCrossOut] = useState(false);
  const saveKey = 'party-case:' + b.caseId + ':' + v.me;
  const [notes, setNotes] = useState<Notes>(() => {
    try {
      const data = JSON.parse(sessionStorage.getItem(saveKey) || 'null');
      if (Array.isArray(data?.guess) && data.guess.length === 3 && Array.isArray(data.marked)) return data;
    } catch { /* Private browsing may disable storage. */ }
    return empty();
  });
  useEffect(() => {
    try { sessionStorage.setItem(saveKey, JSON.stringify(notes)); } catch { /* Keep the live notebook. */ }
  }, [notes, saveKey]);
  const guess = notes.guess, full = guess.every((x) => x >= 0);
  const key = 'solve:' + guess.join(':');
  const canAccuse = v.choices.some((o) => o.key === key);
  const g = namedGroup(v, c);
  const accusation = g.name === '结案';
  const candidate = c.key.startsWith('solve:') ? c.key.split(':').slice(1).map(Number) : [-1, -1, -1];
  const repeated = full && b.past.some((p) => countMatches(p.answer, guess) === 3);
  const inconsistent = full && (inHand.some((d) => d.details.some((t) => !agrees(t, guess)))
    || b.past.some((p) => countMatches(p.answer, guess) !== p.hits));
  const mark = (j: number, k: number) => {
    const id = j + '-' + k, crossed = notes.marked.includes(id);
    const marked = notes.marked.filter((m) => m !== id);
    if (crossOut && !crossed) marked.push(id);
    const next = guess.slice();
    if (!crossOut) next[j] = guess[j] === k ? -1 : k;
    else if (guess[j] === k) next[j] = -1;
    setNotes({ guess: next, marked });
  };
  const notebook = (
    <button className="tale-link" onClick={() => setNotesOpen(true)}><BookOpen size={14} />推理本 {inHand.length}/7</button>
  );
  return (
    <Table v={v} c={c} verb={accusation ? '结案' : g.name === '交换' ? '交换' : '调阅'}
      tip={accusation ? '先在推理本填满三项' : g.name === '交换' ? '选一位桌友' : '选一份档案'}
      board={<>
        <Evidence file={inHand.at(-1)!} theory={full ? guess : undefined} aside={notebook} />
        <Tiles>
          {ARCHIVE_FIELDS.map((f, j) => {
            const name = ARCHIVE_OPTIONS[j][accusation && candidate[j] >= 0 ? candidate[j] : guess[j]];
            return <Tile key={f} label={f} tone={(['rust', 'pine', 'blue'] as const)[j]} onClick={() => setNotesOpen(true)}>
              {name ?? <span className="tale-none" aria-label="待推断">？</span>}</Tile>;
          })}
        </Tiles>
        {b.report && <div className="tale-note">{storyText(v.id, b.report)}</div>}
        {notesOpen && <Sheet title="推理本 · 本机私记" onClose={() => setNotesOpen(false)}>
          <div className="tale-notebook">
            <div className="tale-notations">
              <div className="tale-notation-tools">
                <button onClick={() => setCrossOut(false)} aria-pressed={!crossOut}><Check size={15} />试填</button>
                <button onClick={() => setCrossOut(true)} aria-pressed={crossOut}><X size={15} />排除</button>
                <button onClick={() => setNotes(empty())}><RotateCcw size={14} />清空</button>
              </div>
              {ARCHIVE_OPTIONS.map((row, j) => (
                <div className="tale-index" key={j}>
                  <b>{ARCHIVE_FIELDS[j]}</b>
                  {row.map((name, k) => (
                    <button key={name} onClick={() => mark(j, k)} className={notes.marked.includes(j + '-' + k) ? 'crossed' : ''}
                      aria-pressed={guess[j] === k}>{name}</button>
                  ))}
                </div>
              ))}
              <div className="tale-logic">
                <span>{!full ? '每行试填一项，可逐条对照。' : repeated ? '之前已指认过，请更换组合。' : inconsistent ? '与证词或指认记录冲突，请复核。' : '符合已知线索，仍可能有其他解。'}</span>
                {canAccuse && <button onClick={() => { c.pick(key); setNotesOpen(false); }}>带回桌面</button>}
              </div>
            </div>
            <p>{storyText(v.id, '按「排除」后可划去不可能的项，再点恢复。试填只做比对，第二轮起可带回桌面提交。')}</p>
            {!!b.past.length && <section><b>我的指认记录</b>
              {b.past.map((a, i) => <p key={i}>{storyText(v.id, caseName(a.answer))} · 对 {a.hits} 项
                {full && (countMatches(a.answer, guess) === a.hits ? ' · 相符' : ' · 矛盾')}</p>)}
            </section>}
            {inHand.slice().reverse().map((f) => <Evidence key={f.id} file={f} theory={full ? guess : undefined} />)}
          </div>
        </Sheet>}
      </>}
      actions={<>
        {g.labels.length > 1 && <Segments labels={g.labels} selected={g.name} change={(name) => {
          if (name === '结案' && canAccuse) c.pick(key); else c.group([name]);
        }} />}
        {accusation ? <>
          <button className="tale-accuse" onClick={() => setNotesOpen(true)}><FileSearch size={19} />
            {c.key ? '重新核对 · ' + caseName(candidate) : '打开推理本填写答案'}</button>
          <p className="tale-note">提交后不能更改。{last ? '三项全对才能找回乐谱。' : '若猜错，下一轮只能调档。'}</p>
        </> : g.name === '交换' ? <Choices id={v.id} choices={g.choices} c={c} columns={3} compact /> :
        <div className="tale-choices tale-files">{g.choices.map((o) => {
          const id = Number(o.key.split(':')[1]), d = b.outlines[id];
          return (
            <button key={o.key} className="tale-option" type="button" onClick={() => c.pick(o.key)} aria-pressed={c.key === o.key} data-choice={o.key}>
              <b>{d ? id + ' · ' : ''}{o.label}</b>
              <span>{storyText(v.id, d ? d.fields.map((j) => ARCHIVE_FIELDS[j]).join(' ') + ' ×' + d.size : o.hint)}</span>
            </button>
          );
        })}</div>}
      </>}
    />
  );
}
