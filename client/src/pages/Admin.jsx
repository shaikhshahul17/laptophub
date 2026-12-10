import { useEffect, useState } from 'react'; import { useSearchParams } from 'react-router-dom';
import { api, money, fmtDate } from '../api';

const TABS = [['overview', 'bi-speedometer2', 'Overview'], ['customers', 'bi-people', 'Customers'], ['vendors', 'bi-shop', 'Vendors'], ['activity', 'bi-activity', 'Activity'], ['manage', 'bi-sliders', 'Manage']];
const STATUSES = ['pending', 'paid', 'shipped', 'delivered', 'cancelled'];
const BADGE = { pending: 'warning', paid: 'info', shipped: 'primary', delivered: 'success', cancelled: 'secondary' };
const ICONS = { order: 'bi-bag-check', cancel: 'bi-x-circle', login: 'bi-box-arrow-in-right', register: 'bi-person-plus', listing: 'bi-laptop', review: 'bi-star', like: 'bi-heart', search: 'bi-search', view: 'bi-eye' };
const FILTERS = [['', 'All'], ['orders', 'Orders'], ['logins', 'Logins'], ['listings', 'Listings'], ['reviews', 'Reviews'], ['searches', 'Searches']];
const num = (n) => Number(n || 0);
const short = (v) => (v >= 1e7 ? `${(v / 1e7).toFixed(1)}Cr` : v >= 1e5 ? `${(v / 1e5).toFixed(1)}L` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}K` : `${Math.round(v)}`);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'} ago`;
const ago = (d) => {
  if (!d) return 'Never';
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return 'Just now'; if (s < 3600) return plural(Math.floor(s / 60), 'minute'); if (s < 86400) return plural(Math.floor(s / 3600), 'hour');
  if (s < 172800) return 'Yesterday'; return plural(Math.floor(s / 86400), 'day');
};
const laptopStatus = (p) => (!p.approved ? 'Waiting for approval' : p.active ? 'Live' : 'Hidden');

const Stat = ({ label, value, sub, onClick }) => (
  <div className={`card card-body py-2 h-100 ${onClick ? 'stat-link' : ''}`} onClick={onClick} role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined}
    onKeyDown={onClick ? (e) => e.key === 'Enter' && onClick() : undefined}>
    <div className="text-body-secondary small">{label}</div><div className="fs-4 fw-semibold">{value}</div>
    {sub && <div className={`small ${onClick ? 'brand-link' : 'text-body-secondary'}`}>{sub}{onClick && <> <i className="bi bi-arrow-right" aria-hidden="true" /></>}</div>}
  </div>);

function Bars({ data }) {
  const max = Math.max(1, ...data.map((d) => num(d.value))); // no division by zero while there are no sales yet
  return (<div className="bars" role="img" aria-label="Revenue chart">{data.map((d) => (
    <div key={d.title || d.label} className="bar-col" title={`${d.title || d.label}: ${money(d.value)}`}>
      <div className="bar-track"><div className="bar" style={{ height: `${Math.max(2, (num(d.value) / max) * 100)}%` }} /></div>
      <span className="bar-label">{d.label}</span><span className="bar-val">{num(d.value) ? short(num(d.value)) : '-'}</span></div>))}</div>);
}

const Feed = ({ items, who = true }) => (<div>{items.map((a) => (
  <div key={a.id} className="feed-row"><i className={`bi ${ICONS[a.type] || 'bi-dot'} feed-icon`} aria-hidden="true" />
    <div className="flex-grow-1">{who && <strong>{a.name || 'Visitor'} </strong>}{a.text}</div><span className="small text-body-secondary text-nowrap">{ago(a.created_at)}</span></div>))}
  {!items.length && <p className="text-body-secondary mb-0">Nothing recorded yet.</p>}</div>);

const Crumb = ({ back, label, name }) => (<nav className="small mb-3"><button className="btn btn-link p-0 align-baseline" onClick={back}>{label}</button> / <span>{name}</span></nav>);
const Table = ({ children }) => <div className="card card-body table-responsive p-2"><table className="table align-middle mb-0">{children}</table></div>;

