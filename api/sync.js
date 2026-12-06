import { guard } from './_lib/guard.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  if (!guard(req, res)) return;

  const { APPS_SCRIPT_URL, APPS_SCRIPT_SECRET } = process.env;
  if (!APPS_SCRIPT_URL || !APPS_SCRIPT_SECRET) {
    return res.status(503).json({
      error: 'not_configured',
      message: 'APPS_SCRIPT_URL / APPS_SCRIPT_SECRET belum diisi di Vercel. App tetap jalan lokal.',
    });
  }

  let body = req.body || {};
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  }
  const action = body.action === 'ping' ? 'ping' : 'sync';

  try {
    // text/plain = "simple request", tidak butuh preflight di sisi Google
    const r = await fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'content-type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        secret: APPS_SCRIPT_SECRET,
        action,
        since: Number(body.since) || 0,
        changes: Array.isArray(body.changes) ? body.changes : [],
      }),
      redirect: 'follow',
      signal: AbortSignal.timeout(25000),
    });
    const text = await r.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return res.status(502).json({
        error: 'bad_response',
        message: 'Apps Script tidak mengembalikan JSON. Cek deployment: Execute as "Me", akses "Anyone", dan sudah deploy versi terbaru.',
      });
    }
    if (!data.ok) return res.status(502).json({ error: data.error || 'script_error', message: data.message || data.error });
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json(data);
  } catch (e) {
    return res.status(504).json({ error: 'timeout', message: String(e?.message || e) });
  }
}
