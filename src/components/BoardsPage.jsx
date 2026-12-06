import { useStore } from '../lib/store';
import { TEMPLATES, groupByCol, parseBoard } from '../lib/board';
import { hrefFor } from '../lib/route';
import Icon from './Icon';

export default function BoardsPage({ boards, items }) {
  const create = useStore((s) => s.createBoard);
  const make = (t) => {
    const id = create(t.name, t.cols);
    location.hash = hrefFor('board', id);
  };

  return (
    <>
      <h1 className="mb-1 font-display text-3xl font-semibold">Board</h1>
      <p className="mb-6 max-w-xl text-muted">
        Susun apa saja jadi kolom: ide konten, proyek, daftar bacaan, rencana belanja. Kartunya bisa link, catatan, atau tugas dari simpananmu.
      </p>

      {boards.length > 0 && (
        <ul className="mb-10 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {boards.map((b) => {
            const cols = parseBoard(b);
            const g = groupByCol(items, b.id, cols);
            const total = Object.values(g).reduce((n, l) => n + l.length, 0);
            return (
              <li key={b.id}>
                <a href={hrefFor('board', b.id)} className="flex h-full flex-col gap-3 rounded-[14px] border border-line bg-surface p-4 hover:border-ink">
                  <div className="flex items-center gap-2">
                    <Icon name="board" className="text-muted" />
                    <h2 className="min-w-0 flex-1 truncate font-display text-lg font-semibold">{b.title}</h2>
                    <span className="text-sm text-muted">{total} kartu</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {cols.map((c) => (
                      <span key={c.id} className="rounded-full border border-line bg-sunk px-2.5 py-0.5 text-xs">
                        {c.name} <span className="text-muted">{g[c.id].length}</span>
                      </span>
                    ))}
                  </div>
                </a>
              </li>
            );
          })}
        </ul>
      )}

      <h2 className="mb-3 font-display text-xl font-semibold">{boards.length ? 'Buat board baru' : 'Mulai dengan template'}</h2>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {TEMPLATES.map((t) => (
          <li key={t.key}>
            <button type="button" onClick={() => make(t)} className="flex h-full w-full flex-col gap-2 rounded-[14px] border border-dashed border-muted p-4 text-left hover:border-ink hover:bg-surface">
              <span className="font-display text-base font-semibold">{t.name}</span>
              <span className="text-sm text-muted">{t.note}</span>
              <span className="mt-auto text-xs text-muted">{t.cols.join(', ')}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
