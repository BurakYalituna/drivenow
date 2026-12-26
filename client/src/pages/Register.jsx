// FR-01. The marketing checkbox is optional and unchecked by default (opt-in).
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import { errorMessage } from '../api';
import Alert from '../components/Alert.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [f, setF] = useState({ fullName: '', email: '', phone: '', driverLicenseNo: '', password: '', marketingOptIn: false });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await register(f);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally { setBusy(false); }
  };

  return (
    <div className="container auth">
      <form className="card form" onSubmit={submit}>
        <h2>Create your account</h2>
        <Alert>{error}</Alert>
        <label>Full name<input value={f.fullName} onChange={set('fullName')} required maxLength={100} /></label>
        <label>E-mail<input type="email" value={f.email} onChange={set('email')} required maxLength={120} /></label>
        <label>Phone<input value={f.phone} onChange={set('phone')} placeholder="+90 5xx xxx xx xx" required /></label>
        <label>Driving license number<input value={f.driverLicenseNo} onChange={set('driverLicenseNo')} required /></label>
        <label>Password<input type="password" value={f.password} onChange={set('password')} required autoComplete="new-password" />
          <span className="hint">At least 8 characters, with a letter and a number.</span></label>
        <label className="checkbox">
          <input type="checkbox" checked={f.marketingOptIn} onChange={set('marketingOptIn')} />
          <span>Send me occasional offers by e-mail (optional)</span>
        </label>
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Creating account…' : 'Sign up'}</button>
        <p className="muted small center">Already have an account? <Link to="/login" state={location.state}>Log in</Link></p>
      </form>
    </div>
  );
}
