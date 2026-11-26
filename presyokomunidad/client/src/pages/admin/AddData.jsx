import { useState } from 'react';
import { useFetch, useToast } from '../../components/ui.jsx';
import VariantSelect, { useCommodities } from '../../components/VariantSelect.jsx';
import api, { errMsg } from '../../api/client.js';

function parseCsv(text) {
  const rows = []; let row = []; let cur = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some((x) => x.trim() !== '')) rows.push(row); row = []; }
    else cur += c;
  }
  row.push(cur); if (row.some((x) => x.trim() !== '')) rows.push(row);
  return rows;
}
const toObjs = (text) => { const [h, ...r] = parseCsv(text.replace(/^\uFEFF/, '')); const keys = (h || []).map((x) => x.trim().toLowerCase()); return r.map((c) => Object.fromEntries(keys.map((k, i) => [k, (c[i] || '').trim()]))); };

function Importer({ title, help, endpoint, columns }) {
  const toast = useToast(); const [text, setText] = useState(''); const [errors, setErrors] = useState([]); const [busy, setBusy] = useState(false);
  const onFile = async (e) => { const f = e.target.files[0]; if (f) setText(await f.text()); };
  const run = async () => {
    setErrors([]); const rows = toObjs(text);
    if (!rows.length) return toast('Choose a CSV file or paste CSV text first.', 'error');
    setBusy(true);
    try { const r = await api.post(endpoint, { rows }); toast(r.data.message); setText(''); }
    catch (e) { setErrors((e.response && e.response.data && e.response.data.errors) || [errMsg(e)]); toast(errMsg(e), 'error'); } finally { setBusy(false); }
  };
  return (<div className="card sp"><h3>{title}</h3><p className="muted">{help}<br />Columns: <code>{columns}</code></p>
    <input type="file" accept=".csv,text/csv" onChange={onFile} aria-label="CSV file" />
    <label className="sp">Or paste CSV text<textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} /></label>
    {errors.length > 0 && <div className="err sp" role="alert"><b>Problems found:</b><ul style={{ margin: '.3rem 0 0' }}>{errors.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
    <p><button className="btn" onClick={run} disabled={busy}>Import</button></p></div>);
}

export default function AddData() {
  const toast = useToast(); const coms = useCommodities(); const ests = useFetch('/establishments');
  const [f, setF] = useState({ establishmentId: '', variantId: '', price: '', observedOn: new Date().toISOString().slice(0, 10) });
  const submit = async (e) => {
    e.preventDefault();
    try { await api.post('/price-submissions/admin-entry', { ...f, price: +f.price }); toast('Price published.'); setF({ ...f, price: '' }); } catch (x) { toast(errMsg(x), 'error'); }
  };
  return (<div><h1>Add and import data</h1>
    <div className="note">Enter only prices you actually observed or were given by the store. Prices you add here are published immediately as verified records under your administrator name. Remember Admin &gt; Establishments for adding one store at a time, and Admin &gt; Commodities (Photo button) for product pictures.</div>
    <form className="card grid g3" onSubmit={submit}><h3 style={{ gridColumn: '1/-1' }}>Add one price</h3>
      <label>Establishment<select required value={f.establishmentId} onChange={(e) => setF({ ...f, establishmentId: e.target.value })}><option value="">Choose…</option>{(ests.data || []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <VariantSelect commodities={coms.data} value={f.variantId} onChange={(v) => setF({ ...f, variantId: v })} />
      <label>Price (₱ per unit)<input required type="number" step="0.01" min="0.01" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></label>
      <label>Date observed<input required type="date" max={new Date().toISOString().slice(0, 10)} value={f.observedOn} onChange={(e) => setF({ ...f, observedOn: e.target.value })} /></label>
      <div style={{ alignSelf: 'end' }}><button className="btn">Publish price</button></div></form>
    <Importer title="Import stores (CSV)" endpoint="/admin/import-stores" columns="name,type,barangay,address,contact"
      help="Types: public_market, grocery, supermarket, sari_sari. Unknown barangays are created as unverified. Template: database/import-templates/stores_batangas_city.csv" />
    <Importer title="Import prices (CSV)" endpoint="/admin/import-prices" columns="establishment,commodity,specification,unit,price,date"
      help="Names must match registered stores and catalog items exactly. Rows with a blank price are ignored. Date format YYYY-MM-DD. If any row is invalid, nothing is imported. Template: database/import-templates/price_survey_sheet.csv" /></div>);
}
