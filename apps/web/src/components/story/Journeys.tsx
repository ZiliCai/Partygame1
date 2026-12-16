import { Fragment, useState } from 'react';
import { ArrowLeft, ArrowRight, Backpack, Check, ChevronRight, Clock3, CloudFog, Eye, Pin, Scale, Wind } from 'lucide-react';
import type { GalleryBoard, PilgrimBoard, SkyliftBoard } from '@partygame/shared';
import { Sheet } from '../club/Sheet';
import { Table } from './Table';
import { TraitFace } from './GalleryTraits';
import { storyText } from './StoryText';
import { Choices, Copy, DecisionTitle, namedGroup, Pawn, Secret, type TableProps } from './common';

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
    <Table v={v} c={c} verb="登船" tip={'已选' + (g.name ?? '') + '号。再选一项船上的行动。'}
      board={<>
        <DecisionTitle tip={'抵岸 ' + b.seals + '/2 · 目标 ' + b.goal + ' 里'}>渡口航线</DecisionTitle>
        <div className="tale-fleet">
          {b.lanes.map((boat, l) => {
            const docked = boat.travel >= b.goal;
            const selected = g.name === boat.name;
            return (
              <button className="tale-boat" key={boat.name} disabled={!v.choices.length || docked}
                data-coach-reason={docked ? '这艘船已送达灯种，换一艘船接力。' : undefined}
                aria-pressed={selected} onClick={() => c.group([boat.name])}>
                <span className="tale-lane-name"><b>{boat.name}</b><small>
                  {docked ? '已到岸' : b.fog === l ? <><CloudFog size={13} />雾区</> : b.wind === l ? <><Wind size={13} />借风</> : '平流'}
                </small></span>
                <span className="tale-lane">
                  <span className="tale-line">
                    <i style={{ left: boat.travel * 100 / b.goal + '%' }}><Lantern color={['#de4d28', '#13847b', '#d1841d'][l]} /></i>
                  </span>
                  <span className="tale-riders">{boat.riders.length ? boat.riders.map((i) => <Pawn v={v} i={i} key={i} />) : '空船'}</span>
                </span>
                <span className="tale-distance"><b>{boat.travel}</b> 里<small>上夜 +{boat.last}</small></span>
              </button>
            );
          })}
        </div>
        {p && <Secret title={p.shade ? '雾灵' : '引灯人'} danger={p.shade}>
          {p.shade ? '让两艘船无法同时抵岸' : '雾痕 ' + p.mist + '/3 · ' + (p.boost ? '焰火可用' : '焰火已用')}
        </Secret>}
        {p?.watch && <div className="tale-note">{storyText(v.id, p.watch)}</div>}
      </>}
      actions={<>
        <DecisionTitle tip={b.traitors ? '四人起有雾灵' : '全员合作'}>{g.name}号 · 选行动</DecisionTitle>
        <Choices id={v.id} choices={g.choices} c={c} columns={g.choices.length > 3 ? 2 : 3} compact />
      </>}
    />
  );
}

