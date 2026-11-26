import { useState } from 'react';
import { useFetch, Loader, Empty, ErrorBox, StatusBadge, DemoBadge, useToast } from '../../components/ui.jsx';
import VariantSelect, { useCommodities } from '../../components/VariantSelect.jsx';
import api, { errMsg, peso, dt } from '../../api/client.js';

export default function Store() {
  const toast = useToast(); const coms = useCommodities(); const mine = useFetch('/price-submissions/mine');
  const [f, setF] = useState({ variantId: '', price: '', observedOn: new Date().toISOString().slice(0, 10) }); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const v = (() => { for (const c of coms.data || []) for (const x of c.variants) if (String(x.id) === String(f.variantId)) return { ...x, name: c.name }; return null; })();
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (!f.variantId) return setErr('Choose a commodity.');
    if (!(+f.price > 0)) return setErr('Enter a price greater than 0.');
    setBusy(true);
    try { await api.post('/price-submissions', { ...f, price: +f.price }); toast('Price submitted. It is pending administrator review.'); setF({ ...f, price: '' }); mine.reload(); }
    catch (x) { setErr(errMsg(x)); } finally { setBusy(false); }
  };
  const d = mine.data;
  return (<div className="wrap section"><h1>Store portal</h1>
    <ErrorBox error={mine.error} />{mine.loading ? <Loader /> : !d || !d.establishment ? <Empty>Your account is not assigned to an establishment yet. Ask an administrator to assign one.</Empty> : <>
      <div className="card"><b>{d.establishment.name}</b><div className="muted">{d.establishment.barangay}, Batangas City · {d.establishment.address}</div></div>
      <div className="grid g2 sp"><div className="card"><h2>Submit a price</h2><form className="grid" onSubmit={submit}>
        <VariantSelect commodities={coms.data} value={f.variantId} onChange={(x) => setF({ ...f, variantId: x })} />
        {v && <div className="muted">Specification: <b>{v.specification}</b> · Unit: <b>{v.unit}</b> (fixed so prices stay comparable)</div>}
        <label>Current selling price (₱ per {v ? v.unit : 'unit'})<input type="number" step="0.01" min="0.01" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></label>
        <label>Observation date<input type="date" max={new Date().toISOString().slice(0, 10)} value={f.observedOn} onChange={(e) => setF({ ...f, observedOn: e.target.value })} /></label>
        <ErrorBox error={err} /><button className="btn" disabled={busy}>Submit for review</button></form></div>
        <div className="card"><h2>Approved listings</h2>{!d.approved.length ? <Empty>No approved prices yet.</Empty> : <div className="tbl-wrap"><table><tbody>{d.approved.map((a, i) => <tr key={i}><td>{a.commodity} · {a.specification}</td><td className="num">{peso(a.price)} / {a.unit}</td><td>{a.observed_on}</td></tr>)}</tbody></table></div>}</div></div>
      <h2 className="sp">My submissions</h2>{!d.submissions.length ? <Empty>You have not submitted any prices.</Empty> :
        <div className="tbl-wrap"><table><thead><tr><th>Commodity</th><th className="num">Price</th><th>Observed</th><th>Status</th><th>Reviewer note</th></tr></thead>
          <tbody>{d.submissions.map((s) => <tr key={s.id}><td>{s.commodity} · {s.specification} ({s.unit}) <DemoBadge demo={s.is_demo} /></td><td className="num">{peso(s.price)}</td><td>{s.observed_on}</td><td><StatusBadge status={s.status} /></td>
            <td>{s.status === 'rejected' ? s.rejection_reason : s.status === 'approved' ? 'Approved ' + dt(s.reviewed_at) : 'Waiting for review'}</td></tr>)}</tbody></table></div>}</>}</div>);
}
