import { useEffect, useState } from 'react'; import { Routes, Route, Link, Navigate, useNavigate, useLocation } from 'react-router-dom';
import Store from './pages/Store'; import Cart from './pages/Cart'; import Login from './pages/Login'; import Admin from './pages/Admin'; import MyLaptops from './pages/MyLaptops'; import Forgot from './pages/Forgot'; import Reset from './pages/Reset'; import ProductPage from './pages/ProductPage'; import Account from './pages/Account';

// Theme: "system" (default) follows the device; the button cycles system -> light -> dark
function useTheme() {
  const [mode, setMode] = useState(localStorage.getItem('theme') || 'system');
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => document.documentElement.setAttribute('data-bs-theme', mode === 'system' ? (mq.matches ? 'dark' : 'light') : mode);
    apply(); mq.addEventListener('change', apply); localStorage.setItem('theme', mode);
    return () => mq.removeEventListener('change', apply);
  }, [mode]);
  return [mode, () => setMode({ system: 'light', light: 'dark', dark: 'system' }[mode])];
}

export default function App() {
  const [mode, nextMode] = useTheme();
  const [cart, setCart] = useState(() => { try { return JSON.parse(localStorage.getItem('cart') || '[]'); } catch { return []; } });
  useEffect(() => { localStorage.setItem('cart', JSON.stringify(cart)); }, [cart]); // cart survives a page refresh
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user') || 'null'));
  const nav = useNavigate(); const location = useLocation();
  const bare = ['/login', '/forgot-password', '/reset-password'].includes(location.pathname); // sign-in pages have no header
  const [term, setTerm] = useState('');
  useEffect(() => { // keep the header search box in step with the address (/?q=...)
    setTerm(location.pathname === '/' ? new URLSearchParams(location.search).get('q') || '' : '');
  }, [location.pathname, location.search]);
  function search(e) { e.preventDefault(); const q = term.trim(); nav(q ? `/?q=${encodeURIComponent(q)}` : '/'); }
  const add = (product, qty = 1) => setCart((c) => c.find((i) => i.product.id === product.id)
    ? c.map((i) => i.product.id === product.id ? { ...i, qty: Math.min(i.qty + qty, product.stock) } : i) : [...c, { product, qty: Math.min(qty, product.stock) }]);
  const logout = () => { localStorage.removeItem('token'); localStorage.removeItem('user'); setUser(null); nav('/'); };
  const count = cart.reduce((s, i) => s + i.qty, 0);
  const hideNav = bare || location.pathname.startsWith('/product/') || location.pathname === '/cart'; // these pages have their own bottom bar
  const navItems = [['/', 'bi-house', 'Home'],
    ...(user?.role === 'vendor' || user?.role === 'admin' ? [['/sell', 'bi-laptop', 'Sell']] : []),
    ...(user?.role === 'admin' ? [['/admin', 'bi-speedometer2', 'Dashboard']] : []),
    ['/cart', 'bi-cart3', 'Cart'], [user ? '/account' : '/login', 'bi-person', user ? 'Account' : 'Log in']];
  const isOn = (to) => (to === '/' ? location.pathname === '/' : location.pathname.startsWith(to));
  return (<>
    {!bare && <nav className="navbar navbar-expand mb-4"><div className="container"><div className="nav-glass d-flex flex-wrap align-items-center">
      <Link to="/" className="navbar-brand brand"><i className="bi bi-lightning-charge" aria-hidden="true" /> LaptopHub</Link>
      <form onSubmit={search} role="search" className="nav-search order-3 order-md-0 flex-grow-1 mx-md-4 my-2 my-md-0">
        <div className="input-group">
          <input type="search" className="form-control" placeholder="Search laptops by name or brand" aria-label="Search laptops" value={term} onChange={(e) => setTerm(e.target.value)} />
          <button className="btn btn-brand" aria-label="Search"><i className="bi bi-search" /></button>
        </div></form>
      <div className="ms-auto d-flex gap-2 align-items-center flex-wrap">
        <Link to="/" className="btn btn-sm btn-outline-secondary d-none d-md-inline-block"><i className="bi bi-house" /> Home</Link>
        {(user?.role === 'vendor' || user?.role === 'admin') && <Link to="/sell" className="btn btn-sm btn-outline-secondary d-none d-md-inline-block">My laptops</Link>}
        {user?.role === 'admin' && <Link to="/admin" className="btn btn-sm btn-outline-secondary d-none d-md-inline-block">Dashboard</Link>}
        <Link to="/cart" className="btn btn-sm btn-outline-secondary position-relative" aria-label={`Cart, ${count} items`}><i className="bi bi-cart3" aria-hidden="true" /><span className="d-none d-md-inline"> Cart ({count})</span>{count > 0 && <span className="cart-badge d-md-none">{count}</span>}</Link>
        {user && <Link to="/account" className="btn btn-sm btn-outline-secondary d-none d-md-inline-block"><i className="bi bi-person-circle" /> {user.name.split(' ')[0]}</Link>}
        {user ? <button className="btn btn-sm btn-outline-secondary d-none d-md-inline-block" onClick={logout}>Log out</button>
              : <Link to="/login" className="btn btn-sm btn-brand">Log in</Link>}
        <button className="btn btn-sm btn-outline-secondary" onClick={nextMode} aria-label={`Change theme, now ${mode}`}><i className="bi bi-circle-half d-md-none" aria-hidden="true" /><span className="d-none d-md-inline">Theme: {mode}</span></button>
      </div></div></div></nav>}
    <main className={`container pb-5 ${bare ? 'bare-page' : ''}`}>
      {bare && <Link to="/" className="brand fs-3 mb-3"><i className="bi bi-lightning-charge" aria-hidden="true" /> LaptopHub</Link>}
      <Routes>
      <Route path="/" element={<Store add={add} />} />
      <Route path="/product/:id" element={<ProductPage add={add} user={user} cart={cart} />} />
      <Route path="/account" element={user ? <Account user={user} setUser={setUser} onLogout={logout} /> : <Navigate to="/login" />} />
      <Route path="/cart" element={<Cart cart={cart} setCart={setCart} user={user} />} />
      <Route path="/login" element={<Login setUser={setUser} />} />
      <Route path="/forgot-password" element={<Forgot />} />
      <Route path="/reset-password" element={<Reset />} />
      <Route path="/sell" element={user && user.role !== 'customer' ? <MyLaptops /> : <Navigate to="/" />} />
      <Route path="/admin" element={user?.role === 'admin' ? <Admin /> : <Navigate to="/" />} />
    </Routes>
      {bare && <Link to="/" className="small mt-3"><i className="bi bi-arrow-left" aria-hidden="true" /> Back to store</Link>}</main>
    {!hideNav && <nav className="bottom-nav d-md-none" aria-label="Main">{navItems.map(([to, icon, label]) => (
      <Link key={to} to={to} className={`bn-item ${isOn(to) ? 'on' : ''}`}><i className={`bi ${icon}`} aria-hidden="true" />{label}{to === '/cart' && count > 0 && <span className="cart-badge">{count}</span>}</Link>))}</nav>}</>);
}