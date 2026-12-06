import { useEffect, useMemo } from 'react';
import { useStore } from './lib/store';
import { useRoute } from './lib/route';
import { extractUrls } from './lib/util';
import Header from './components/Header';
import Composer from './components/Composer';
import { MobileNav, Sidebar } from './components/Nav';
import Dashboard from './components/Dashboard';
import { ListView, TasksView } from './components/Views';
import BoardView from './components/BoardView';
import BoardsPage from './components/BoardsPage';
import DetailPanel from './components/DetailPanel';
import CommandPalette from './components/CommandPalette';
import SettingsModal from './components/SettingsModal';
import Toast from './components/Toast';

/** Web Share Target (Android), Shortcut iOS, dan bookmarklet masuk lewat ?url= / ?text= */
function handleShareIntake() {
  const p = new URLSearchParams(location.search);
  if (!p.has('url') && !p.has('text') && !p.has('title')) return;
  const url = p.get('url') || '';
  const text = p.get('text') || '';
  const title = p.get('title') || '';
  history.replaceState(null, '', location.pathname + location.hash);

  const found = extractUrls(`${url} ${text}`)[0];
  const payload = found || [title, text].filter(Boolean).join('\n') || url;
  if (!payload.trim()) return;
  const { addFromText, showToast } = useStore.getState();
  const created = addFromText(payload);
  if (created.length) showToast('Tersimpan di kotak masuk');
}

const isTyping = (el) => el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable);

export default function App() {
  const ready = useStore((s) => s.ready);
  const items = useStore((s) => s.items);
  const layout = useStore((s) => s.layout);
  const selectedId = useStore((s) => s.selectedId);
  const paletteOpen = useStore((s) => s.paletteOpen);
  const settingsOpen = useStore((s) => s.settingsOpen);
  const setPalette = useStore((s) => s.setPalette);
  const route = useRoute();

  useEffect(() => {
    useStore.getState().init().then(handleShareIntakeSafe);
  }, []);

  useEffect(() => {
    const on = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette(true);
      } else if (e.key === '/' && !isTyping(e.target) && !useStore.getState().selectedId) {
        e.preventDefault();
        document.getElementById('composer')?.focus();
      }
    };
    document.addEventListener('keydown', on);
    return () => document.removeEventListener('keydown', on);
  }, [setPalette]);

  const boards = useMemo(() => items.filter((i) => i.type === 'board' && !i.deleted).sort((a, b) => a.created - b.created), [items]);
  const live = useMemo(() => items.filter((i) => !i.deleted && i.type !== 'board'), [items]);
  const active = useMemo(() => live.filter((i) => !i.archived), [live]);
  const tags = useMemo(() => {
    const m = {};
    active.forEach((i) => i.tags.forEach((t) => (m[t] = (m[t] || 0) + 1)));
    return Object.entries(m).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [active]);
  const counts = useMemo(
    () => ({ boards: boards.length, all: active.length, tasks: active.filter((i) => i.type === 'task' && !i.done).length, archive: live.filter((i) => i.archived).length }),
    [active, live, boards]
  );

  let view;
  const k = route.name + (route.tag || '');
  if (!ready) view = <p className="py-16 text-center text-muted">Memuat data dari perangkat…</p>;
  else if (route.name === 'all') view = <ListView key={k} title="Semua" items={active} empty="Belum ada item. Tempel link atau tulis sesuatu di kolom simpan." />;
  else if (route.name === 'tasks') view = <TasksView items={active.filter((i) => i.type === 'task')} />;
  else if (route.name === 'archive') view = <ListView key={k} title="Arsip" items={live.filter((i) => i.archived)} empty="Arsip kosong. Item yang diarsipkan tidak muncul di dashboard tapi tetap bisa dicari." />;
  else if (route.name === 'boards') view = <BoardsPage boards={boards} items={live} />;
  else if (route.name === 'board') {
    const b = boards.find((x) => x.id === route.id);
    view = b ? <BoardView key={b.id} board={b} /> : (
      <p className="py-16 text-center text-muted">Board tidak ditemukan. <a href="#/boards" className="underline">Lihat semua board</a></p>
    );
  }
  else if (route.name === 'tag') view = <ListView key={k} title={`#${route.tag}`} items={active.filter((i) => i.tags.includes(route.tag))} empty="Tidak ada item dengan tag ini." />;
  else view = <Dashboard items={live} boards={boards} layout={layout} />;

  const activeBoard = route.name === 'board' ? boards.find((x) => x.id === route.id) : null;
  const overlay = !!selectedId || paletteOpen || settingsOpen;

  return (
    <>
      <div inert={overlay}>
        <Header />
        <div className="mx-auto max-w-[1400px] px-4 pb-24 pt-6 sm:px-6">
          <Composer board={activeBoard} />
          <MobileNav route={route} tags={tags} boards={boards} />
          <div className="flex gap-10">
            <Sidebar route={route} counts={counts} tags={tags} boards={boards} />
            <main className="min-w-0 flex-1">{view}</main>
          </div>
        </div>
      </div>
      <div inert={paletteOpen || settingsOpen}><DetailPanel /></div>
      {paletteOpen && <CommandPalette />}
      {settingsOpen && <SettingsModal />}
      <Toast />
    </>
  );
}

function handleShareIntakeSafe() {
  try { handleShareIntake(); } catch (e) { console.error(e); }
}
