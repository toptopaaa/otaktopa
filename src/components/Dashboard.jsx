import { useMemo } from 'react';
import { ItemCard, ItemGrid, ItemList, ItemRow } from './ItemViews';
import { hrefFor } from '../lib/route';
import { groupByCol, parseBoard } from '../lib/board';
import Icon from './Icon';

function Section({ title, count, more, className = '', children }) {
  return (
    <section className={className} aria-label={title}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="font-display text-xl font-semibold">
          {title}
          {count != null && <span className="ml-2 text-base font-normal text-muted">{count}</span>}
        </h2>
        {more && <a href={more} className="text-sm underline underline-offset-2">Lihat semua</a>}
      </div>
      {children}
    </section>
  );
}

const byNew = (a, b) => b.created - a.created;

export default function Dashboard({ items, boards = [], layout }) {
  const d = useMemo(() => {
    const active = items.filter((i) => !i.archived);
    const tagMap = {};
    active.forEach((i) => i.tags.forEach((t) => (tagMap[t] = (tagMap[t] || 0) + 1)));
    return {
      total: active.length,
      links: active.filter((i) => i.type === 'link').length,
      notes: active.filter((i) => i.type === 'note').length,
      openTasks: active.filter((i) => i.type === 'task' && !i.done).sort(byNew),
      pinned: active.filter((i) => i.pinned).sort((a, b) => b.updated - a.updated),
      inbox: active.filter((i) => !i.tags.length && !i.pinned && i.type !== 'task').sort(byNew),
      recent: active.filter((i) => !i.pinned).sort(byNew).slice(0, 9),
      tags: Object.entries(tagMap).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 14),
    };
  }, [items]);

  if (d.total === 0) {
    return (
      <div className="rounded-[14px] border border-dashed border-muted px-6 py-12 text-center">
        <p className="font-display text-xl font-semibold">Belum ada isi</p>
        <p className="mx-auto mt-2 max-w-md text-muted">
          Tempel link di kolom simpan, dan preview gambarnya muncul otomatis. Ketik teks biasa untuk catatan, atau awali dengan t: untuk tugas.
        </p>
      </div>
    );
  }

  return (
    <>
      <p className="mb-6 text-muted">
        {d.total} item tersimpan: {d.links} link, {d.notes} catatan, {d.openTasks.length} tugas belum selesai.
      </p>
      <div className="flex flex-col gap-8 xl:flex-row xl:items-start">
        <div className="contents xl:flex xl:min-w-0 xl:flex-1 xl:flex-col xl:gap-8">
          {d.pinned.length > 0 && (
            <Section title="Disematkan" count={d.pinned.length} className="max-xl:order-2">
              <ItemGrid items={d.pinned.slice(0, 6)} layout={layout} cols="sm:grid-cols-2" />
            </Section>
          )}
          <Section title="Terbaru" more={hrefFor('all')} className="max-xl:order-4">
            <ItemGrid items={d.recent} layout={layout} cols="sm:grid-cols-2 2xl:grid-cols-3" />
          </Section>
        </div>

        <div className="contents xl:flex xl:w-80 xl:shrink-0 xl:flex-col xl:gap-8">
          <Section title="Kotak masuk" count={d.inbox.length || null} className="max-xl:order-1">
            {d.inbox.length ? (
              <>
                <div className="divide-y divide-line overflow-hidden rounded-[14px] border border-line bg-surface">
                  {d.inbox.slice(0, 7).map((i) => <ItemRow key={i.id} item={i} />)}
                </div>
                <p className="mt-2 text-xs text-muted">Item tanpa tag. Beri tag supaya keluar dari sini.</p>
              </>
            ) : (
              <p className="rounded-[14px] border border-line bg-surface px-4 py-3 text-sm text-muted">Kotak masuk kosong. Semua item sudah punya tag.</p>
            )}
          </Section>

          <Section title="Tugas" count={d.openTasks.length || null} more={hrefFor('tasks')} className="max-xl:order-3">
            {d.openTasks.length ? (
              <div className="divide-y divide-line overflow-hidden rounded-[14px] border border-line bg-surface">
                {d.openTasks.slice(0, 6).map((i) => <ItemRow key={i.id} item={i} />)}
              </div>
            ) : (
              <p className="rounded-[14px] border border-line bg-surface px-4 py-3 text-sm text-muted">Tidak ada tugas. Awali teks dengan t: untuk membuat tugas.</p>
            )}
          </Section>

          {boards.length > 0 && (
            <Section title="Board" more={hrefFor('boards')} className="max-xl:order-5">
              <ul className="divide-y divide-line overflow-hidden rounded-[14px] border border-line bg-surface">
                {boards.slice(0, 6).map((b) => {
                  const cols = parseBoard(b);
                  const g = groupByCol(items, b.id, cols);
                  const n = Object.values(g).reduce((a, l) => a + l.length, 0);
                  return (
                    <li key={b.id}>
                      <a href={hrefFor('board', b.id)} className="flex items-center gap-3 px-3 py-2.5 hover:bg-sunk">
                        <Icon name="board" size={18} className="text-muted" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{b.title}</span>
                          <span className="block truncate text-xs text-muted">{cols.map((c) => `${c.name} ${g[c.id].length}`).join(', ')}</span>
                        </span>
                        <span className="text-xs text-muted">{n}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </Section>
          )}

          {d.tags.length > 0 && (
            <Section title="Tag" className="max-xl:order-6">
              <ul className="flex flex-wrap gap-2">
                {d.tags.map(([t, n]) => (
                  <li key={t}>
                    <a href={hrefFor('tag', t)} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-sm hover:bg-sunk">
                      #{t}
                      <span className="text-xs text-muted">{n}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>
      </div>
    </>
  );
}
