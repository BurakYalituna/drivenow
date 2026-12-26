import { Link } from 'react-router-dom';
import CarIcon from './CarIcon.jsx';
import { money } from '../api';

export default function VehicleCard({ v, days, query }) {
  return (
    <Link to={`/vehicles/${v.vehicle_id}${query}`} className="card vehicle-card">
      <CarIcon category={v.category} imageUrl={v.image_url} alt={`${v.brand} ${v.model}`} />
      <div className="vehicle-card-body">
        <div className="row-between">
          <span className="chip">{v.category}</span>
          <span className="muted small">{v.city}</span>
        </div>
        <h3>{v.brand} {v.model} <span className="muted">{v.year}</span></h3>
        <p className="muted small specs">
          <span>{v.transmission}</span><span>{v.fuel_type}</span><span>{v.seats} seats</span>
        </p>
        <div className="row-between price-row">
          <div><strong>{money(v.daily_rate)}</strong><span className="muted small"> / day</span></div>
          {days > 0 && <div className="small">Total <strong>{money(v.daily_rate * days)}</strong></div>}
        </div>
      </div>
    </Link>
  );
}
