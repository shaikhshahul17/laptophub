import { useEffect, useState } from 'react'; import { createPortal } from 'react-dom'; import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, money, fmtDate } from '../api'; import ProductCard, { Stars } from './ProductCard'; import { track } from '../track';

const EMI_RATE = 14; // yearly interest % for the EMI estimate; change it to match your bank or finance partner
const TENURES = [3, 6, 9, 12, 18, 24];
const emi = (price, months) => { const r = EMI_RATE / 1200, f = Math.pow(1 + r, months); return (price * r * f) / (f - 1); };

export default function ProductPage({ add, user, cart = [] }) {
  const { id } = useParams(); const nav = useNavigate();
  const [p, setP] = useState(null); const [similar, setSimilar] = useState([]); const [reviews, setReviews] = useState([]);
  const [added, setAdded] = useState(false); const [months, setMonths] = useState(12);
  const [toast, setToast] = useState(''); const [rv, setRv] = useState({ rating: 0, comment: '' }); const [hover, setHover] = useState(0); const [rvErr, setRvErr] = useState('');
  const flash = (t) => { setToast(t); setTimeout(() => setToast(''), 1800); };
  const loadProduct = () => api(`/products/${id}`).then(setP).catch(() => setP(false));
  const loadReviews = () => api(`/products/${id}/reviews`).then(setReviews).catch(() => {});
  useEffect(() => {
    setP(null); window.scrollTo(0, 0);
    loadProduct(); loadReviews(); api(`/products/${id}/similar`).then(setSimilar).catch(() => {});
    track('view', { productId: Number(id) });
  }, [id]);

  async function like() {
    if (!user) return nav('/login');
    try { const r = await api(`/products/${id}/like`, { method: 'POST' }); setP({ ...p, liked: r.liked, likes: r.likes }); } catch (e) { flash(e.message); }
  }
  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) { await navigator.share({ title: p.name, url }); return; }
      await navigator.clipboard.writeText(url); flash('Link copied');
    } catch (e) { if (e.name !== 'AbortError') flash('Copy the link from the address bar'); }
  }
  const addToCart = () => { add(p, 1); setAdded(true); setTimeout(() => setAdded(false), 1400); };
  const inCart = (p && cart.find((i) => i.product.id === p.id)) || null;
  const buyNow = () => { if (!inCart) add(p, 1); nav('/cart'); }; // already in the cart: just go there, do not add it again
  async function submitReview(e) {
    e.preventDefault();
    if (!rv.rating) return setRvErr('Choose a star rating');
    if (rv.comment.trim().length < 5) return setRvErr('Write at least 5 characters');
    try {
      await api(`/products/${id}/reviews`, { method: 'POST', body: { rating: rv.rating, comment: rv.comment.trim() } });
      setRv({ rating: 0, comment: '' }); setRvErr(''); flash('Thanks for your review'); loadReviews(); loadProduct();
    } catch (err) { setRvErr(err.message); }
  }

  if (p === false) return <div className="text-center py-5"><h4>Laptop not found</h4><Link to="/" className="btn btn-brand mt-2">Back to store</Link></div>;
  if (!p) return <p className="text-body-secondary">Loading...</p>;
  const price = Number(p.price), inStock = p.stock > 0;
  const specs = (p.specs || '').split(',').map((s) => s.trim()).filter(Boolean);
  const dist = [5, 4, 3, 2, 1].map((s) => ({ s, n: reviews.filter((r) => r.rating === s).length }));

  return (<div className="fade-in">
    <div className="d-flex align-items-center gap-2 mb-3">
      <button className="btn btn-sm btn-outline-secondary" onClick={() => (window.history.length > 1 ? nav(-1) : nav('/'))}><i className="bi bi-arrow-left" /> Back</button>
      <nav className="small text-body-secondary"><Link to="/">Home</Link> / {p.brand} / {p.name}</nav></div>
    <div className="row g-4 mb-4">
      <div className="col-12 col-md-5"><div className="card p-2 img-zoom">
        {p.image_url ? <img src={p.image_url} alt={p.name} className="w-100 rounded" style={{ maxHeight: 420, objectFit: 'contain' }} />
          : <div className="d-flex align-items-center justify-content-center text-body-secondary" style={{ height: 320 }}><i className="bi bi-laptop display-1" /></div>}
      </div></div>
      <div className="col-12 col-md-7">
        <h2 className="h3 mb-1">{p.name}</h2>
        <div className="text-body-secondary mb-2">{p.brand}, sold by {p.vendor}</div>
        <a href="#reviews" className="text-decoration-none">{p.reviews > 0 ? <><Stars value={p.rating} /> <span className="ms-1">{p.rating} ({p.reviews} reviews)</span></> : 'No reviews yet'}</a>
        <hr />
        <div className="fs-2 fw-semibold">{money(price)}</div>
        <div className="text-body-secondary small mb-2">EMI from {money(emi(price, 24))} per month</div>
        <div className={`mb-3 fw-medium ${inStock ? (p.stock <= 5 ? 'text-warning' : 'text-success') : 'text-danger'}`}>
          {inStock ? (p.stock <= 5 ? `Only ${p.stock} left in stock` : 'In stock') : 'Out of stock'}</div>
        <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
          <button className={`btn btn-brand btn-lg d-none d-md-inline-block ${added ? 'btn-pop' : ''}`} disabled={!inStock} onClick={addToCart}>
            {added ? <><i className="bi bi-check2" /> Added to cart</> : <><i className="bi bi-cart-plus" /> Add to cart</>}</button>
          <button className="btn btn-lg btn-outline-brand d-none d-md-inline-block" disabled={!inStock} onClick={buyNow}><i className="bi bi-lightning-charge" /> Buy now</button>
          <button className={`icon-btn ${p.liked ? 'on' : ''}`} onClick={like} aria-pressed={!!p.liked} aria-label={p.liked ? 'Remove like' : 'Like this laptop'}>
            <i className={`bi ${p.liked ? 'bi-heart-fill' : 'bi-heart'}`} /></button>
          <span className="small text-body-secondary">{p.likes}</span>
          <button className="icon-btn" onClick={share} aria-label="Share this laptop"><i className="bi bi-share" /></button>
        </div>
        {inCart && <div className="small text-body-secondary mb-3"><i className="bi bi-cart-check" aria-hidden="true" /> {inCart.qty} in your cart. <Link to="/cart">View cart</Link></div>}
        <div className="row g-2 mb-3 small text-center">{[['bi-shield-check', 'Brand warranty'], ['bi-truck', 'Tracked delivery'], ['bi-arrow-return-left', '7-day returns']].map(([i, l]) => (
          <div key={l} className="col-4"><div className="card card-body py-2"><i className={`bi ${i} trust-icon`} />{l}</div></div>))}</div>
      </div>
    </div>

    <div className="row g-4 mb-4">
      <div className="col-12 col-lg-6"><div className="card card-body h-100"><h5>About this laptop</h5>
        <ul className="mb-3">{specs.map((s, i) => <li key={i}>{s}</li>)}{!specs.length && <li>No details added yet</li>}</ul>
        <table className="table table-sm mb-0"><tbody>
          <tr><th>Brand</th><td>{p.brand}</td></tr><tr><th>Seller</th><td>{p.vendor}</td></tr>
          <tr><th>Listed on</th><td>{fmtDate(p.created_at)}</td></tr></tbody></table></div></div>
      <div className="col-12 col-lg-6"><div className="card card-body h-100"><h5><i className="bi bi-credit-card me-2" />EMI options</h5>
        <div className="d-flex flex-wrap gap-2 my-2">{TENURES.map((m) => (
          <button key={m} className={`btn btn-sm ${months === m ? 'btn-brand' : 'btn-outline-secondary'}`} onClick={() => setMonths(m)}>{m} months</button>))}</div>
        <div className="fs-4 fw-semibold fade-in" key={months}>{money(emi(price, months))} <span className="fs-6 fw-normal text-body-secondary">per month for {months} months</span></div>
        <div className="small text-body-secondary">Interest at {EMI_RATE}% a year: {money(emi(price, months) * months - price)}. Total payable: {money(emi(price, months) * months)}.</div>
        <div className="small text-body-secondary mt-2">This is an estimate. Your bank or payment provider sets the final EMI.</div></div></div>
    </div>

    <section id="reviews" className="card card-body mb-4"><h4 className="mb-3">Customer reviews</h4>
      <div className="row g-4">
        <div className="col-12 col-md-4">
          <div className="display-5 fw-semibold">{p.reviews > 0 ? p.rating : '-'}<span className="fs-5 text-body-secondary"> / 5</span></div>
          <Stars value={p.rating || 0} size="1.2rem" /><div className="small text-body-secondary mb-3">{p.reviews} reviews</div>
          {dist.map((d) => (<div key={d.s} className="d-flex align-items-center gap-2 small mb-1"><span style={{ width: 28 }}>{d.s} <i className="bi bi-star-fill star-on" /></span>
            <div className="progress flex-grow-1" style={{ height: 8 }}><div className="progress-bar bar-brand" style={{ width: `${reviews.length ? (d.n / reviews.length) * 100 : 0}%` }} /></div>
            <span style={{ width: 24 }} className="text-end">{d.n}</span></div>))}
        </div>
        <div className="col-12 col-md-8">
          {user ? (<form onSubmit={submitReview} noValidate className="mb-4"><h6>Write a review</h6>
            <div className="mb-1" onMouseLeave={() => setHover(0)}>{[1, 2, 3, 4, 5].map((i) => (
              <button type="button" key={i} className="star-btn" aria-label={`${i} star${i > 1 ? 's' : ''}`} onMouseEnter={() => setHover(i)} onClick={() => { setRv({ ...rv, rating: i }); setRvErr(''); }}>
                <i className={`bi ${(hover || rv.rating) >= i ? 'bi-star-fill star-on' : 'bi-star'}`} /></button>))}</div>
            <textarea rows="3" maxLength={500} className="form-control mb-2" placeholder="Share what you liked or did not like (5 to 500 characters)" value={rv.comment} onChange={(e) => { setRv({ ...rv, comment: e.target.value }); setRvErr(''); }} />
            {rvErr && <div className="text-danger small mb-2">{rvErr}</div>}
            <button className="btn btn-brand">Submit review</button></form>)
            : <p className="mb-4"><Link to="/login">Log in</Link> to write a review.</p>}
          {reviews.map((r) => (<div key={r.id} className="border-top py-3 fade-in"><div className="d-flex align-items-center gap-2 mb-1">
            <span className="avatar">{r.name.charAt(0).toUpperCase()}</span><strong>{r.name}</strong>
            {r.verified && <span className="small text-success"><i className="bi bi-patch-check-fill" /> Verified purchase</span>}</div>
            <Stars value={r.rating} /> <span className="small text-body-secondary ms-1">{fmtDate(r.created_at)}</span><p className="mb-0 mt-1">{r.comment}</p></div>))}
          {!reviews.length && <p className="text-body-secondary">Be the first to review this laptop.</p>}
        </div></div></section>

    {similar.length > 0 && <section className="mb-4"><h4 className="mb-3">Similar laptops</h4>
      <div className="row g-4">{similar.map((s) => <div key={s.id} className="col-12 col-sm-6 col-lg-4 col-xl-3"><ProductCard p={s} add={add} /></div>)}</div></section>}
    {createPortal(<>
    <div className="buy-bar d-md-none"><div><div className="small text-body-secondary">Price</div><strong>{money(price)}</strong></div>
      <button className={`btn btn-brand flex-fill ${added ? 'btn-pop' : ''}`} disabled={!inStock} onClick={addToCart}>{added ? 'Added' : 'Add to cart'}</button>
      <button className="btn btn-outline-brand flex-fill" disabled={!inStock} onClick={buyNow}>Buy now</button></div>
    {toast && <div className="toast-msg fade-in" role="status">{toast}</div>}
    </>, document.body)}
  </div>);
}