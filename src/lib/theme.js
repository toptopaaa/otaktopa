const KEY = 'ok_theme';
export const getTheme = () => localStorage.getItem(KEY) || 'system';
export const isDark = () => document.documentElement.classList.contains('dark');

export function setTheme(t) {
  localStorage.setItem(KEY, t);
  applyTheme();
  window.dispatchEvent(new Event('ok-theme'));
}
export function applyTheme() {
  const t = getTheme();
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);
