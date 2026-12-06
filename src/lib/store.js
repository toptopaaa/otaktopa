import { create } from 'zustand';
import * as db from './db';
import * as api from './api';
import { uid, hostOf, extractUrls, cleanUrl, parseTags, normalizeTag } from './util';
import { getEmbed } from './embed';
import { parseBoard, makeCols, colOf, byOrd, onBoard, ordBetween, GAP_MIN } from './board';

const SYNC_DEBOUNCE = 1200;
const POLL_MS = 60_000;

let initP = null;
let running = false;
let again = false;
let syncTimer = null;

const wire = (item) => Object.fromEntries(Object.entries(item).filter(([k]) => !k.startsWith('_')));

function blank(base) {
  const t = Date.now();
  return {
    id: uid(), type: 'note', title: '', url: '', desc: '', image: '', favicon: '', site: '',
    tags: [], content: '', pinned: 0, done: 0, archived: 0, deleted: 0,
    board: '', col: '', ord: 0,
    created: t, updated: t, _dirty: 1, ...base,
  };
}

export const useStore = create((set, get) => ({
  items: [],
  ready: false,
  syncState: 'idle', // idle | syncing | error | offline | nokey | unauth | off
  syncError: '',
  lastSync: 0,
  selectedId: null,
  paletteOpen: false,
  settingsOpen: false,
  layout: localStorage.getItem('ok_layout') || 'grid',
  toast: null,

  // ---------- lifecycle ----------
  init() {
    return (initP ??= get()._init());
  },
  async _init() {
    const items = await db.getAllItems();
    set({ items, ready: true, lastSync: (await db.getMeta('lastSync')) || 0 });
    get().retryPending();
    get().sync();

    window.addEventListener('online', () => { get().retryPending(); get().sync(); });
    window.addEventListener('offline', () => set({ syncState: 'offline' }));
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && get().sync());
    setInterval(() => document.visibilityState === 'visible' && get().sync(), POLL_MS);
    window.addEventListener('popstate', () => set({ selectedId: null }));
  },

  // ---------- local mutations ----------
  _apply(changed) {
    const map = new Map(get().items.map((i) => [i.id, i]));
    for (const i of changed) map.set(i.id, i);
    set({ items: [...map.values()] });
    db.putItems(changed);
  },

  updateItem(id, patch) {
    const cur = get().items.find((i) => i.id === id);
    if (!cur) return;
    get()._apply([{ ...cur, ...patch, updated: Date.now(), _dirty: 1 }]);
    get().scheduleSync();
  },
  togglePin: (id) => get().updateItem(id, { pinned: get().items.find((i) => i.id === id)?.pinned ? 0 : 1 }),
  toggleDone: (id) => get().updateItem(id, { done: get().items.find((i) => i.id === id)?.done ? 0 : 1 }),
  toggleArchive(id) {
    const archived = get().items.find((i) => i.id === id)?.archived ? 0 : 1;
    get().updateItem(id, { archived });
    get().showToast(archived ? 'Dipindah ke arsip' : 'Dikembalikan dari arsip', () => get().updateItem(id, { archived: archived ? 0 : 1 }));
  },
  removeItem(id) {
    get().updateItem(id, { deleted: 1 });
    if (get().selectedId === id) get().closeItem();
    get().showToast('Item dihapus', () => get().updateItem(id, { deleted: 0 }));
  },
  setTags(id, tags) {
    get().updateItem(id, { tags: [...new Set(tags.map(normalizeTag).filter(Boolean))] });
  },

  /** Terima teks bebas dari composer / share target. Return item yang dibuat. */
  addFromText(text, target) {
    const { body, tags } = parseTags(text);
    if (!body) return [];
    const urls = extractUrls(body);
    const withoutUrls = body.replace(/https?:\/\/[^\s<>"')\]]+/gi, '').trim();
    const drafts = [];

    if (urls.length >= 2 && !withoutUrls) {
      urls.forEach((u) => drafts.push({ type: 'link', url: u }));
    } else if (urls.length >= 1) {
      drafts.push({ type: 'link', url: urls[0], content: body.replace(urls[0], '').trim() });
    } else if (/^(t:|task:|\[\s?\]\s*|- \[ \]\s*)/i.test(body)) {
      const t = body.replace(/^(t:|task:|\[\s?\]\s*|- \[ \]\s*)/i, '').trim();
      const [first, ...rest] = t.split('\n');
      drafts.push({ type: 'task', title: first.slice(0, 200), content: rest.join('\n').trim() });
    } else {
      const [first, ...rest] = body.split('\n');
      drafts.push({ type: 'note', title: first.slice(0, 120), content: [first.length > 120 ? first : '', ...rest].filter(Boolean).join('\n').trim() });
    }

    const created = [];
    const existing = get().items;
    let dupe = null;
    for (const d of drafts) {
      if (d.type === 'link') {
        const url = cleanUrl(d.url);
        const found = existing.find((i) => !i.deleted && i.url && cleanUrl(i.url) === url);
        if (found) { dupe = found; continue; }
        const emb = getEmbed(url);
        created.push(blank({ ...d, url, tags, title: hostOf(url), site: hostOf(url), image: emb?.thumb || '', _pending: 1 }));
      } else {
        created.push(blank({ ...d, tags }));
      }
    }

    if (created.length && target?.board) {
      let o = Math.max(0, ...onBoard(existing, target.board).filter((i) => colOf(i, parseBoard(get().items.find((b) => b.id === target.board))) === target.col).map((i) => i.ord || 0));
      for (const c of created) { c.board = target.board; c.col = target.col; c.ord = (o += 1000); }
    }
    if (created.length) {
      get()._apply(created);
      created.filter((c) => c._pending).forEach((c) => get().unfurlItem(c.id));
      get().scheduleSync();
    }
    if (dupe && !created.length) {
      if (target?.board) {
        get().assignCard(dupe.id, target.board, target.col);
        get().showToast('Link sudah ada, dipindahkan ke kolom ini');
      } else {
        get().showToast('Link ini sudah tersimpan');
        get().openItem(dupe.id);
      }
    }
    return created;
  },

  async unfurlItem(id, { force = false } = {}) {
    const it = get().items.find((i) => i.id === id);
    if (!it?.url) return;
    try {
      const m = await api.unfurl(it.url);
      const cur = get().items.find((i) => i.id === id);
      if (!cur) return;
      const defaultTitle = !cur.title || cur.title === hostOf(cur.url);
      const next = {
        ...cur,
        title: force || defaultTitle ? m.title || cur.title : cur.title,
        desc: force || !cur.desc ? m.description || cur.desc : cur.desc,
        image: m.image || cur.image,
        favicon: m.favicon || cur.favicon,
        site: m.site || cur.site,
        updated: Date.now(),
        _dirty: 1,
      };
      delete next._pending;
      get()._apply([next]);
      get().scheduleSync();
      return true;
    } catch (e) {
      // offline: biarkan _pending supaya dicoba lagi. Error lain: berhenti mencoba.
      const offline = e instanceof TypeError || !navigator.onLine;
      if (!offline) {
        const cur = get().items.find((i) => i.id === id);
        if (cur?._pending) { const n = { ...cur }; delete n._pending; get()._apply([n]); }
        if (e.status === 401) get().showToast('Preview gagal: App Key belum benar (buka Pengaturan)');
        else if (force) get().showToast('Preview gagal: ' + e.message);
      }
      return false;
    }
  },

  retryPending() {
    if (!navigator.onLine || !api.getKey()) return;
    get().items.filter((i) => i._pending && !i.deleted).forEach((i) => get().unfurlItem(i.id));
  },

  // ---------- board kanban ----------
  _board: (id) => get().items.find((i) => i.id === id && i.type === 'board' && !i.deleted),
  createBoard(name, colNames) {
    const b = blank({ type: 'board', title: name.trim() || 'Board', content: JSON.stringify({ cols: makeCols(colNames) }) });
    get()._apply([b]);
    get().scheduleSync();
    return b.id;
  },
  renameBoard: (id, name) => name.trim() && get().updateItem(id, { title: name.trim() }),
  deleteBoard(id) {
    const now = Date.now();
    const b = get()._board(id);
    if (!b) return;
    const freed = get().items.filter((i) => i.board === id && i.type !== 'board').map((i) => ({ ...i, board: '', col: '', ord: 0, updated: now, _dirty: 1 }));
    get()._apply([...freed, { ...b, deleted: 1, updated: now, _dirty: 1 }]);
    get().scheduleSync();
  },
  setCols: (id, cols) => get().updateItem(id, { content: JSON.stringify({ cols }) }),
  addCol: (id, name) => name.trim() && get().setCols(id, [...parseBoard(get()._board(id)), { id: uid(), name: name.trim().slice(0, 40) }]),
  renameCol: (id, colId, name) =>
    name.trim() && get().setCols(id, parseBoard(get()._board(id)).map((c) => (c.id === colId ? { ...c, name: name.trim().slice(0, 40) } : c))),
  moveCol(id, colId, dir) {
    const cols = [...parseBoard(get()._board(id))];
    const i = cols.findIndex((c) => c.id === colId);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= cols.length) return;
    [cols[i], cols[j]] = [cols[j], cols[i]];
    get().setCols(id, cols);
  },
  deleteCol(id, colId) {
    const cols = parseBoard(get()._board(id));
    if (cols.length < 2) return false;
    const i = cols.findIndex((c) => c.id === colId);
    const dest = cols[i === 0 ? 1 : i - 1];
    const all = get().items;
    const destMax = Math.max(0, ...onBoard(all, id).filter((x) => colOf(x, cols) === dest.id).map((x) => x.ord || 0));
    const now = Date.now();
    const moving = onBoard(all, id).filter((x) => colOf(x, cols) === colId).sort(byOrd);
    get()._apply(moving.map((x, k) => ({ ...x, col: dest.id, ord: destMax + (k + 1) * 1000, updated: now, _dirty: 1 })));
    get().setCols(id, cols.filter((c) => c.id !== colId));
    return true;
  },

  /** Pindahkan kartu ke kolom `colId`, disisipkan sebelum kartu `beforeId` (null = paling bawah). */
  moveCard(id, boardId, colId, beforeId) {
    const all = get().items;
    const me = all.find((i) => i.id === id);
    const b = get()._board(boardId);
    if (!me || !b) return;
    const cols = parseBoard(b);
    const others = onBoard(all, boardId).filter((x) => x.id !== id && colOf(x, cols) === colId).sort(byOrd);
    let index = beforeId ? others.findIndex((x) => x.id === beforeId) : -1;
    if (index < 0) index = others.length;
    const prev = others[index - 1];
    const next = others[index];
    const now = Date.now();
    if (prev && next && next.ord - prev.ord < GAP_MIN) {
      // jarak terlalu rapat: susun ulang seluruh kolom
      const list = [...others];
      list.splice(index, 0, me);
      get()._apply(list.map((x, k) => ({ ...x, ...(x.id === id ? { board: boardId, col: colId } : {}), ord: (k + 1) * 1000, updated: now, _dirty: 1 })));
    } else {
      get()._apply([{ ...me, board: boardId, col: colId, ord: ordBetween(prev ? prev.ord : null, next ? next.ord : null), updated: now, _dirty: 1 }]);
    }
    get().scheduleSync();
  },
  assignCard(id, boardId, colId) {
    const b = get()._board(boardId);
    if (!b) return;
    const cols = parseBoard(b);
    const col = cols.some((c) => c.id === colId) ? colId : cols[0].id;
    const last = onBoard(get().items, boardId).filter((x) => x.id !== id && colOf(x, cols) === col).sort(byOrd).pop();
    get().updateItem(id, { board: boardId, col, ord: (last?.ord || 0) + 1000 });
  },
  unassignCard: (id) => get().updateItem(id, { board: '', col: '', ord: 0 }),

  // ---------- sync ----------
  scheduleSync() {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => get().sync(), SYNC_DEBOUNCE);
  },

  async sync({ manual = false } = {}) {
    if (running) { again = true; return; }
    if (!navigator.onLine) return set({ syncState: 'offline' });
    if (!api.getKey()) return set({ syncState: 'nokey' });
    running = true;
    set({ syncState: 'syncing', syncError: '' });
    try {
      do {
        again = false;
        const dirty = get().items.filter((i) => i._dirty);
        const since = (await db.getMeta('rev')) || 0;
        const sent = new Map(dirty.map((i) => [i.id, i.updated]));
        const res = await api.syncApi(since, dirty.map(wire));

        const byId = new Map(get().items.map((i) => [i.id, i]));
        const toPut = [];
        for (const r of res.items || []) {
          const l = byId.get(r.id);
          if (l?._dirty && l.updated > r.updated) continue; // edit lokal lebih baru, jangan ditimpa
          const merged = { ...r };
          if (l?._pending) merged._pending = l._pending;
          byId.set(r.id, merged);
          toPut.push(merged);
        }
        for (const [id, upd] of sent) {
          const l = byId.get(id);
          if (l?._dirty && l.updated === upd) {
            const c = { ...l };
            delete c._dirty;
            byId.set(id, c);
            toPut.push(c);
          }
        }
        set({ items: [...byId.values()] });
        await db.putItems(toPut);
        await db.setMeta('rev', res.rev);
      } while (again);
      const now = Date.now();
      set({ syncState: 'idle', lastSync: now });
      db.setMeta('lastSync', now);
    } catch (e) {
      const state = e.status === 401 ? 'unauth' : e.code === 'not_configured' ? 'off' : e instanceof TypeError ? 'offline' : 'error';
      set({ syncState: state, syncError: e.message });
      if (manual) get().showToast('Sync gagal: ' + e.message);
    } finally {
      running = false;
    }
  },

  // ---------- import / export / reset ----------
  exportData: () => get().items.filter((i) => !i.deleted).map(wire),

  importItems(list) {
    const map = new Map(get().items.map((i) => [i.id, i]));
    const changed = [];
    for (const raw of list) {
      if (!raw || typeof raw !== 'object') continue;
      const base = blank({});
      const it = {
        ...base, ...raw,
        id: raw.id || base.id,
        type: ['link', 'note', 'task', 'board'].includes(raw.type) ? raw.type : 'note',
        tags: Array.isArray(raw.tags) ? raw.tags.map(normalizeTag).filter(Boolean) : [],
        updated: Number(raw.updated) || Date.now(),
        _dirty: 1,
      };
      const cur = map.get(it.id);
      if (cur && cur.updated >= it.updated) continue;
      map.set(it.id, it);
      changed.push(it);
    }
    if (changed.length) { get()._apply(changed); get().scheduleSync(); }
    return changed.length;
  },

  async resetLocal() {
    await db.clearAll();
    set({ items: [], lastSync: 0 });
    await get().sync({ manual: true });
  },

  // ---------- ui ----------
  openItem(id) {
    if (get().selectedId == null) history.pushState({ d: 1 }, '');
    set({ selectedId: id });
  },
  closeItem() {
    if (history.state?.d) history.back();
    else set({ selectedId: null });
  },
  setPalette: (paletteOpen) => set({ paletteOpen }),
  setSettings: (settingsOpen) => set({ settingsOpen }),
  setLayout(layout) {
    localStorage.setItem('ok_layout', layout);
    set({ layout });
  },
  showToast(text, undo) {
    const id = Date.now();
    set({ toast: { id, text, undo } });
    setTimeout(() => get().toast?.id === id && set({ toast: null }), 5000);
  },
  hideToast: () => set({ toast: null }),
}));
