import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { hostOf, relTime, normalizeTag } from '../lib/util';
import Icon from './Icon';
import Embed from './Embed';
import Markdown from './Markdown';
import { AutoTextarea, Checkbox, Favicon, IconButton, TagChip, Thumb, useDialog } from './ui';
import { getEmbed } from '../lib/embed';
import { parseBoard, colOf } from '../lib/board';

function TagEditor({ item }) {
  const setTags = useStore((s) => s.setTags);
  const all = useStore((s) => s.items);
  const [text, setText] = useState('');
  const known = useMemo(() => [...new Set(all.flatMap((i) => i.tags))].filter((t) => !item.tags.includes(t)).sort(), [all, item.tags]);

  const commit = () => {
    const t = normalizeTag(text);
    if (t && !item.tags.includes(t)) setTags(item.id, [...item.tags, t]);
    setText('');
  };
  const onKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); commit(); }
    else if (e.key === 'Backspace' && !text && item.tags.length) setTags(item.id, item.tags.slice(0, -1));
  };
  return (
    <div>
      <label htmlFor="tag-input" className="mb-1.5 block text-sm font-medium">Tag</label>
      <div className="flex flex-wrap items-center gap-1.5 rounded-[10px] border border-line bg-surface px-2 py-1.5">
        {item.tags.map((t) => <TagChip key={t} tag={t} onRemove={() => setTags(item.id, item.tags.filter((x) => x !== t))} />)}
        <input
          id="tag-input" list="known-tags" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKeyDown} onBlur={commit}
          placeholder={item.tags.length ? 'Tambah tag' : 'Tambah tag, tekan Enter'} autoComplete="off"
          className="min-w-[8rem] flex-1 bg-transparent px-1 py-1 text-sm outline-none placeholder:text-muted"
        />
        <datalist id="known-tags">{known.map((t) => <option key={t} value={t} />)}</datalist>
      </div>
    </div>
  );
}

