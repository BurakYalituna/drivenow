// FR-17: branches and vehicle categories (incl. daily rate)
import { useEffect, useState } from 'react';
import api, { errorMessage, money } from '../../api';
import Alert from '../../components/Alert.jsx';

export default function Settings() {
  const [branches, setBranches] = useState([]);
  const [categories, setCategories] = useState([]);
  const [b, setB] = useState(null);
  const [c, setC] = useState(null);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const load = () => {
    api.get('/admin/branches').then((r) => setBranches(r.data)).catch((e) => setError(errorMessage(e)));
    api.get('/categories').then((r) => setCategories(r.data));
  };
  useEffect(load, []);

  const run = async (fn, after) => {
    setError(''); setInfo('');
    try { const { data } = await fn(); setInfo(data.message || 'Saved.'); after(); load(); }
    catch (e) { setError(errorMessage(e)); }
  };

  const saveBranch = (e) => {
    e.preventDefault();
    const { id, ...body } = b;
    run(() => (id ? api.put(`/admin/branches/${id}`, body) : api.post('/admin/branches', body)), () => setB(null));
  };
  const saveCategory = (e) => {
    e.preventDefault();
    const body = { name: c.name, dailyRate: Number(c.dailyRate) };
    run(() => (c.id ? api.put(`/admin/categories/${c.id}`, body) : api.post('/admin/categories', body)), () => setC(null));
  };

  return (
    <>
      <h2>Branches & categories</h2>
      <Alert>{error}</Alert>
      <Alert type="success" onClose={() => setInfo('')}>{info}</Alert>

      <div className="card section">
        <div className="row-between"><h3>Branches</h3><button className="btn btn-primary btn-sm" onClick={() => setB({ name: '', city: '', address: '', phone: '', isActive: true })}>+ Add branch</button></div>
        {b && (
          <form className="grid-form" onSubmit={saveBranch}>
            <label>Name<input value={b.name} onChange={(e) => setB({ ...b, name: e.target.value })} required /></label>
            <label>City<input value={b.city} onChange={(e) => setB({ ...b, city: e.target.value })} required /></label>
            <label className="full">Address<input value={b.address} onChange={(e) => setB({ ...b, address: e.target.value })} required /></label>
            <label>Phone<input value={b.phone} onChange={(e) => setB({ ...b, phone: e.target.value })} required /></label>
            <label className="checkbox"><input type="checkbox" checked={b.isActive} onChange={(e) => setB({ ...b, isActive: e.target.checked })} /><span>Active</span></label>
            <div className="actions full"><button className="btn btn-primary btn-sm">Save</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => setB(null)}>Cancel</button></div>
          </form>
        )}
        <table className="table">
          <thead><tr><th>Name</th><th>City</th><th>Address</th><th>Phone</th><th>Status</th><th /></tr></thead>
          <tbody>{branches.map((x) => (
            <tr key={x.branch_id} className={x.is_active ? '' : 'dim'}>
              <td>{x.name}</td><td>{x.city}</td><td className="small">{x.address}</td><td className="small nowrap">{x.phone}</td>
              <td>{x.is_active ? 'Active' : 'Closed'}</td>
              <td><button className="btn btn-ghost btn-sm" onClick={() => setB({ id: x.branch_id, name: x.name, city: x.city, address: x.address, phone: x.phone, isActive: x.is_active })}>Edit</button></td>
            </tr>))}
          </tbody>
        </table>
      </div>

      <div className="card section">
        <div className="row-between"><h3>Vehicle categories</h3><button className="btn btn-primary btn-sm" onClick={() => setC({ name: '', dailyRate: '' })}>+ Add category</button></div>
        {c && (
          <form className="toolbar" onSubmit={saveCategory}>
            <input placeholder="Name" value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} required />
            <input type="number" min={1} placeholder="Daily rate ₺" value={c.dailyRate} onChange={(e) => setC({ ...c, dailyRate: e.target.value })} required />
            <button className="btn btn-primary btn-sm">Save</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => setC(null)}>Cancel</button>
          </form>
        )}
        <table className="table">
          <thead><tr><th>Name</th><th>Daily rate</th><th /></tr></thead>
          <tbody>{categories.map((x) => (
            <tr key={x.category_id}><td>{x.name}</td><td>{money(x.daily_rate)}</td>
              <td><button className="btn btn-ghost btn-sm" onClick={() => setC({ id: x.category_id, name: x.name, dailyRate: x.daily_rate })}>Edit</button></td></tr>))}
          </tbody>
        </table>
        <p className="muted small">Changing a daily rate only affects new bookings. Existing reservations keep the price the customer paid.</p>
      </div>
    </>
  );
}
