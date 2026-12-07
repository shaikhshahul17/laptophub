import { useState } from 'react'; import { Link, useNavigate } from 'react-router-dom'; import { api, money, GIFT_MIN } from '../api';

const PERKS = [['bi-shield-check', 'Genuine warranty'], ['bi-gift', `Free gift over ${money(GIFT_MIN)}`], ['bi-credit-card', 'Easy EMI']];

export default function Login({ setUser }) {
  const [isNew, setIsNew] = useState(false);
  const [f, setF] = useState({ name: '', email: '', password: '', role: 'customer' });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const nav = useNavigate();
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErr(''); };

  async function submit(e) {
    e.preventDefault();
    if (isNew && !f.name.trim()) return setErr('Enter your name');
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return setErr('Enter a valid email address');
    if (!f.password) return setErr('Enter your password');
    if (isNew && f.password.length < 8) return setErr('Password must be at least 8 characters');
    setBusy(true);
    try {
      const d = await api(isNew ? '/auth/register' : '/auth/login', { method: 'POST', body: { ...f, name: f.name.trim(), email: f.email.trim() } });
      localStorage.setItem('token', d.token); localStorage.setItem('user', JSON.stringify(d.user)); setUser(d.user); nav('/');
    } catch (x) { setErr(x.message); }
    setBusy(false);
  }

  return (<form onSubmit={submit} noValidate className="col-md-5 mx-auto card card-body">
    <h4 className="mb-3">{isNew ? 'Create account' : 'Log in'}</h4>
    {err && <div className="alert alert-danger py-2">{err}</div>}
    {isNew && <input className="form-control mb-2" placeholder="Full name" autoComplete="name" value={f.name} onChange={set('name')} />}
    <input className="form-control mb-2" type="email" placeholder="Email" autoComplete="email" value={f.email} onChange={set('email')} />
    <input className="form-control mb-2" type="password" placeholder={isNew ? 'Password (8+ characters)' : 'Password'} autoComplete={isNew ? 'new-password' : 'current-password'} value={f.password} onChange={set('password')} />
    {!isNew && <div className="mb-2 text-end"><Link to="/forgot-password" className="small">Forgot password?</Link></div>}
    {isNew && <select className="form-select mb-2" value={f.role} onChange={set('role')}><option value="customer">I want to buy laptops</option><option value="vendor">I am a dealer and want to sell</option></select>}
    <button className="btn btn-brand mb-2" disabled={busy}>{busy ? 'Please wait...' : isNew ? 'Create account' : 'Log in'}</button>
    <button type="button" className="btn btn-link" onClick={() => { setIsNew(!isNew); setErr(''); }}>{isNew ? 'I already have an account' : 'Create a new account'}</button>

    <div className="welcome text-center mt-3 pt-3">
      <i className={`bi ${isNew ? 'bi-stars' : 'bi-emoji-smile'} welcome-icon`} aria-hidden="true" />
      <div className="fw-semibold">{isNew ? 'Thanks for joining LaptopHub!' : 'Welcome back!'}</div>
      <div className="small text-body-secondary">{isNew ? 'Track your orders, save your addresses and unlock free gifts on big orders.' : 'Your orders, saved addresses and best deals are waiting for you.'}</div>
      <div className="d-flex flex-wrap justify-content-center gap-2 mt-3">{PERKS.map(([i, t]) => <span key={t} className="perk"><i className={`bi ${i}`} aria-hidden="true" /> {t}</span>)}</div>
    </div>
  </form>);
}