import { useEffect, useState } from 'react'; import { Link, useSearchParams } from 'react-router-dom';
import { api, money, fmtDate } from '../api';

const TABS = [['orders', 'bi-box-seam', 'My orders'], ['addresses', 'bi-geo-alt', 'Addresses'], ['profile', 'bi-person', 'Profile']];
const STATUS = { pending: 'warning', paid: 'info', shipped: 'primary', delivered: 'success', cancelled: 'secondary' };
const STEPS = ['pending', 'paid', 'shipped', 'delivered'];
const Note = ({ n }) => (n ? <div className={`alert alert-${n.ok ? 'success' : 'danger'} py-2`}>{n.text}</div> : null);

export default function Account({ user, setUser, onLogout }) {
  const [params, setParams] = useSearchParams(); const tab = params.get('tab') || 'orders';
  return (<div className="fade-in">
    <div className="d-flex justify-content-between align-items-center mb-3"><h3 className="mb-0">My account</h3><button className="btn btn-sm btn-outline-secondary d-md-none" onClick={onLogout}>Log out</button></div>
    <ul className="nav nav-pills account-tabs mb-4">{TABS.map(([k, icon, label]) => (
      <li key={k} className="nav-item"><button className={`nav-link ${tab === k ? 'active' : ''}`} onClick={() => setParams({ tab: k })}><i className={`bi ${icon} me-1`} aria-hidden="true" />{label}</button></li>))}</ul>
    {tab === 'orders' && <Orders />}
    {tab === 'addresses' && <Addresses />}
    {tab === 'profile' && <Profile user={user} setUser={setUser} />}
  </div>);
}

function Profile({ user, setUser }) {
  const [f, setF] = useState({ name: '', phone: '' }); const [info, setInfo] = useState({ email: '', joined: '' }); const [note, setNote] = useState(null);
  useEffect(() => {
    api('/account/me').then((u) => { setF({ name: u.name, phone: u.phone || '' }); setInfo({ email: u.email, joined: u.created_at }); })
      .catch((e) => setNote({ ok: false, text: e.message }));
  }, []);
  async function save(e) {
    e.preventDefault();
    if (!f.name.trim()) return setNote({ ok: false, text: 'Enter your name' });
    if (f.phone && !/^[6-9]\d{9}$/.test(f.phone)) return setNote({ ok: false, text: 'Enter a valid 10-digit mobile number' });
    try {
      const u = await api('/account/me', { method: 'PUT', body: f });
      const next = { ...user, name: u.name }; localStorage.setItem('user', JSON.stringify(next)); setUser(next);
      setNote({ ok: true, text: 'Profile saved' });
    } catch (err) { setNote({ ok: false, text: err.message }); }
  }
  return (<form onSubmit={save} noValidate className="card card-body col-lg-6">
    <Note n={note} />
    <label className="form-label small mb-1">Full name</label>
    <input className="form-control mb-3" maxLength={60} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
    <label className="form-label small mb-1">Email</label>
    <input className="form-control mb-3" value={info.email} disabled />
    <label className="form-label small mb-1">Mobile number</label>
    <input className="form-control mb-3" inputMode="numeric" maxLength={10} placeholder="10-digit number" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '') })} />
    <div className="small text-body-secondary mb-3">Member since {info.joined ? fmtDate(info.joined) : ''}</div>
    <button className="btn btn-brand align-self-start">Save changes</button>
  </form>);
}

