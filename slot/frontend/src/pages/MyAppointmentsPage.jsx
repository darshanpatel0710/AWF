import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { request } from '../services/api.js';
import AppointmentCard from '../components/AppointmentCard.jsx';

const STATUS_OPTIONS = ['All', 'booked', 'checked-in', 'in-consultation', 'completed', 'cancelled'];
const VISIT_OPTIONS = ['All', 'in-person', 'video'];

export default function MyAppointmentsPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelError, setCancelError] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [visitFilter, setVisitFilter] = useState('All');

  useEffect(() => {
    request('/appointments/my', { token })
      .then((data) => setAppointments(data.appointments))
      .catch((err) => {
        if (err.status === 401) {
          logout();
          navigate('/');
        } else {
          setError('Unable to load your appointments. Please try again.');
        }
      })
      .finally(() => setLoading(false));
  }, [token, logout, navigate]);

  // Both filters work together on data already in memory (no new API call)
  const visible = appointments
    .filter((a) => statusFilter === 'All' || a.status === statusFilter)
    .filter((a) => visitFilter === 'All' || a.visitType === visitFilter);

  const handleCancel = async (appointmentNo) => {
    setCancelError('');
    const target = appointments.find((a) => a.appointmentNo === appointmentNo);
    try {
      const data = await request(`/appointments/${target._id}/cancel`, { method: 'PATCH', token });
      // update just this appointment from the server response - no re-fetch
      setAppointments((list) => list.map((a) => (a._id === target._id ? data.appointment : a)));
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/');
        return;
      }
      setCancelError(err.message);
    }
  };

  return (
    <main className="page">
      <h1>My appointments</h1>

      {loading && <p className="state">Loading your appointments...</p>}
      {!loading && error && <p className="msg msg-error" role="alert">{error}</p>}

      {!loading && !error && (
        <>
          <div className="filters">
            <div>
              <label htmlFor="statusFilter">Status</label>
              <select id="statusFilter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="visitFilter">Visit type</label>
              <select id="visitFilter" value={visitFilter} onChange={(e) => setVisitFilter(e.target.value)}>
                {VISIT_OPTIONS.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
          </div>

          {cancelError && <p className="msg msg-error" role="alert">{cancelError}</p>}

          {appointments.length === 0 ? (
            <div className="empty">
              <p>You have no appointments yet.</p>
              <Link to="/book" className="btn btn-primary">Book your first appointment</Link>
            </div>
          ) : visible.length === 0 ? (
            <div className="empty"><p>No appointments match these filters.</p></div>
          ) : (
            <div className="card-grid">
              {visible.map((a) => (
                <AppointmentCard
                  key={a._id}
                  appointmentNo={a.appointmentNo}
                  doctorName={a.doctorName}
                  date={a.date}
                  timeSlot={a.timeSlot}
                  visitType={a.visitType}
                  status={a.status}
                  fee={a.fee}
                  onCancel={handleCancel}
                />
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}
