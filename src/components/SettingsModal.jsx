import { useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { getKey, pingApi, setKey } from '../lib/api';
import { getTheme, setTheme } from '../lib/theme';
import { download, relTime } from '../lib/util';
import Icon from './Icon';
import { useDialog } from './ui';

function Section({ title, children }) {
  return (
    <section className="border-t border-line pt-5">
      <h3 className="mb-3 font-display text-lg font-semibold">{title}</h3>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}

const btn = 'inline-flex h-10 items-center justify-center gap-2 rounded-[10px] border border-line bg-surface px-4 text-sm font-medium hover:bg-sunk';

export default function SettingsModal() {
  const setSettings = useStore((s) => s.setSettings);
  const sync = useStore((s) => s.sync);
  const syncError = useStore((s) => s.syncError);
  const syncState = useStore((s) => s.syncState);
  const lastSync = useStore((s) => s.lastSync);
  const count = useStore((s) => s.items.filter((i) => !i.deleted && i.type !== 'board').length);
  const toast = useStore((s) => s.showToast);
  const [key, setKeyState] = useState(getKey());
  const [show, setShow] = useState(false);
  const [theme, setThemeState] = useState(getTheme());
  const [testing, setTesting] = useState(false);
  const fileRef = useRef(null);
  const closeRef = useRef(null);
  const close = () => setSettings(false);
  useDialog(close, closeRef);

  const saveKey = () => { setKey(key); toast('App Key disimpan'); sync({ manual: true }); };
  const test = async () => {
    setKey(key);
    setTesting(true);
    try {
      const r = await pingApi();
      toast(`Terhubung ke Google Sheets (${r.rows} baris)`);
      sync();
    } catch (e) {
      toast('Gagal: ' + e.message);
    }
    setTesting(false);
  };

  const exportJson = () => {
    download(`otak-kedua-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(useStore.getState().exportData(), null, 2));
  };
  const importJson = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      const n = useStore.getState().importItems(Array.isArray(data) ? data : data.items || []);
      toast(`${n} item diimpor`);
    } catch {
      toast('File tidak valid. Pilih file JSON hasil ekspor.');
    }
  };
  const reset = async () => {
    if (!confirm('Hapus data lokal di perangkat ini dan ambil ulang dari Google Sheets? Perubahan yang belum tersinkron akan hilang.')) return;
    await useStore.getState().resetLocal();
  };

  const origin = location.origin;
  const bookmarklet = `javascript:(()=>{window.open('${origin}/?url='+encodeURIComponent(location.href),'_blank')})()`;
  const copy = async (text, msg) => {
    try { await navigator.clipboard.writeText(text); toast(msg); } catch { toast('Gagal menyalin'); }
  };

  const statusText = { idle: 'Tersinkron', syncing: 'Sedang sinkron', error: 'Gagal', offline: 'Offline', nokey: 'App Key belum diisi', unauth: 'App Key salah', off: 'Backend belum diatur' }[syncState];

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Pengaturan">
      <div className="absolute inset-0 bg-ink/45" onClick={close} />
      <div className="pop-in absolute left-1/2 top-[4vh] flex max-h-[92vh] w-[min(36rem,calc(100vw-1.5rem))] -translate-x-1/2 flex-col overflow-hidden rounded-[16px] border border-line bg-bg shadow-2xl">
        <header className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 className="font-display text-xl font-semibold">Pengaturan</h2>
          <button ref={closeRef} type="button" onClick={close} aria-label="Tutup" className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] hover:bg-sunk"><Icon name="x" /></button>
        </header>

        <div className="flex flex-col gap-5 overflow-y-auto p-5">
          <section>
            <h3 className="mb-3 font-display text-lg font-semibold">Koneksi</h3>
            <label htmlFor="app-key" className="mb-1.5 block text-sm font-medium">App Key</label>
            <div className="flex gap-2">
              <input
                id="app-key" type={show ? 'text' : 'password'} value={key} onChange={(e) => setKeyState(e.target.value)}
                autoComplete="off" spellCheck={false} placeholder="Sama dengan APP_KEY di Vercel"
                className="h-10 min-w-0 flex-1 rounded-[10px] border border-line bg-surface px-3 text-sm outline-none focus-visible:outline-2 focus-visible:outline-ink"
              />
              <button type="button" onClick={() => setShow(!show)} className={btn} aria-pressed={show}>{show ? 'Sembunyikan' : 'Lihat'}</button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={saveKey} className="hl-solid h-10 rounded-[10px] px-4 text-sm font-semibold">Simpan key</button>
              <button type="button" onClick={test} disabled={testing || !key} className={btn}>
                <Icon name="refresh" size={15} className={testing ? 'spin' : ''} /> {testing ? 'Menguji' : 'Tes koneksi'}
              </button>
              <button type="button" onClick={() => sync({ manual: true })} className={btn}>Sinkronkan sekarang</button>
            </div>
            <p className="mt-3 text-sm text-muted">
              Status: {statusText}{lastSync ? `, terakhir ${relTime(lastSync)}` : ''}. {count} item di perangkat ini.
            </p>
            {syncError && syncState !== 'idle' && <p className="mt-1 text-sm text-danger">{syncError}</p>}
          </section>

          <Section title="Tema">
            <div role="radiogroup" aria-label="Tema" className="flex w-fit rounded-[10px] border border-line bg-surface p-0.5">
              {[['system', 'Ikuti sistem'], ['light', 'Terang'], ['dark', 'Gelap']].map(([v, l]) => (
                <button key={v} type="button" role="radio" aria-checked={theme === v} onClick={() => { setTheme(v); setThemeState(v); }}
                  className={`rounded-[8px] px-3.5 py-1.5 text-sm ${theme === v ? 'hl-solid font-semibold' : ''}`}>{l}</button>
              ))}
            </div>
          </Section>

          <Section title="Simpan cepat dari mana saja">
            <p className="text-sm text-muted">Android: install app ini (menu Chrome, Instal aplikasi), lalu Otak Kedua muncul di menu Bagikan. Link yang dibagikan langsung tersimpan.</p>
            <div>
              <p className="mb-1.5 text-sm font-medium">iPhone: alamat untuk Shortcut</p>
              <div className="flex gap-2">
                <input readOnly value={`${origin}/?url=`} aria-label="Alamat untuk Shortcut" className="h-10 min-w-0 flex-1 rounded-[10px] border border-line bg-sunk px-3 text-sm" onFocus={(e) => e.target.select()} />
                <button type="button" className={btn} onClick={() => copy(`${origin}/?url=`, 'Alamat disalin')}><Icon name="copy" size={15} /> Salin</button>
              </div>
              <p className="mt-1.5 text-xs text-muted">Di Shortcuts: aksi Buka URL dengan alamat ini diikuti Input Shortcut, aktifkan Tampil di Share Sheet.</p>
            </div>
            <div>
              <p className="mb-1.5 text-sm font-medium">Desktop: bookmarklet</p>
              <div className="flex gap-2">
                <input readOnly value={bookmarklet} aria-label="Kode bookmarklet" className="h-10 min-w-0 flex-1 rounded-[10px] border border-line bg-sunk px-3 text-sm" onFocus={(e) => e.target.select()} />
                <button type="button" className={btn} onClick={() => copy(bookmarklet, 'Kode disalin')}><Icon name="copy" size={15} /> Salin</button>
              </div>
              <p className="mt-1.5 text-xs text-muted">Buat bookmark baru di browser, tempel kode ini sebagai alamatnya. Klik di halaman mana pun untuk menyimpannya.</p>
            </div>
          </Section>

          <Section title="Data">
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={exportJson} className={btn}><Icon name="upload" size={15} className="rotate-180" /> Ekspor JSON</button>
              <button type="button" onClick={() => fileRef.current?.click()} className={btn}><Icon name="upload" size={15} /> Impor JSON</button>
              <input ref={fileRef} type="file" accept="application/json,.json" onChange={importJson} className="hidden" aria-label="Pilih file JSON untuk diimpor" />
              <button type="button" onClick={reset} className={`${btn} text-danger`}>Reset data lokal</button>
            </div>
            <p className="text-xs text-muted">Data utama ada di Google Sheet kamu. Ekspor JSON berguna sebagai cadangan tambahan.</p>
          </Section>
        </div>
      </div>
    </div>
  );
}
