import { Fragment, useId, useState } from 'react';
import { ArrowLeft, ArrowRight, Backpack, Check, ChevronRight, Clock3, CloudFog, Eye, Package, Pin, Scale, Wind } from 'lucide-react';
import type { GalleryBoard, PilgrimBoard, SkyliftBoard } from '@partygame/shared';
import { Sheet } from '../club/Sheet';
import { Table } from './Table';
import { TraitFace, TraitIcon } from './GalleryTraits';
import { storyText } from './StoryText';
import { Choices, Copy, namedGroup, Pawn, Pips, Tile, Tiles, type TableProps } from './common';

function Lantern({ color }: { color: string }) {
  return (
    <svg className="tale-lantern" viewBox="0 0 52 48" fill="none" aria-hidden>
      <path stroke="#774321" strokeWidth="1.6" d="m16 22 4 16m16-16-4 16" />
      <ellipse cx="26" cy="16" rx="17" ry="13.8" fill={color} stroke="#762c18" />
      <ellipse cx="26" cy="16" rx="10" ry="13.8" fill="#fff" fillOpacity=".13" stroke="#ffde8e" />
      <path d="M26 3v27M10 16h32" stroke="#ffdc81" />
      <path d="M20 2h12M20 30h12" stroke="#814720" strokeWidth="3" />
      <path fill="#fde295" d="m26 9 5 7-5 7-5-7z" />
      <path d="M4 33Q27 43 48 32L38 45H15Z" fill="#98432a" stroke="#59270f" strokeWidth="1.6" />
      <path d="M8 36q18 8 36 0" stroke="#ffd38a" strokeWidth="2.8" />
    </svg>
  );
}
export function Skylift({ v, c }: TableProps<SkyliftBoard>) {
  const b = v.body, p = b.mine;
  const g = namedGroup(v, c, b.lanes[b.wind].name);
  return (
    <Table v={v} c={c} verb="登船" tip="选一项船上的行动"
      board={<>
        <Tiles>
          {p && <Tile label="身份" lock tone={p.shade ? 'danger' : undefined}>{p.shade ? '雾灵' : '引灯人'}</Tile>}
          {p && !p.shade && <Tile label="雾痕" tone="blue"><Pips n={p.mist} max={3} /></Tile>}
          {p && <Tile label="放焰" tone="rust">{p.boost ? '可用' : <span className="tale-none">已用</span>}</Tile>}
          <Tile label="抵岸" tone="amber"><Pips n={b.seals} max={2} /></Tile>
        </Tiles>
        <div className="tale-fleet">
          {b.lanes.map((boat, l) => {
            const docked = boat.travel >= b.goal;
            const selected = g.name === boat.name;
            return (
              <button className="tale-boat" data-boat={l} key={boat.name} disabled={!v.choices.length || docked}
                data-coach-reason={docked ? '这艘船已送达灯种，换一艘船接力。' : undefined}
                aria-pressed={selected} onClick={() => c.group([boat.name])}>
                <span className="tale-lane-name"><b>{boat.name}</b>
                  {!docked && b.wind === l && <small className="wind"><Wind size={12} />借风</small>}
                  {!docked && b.fog === l && <small className="fog"><CloudFog size={12} />雾区</small>}
                </span>
                <span className="tale-lane">
                  <span className="tale-line">
                    <i style={{ left: boat.travel * 100 / b.goal + '%' }}><Lantern color={['#de4d28', '#13847b', '#d1841d'][l]} /></i>
                  </span>
                  <span className="tale-riders">{boat.riders.length ? boat.riders.map((i) => <Pawn v={v} i={i} key={i} />) : null}</span>
                </span>
                <span className="tale-distance">{docked ? <b>到岸</b> : <><b>{boat.travel}</b>/{b.goal}</>}{!!boat.last && <small>+{boat.last}</small>}</span>
              </button>
            );
          })}
        </div>
        {p?.watch && <div className="tale-note">{storyText(v.id, p.watch)}</div>}
      </>}
      actions={<Choices id={v.id} choices={g.choices} c={c} columns={Math.min(4, g.choices.length)} compact />}
    />
  );
}

type Piece = GalleryBoard['pictures'][number];
/**
 * A framed painting that still shows all five traits at a glance: frame metal, silk or paper ground,
 * pigment colour, motif and seal. The wash and the hanging cord only make it read as a painting.
 */
