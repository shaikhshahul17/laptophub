import { api } from './api';
// Tells the server what visitors do: which laptop they open and what they search for.
// It never slows or breaks the page: errors are ignored, and each thing is reported once per browser tab session.
export function track(type, data = {}) {
  try {
    const key = `track:${type}:${data.productId || data.term}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    api('/activity', { method: 'POST', body: { type, ...data } }).catch(() => {});
  } catch { /* storage can be blocked in private mode */ }
}