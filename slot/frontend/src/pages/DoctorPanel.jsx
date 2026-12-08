import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { request } from '../services/api.js';

// Loaded lazily (see App.jsx) so patients never download this code.
const NEXT_STATUS = { booked: 'checked-in', 'checked-in': 'in-consultation', 'in-consultation': 'completed' };
const STATUS_COLORS = {
  booked: 'badge-blue', 'checked-in': 'badge-teal', 'in-consultation': 'badge-orange', completed: 'badge-green', cancelled: 'badge-grey',
};

const formatDate = (value) => {
  const d = new Date(value);
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
};

export default function DoctorPanel() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [doctor, setDoctor] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const handleError = (err) => {
    if (err.status === 401) {
      logout();
      navigate('/');
    } else {
      setError(err.message);
    }
  };

  useEffect(() => {
    Promise.all([
      request('/doctors/me', { token }),
      request('/appointments/doctor', { token }),
    ])
      .then(([me, list]) => {
        setDoctor(me.doctor);
        setAppointments(list.appointments);
      })
      .catch(handleError)
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const toggleAvailability = async () => {
    setError('');
    try {
      const data = await request(`/doctors/${doctor._id}`, { method: 'PATCH', token, body: { isAvailable: !doctor.isAvailable } });
      setDoctor(data.doctor);
    } catch (err) {
      handleError(err);
    }
  };

  const advanceStatus = async (appointment) => {
    setError('');
    setBusyId(appointment._id);
    try {
      const data = await request(`/appointments/${appointment._id}/status`, {
        method: 'PATCH',
        token,
        body: { status: NEXT_STATUS[appointment.status] },
      });
      // update only this row from the server response
      setAppointments((list) => list.map((a) => (a._id === appointment._id ? data.appointment : a)));
    } catch (err) {
      handleError(err);
    } finally {
      setBusyId('');
    }
  };

  if (loading) return <main className="page"><p className="state">Loading your panel...</p></main>;

  return (
    <main className="page">
      <h1>Doctor Panel</h1>
      {error && <p className="msg msg-error" role="alert">{error}</p>}

      {doctor && (
        <section className="card">
          <h2>{doctor.name} – {doctor.specialization}</h2>
          <ul className="plain-list">
            <li>
              <span>
                Status: <span className={`badge ${doctor.isAvailable ? 'badge-green' : 'badge-grey'}`}>{doctor.isAvailable ? 'Available for booking' : 'Unavailable'}</span>
              </span>
              <button type="button" className={`btn ${doctor.isAvailable ? 'btn-ghost' : 'btn-primary'}`} onClick={toggleAvailability}>
                {doctor.isAvailable ? 'Mark unavailable' : 'Mark available'}
              </button>
            </li>
          </ul>
        </section>
      )}

      <section className="card">
        <h2>My patients' appointments</h2>
        {appointments.length === 0 ? (
          <p className="state">No appointments have been booked with you yet.</p>
        ) : (
          <ul className="plain-list">
            {appointments.map((a) => (
              <li key={a._id}>
                <span>
                  <strong>{a.patientName || 'Patient'}</strong> · {formatDate(a.date)} at {a.timeSlot} · {a.visitType}
                  {a.visitType === 'video' && <span className="tag-video">VIDEO</span>}
                  <br />
                  <small className="state">{a.appointmentNo} · ₹{a.fee}{a.patientPhone ? ` · ${a.patientPhone}` : ''}</small>
                </span>
                <span style={{ display: 'flex', gap: '.6rem', alignItems: 'center' }}>
                  <span className={`badge ${STATUS_COLORS[a.status]}`}>{a.status}</span>
                  {NEXT_STATUS[a.status] && (
                    <button type="button" className="btn btn-primary" disabled={busyId === a._id} onClick={() => advanceStatus(a)}>
                      Mark {NEXT_STATUS[a.status]}
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
