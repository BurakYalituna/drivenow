// FR-13 (cancel), FR-14 (history), FR-15 (review), pay a pending booking
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage, money, fmtDate, isoToday } from '../api';
import Alert from '../components/Alert.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import PaymentFields from './PaymentFields.jsx';

const emptyCard = { cardHolder: '', cardNumber: '', expiry: '', cvc: '' };

export default function MyReservations() {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [open, setOpen] = useState(null); // { id, type: 'review' | 'pay' }
  const [review, setReview] = useState({ rating: 5, comment: '' });
  const [card, setCard] = useState(emptyCard);

  const load = () => api.get('/reservations/me').then((r) => setList(r.data)).catch((e) => setError(errorMessage(e)));
  useEffect(() => { load(); }, []);

  const run = async (fn) => {
    setError(''); setInfo('');
    try { const { data } = await fn(); setInfo(data?.message || 'Done.'); setOpen(null); load(); }
    catch (e) { setError(errorMessage(e)); }
  };

  const cancel = (r) => {
    if (window.confirm(`Cancel reservation #${r.reservation_id}? Your payment will be refunded.`)) {
      run(() => api.patch(`/reservations/${r.reservation_id}/cancel`));
    }
  };

  if (!list) return <div className="container"><Alert>{error}</Alert><p className="muted">Loading…</p></div>;

  return (
    <div className="container narrow-wide">
      <h2>My reservations</h2>
      <Alert>{error}</Alert>
      <Alert type="success" onClose={() => setInfo('')}>{info}</Alert>
      {list.length === 0 && <div className="empty card">You have no reservations yet. <Link to="/">Find a car</Link></div>}
      {list.map((r) => (
        <div key={r.reservation_id} className="card res-item">
          <div className="row-between">
            <div>
              <strong>{r.brand} {r.model}</strong> <span className="muted small">· {r.plate} · #{r.reservation_id}</span>
              <div className="muted small">{fmtDate(r.start_date)} → {fmtDate(r.end_date)} · {r.pickup_branch}{r.return_branch !== r.pickup_branch && ` → ${r.return_branch}`}</div>
            </div>
            <div className="right">
              <StatusBadge status={r.status} />
              <div><strong>{money(r.total_price)}</strong></div>
            </div>
          </div>
          <div className="actions">
            {r.status === 'confirmed' && r.start_date > isoToday() && <button className="btn btn-ghost btn-sm" onClick={() => cancel(r)}>Cancel</button>}
            {r.status === 'pending' && <>
              <span className="muted small">Payment needed within 15 minutes of booking.</span>
              <button className="btn btn-primary btn-sm" onClick={() => { setCard(emptyCard); setOpen({ id: r.reservation_id, type: 'pay' }); }}>Pay now</button>
              <button className="btn btn-ghost btn-sm" onClick={() => cancel(r)}>Cancel</button>
            </>}
            {r.status === 'completed' && !r.has_review && <button className="btn btn-ghost btn-sm" onClick={() => { setReview({ rating: 5, comment: '' }); setOpen({ id: r.reservation_id, type: 'review' }); }}>Write a review</button>}
            {r.status === 'completed' && r.has_review && <span className="muted small">Thanks for your review ✓</span>}
          </div>

          {open?.id === r.reservation_id && open.type === 'review' && (
            <form className="inline-form" onSubmit={(e) => { e.preventDefault(); run(() => api.post(`/reservations/${r.reservation_id}/review`, review)); }}>
              <label>Rating
                <select value={review.rating} onChange={(e) => setReview({ ...review, rating: Number(e.target.value) })}>
                  {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)} ({n})</option>)}
                </select>
              </label>
              <label>Comment<textarea rows={3} maxLength={500} value={review.comment} onChange={(e) => setReview({ ...review, comment: e.target.value })} required /></label>
              <div className="actions"><button className="btn btn-primary btn-sm">Send review</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(null)}>Close</button></div>
            </form>
          )}
          {open?.id === r.reservation_id && open.type === 'pay' && (
            <form className="inline-form" onSubmit={(e) => { e.preventDefault(); run(() => api.post(`/reservations/${r.reservation_id}/pay`, { payment: card })); }}>
              <PaymentFields card={card} setCard={setCard} />
              <div className="actions"><button className="btn btn-primary btn-sm">Pay {money(r.total_price)}</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(null)}>Close</button></div>
            </form>
          )}
        </div>
      ))}
    </div>
  );
}
