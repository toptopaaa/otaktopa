import { useEffect, useState } from 'react';

export function parseHash(h = location.hash) {
  const p = h.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (p[0] === 'all') return { name: 'all' };
  if (p[0] === 'tasks') return { name: 'tasks' };
  if (p[0] === 'archive') return { name: 'archive' };
  if (p[0] === 'boards') return { name: 'boards' };
  if (p[0] === 'board' && p[1]) return { name: 'board', id: decodeURIComponent(p[1]) };
  if (p[0] === 'tag' && p[1]) return { name: 'tag', tag: decodeURIComponent(p[1]) };
  return { name: 'dashboard' };
}
export const hrefFor = (name, arg) =>
  name === 'dashboard' ? '#/' : name === 'tag' || name === 'board' ? `#/${name}/${encodeURIComponent(arg)}` : `#/${name}`;

export function useRoute() {
  const [r, setR] = useState(parseHash());
  useEffect(() => {
    const on = () => setR(parseHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return r;
}
