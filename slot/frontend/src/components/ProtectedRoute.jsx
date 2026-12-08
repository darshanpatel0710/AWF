import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

// No token -> back to login.  Wrong role -> /my-appointments (admins go to /admin).
export default function ProtectedRoute({ children, roles }) {
  const { token, role } = useAuth();
  if (!token) return <Navigate to="/" replace />;
  if (roles && !roles.includes(role)) return <Navigate to={role === 'admin' ? '/admin' : '/my-appointments'} replace />;
  return children;
}
