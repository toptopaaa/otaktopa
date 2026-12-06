import { useMemo, useState } from 'react';
import { ItemGrid, ItemList } from './ItemViews';
import { IconButton } from './ui';
import { useStore } from '../lib/store';

const TYPES = [
  ['all', 'Semua'],
  ['link', 'Link'],
  ['note', 'Catatan'],
  ['task', 'Tugas'],
];

function Header({ title, count, layout, setLayout, filter, setFilter }) {
  return (
    <div className="mb-5 flex flex-wrap items-center gap-3">
      <h1 className="font-display text-3xl font-semibold">
        {title}
        <span className="ml-3 text-lg font-normal text-muted">{count}</span>
      </h1>
      <div className="ml-auto flex items-center gap-2">
        {filter && (
          <div role="group" aria-label="Filter jenis" className="flex rounded-[10px] border border-line bg-surface p-0.5">
            {TYPES.map(([k, l]) => (
              <button
                key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}
                className={`rounded-[8px] px-3 py-1 text-sm ${filter === k ? 'hl-solid font-semibold' : ''}`}
              >
                {l}
              </button>
            ))}
          </div>
        )}
        <div className="flex">
          <IconButton icon="grid" label="Tampilan kartu" active={layout === 'grid'} onClick={() => setLayout('grid')} />
          <IconButton icon="list" label="Tampilan daftar" active={layout === 'list'} onClick={() => setLayout('list')} />
        </div>
      </div>
    </div>
  );
}

function Empty({ children }) {
  return <p className="rounded-[14px] border border-dashed border-muted px-6 py-10 text-center text-muted">{children}</p>;
}

/** Dipakai untuk: Semua, Tag, Arsip. */
export function ListView({ title, items, empty, withFilter = true }) {
  const layout = useStore((s) => s.layout);
  const setLayout = useStore((s) => s.setLayout);
  const [filter, setFilter] = useState('all');
  const shown = useMemo(
    () => items.filter((i) => filter === 'all' || i.type === filter).sort((a, b) => (b.pinned - a.pinned) || b.created - a.created),
    [items, filter]
  );
  return (
    <>
      <Header title={title} count={shown.length} layout={layout} setLayout={setLayout} filter={withFilter ? filter : null} setFilter={setFilter} />
      {shown.length ? <ItemGrid items={shown} layout={layout} /> : <Empty>{empty}</Empty>}
    </>
  );
}

export function TasksView({ items }) {
  const layout = useStore((s) => s.layout);
  const setLayout = useStore((s) => s.setLayout);
  const open = items.filter((i) => !i.done).sort((a, b) => b.created - a.created);
  const done = items.filter((i) => i.done).sort((a, b) => b.updated - a.updated);
  return (
    <>
      <Header title="Tugas" count={open.length} layout={layout} setLayout={setLayout} />
      {open.length ? <ItemGrid items={open} layout={layout} cols="sm:grid-cols-2 xl:grid-cols-3" /> : <Empty>Tidak ada tugas yang belum selesai. Awali teks dengan t: di kolom simpan untuk membuat tugas.</Empty>}
      {done.length > 0 && (
        <details className="mt-8">
          <summary className="mb-3 w-fit font-display text-lg font-semibold">Selesai ({done.length})</summary>
          <ItemList items={done} />
        </details>
      )}
    </>
  );
}
