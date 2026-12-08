import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import NavBar from './components/NavBar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import LoginPage from './pages/LoginPage.jsx';
import BookAppointmentPage from './pages/BookAppointmentPage.jsx';
import MyAppointmentsPage from './pages/MyAppointmentsPage.jsx';

// DoctorPanel becomes its own JavaScript chunk, downloaded only when /doctor is opened
const DoctorPanel = lazy(() => import('./pages/DoctorPanel.jsx'));
const AdminPanel = lazy(() => import('./pages/AdminPanel.jsx'));

export default function App() {
  return (
    <>
      <NavBar />
      <Routes>
        <Route path="/" element={<LoginPage />} />
        <Route path="/book" element={<ProtectedRoute><BookAppointmentPage /></ProtectedRoute>} />
        <Route path="/my-appointments" element={<ProtectedRoute><MyAppointmentsPage /></ProtectedRoute>} />
        <Route
          path="/doctor"
          element={
            <ProtectedRoute roles={['doctor']}>
              <Suspense fallback={<main className="page"><p className="state">Loading doctor tools...</p></main>}>
                <DoctorPanel />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={['admin']}>
              <Suspense fallback={<main className="page"><p className="state">Loading admin tools...</p></main>}>
                <AdminPanel />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<LoginPage />} />
      </Routes>
    </>
  );
}
