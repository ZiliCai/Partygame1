import { useEffect, useState } from 'react';
import { BookHeart, ChevronRight, LockKeyhole, Stamp } from 'lucide-react';
import { endingPaths, STORY_LIBRARY, type StoryId } from '@partygame/shared';
import { Sheet } from '../club/Sheet';
import './album.css';

function readIds(key: string): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(raw) ? raw.filter((id) => typeof id === 'string') : [];
  } catch { return []; }
}

/** Collect only ending IDs on this device, never player names, answers, or room codes. */
export function Album({ id, title }: { id: StoryId; title?: string }) {
  const paths = endingPaths(id);
  const storage = 'pg:story-endings:' + id;
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(true);
  const [found] = useState(() => paths.length ? readIds(storage) : []);
  const current = paths.find((p) => p.title === title)?.key;
  const owns = (key: string) => key === current || found.includes(key);
  const count = paths.filter((p) => owns(p.key)).length;
  useEffect(() => {
    if (!current) return;
    try {
      localStorage.setItem(storage, JSON.stringify([...new Set([...readIds(storage), current])]));
    } catch { setSaved(false); }
  }, [current, storage]);
  if (!paths.length) return null;
  return (
    <>
      <button className="story-album" type="button" aria-label={'结局册 · ' + count + '/' + paths.length} onClick={() => setOpen(true)}>
        <BookHeart size={17} />
        <b>{current && !found.includes(current) ? '新结局' : '结局册'}</b>
        <span aria-hidden>{paths.map((p) => <i key={p.key} data-found={owns(p.key)} data-current={p.key === current} />)}</span>
        <span>{count} / {paths.length}</span><ChevronRight size={16} />
      </button>
      {open && <Sheet title={STORY_LIBRARY[id].listing.name + ' · 结局册'} onClose={() => setOpen(false)}>
        <div className="story-stamps">
          <p>{saved ? '本机已收集 ' + count + ' / ' + paths.length + ' 个结局。' : '浏览器未允许保存，本次结局只在本页展示。'}
            {count === paths.length ? '所有结局都已点亮。' : '点开未解锁的条目，可以查看一条提示。'}</p>
          {paths.map((p, j) => <details key={p.key} data-found={owns(p.key)}>
            <summary>
              {owns(p.key) ? <Stamp size={18} /> : <LockKeyhole size={16} />}
              <small>0{j + 1}</small>
              <b>{owns(p.key) ? p.title : '未解锁'}</b>
              <span>{p.key === current ? '本局' : owns(p.key) ? '回顾' : '提示'}</span>
              <ChevronRight size={15} />
            </summary>
            <p>{p.hint}</p>
          </details>)}
        </div>
      </Sheet>}
    </>
  );
}
