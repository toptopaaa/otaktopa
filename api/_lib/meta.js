const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };

export function decodeEntities(s = '') {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => safeChar(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => safeChar(parseInt(d, 10)))
    .replace(/&([a-z]+|#39);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}

function safeChar(code) {
  try {
    return String.fromCodePoint(code);
  } catch {
    return '';
  }
}

function parseAttrs(str) {
  const out = {};
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
  for (const m of str.matchAll(re)) out[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  return out;
}

const clean = (s, max) => decodeEntities(String(s || '')).replace(/\s+/g, ' ').trim().slice(0, max);

function abs(href, base) {
  if (!href) return '';
  try {
    const u = new URL(decodeEntities(href), base);
    if (u.protocol === 'http:') u.protocol = 'https:'; // hindari mixed content
    return u.protocol === 'https:' ? u.href : '';
  } catch {
    return '';
  }
}

/** Ambil title, deskripsi, gambar, favicon, nama situs dari HTML. */
export function parseHtml(html, baseUrl) {
  const metas = {};
  for (const m of html.matchAll(/<meta\s+([^>]+?)\/?>/gi)) {
    const a = parseAttrs(m[1]);
    const key = (a.property || a.name || a.itemprop || '').toLowerCase();
    if (key && a.content != null && !(key in metas)) metas[key] = a.content;
  }

  const links = [];
  for (const m of html.matchAll(/<link\s+([^>]+?)\/?>/gi)) links.push(parseAttrs(m[1]));
  const rel = (name) => links.find((l) => (l.rel || '').toLowerCase().split(/\s+/).includes(name) && l.href);

  const titleTag = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1];
  const iconLink = rel('apple-touch-icon') || rel('icon') || rel('shortcut');
  let host = '';
  try {
    host = new URL(baseUrl).hostname.replace(/^www\./, '');
  } catch {}

  const image =
    metas['og:image:secure_url'] || metas['og:image'] || metas['twitter:image'] || metas['twitter:image:src'] || rel('image_src')?.href || '';

  return {
    title: clean(metas['og:title'] || metas['twitter:title'] || titleTag, 300),
    description: clean(metas['og:description'] || metas['twitter:description'] || metas['description'], 500),
    image: abs(image, baseUrl),
    favicon: abs(iconLink?.href, baseUrl) || abs('/favicon.ico', baseUrl),
    site: clean(metas['og:site_name'] || host, 80),
  };
}
