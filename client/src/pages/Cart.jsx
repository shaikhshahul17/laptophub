import { useEffect, useState } from 'react'; import { createPortal } from 'react-dom'; import { Link } from 'react-router-dom'; import { api, money, GIFT_MIN } from '../api';

export default function Cart({ cart, setCart, user }) {
  const [coupon, setCoupon] = useState(''); const [msg, setMsg] = useState(null); const [done, setDone] = useState(null); const [busy, setBusy] = useState(false);
  const [addresses, setAddresses] = useState([]); const [addrId, setAddrId] = useState('');
  useEffect(() => {
    if (!user) return;
    api('/account/addresses').then((a) => { setAddresses(a); setAddrId((cur) => cur || String((a.find((x) => x.is_default) || a[0] || {}).id || '')); }).catch(() => {});
  }, [user]);
  useEffect(() => { // prices and stock can change after an item was added, so check them again when the cart opens
    if (!cart.length) return undefined;
    let alive = true;
    Promise.all(cart.map((i) => api(`/products/${i.product.id}`).then((p) => ({ id: i.product.id, p }))
      .catch((e) => (e.message === 'Laptop not found' ? { id: i.product.id, gone: true } : { id: i.product.id, fail: true })))).then((rs) => {
      if (!alive) return;
      setCart((cur) => cur.flatMap((i) => {
        const r = rs.find((x) => x.id === i.product.id);
        if (!r || r.fail) return [i]; // could not check (for example the server is off): keep the item as it is
        if (r.gone || r.p.stock < 1) return [];
        return [{ ...i, product: { ...i.product, ...r.p }, qty: Math.min(i.qty, r.p.stock) }];
      }));
      if (rs.some((r) => r.gone || (r.p && r.p.stock < 1))) setMsg({ ok: false, text: 'Some laptops were removed because they are no longer available.' });
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const subtotal = cart.reduce((s, i) => s + i.product.price * i.qty, 0);
  const setQty = (id, qty) => setCart(cart.map((i) => (i.product.id === id ? { ...i, qty: Math.max(1, Math.min(qty, i.product.stock)) } : i)));

  async function checkout() {
    if (!addrId) return setMsg({ ok: false, text: 'Choose a delivery address first' });
    setBusy(true);
    try {
      const o = await api('/orders', { method: 'POST', body: { items: cart.map((i) => ({ productId: i.product.id, qty: i.qty })), coupon: coupon.trim(), addressId: Number(addrId) } });
      setCart([]); setMsg(null); setDone(o);
    } catch (e) { setMsg({ ok: false, text: e.message }); }
    setBusy(false);
  }

  if (done) return (<div className="col-lg-6 mx-auto card card-body text-center py-5 fade-in">
    <i className="bi bi-check-circle-fill display-4 text-success" aria-hidden="true" />
    <h3 className="mt-2">Order placed</h3>
    <p className="mb-1">Order number #{done.id}, total {money(done.total)}.</p>
    {done.free_gift && <p className="text-success"><i className="bi bi-gift" aria-hidden="true" /> {done.free_gift} is included with your order.</p>}
    <div className="d-flex gap-2 justify-content-center mt-3"><Link to="/account?tab=orders" className="btn btn-brand">View my orders</Link><Link to="/" className="btn btn-outline-secondary">Continue shopping</Link></div>
  </div>);

  if (!cart.length) return (<div className="text-center py-5"><i className="bi bi-cart fs-1 text-body-secondary" aria-hidden="true" />
    <h4 className="mt-2">Your cart is empty</h4><Link to="/" className="btn btn-brand mt-2">Browse laptops</Link></div>);

  const pct = Math.min(100, (subtotal / GIFT_MIN) * 100);
  return (<div className="row g-4 fade-in">
    <div className="col-lg-8"><h3 className="mb-3">Your cart ({cart.reduce((s, i) => s + i.qty, 0)})</h3>
      {cart.map((i) => (<div key={i.product.id} className="card mb-2"><div className="card-body d-flex flex-wrap gap-3 align-items-center">
        {i.product.image_url ? <img src={i.product.image_url} alt="" className="order-img" style={{ width: 84, height: 64 }} /> : <div className="order-img d-flex align-items-center justify-content-center" style={{ width: 84, height: 64 }}><i className="bi bi-laptop" aria-hidden="true" /></div>}
        <div className="flex-grow-1" style={{ minWidth: 140 }}><Link to={`/product/${i.product.id}`} className="fw-semibold text-decoration-none">{i.product.name}</Link><div className="small text-body-secondary">{i.product.brand} · {money(i.product.price)} each</div></div>
        <div className="btn-group btn-group-sm" role="group" aria-label="Quantity">
          <button className="btn btn-outline-secondary" disabled={i.qty <= 1} onClick={() => setQty(i.product.id, i.qty - 1)} aria-label="Decrease quantity">-</button>
          <span className="btn btn-outline-secondary disabled text-body" style={{ minWidth: 40 }}>{i.qty}</span>
          <button className="btn btn-outline-secondary" disabled={i.qty >= i.product.stock} onClick={() => setQty(i.product.id, i.qty + 1)} aria-label="Increase quantity">+</button></div>
        <strong style={{ minWidth: 90, textAlign: 'right' }}>{money(i.product.price * i.qty)}</strong>
        <button className="btn btn-sm btn-outline-danger" onClick={() => setCart(cart.filter((c) => c !== i))} aria-label={`Remove ${i.product.name}`}><i className="bi bi-trash" aria-hidden="true" /></button>
      </div></div>))}</div>
    <div className="col-lg-4"><div className="card card-body">
      <h5>Order summary</h5>
      {msg && <div className={`alert alert-${msg.ok ? 'success' : 'danger'} py-2`}>{msg.text}</div>}
      <div className="small mb-1">{subtotal >= GIFT_MIN ? 'You get a free mouse or bag with this order.' : `Add ${money(GIFT_MIN - subtotal)} more to get a free mouse or bag.`}</div>
      <div className="progress mb-3" style={{ height: 6 }}><div className="progress-bar bar-brand" style={{ width: `${pct}%` }} /></div>
      <div className="d-flex justify-content-between mb-3"><span>Subtotal</span><strong>{money(subtotal)}</strong></div>
      <input className="form-control mb-1" placeholder="Coupon code (optional)" value={coupon} onChange={(e) => setCoupon(e.target.value)} />
      <div className="small text-body-secondary mb-3">The discount is applied when you place the order.</div>
      {user ? (<>
        <label className="form-label small mb-1">Deliver to</label>
        {addresses.length ? <select className="form-select mb-3" value={addrId} onChange={(e) => setAddrId(e.target.value)}>
          {addresses.map((a) => <option key={a.id} value={a.id}>{(a.label || a.full_name) + ', ' + a.line1 + ', ' + a.city + ' ' + a.pincode}</option>)}</select>
          : <Link to="/account?tab=addresses" className="btn btn-outline-brand mb-3">Add a delivery address</Link>}
        <button className="btn btn-brand w-100 d-none d-lg-block" disabled={busy} onClick={checkout}>{busy ? 'Placing order...' : 'Place order'}</button></>)
        : <Link className="btn btn-brand w-100 d-none d-lg-block" to="/login">Log in to order</Link>}
    </div></div>
    {createPortal(
    <div className="buy-bar d-lg-none"><div><div className="small text-body-secondary">Total</div><strong>{money(subtotal)}</strong></div>
      {user ? <button className="btn btn-brand flex-fill" disabled={busy} onClick={checkout}>{busy ? 'Placing order...' : 'Place order'}</button>
        : <Link className="btn btn-brand flex-fill" to="/login">Log in to order</Link>}</div>, document.body)}
  </div>);
}