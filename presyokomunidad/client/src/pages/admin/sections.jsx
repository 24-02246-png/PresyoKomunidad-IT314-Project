import { useState } from 'react';
import { useFetch, Loader, Empty, ErrorBox, StatusBadge, DemoBadge, Trend, Confirm, useToast } from '../../components/ui.jsx';
import VariantSelect, { useCommodities } from '../../components/VariantSelect.jsx';
import api, { errMsg, peso, dt, typeLabel } from '../../api/client.js';
import { BarC } from '../../components/charts.jsx';

const useAct = (reload) => {
  const toast = useToast();
  return async (fn, ok) => { try { const r = await fn(); toast(ok || (r && r.data && r.data.message) || 'Done.'); reload && reload(); return true; } catch (e) { toast(errMsg(e), 'error'); return false; } };
};

export function Overview({ go }) {
  const kpi = useFetch('/analytics/kpis'); const latest = useFetch('/prices/latest', { limit: 6 }); const ch = useFetch('/analytics/changes'); const low = useFetch('/analytics/lowest');
  const k = kpi.data;
  if (kpi.loading) return <Loader />;
  return (<div><h1>Dashboard</h1><ErrorBox error={kpi.error} />
    {k && <div className="grid g4"><div className="kpi"><b>{k.establishments}</b><span>Participating establishments (Batangas City)</span></div><div className="kpi"><b>{k.commodities}</b><span>Monitored commodities</span></div>
      <div className="kpi"><b>{k.approvedPrices}</b><span>Approved price records</span></div><div className="kpi" style={{ cursor: 'pointer' }} onClick={() => go('submissions')}><b>{k.pending}</b><span>Pending submissions (open)</span></div></div>}
    <div className="grid g2 sp">
      <div className="card"><h3>Most recently updated prices</h3>{!latest.data || !latest.data.length ? <Empty>None yet.</Empty> : latest.data.map((r) => <div key={r.id} style={{ padding: '.3rem 0', borderBottom: '1px solid var(--line)' }}>{r.commodity} · {r.specification}: <b>{peso(r.price)}</b>/{r.unit}<div className="muted">{r.establishment} · {dt(r.approved_at)}</div></div>)}</div>
      <div className="card"><h3>Highest price increases</h3>{!ch.data || !ch.data.length ? <Empty>Needs 2+ observations.</Empty> : ch.data.filter((r) => r.pct > 0).slice(0, 5).map((r, i) => <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '.3rem 0' }}><span>{r.commodity} · {r.specification}<div className="muted">{r.establishment}</div></span><Trend value={r.pct} /></div>)}</div>
      <div className="card"><h3>Lowest comparable prices</h3>{!low.data || !low.data.length ? <Empty>None yet.</Empty> : low.data.slice(0, 6).map((r) => <div key={r.variant_id} style={{ padding: '.3rem 0' }}>{r.commodity} · {r.specification}: <b>{peso(r.price)}</b><div className="muted">{r.establishment} (of {r.comparable} stores)</div></div>)}</div>
      <div className="card"><h3>Establishments per barangay</h3>{k && k.perBarangay.length ? <BarC height={220} labels={k.perBarangay.map((b) => b.name)} sets={[{ label: 'Establishments', data: k.perBarangay.map((b) => b.count) }]} /> : <Empty>None yet.</Empty>}</div></div></div>);
}