const blank = { label: '', full_name: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '' };
function Addresses() {
  const [list, setList] = useState([]); const [f, setF] = useState(null); const [note, setNote] = useState(null); const [err, setErr] = useState({});
  const load = () => api('/account/addresses').then(setList).catch((e) => setNote({ ok: false, text: e.message }));
  useEffect(() => { load(); }, []);
  const set = (k, v) => { setF({ ...f, [k]: v }); setErr({ ...err, [k]: undefined }); };
  function check() {
    const e = {};
    if (!f.full_name.trim()) e.full_name = 'Enter the full name';
    if (!/^[6-9]\d{9}$/.test(f.phone)) e.phone = 'Enter a valid 10-digit mobile number';
    if (f.line1.trim().length < 3) e.line1 = 'Enter the house number and street';
    if (!f.city.trim()) e.city = 'Enter the city';
    if (!f.state.trim()) e.state = 'Enter the state';
    if (!/^\d{6}$/.test(f.pincode)) e.pincode = 'Enter a valid 6-digit pincode';
    return e;
  }
  async function save(e) {
    e.preventDefault(); const er = check(); setErr(er); if (Object.keys(er).length) return;
    try {
      await api(f.id ? `/account/addresses/${f.id}` : '/account/addresses', { method: f.id ? 'PUT' : 'POST', body: f });
      setF(null); setNote({ ok: true, text: 'Address saved' }); load();
    } catch (x) { setNote({ ok: false, text: x.message }); }
  }
  const act = (fn, text) => async () => { try { await fn(); setNote({ ok: true, text }); load(); } catch (x) { setNote({ ok: false, text: x.message }); } };
  const field = (k, label, o = {}) => (<div className={o.col || 'col-12'}>
    <label className="form-label small mb-1">{label}</label>
    <input className={`form-control ${err[k] ? 'is-invalid' : ''}`} maxLength={o.max} inputMode={o.digits ? 'numeric' : undefined} value={f[k] || ''}
      onChange={(e) => set(k, o.digits ? e.target.value.replace(/\D/g, '') : e.target.value)} />
    {err[k] && <div className="text-danger small mt-1">{err[k]}</div>}</div>);

  return (<>
    <Note n={note} />
    {f ? (<form onSubmit={save} noValidate className="card card-body mb-4"><h5 className="mb-3">{f.id ? 'Edit address' : 'Add a new address'}</h5>
      <div className="row g-3">
        {field('full_name', 'Full name', { col: 'col-md-6', max: 60 })}{field('phone', 'Mobile number', { col: 'col-md-6', max: 10, digits: true })}
        {field('line1', 'House number, building and street', { max: 120 })}{field('line2', 'Area and landmark (optional)', { max: 120 })}
        {field('city', 'City', { col: 'col-md-4', max: 60 })}{field('state', 'State', { col: 'col-md-4', max: 60 })}{field('pincode', 'Pincode', { col: 'col-md-4', max: 6, digits: true })}
        {field('label', 'Save as, for example Home or Work (optional)', { col: 'col-md-6', max: 20 })}
        <div className="col-12 d-flex gap-2"><button className="btn btn-brand">Save address</button><button type="button" className="btn btn-outline-secondary" onClick={() => { setF(null); setErr({}); }}>Cancel</button></div>
      </div></form>) : <button className="btn btn-brand mb-4" onClick={() => { setF({ ...blank }); setErr({}); }}><i className="bi bi-plus-lg" aria-hidden="true" /> Add a new address</button>}
    <div className="row g-3">{list.map((a) => (<div key={a.id} className="col-12 col-md-6"><div className="card card-body h-100">
      <div className="mb-2">{a.label && <span className="badge text-bg-secondary me-2">{a.label}</span>}{a.is_default && <span className="badge text-bg-success">Default</span>}</div>
      <div className="fw-semibold">{a.full_name}</div>
      <div className="small text-body-secondary mb-3">{a.line1}{a.line2 ? `, ${a.line2}` : ''}<br />{a.city}, {a.state} {a.pincode}<br />Mobile: {a.phone}</div>
      <div className="mt-auto d-flex flex-wrap gap-2">
        <button className="btn btn-sm btn-outline-secondary" onClick={() => { setF({ ...blank, ...a }); setErr({}); window.scrollTo(0, 0); }}>Edit</button>
        {!a.is_default && <button className="btn btn-sm btn-outline-secondary" onClick={act(() => api(`/account/addresses/${a.id}/default`, { method: 'PUT' }), 'Default address changed')}>Make default</button>}
        <button className="btn btn-sm btn-outline-danger" onClick={() => window.confirm('Delete this address?') && act(() => api(`/account/addresses/${a.id}`, { method: 'DELETE' }), 'Address deleted')()}>Delete</button>
      </div></div></div>))}
      {!list.length && !f && <p className="text-body-secondary">You have no saved addresses yet. Add one to check out faster.</p>}</div>
  </>);
}

