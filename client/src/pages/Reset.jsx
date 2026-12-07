import { useState } from 'react'; import { Link, useSearchParams } from 'react-router-dom'; import { api } from '../api';
export default function Reset() {
  const token = useSearchParams()[0].get('token') || '';
  const [pw, setPw] = useState(''); const [pw2, setPw2] = useState(''); const [err, setErr] = useState(''); const [done, setDone] = useState(false);
  async function submit(e) {
    e.preventDefault();
    if (pw.length < 8) return setErr('Password must be at least 8 characters');
    if (pw !== pw2) return setErr('The two passwords do not match');
    try { await api('/auth/reset', { method: 'POST', body: { token, password: pw } }); setDone(true); }
    catch (x) { setErr(x.message); }
  }
  return (<div className="col-md-5 mx-auto card card-body">
    <h4 className="mb-3">Set a new password</h4>
    {done ? <><div className="alert alert-success">Your password has been changed.</div><Link to="/login" className="btn btn-brand">Log in</Link></> : (
      <form onSubmit={submit} noValidate>
        {err && <div className="alert alert-danger">{err}</div>}
        <input className="form-control mb-2" type="password" placeholder="New password (8+ characters)" value={pw} onChange={(e) => setPw(e.target.value)} />
        <input className="form-control mb-3" type="password" placeholder="Repeat new password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
        <button className="btn btn-brand w-100">Change password</button>
      </form>)}
  </div>);
}
