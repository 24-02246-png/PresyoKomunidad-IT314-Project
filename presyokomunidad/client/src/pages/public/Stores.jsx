import { useState } from 'react';
import { useFetch, Loader, Empty, ErrorBox, DemoBadge } from '../../components/ui.jsx';
import { dt, typeLabel } from '../../api/client.js';

export default function Stores() {
  const [f, setF] = useState({ barangayId: '', type: '', q: '' }); const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const brgys = useFetch('/establishments/barangays'); const { data, loading, error } = useFetch('/establishments', f);
  return (<div className="wrap section"><h1>Participating establishments in Batangas City</h1>
    <p className="muted">Only stores and markets registered with PresyoKomunidad appear here. This is not a list of every establishment in Batangas City.</p>
    <div className="filters">
      <label>Barangay<select value={f.barangayId} onChange={(e) => set('barangayId', e.target.value)}><option value="">All barangays</option>{(brgys.data || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
      <label>Type<select value={f.type} onChange={(e) => set('type', e.target.value)}><option value="">All types</option><option value="public_market">Public market</option><option value="grocery">Grocery</option><option value="supermarket">Supermarket</option><option value="sari_sari">Sari-sari store</option></select></label>
      <label>Name<input value={f.q} onChange={(e) => set('q', e.target.value)} placeholder="Search by name" /></label></div>
    <ErrorBox error={error} />{loading ? <Loader /> : !data || !data.length ? <Empty>No participating establishments match your filters.</Empty> :
      <div className="tbl-wrap"><table><thead><tr><th>Establishment</th><th>Type</th><th>Barangay</th><th>Address</th><th>Contact</th><th>Status</th><th>Latest price update</th></tr></thead>
        <tbody>{data.map((e) => <tr key={e.id}><td><b>{e.name}</b> <DemoBadge demo={e.is_demo} /></td><td>{typeLabel(e.type)}</td><td>{e.barangay}, {e.city}</td><td>{e.address}</td><td>{e.contact || 'Not provided'}</td>
          <td><span className="badge b-approved">Participating</span></td><td>{e.latest_update ? dt(e.latest_update) : 'No approved prices yet'}</td></tr>)}</tbody></table></div>}</div>);
}