function Orders() {
  const [list, setList] = useState(null); const [note, setNote] = useState(null);
  const load = () => api('/account/orders').then(setList).catch((e) => { setList([]); setNote({ ok: false, text: e.message }); });
  useEffect(() => { load(); }, []);
  async function cancel(o) {
    if (!window.confirm(`Cancel order #${o.id}?`)) return;
    try { await api(`/account/orders/${o.id}/cancel`, { method: 'PUT' }); setNote({ ok: true, text: `Order #${o.id} was cancelled` }); }
    catch (e) { setNote({ ok: false, text: e.message }); }
    load();
  }
  if (!list) return <p className="text-body-secondary">Loading...</p>;
  return (<>
    <Note n={note} />
    {!list.length && <div className="card card-body text-center py-5"><i className="bi bi-bag fs-1 text-body-secondary" aria-hidden="true" />
      <p className="my-2">You have not placed any orders yet.</p><Link to="/" className="btn btn-brand align-self-center">Start shopping</Link></div>}
    {list.map((o) => (<div key={o.id} className="card mb-3 fade-in">
      <div className="card-header bg-transparent d-flex flex-wrap gap-4 justify-content-between small">
        <span>Order placed<br /><strong>{fmtDate(o.created_at)}</strong></span><span>Total<br /><strong>{money(o.total)}</strong></span><span>Order number<br /><strong>#{o.id}</strong></span>
        <span className={`badge text-bg-${STATUS[o.status] || 'secondary'} align-self-center text-capitalize`}>{o.status}</span></div>
      <div className="card-body">
        {o.status !== 'cancelled' && <div className="track mb-3">{STEPS.map((s, i) => (
          <div key={s} className={`track-step ${i <= STEPS.indexOf(o.status) ? 'done' : ''}`}><span /><small className="text-capitalize">{s === 'pending' ? 'Placed' : s}</small></div>))}</div>}
        <div className="row g-3">
          <div className="col-md-8">{o.items.map((it) => (<div key={it.product_id} className="d-flex gap-3 align-items-center mb-2">
            {it.image_url ? <img src={it.image_url} alt="" className="order-img" /> : <div className="order-img d-flex align-items-center justify-content-center"><i className="bi bi-laptop" aria-hidden="true" /></div>}
            <div><Link to={`/product/${it.product_id}`} className="fw-semibold text-decoration-none">{it.name}</Link><div className="small text-body-secondary">Qty {it.qty}, {money(it.price)} each</div></div></div>))}
            {o.free_gift && <div className="small text-success"><i className="bi bi-gift" aria-hidden="true" /> {o.free_gift} included</div>}</div>
          <div className="col-md-4 small">
            <div className="fw-semibold mb-1">Delivery address</div>
            <div className="text-body-secondary" style={{ whiteSpace: 'pre-line' }}>{o.shipping_address || 'Not saved for this order'}</div>
            <div className="mt-2">Subtotal {money(o.subtotal)}{Number(o.discount) > 0 && <><br />Discount -{money(o.discount)}{o.coupon_code ? ` (${o.coupon_code})` : ''}</>}</div>
            {o.status === 'pending' && <button className="btn btn-sm btn-outline-danger mt-2" onClick={() => cancel(o)}>Cancel order</button>}
          </div></div></div></div>))}
  </>);
}