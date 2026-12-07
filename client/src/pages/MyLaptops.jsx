import { useEffect, useState } from 'react'; import { api, fmtDate } from '../api';
const empty = { name: '', brand: '', price: '', stock: '', specs: '' };

// Number box that shows 15,000 style numbers while typing (only digits are kept underneath)
function NumberInput({ value, onChange, prefix, invalid, small, maxDigits = 8, ...rest }) {
  const shown = value === '' || value == null ? '' : Number(value).toLocaleString('en-IN');
  const box = <input className={`form-control ${small ? 'form-control-sm' : ''} ${invalid ? 'is-invalid' : ''}`} inputMode="numeric" autoComplete="off"
    value={shown} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, maxDigits))} {...rest} />;
  return prefix ? <div className={`input-group ${small ? 'input-group-sm' : ''}`}><span className="input-group-text">{prefix}</span>{box}</div> : box;
}
const Err = ({ m }) => (m ? <div className="text-danger small mt-1">{m}</div> : null);

// Returns an object of error messages; empty object means everything is valid
function validate(f, file) {
  const e = {}; const name = f.name.trim(), brand = f.brand.trim(), specs = f.specs.trim();
  if (!name) e.name = 'Enter the laptop name';
  if (!brand) e.brand = 'Enter the brand';
  if (f.price === '') e.price = 'Enter the price'; else if (+f.price < 1) e.price = 'Price must be more than 0';
  if (f.stock === '') e.stock = 'Enter the stock'; else if (+f.stock < 1) e.stock = 'Stock must be at least 1';
  if (!specs) e.specs = 'Enter the specs';
  else if (specs.length < 10 || specs.length > 300) e.specs = 'Specs must be 10 to 300 characters';
  if (!file) e.file = 'Choose a photo';
  else if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) e.file = 'Use a JPG, PNG or WebP photo';
  else if (file.size > 2 * 1024 * 1024) e.file = 'Photo must be under 2 MB';
  return e;
}