function Overview({ s, go }) {
  const [days, setDays] = useState(false);
  const data = days ? s.daily.map((d) => ({ ...d, title: d.label, label: d.label.split(' ')[0] })) : s.monthly;
  return (<>
    <div className="row g-3 mb-3">
      <div className="col-6 col-lg-4"><Stat label="Revenue" value={money(s.revenue)} sub={`${money(s.discounts)} given as discounts`} /></div>
      <div className="col-6 col-lg-4"><Stat label="Laptops sold" value={s.sold} /></div>
      <div className="col-6 col-lg-4"><Stat label="Orders" value={s.orders} /></div>
      <div className="col-6 col-lg-4"><Stat label="Customers" value={s.customers} sub="View all customers" onClick={() => go('customers')} /></div>
      <div className="col-6 col-lg-4"><Stat label="Vendors" value={s.vendor_count} sub="View all vendors" onClick={() => go('vendors')} /></div>
      <div className="col-6 col-lg-4"><Stat label="Active in 24 hours" value={s.activeToday} sub="Open activity" onClick={() => go('activity')} /></div>
    </div>
    <div className="card card-body mb-3">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2"><h5 className="mb-0">Revenue history</h5>
        <div className="btn-group btn-group-sm"><button className={`btn ${days ? 'btn-brand' : 'btn-outline-secondary'}`} onClick={() => setDays(true)}>Last 14 days</button>
          <button className={`btn ${days ? 'btn-outline-secondary' : 'btn-brand'}`} onClick={() => setDays(false)}>6 months</button></div></div>
      <Bars data={data} /></div>
    <div className="row g-3">
      <div className="col-lg-6"><div className="card card-body h-100"><h5>Best sellers</h5>
        {s.best.map((b, i) => <div key={b.id} className="d-flex justify-content-between gap-2 border-top py-2"><span>{i + 1}. {b.name}</span><span className="text-body-secondary text-nowrap">{b.sold} sold, {money(b.revenue)}</span></div>)}
        {!s.best.length && <p className="text-body-secondary mb-0">No sales yet.</p>}</div></div>
      <div className="col-lg-6"><div className="card card-body h-100"><div className="d-flex justify-content-between align-items-center"><h5>Latest activity</h5>
        <button className="btn btn-sm btn-link p-0" onClick={() => go('activity')}>See all</button></div><Feed items={s.latest} /></div></div>
    </div></>);
}

function Customers({ open }) {
  const [q, setQ] = useState(''); const [rows, setRows] = useState(null); const [err, setErr] = useState('');
  useEffect(() => {
    const t = setTimeout(() => api(`/admin/customers?q=${encodeURIComponent(q)}`).then((r) => { setRows(r); setErr(''); }).catch((e) => setErr(e.message)), 250);
    return () => clearTimeout(t);
  }, [q]);
  return (<>
    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3"><h4 className="mb-0">Customers {rows && <span className="text-body-secondary fs-6">({rows.length})</span>}</h4>
      <input className="form-control" style={{ maxWidth: 320 }} placeholder="Search by name or email" value={q} onChange={(e) => setQ(e.target.value)} /></div>
    {err && <div className="alert alert-danger">{err}</div>}
    <Table><thead><tr><th>Customer</th><th>Orders</th><th>Total spent</th><th>Last order</th><th>Last active</th><th /></tr></thead>
      <tbody>{(rows || []).map((c) => (<tr key={c.id} className="row-link" onClick={() => open(c.id)}>
        <td>{c.name}<div className="small text-body-secondary">{c.email}</div></td><td>{c.orders}</td><td>{money(c.spent)}</td>
        <td>{c.last_order ? fmtDate(c.last_order) : 'No orders'}</td><td>{ago(c.last_active || c.last_login_at)}</td>
        <td><button className="btn btn-sm btn-outline-brand" onClick={(e) => { e.stopPropagation(); open(c.id); }}>View</button></td></tr>))}</tbody></Table>
    {rows && !rows.length && <p className="text-body-secondary mt-3">No customers found.</p>}</>);
}

