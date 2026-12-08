import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { request } from '../services/api.js';

const EMPTY_FORM = { name: '', specialization: '', consultationFee: '', email: '', password: '', phone: '' };

export default function AdminPanel() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [doctors, setDoctors] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    request('/doctors').then((data) => setDoctors(data.doctors)).catch(() => setError('Unable to load doctors.'));
  }, []);

  const handleError = (err) => {
    if (err.status === 401) {
      logout();
      navigate('/');
    } else {
      setError(err.message);
    }
  };

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleAdd = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    const fee = Number(form.consultationFee);
    if (!form.name.trim() || !form.specialization.trim() || !form.email.trim() || !form.password) {
      return setError('Fill in name, specialization, fee, email and password.');
    }
    if (!(fee >= 100 && fee <= 5000)) return setError('Consultation fee must be between 100 and 5000.');
    if (form.password.length < 6) return setError('Password must be at least 6 characters.');
    if (form.phone && !/^\d{10}$/.test(form.phone)) return setError('Phone number must be 10 digits.');

    setSaving(true);
    try {
      const data = await request('/admin/doctors', {
        method: 'POST',
        token,
        body: { ...form, consultationFee: fee, phone: form.phone || undefined },
      });
      setDoctors((list) => [...list, data.doctor]);
      setSuccess(`${data.doctor.name} added. Login email: ${data.loginEmail}`);
      setForm(EMPTY_FORM);
    } catch (err) {
      handleError(err);
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (doctor) => {
    setError('');
    setSuccess('');
    try {
      const data = await request(`/admin/doctors/${doctor._id}/availability`, {
        method: 'PATCH',
        token,
        body: { isAvailable: !doctor.isAvailable },
      });
      setDoctors((list) => list.map((d) => (d._id === doctor._id ? data.doctor : d)));
    } catch (err) {
      handleError(err);
    }
  };

  return (
    <main className="page">
      <h1>Admin Panel</h1>
      {error && <p className="msg msg-error" role="alert">{error}</p>}
      {success && <p className="msg msg-success">{success}</p>}

      <section className="card">
        <h2>Doctors and availability</h2>
        <ul className="plain-list">
          {doctors.map((d) => (
            <li key={d._id}>
              <span>{d.name} – {d.specialization} (₹{d.consultationFee})</span>
              <button type="button" className={`btn ${d.isAvailable ? 'btn-ghost' : 'btn-primary'}`} onClick={() => toggle(d)}>
                {d.isAvailable ? 'Mark unavailable' : 'Mark available'}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <form className="card form-card" onSubmit={handleAdd} noValidate>
        <h2>Add a doctor</h2>
        <label htmlFor="name">Doctor name</label>
        <input id="name" name="name" value={form.name} onChange={handleChange} placeholder="Dr. Neha Patel" />
        <label htmlFor="specialization">Specialization</label>
        <input id="specialization" name="specialization" value={form.specialization} onChange={handleChange} />
        <label htmlFor="consultationFee">Consultation fee (₹100 – ₹5000)</label>
        <input id="consultationFee" name="consultationFee" type="number" value={form.consultationFee} onChange={handleChange} />
        <label htmlFor="email">Login email</label>
        <input id="email" name="email" type="email" value={form.email} onChange={handleChange} />
        <label htmlFor="password">Login password</label>
        <input id="password" name="password" type="text" value={form.password} onChange={handleChange} />
        <label htmlFor="phone">Phone (optional, 10 digits)</label>
        <input id="phone" name="phone" inputMode="numeric" value={form.phone} onChange={handleChange} />
        <button type="submit" className="btn btn-primary" disabled={saving} style={{ marginTop: '1rem' }}>
          {saving ? 'Adding...' : 'Add doctor'}
        </button>
      </form>
    </main>
  );
}
