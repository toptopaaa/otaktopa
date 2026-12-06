import { timingSafeEqual } from 'node:crypto';

/** Cek header x-app-key. Return true kalau lolos; kalau tidak, response sudah dikirim. */
export function guard(req, res) {
  const expected = process.env.APP_KEY;
  if (!expected) {
    res.status(503).json({ error: 'not_configured', message: 'APP_KEY belum diisi di Vercel.' });
    return false;
  }
  const got = Buffer.from(String(req.headers['x-app-key'] || ''));
  const want = Buffer.from(expected);
  if (got.length !== want.length || !timingSafeEqual(got, want)) {
    res.status(401).json({ error: 'unauthorized', message: 'App Key salah atau belum diisi.' });
    return false;
  }
  return true;
}
