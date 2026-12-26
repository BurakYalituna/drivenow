// FR-08 .. FR-12: choose return branch, see the price, pay, get confirmation
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api, { errorMessage, money, fmtDate, daysBetween } from '../api';
import Alert from '../components/Alert.jsx';
import CarIcon from '../components/CarIcon.jsx';
import PaymentFields from './PaymentFields.jsx';

const emptyCard = { cardHolder: '', cardNumber: '', expiry: '', cvc: '' };

export default function Checkout() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const vehicleId = Number(params.get('vehicleId'));
  const startDate = params.get('startDate');
  const endDate = params.get('endDate');

  const [v, setV] = useState(null);
  const [branches, setBranches] = useState([]);
  const [returnBranchId, setReturn] = useState('');
  const [card, setCard] = useState(emptyCard);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  useEffect(() => {
    Promise.all([api.get(`/vehicles/${vehicleId}`), api.get('/branches')])
      .then(([vr, br]) => { setV(vr.data); setBranches(br.data); setReturn(String(vr.data.branch_id)); })
      .catch((e) => setError(errorMessage(e)));
  }, [vehicleId]);

  const days = daysBetween(startDate, endDate);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const { data } = await api.post('/reservations', {
        vehicleId, startDate, endDate, returnBranchId: Number(returnBranchId), payment: card,
      });
      setDone(data);
    } catch (err) {
      setError(errorMessage(err));
      if (err.response?.status === 402) setCard(emptyCard);
    } finally { setBusy(false); }
  };

  if (done) {
    return (
      <div className="container narrow">
        <div className="card section success-box">
          <div className="success-icon">✓</div>
          <h2>Your car is booked!</h2>
          <p>Reservation number <strong>#{done.reservationId}</strong></p>
          <p className="muted">{v.brand} {v.model} · {fmtDate(startDate)} – {fmtDate(endDate)} · {money(done.total)}</p>
          <p className="muted small">Pick-up at {v.branch}. Please bring your driving license.</p>
          <div className="actions center">
            <Link className="btn btn-primary" to="/my-reservations">My reservations</Link>
            <Link className="btn btn-ghost" to="/">Back to search</Link>
          </div>
        </div>
      </div>
    );
  }

  if (!v) return <div className="container narrow"><Alert>{error}</Alert>{!error && <p className="muted">Loading…</p>}</div>;

  return (
    <div className="container">
      <h2>Complete your booking</h2>
      <div className="detail">
        <form className="card section form-wide" onSubmit={submit}>
          <Alert>{error}</Alert>
          <h3>1. Return branch</h3>
          <label>Where will you return the car?
            <select value={returnBranchId} onChange={(e) => setReturn(e.target.value)}>
              {branches.map((b) => <option key={b.branch_id} value={b.branch_id}>{b.city} – {b.name}</option>)}
            </select>
          </label>
          <h3>2. Payment</h3>
          <PaymentFields card={card} setCard={setCard} />
          <button className="btn btn-primary btn-block" disabled={busy || days < 1}>{busy ? 'Processing…' : `Pay ${money(v.daily_rate * days)} and book`}</button>
        </form>
        <aside className="card booking-box">
          <CarIcon category={v.category} imageUrl={v.image_url} alt={`${v.brand} ${v.model}`} />
          <h3>{v.brand} {v.model}</h3>
          <div className="summary">
            <div className="row-between"><span className="muted">Pick-up</span><span>{fmtDate(startDate)}</span></div>
            <div className="row-between"><span className="muted">Return</span><span>{fmtDate(endDate)}</span></div>
            <div className="row-between"><span className="muted">Branch</span><span>{v.branch}</span></div>
            <hr />
            <div className="row-between"><span>{money(v.daily_rate)} × {days} days</span><strong>{money(v.daily_rate * days)}</strong></div>
          </div>
          <button type="button" className="btn btn-ghost btn-block" onClick={() => navigate(-1)}>Change car or dates</button>
        </aside>
      </div>
    </div>
  );
}
