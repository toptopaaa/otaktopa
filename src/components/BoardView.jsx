import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { groupByCol, parseBoard } from '../lib/board';
import Icon from './Icon';
import { Checkbox, Favicon, IconButton, TagChip, Thumb, useDialog } from './ui';

const LONG_PRESS = 230; // ms tahan di layar sentuh sebelum kartu "terangkat"

/* ---------- potongan kecil ---------- */

function PopMenu({ label, items }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const down = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const key = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <IconButton icon="dots" label={label} onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open} />
      {open && (
        <ul role="menu" className="pop-in absolute right-0 top-10 z-20 min-w-48 rounded-[12px] border border-line bg-surface p-1 shadow-xl">
          {items.map((it) => (
            <li key={it.label} role="none">
              <button
                type="button" role="menuitem" disabled={it.disabled}
                onClick={() => { setOpen(false); it.onClick(); }}
                className={`flex w-full items-center rounded-[8px] px-3 py-2 text-left text-sm hover:bg-sunk ${it.danger ? 'text-danger' : ''}`}
              >
                {it.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Teks yang jadi kolom isian saat diklik. */
function InlineEdit({ value, editing, onEdit, onDone, className, label }) {
  const [v, setV] = useState(value);
  useEffect(() => { if (editing) setV(value); }, [editing, value]);
  if (!editing)
    return <button type="button" onClick={onEdit} title="Klik untuk ganti nama" className={`text-left ${className}`}>{value}</button>;
  const commit = () => onDone(v.trim() && v.trim() !== value ? v.trim() : null);
  return (
    <input
      autoFocus value={v} aria-label={label} maxLength={60} onChange={(e) => setV(e.target.value)} onBlur={commit}
      onFocus={(e) => e.target.select()}
      onKeyDown={(e) => { if (e.key === 'Enter') commit(); else if (e.key === 'Escape') onDone(null); }}
      className={`w-full min-w-0 rounded-[8px] border-2 border-ink bg-surface px-2 py-0.5 outline-none ${className}`}
    />
  );
}

function QuickAdd({ onAdd, onClose }) {
  const [v, setV] = useState('');
  const ref = useRef(null);
  useEffect(() => ref.current?.focus(), []);
  const submit = () => { if (v.trim()) { onAdd(v); setV(''); ref.current?.focus(); } };
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="qa" className="sr-only">Kartu baru</label>
      <textarea
        id="qa" ref={ref} rows={2} value={v} enterKeyHint="send" onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); }
          else if (e.key === 'Escape') onClose();
        }}
        placeholder="Tulis kartu, tempel link, atau t: untuk tugas"
        className="w-full resize-none rounded-[10px] border-2 border-ink bg-surface px-3 py-2 text-sm outline-none placeholder:text-muted"
      />
      <div className="flex gap-2">
        <button type="button" onClick={submit} disabled={!v.trim()} className="hl-solid h-9 rounded-[10px] px-4 text-sm font-semibold">Tambah</button>
        <button type="button" onClick={onClose} className="h-9 rounded-[10px] px-3 text-sm hover:bg-line/60">Selesai</button>
      </div>
    </div>
  );
}

function CardBody({ item, interactive }) {
  const toggleDone = useStore((s) => s.toggleDone);
  const Title = interactive ? 'button' : 'span';
  return (
    <>
      {item.type === 'link' && item.image ? <Thumb item={item} ratio="2 / 1" /> : null}
      <div className="flex flex-col gap-1.5 p-3">
        <div className="flex items-start gap-2.5">
          {item.type === 'task' && (
            <span data-nodrag className="mt-0.5">
              <Checkbox checked={item.done} onChange={() => toggleDone(item.id)} label={`Tandai selesai: ${item.title}`} />
            </span>
          )}
          <Title
            {...(interactive ? { type: 'button' } : {})}
            className={`line-clamp-3 min-w-0 flex-1 text-left font-display text-[0.97rem] font-semibold leading-snug ${item.done ? 'text-muted line-through' : ''}`}
          >
            {item.title || item.url || 'Tanpa judul'}
          </Title>
          {interactive && (
            // Pegangan seret untuk layar sentuh: touch-action none = jari langsung menyeret, tidak menggulir halaman.
            <span
              data-handle role="img" aria-label="Pegangan seret" style={{ touchAction: 'none' }}
              className="-mr-1.5 -mt-1.5 flex h-9 w-9 shrink-0 cursor-grab items-center justify-center rounded-[8px] text-ink pointer-fine:hidden"
            >
              <Icon name="grip" size={18} />
            </span>
          )}
        </div>
        {item.type === 'link' && (
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <Favicon item={item} size={14} />
            <span className="truncate">{item.site}</span>
          </div>
        )}
        {item.type === 'note' && item.content && <p className="line-clamp-2 text-sm text-muted">{item.content}</p>}
        {item.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {item.tags.slice(0, 3).map((t) => <TagChip key={t} tag={t} />)}
          </div>
        )}
      </div>
    </>
  );
}

