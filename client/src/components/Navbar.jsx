import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <header className="nav">
      <div className="nav-inner">
        <Link to="/" className="brand"><span className="brand-mark">D</span>DriveNow</Link>
        <nav className="nav-links">
          <NavLink to="/" end>Find a car</NavLink>
          {user?.role === 'customer' && <NavLink to="/my-reservations">My reservations</NavLink>}
          {user?.role === 'admin' && <NavLink to="/admin">Admin panel</NavLink>}
          {user ? (
            <>
              <NavLink to="/account">{user.fullName.split(' ')[0]}</NavLink>
              <button className="btn btn-ghost btn-sm" onClick={() => { logout(); navigate('/'); }}>Log out</button>
            </>
          ) : (
            <>
              <NavLink to="/login">Log in</NavLink>
              <Link to="/register" className="btn btn-primary btn-sm">Sign up</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
