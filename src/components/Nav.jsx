import { hrefFor } from '../lib/route';
import Icon from './Icon';

const MAIN = [
  { name: 'dashboard', label: 'Dashboard', icon: 'home' },
  { name: 'all', label: 'Semua', icon: 'library' },
  { name: 'tasks', label: 'Tugas', icon: 'tasks' },
  { name: 'boards', label: 'Board', icon: 'board' },
  { name: 'archive', label: 'Arsip', icon: 'archive' },
];

function Link({ href, active, children, className = '' }) {
  return (
    <a
      href={href} aria-current={active ? 'page' : undefined}
      className={`flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-[0.95rem] ${active ? 'hl-solid font-semibold' : 'hover:bg-sunk'} ${className}`}
    >
      {children}
    </a>
  );
}

export function Sidebar({ route, counts, tags, boards }) {
  return (
    <aside className="hidden w-52 shrink-0 lg:block">
      <nav aria-label="Navigasi utama" className="sticky top-20 flex flex-col gap-1">
        {MAIN.map((n) => (
          <Link key={n.name} href={hrefFor(n.name)} active={route.name === n.name}>
            <Icon name={n.icon} />
            <span className="flex-1">{n.label}</span>
            {counts[n.name] > 0 && <span className="text-xs opacity-70">{counts[n.name]}</span>}
          </Link>
        ))}
        {boards.length > 0 && (
          <>
            <h2 className="mb-1 mt-6 px-3 font-display text-sm font-semibold text-muted">Board saya</h2>
            <div className="flex max-h-[25vh] flex-col gap-0.5 overflow-y-auto">
              {boards.map((b) => (
                <Link key={b.id} href={hrefFor('board', b.id)} active={route.name === 'board' && route.id === b.id} className="py-1.5 text-sm">
                  <Icon name="board" size={15} />
                  <span className="flex-1 truncate">{b.title}</span>
                </Link>
              ))}
            </div>
          </>
        )}
        <h2 className="mb-1 mt-6 px-3 font-display text-sm font-semibold text-muted">Tag</h2>
        <div className="flex max-h-[45vh] flex-col gap-0.5 overflow-y-auto">
          {tags.length === 0 && <p className="px-3 text-sm text-muted">Belum ada tag. Tulis #tag di kolom simpan.</p>}
          {tags.map(([t, n]) => (
            <Link key={t} href={hrefFor('tag', t)} active={route.name === 'tag' && route.tag === t} className="py-1.5 text-sm">
              <Icon name="tag" size={15} />
              <span className="flex-1 truncate">{t}</span>
              <span className="text-xs opacity-70">{n}</span>
            </Link>
          ))}
        </div>
      </nav>
    </aside>
  );
}

export function MobileNav({ route, tags, boards }) {
  const chip = (active) => `flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm ${active ? 'hl-solid font-semibold' : 'border border-line bg-surface'}`;
  return (
    <nav aria-label="Navigasi utama" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:hidden">
      {MAIN.map((n) => (
        <a key={n.name} href={hrefFor(n.name)} aria-current={route.name === n.name ? 'page' : undefined} className={chip(route.name === n.name)}>
          <Icon name={n.icon} size={15} />
          {n.label}
        </a>
      ))}
      {boards.map((b) => (
        <a key={b.id} href={hrefFor('board', b.id)} aria-current={route.name === 'board' && route.id === b.id ? 'page' : undefined} className={chip(route.name === 'board' && route.id === b.id)}>
          <Icon name="board" size={15} />
          {b.title}
        </a>
      ))}
      {tags.slice(0, 20).map(([t]) => (
        <a key={t} href={hrefFor('tag', t)} aria-current={route.name === 'tag' && route.tag === t ? 'page' : undefined} className={chip(route.name === 'tag' && route.tag === t)}>
          #{t}
        </a>
      ))}
    </nav>
  );
}