/* ---------- dialog: ambil item dari simpanan ---------- */

function PickModal({ board, cols, onClose }) {
  const items = useStore((s) => s.items);
  const assign = useStore((s) => s.assignCard);
  const toast = useStore((s) => s.showToast);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(() => new Set());
  const [col, setCol] = useState(cols[0].id);
  const inputRef = useRef(null);
  useDialog(onClose, inputRef);

  const pool = useMemo(() => {
    const t = q.trim().toLowerCase();
    return items
      .filter((i) => i.type !== 'board' && !i.deleted && !i.archived && !i.board)
      .filter((i) => !t || `${i.title} ${i.site} ${i.desc} ${i.tags.join(' ')}`.toLowerCase().includes(t))
      .sort((a, b) => b.created - a.created)
      .slice(0, 80);
  }, [items, q]);

  const toggle = (id) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const add = () => {
    sel.forEach((id) => assign(id, board.id, col));
    toast(`${sel.size} kartu ditambahkan`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Ambil dari simpanan">
      <div className="absolute inset-0 bg-ink/45" onClick={onClose} />
      <div className="pop-in absolute left-1/2 top-[6vh] flex max-h-[88vh] w-[min(34rem,calc(100vw-1.5rem))] -translate-x-1/2 flex-col overflow-hidden rounded-[16px] border border-line bg-bg shadow-2xl">
        <header className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 className="font-display text-xl font-semibold">Ambil dari simpanan</h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] hover:bg-sunk"><Icon name="x" /></button>
        </header>
        <div className="flex flex-col gap-3 border-b border-line p-4">
          <input ref={inputRef} type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari item" placeholder="Cari judul, tag, atau situs" className="h-10 rounded-[10px] border border-line bg-surface px-3 text-sm outline-none focus-visible:outline-2 focus-visible:outline-ink" />
          <label className="flex items-center gap-2 text-sm">
            Masukkan ke kolom
            <select value={col} onChange={(e) => setCol(e.target.value)} className="h-9 rounded-[10px] border border-line bg-surface px-2">
              {cols.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
        </div>
        <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto">
          {pool.length === 0 && <li className="px-5 py-8 text-center text-sm text-muted">Tidak ada item yang belum masuk board.</li>}
          {pool.map((i) => (
            <li key={i.id}>
              <label className="flex cursor-pointer items-center gap-3 px-5 py-2.5 hover:bg-sunk">
                <input type="checkbox" checked={sel.has(i.id)} onChange={() => toggle(i.id)} className="h-4 w-4 accent-[var(--ink)]" />
                {i.type === 'link' ? <Favicon item={i} size={18} /> : <Icon name={i.type === 'task' ? 'tasks' : 'note'} size={18} className="text-muted" />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{i.title || i.url}</span>
                  {i.site && <span className="block truncate text-xs text-muted">{i.site}</span>}
                </span>
              </label>
            </li>
          ))}
        </ul>
        <footer className="flex items-center justify-end gap-2 border-t border-line p-4 safe-bottom">
          <button type="button" onClick={onClose} className="h-10 rounded-[10px] px-4 text-sm hover:bg-sunk">Batal</button>
          <button type="button" onClick={add} disabled={!sel.size} className="hl-solid h-10 rounded-[10px] px-5 text-sm font-semibold">
            Tambahkan{sel.size ? ` (${sel.size})` : ''}
          </button>
        </footer>
      </div>
    </div>
  );
}

/* ---------- halaman board ---------- */

export default function BoardView({ board }) {
  const items = useStore((s) => s.items);
  const open = useStore((s) => s.openItem);
  const cols = useMemo(() => parseBoard(board), [board]);
  const groups = useMemo(() => groupByCol(items, board.id, cols), [items, board.id, cols]);

  const [q, setQ] = useState('');
  const [drag, setDrag] = useState(null); // { id, w, x0, y0, col, before }
  const [addTo, setAddTo] = useState(null); // id kolom yang sedang menambah kartu
  const [renCol, setRenCol] = useState(null);
  const [renBoard, setRenBoard] = useState(false);
  const [addingCol, setAddingCol] = useState(false);
  const [newCol, setNewCol] = useState('');
  const [picker, setPicker] = useState(false);

  const scrollerRef = useRef(null);
  const floatRef = useRef(null);
  const press = useRef(null);
  const target = useRef(null);
  const raf = useRef(0);
  const lastEnd = useRef(0);
  const live = useRef({});
  live.current = { boardId: board.id };

  /* ---- seret & lepas (pointer events: mouse, sentuh, pen) ---- */
  const dnd = useMemo(() => {
    const computeTarget = () => {
      const p = press.current;
      const sc = scrollerRef.current;
      if (!p?.started || !sc) return;
      let best = null;
      let bestD = Infinity;
      for (const el of sc.querySelectorAll('[data-col]')) {
        const r = el.getBoundingClientRect();
        const d = p.x < r.left ? r.left - p.x : p.x > r.right ? p.x - r.right : 0;
        if (d < bestD) { bestD = d; best = el; }
      }
      if (!best) return;
      const cards = [...best.querySelectorAll('[data-card]')];
      let before = null;
      for (const c of cards) {
        const r = c.getBoundingClientRect();
        if (p.y < r.top + r.height / 2) { before = c.dataset.card; break; }
      }
      const col = best.dataset.col;
      const t = target.current;
      if (!t || t.col !== col || t.before !== before) {
        target.current = { col, before };
        setDrag((d) => d && { ...d, col, before });
      }
    };

    const tick = () => {
      const p = press.current;
      const sc = scrollerRef.current;
      if (!p?.started || !sc) return;
      const r = sc.getBoundingClientRect();
      // makin dekat ke tepi, makin cepat (4 sampai 14 px per frame)
      const EDGE = 64;
      const left = Math.max(r.left, 0);
      const right = Math.min(r.right, innerWidth);
      const speed = (depth) => 4 + 10 * Math.min(1, Math.max(0, depth) / EDGE);
      if (p.x < left + EDGE) sc.scrollLeft -= speed(left + EDGE - p.x);
      else if (p.x > right - EDGE) sc.scrollLeft += speed(p.x - (right - EDGE));
      if (p.y < 100) window.scrollBy(0, -speed(100 - p.y));
      else if (p.y > innerHeight - EDGE) window.scrollBy(0, speed(p.y - (innerHeight - EDGE)));
      computeTarget();
      raf.current = requestAnimationFrame(tick);
    };

    const startDrag = () => {
      const p = press.current;
      if (!p || p.started) return;
      p.started = true;
      document.body.classList.add('is-dragging');
      window.getSelection?.()?.removeAllRanges();
      navigator.vibrate?.(8);
      target.current = null;
      setDrag({ id: p.id, w: p.w, h: p.h, x0: p.x - p.offX, y0: p.y - p.offY, col: p.col, before: p.before });
      raf.current = requestAnimationFrame(tick);
    };

    const onMove = (e) => {
      const p = press.current;
      if (!p || e.pointerId !== p.pid) return;
      p.x = e.clientX;
      p.y = e.clientY;
      if (!p.started) {
        const moved = Math.hypot(p.x - p.sx, p.y - p.sy);
        if (p.handle) { if (moved > 3) startDrag(); }
        else if (p.type === 'mouse') { if (moved > 5) startDrag(); }
        else if (moved > 8) finish(false); // jari bergeser sebelum tahan lama = mau scroll, bukan seret
        return;
      }
      const el = floatRef.current;
      if (el) el.style.transform = `translate(${p.x - p.offX}px, ${p.y - p.offY}px) rotate(2deg)`;
    };
    const onUp = (e) => press.current && e.pointerId === press.current.pid && finish(true);
    const onCancel = (e) => press.current && e.pointerId === press.current.pid && finish(false);
    const onKey = (e) => e.key === 'Escape' && finish(false);
    const noMenu = (e) => e.preventDefault();

    function finish(drop) {
      const p = press.current;
      clearTimeout(p?.timer);
      cancelAnimationFrame(raf.current);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('contextmenu', noMenu);
      document.body.classList.remove('is-dragging');
      if (p?.started) {
        lastEnd.current = Date.now();
        const t = target.current;
        if (drop && t && !(t.col === p.col && t.before === p.before)) useStore.getState().moveCard(p.id, live.current.boardId, t.col, t.before);
      }
      press.current = null;
      target.current = null;
      setDrag(null);
    }

    const begin = (e, item) => {
      if (press.current) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.target.closest('[data-nodrag]')) return;
      const el = e.currentTarget;
      const r = el.getBoundingClientRect();
      press.current = {
        id: item.id, pid: e.pointerId, type: e.pointerType, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY,
        offX: e.clientX - r.left, offY: e.clientY - r.top, w: r.width, h: r.height,
        col: el.closest('[data-col]').dataset.col, before: el.nextElementSibling?.dataset?.card ?? null, started: false,
        handle: !!e.target.closest('[data-handle]'),
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
      window.addEventListener('keydown', onKey);
      window.addEventListener('contextmenu', noMenu);
      if (e.pointerType !== 'mouse' && !press.current.handle) press.current.timer = setTimeout(startDrag, LONG_PRESS);
    };
    return { begin, cancel: () => press.current && finish(false) };
  }, []);

  useEffect(() => {
    // setelah kartu "terangkat", cegah halaman ikut scroll saat jari digeser
    const stop = (e) => press.current?.started && e.cancelable && e.preventDefault();
    document.addEventListener('touchmove', stop, { passive: false });
    return () => { document.removeEventListener('touchmove', stop); dnd.cancel(); };
  }, [dnd]);

  const clickCard = (id) => { if (Date.now() - lastEnd.current > 400) open(id); };

  /* ---- data tampilan ---- */
  const needle = q.trim().toLowerCase();
  const visible = (c) => (needle ? groups[c].filter((i) => `${i.title} ${i.desc} ${i.site} ${i.content} ${i.tags.join(' ')}`.toLowerCase().includes(needle)) : groups[c]);
  const total = Object.values(groups).reduce((n, g) => n + g.length, 0);
  const floatItem = drag && items.find((i) => i.id === drag.id);

  const S = useStore.getState();
  const confirmDelBoard = () => {
    if (confirm(`Hapus board "${board.title}"? Kartunya tidak ikut terhapus, hanya dilepas dari board.`)) {
      S.deleteBoard(board.id);
      location.hash = '#/boards';
    }
  };
  const confirmDelCol = (c) => {
    const n = groups[c.id].length;
    if (confirm(n ? `Hapus kolom "${c.name}"? ${n} kartu dipindah ke kolom sebelahnya.` : `Hapus kolom "${c.name}"?`)) S.deleteCol(board.id, c.id);
  };
  const submitCol = () => {
    if (newCol.trim()) S.addCol(board.id, newCol);
    setNewCol('');
    setAddingCol(false);
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end gap-x-3 gap-y-3 sm:mb-5 sm:gap-x-4">
        <div className="min-w-0 basis-full sm:flex-1 sm:basis-60">
          <a href="#/boards" className="text-sm text-muted underline underline-offset-2">Semua board</a>
          <h1 className="font-display text-3xl font-semibold leading-tight">
            <InlineEdit
              value={board.title} editing={renBoard} label="Nama board" className="font-display text-3xl font-semibold"
              onEdit={() => setRenBoard(true)} onDone={(v) => { setRenBoard(false); if (v) S.renameBoard(board.id, v); }}
            />
          </h1>
          <p className="mt-1 text-sm text-muted">
            {total} kartu<span className="max-sm:hidden">. Seret kartu antar kolom. Di HP, seret lewat ikon titik-titik di kartu.</span>
          </p>
        </div>
        <label className="sr-only" htmlFor="board-filter">Saring kartu</label>
        <input
          id="board-filter" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Saring kartu"
          className="h-10 w-40 rounded-[10px] border border-line bg-surface px-3 text-sm outline-none focus-visible:outline-2 focus-visible:outline-ink max-sm:min-w-0 max-sm:flex-1"
        />
        <button type="button" onClick={() => setPicker(true)} className="hl-solid inline-flex h-10 items-center gap-2 rounded-[10px] px-4 text-sm font-semibold">
          <Icon name="plus" size={16} /> <span>Ambil<span className="max-sm:hidden"> dari simpanan</span></span>
        </button>
        <PopMenu label="Menu board" items={[
          { label: 'Ganti nama board', onClick: () => setRenBoard(true) },
          { label: 'Hapus board', onClick: confirmDelBoard, danger: true },
        ]} />
      </div>

      <div
        ref={scrollerRef}
        className={`-mx-4 flex items-start gap-3 overflow-x-auto px-4 pb-8 sm:-mx-6 sm:gap-4 sm:px-6 lg:mx-0 lg:px-0 ${drag ? '' : 'snap-x snap-mandatory lg:snap-none'}`}
      >
        {cols.map((c, ci) => {
          const list = visible(c.id).filter((x) => !drag || x.id !== drag.id);
          const showPh = drag && drag.col === c.id;
          const nodes = [];
          let placed = false;
          for (const it of list) {
            if (showPh && !placed && drag.before === it.id) { nodes.push(<div key="ph" aria-hidden="true" style={{ height: drag.h }} className="rounded-[12px] border-2 border-dashed border-ink bg-mark/25" />); placed = true; }
            nodes.push(
              <article
                key={it.id} data-card={it.id} onPointerDown={(e) => dnd.begin(e, it)} onClick={() => clickCard(it.id)}
                style={{ WebkitTouchCallout: 'none' }}
                className="cursor-grab select-none overflow-hidden rounded-[12px] border border-line bg-surface hover:border-muted"
              >
                <CardBody item={it} interactive />
              </article>
            );
          }
          if (showPh && !placed) nodes.push(<div key="ph" aria-hidden="true" style={{ height: drag.h }} className="rounded-[12px] border-2 border-dashed border-ink bg-mark/25" />);

          return (
            <section
              key={c.id} data-col={c.id} aria-label={c.name}
              className={`w-[84vw] max-w-[22rem] shrink-0 snap-center rounded-[14px] border bg-sunk p-2 sm:w-72 lg:snap-align-none xl:w-80 ${showPh ? 'border-ink' : 'border-line'}`}
            >
              <div className="mb-2 flex items-center gap-1 pl-2">
                <h2 className="min-w-0 flex-1 truncate font-display text-base font-semibold">
                  <InlineEdit
                    value={c.name} editing={renCol === c.id} label={`Nama kolom ${c.name}`} className="font-display text-base font-semibold"
                    onEdit={() => setRenCol(c.id)} onDone={(v) => { setRenCol(null); if (v) S.renameCol(board.id, c.id, v); }}
                  />
                </h2>
                <span className="text-sm text-muted" aria-label={`${visible(c.id).length} kartu`}>{visible(c.id).length}</span>
                <PopMenu label={`Menu kolom ${c.name}`} items={[
                  { label: 'Ganti nama', onClick: () => setRenCol(c.id) },
                  { label: 'Geser ke kiri', onClick: () => S.moveCol(board.id, c.id, -1), disabled: ci === 0 },
                  { label: 'Geser ke kanan', onClick: () => S.moveCol(board.id, c.id, 1), disabled: ci === cols.length - 1 },
                  { label: 'Hapus kolom', onClick: () => confirmDelCol(c), danger: true, disabled: cols.length < 2 },
                ]} />
              </div>

              <div className="flex min-h-14 flex-col gap-2">
                {nodes}
                {!nodes.length && (
                  <p className="rounded-[12px] border border-dashed border-muted px-3 py-5 text-center text-sm text-muted">
                    {needle ? 'Tidak ada yang cocok' : 'Kosong. Seret kartu ke sini.'}
                  </p>
                )}
              </div>

              <div className="mt-2">
                {addTo === c.id ? (
                  <QuickAdd onClose={() => setAddTo(null)} onAdd={(text) => S.addFromText(text, { board: board.id, col: c.id })} />
                ) : (
                  <button type="button" onClick={() => setAddTo(c.id)} className="flex h-10 w-full items-center gap-2 rounded-[10px] px-3 text-sm text-muted hover:bg-line/60 hover:text-ink">
                    <Icon name="plus" size={16} /> Tambah kartu
                  </button>
                )}
              </div>
            </section>
          );
        })}

        <div className="w-[84vw] max-w-[22rem] shrink-0 snap-center sm:w-72 lg:snap-align-none xl:w-80">
          {addingCol ? (
            <div className="rounded-[14px] border-2 border-ink bg-surface p-2">
              <label htmlFor="new-col" className="sr-only">Nama kolom baru</label>
              <input
                id="new-col" autoFocus value={newCol} maxLength={40} onChange={(e) => setNewCol(e.target.value)} placeholder="Nama kolom"
                onKeyDown={(e) => { if (e.key === 'Enter') submitCol(); else if (e.key === 'Escape') { setNewCol(''); setAddingCol(false); } }}
                className="h-10 w-full bg-transparent px-2 outline-none placeholder:text-muted"
              />
              <div className="mt-1 flex gap-2">
                <button type="button" onClick={submitCol} disabled={!newCol.trim()} className="hl-solid h-9 rounded-[10px] px-4 text-sm font-semibold">Tambah</button>
                <button type="button" onClick={() => { setNewCol(''); setAddingCol(false); }} className="h-9 rounded-[10px] px-3 text-sm hover:bg-sunk">Batal</button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setAddingCol(true)} className="flex h-12 w-full items-center gap-2 rounded-[14px] border border-dashed border-muted px-4 text-muted hover:bg-sunk hover:text-ink">
              <Icon name="plus" size={16} /> Kolom
            </button>
          )}
        </div>
      </div>

      {drag && floatItem && (
        <div
          ref={floatRef} aria-hidden="true"
          className="pointer-events-none fixed left-0 top-0 z-[70] overflow-hidden rounded-[12px] border-2 border-ink bg-surface shadow-2xl"
          style={{ width: drag.w, transform: `translate(${drag.x0}px, ${drag.y0}px) rotate(2deg)` }}
        >
          <CardBody item={floatItem} />
        </div>
      )}
      {picker && <PickModal board={board} cols={cols} onClose={() => setPicker(false)} />}
    </>
  );
}