export default function MyLaptops() {
  const [list, setList] = useState([]); const [f, setF] = useState(empty); const [msg, setMsg] = useState(null);
  const [file, setFile] = useState(null); const [fileKey, setFileKey] = useState(0); const [errors, setErrors] = useState({}); const [preview, setPreview] = useState(null);
  const fail = (e) => setMsg({ ok: false, text: e.message });
  const load = () => api('/products/mine').then(setList).catch(fail);
  useEffect(() => { load(); }, []);
  useEffect(() => { // small preview of the chosen photo
    if (!file) { setPreview(null); return; }
    const url = URL.createObjectURL(file); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const setField = (k, v) => { setF({ ...f, [k]: v }); setErrors({ ...errors, [k]: undefined }); };
  const edit = (id, k, v) => setList(list.map((p) => (p.id === id ? { ...p, [k]: v } : p)));

  async function uploadImage() {
    const fd = new FormData(); fd.append('image', file);
    const res = await fetch('/api/products/upload', { method: 'POST', headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }, body: fd });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.error || 'Photo upload failed');
    return d.url;
  }

  async function add(e) {
    e.preventDefault();
    const errs = validate(f, file); setErrors(errs);
    if (Object.keys(errs).length) return setMsg({ ok: false, text: 'Please fix the highlighted fields' });
    try {
      const image_url = await uploadImage();
      await api('/products', { method: 'POST', body: { name: f.name.trim(), brand: f.brand.trim(), specs: f.specs.trim(), image_url, price: +f.price, stock: +f.stock } });
      setF(empty); setFile(null); setFileKey(fileKey + 1); setErrors({});
      setMsg({ ok: true, text: 'Laptop added. Dealer listings go live after the owner approves them.' }); load();
    } catch (err) { fail(err); }
  }
  async function save(p) {
    if (!(+p.price >= 1)) return setMsg({ ok: false, text: 'Price must be more than 0' });
    if (p.stock === '' || +p.stock < 0) return setMsg({ ok: false, text: 'Enter the stock (0 or more)' });
    try {
      await api(`/products/${p.id}`, { method: 'PUT', body: { price: +p.price, stock: +p.stock, active: p.active } });
      setMsg({ ok: true, text: 'Saved' });
    } catch (err) { fail(err); }
  }
  async function remove(p) {
    if (!window.confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
    try { await api(`/products/${p.id}`, { method: 'DELETE' }); setMsg({ ok: true, text: `"${p.name}" was deleted` }); }
    catch (err) { fail(err); }
    load();
  }
  const status = (p) => (!p.approved ? 'Waiting for approval' : p.active ? 'Live' : 'Hidden');
  const bad = (k) => (errors[k] ? 'is-invalid' : '');

  return (<>
    <h3 className="mb-3">My laptops</h3>
    {msg && <div className={`alert alert-${msg.ok ? 'success' : 'danger'}`}>{msg.text}</div>}
    <form onSubmit={add} noValidate className="card card-body mb-4"><h5>Add a laptop</h5>
      <div className="row g-3">
        <div className="col-12 col-md-6"><label className="form-label small mb-1">Laptop name</label>
          <input className={`form-control ${bad('name')}`} placeholder="e.g. ProBook 14" maxLength={100} value={f.name} onChange={(e) => setField('name', e.target.value)} /><Err m={errors.name} /></div>
        <div className="col-12 col-md-6"><label className="form-label small mb-1">Brand</label>
          <input className={`form-control ${bad('brand')}`} placeholder="e.g. HP" maxLength={40} value={f.brand} onChange={(e) => setField('brand', e.target.value)} /><Err m={errors.brand} /></div>
        <div className="col-6 col-md-3"><label className="form-label small mb-1">Price</label>
          <NumberInput prefix="₹" placeholder="54,990" invalid={errors.price} value={f.price} onChange={(v) => setField('price', v)} /><Err m={errors.price} /></div>
        <div className="col-6 col-md-3"><label className="form-label small mb-1">Stock (units)</label>
          <NumberInput placeholder="10" maxDigits={5} invalid={errors.stock} value={f.stock} onChange={(v) => setField('stock', v)} /><Err m={errors.stock} /></div>
        <div className="col-12 col-md-6"><label className="form-label small mb-1">Photo</label>
          <input key={fileKey} type="file" className={`form-control ${bad('file')}`} accept="image/jpeg,image/png,image/webp"
            onChange={(e) => { setFile(e.target.files[0] || null); setErrors({ ...errors, file: undefined }); }} />
          <div className="form-text">JPG, PNG or WebP, up to 2 MB</div>
          {preview && <img src={preview} alt="Preview of the chosen photo" className="mt-2 rounded border" style={{ width: 120, height: 90, objectFit: 'cover' }} />}<Err m={errors.file} /></div>
        <div className="col-12"><label className="form-label small mb-1">Specs</label>
          <textarea rows="2" className={`form-control ${bad('specs')}`} placeholder="e.g. Intel i5, 16GB RAM, 512GB SSD, 14 inch" maxLength={300} value={f.specs} onChange={(e) => setField('specs', e.target.value)} /><Err m={errors.specs} /></div>
        <div className="col-12"><button className="btn btn-brand">Add laptop</button></div>
      </div></form>
    <div className="card card-body table-responsive"><h5>Your listings</h5>
      <table className="table align-middle"><thead><tr><th>Laptop</th><th>Posted</th><th>Price</th><th>Stock</th><th>Sold</th><th>Status</th><th>Visible</th><th></th></tr></thead>
        <tbody>{list.map((p) => (<tr key={p.id}>
          <td>{p.image_url && <img src={p.image_url} alt="" width="44" height="34" className="me-2 rounded" style={{ objectFit: 'cover' }} />}{p.name}</td>
          <td className="small">{fmtDate(p.created_at)}</td>
          <td style={{ minWidth: 150 }}><NumberInput small prefix="₹" value={p.price} onChange={(v) => edit(p.id, 'price', v)} /></td>
          <td style={{ minWidth: 90 }}><NumberInput small maxDigits={5} value={p.stock} onChange={(v) => edit(p.id, 'stock', v)} /></td>
          <td>{p.sold}</td><td>{status(p)}</td>
          <td><input type="checkbox" className="form-check-input" checked={p.active} onChange={(e) => edit(p.id, 'active', e.target.checked)} /></td>
          <td className="text-nowrap"><button className="btn btn-sm btn-brand" onClick={() => save(p)}>Save</button>
            <button className="btn btn-sm btn-outline-danger ms-1" onClick={() => remove(p)}>Delete</button></td></tr>))}</tbody></table>
      {!list.length && <p className="text-body-secondary mb-0">You have not added any laptops yet.</p>}
    </div></>);
}
