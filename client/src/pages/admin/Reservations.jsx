// FR-18 (check-out), FR-19 (check-in + late fee), FR-22 (search)
import { Fragment, useEffect, useState } from 'react';
import api, { errorMessage, money, fmtDate, isoToday } from '../../api';
import Alert from '../../components/Alert.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';

export default function Reservations() {
  const [filters, setFilters] = useState({ q: '', status: '', date: '' });
  const [list, setList] = useState([]);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [open, setOpen] = useState(null); // { id, type: 'out' | 'in', mileage, returnDate }

  const load = () => {
    const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
    api.get('/admin/reservations', { params }).then((r) => setList(r.data)).catch((e) => setError(errorMessage(e)));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [filters.status, filters.date]);

  const run = async (fn) => {
    setError(''); setInfo('');
    try { const { data } = await fn(); setInfo(data.message); setOpen(null); load(); }
    catch (e) { setError(errorMessage(e)); }
  };

  return (
    <>
      <h2>Reservations</h2>
      <form className="card toolbar" onSubmit={(e) => { e.preventDefault(); load(); }}>
        <input placeholder="Customer name, plate or reservation no." value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
        <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
          <option value="">All statuses</option>
          {['pending', 'confirmed', 'active', 'completed', 'cancelled'].map((s) => <option key={s}>{s}</option>)}
        </select>
        <input type="date" value={filters.date} onChange={(e) => setFilters({ ...filters, date: e.target.value })} title="Reservations that include this day" />
        <button className="btn btn-primary btn-sm">Search</button>
      </form>
      <Alert>{error}</Alert>
      <Alert type="success" onClose={() => setInfo('')}>{info}</Alert>

      <div className="card table-wrap">
        <table className="table">
          <thead><tr><th>#</th><th>Customer</th><th>Car</th><th>Dates</th><th>Branches</th><th>Total</th><th>Status</th><th /></tr></thead>
          <tbody>
            {list.map((r) => (
              <Fragment key={r.reservation_id}>
                <tr>
                  <td>{r.reservation_id}</td>
                  <td>{r.full_name}<div className="muted small">{r.phone} · {r.driver_license_no}</div></td>
                  <td>{r.brand} {r.model}<div className="muted small">{r.plate}</div></td>
                  <td className="small">{fmtDate(r.start_date)}<br />{fmtDate(r.end_date)}{r.status === 'active' && r.end_date < isoToday() && <div className="late">overdue</div>}</td>
                  <td className="small">{r.pickup_branch}{r.return_branch !== r.pickup_branch && <><br />→ {r.return_branch}</>}</td>
                  <td>{money(r.total_price)}</td>
                  <td><StatusBadge status={r.status} /></td>
                  <td className="nowrap">
                    {r.status === 'confirmed' && r.start_date <= isoToday() && <button className="btn btn-primary btn-sm" onClick={() => setOpen({ id: r.reservation_id, type: 'out', mileage: r.mileage })}>Check out</button>}
                    {r.status === 'active' && <button className="btn btn-primary btn-sm" onClick={() => setOpen({ id: r.reservation_id, type: 'in', mileage: r.pickup_mileage, returnDate: isoToday() })}>Check in</button>}
                    {['pending', 'confirmed'].includes(r.status) && <button className="btn btn-ghost btn-sm" onClick={() => window.confirm('Cancel as no-show (no refund)?') && run(() => api.patch(`/admin/reservations/${r.reservation_id}/cancel`))}>No-show</button>}
                  </td>
                </tr>
                {open?.id === r.reservation_id && (
                  <tr className="form-row">
                    <td colSpan={8}>
                      <form className="toolbar" onSubmit={(e) => {
                        e.preventDefault();
                        run(() => open.type === 'out'
                          ? api.patch(`/admin/reservations/${r.reservation_id}/checkout`, { pickupMileage: Number(open.mileage) })
                          : api.patch(`/admin/reservations/${r.reservation_id}/checkin`, { returnMileage: Number(open.mileage), returnDate: open.returnDate }));
                      }}>
                        <strong>{open.type === 'out' ? 'Hand over the car' : 'Receive the car'}</strong>
                        {open.type === 'out' && <span className="muted small">Check the driving license: {r.driver_license_no}</span>}
                        <label className="inline">Mileage (km)<input type="number" min={0} value={open.mileage} onChange={(e) => setOpen({ ...open, mileage: e.target.value })} required /></label>
                        {open.type === 'in' && <label className="inline">Return date<input type="date" value={open.returnDate} onChange={(e) => setOpen({ ...open, returnDate: e.target.value })} /></label>}
                        <button className="btn btn-primary btn-sm">Confirm</button>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(null)}>Close</button>
                      </form>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
        {list.length === 0 && <p className="muted center">No reservations found.</p>}
      </div>
    </>
  );
}
