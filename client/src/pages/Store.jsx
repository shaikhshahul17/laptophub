import { useEffect, useState } from 'react'; import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api'; import { track } from '../track'; import Hero from './Hero'; import ProductCard from './ProductCard';
export default function Store({ add }) {
  const q = useSearchParams()[0].get('q') || ''; // the header search box puts the word in the address (/?q=dell)
  const [items, setItems] = useState([]); const [all, setAll] = useState([]); const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (q) track('search', { term: q });
    api(`/products?q=${encodeURIComponent(q)}`).then((d) => { setItems(d); if (!q) setAll(d); }).catch(() => {}).finally(() => setLoading(false));
  }, [q]);
  return (<>
    {!q && <Hero items={all} />}
    <div id="laptops" className="d-flex flex-wrap align-items-center justify-content-between gap-2 my-4">
      <h4 className="h5 mb-0">{q ? `Results for "${q}"` : 'All laptops'} <span className="text-body-secondary small">({items.length})</span></h4>
      {q && <Link to="/" className="btn btn-sm btn-outline-secondary">Clear search</Link>}
    </div>
    <div className="row g-3 g-md-4">
      {items.map((p) => <div key={p.id} className="col-6 col-md-4 col-xl-3"><ProductCard p={p} add={add} /></div>)}
      {!loading && !items.length && <p className="text-body-secondary">{q ? 'No laptops match your search. Try another name or brand.' : 'No laptops found.'}</p>}
    </div></>);
}