import { useEffect, useMemo, useRef, useState } from 'react';
import Fuse from 'fuse.js';
import { useStore } from '../lib/store';
import { highlight, hostOf } from '../lib/util';
import { hrefFor } from '../lib/route';
import Icon from './Icon';
import { Favicon, useDialog } from './ui';

const NAV = [
  { label: 'Buka Dashboard', href: hrefFor('dashboard'), icon: 'home' },
  { label: 'Buka Semua item', href: hrefFor('all'), icon: 'library' },
  { label: 'Buka Tugas', href: hrefFor('tasks'), icon: 'tasks' },
  { label: 'Buka Board', href: hrefFor('boards'), icon: 'board' },
  { label: 'Buka Arsip', href: hrefFor('archive'), icon: 'archive' },
];

function Hl({ text, q }) {
  return highlight(text, q).map((p, i) => (typeof p === 'string' ? p : <mark key={i}>{p.mark}</mark>));
}

export default function CommandPalette() {
  const items = useStore((s) => s.items);
  const open = useStore((s) => s.openItem);
  const setPalette = useStore((s) => s.setPalette);
  const setSettings = useStore((s) => s.setSettings);
  const add = useStore((s) => s.addFromText);
  const toast = useStore((s) => s.showToast);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const close = () => setPalette(false);
  useDialog(close, inputRef);

  const live = useMemo(() => items.filter((i) => !i.deleted && i.type !== 'board'), [items]);
  const boards = useMemo(() => items.filter((i) => !i.deleted && i.type === 'board'), [items]);
  const fuse = useMemo(
    () => new Fuse(live, {
      keys: [{ name: 'title', weight: 3 }, { name: 'tags', weight: 2 }, { name: 'desc', weight: 1 }, { name: 'site', weight: 1 }, { name: 'content', weight: 1 }, { name: 'url', weight: 0.5 }],
      threshold: 0.35, ignoreLocation: true, minMatchCharLength: 2,
    }),
    [live]
  );

  const options = useMemo(() => {
    const query = q.trim();
    const found = query
      ? fuse.search(query, { limit: 20 }).map((r) => r.item)
      : [...live].sort((a, b) => b.updated - a.updated).slice(0, 8);
    const opts = found.map((item) => ({ kind: 'item', item }));
    const t = query.toLowerCase();
    boards.filter((b) => !t || b.title.toLowerCase().includes(t)).forEach((b) => opts.push({ kind: 'nav', label: `Buka board ${b.title}`, href: hrefFor('board', b.id), icon: 'board' }));
    if (query) opts.push({ kind: 'add', text: query });
    else {
      NAV.forEach((n) => opts.push({ kind: 'nav', ...n }));
      opts.push({ kind: 'settings', label: 'Buka Pengaturan', icon: 'sliders' });
    }
    return opts;
  }, [q, fuse, live, boards]);

  useEffect(() => setActive(0), [q]);
  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const run = (o) => {
    if (!o) return;
    if (o.kind === 'item') { close(); open(o.item.id); }
    else if (o.kind === 'add') { const c = add(o.text); close(); if (c.length) toast('Tersimpan'); }
    else if (o.kind === 'nav') { close(); location.hash = o.href; }
    else if (o.kind === 'settings') { close(); setSettings(true); }
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, options.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); run(options[active]); }
  };

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Pencarian">
      <div className="absolute inset-0 bg-ink/45" onClick={close} />
      <div className="pop-in absolute left-1/2 top-[8vh] flex max-h-[80vh] w-[min(40rem,calc(100vw-1.5rem))] -translate-x-1/2 flex-col overflow-hidden rounded-[16px] border border-line bg-surface shadow-2xl">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Icon name="search" className="text-muted" />
          <input
            ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKeyDown}
            role="combobox" aria-expanded="true" aria-controls="palette-list" aria-activedescendant={`opt-${active}`} aria-label="Cari item"
            placeholder="Cari judul, tag, isi catatan, atau domain" autoComplete="off"
            className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-muted"
          />
          <button type="button" onClick={close} className="rounded-[8px] border border-line px-2 py-1 text-xs text-muted">Esc</button>
        </div>
        <ul id="palette-list" role="listbox" ref={listRef} className="overflow-y-auto p-2">
          {options.map((o, i) => (
            <li
              key={i} id={`opt-${i}`} role="option" aria-selected={i === active}
              onMouseMove={() => setActive(i)} onClick={() => run(o)}
              className={`flex cursor-pointer items-center gap-3 rounded-[10px] px-3 py-2 ${i === active ? 'bg-sunk' : ''}`}
            >
              {o.kind === 'item' ? (
                <>
                  {o.item.type === 'link' ? <Favicon item={o.item} size={20} /> : <Icon name={o.item.type === 'task' ? 'tasks' : 'note'} size={20} className="text-muted" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium"><Hl text={o.item.title || o.item.url} q={q.trim()} /></p>
                    <p className="truncate text-xs text-muted">
                      {o.item.type === 'link' ? o.item.site || hostOf(o.item.url) : o.item.content.split('\n')[0]}
                      {o.item.tags.length ? `  ${o.item.tags.map((t) => '#' + t).join(' ')}` : ''}
                    </p>
                  </div>
                </>
              ) : o.kind === 'add' ? (
                <>
                  <Icon name="plus" size={20} />
                  <p className="min-w-0 flex-1 truncate">Simpan &ldquo;{o.text}&rdquo; sebagai item baru</p>
                </>
              ) : (
                <>
                  <Icon name={o.icon} size={20} className="text-muted" />
                  <p>{o.label}</p>
                </>
              )}
            </li>
          ))}
        </ul>
        <p className="border-t border-line px-4 py-2 text-xs text-muted">Panah atas dan bawah untuk memilih, Enter untuk membuka.</p>
      </div>
    </div>
  );
}
