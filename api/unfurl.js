import { guard } from './_lib/guard.js';
import { parseHtml } from './_lib/meta.js';
import { safeFetch, readHead } from './_lib/safefetch.js';

const UA_BROWSER =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const UA_SOCIAL = 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uafaq.php)';

async function tryOnce(url, ua) {
  const { res, finalUrl } = await safeFetch(url, { ua });
  const type = (res.headers.get('content-type') || '').toLowerCase();

  if (type.startsWith('image/')) {
    res.body?.cancel().catch(() => {});
    const name = decodeURIComponent(new URL(finalUrl).pathname.split('/').pop() || '');
    return { url: finalUrl, title: name, description: '', image: finalUrl, favicon: '', site: new URL(finalUrl).hostname.replace(/^www\./, '') };
  }
  if (!type.includes('html') && !type.includes('xml')) {
    res.body?.cancel().catch(() => {});
    const name = decodeURIComponent(new URL(finalUrl).pathname.split('/').pop() || '');
    return { url: finalUrl, title: name, description: type.split(';')[0], image: '', favicon: '', site: new URL(finalUrl).hostname.replace(/^www\./, '') };
  }
  const html = await readHead(res);
  return { url: finalUrl, ...parseHtml(html, finalUrl) };
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'method_not_allowed' });
  if (!guard(req, res)) return;

  const url = String(req.query.url || '').trim();
  if (!url) return res.status(400).json({ error: 'bad_request', message: 'Parameter url kosong.' });

  try {
    let meta = await tryOnce(url, UA_BROWSER);
    if (!meta.title && !meta.image) {
      // beberapa situs hanya memberi OG tag ke bot sosial media
      try {
        const alt = await tryOnce(url, UA_SOCIAL);
        if (alt.title || alt.image) meta = alt;
      } catch {}
    }
    res.setHeader('Cache-Control', 'private, max-age=3600');
    return res.status(200).json(meta);
  } catch (e) {
    const status = e.status || (e.name === 'TimeoutError' ? 504 : 502);
    return res.status(status).json({ error: 'unfurl_failed', message: e.message || 'Gagal mengambil preview' });
  }
}
