export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export function relTime(ts) {
  const s = Math.max(1, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return 'baru saja';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} menit lalu`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} jam lalu`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} hari lalu`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return `${mo} bulan lalu`;
  return `${Math.floor(mo / 12)} tahun lalu`;
}

export function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

const URL_RE = /https?:\/\/[^\s<>"')\]]+/gi;
export const extractUrls = (text) => [...(text || '').matchAll(URL_RE)].map((m) => m[0].replace(/[.,;:!?]+$/, ''));
export const isOnlyUrl = (text) => /^https?:\/\/\S+$/i.test((text || '').trim());

const TRACKING = /^(utm_.+|fbclid|gclid|igshid|mc_cid|mc_eid|ref_src)$/i;
/** Buang parameter pelacak supaya link bersih dan deteksi duplikat akurat. */
export function cleanUrl(raw) {
  try {
    const u = new URL(raw);
    for (const k of [...u.searchParams.keys()]) {
      if (TRACKING.test(k) || (k === 'si' && /(youtu|spotify)/.test(u.hostname))) u.searchParams.delete(k);
    }
    return u.href.replace(/\/$/, u.pathname === '/' && !u.search && !u.hash ? '' : '/');
  } catch {
    return raw;
  }
}

export const normalizeTag = (t) =>
  String(t || '')
    .toLowerCase()
    .replace(/^#/, '')
    .replace(/[,\s]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);

/** Pisahkan #tag dari teks. Fragment URL (a.com/x#bagian) tidak ikut terhitung. */
export function parseTags(text) {
  const tags = [];
  const body = (text || '').replace(/(^|\s)#([\p{L}\p{N}_-]+)/gu, (_, sp, t) => {
    const n = normalizeTag(t);
    if (n && !tags.includes(n)) tags.push(n);
    return sp;
  });
  return { body: body.replace(/[ \t]+\n/g, '\n').trim(), tags };
}

export function highlight(text, query) {
  const q = (query || '').trim();
  if (!q) return [text];
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return [text];
  return [text.slice(0, i), { mark: text.slice(i, i + q.length) }, text.slice(i + q.length)];
}

export function download(filename, text, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