export function Users() {
  const { data, loading, error, reload } = useFetch('/admin/users'); const ests = useFetch('/establishments', { all: 1 }); const act = useAct(reload);
  const [q, setQ] = useState(''); const rows = (data || []).filter((u) => (u.full_name + u.email).toLowerCase().includes(q.toLowerCase()));
  const save = (u, patch) => act(() => api.patch('/admin/users/' + u.id, { role: u.role, establishmentId: u.establishment_id, isActive: !!u.is_active, ...patch }));
  return (<div><h1>User management</h1><div className="filters"><label>Search<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or email" /></label></div>
    <ErrorBox error={error} />{loading ? <Loader /> : !rows.length ? <Empty>No users found.</Empty> : <div className="tbl-wrap"><table><thead><tr><th>User</th><th>Role</th><th>Establishment (store reps)</th><th>Status</th></tr></thead>
      <tbody>{rows.map((u) => <tr key={u.id}><td><b>{u.full_name}</b> <DemoBadge demo={u.is_demo} /><div className="muted">{u.email}</div></td>
        <td><select value={u.role} onChange={(e) => { const r = e.target.value; if (r === 'store_rep' && !u.establishment_id) return act(() => Promise.reject({ message: 'Pick an establishment first.' })); save(u, { role: r }); }}><option value="consumer">Consumer</option><option value="store_rep">Store representative</option><option value="admin">Administrator</option></select></td>
        <td><select value={u.establishment_id || ''} onChange={(e) => save({ ...u, role: 'store_rep' }, { role: 'store_rep', establishmentId: e.target.value })}><option value="">None</option>{(ests.data || []).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></td>
        <td><button className={'btn sm ' + (u.is_active ? 'ghost' : '')} onClick={() => save(u, { isActive: !u.is_active })}>{u.is_active ? 'Deactivate' : 'Activate'}</button></td></tr>)}</tbody></table></div>}</div>);
}

const blankE = { name: '', type: 'grocery', barangayId: '', address: '', contact: '' };
export function Establishments() {
  const [f, setF] = useState({}); const { data, loading, error, reload } = useFetch('/establishments', { all: 1, ...f }); const brgys = useFetch('/establishments/barangays'); const act = useAct(reload);
  const [form, setForm] = useState(null); const [confirm, setConfirm] = useState(null);
  const save = async (e) => { e.preventDefault(); const ok = await act(() => form.id ? api.put('/establishments/' + form.id, form) : api.post('/establishments', form), form.id ? 'Establishment updated.' : 'Establishment added.'); if (ok) setForm(null); };
  return (<div><h1>Establishments</h1><p className="muted">All establishments must be located in Batangas City.</p>
    <div className="filters"><label>Name<input onChange={(e) => setF({ ...f, q: e.target.value })} /></label>
      <label>Barangay<select onChange={(e) => setF({ ...f, barangayId: e.target.value })}><option value="">All</option>{(brgys.data || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
      <button className="btn" onClick={() => setForm({ ...blankE })}>Add establishment</button></div>
    {form && <form className="card grid g3" onSubmit={save}><h3 style={{ gridColumn: '1/-1' }}>{form.id ? 'Edit' : 'Add'} establishment</h3>
      <label>Name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
      <label>Type<select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}><option value="public_market">Public market</option><option value="grocery">Grocery</option><option value="supermarket">Supermarket</option><option value="sari_sari">Sari-sari store</option></select></label>
      <label>Barangay<select required value={form.barangayId} onChange={(e) => setForm({ ...form, barangayId: e.target.value })}><option value="">Choose…</option>{(brgys.data || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
      <label>Complete address<input required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></label>
      <label>Contact (optional)<input value={form.contact || ''} onChange={(e) => setForm({ ...form, contact: e.target.value })} /></label>
      <div className="row-actions" style={{ alignItems: 'flex-end' }}><button className="btn">Save</button><button type="button" className="btn ghost" onClick={() => setForm(null)}>Cancel</button></div></form>}
    <ErrorBox error={error} />{loading ? <Loader /> : !data || !data.length ? <Empty>No establishments.</Empty> : <div className="tbl-wrap sp"><table><thead><tr><th>Name</th><th>Type</th><th>Barangay</th><th>Address</th><th>Status</th><th /></tr></thead>
      <tbody>{data.map((e) => <tr key={e.id}><td><b>{e.name}</b> <DemoBadge demo={e.is_demo} /></td><td>{typeLabel(e.type)}</td><td>{e.barangay}</td><td>{e.address}</td><td><span className={'badge ' + (e.is_active ? 'b-approved' : 'b-off')}>{e.is_active ? 'Active' : 'Inactive'}</span></td>
        <td><div className="row-actions"><button className="btn sm ghost" onClick={() => setForm({ id: e.id, name: e.name, type: e.type, barangayId: e.barangay_id, address: e.address, contact: e.contact })}>Edit</button>
          <button className="btn sm" onClick={() => setConfirm(e)}>{e.is_active ? 'Deactivate' : 'Activate'}</button></div></td></tr>)}</tbody></table></div>}
    <Confirm open={!!confirm} title="Change participation status" message={confirm && `${confirm.is_active ? 'Deactivate' : 'Activate'} ${confirm.name}? ${confirm.is_active ? 'Its prices will leave public comparisons and analytics.' : ''}`}
      onNo={() => setConfirm(null)} onYes={async () => { await act(() => api.patch(`/establishments/${confirm.id}/status`, { isActive: !confirm.is_active })); setConfirm(null); }} />
  </div>);
}

export function Commodities() {
  const coms = useCommodities(); const cats = useFetch('/categories'); const units = useFetch('/units'); const act = useAct(coms.reload);
  const [form, setForm] = useState(null); const [vf, setVf] = useState({});
  const upload = async (id, file) => { if (!file) return; const fd = new FormData(); fd.append('image', file); await act(() => api.post(`/commodities/${id}/image`, fd), 'Photo uploaded.'); };
  const save = async (e) => { e.preventDefault(); const ok = await act(() => form.id ? api.put('/commodities/' + form.id, form) : api.post('/commodities', { ...form, variants: form.spec ? [{ specification: form.spec, unit: form.unit }] : [] }), 'Commodity saved.'); if (ok) setForm(null); };
  return (<div><h1>Commodities</h1><p><button className="btn" onClick={() => setForm({ name: '', categoryId: '', description: '', imageUrl: '', availability: 'available', spec: '', unit: 'kg' })}>Add commodity</button></p>
    {form && <form className="card grid g3" onSubmit={save}>
      <label>Name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
      <label>Category<select required value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}><option value="">Choose…</option>{(cats.data || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Availability<select value={form.availability} onChange={(e) => setForm({ ...form, availability: e.target.value })}><option value="available">Available</option><option value="limited">Limited</option><option value="unavailable">Unavailable</option></select></label>
      <label>Description<input value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
      <label>Image URL (optional)<input value={form.imageUrl || ''} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} /></label>
      {!form.id && <><label>First variant specification<input required value={form.spec} onChange={(e) => setForm({ ...form, spec: e.target.value })} placeholder="e.g. Well-milled" /></label>
        <label>Unit<select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>{(units.data || []).map((u) => <option key={u}>{u}</option>)}</select></label></>}
      <div className="row-actions" style={{ alignItems: 'flex-end' }}><button className="btn">Save</button><button type="button" className="btn ghost" onClick={() => setForm(null)}>Cancel</button></div></form>}
    <ErrorBox error={coms.error} />{coms.loading ? <Loader /> : <div className="tbl-wrap sp"><table><thead><tr><th>Commodity</th><th>Category</th><th>Variants (specification / unit)</th><th /></tr></thead>
      <tbody>{(coms.data || []).map((c) => <tr key={c.id}><td>{c.image_url && <img src={c.image_url} alt="" style={{ width: 64, height: 44, objectFit: 'cover', borderRadius: 4, display: 'block', marginBottom: 4 }} />}<b>{c.name}</b><div className="muted">{c.availability}</div></td><td>{c.category}</td>
        <td>{c.variants.map((v) => <div key={v.id}>{v.specification} / {v.unit}</div>)}
          <div className="row-actions" style={{ marginTop: '.3rem' }}><input placeholder="New specification" style={{ width: 150 }} value={(vf[c.id] || {}).s || ''} onChange={(e) => setVf({ ...vf, [c.id]: { ...(vf[c.id] || {}), s: e.target.value } })} />
            <select value={(vf[c.id] || {}).u || 'kg'} onChange={(e) => setVf({ ...vf, [c.id]: { ...(vf[c.id] || {}), u: e.target.value } })}>{(units.data || []).map((u) => <option key={u}>{u}</option>)}</select>
            <button className="btn sm" onClick={() => act(() => api.post(`/commodities/${c.id}/variants`, { specification: (vf[c.id] || {}).s, unit: (vf[c.id] || {}).u || 'kg' }), 'Variant added.')}>Add variant</button></div></td>
        <td><button className="btn sm ghost" onClick={() => setForm({ id: c.id, name: c.name, categoryId: c.category_id, description: c.description, imageUrl: c.image_url, availability: c.availability })}>Edit</button> <label className="btn sm" style={{ cursor: 'pointer' }}>Photo<input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => upload(c.id, e.target.files[0])} /></label></td></tr>)}</tbody></table></div>}</div>);
}

export function Submissions() {
  const [status, setStatus] = useState('pending'); const [q, setQ] = useState('');
  const { data, loading, error, reload } = useFetch('/price-submissions', { status, q }); const act = useAct(reload);
  const [rej, setRej] = useState(null); const [reason, setReason] = useState(''); const [ok, setOk] = useState(null);
  return (<div><h1>Price submissions</h1>
    <div className="filters"><label>Status<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="">All</option></select></label>
      <label>Search<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Commodity or store" /></label></div>
    <ErrorBox error={error} />{loading ? <Loader /> : !data || !data.length ? <Empty>No submissions in this view.</Empty> : <div className="tbl-wrap"><table><thead><tr><th>Commodity</th><th>Store</th><th className="num">Price</th><th>Observed</th><th>Submitted by</th><th>Status</th><th /></tr></thead>
      <tbody>{data.map((s) => <tr key={s.id}><td>{s.commodity} · {s.specification} ({s.unit}) <DemoBadge demo={s.is_demo} /></td><td>{s.establishment}<div className="muted">{s.barangay}</div></td><td className="num">{peso(s.price)}</td><td>{s.observed_on}</td><td>{s.submitted_by_name}<div className="muted">{dt(s.created_at)}</div></td>
        <td><StatusBadge status={s.status} />{s.status !== 'pending' && <div className="muted">{s.reviewed_by_name} {dt(s.reviewed_at)}{s.rejection_reason ? ' · ' + s.rejection_reason : ''}</div>}</td>
        <td>{s.status === 'pending' && <div className="row-actions"><button className="btn sm" onClick={() => setOk(s)}>Approve</button><button className="btn sm danger" onClick={() => { setRej(s); setReason(''); }}>Reject</button></div>}</td></tr>)}</tbody></table></div>}
    <Confirm open={!!ok} title="Approve price" message={ok && `Approve ${peso(ok.price)} for ${ok.commodity} at ${ok.establishment}? It becomes public immediately.`} yesLabel="Approve"
      onNo={() => setOk(null)} onYes={async () => { await act(() => api.patch(`/price-submissions/${ok.id}/approve`)); setOk(null); }} />
    {rej && <div className="modal-bg" role="dialog" aria-modal="true"><div className="modal"><h3>Reject submission</h3><label>Reason (required, visible to the store)<textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
      <div className="row"><button className="btn ghost" onClick={() => setRej(null)}>Cancel</button><button className="btn danger" onClick={async () => { if (await act(() => api.patch(`/price-submissions/${rej.id}/reject`, { reason }))) setRej(null); }}>Reject</button></div></div></div>}</div>);
}

export function PriceHistory() {
  const coms = useCommodities(); const [variantId, setVariantId] = useState('');
  const { data, loading, error } = useFetch('/price-history', { variantId }, !!variantId);
  return (<div><h1>Price history</h1><p className="muted">History is append-only: approved observations are never edited or overwritten. Demo records can be removed in System settings.</p>
    <div className="filters"><VariantSelect commodities={coms.data} value={variantId} onChange={setVariantId} /></div>
    <ErrorBox error={error} />{!variantId ? <Empty>Choose a commodity.</Empty> : loading ? <Loader /> : !data || !data.length ? <Empty>No history.</Empty> :
      <div className="tbl-wrap"><table><thead><tr><th>Observed</th><th>Store</th><th className="num">Price</th><th>Approved at</th><th>Data</th></tr></thead>
        <tbody>{[...data].reverse().map((r) => <tr key={r.id}><td>{r.observed_on}</td><td>{r.establishment}</td><td className="num">{peso(r.price)}</td><td>{dt(r.approved_at)}</td><td>{r.is_demo ? <DemoBadge demo /> : 'Verified'}</td></tr>)}</tbody></table></div>}</div>);
}

export function Reports() {
  const toast = useToast(); const [type, setType] = useState('weekly'); const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const { data, loading, error } = useFetch('/reports', { type, date });
  const dl = async (fmt) => {
    try { const r = await api.get(`/reports/${fmt}`, { params: { type, date }, responseType: 'blob' }); const a = document.createElement('a'); a.href = URL.createObjectURL(r.data); a.download = `presyo-${type}-${date}.${fmt}`; a.click(); URL.revokeObjectURL(a.href); }
    catch (e) { toast(errMsg(e), 'error'); }
  };
  return (<div><h1>Reports and exports</h1>
    <div className="filters"><label>Type<select value={type} onChange={(e) => setType(e.target.value)}><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label>
      <label>Date within period<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <button className="btn" onClick={() => dl('csv')}>Download CSV</button><button className="btn gold" onClick={() => dl('pdf')}>Download PDF</button></div>
    <ErrorBox error={error} />{loading ? <Loader /> : data && <><p><b>{data.city}</b> · Reporting period <b>{data.periodStart} to {data.periodEnd}</b> · Generated {data.generatedAt}{data.hasDemo && <> · <DemoBadge demo /> includes demonstration data</>}</p>
      {!data.rows.length ? <Empty>No approved price observations in this period.</Empty> : <div className="tbl-wrap"><table><thead><tr><th>Commodity</th><th>Establishment</th><th>Barangay</th><th className="num">Avg</th><th className="num">Low</th><th className="num">High</th><th className="num">Previous</th><th className="num">Current</th><th>Change</th><th className="num">Obs.</th><th>Latest update</th></tr></thead>
        <tbody>{data.rows.map((r, i) => <tr key={i}><td>{r.commodity} · {r.specification} ({r.unit})<div className="muted">{r.category}</div></td><td>{r.establishment}</td><td>{r.barangay}</td><td className="num">{peso(r.average)}</td><td className="num">{peso(r.lowest)}</td><td className="num">{peso(r.highest)}</td>
          <td className="num">{r.previous == null ? 'N/A' : peso(r.previous)}</td><td className="num">{peso(r.current)}</td><td><Trend value={r.pctChange} /></td><td className="num">{r.observations}</td><td>{dt(r.latestUpdate)}</td></tr>)}</tbody></table></div>}</>}</div>);
}

export function Logs() {
  const { data, loading, error } = useFetch('/admin/logs'); const em = useFetch('/admin/email-log');
  return (<div><h1>Activity logs</h1><ErrorBox error={error} />{loading ? <Loader /> : !data || !data.length ? <Empty>No activity.</Empty> : <div className="tbl-wrap"><table><thead><tr><th>Time</th><th>User</th><th>Action</th><th>Details</th><th>IP</th></tr></thead>
    <tbody>{data.map((l) => <tr key={l.id}><td>{dt(l.created_at)}</td><td>{l.full_name || 'System'}</td><td>{l.action}</td><td>{l.details}</td><td>{l.ip}</td></tr>)}</tbody></table></div>}
    <h2 className="sp">Email notification log</h2><p className="muted">“not_configured” means no SMTP service is set up, so no email was sent.</p>
    {!em.data || !em.data.length ? <Empty>No email events.</Empty> : <div className="tbl-wrap"><table><thead><tr><th>Time</th><th>Recipient</th><th>Event</th><th>Status</th></tr></thead><tbody>{em.data.map((m) => <tr key={m.id}><td>{dt(m.created_at)}</td><td>{m.recipient}</td><td>{m.event}</td><td>{m.status}</td></tr>)}</tbody></table></div>}</div>);
}

export function Settings() {
  const { data, loading, reload } = useFetch('/settings'); const cov = useFetch('/admin/coverage'); const act = useAct(() => { reload(); cov.reload(); });
  const [f, setF] = useState(null); const [nb, setNb] = useState(''); const [confirm, setConfirm] = useState(false);
  const s = f || (data && data.settings) || {}; const names = [['system_name', 'System name'], ['tagline', 'Tagline'], ['contact_email', 'Contact email'], ['contact_phone', 'Contact phone'], ['contact_address', 'Contact address'], ['coverage_notice', 'Coverage notice']];
  if (loading) return <Loader />;
  return (<div><h1>System settings</h1>
    <form className="card grid g2" onSubmit={(e) => { e.preventDefault(); act(() => api.put('/admin/settings', s)); }}>{names.map(([k, l]) => <label key={k}>{l}<input value={s[k] || ''} onChange={(e) => setF({ ...s, [k]: e.target.value })} /></label>)}<div><button className="btn">Save settings</button></div></form>
    <h2 className="sp">Coverage and barangays</h2>
    <p className="muted">Enabled coverage: {(cov.data ? cov.data.areas : []).filter((a) => a.is_enabled).map((a) => `${a.city}, ${a.province}`).join('; ')}. Batangas City is the only enabled area in this release. Verify barangay names against the official city list.</p>
    <div className="filters"><label>New barangay<input value={nb} onChange={(e) => setNb(e.target.value)} /></label><button className="btn" onClick={async () => { if (await act(() => api.post('/admin/barangays', { name: nb }), 'Barangay added.')) setNb(''); }}>Add</button></div>
    <div className="tbl-wrap"><table><thead><tr><th>Barangay</th><th>Verified</th></tr></thead><tbody>{(cov.data ? cov.data.barangays : []).map((b) => <tr key={b.id}><td>{b.name}</td>
      <td><button className={'btn sm ' + (b.is_verified ? '' : 'ghost')} onClick={() => act(() => api.patch(`/admin/barangays/${b.id}/verify`, { isVerified: !b.is_verified }))}>{b.is_verified ? 'Verified' : 'Mark verified'}</button></td></tr>)}</tbody></table></div>
    <h2 className="sp">Demonstration data</h2><p>Replace the demo dataset with real, verified submissions by removing all demo stores, users, and prices.</p>
    <button className="btn danger" onClick={() => setConfirm(true)}>Remove all demo data</button>
    <Confirm open={confirm} danger yesLabel="Remove demo data" title="Remove all demo data?" message="This permanently deletes every DEMO establishment, user, submission and price record. Real records are kept."
      onNo={() => setConfirm(false)} onYes={async () => { await act(() => api.delete('/admin/demo-data')); setConfirm(false); }} /></div>);
}
