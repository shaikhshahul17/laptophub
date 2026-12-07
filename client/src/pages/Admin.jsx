import { useEffect, useState } from 'react'; import { api, money } from '../api';
const STATUSES = ['pending', 'paid', 'shipped', 'delivered', 'cancelled'];
export default function Admin() {
  const [s, setS] = useState(null); const [c, setC] = useState({ code: '', percent_off: 10, min_amount: 0 }); const [err, setErr] = useState('');
  const load = () => api('/admin/stats').then(setS).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  const act = (fn) => async () => { try { await fn(); load(); } catch (e) { setErr(e.message); } };
  if (!s) return <p>{err || 'Loading...'}</p>;
  const cards = [['Laptops sold', s.sold], ['Revenue', money(s.revenue)], ['Orders', s.orders], ['Customers', s.customers], ['Discounts given', money(s.discounts)]];
  return (<>
    <h3 className="mb-3">Owner dashboard</h3>{err && <div className="alert alert-danger">{err}</div>}
    <div className="row g-3 mb-4">{cards.map(([l, v]) => (<div key={l} className="col-6 col-lg"><div className="card card-body"><div className="text-body-secondary small">{l}</div><div className="fs-4 fw-semibold">{v}</div></div></div>))}</div>
    <div className="table-responsive card card-body mb-4"><h5>Sales by seller</h5><table className="table"><thead><tr><th>Seller</th><th>Sold</th><th>Revenue</th></tr></thead>
      <tbody>{s.vendors.map((v) => <tr key={v.name}><td>{v.name}</td><td>{v.sold}</td><td>{money(v.revenue)}</td></tr>)}</tbody></table></div>
    <div className="table-responsive card card-body mb-4"><h5>Recent orders</h5><table className="table"><thead><tr><th>#</th><th>Customer</th><th>Total</th><th>Gift</th><th>Status</th></tr></thead>
      <tbody>{s.recent.map((o) => <tr key={o.id}><td>{o.id}</td><td>{o.customer}</td><td>{money(o.total)}</td><td>{o.free_gift || '-'}</td>
        <td><select className="form-select form-select-sm" value={o.status} onChange={(e) => act(() => api(`/admin/orders/${o.id}/status`, { method: 'PUT', body: { status: e.target.value } }))()}>{STATUSES.map((x) => <option key={x}>{x}</option>)}</select></td></tr>)}</tbody></table></div>
    <div className="card card-body mb-4"><h5>Laptops waiting for approval</h5>
      {!s.pending.length && <p className="text-body-secondary mb-0">Nothing waiting.</p>}
      {s.pending.map((p) => <div key={p.id} className="d-flex justify-content-between align-items-center border-top py-2"><span>{p.name} by {p.vendor}, {money(p.price)}</span>
        <button className="btn btn-sm btn-brand" onClick={act(() => api(`/admin/products/${p.id}/approve`, { method: 'PUT' }))}>Approve</button></div>)}</div>
    <div className="card card-body"><h5>Coupons</h5>
      <div className="row g-2 mb-3">
        <div className="col-12 col-md"><input className="form-control" placeholder="Code, e.g. WELCOME10" value={c.code} onChange={(e) => setC({ ...c, code: e.target.value })} /></div>
        <div className="col-6 col-md"><input type="number" className="form-control" placeholder="% off" value={c.percent_off} onChange={(e) => setC({ ...c, percent_off: +e.target.value })} /></div>
        <div className="col-6 col-md"><input type="number" className="form-control" placeholder="Minimum purchase" value={c.min_amount} onChange={(e) => setC({ ...c, min_amount: +e.target.value })} /></div>
        <div className="col-12 col-md-auto"><button className="btn btn-brand w-100" onClick={act(() => api('/admin/coupons', { method: 'POST', body: c }))}>Add coupon</button></div></div>
      {s.coupons.map((x) => <div key={x.id} className="border-top py-2">{x.code}: {x.percent_off}% off on {money(x.min_amount)}+</div>)}</div>
  </>);
}
