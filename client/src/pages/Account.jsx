// Privacy controls: see my data, download it, delete my account in one step.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errorMessage, fmtDate } from '../api';
import { useAuth } from '../AuthContext.jsx';
import Alert from '../components/Alert.jsx';

export default function Account() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [me, setMe] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.get('/me').then((r) => setMe(r.data)).catch((e) => setError(errorMessage(e))); }, []);

  const download = async () => {
    try {
      const { data } = await api.get('/me/export');
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const a = Object.assign(document.createElement('a'), { href: url, download: 'drivenow-my-data.json' });
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) { setError(errorMessage(e)); }
  };

  const remove = async () => {
    setBusy(true); setError('');
    try {
      await api.delete('/me');
      logout();
      navigate('/', { replace: true });
      alert('Your account and all your data have been deleted.');
    } catch (e) { setError(errorMessage(e)); setBusy(false); }
  };

  if (!me) return <div className="container narrow"><Alert>{error}</Alert><p className="muted">Loading…</p></div>;

  return (
    <div className="container narrow">
      <h2>My account</h2>
      <Alert>{error}</Alert>
      <div className="card section">
        <div className="spec-grid">
          <div><span className="muted small">Name</span><strong>{me.full_name}</strong></div>
          <div><span className="muted small">E-mail</span><strong>{me.email}</strong></div>
          <div><span className="muted small">Phone</span><strong>{me.phone}</strong></div>
          <div><span className="muted small">Driving license</span><strong>{me.driver_license_no}</strong></div>
          <div><span className="muted small">Offers by e-mail</span><strong>{me.marketing_opt_in ? 'Yes' : 'No'}</strong></div>
          <div><span className="muted small">Member since</span><strong>{fmtDate(me.created_at)}</strong></div>
        </div>
      </div>
      {me.role === 'customer' && (
        <div className="card section">
          <h3>Your data</h3>
          <p className="muted">You can download everything we store about you, or delete your account and all of its data.</p>
          <div className="actions">
            <button className="btn btn-ghost" onClick={download}>Download my data</button>
            <button className="btn btn-danger" disabled={busy} onClick={remove}>{busy ? 'Deleting…' : 'Delete my account & data'}</button>
          </div>
        </div>
      )}
    </div>
  );
}
