import { useState } from 'react'; import { Link } from 'react-router-dom'; import { money } from '../api';

export function Stars({ value = 0, size = '1rem' }) {
  return (<span style={{ fontSize: size }} aria-label={`${value} out of 5 stars`}>{[1, 2, 3, 4, 5].map((i) => (
    <i key={i} className={`bi ${value >= i ? 'bi-star-fill star-on' : value >= i - 0.5 ? 'bi-star-half star-on' : 'bi-star star-off'}`} />))}</span>);
}

// One laptop card. The whole card opens the product page; the Add button adds to the cart.
export default function ProductCard({ p, add }) {
  const [added, setAdded] = useState(false);
  const click = () => { add(p); setAdded(true); setTimeout(() => setAdded(false), 1200); };
  return (<div className="card h-100 pcard fade-in">
    {p.image_url ? <img src={p.image_url} className="card-img-top" alt={p.name} />
      : <div className="card-img-top d-flex align-items-center justify-content-center" style={{ height: 180 }}><i className="bi bi-laptop fs-1" /></div>}
    <div className="card-body d-flex flex-column">
      <h5 className="h6 mb-1"><Link to={`/product/${p.id}`} className="stretched-link text-reset text-decoration-none">{p.name}</Link></h5>
      <p className="text-body-secondary small mb-1">{p.brand}, sold by {p.vendor}</p>
      <div className="small">{p.reviews > 0 ? <><Stars value={p.rating} /> <span className="text-body-secondary">({p.reviews})</span></> : <span className="text-body-secondary">No reviews yet</span>}</div>
      <p className="small mt-2 clamp-2">{p.specs}</p>
      <div className="mt-auto d-flex justify-content-between align-items-center">
        <strong className="fs-5">{money(p.price)}</strong>
        <button className={`btn btn-brand position-relative ${added ? 'btn-pop' : ''}`} style={{ zIndex: 2 }} disabled={p.stock < 1} onClick={click}
          aria-label={p.stock < 1 ? 'Out of stock' : 'Add to cart'}>
          <i className={`bi ${p.stock < 1 ? 'bi-slash-circle' : added ? 'bi-check2' : 'bi-cart-plus'}`} aria-hidden="true" />
          <span className="d-none d-md-inline ms-1">{p.stock < 1 ? 'Out of stock' : added ? 'Added' : 'Add'}</span></button>
      </div></div></div>);
}