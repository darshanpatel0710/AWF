import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { request } from '../services/api.js';

const TIME_SLOTS = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30'];

export default function BookAppointmentPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState('');
  const [timeSlot, setTimeSlot] = useState('');
  const [visitType, setVisitType] = useState('in-person');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bookedNo, setBookedNo] = useState('');

  useEffect(() => {
    request('/doctors')
      .then((data) => setDoctors(data.doctors))
      .catch(() => setLoadError('Unable to load doctors. Please try again.'))
      .finally(() => setLoading(false));
  }, []);

  // Payable fee is DERIVED while rendering (no extra state): doctor + visit type
  const selectedDoctor = doctors.find((d) => d._id === doctorId);
  const payableFee = selectedDoctor
    ? visitType === 'video' ? Math.round(selectedDoctor.consultationFee * 0.8) : selectedDoctor.consultationFee
    : null;

  const today = new Date().toISOString().slice(0, 10);
  const availableDoctors = doctors.filter((d) => d.isAvailable);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBookedNo('');
    if (!doctorId || !date || !timeSlot) return setError('Select a doctor, a date and a time slot.');

    setSubmitting(true);
    try {
      // the fee is NOT sent: the server calculates it
      const data = await request('/appointments', { method: 'POST', token, body: { doctorId, date, timeSlot, visitType } });
      setBookedNo(data.appointment.appointmentNo);
      setTimeSlot('');
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/');
        return;
      }
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <main className="page"><p className="state">Loading doctors...</p></main>;
  if (loadError) return <main className="page"><p className="msg msg-error">{loadError}</p></main>;

  return (
    <main className="page">
      <h1>Book an appointment</h1>

      <section className="doctor-list" aria-label="Doctors">
        {doctors.map((d) => (
          <div key={d._id} className={`card doctor-card ${d.isAvailable ? '' : 'is-off'}`}>
            <h3>{d.name}</h3>
            <p>{d.specialization}</p>
            <p className="fee">₹{d.consultationFee} <span>per visit</span></p>
            <span className={`badge ${d.isAvailable ? 'badge-green' : 'badge-grey'}`}>{d.isAvailable ? 'Available' : 'Unavailable'}</span>
          </div>
        ))}
      </section>

      <form className="card form-card" onSubmit={handleSubmit} noValidate>
        <label htmlFor="doctor">Doctor</label>
        <select id="doctor" value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
          <option value="">Select a doctor</option>
          {availableDoctors.map((d) => (
            <option key={d._id} value={d._id}>{d.name} – {d.specialization}</option>
          ))}
        </select>

        <label htmlFor="date">Date</label>
        <input id="date" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />

        <label htmlFor="slot">Time slot</label>
        <select id="slot" value={timeSlot} onChange={(e) => setTimeSlot(e.target.value)}>
          <option value="">Select a time slot</option>
          {TIME_SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>

        <fieldset>
          <legend>Visit type</legend>
          <label className="radio"><input type="radio" name="visit" value="in-person" checked={visitType === 'in-person'} onChange={(e) => setVisitType(e.target.value)} /> In-person</label>
          <label className="radio"><input type="radio" name="visit" value="video" checked={visitType === 'video'} onChange={(e) => setVisitType(e.target.value)} /> Video (20% off)</label>
        </fieldset>

        <p className="payable">Payable fee: <strong>{payableFee === null ? '—' : `₹${payableFee}`}</strong></p>

        {error && <p className="msg msg-error" role="alert">{error}</p>}
        {bookedNo && <p className="msg msg-success">Appointment booked. Your appointment number is <strong>{bookedNo}</strong>.</p>}

        <button type="submit" className="btn btn-primary" disabled={submitting}>{submitting ? 'Booking...' : 'Book appointment'}</button>
      </form>
    </main>
  );
}
