import { useEffect, useState } from 'react';
import { useStore } from '../lib/store';
import { getKey } from '../lib/api';
import { getTheme, isDark, setTheme } from '../lib/theme';
import { relTime } from '../lib/util';
import Icon from './Icon';
import { IconButton } from './ui';

const SYNC = {
  idle: { dot: 'bg-ink', text: (t) => (t ? `Tersinkron ${relTime(t)}` : 'Tersinkron') },
  syncing: { dot: 'bg-mark ring-1 ring-ink', text: () => 'Menyinkronkan' },
  error: { dot: 'bg-danger', text: () => 'Sync gagal, ketuk untuk coba lagi' },
  offline: { dot: 'bg-muted', text: () => 'Offline, tersimpan di perangkat' },
  nokey: { dot: 'bg-muted', text: () => 'Isi App Key untuk sync' },
  unauth: { dot: 'bg-danger', text: () => 'App Key salah' },
  off: { dot: 'bg-muted', text: () => 'Hanya lokal (backend belum diatur)' },
};

function ThemeToggle() {
  const [dark, setDark] = useState(isDark());
  useEffect(() => {
    const on = () => setDark(isDark());
    window.addEventListener('ok-theme', on);
    return () => window.removeEventListener('ok-theme', on);
  }, []);
  return <IconButton icon={dark ? 'sun' : 'moon'} label={dark ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'} onClick={() => setTheme(dark ? 'light' : 'dark')} />;
}

export default function Header() {
  const syncState = useStore((s) => s.syncState);
  const lastSync = useStore((s) => s.lastSync);
  const sync = useStore((s) => s.sync);
  const setPalette = useStore((s) => s.setPalette);
  const setSettings = useStore((s) => s.setSettings);
  const st = SYNC[syncState] || SYNC.idle;
  const needsSetup = !getKey();

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg safe-top">
      <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-2 px-4 sm:px-6">
        <a href="#/" className="mr-auto font-display text-xl font-bold tracking-tight">
          <span className="hl-under">Otak Kedua</span>
        </a>

        <button
          type="button" onClick={() => sync({ manual: true })} title={st.text(lastSync)}
          className="flex items-center gap-2 rounded-[10px] px-2 py-1.5 text-sm text-muted hover:bg-sunk"
        >
          <span className={`h-2.5 w-2.5 rounded-full ${st.dot}`} aria-hidden="true" />
          <span className="max-w-[9rem] truncate max-sm:sr-only md:max-w-[16rem]">{st.text(lastSync)}</span>
        </button>

        <button
          type="button" onClick={() => setPalette(true)}
          className="flex h-9 items-center gap-2 rounded-[10px] border border-line bg-surface px-3 text-sm text-muted hover:bg-sunk"
          aria-label="Cari (Ctrl atau Cmd + K)"
        >
          <Icon name="search" size={16} />
          <span className="max-sm:hidden">Cari</span>
          <kbd className="rounded-[5px] border border-line px-1.5 text-xs max-md:hidden">Ctrl K</kbd>
        </button>

        <ThemeToggle />
        <span className="relative">
          <IconButton icon="sliders" label="Pengaturan" onClick={() => setSettings(true)} />
          {needsSetup && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-mark ring-2 ring-bg" aria-hidden="true" />}
        </span>
      </div>
    </header>
  );
}
