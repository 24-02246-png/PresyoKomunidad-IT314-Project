import { useState } from 'react';
import { Loader, Empty, DemoBadge, ErrorBox, useToast } from '../../components/ui.jsx';
import VariantSelect, { useCommodities } from '../../components/VariantSelect.jsx';
import api, { errMsg, peso } from '../../api/client.js';

export default function Budget() {
  const coms = useCommodities(); const toast = useToast();
  const [pick, setPick] = useState(''); const [qty, setQty] = useState(1); const [items, setItems] = useState([]);
  const [res, setRes] = useState(null); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const info = (id) => { for (const c of coms.data || []) for (const v of c.variants) if (v.id === +id) return { ...v, name: c.name }; return null; };
  const add = () => {
    if (!pick) return toast('Choose a commodity first.', 'error');
    if (!(+qty > 0)) return toast('Quantity must be greater than 0.', 'error');
    setItems((x) => x.some((i) => i.variantId === +pick) ? x.map((i) => i.variantId === +pick ? { ...i, qty: +qty } : i) : [...x, { variantId: +pick, qty: +qty }]);
    setPick(''); setQty(1); setRes(null);
  };
  const calc = async () => {
    setBusy(true); setError('');
    try { setRes((await api.post('/prices/budget', { items })).data); } catch (e) { setError(errMsg(e)); } finally { setBusy(false); }
  };
  const lowest = res && res.establishments.find((e) => e.id === res.lowestId);
  return (<div className="wrap section"><h1>Household budget and savings calculator</h1>
    <div className="card"><div className="filters" style={{ marginBottom: 0 }}>
      <VariantSelect commodities={coms.data} value={pick} onChange={setPick} label="Commodity and specification" />
      <label>Quantity<input type="number" min="0.01" step="0.01" value={qty} onChange={(e) => setQty(e.target.value)} style={{ width: 110 }} /></label>
      <button className="btn" onClick={add}>Add to list</button></div></div>
    <h2 className="sp">Your list</h2>
    {!items.length ? <Empty>Add commodities and quantities to estimate your grocery cost.</Empty> : <>
      <div className="tbl-wrap"><table><thead><tr><th>Commodity</th><th>Unit</th><th>Quantity</th><th /></tr></thead><tbody>{items.map((i) => { const v = info(i.variantId); return <tr key={i.variantId}>
        <td>{v ? `${v.name} · ${v.specification}` : i.variantId}</td><td>{v && v.unit}</td>
        <td><input type="number" min="0.01" step="0.01" value={i.qty} style={{ width: 100 }} onChange={(e) => { setItems((x) => x.map((y) => y.variantId === i.variantId ? { ...y, qty: +e.target.value } : y)); setRes(null); }} /></td>
        <td><button className="btn sm danger" onClick={() => { setItems((x) => x.filter((y) => y.variantId !== i.variantId)); setRes(null); }}>Remove</button></td></tr>; })}</tbody></table></div>
      <p><button className="btn gold" onClick={calc} disabled={busy || items.some((i) => !(i.qty > 0))}>Calculate estimate</button></p></>}
    <ErrorBox error={error} />{busy && <Loader />}
    {res && <><h2>Estimated totals by store</h2>
      {lowest ? <div className="note"><b>Lowest comparable total: {peso(lowest.total)}</b> at {lowest.name}. {res.savings != null ? <>Potential savings versus the highest comparable store: <b>{peso(res.savings)}</b>.</> : 'Only one store has all your items priced, so no savings comparison is possible.'}</div>
        : <div className="note">No single store has approved prices for every item on your list, so no complete total can be compared.</div>}
      <div className="grid g2">{res.establishments.map((e) => <div className="card" key={e.id} style={e.id === res.lowestId ? { borderColor: 'var(--g5)', borderWidth: 2 } : {}}>
        <h3>{e.name} <DemoBadge demo={e.isDemo} /></h3><div className="muted">{e.barangay}</div>
        <table><thead><tr><th>Item</th><th className="num">Qty</th><th className="num">Unit price</th><th className="num">Subtotal</th></tr></thead><tbody>{e.lines.map((l) => { const v = info(l.variantId); return <tr key={l.variantId}>
          <td>{v && `${v.name} · ${v.specification}`}</td><td className="num">{l.qty} {v && v.unit}</td><td className="num">{peso(l.unitPrice)}</td><td className="num">{peso(l.subtotal)}</td></tr>; })}</tbody></table>
        <p style={{ marginBottom: 0 }}>{e.complete ? <b>Estimated total: {peso(e.total)} {e.id === res.lowestId && <span className="badge b-lowest">Lowest</span>}</b> : <span className="muted">Incomplete: {e.pricedItems} of {e.lines.length} items priced. Total not comparable.</span>}</p></div>)}</div>
      <div className="note">Estimates use the latest approved price records and are subject to change. They do not confirm stock. Items with “Unavailable” have no approved price at that store (not counted as zero), and only stores with every item priced are compared.</div></>}</div>);
}
