// Presentational card: shows data and calls onCancel. It never talks to the API.
const STATUS_COLORS = {
  booked: 'badge-blue',
  'checked-in': 'badge-teal',
  'in-consultation': 'badge-orange',
  completed: 'badge-green',
  cancelled: 'badge-grey',
};

// 2026-12-15T00:00:00.000Z -> 15/12/2026 (UTC, so the day never shifts with time zones)
function formatDate(value) {
  const d = new Date(value);
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getUTCFullYear()}`;
}

export default function AppointmentCard({ appointmentNo, doctorName, date, timeSlot, visitType, status, fee, onCancel }) {
  return (
    <article className="card appointment-card">
      <div className="card-top">
        <h3>{appointmentNo}</h3>
        <span className={`badge ${STATUS_COLORS[status] || 'badge-grey'}`}>{status}</span>
      </div>
      <dl className="details">
        <div><dt>Doctor</dt><dd>{doctorName}</dd></div>
        <div><dt>Date</dt><dd>{formatDate(date)}</dd></div>
        <div><dt>Time</dt><dd>{timeSlot}</dd></div>
        <div>
          <dt>Visit</dt>
          <dd>{visitType} {visitType === 'video' && <span className="tag-video">VIDEO</span>}</dd>
        </div>
        <div><dt>Fee</dt><dd>₹{fee}</dd></div>
      </dl>
      {status === 'booked' && (
        <button type="button" className="btn btn-danger" onClick={() => onCancel(appointmentNo)}>
          Cancel appointment
        </button>
      )}
    </article>
  );
}