function BoardAssign({ item }) {
  const items = useStore((s) => s.items);
  const assign = useStore((s) => s.assignCard);
  const unassign = useStore((s) => s.unassignCard);
  const boards = useMemo(() => items.filter((i) => i.type === 'board' && !i.deleted).sort((a, b) => a.created - b.created), [items]);
  if (!boards.length) return (
    <p className="text-sm text-muted">Mau memantau item ini sebagai kartu? <a href="#/boards" className="underline" onClick={() => useStore.getState().closeItem()}>Buat board</a> dulu.</p>
  );
  const board = boards.find((b) => b.id === item.board);
  const cols = board ? parseBoard(board) : [];
  const sel = 'h-10 min-w-0 flex-1 rounded-[10px] border border-line bg-surface px-2 text-sm';
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium">Board</p>
      <div className="flex gap-2">
        <select aria-label="Board" value={board?.id || ''} onChange={(e) => (e.target.value ? assign(item.id, e.target.value) : unassign(item.id))} className={sel}>
          <option value="">Tidak di board</option>
          {boards.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
        </select>
        {board && (
          <select aria-label="Kolom" value={colOf(item, cols)} onChange={(e) => assign(item.id, board.id, e.target.value)} className={sel}>
            {cols.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
      </div>
    </div>
  );
}

function Body({ item }) {
  const { updateItem, togglePin, toggleArchive, toggleDone, removeItem, unfurlItem, closeItem, showToast } = useStore.getState();
  const [title, setTitle] = useState(item.title);
  const [desc, setDesc] = useState(item.desc);
  const [content, setContent] = useState(item.content);
  const [mode, setMode] = useState(item.content ? 'view' : 'edit');
  const [busy, setBusy] = useState(false);
  const closeRef = useRef(null);
  const latest = useRef({});
  latest.current = { title, desc, content };

  // unfurl / sync bisa mengubah judul & deskripsi dari luar
  useEffect(() => setTitle(item.title), [item.title]);
  useEffect(() => setDesc(item.desc), [item.desc]);

  // simpan otomatis 500ms setelah berhenti mengetik, dan saat panel ditutup
  useEffect(() => {
    const t = setTimeout(() => {
      if (title !== item.title || desc !== item.desc || content !== item.content) updateItem(item.id, { title, desc, content });
    }, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, desc, content]);
  useEffect(() => () => {
    const l = latest.current;
    const cur = useStore.getState().items.find((i) => i.id === item.id);
    if (cur && (l.title !== cur.title || l.desc !== cur.desc || l.content !== cur.content)) useStore.getState().updateItem(item.id, l);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useDialog(closeItem, closeRef);

  const embed = useMemo(() => getEmbed(item.url), [item.url]);
  const label = { link: 'Link', note: 'Catatan', task: 'Tugas' }[item.type];

  const refresh = async () => {
    setBusy(true);
    const ok = await unfurlItem(item.id, { force: true });
    setBusy(false);
    if (ok) showToast('Preview diperbarui');
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(item.url);
      showToast('Link disalin');
    } catch {
      showToast('Gagal menyalin. Salin manual dari alamat di atas.');
    }
  };
  const toggleLine = (idx) => {
    const lines = content.split('\n');
    lines[idx] = lines[idx].replace(/\[( |x|X)\]/, (_, c) => (c === ' ' ? '[x]' : '[ ]'));
    const next = lines.join('\n');
    setContent(next);
    updateItem(item.id, { content: next });
  };

  return (
    <>
      <header className="flex items-center gap-1 border-b border-line px-3 py-2 safe-top">
        <span className="mr-auto flex items-center gap-2 px-2 font-display font-semibold">
          <Icon name={item.type === 'link' ? 'link' : item.type === 'task' ? 'tasks' : 'note'} size={18} />
          {label}
        </span>
        <IconButton icon="pin" label={item.pinned ? 'Lepas sematan' : 'Sematkan'} active={!!item.pinned} onClick={() => togglePin(item.id)} />
        <IconButton icon="archive" label={item.archived ? 'Keluarkan dari arsip' : 'Arsipkan'} active={!!item.archived} onClick={() => toggleArchive(item.id)} />
        <IconButton icon="trash" label="Hapus" danger onClick={() => removeItem(item.id)} />
        <button ref={closeRef} type="button" onClick={closeItem} aria-label="Tutup" title="Tutup (Esc)" className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] hover:bg-sunk">
          <Icon name="x" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto">
        <div className="flex flex-col gap-5 p-4 sm:p-5">
          {item.type === 'link' && (embed ? <Embed item={item} /> : item.image && <Thumb item={item} className="rounded-[12px] border border-line" />)}

          <div className="flex items-start gap-3">
            {item.type === 'task' && <span className="mt-2.5"><Checkbox checked={item.done} onChange={() => toggleDone(item.id)} label="Tandai selesai" /></span>}
            <AutoTextarea
              value={title} onChange={setTitle} aria-label="Judul" placeholder="Judul"
              className={`w-full bg-transparent font-display text-2xl font-semibold leading-tight outline-none placeholder:text-muted ${item.done ? 'text-muted line-through' : ''}`}
            />
          </div>

          {item.type === 'link' && (
            <>
              <div className="flex items-center gap-2 rounded-[10px] bg-sunk px-3 py-2">
                <Favicon item={item} size={16} />
                <span className="min-w-0 flex-1 truncate text-sm" title={item.url}>{item.site || hostOf(item.url)}</span>
                <a href={item.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-sm font-medium hover:bg-line">
                  <Icon name="external" size={15} /> Buka
                </a>
                <button type="button" onClick={copy} className="inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-sm font-medium hover:bg-line">
                  <Icon name="copy" size={15} /> Salin
                </button>
              </div>
              <div>
                <label htmlFor="desc" className="mb-1.5 block text-sm font-medium">Deskripsi</label>
                <AutoTextarea id="desc" value={desc} onChange={setDesc} placeholder="Ringkasan singkat" minRows={2} className="w-full rounded-[10px] border border-line bg-surface px-3 py-2 text-sm outline-none focus-visible:outline-2 focus-visible:outline-ink" />
              </div>
            </>
          )}

          <TagEditor item={item} />
          {item.type !== 'board' && <BoardAssign item={item} />}

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="content" className="text-sm font-medium">{item.type === 'link' ? 'Catatan' : 'Isi'}</label>
              <div role="group" aria-label="Mode catatan" className="flex rounded-[8px] border border-line p-0.5 text-sm">
                {[['edit', 'Tulis'], ['view', 'Lihat']].map(([k, l]) => (
                  <button key={k} type="button" aria-pressed={mode === k} onClick={() => setMode(k)} className={`rounded-[6px] px-2.5 py-0.5 ${mode === k ? 'hl-solid font-semibold' : ''}`}>{l}</button>
                ))}
              </div>
            </div>
            {mode === 'edit' ? (
              <AutoTextarea
                id="content" value={content} onChange={setContent} minRows={6}
                placeholder={'Tulis apa saja. Mendukung # judul, **tebal**, - daftar, - [ ] checklist, `kode`, dan link.'}
                className="min-h-40 w-full rounded-[10px] border border-line bg-surface px-3 py-2.5 text-[0.95rem] leading-relaxed outline-none focus-visible:outline-2 focus-visible:outline-ink"
              />
            ) : content.trim() ? (
              <div className="rounded-[10px] border border-line bg-surface px-4 py-2"><Markdown text={content} onToggleLine={toggleLine} /></div>
            ) : (
              <p className="rounded-[10px] border border-dashed border-muted px-4 py-6 text-center text-sm text-muted">Belum ada isi. Pilih Tulis untuk menambah.</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-4 text-xs text-muted">
            <span>Dibuat {relTime(item.created)}</span>
            <span>Diubah {relTime(item.updated)}</span>
            {item._dirty ? <span>Belum tersinkron</span> : null}
            {item.type === 'link' && (
              <button type="button" onClick={refresh} disabled={busy} className="ml-auto inline-flex items-center gap-1.5 rounded-[8px] border border-line px-2.5 py-1 text-sm text-ink hover:bg-sunk">
                <Icon name="refresh" size={14} className={busy ? 'spin' : ''} /> {busy ? 'Memuat' : 'Muat ulang preview'}
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

export default function DetailPanel() {
  const id = useStore((s) => s.selectedId);
  const item = useStore((s) => s.items.find((i) => i.id === id));
  const close = useStore((s) => s.closeItem);
  if (!id || !item) return null;
  return (
    <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="Detail item">
      <div className="absolute inset-0 bg-ink/45" onClick={close} />
      <div className="panel-in absolute right-0 top-0 flex h-full w-full flex-col border-l border-line bg-bg shadow-2xl sm:w-[34rem] lg:w-[40rem]">
        <Body key={item.id} item={item} />
      </div>
    </div>
  );
}