function Miniature({ p }: { p: Piece }) {
  const [color, print, paper, seal, frame] = p.traits;
  const id = useId().replace(/:/g, '');
  const ink = color === '朱砂' ? '#b74730' : '#1b6e88';
  const [rim, edge] = frame === '银框' ? ['#8c9ea6', '#c9d6db'] : ['#7a472f', '#b47b4f'];
  return (
    <svg className="tale-mini" viewBox="0 0 65 78" aria-hidden>
      <defs>
        <linearGradient id={id + 'g'} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={paper === '绢本' ? '#f6d898' : '#fffaf0'} />
          <stop offset="1" stopColor={paper === '绢本' ? '#e9bf74' : '#f3e7cf'} />
        </linearGradient>
      </defs>
      <path d="M20 6 32.5 0 45 6" fill="none" stroke="#6b5440" strokeWidth="1.2" />
      <rect x="1" y="5" width="63" height="72" rx="4" fill={rim} />
      <rect x="2.5" y="6.5" width="60" height="69" rx="3" fill="none" stroke={edge} strokeWidth="1.4" />
      <rect x="6" y="10" width="53" height="62" rx="1.5" fill={`url(#${id}g)`} stroke="#00000022" strokeWidth=".8" />
      <path d="M6 58q12-9 22-4t31-6v24H6Z" fill={ink} opacity=".13" />
      <g fill="none" stroke={ink} strokeWidth="3.5" strokeLinecap="round" transform="translate(0 4)">
        {print === '流云' ? <path d="M10 49h27q16-2 13-13T36 28Q33 12 21 18T22 35q10 0 6-10M14 56h27m-15-15h11q7 0 5-6" /> :
        <><path d="M14 60q24-15 25-40M27 48l-5-17m13 6 13-4" />
          <circle cx="38" cy="20" r="7" /><circle cx="21" cy="30" r="6" /><circle cx="48" cy="32" r="5" /></>}
      </g>
      <path fill="#b34828" transform="translate(0 4)" d={seal === '月印' ? 'M50 53a6 6 0 1 0 4 9q-8 1-4-9' : 'm48 51 2 5 6 1-5 3 1 6-4-4-5 3 2-5-5-4 6-1z'} />
    </svg>
  );
}
/** A painting on the wall: the picture, its title and five trait prints. The words appear once it is picked. */
function Hanging({ p, v, preview }: { p: Piece; v: TableProps<GalleryBoard>['v']; preview?: string }) {
  const seen = v.body.recent.filter((a) => a === p.id).length;
  return (
    <>
      <span className="tale-canvas">
        <Miniature p={p} />
        <Pawn v={v} i={p.owner} />
        {!!seen && <em aria-label={'上轮 ' + seen + ' 人查过'}><Eye size={11} />{seen}</em>}
      </span>
      <b>{p.title}</b>
      <span className="tale-prints">
        {p.traits.map((trait) => <span key={trait} className={trait === preview ? 'is-match' : ''}><TraitIcon word={trait} /></span>)}
      </span>
    </>
  );
}
/** The same painting up close, with every trait in words. */
function Work({ p, v, preview }: { p: Piece; v: TableProps<GalleryBoard>['v']; preview?: string }) {
  return (
    <>
      <Miniature p={p} />
      <span>
        <b><i className="tale-owner">{v.players[p.owner].nickname}</i><span className="pg-kw">{p.title}</span></b>
        <small className="tale-traits">
          {p.traits.map((trait, i) => (
            <Fragment key={trait}>
              {i === 2 && <br />}
              <span className={trait === preview ? 'is-match' : ''}>{storyText('gallery', trait)}</span>
            </Fragment>
          ))}
        </small>
      </span>
    </>
  );
}
export function Gallery({ v, c }: TableProps<GalleryBoard>) {
  const b = v.body;
  const [all, setAll] = useState(false);
  const [index, setIndex] = useState(0);
  const [compare, setCompare] = useState(false);
  const [pins, setPins] = useState<number[]>([]);
  const [zoom, setZoom] = useState<number | null>(null);
  const keeper = b.role === '修复师', fade = v.phase === 'fade', vote = v.phase === 'vote';
  const hidden = b.pictures.find((p) => p.id === b.secret);
  // The same numeric key can be a field or a painting. Only the keeper gets field choices.
  const revealing = keeper && v.phase === 'scan' && hidden && v.choices.length > 0;
  const preview = revealing && v.choices.some((a) => a.key === c.key) ? hidden.traits[Number(c.key)] : undefined;
  const valid = b.pictures.filter((p) => all || p.fits);
  const subset = fade && b.role === '取色人' ? valid.filter((p) => p.owner === v.me) : valid;
  // Two rows of three hold a table of four; larger tables turn the page.
  const per = 6;
  const pages = Math.ceil(subset.length / per), page = Math.min(index, pages - 1);
  const focus = b.pictures.find((p) => p.id === zoom);
  const picking = !keeper && !!v.choices.length;
  return (
    <Table v={v} c={c} verb={preview ? '公开「' + preview + '」' : vote ? '指认' : fade ? '藏色' : keeper ? '显影' : b.role === '取色人' ? '泼墨' : '送检'}
      tip={keeper ? '选一项特征公开' : fade ? '选一幅自己的画' : '选一幅画'}
      board={<>
        {b.role && <Tiles>
          <Tile label="身份" lock tone={b.role === '取色人' ? 'danger' : undefined}>{b.role}</Tile>
          {hidden && <Tile label="藏色画" lock tone="amber"><Pawn v={v} i={hidden.owner} />{hidden.title}</Tile>}
          {b.checks.map((check, i) => <Tile key={i} label={b.pictures.find((p) => p.id === check.id)?.title} lock tone="blue">
            {check.match === null ? '泼墨' : <><b>{check.match}</b>/5</>}</Tile>)}
        </Tiles>}
        {(b.clues.length > 0 || pins.length > 0 || pages > 1) && <div className="tale-museum-bar">
          {b.clues.length > 0 && <>
            <div className="tale-clues">{b.clues.map((x) => <b key={x.field}>{storyText(v.id, x.label.split(' · ')[1])}</b>)}</div>
            <button className="tale-link" aria-pressed={all} onClick={() => { setAll(!all); setIndex(0); }}>
              <Eye size={14} />{all ? '全部' : '相符'} {subset.length}
            </button>
          </>}
          {pins.length > 0 && <button className="tale-link" onClick={() => setCompare(true)} aria-label={'并排对比，已钉 ' + pins.length + ' 幅'}><Scale size={14} />对比 {pins.length}/2</button>}
          {pages > 1 && <div className="tale-pager">
            <button className="tale-link" disabled={!page} aria-label="上一组画" onClick={() => setIndex(page - 1)}><ArrowLeft size={15} /></button>
            <b>{page + 1}/{pages}</b>
            <button className="tale-link" disabled={page === pages - 1} aria-label="下一组画" onClick={() => setIndex(page + 1)}><ArrowRight size={15} /></button>
          </div>}
        </div>}
        <div className="tale-museum">
          {subset.slice(page * per, page * per + per).map((p) => {
            const canPick = picking && v.choices.some((a) => a.key === String(p.id));
            return (
              <div key={p.id} className="tale-portrait">
                <button aria-pressed={canPick ? c.key === String(p.id) : undefined} type="button" className={'tale-piece' + (!p.fits ? ' ruled-out' : '')}
                  data-choice={canPick ? p.id : undefined} onClick={() => canPick ? c.pick(String(p.id)) : setZoom(p.id)}>
                  <Hanging p={p} v={v} preview={p.fits ? preview : undefined} />
                </button>
                <button className="tale-pin" aria-pressed={pins.includes(p.id)} aria-label={'对照' + p.title}
                  onClick={() => setPins(pins.includes(p.id) ? pins.filter((id) => id !== p.id) : [...pins.slice(-1), p.id])}><Pin size={13} /></button>
              </div>
            );
          })}
        </div>
        {(compare || focus) && <Sheet title={focus ? focus.title : '展品对照'} onClose={() => { setCompare(false); setZoom(null); }}>
          <div className="tale-notebook">
            {!focus && pins.length === 0 && <p>点展品右上角的图钉，选出想对照的两幅画。再点一次取消。</p>}
            {(focus ? [focus] : b.pictures.filter((x) => pins.includes(x.id))).map((p) => (
              <section key={p.id}>
                <b>{v.players[p.owner].nickname}</b>
                <div className="tale-preview"><Work p={p} v={v} preview={p.fits ? preview : undefined} /></div>
                <p>{!p.fits ? '这幅画与显影结果不符。' : p.owner === v.me && b.role === '鉴藏家' ? '这是你的藏画，无需私检。' : '符合当前公开的特征。'}</p>
              </section>
            ))}
          </div>
        </Sheet>}
      </>}
      actions={revealing && <div className="tale-trait-hand" role="group" aria-label="选择要公开的一项特征">
        {v.choices.map((a) => {
          const field = Number(a.key);
          const selected = c.key === a.key;
          return (
            <button type="button" key={a.key} className="tale-trait-card" data-choice={a.key}
              aria-label={a.label} aria-pressed={selected} onClick={() => c.pick(a.key)}>
              <TraitFace field={field} word={hidden.traits[field]} />
              {selected && <Check aria-hidden className="tale-trait-check" size={15} strokeWidth={3} />}
            </button>
          );
        })}
      </div>}
    />
  );
}

export function Pilgrim({ v, c }: TableProps<PilgrimBoard>) {
  const b = v.body;
  return (
    <Table v={v} c={c} verb={v.players.length > 1 ? '投票' : '出发'} tip="选一条路"
      board={<>
        <Tiles>
          <Tile label="口粮" icon={<Backpack size={12} />} tone={b.supplies > 1 ? 'amber' : 'danger'}><b>{b.supplies}</b>份</Tile>
          <Tile label="天亮前" icon={<Clock3 size={12} />} tone="blue" bar={b.hours / 13}><b>{b.hours}</b>/13 时</Tile>
          <Tile label="行囊" icon={<Package size={12} />} tone="pine" onClick={() => c.open('journal')}><b>{b.items.length}</b>件<ChevronRight size={13} /></Tile>
        </Tiles>
        <Copy>{v.excerpt}</Copy>
        {!!b.locked.length && <details className="tale-details"><summary>还有 {b.locked.length} 条路未解锁</summary>
          {b.locked.map((r) => <p key={r}>{storyText(v.id, r)}</p>)}</details>}
      </>}
      actions={<Choices id={v.id} c={c} choices={v.choices} full columns={1} />}
    />
  );
}