function CustomerDetail({ id, back }) {
  const [d, setD] = useState(null); const [err, setErr] = useState('');
  useEffect(() => { api(`/admin/customers/${id}`).then(setD).catch((e) => setErr(e.message)); }, [id]);
  if (err) return <><Crumb back={back} label="Customers" name="Not found" /><div className="alert alert-danger">{err}</div></>;
  if (!d) return <p className="text-body-secondary">Loading...</p>;
  const live = d.orders.filter((o) => o.status !== 'cancelled'); const spent = live.reduce((s, o) => s + num(o.total), 0);
  return (<>
    <Crumb back={back} label="Customers" name={d.user.name} />
    <div className="card card-body mb-3"><h4 className="mb-1">{d.user.name}</h4>
      <div className="text-body-secondary">{d.user.email}{d.user.phone ? `  |  ${d.user.phone}` : ''}</div>
      <div className="small text-body-secondary mt-1">Joined {fmtDate(d.user.created_at)}  |  Last login {ago(d.user.last_login_at)}  |  {d.addresses} saved {d.addresses === 1 ? 'address' : 'addresses'}</div></div>
    <div className="row g-3 mb-3">
      <div className="col-4"><Stat label="Orders" value={live.length} /></div><div className="col-4"><Stat label="Total spent" value={money(spent)} /></div>
      <div className="col-4"><Stat label="Average order" value={money(live.length ? spent / live.length : 0)} /></div></div>
    <h5>Orders and products bought</h5>
    <Table><thead><tr><th>Order</th><th>Date</th><th>Products</th><th>Total</th><th>Status</th><th>Delivered to</th></tr></thead>
      <tbody>{d.orders.map((o) => (<tr key={o.id}><td>#{o.id}</td><td className="text-nowrap">{fmtDate(o.created_at)}</td>
        <td>{o.items.map((it) => <div key={it.product_id}>{it.name} <span className="text-body-secondary">x{it.qty}, {money(it.price)}</span></div>)}
          {o.free_gift && <div className="small text-success">{o.free_gift}</div>}{o.coupon_code && <div className="small text-body-secondary">Coupon {o.coupon_code}</div>}</td>
        <td>{money(o.total)}</td><td><span className={`badge text-bg-${BADGE[o.status] || 'secondary'}`}>{o.status}</span></td>
        <td className="small" style={{ whiteSpace: 'pre-line', minWidth: 160 }}>{o.shipping_address || '-'}</td></tr>))}</tbody></Table>
    {!d.orders.length && <p className="text-body-secondary mt-3">This customer has not ordered yet.</p>}
    <div className="card card-body mt-3"><h5>Recent activity</h5><Feed items={d.activity} who={false} /></div></>);
}

function Vendors({ open }) {
  const [rows, setRows] = useState(null); const [err, setErr] = useState('');
  useEffect(() => { api('/admin/vendors').then(setRows).catch((e) => setErr(e.message)); }, []);
  return (<>
    <h4 className="mb-3">Vendors {rows && <span className="text-body-secondary fs-6">({rows.length})</span>}</h4>
    {err && <div className="alert alert-danger">{err}</div>}
    <Table><thead><tr><th>Vendor</th><th>Laptops</th><th>Units sold</th><th>Revenue</th><th>Last active</th><th /></tr></thead>
      <tbody>{(rows || []).map((v) => (<tr key={v.id} className="row-link" onClick={() => open(v.id)}>
        <td>{v.name} {v.role === 'admin' && <span className="badge text-bg-secondary">Owner</span>}<div className="small text-body-secondary">{v.email}</div></td>
        <td>{v.live} live{v.pending > 0 && <span className="badge text-bg-warning ms-1">{v.pending} waiting</span>}</td><td>{v.sold}</td><td>{money(v.revenue)}</td><td>{ago(v.last_active)}</td>
        <td><button className="btn btn-sm btn-outline-brand" onClick={(e) => { e.stopPropagation(); open(v.id); }}>View</button></td></tr>))}</tbody></Table></>);
}

