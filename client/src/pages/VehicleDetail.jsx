// FR-07: details, price and reviews of one vehicle
import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import api, { errorMessage, money, fmtDate, isoToday, addDays, daysBetween } from '../api';
import CarIcon from '../components/CarIcon.jsx';
import Alert from '../components/Alert.jsx';
import { useAuth } from '../AuthContext.jsx';

const Stars = ({ n }) => <span className="stars" aria-label={`${n} of 5 stars`}>{'★'.repeat(Math.round(n))}{'☆'.repeat(5 - Math.round(n))}</span>;

export default function VehicleDetail() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [v, setV] = useState(null);
  const [error, setError] = useState('');
  const [startDate, setStart] = useState(params.get('startDate') || addDays(isoToday(), 1));
  const [endDate, setEnd] = useState(params.get('endDate') || addDays(isoToday(), 4));

  useEffect(() => {
    api.get(`/vehicles/${id}`).then((r) => setV(r.data)).catch((e) => setError(errorMessage(e)));
  }, [id]);

  if (error) return <div className="container narrow"><Alert>{error}</Alert><Link to="/">← Back to search</Link></div>;
  if (!v) return <div className="container"><p className="muted">Loading…</p></div>;

  const days = daysBetween(startDate, endDate);
  const book = () => navigate(`/checkout?vehicleId=${v.vehicle_id}&startDate=${startDate}&endDate=${endDate}`);

  return (
    <div className="container">
      <Link to={`/?startDate=${startDate}&endDate=${endDate}`} className="back">← Back to results</Link>
      <div className="detail">
        <div>
          <div className="card detail-image"><CarIcon category={v.category} imageUrl={v.image_url} alt={`${v.brand} ${v.model}`} /></div>
          <div className="card section">
            <h2>{v.brand} {v.model} <span className="muted">{v.year}</span></h2>
            <div className="spec-grid">
              <div><span className="muted small">Category</span><strong>{v.category}</strong></div>
              <div><span className="muted small">Transmission</span><strong>{v.transmission}</strong></div>
              <div><span className="muted small">Fuel</span><strong>{v.fuel_type}</strong></div>
              <div><span className="muted small">Seats</span><strong>{v.seats}</strong></div>
              <div><span className="muted small">Mileage</span><strong>{v.mileage.toLocaleString('tr-TR')} km</strong></div>
              <div><span className="muted small">Pick-up</span><strong>{v.branch}, {v.city}</strong></div>
            </div>
          </div>
          <div className="card section">
            <h3>Reviews {v.averageRating && <span className="muted small">· <Stars n={v.averageRating} /> {v.averageRating}/5</span>}</h3>
            {v.reviews.length === 0 && <p className="muted">No reviews yet.</p>}
            {v.reviews.map((r, i) => (
              <div key={i} className="review">
                <div className="row-between"><strong>{r.reviewer}</strong><Stars n={r.rating} /></div>
                {/* React escapes text, so any HTML in a comment is shown as plain text */}
                <p>{r.comment}</p>
                <span className="muted small">{fmtDate(r.created_at)}</span>
              </div>
            ))}
          </div>
        </div>

        <aside className="card booking-box">
          <div className="price-big">{money(v.daily_rate)} <span className="muted small">/ day</span></div>
          <label>Pick-up date
            <input type="date" min={isoToday()} value={startDate} onChange={(e) => { setStart(e.target.value); if (endDate <= e.target.value) setEnd(addDays(e.target.value, 1)); }} />
          </label>
          <label>Return date
            <input type="date" min={addDays(startDate, 1)} value={endDate} onChange={(e) => setEnd(e.target.value)} />
          </label>
          {days > 0 && (
            <div className="summary">
              <div className="row-between"><span>{money(v.daily_rate)} × {days} day{days > 1 ? 's' : ''}</span><strong>{money(v.daily_rate * days)}</strong></div>
            </div>
          )}
          {user?.role === 'admin' ? (
            <p className="muted small">Log in with a customer account to book.</p>
          ) : (
            <button className="btn btn-primary btn-block" disabled={days < 1} onClick={book}>
              {user ? 'Continue to booking' : 'Log in to book'}
            </button>
          )}
          <p className="muted small center">Free cancellation until the day before pick-up.</p>
        </aside>
      </div>
    </div>
  );
}
