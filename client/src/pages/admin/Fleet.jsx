// FR-16 (add / edit / deactivate vehicles) and FR-20 (maintenance)
import { Fragment, useEffect, useState } from 'react';
import api, { errorMessage, money, fmtDate, isoToday } from '../../api';
import Alert from '../../components/Alert.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';

const blank = { categoryId: '', branchId: '', plate: '', brand: '', model: '', year: new Date().getFullYear(),
  fuelType: 'gasoline', transmission: 'manual', seats: 5, mileage: 0, imageUrl: '' };

export default function Fleet() {
  const [vehicles, setVehicles] = useState([]);
  const [branches, setBranches] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(null);   // { id?, ...fields }
  const [maint, setMaint] = useState(null); // { id, records, serviceDate, description, cost }
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const load = () => api.get('/admin/vehicles').then((r) => setVehicles(r.data)).catch((e) => setError(errorMessage(e)));
  useEffect(() => {
    load();
    api.get('/admin/branches').then((r) => setBranches(r.data));
    api.get('/categories').then((r) => setCategories(r.data));
  }, []);

  const run = async (fn, after) => {
    setError(''); setInfo('');
    try { const { data } = await fn(); setInfo(data.message || 'Saved.'); after?.(); load(); }
    catch (e) { setError(errorMessage(e)); }
  };

  const edit = (v) => setForm({ id: v.vehicle_id, categoryId: v.category_id, branchId: v.branch_id, plate: v.plate, brand: v.brand,
    model: v.model, year: v.year, fuelType: v.fuel_type, transmission: v.transmission, seats: v.seats, mileage: v.mileage, imageUrl: v.image_url || '' });

  const save = (e) => {
    e.preventDefault();
    const { id, ...body } = form;
    const payload = { ...body, categoryId: Number(body.categoryId), branchId: Number(body.branchId) };
    run(() => (id ? api.put(`/admin/vehicles/${id}`, payload) : api.post('/admin/vehicles', payload)), () => setForm(null));
  };

  const openMaint = async (v) => {
    const { data } = await api.get(`/admin/vehicles/${v.vehicle_id}/maintenance`);
    setMaint({ id: v.vehicle_id, records: data, serviceDate: isoToday(), description: '', cost: '' });
  };

  const f = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

  return (
    <>
      <div className="row-between"><h2>Fleet & maintenance</h2>
        <button className="btn btn-primary btn-sm" onClick={() => setForm({ ...blank })}>+ Add vehicle</button></div>
      <Alert>{error}</Alert>
      <Alert type="success" onClose={() => setInfo('')}>{info}</Alert>

      {form && (
        <form className="card section grid-form" onSubmit={save}>
          <h3 className="full">{form.id ? `Edit vehicle #${form.id}` : 'New vehicle'}</h3>
          <label>Plate<input {...f('plate')} placeholder="58 ABC 123" required /></label>
          <label>Brand<input {...f('brand')} required /></label>
          <label>Model<input {...f('model')} required /></label>
          <label>Year<input type="number" {...f('year')} required /></label>
          <label>Category<select {...f('categoryId')} required><option value="">Choose…</option>{categories.map((c) => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}</select></label>
          <label>Branch<select {...f('branchId')} required><option value="">Choose…</option>{branches.map((b) => <option key={b.branch_id} value={b.branch_id}>{b.name}</option>)}</select></label>
          <label>Fuel<select {...f('fuelType')}><option>gasoline</option><option>diesel</option><option>hybrid</option><option>electric</option></select></label>
          <label>Transmission<select {...f('transmission')}><option>manual</option><option>automatic</option></select></label>
          <label>Seats<input type="number" {...f('seats')} /></label>
          <label>Mileage (km)<input type="number" {...f('mileage')} /></label>
          <label className="full">Photo URL (optional)<input {...f('imageUrl')} placeholder="https://…" /></label>
          <div className="actions full"><button className="btn btn-primary btn-sm">Save</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => setForm(null)}>Cancel</button></div>
        </form>
      )}

      <div className="card table-wrap">
        <table className="table">
          <thead><tr><th>Plate</th><th>Car</th><th>Category</th><th>Branch</th><th>km</th><th>Status</th><th /></tr></thead>
          <tbody>
            {vehicles.map((v) => (
              <Fragment key={v.vehicle_id}>
                <tr className={v.status === 'inactive' ? 'dim' : ''}>
                  <td className="nowrap">{v.plate}</td>
                  <td>{v.brand} {v.model} <span className="muted small">{v.year}</span></td>
                  <td>{v.category}<div className="muted small">{money(v.daily_rate)}/day</div></td>
                  <td className="small">{v.branch}</td>
                  <td className="small">{v.mileage.toLocaleString('tr-TR')}</td>
                  <td><StatusBadge status={v.status} /></td>
                  <td className="nowrap">
                    <button className="btn btn-ghost btn-sm" onClick={() => edit(v)}>Edit</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => openMaint(v)}>Maintenance</button>
                    {v.status === 'available' && <button className="btn btn-ghost btn-sm" onClick={() => run(() => api.patch(`/admin/vehicles/${v.vehicle_id}/status`, { status: 'inactive' }))}>Deactivate</button>}
                    {v.status === 'inactive' && <button className="btn btn-ghost btn-sm" onClick={() => run(() => api.patch(`/admin/vehicles/${v.vehicle_id}/status`, { status: 'available' }))}>Activate</button>}
                  </td>
                </tr>
                {maint?.id === v.vehicle_id && (
                  <tr className="form-row"><td colSpan={7}>
                    <div className="maint">
                      <div>
                        <strong>Service history</strong>
                        {maint.records.length === 0 && <p className="muted small">No records.</p>}
                        <ul className="plain">
                          {maint.records.map((m) => <li key={m.record_id}>{fmtDate(m.service_date)} – {m.description} · {money(m.cost)} {m.completed ? '✓' : <em>(in progress)</em>}</li>)}
                        </ul>
                        {v.status === 'maintenance' && <button className="btn btn-primary btn-sm" onClick={() => run(() => api.patch(`/admin/vehicles/${v.vehicle_id}/maintenance/finish`), () => setMaint(null))}>Finish maintenance</button>}
                      </div>
                      {v.status !== 'maintenance' && (
                        <form className="toolbar" onSubmit={(e) => { e.preventDefault(); run(() => api.post(`/admin/vehicles/${v.vehicle_id}/maintenance`, { serviceDate: maint.serviceDate, description: maint.description, cost: Number(maint.cost) }), () => setMaint(null)); }}>
                          <input type="date" value={maint.serviceDate} onChange={(e) => setMaint({ ...maint, serviceDate: e.target.value })} required />
                          <input placeholder="What is being done?" value={maint.description} onChange={(e) => setMaint({ ...maint, description: e.target.value })} required />
                          <input type="number" min={0} placeholder="Cost ₺" value={maint.cost} onChange={(e) => setMaint({ ...maint, cost: e.target.value })} required />
                          <button className="btn btn-primary btn-sm">Send to service</button>
                        </form>
                      )}
                      <button className="btn btn-ghost btn-sm" onClick={() => setMaint(null)}>Close</button>
                    </div>
                  </td></tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