function VendorDetail({ id, back }) {
  const [d, setD] = useState(null); const [err, setErr] = useState('');
  useEffect(() => { api(`/admin/vendors/${id}`).then(setD).catch((e) => setErr(e.message)); }, [id]);
  if (err) return <><Crumb back={back} label="Vendors" name="Not found" /><div className="alert alert-danger">{err}</div></>;
  if (!d) return <p className="text-body-secondary">Loading...</p>;
  const sold = d.laptops.reduce((s, l) => s + l.sold, 0);
  return (<>
    <Crumb back={back} label="Vendors" name={d.user.name} />
    <div className="card card-body mb-3"><h4 className="mb-1">{d.user.name} {d.user.role === 'admin' && <span className="badge text-bg-secondary fs-6">Owner</span>}</h4>
      <div className="text-body-secondary">{d.user.email}{d.user.phone ? `  |  ${d.user.phone}` : ''}</div>
      <div className="small text-body-secondary mt-1">Joined {fmtDate(d.user.created_at)}  |  Last login {ago(d.user.last_login_at)}</div></div>
    <div className="row g-3 mb-3">
      <div className="col-4"><Stat label="Laptops live" value={d.laptops.filter((l) => l.approved && l.active).length} /></div>
      <div className="col-4"><Stat label="Waiting for approval" value={d.laptops.filter((l) => !l.approved).length} /></div><div className="col-4"><Stat label="Units sold" value={sold} /></div></div>
    <div className="card card-body mb-3"><h5>Revenue by month</h5><Bars data={d.monthly} /></div>
    <h5>Laptops</h5>
    <Table><thead><tr><th>Laptop</th><th>Price</th><th>Stock</th><th>Sold</th><th>Status</th><th>Listed on</th></tr></thead>
      <tbody>{d.laptops.map((l) => <tr key={l.id}><td>{l.name}</td><td>{money(l.price)}</td><td>{l.stock}</td><td>{l.sold}</td><td>{laptopStatus(l)}</td><td className="text-nowrap">{fmtDate(l.created_at)}</td></tr>)}</tbody></Table>
    <div className="card card-body mt-3"><h5>Recent activity</h5><Feed items={d.activity} who={false} /></div></>);
}

function ActivityPage() {
  const [filter, setFilter] = useState(''); const [items, setItems] = useState([]); const [more, setMore] = useState(false); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const load = (before) => {
    setBusy(true);
    api(`/admin/activity?type=${filter}${before ? `&before=${before}` : ''}`)
      .then((r) => { setItems((cur) => (before ? [...cur, ...r.items] : r.items)); setMore(r.more); setErr(''); })
      .catch((e) => setErr(e.message)).finally(() => setBusy(false));
  };
  useEffect(() => { load(); }, [filter]); // eslint-disable-line react-hooks/exhaustive-deps
  return (<>
    <h4 className="mb-3">Website activity</h4>
    <div className="d-flex flex-wrap gap-2 mb-3">{FILTERS.map(([k, label]) => <button key={k} className={`btn btn-sm ${filter === k ? 'btn-brand' : 'btn-outline-secondary'}`} onClick={() => setFilter(k)}>{label}</button>)}</div>
    {err && <div className="alert alert-danger">{err}</div>}
    <div className="card card-body"><Feed items={items} />
      {more && <button className="btn btn-outline-brand align-self-center mt-2" disabled={busy} onClick={() => load(items[items.length - 1].id)}>{busy ? 'Loading...' : 'Load more'}</button>}</div></>);
}

