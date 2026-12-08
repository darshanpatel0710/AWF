import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { request } from '../services/api.js';

const homeFor = (r) => (r === 'admin' ? '/admin' : r === 'doctor' ? '/doctor' : '/book');

export default function LoginPage() {
  const { token, role, login } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (token) return <Navigate to={homeFor(role)} replace />;

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const validate = () => {
    if (!/^\S+@\S+\.\S+$/.test(form.email)) return 'Enter a valid email address.';
    if (form.password.length < 6) return 'Password must be at least 6 characters.';
    if (mode === 'register') {
      if (!form.name.trim()) return 'Enter your full name.';
      if (form.phone && !/^\d{10}$/.test(form.phone)) return 'Phone number must be 10 digits.';
    }
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    const problem = validate();
    if (problem) return setError(problem);

    setSubmitting(true);
    try {
      if (mode === 'register') {
        await request('/auth/register', {
          method: 'POST',
          body: { name: form.name, email: form.email, phone: form.phone || undefined, password: form.password },
        });
        setMode('login');
        setSuccess('Account created. Log in to continue.');
        setForm({ ...form, password: '' });
      } else {
        const data = await request('/auth/login', { method: 'POST', body: { email: form.email, password: form.password } });
        login(data.user, data.token);
        navigate(homeFor(data.user.role));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-intro">
        <h1>Book your doctor visit without phone calls.</h1>
        <p>Choose a doctor, pick a free slot and see your fee before you confirm. Track every appointment in one place.</p>
      </section>
      <form className="card auth-card" onSubmit={handleSubmit} noValidate>
        <h2>{mode === 'login' ? 'Log in' : 'Create patient account'}</h2>
        {mode === 'register' && (
          <>
            <label htmlFor="name">Full name</label>
            <input id="name" name="name" value={form.name} onChange={handleChange} />
            <label htmlFor="phone">Phone (optional)</label>
            <input id="phone" name="phone" inputMode="numeric" value={form.phone} onChange={handleChange} />
          </>
        )}
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" value={form.email} onChange={handleChange} />
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" value={form.password} onChange={handleChange} />

        {error && <p className="msg msg-error" role="alert">{error}</p>}
        {success && <p className="msg msg-success">{success}</p>}

        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Please wait...' : mode === 'login' ? 'Log in' : 'Create account'}
        </button>
        <button
          type="button"
          className="btn btn-link"
          onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); setSuccess(''); }}
        >
          {mode === 'login' ? 'New patient? Create an account' : 'Already registered? Log in'}
        </button>
      </form>
    </main>
  );
}
