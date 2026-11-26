import axios from 'axios';
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });
api.interceptors.request.use((c) => { const t = localStorage.getItem('pk_token'); if (t) c.headers.Authorization = 'Bearer ' + t; return c; });
api.interceptors.response.use((r) => r, (e) => {
  if (e.response && e.response.status === 401 && localStorage.getItem('pk_token')) {
    localStorage.removeItem('pk_token'); localStorage.removeItem('pk_user'); window.location.href = '/login';
  }
  return Promise.reject(e);
});
export const errMsg = (e) => (e && e.response && e.response.data && e.response.data.message) || (e && e.message) || 'Something went wrong.';
export const peso = (n) => (n == null ? 'Unavailable' : '₱' + Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
export const pct = (n) => (n == null ? 'N/A' : (n > 0 ? '+' : '') + Number(n).toFixed(1) + '%');
export const pctChange = (prev, cur) => { prev = Number(prev); cur = Number(cur); return !isFinite(prev) || !isFinite(cur) || prev === 0 ? null : ((cur - prev) / prev) * 100; };
export const dt = (s) => (s ? String(s).replace('T', ' ').slice(0, 16) : '—');
export const typeLabel = (t) => ({ public_market: 'Public market', grocery: 'Grocery', supermarket: 'Supermarket', sari_sari: 'Sari-sari store' }[t] || t);
export const catIcon = (n = '') => (n.startsWith('Rice') ? '🌾' : n.startsWith('Meat') ? '🍗' : n.startsWith('Fish') ? '🐟' : n.startsWith('Veg') ? '🥬' : n.startsWith('Fruit') ? '🍌' : n.startsWith('Eggs') ? '🥚' : n.startsWith('Sugar') ? '🍬' : n.startsWith('Cooking') ? '🫙' : '🧺');
export default api;
