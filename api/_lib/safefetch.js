import dns from 'node:dns/promises';
import net from 'node:net';

export function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return (
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    );
  }
  const v = ip.toLowerCase();
  if (v === '::1' || v === '::') return true;
  if (v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe8') || v.startsWith('fe9') || v.startsWith('fea') || v.startsWith('feb')) return true;
  if (v.startsWith('::ffff:')) {
    const rest = v.slice(7);
    return net.isIPv4(rest) ? isPrivateIp(rest) : true; // bentuk hex: blok saja
  }
  return false;
}

/** Lempar error kalau URL bukan http(s) publik. Return URL object. */
export async function assertPublicUrl(input) {
  let u;
  try {
    u = new URL(input);
  } catch {
    throw httpError(400, 'URL tidak valid');
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw httpError(400, 'Hanya http/https');
  if (u.username || u.password) throw httpError(400, 'URL dengan kredensial tidak diizinkan');
  if (u.port && !['80', '443'].includes(u.port)) throw httpError(400, 'Port tidak diizinkan');

  const host = u.hostname.replace(/^\[|\]$/g, '');
  const addrs = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true }).catch(() => []);
  if (!addrs.length) throw httpError(502, 'Domain tidak ditemukan');
  if (addrs.some((a) => isPrivateIp(a.address))) throw httpError(400, 'Alamat privat diblokir');
  return u;
}

export function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

/** fetch dengan validasi di setiap redirect. Return { res, finalUrl }. */
export async function safeFetch(url, { ua, timeout = 7000, maxRedirects = 5, accept } = {}) {
  let current = (await assertPublicUrl(url)).href;
  const signal = AbortSignal.timeout(timeout);
  for (let i = 0; i <= maxRedirects; i++) {
    const res = await fetch(current, {
      redirect: 'manual',
      signal,
      headers: {
        'user-agent': ua,
        accept: accept || 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
        'accept-language': 'id,en;q=0.8',
      },
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      current = (await assertPublicUrl(new URL(res.headers.get('location'), current).href)).href;
      continue;
    }
    return { res, finalUrl: current };
  }
  throw httpError(502, 'Terlalu banyak redirect');
}

/** Baca body sampai </head> atau batas byte, lalu berhenti. */
export async function readHead(res, maxBytes = 800_000) {
  const ct = res.headers.get('content-type') || '';
  const label = (ct.match(/charset=([^;]+)/i) || [])[1]?.trim().replace(/["']/g, '') || 'utf-8';
  let decoder;
  try {
    decoder = new TextDecoder(label);
  } catch {
    decoder = new TextDecoder('utf-8');
  }
  const reader = res.body.getReader();
  let html = '';
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.length;
    const before = html.length;
    html += decoder.decode(value, { stream: true });
    if (html.slice(Math.max(0, before - 8)).search(/<\/head>/i) !== -1 || bytes >= maxBytes) break;
  }
  reader.cancel().catch(() => {});
  return html;
}
