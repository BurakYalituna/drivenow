// FR-21: active rentals, monthly revenue, most rented categories
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage, money, fmtDate } from '../../api';
import Alert from '../../components/Alert.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';

export default function Dashboard() {
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api.get('/admin/stats').then((r) => setS(r.data)).catch((e) => setError(errorMessage(e))); }, []);
  if (!s) return <><Alert>{error}</Alert>{!error && <p className="muted">Loading…</p>}</>;

  const max = Math.max(1, ...s.categories.map((c) => c.rentals));
  const fleet = Object.fromEntries(s.fleet.map((f) => [f.status, f.count]));

  return (
    <>
      <h2>Dashboard</h2>
      <div className="stats">
        <div className="card stat"><span className="muted small">Active rentals</span><strong>{s.activeRentals}</strong></div>
        <div className="card stat"><span className="muted small">Upcoming bookings</span><strong>{s.upcoming}</strong></div>
        <div className="card stat"><span className="muted small">Revenue this month</span><strong>{money(s.revenueThisMonth)}</strong></div>
        <div className="card stat"><span className="muted small">Fleet</span><strong>{(fleet.available || 0)} free</strong>
          <span className="muted small">{fleet.rented || 0} rented · {fleet.maintenance || 0} in service</span></div>
      </div>
      {(s.toCheckOut > 0 || s.toCheckIn > 0) && (
        <Alert type="info">Today: {s.toCheckOut} car(s) to hand over, {s.toCheckIn} car(s) due back or overdue. <Link to="/admin/reservations">Go to reservations →</Link></Alert>
      )}
      <div className="two-col">
        <div className="card section">
          <h3>Most rented categories</h3>
          {s.categories.map((c) => (
            <div key={c.name} className="bar-row">
              <span>{c.name}</span>
              <div className="bar"><div style={{ width: `${(c.rentals / max) * 100}%` }} /></div>
              <span className="muted small">{c.rentals}</span>
            </div>
          ))}
        </div>
        <div className="card section">
          <h3>Latest reservations</h3>
          <table className="table compact">
            <tbody>
              {s.recent.map((r) => (
                <tr key={r.reservation_id}>
                  <td>#{r.reservation_id}</td><td>{r.full_name}</td><td className="muted small">{r.plate}</td>
                  <td className="muted small">{fmtDate(r.start_date)}</td><td><StatusBadge status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
