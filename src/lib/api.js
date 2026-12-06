const KEY = 'ok_key';
export const getKey = () => localStorage.getItem(KEY) || '';
export const setKey = (k) => localStorage.setItem(KEY, String(k || '').trim());

async function call(path, { method = 'GET', body, signal } = {}) {
  const res = await fetch(path, {
    method,
    signal,
    headers: { 'x-app-key': getKey(), ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {}
  if (!res.ok) {
    const hint = res.status === 404 ? 'Endpoint /api tidak ada. Jalankan lewat "vercel dev" atau deploy ke Vercel.' : '';
    const err = new Error(data?.message || data?.error || hint || `HTTP ${res.status}`);
    err.status = res.status;
    err.code = data?.error;
    throw err;
  }
  return data;
}

export const unfurl = (url) => call('/api/unfurl?url=' + encodeURIComponent(url));
export const syncApi = (since, changes) => call('/api/sync', { method: 'POST', body: { since, changes } });
export const pingApi = () => call('/api/sync', { method: 'POST', body: { action: 'ping' } });
