import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useFetch, Loader, Empty, Trend, DemoBadge } from '../../components/ui.jsx';
import { catIcon, peso, dt } from '../../api/client.js';
import { BarC } from '../../components/charts.jsx';

export default function Home() {
  const nav = useNavigate(); const [q, setQ] = useState('');
  const cats = useFetch('/categories'); const latest = useFetch('/prices/latest', { limit: 8 });
  const est = useFetch('/establishments'); const kpi = useFetch('/analytics/kpis'); const ch = useFetch('/analytics/changes');
  const low = useFetch('/analytics/lowest');
  const k = kpi.data;
  return (<>
    <section className="hero"><div className="wrap">
      <h1>Know the price before you go to market.</h1>
      <p>Compare approved prices of everyday goods across participating stores and public markets in Batangas City, Batangas, and track how they move over time.</p>
      <form className="search" onSubmit={(e) => { e.preventDefault(); nav('/catalog?q=' + encodeURIComponent(q)); }}>
        <input aria-label="Search commodities" placeholder="Search rice, eggs, cooking oil…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn gold">Search</button></form>
      <div className="row-actions"><Link to="/compare" className="btn gold">Compare prices</Link><Link to="/budget" className="btn ghost">Plan my budget</Link></div>
      {low.data && low.data.length > 0 && <><p className="muted" style={{ color: '#cfe3d5', marginTop: '1.5rem', marginBottom: 0 }}>Lowest comparable prices right now in Batangas City</p>
        <div className="tags">{low.data.slice(0, 6).map((t) => <div className="tag" key={t.variant_id}><small>{t.commodity} · {t.specification}</small><b>{peso(t.price)}<small style={{ display: 'inline' }}> /{t.unit}</small></b><small>{t.establishment}, {t.barangay}</small></div>)}</div></>}
    </div></section>

    <section className="section"><div className="wrap"><h2>Shop by category</h2>
      {cats.loading ? <Loader /> : <div className="grid g3">{(cats.data || []).map((c) => <Link key={c.id} to={'/catalog?categoryId=' + c.id} className="catcard"><span className="emoji">{catIcon(c.name)}</span><div><b>{c.name}</b><div className="muted">{c.commodity_count} commodities</div></div></Link>)}</div>}</div></section>

    <section className="section" style={{ background: '#fff' }}><div className="wrap"><h2>Latest approved prices</h2>
      {latest.loading ? <Loader /> : !latest.data || !latest.data.length ? <Empty>No approved prices yet.</Empty> :
        <div className="tbl-wrap"><table><thead><tr><th>Commodity</th><th>Store</th><th>Barangay</th><th className="num">Price</th><th>Updated</th></tr></thead>
          <tbody>{latest.data.map((r) => <tr key={r.id}><td>{r.commodity} · {r.specification}</td><td>{r.establishment} <DemoBadge demo={r.is_demo} /></td><td>{r.barangay}</td><td className="num">{peso(r.price)} / {r.unit}</td><td>{dt(r.approved_at)}</td></tr>)}</tbody></table></div>}
      <p className="muted sp">Only approved prices are shown. A listed price does not guarantee that the item is in stock.</p></div></section>

    <section className="section"><div className="wrap grid g2">
      <div><h2>Price movement</h2>
        {ch.loading ? <Loader /> : !ch.data || !ch.data.length ? <Empty>Not enough price history yet to show trends.</Empty> :
          <div className="card">{[...ch.data.slice(0, 3), ...ch.data.slice(-3)].filter((x, i, a) => a.indexOf(x) === i).map((r, i) => <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', padding: '.4rem 0', borderBottom: '1px solid var(--line)' }}><span>{r.commodity} · {r.specification}<br /><span className="muted">{r.establishment}</span></span><Trend value={r.pct} /></div>)}</div>}</div>
      <div><h2>Participating stores</h2>
        {est.loading ? <Loader /> : !est.data || !est.data.length ? <Empty>No participating stores yet.</Empty> :
          <div className="card"><p><b>{est.data.length}</b> registered establishments in Batangas City</p>{est.data.slice(0, 5).map((e) => <div key={e.id} style={{ padding: '.3rem 0' }}>{e.name} <DemoBadge demo={e.is_demo} /><span className="muted"> · {e.barangay}</span></div>)}<Link to="/stores">View all stores</Link></div>}</div>
    </div></section>

    <section className="section" style={{ background: '#fff' }}><div className="wrap"><h2>Analytics preview</h2>
      {k && <div className="grid g4"><div className="kpi"><b>{k.commodities}</b><span>Commodities</span></div><div className="kpi"><b>{k.establishments}</b><span>Participating stores</span></div><div className="kpi"><b>{k.approvedPrices}</b><span>Approved price records</span></div><div className="kpi"><b>{k.categories}</b><span>Categories monitored</span></div></div>}
      {k && k.perBarangay.length > 0 && <div className="card sp"><h3>Stores per barangay</h3><BarC labels={k.perBarangay.map((b) => b.name)} sets={[{ label: 'Stores', data: k.perBarangay.map((b) => b.count) }]} height={220} /></div>}
      <p className="sp"><Link className="btn" to="/analytics">Open full analytics</Link> {k && k.lastUpdate && <span className="muted">Latest approved update: {dt(k.lastUpdate)}</span>}</p></div></section></>);
}
