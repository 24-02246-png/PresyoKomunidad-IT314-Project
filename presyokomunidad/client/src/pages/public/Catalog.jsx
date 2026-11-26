import { useSearchParams, Link } from 'react-router-dom';
import { useFetch, Loader, Empty, ErrorBox } from '../../components/ui.jsx';
import { catIcon } from '../../api/client.js';

export default function Catalog() {
  const [sp, setSp] = useSearchParams();
  const q = sp.get('q') || ''; const categoryId = sp.get('categoryId') || ''; const sort = sp.get('sort') || 'name';
  const set = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); setSp(n); };
  const cats = useFetch('/categories'); const { data, loading, error } = useFetch('/commodities', { q, categoryId, sort });
  return (<div className="wrap section"><h1>Commodity catalog</h1>
    <div className="filters">
      <label>Search<input value={q} onChange={(e) => set('q', e.target.value)} placeholder="Product name" /></label>
      <label>Category<select value={categoryId} onChange={(e) => set('categoryId', e.target.value)}><option value="">All categories</option>{(cats.data || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Sort by<select value={sort} onChange={(e) => set('sort', e.target.value)}><option value="name">Name</option><option value="category">Category</option><option value="newest">Newest</option></select></label></div>
    <ErrorBox error={error} />{loading ? <Loader /> : !data || !data.length ? <Empty>No commodities match your search.</Empty> :
      <div className="grid g3">{data.map((c) => <div className="card comm" key={c.id}>
        <div className="pic">{c.image_url ? <img src={c.image_url} alt={c.name} /> : <span aria-hidden="true">{catIcon(c.category)}</span>}</div>
        <h3>{c.name}</h3><span className="muted">{c.category}</span><p style={{ margin: 0 }}>{c.description}</p>
        <div className="muted">Availability: {c.availability}</div>
        {c.variants.map((v) => <div key={v.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '.5rem', alignItems: 'center' }}>
          <span>{v.specification} <span className="muted">per {v.unit}</span></span><Link className="btn sm ghost" to={'/compare?variantId=' + v.id}>Compare</Link></div>)}
      </div>)}</div>}</div>);
}
