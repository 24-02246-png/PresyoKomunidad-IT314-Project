import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useFetch, Loader, Empty, ErrorBox, DemoBadge } from '../../components/ui.jsx';
import VariantSelect, { useCommodities } from '../../components/VariantSelect.jsx';
import { peso, dt, typeLabel } from '../../api/client.js';

export default function Compare() {
  const [sp, setSp] = useSearchParams(); const variantId = sp.get('variantId') || '';
  const [sort, setSort] = useState('low'); const [barangayId, setBarangayId] = useState('');
  const coms = useCommodities(); const brgys = useFetch('/establishments/barangays');
  const { data, loading, error } = useFetch('/prices/compare', { variantId, barangayId }, !!variantId);
  const rows = data ? [...data.rows].sort((a, b) => sort === 'low' ? a.price - b.price : sort === 'high' ? b.price - a.price : sort === 'name' ? a.establishment.localeCompare(b.establishment) : String(b.approved_at).localeCompare(String(a.approved_at))) : [];
  return (<div className="wrap section"><h1>Compare prices by store</h1>
    <div className="filters">
      <VariantSelect commodities={coms.data} value={variantId} onChange={(v) => setSp(v ? { variantId: v } : {})} label="Commodity and specification" />
      <label>Barangay<select value={barangayId} onChange={(e) => setBarangayId(e.target.value)}><option value="">All barangays</option>{(brgys.data || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
      <label>Sort by<select value={sort} onChange={(e) => setSort(e.target.value)}><option value="low">Lowest price</option><option value="high">Highest price</option><option value="name">Store name</option><option value="recent">Most recently updated</option></select></label></div>
    <ErrorBox error={error} />
    {!variantId ? <Empty>Choose a commodity to see approved prices across participating stores.</Empty> : loading ? <Loader /> : !data ? null : !rows.length ? <Empty>No approved prices for this item yet.</Empty> : <>
      <p>Comparing <b>{data.variant.commodity} · {data.variant.specification}</b>, priced per <b>{data.variant.unit}</b>. {data.comparable < 2 ? 'Only one store has a price, so there is nothing to compare yet.' : <>Lowest: <b>{peso(data.lowest)}</b>, highest: <b>{peso(data.highest)}</b>.</>}</p>
      <div className="tbl-wrap"><table><thead><tr><th>Store</th><th>Barangay / address</th><th className="num">Price</th><th>Unit</th><th>Specification</th><th>Last updated</th><th>Indicator</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.establishment_id} className={r.isLowest ? 'best' : ''}>
          <td><b>{r.establishment}</b> <DemoBadge demo={r.is_demo} /><div className="muted">{typeLabel(r.type)}</div></td><td>{r.barangay}<div className="muted">{r.address}</div></td>
          <td className="num"><b>{peso(r.price)}</b></td><td>{data.variant.unit}</td><td>{data.variant.specification}</td><td>{dt(r.approved_at)}<div className="muted">observed {r.observed_on}</div></td>
          <td>{r.isLowest ? <span className="badge b-lowest">Lowest listed</span> : data.lowest != null && data.comparable > 1 ? <span className="muted">+{peso(r.price - data.lowest)}</span> : '—'}</td></tr>)}</tbody></table></div></>}
    <div className="note">The lowest listed price does not guarantee the item is available. Stores without an approved price for this item are not shown. Prices are compared only for the same specification and unit.</div></div>);
}
