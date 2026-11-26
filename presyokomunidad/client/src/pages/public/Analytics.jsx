import { useState } from 'react';
import { useFetch, Loader, Empty, ErrorBox, Trend } from '../../components/ui.jsx';
import { useCommodities } from '../../components/VariantSelect.jsx';
import { BarC, LineC } from '../../components/charts.jsx';
import { peso, dt } from '../../api/client.js';

const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
const label = (r) => `${r.commodity} · ${r.specification}`;

export default function Analytics() {
  const [f, setF] = useState({ commodityId: '', categoryId: '', establishmentId: '', barangayId: '', from: '', to: '', variantId: '', source: '' });
  const set = (k, v) => setF((x) => ({ ...x, [k]: v, ...(k === 'commodityId' ? { variantId: '' } : {}) }));
  const { variantId: _v, ...gen } = f;
  const coms = useCommodities(); const cats = useFetch('/categories'); const ests = useFetch('/establishments'); const brgys = useFetch('/establishments/barangays');
  const kpi = useFetch('/analytics/kpis'); const avg = useFetch('/analytics/averages', gen); const chg = useFetch('/analytics/changes', gen);
  const cat = useFetch('/analytics/categories', gen);
  const tr = useFetch('/analytics/trends', f, !!f.variantId); const bg = useFetch('/analytics/barangays', f, !!f.variantId);
  const cmp = useFetch('/prices/compare', { variantId: f.variantId }, !!f.variantId);
  const k = kpi.data; const variants = (coms.data || []).filter((c) => !f.commodityId || String(c.id) === f.commodityId).flatMap((c) => c.variants.map((v) => ({ ...v, name: c.name })));
  const preset = (n) => setF((x) => ({ ...x, from: n ? daysAgo(n) : '', to: '' }));
  const A = avg.data || [];
  return (<div><h1>Business analytics: Batangas City</h1>
    <p className="muted">All figures come from approved price records of participating, active establishments. Averages are computed per commodity specification and unit, never across different units.</p>
    <div className="card"><div className="filters" style={{ marginBottom: 0 }}>
      <label>Commodity<select value={f.commodityId} onChange={(e) => set('commodityId', e.target.value)}><option value="">All</option>{(coms.data || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Specification (for trends)<select value={f.variantId} onChange={(e) => set('variantId', e.target.value)}><option value="">Choose…</option>{variants.map((v) => <option key={v.id} value={v.id}>{v.name} · {v.specification} ({v.unit})</option>)}</select></label>
      <label>Category<select value={f.categoryId} onChange={(e) => set('categoryId', e.target.value)}><option value="">All</option>{(cats.data || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Establishment<select value={f.establishmentId} onChange={(e) => set('establishmentId', e.target.value)}><option value="">All</option>{(ests.data || []).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
      <label>Barangay<select value={f.barangayId} onChange={(e) => set('barangayId', e.target.value)}><option value="">All</option>{(brgys.data || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
      <label>From<input type="date" value={f.from} onChange={(e) => set('from', e.target.value)} /></label>
      <label>To<input type="date" value={f.to} onChange={(e) => set('to', e.target.value)} /></label>
      <label>Monitoring period<select onChange={(e) => preset(+e.target.value)} defaultValue="0"><option value="0">All time</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="365">Last 12 months</option></select></label>
      <label>Data<select value={f.source} onChange={(e) => set('source', e.target.value)}><option value="">All data</option><option value="verified">Verified only</option><option value="demo">Demo only</option></select></label>
      <button className="btn ghost" onClick={() => setF({ commodityId: '', categoryId: '', establishmentId: '', barangayId: '', from: '', to: '', variantId: '', source: '' })}>Reset</button></div></div>

    {k && <div className="grid g4 sp"><div className="kpi"><b>{k.commodities}</b><span>Monitored commodities</span></div><div className="kpi"><b>{k.establishments}</b><span>Active establishments in {k.city}</span></div>
      <div className="kpi"><b>{k.approvedPrices}</b><span>Approved price records</span></div><div className="kpi"><b>{k.pending}</b><span>Pending submissions</span></div>
      <div className="kpi"><b>{k.categories}</b><span>Categories with prices</span></div><div className="kpi"><b style={{ fontSize: '1.1rem' }}>{dt(k.lastUpdate)}</b><span>Latest approved update</span></div></div>}
    <ErrorBox error={avg.error} />
    {avg.loading ? <Loader /> : !A.length ? <div className="sp"><Empty>No approved records match these filters, so no statistics are shown.</Empty></div> : <div className="grid g2 sp">
      <div className="card"><h3>Average price per commodity</h3><BarC horizontal height={Math.max(260, A.length * 26)} labels={A.map((r) => `${label(r)} /${r.unit}`)} sets={[{ label: 'Average (₱)', data: A.map((r) => r.avg) }]} /></div>
      <div className="card"><h3>Lowest and highest recorded prices</h3><BarC horizontal height={Math.max(260, A.length * 40)} labels={A.map((r) => `${label(r)} /${r.unit}`)} sets={[{ label: 'Lowest (₱)', data: A.map((r) => r.min) }, { label: 'Highest (₱)', data: A.map((r) => r.max) }]} /></div>
      <div className="card"><h3>Categories with the highest average prices</h3><BarC labels={(cat.data || []).map((c) => c.name)} sets={[{ label: 'Average (₱)', data: (cat.data || []).map((c) => c.avg) }]} />
        <p className="muted">Categories mix different units, so treat this as indicative only.</p></div>
      <div className="card"><h3>Percentage price increases and decreases</h3>
        {!chg.data || !chg.data.length ? <Empty>Needs at least 2 approved observations per store.</Empty> : <BarC horizontal height={Math.max(260, Math.min(chg.data.length, 14) * 30)} labels={[...chg.data.slice(0, 7), ...chg.data.slice(-7)].filter((x, i, a) => a.indexOf(x) === i).map((r) => `${label(r)} @ ${r.establishment}`)}
          sets={[{ label: 'Change (%)', data: [...chg.data.slice(0, 7), ...chg.data.slice(-7)].filter((x, i, a) => a.indexOf(x) === i).map((r) => r.pct), colors: [...chg.data.slice(0, 7), ...chg.data.slice(-7)].filter((x, i, a) => a.indexOf(x) === i).map((r) => (r.pct > 0 ? '#b42318' : '#16a34a')) }]} />}</div>
      <div className="card"><h3>Monthly price trend</h3>{!f.variantId ? <Empty>Choose a specification above to see its monthly trend.</Empty> : tr.loading ? <Loader /> : tr.data && tr.data.months.length < 2 ? <Empty>Fewer than 2 months of data, so no trend is claimed.</Empty> :
        <LineC labels={(tr.data ? tr.data.months : []).map((m) => m.month)} sets={[{ label: 'Average (₱)', data: (tr.data ? tr.data.months : []).map((m) => m.avg) }]} />}</div>
      <div className="card"><h3>Price comparison by store</h3>{!f.variantId ? <Empty>Choose a specification above.</Empty> : !cmp.data || !cmp.data.rows.length ? <Empty>No approved prices for this item.</Empty> :
        <BarC labels={cmp.data.rows.map((r) => r.establishment)} sets={[{ label: `Current price per ${cmp.data.variant.unit} (₱)`, data: cmp.data.rows.map((r) => r.price) }]} />}</div>
      <div className="card"><h3>Barangay-level comparison</h3>{!f.variantId ? <Empty>Choose a specification above.</Empty> : !bg.data || bg.data.length < 2 ? <Empty>Needs approved prices from at least 2 barangays for a fair comparison.</Empty> :
        <BarC labels={bg.data.map((b) => b.name)} sets={[{ label: 'Average (₱)', data: bg.data.map((b) => b.avg) }]} />}</div>
      <div className="card"><h3>Establishments with price records, per barangay</h3>{k && k.perBarangay.length ? <BarC labels={k.perBarangay.map((b) => b.name)} sets={[{ label: 'Active establishments', data: k.perBarangay.map((b) => b.count) }]} /> : <Empty>No data.</Empty>}</div>
      <div className="card" style={{ gridColumn: '1/-1' }}><h3>Price changes (latest vs previous approved observation)</h3>
        {!chg.data || !chg.data.length ? <Empty>No commodity has two approved observations in this selection, so no change is reported.</Empty> :
          <div className="tbl-wrap"><table><thead><tr><th>Commodity</th><th>Store</th><th className="num">Previous</th><th className="num">Current</th><th>Change</th></tr></thead>
            <tbody>{chg.data.slice(0, 15).map((r, i) => <tr key={i}><td>{label(r)} /{r.unit}</td><td>{r.establishment}<div className="muted">{r.barangay}</div></td><td className="num">{peso(r.previous)}</td><td className="num">{peso(r.current)}</td><td><Trend value={r.pct} /></td></tr>)}</tbody></table></div>}</div>
    </div>}</div>);
}
