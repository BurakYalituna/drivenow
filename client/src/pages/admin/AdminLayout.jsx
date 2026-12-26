import { NavLink, Outlet } from 'react-router-dom';

export default function AdminLayout() {
  return (
    <div className="container admin">
      <aside className="admin-menu card">
        <div className="muted small upper">Admin panel</div>
        <NavLink to="/admin" end>Dashboard</NavLink>
        <NavLink to="/admin/reservations">Reservations</NavLink>
        <NavLink to="/admin/fleet">Fleet & maintenance</NavLink>
        <NavLink to="/admin/settings">Branches & categories</NavLink>
      </aside>
      <section className="admin-content"><Outlet /></section>
    </div>
  );
}