type Piece = GalleryBoard['pictures'][number];
function Miniature({ p }: { p: Piece }) {
  const [color, print, paper, seal, frame] = p.traits;
  return (
    <svg className="tale-mini" viewBox="0 0 65 74" aria-hidden>
      <rect x="1" y="1" width="63" height="72" rx="4" fill={frame === '银框' ? '#84969e' : '#814e35'} />
      <rect x="5" y="5" width="55" height="64" rx="2" fill={paper === '绢本' ? '#f2cd86' : '#fef4de'} stroke="#f8dfae" strokeWidth="2" />
      <g fill="none" stroke={color === '朱砂' ? '#b74730' : '#1b6e88'} strokeWidth="3.5" strokeLinecap="round">
        {print === '流云' ? <path d="M10 49h27q16-2 13-13T36 28Q33 12 21 18T22 35q10 0 6-10M14 56h27m-15-15h11q7 0 5-6" /> :
        <><path d="M14 60q24-15 25-40M27 48l-5-17m13 6 13-4" />
          <circle cx="38" cy="20" r="7" /><circle cx="21" cy="30" r="6" /><circle cx="48" cy="32" r="5" /></>}
      </g>
      <path fill="#b34828" d={seal === '月印' ? 'M50 53a6 6 0 1 0 4 9q-8 1-4-9' : 'm48 51 2 5 6 1-5 3 1 6-4-4-5 3 2-5-5-4 6-1z'} />
    </svg>
  );
}
function Work({ p, v, preview }: { p: Piece; v: TableProps<GalleryBoard>['v']; preview?: string }) {
  return (
    <>
      <Miniature p={p} />
      <span>
        <b>{p.owner + 1}号 · {p.title}</b>
        <small className="tale-traits">
          {p.traits.map((trait, i) => (
            <Fragment key={trait}>
              {i === 2 && <br />}
              <span className={trait === preview ? 'is-match' : ''}>{storyText('gallery', trait)}</span>
            </Fragment>
          ))}
        </small>
        {!!v.body.recent.includes(p.id) && <em>上轮 {v.body.recent.filter((a) => a === p.id).length} 人查过</em>}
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
  const pages = Math.ceil(subset.length / 4), page = Math.min(index, pages - 1);
  const focus = b.pictures.find((p) => p.id === zoom);
  const picking = !keeper && !!v.choices.length;
  const checked = b.checks.map((check) => b.pictures.find((p) => p.id === check.id)?.title + ' ' + (check.match ?? '泼墨') + (check.match === null ? '' : '/5'));
  return (
    <Table v={v} c={c} verb={preview ? '公开「' + preview + '」' : vote ? '指认' : fade ? '藏色' : keeper ? '显影' : b.role === '取色人' ? '泼墨' : '送检'}
      tip={keeper ? '点词卡预览，确认后只公开这一项。' : '点画选择，点右下角的图钉可把两幅画放在一起比较。'}
      board={<>
        {b.role && <Secret title={b.role} danger={b.role === '取色人'}>{hidden ? '藏色画 · ' + (hidden.owner + 1) + '号 ' + hidden.title : '修复师是 ' + (b.keeper + 1) + ' 号'}</Secret>}
        <div className="tale-clues">
          {b.clues.length ? b.clues.map((x) => <b key={x.field}>{storyText(v.id, x.label)}</b>) : <span className="tale-no-clue">等待第一束显影光</span>}
        </div>
        <div className="tale-museum-bar">
          <button className="tale-link" aria-pressed={all} onClick={() => { setAll(!all); setIndex(0); }}>
            <Eye size={14} />{all ? '全部' : '相符'} {subset.length}
          </button>
          <button className="tale-link" onClick={() => setCompare(true)}><Scale size={15} />对照 {pins.length}/2</button>
          {pages > 1 && <div>
            <button className="tale-link" disabled={!page} aria-label="上一组画" onClick={() => setIndex(page - 1)}><ArrowLeft size={15} /></button>
            <b>{page + 1}/{pages}</b>
            <button className="tale-link" disabled={page === pages - 1} aria-label="下一组画" onClick={() => setIndex(page + 1)}><ArrowRight size={15} /></button>
          </div>}
        </div>
        <div className="tale-museum">
          {subset.slice(page * 4, page * 4 + 4).map((p) => {
            const canPick = picking && v.choices.some((a) => a.key === String(p.id));
            return (
              <div key={p.id} className="tale-portrait">
                <button aria-pressed={canPick ? c.key === String(p.id) : undefined} type="button" className={'tale-piece' + (!p.fits ? ' ruled-out' : '')}
                  data-choice={canPick ? p.id : undefined} onClick={() => canPick ? c.pick(String(p.id)) : setZoom(p.id)}>
                  <Work p={p} v={v} preview={p.fits ? preview : undefined} />
                </button>
                <button className="tale-pin" aria-pressed={pins.includes(p.id)} aria-label={'对照' + p.title}
                  onClick={() => setPins(pins.includes(p.id) ? pins.filter((id) => id !== p.id) : [...pins.slice(-1), p.id])}><Pin size={14} /></button>
              </div>
            );
          })}
        </div>
        {!!checked.length && <div className="tale-note">{storyText(v.id, '私检 · ' + checked.join('，'))}</div>}
        {(compare || focus) && <Sheet title={focus ? focus.title : '展品对照'} onClose={() => { setCompare(false); setZoom(null); }}>
          <div className="tale-notebook">
            {!focus && pins.length === 0 && <p>点展品右下角的图钉，选出想对照的两幅画。再点一次取消。</p>}
            {(focus ? [focus] : b.pictures.filter((x) => pins.includes(x.id))).map((p) => (
              <section key={p.id}>
                <b>{p.owner + 1}号 · {v.players[p.owner].nickname}</b>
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
    <Table v={v} c={c} verb={v.players.length > 1 ? '投票' : '出发'}
      board={<>
        <div className="tale-bag">
          <div><Backpack size={16} />口粮 <b>{b.supplies}</b></div>
          <div><Clock3 size={16} /><b>{b.hours}</b>/ 13 小时</div>
          <button className="tale-link" onClick={() => c.open('journal')}>行囊 {b.items.length} <ChevronRight size={14} /></button>
        </div>
        <Copy>{v.excerpt}</Copy>
        {v.players.length > 1 && <div className="tale-note"><Pawn v={v} i={b.lead} /> 本段领队 · {v.players[b.lead].nickname}</div>}
        {!!b.locked.length && <details className="tale-details"><summary>还有 {b.locked.length} 条路未解锁</summary>
          {b.locked.map((r) => <p key={r}>{storyText(v.id, r)}</p>)}</details>}
      </>}
      actions={<Choices id={v.id} c={c} choices={v.choices} full columns={1} />}
    />
  );
}
