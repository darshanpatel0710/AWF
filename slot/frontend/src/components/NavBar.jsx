import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function NavBar() {
  const { token, user, role, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const home = role === 'admin' ? '/admin' : role === 'doctor' ? '/doctor' : '/book';

  return (
    <header className="navbar">
      <Link to={token ? home : '/'} className="brand">
        <span className="brand-mark">+</span> MediSlot
      </Link>
      {token && (
        <nav className="nav-links">
          {role === 'patient' && <Link to="/book">Book appointment</Link>}
          {role === 'patient' && <Link to="/my-appointments">My appointments</Link>}
          {role === 'doctor' && <Link to="/doctor">Doctor panel</Link>}
          {role === 'admin' && <Link to="/admin">Admin panel</Link>}
          <span className="nav-user">{user.name}</span>
          <button type="button" className="btn btn-ghost" onClick={handleLogout}>Log out</button>
        </nav>
      )}
    </header>
  );
}
