import { useState } from 'react'; import { Link } from 'react-router-dom'; import { api } from '../api';
export default function Forgot() {
  const [email, setEmail] = useState(''); const [sent, setSent] = useState(false); const [err, setErr] = useState('');
  async function submit(e) {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErr('Enter a valid email address');
    try { await api('/auth/forgot', { method: 'POST', body: { email: email.trim() } }); setErr(''); setSent(true); }
    catch (x) { setErr(x.message); }
  }
  return (<div className="col-md-5 mx-auto card card-body">
    <h4 className="mb-3">Forgot password</h4>
    {sent ? <p>If an account exists for {email.trim()}, we have sent a link to reset the password. The link works for 30 minutes.</p> : (
      <form onSubmit={submit} noValidate>
        <p className="text-body-secondary small">Enter your account email and we will send you a reset link.</p>
        {err && <div className="alert alert-danger">{err}</div>}
        <input className="form-control mb-3" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="btn btn-brand w-100">Send reset link</button>
      </form>)}
    <Link to="/login" className="small mt-3">Back to log in</Link>
  </div>);
}
