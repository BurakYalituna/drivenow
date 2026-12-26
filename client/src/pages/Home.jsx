// FR-05 (filters) and FR-06 (only cars free for the chosen dates)
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { errorMessage, isoToday, addDays, daysBetween } from '../api';
import VehicleCard from '../components/VehicleCard.jsx';
import Alert from '../components/Alert.jsx';

export default function Home() {
  const [params, setParams] = useSearchParams();
  const [branches, setBranches] = useState([]);
  const [categories, setCategories] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const form = {
    branchId: params.get('branchId') || '',
    startDate: params.get('startDate') || addDays(isoToday(), 1),
    endDate: params.get('endDate') || addDays(isoToday(), 4),
    categoryId: params.get('categoryId') || '',
    transmission: params.get('transmission') || '',
    fuelType: params.get('fuelType') || '',
    maxPrice: params.get('maxPrice') || '',
  };
  const days = daysBetween(form.startDate, form.endDate);

  useEffect(() => {
    Promise.all([api.get('/branches'), api.get('/categories')])
      .then(([b, c]) => { setBranches(b.data); setCategories(c.data); })
      .catch((e) => setError(errorMessage(e)));
  }, []);

  useEffect(() => {
    setLoading(true);
    setError('');
    const query = Object.fromEntries(Object.entries(form).filter(([, v]) => v));
    api.get('/vehicles', { params: query })
      .then((r) => setVehicles(r.data))
      .catch((e) => { setVehicles([]); setError(errorMessage(e)); })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.toString()]);

  const update = (key, value) => {
    const next = { ...form, [key]: value };
    if (key === 'startDate' && next.endDate <= value) next.endDate = addDays(value, 1);
    setParams(Object.fromEntries(Object.entries(next).filter(([, v]) => v)));
  };

  const detailQuery = `?startDate=${form.startDate}&endDate=${form.endDate}`;

  return (
    <>
      <section className="hero">
        <div className="container">
          <h1>Rent a car in minutes.</h1>
          <p>Pick a branch and your dates. We only show cars that are really free for your whole trip.</p>
          <div className="search-bar card">
            <label>Pick-up branch
              <select value={form.branchId} onChange={(e) => update('branchId', e.target.value)}>
                <option value="">All branches</option>
                {branches.map((b) => <option key={b.branch_id} value={b.branch_id}>{b.city} – {b.name}</option>)}
              </select>
            </label>
            <label>Pick-up date
              <input type="date" min={isoToday()} value={form.startDate} onChange={(e) => update('startDate', e.target.value)} />
            </label>
            <label>Return date
              <input type="date" min={addDays(form.startDate, 1)} value={form.endDate} onChange={(e) => update('endDate', e.target.value)} />
            </label>
            <div className="search-days">{days > 0 ? `${days} day${days > 1 ? 's' : ''}` : ''}</div>
          </div>
        </div>
      </section>

      <div className="container layout-sidebar">
        <aside className="card filters">
          <h3>Filters</h3>
          <label>Category
            <select value={form.categoryId} onChange={(e) => update('categoryId', e.target.value)}>
              <option value="">Any</option>
              {categories.map((c) => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}
            </select>
          </label>
          <label>Transmission
            <select value={form.transmission} onChange={(e) => update('transmission', e.target.value)}>
              <option value="">Any</option><option value="automatic">Automatic</option><option value="manual">Manual</option>
            </select>
          </label>
          <label>Fuel
            <select value={form.fuelType} onChange={(e) => update('fuelType', e.target.value)}>
              <option value="">Any</option><option value="gasoline">Gasoline</option><option value="diesel">Diesel</option>
              <option value="hybrid">Hybrid</option><option value="electric">Electric</option>
            </select>
          </label>
          <label>Max price per day
            <select value={form.maxPrice} onChange={(e) => update('maxPrice', e.target.value)}>
              <option value="">Any</option><option value="1000">₺1,000</option><option value="1500">₺1,500</option>
              <option value="2000">₺2,000</option><option value="3000">₺3,000</option>
            </select>
          </label>
          <button className="btn btn-ghost btn-block" onClick={() => setParams({ startDate: form.startDate, endDate: form.endDate })}>Clear filters</button>
        </aside>

        <section>
          <Alert>{error}</Alert>
          <p className="muted">{loading ? 'Searching…' : `${vehicles.length} car${vehicles.length === 1 ? '' : 's'} available`}</p>
          <div className="grid">
            {vehicles.map((v) => <VehicleCard key={v.vehicle_id} v={v} days={days} query={detailQuery} />)}
          </div>
          {!loading && !error && vehicles.length === 0 && (
            <div className="empty card">No cars are free for these dates and filters. Try other dates or another branch.</div>
          )}
        </section>
      </div>
    </>
  );
}
