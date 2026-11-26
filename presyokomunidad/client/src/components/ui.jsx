import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { errMsg, pct } from '../api/client.js';

export function useFetch(url, params, enabled = true) {
  const [s, set] = useState({ data: null, loading: enabled, error: null });
  const key = JSON.stringify(params || {});
  const load = useCallback(() => {
    if (!enabled) { set({ data: null, loading: false, error: null }); return; }
    set((x) => ({ ...x, loading: true, error: null }));
    api.get(url, { params: JSON.parse(key) }).then((r) => set({ data: r.data, loading: false, error: null }))
      .catch((e) => set({ data: null, loading: false, error: errMsg(e) }));
  }, [url, key, enabled]);
  useEffect(() => { load(); }, [load]);
  return { ...s, reload: load };
}

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const toast = useCallback((message, type = 'ok') => {
    const id = Math.random(); setItems((x) => [...x, { id, message, type }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 4500);
  }, []);
  return <ToastCtx.Provider value={toast}>{children}
    <div className="toasts" role="status" aria-live="polite">{items.map((i) => <div key={i.id} className={'toast ' + i.type}>{i.message}</div>)}</div></ToastCtx.Provider>;
}

export const Loader = () => <div className="center"><span className="loader" role="status" aria-label="Loading" /></div>;
export const Empty = ({ children }) => <div className="empty">{children}</div>;
export const ErrorBox = ({ error }) => (error ? <div className="err" role="alert">{error}</div> : null);
export const StatusBadge = ({ status }) => <span className={'badge b-' + status}>{status.charAt(0).toUpperCase() + status.slice(1)}</span>;
export const DemoBadge = ({ demo }) => (demo ? <span className="badge b-demo" title="Demonstration data, not a verified real-world price">DEMO</span> : null);
export const Trend = ({ value }) => {
  if (value == null) return <span className="trend na">Not enough data</span>;
  if (Math.abs(value) < 0.5) return <span className="trend flat">● Stable</span>;
  return value > 0 ? <span className="trend up">▲ {pct(value)}</span> : <span className="trend down">▼ {pct(value)}</span>;
};
export function Confirm({ open, title, message, onYes, onNo, yesLabel = 'Confirm', danger }) {
  if (!open) return null;
  return <div className="modal-bg" role="dialog" aria-modal="true" aria-label={title}><div className="modal">
    <h3>{title}</h3><p>{message}</p>
    <div className="row"><button className="btn ghost" onClick={onNo}>Cancel</button><button className={'btn' + (danger ? ' danger' : '')} onClick={onYes}>{yesLabel}</button></div></div></div>;
}
export const varLabel = (v) => `${v.commodity} · ${v.specification} (per ${v.unit})`;
