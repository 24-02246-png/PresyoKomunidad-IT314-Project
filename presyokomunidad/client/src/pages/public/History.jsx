import { useState } from 'react';
import { useFetch, Loader, Empty, ErrorBox, Trend, DemoBadge } from '../../components/ui.jsx';
import VariantSelect, { useCommodities } from '../../components/VariantSelect.jsx';
import { LineC } from '../../components/charts.jsx';
import { peso, pctChange } from '../../api/client.js';

const weekKey = (s) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
const keyFn = { daily: (s) => s, weekly: weekKey, monthly: (s) => s.slice(0, 7) };

export default function History() {
  const [variantId, setVariantId] = useState(''); const [estId, setEstId] = useState(''); const [period, setPeriod] = useState('weekly');
  const coms = useCommodities(); const ests = useFetch('/establishments');
  const { data, loading, error } = useFetch('/price-history', { variantId, establishmentId: estId }, !!variantId);
  const groups = {};
  (data || []).forEach((r) => { const k = keyFn[period](r.observed_on); (groups[k] = groups[k] || []).push(r); });
  const rows = Object.keys(groups).sort().map((k) => { const g = groups[k]; return { key: k, avg: g.reduce((a, r) => a + r.price, 0) / g.length, n: g.length, demo: g.some((r) => r.is_demo) }; })
    .map((r, i, a) => ({ ...r, prev: i ? a[i - 1].avg : null }));
  const first = rows[0]; const last = rows[rows.length - 1];
  const overall = rows.length >= 2 ? pctChange(first.avg, last.avg) : null;
  return (<div className="wrap section"><h1>Price history and trends</h1>
    <div className="filters"><VariantSelect commodities={coms.data} value={variantId} onChange={setVariantId} />
      <label>Store<select value={estId} onChange={(e) => setEstId(e.target.value)}><option value="">All stores (average)</option>{(ests.data || []).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
      <label>Group by<select value={period} onChange={(e) => setPeriod(e.target.value)}><option value="daily">Day</option><option value="weekly">Week</option><option value="monthly">Month</option></select></label></div>
    <ErrorBox error={error} />
    {!variantId ? <Empty>Choose a commodity to see its approved price history.</Empty> : loading ? <Loader /> : !rows.length ? <Empty>No approved history for this selection.</Empty> : <>
      <div className="card"><div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '.5rem' }}><b>Overall change across {rows.length} {period} periods</b><Trend value={overall} /></div>
        {rows.length < 3 && <p className="muted">Only {rows.length} period(s) of data. A trend needs at least 3 to be reliable.</p>}
        <LineC labels={rows.map((r) => r.key)} sets={[{ label: 'Average price (₱)', data: rows.map((r) => Math.round(r.avg * 100) / 100) }]} /></div>
      <div className="tbl-wrap sp"><table><thead><tr><th>Period</th><th className="num">Previous</th><th className="num">Current</th><th>Change</th><th className="num">Observations</th></tr></thead>
        <tbody>{[...rows].reverse().map((r) => <tr key={r.key}><td>{r.key} <DemoBadge demo={r.demo} /></td><td className="num">{r.prev == null ? 'N/A' : peso(r.prev)}</td><td className="num">{peso(r.avg)}</td><td><Trend value={pctChange(r.prev, r.avg)} /></td><td className="num">{r.n}</td></tr>)}</tbody></table></div></>}</div>);
}
