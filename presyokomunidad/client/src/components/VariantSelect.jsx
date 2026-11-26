import { useFetch } from './ui.jsx';
// One dropdown of commodity variants (specification + unit), grouped by category.
export function useCommodities(params) { return useFetch('/commodities', params); }
export default function VariantSelect({ value, onChange, label = 'Commodity', allowEmpty, commodities }) {
  const groups = {};
  (commodities || []).forEach((c) => { (groups[c.category] = groups[c.category] || []).push(c); });
  return (<label>{label}
    <select value={value || ''} onChange={(e) => onChange(e.target.value)}>
      {allowEmpty ? <option value="">{allowEmpty}</option> : <option value="">Choose…</option>}
      {Object.entries(groups).map(([cat, list]) => <optgroup key={cat} label={cat}>
        {list.flatMap((c) => c.variants.map((v) => <option key={v.id} value={v.id}>{c.name} · {v.specification} (per {v.unit})</option>))}</optgroup>)}
    </select></label>);
}