function Manage({ s, reload }) {
  const [c, setC] = useState({ code: '', percent_off: 10, min_amount: 0 }); const [err, setErr] = useState('');
  const act = (fn) => async () => { try { await fn(); setErr(''); reload(); } catch (e) { setErr(e.message); } };
  return (<>
    {err && <div className="alert alert-danger">{err}</div>}
    <h5>Recent orders</h5>
    <Table><thead><tr><th>#</th><th>Customer</th><th>Total</th><th>Gift</th><th>Status</th></tr></thead>
      <tbody>{s.recent.map((o) => <tr key={o.id}><td>{o.id}</td><td>{o.customer}</td><td>{money(o.total)}</td><td>{o.free_gift || '-'}</td>
        <td><select className="form-select form-select-sm" value={o.status} onChange={(e) => act(() => api(`/admin/orders/${o.id}/status`, { method: 'PUT', body: { status: e.target.value } }))()}>{STATUSES.map((x) => <option key={x}>{x}</option>)}</select></td></tr>)}</tbody></Table>
    <div className="card card-body my-4"><h5>Laptops waiting for approval</h5>
      {!s.pending.length && <p className="text-body-secondary mb-0">Nothing waiting.</p>}
      {s.pending.map((p) => <div key={p.id} className="d-flex justify-content-between align-items-center gap-2 border-top py-2"><span>{p.name} by {p.vendor}, {money(p.price)}, posted {fmtDate(p.created_at)}</span>
        <button className="btn btn-sm btn-brand" onClick={act(() => api(`/admin/products/${p.id}/approve`, { method: 'PUT' }))}>Approve</button></div>)}</div>
    <h5>All laptops</h5>
    <Table><thead><tr><th>Laptop</th><th>Seller</th><th>Price</th><th>Stock</th><th>Posted</th><th>Status</th></tr></thead>
      <tbody>{s.listings.map((p) => <tr key={p.id}><td>{p.name}</td><td>{p.vendor}</td><td>{money(p.price)}</td><td>{p.stock}</td><td className="text-nowrap">{fmtDate(p.created_at)}</td><td>{laptopStatus(p)}</td></tr>)}</tbody></Table>
    <div className="card card-body mt-4"><h5>Coupons</h5>
      <div className="row g-2 mb-3">
        <div className="col-12 col-md"><input className="form-control" placeholder="Code, e.g. WELCOME10" value={c.code} onChange={(e) => setC({ ...c, code: e.target.value })} /></div>
        <div className="col-6 col-md"><input type="number" className="form-control" placeholder="% off" value={c.percent_off} onChange={(e) => setC({ ...c, percent_off: +e.target.value })} /></div>
        <div className="col-6 col-md"><input type="number" className="form-control" placeholder="Minimum purchase" value={c.min_amount} onChange={(e) => setC({ ...c, min_amount: +e.target.value })} /></div>
        <div className="col-12 col-md-auto"><button className="btn btn-brand w-100" onClick={act(() => api('/admin/coupons', { method: 'POST', body: c }))}>Add coupon</button></div></div>
      {s.coupons.map((x) => <div key={x.id} className="border-top py-2">{x.code}: {x.percent_off}% off on {money(x.min_amount)}+</div>)}</div></>);
}

export default function Admin() {
  const [params, setParams] = useSearchParams(); const tab = params.get('tab') || 'overview'; const id = params.get('id');
  const [s, setS] = useState(null); const [err, setErr] = useState('');
  const load = () => api('/admin/stats').then((r) => { setS(r); setErr(''); }).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  const go = (t, i) => setParams(i ? { tab: t, id: String(i) } : { tab: t });
  const wait = !s && !err && <p className="text-body-secondary">Loading...</p>;
  return (<div className="fade-in">
    <h3 className="mb-3">Owner dashboard</h3>
    <ul className="nav nav-pills account-tabs mb-4">{TABS.map(([k, icon, label]) => (
      <li key={k} className="nav-item"><button className={`nav-link ${tab === k ? 'active' : ''}`} onClick={() => go(k)}><i className={`bi ${icon} me-1`} aria-hidden="true" />{label}</button></li>))}</ul>
    {err && tab !== 'customers' && tab !== 'vendors' && tab !== 'activity' && <div className="alert alert-danger">{err}</div>}
    {tab === 'overview' && (s ? <Overview s={s} go={go} /> : wait)}
    {tab === 'customers' && (id ? <CustomerDetail id={id} back={() => go('customers')} /> : <Customers open={(i) => go('customers', i)} />)}
    {tab === 'vendors' && (id ? <VendorDetail id={id} back={() => go('vendors')} /> : <Vendors open={(i) => go('vendors', i)} />)}
    {tab === 'activity' && <ActivityPage />}
    {tab === 'manage' && (s ? <Manage s={s} reload={load} /> : wait)}
  </div>);
}