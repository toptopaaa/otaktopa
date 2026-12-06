import { uid } from './util';

/** Template board: satu klik langsung jadi. */
export const TEMPLATES = [
  { key: 'ide', name: 'Ide konten', note: 'Catat ide, kerjakan, siap tayang.', cols: ['Ide', 'Dikerjakan', 'Siap', 'Terbit'] },
  { key: 'proyek', name: 'Proyek', note: 'Alur kerja klasik dari rencana sampai selesai.', cols: ['Backlog', 'Dikerjakan', 'Review', 'Selesai'] },
  { key: 'baca', name: 'Baca nanti', note: 'Antrean artikel, video, dan referensi.', cols: ['Belum dibaca', 'Sedang dibaca', 'Selesai'] },
  { key: 'umum', name: 'Board baru', note: 'Mulai dari tiga kolom dasar, ubah sesukamu.', cols: ['Akan dikerjakan', 'Dikerjakan', 'Selesai'] },
];

const cache = new Map();
/** Kolom disimpan sebagai JSON di field `content` milik item bertipe board. */
export function parseBoard(board) {
  const raw = board?.content || '';
  if (cache.has(raw)) return cache.get(raw);
  let cols = [];
  try {
    const v = JSON.parse(raw || '{}');
    if (Array.isArray(v.cols)) cols = v.cols.filter((c) => c && c.id).map((c) => ({ id: String(c.id), name: String(c.name || 'Kolom') }));
  } catch {}
  if (!cols.length) cols = [{ id: 'c0', name: 'Kolom' }];
  if (cache.size > 200) cache.clear();
  cache.set(raw, cols);
  return cols;
}

export const makeCols = (names) => names.map((name) => ({ id: uid(), name }));

/** Kolom milik item; kalau kolomnya sudah dihapus (mis. di perangkat lain), jatuh ke kolom pertama. */
export const colOf = (item, cols) => (cols.some((c) => c.id === item.col) ? item.col : cols[0].id);

export const byOrd = (a, b) => (a.ord || 0) - (b.ord || 0) || a.created - b.created;

export const onBoard = (items, boardId) => items.filter((i) => i.type !== 'board' && !i.deleted && !i.archived && i.board === boardId);

/** { [colId]: item[] } terurut. */
export function groupByCol(items, boardId, cols) {
  const g = Object.fromEntries(cols.map((c) => [c.id, []]));
  for (const i of onBoard(items, boardId)) g[colOf(i, cols)].push(i);
  for (const k in g) g[k].sort(byOrd);
  return g;
}

export const ordBetween = (a, b) => (a == null && b == null ? 1000 : a == null ? b - 1000 : b == null ? a + 1000 : (a + b) / 2);
export const GAP_MIN = 1e-6;
