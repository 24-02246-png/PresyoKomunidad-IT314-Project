import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../../api/client.js';
import { useAuth } from '../../context/Auth.jsx';
import { ErrorBox, useToast } from '../../components/ui.jsx';

export function Login() {
  const { login } = useAuth(); const nav = useNavigate(); const toast = useToast();
  const [f, setF] = useState({ email: '', password: '' }); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { const { data } = await api.post('/auth/login', f); login(data.token, data.user); toast('Welcome back, ' + data.user.fullName.split(' ')[0] + '.');
      nav(data.user.role === 'admin' ? '/admin' : data.user.role === 'store_rep' ? '/store' : '/'); }
    catch (x) { setErr(errMsg(x)); } finally { setBusy(false); }
  };
  return (<div className="wrap"><div className="card auth"><h2>Log in</h2><form onSubmit={submit}>
    <label>Email<input type="email" required autoComplete="username" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
    <label>Password<input type="password" required autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
    <ErrorBox error={err} /><button className="btn" disabled={busy}>Log in</button></form>
    <p className="muted">New here? <Link to="/register">Create a consumer account</Link>. Store representatives are assigned by an administrator.</p></div></div>);
}
export function Register() {
  const nav = useNavigate(); const toast = useToast();
  const [f, setF] = useState({ fullName: '', email: '', password: '' }); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { await api.post('/auth/register', f); toast('Account created. Please log in.'); nav('/login'); } catch (x) { setErr(errMsg(x)); } finally { setBusy(false); }
  };
  return (<div className="wrap"><div className="card auth"><h2>Create an account</h2><form onSubmit={submit}>
    <label>Full name<input required value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} /></label>
    <label>Email<input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
    <label>Password (8+ characters)<input type="password" minLength={8} required autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
    <ErrorBox error={err} /><button className="btn" disabled={busy}>Create account</button></form></div></div>);
}
