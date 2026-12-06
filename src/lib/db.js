import { openDB } from 'idb';

let dbp;
const db = () => (dbp ??= openDB('otak-kedua', 1, {
  upgrade(d) {
    d.createObjectStore('items', { keyPath: 'id' });
    d.createObjectStore('meta');
  },
}));

export const getAllItems = async () => (await db()).getAll('items');
export async function putItems(items) {
  if (!items.length) return;
  const tx = (await db()).transaction('items', 'readwrite');
  for (const i of items) tx.store.put(i);
  await tx.done;
}
export const getMeta = async (k) => (await db()).get('meta', k);
export const setMeta = async (k, v) => (await db()).put('meta', v, k);
export async function clearAll() {
  const d = await db();
  await Promise.all([d.clear('items'), d.clear('meta')]);
}
