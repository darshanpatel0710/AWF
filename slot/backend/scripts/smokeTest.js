// Automated API checks. Start the server first (npm start) and seed (npm run seed), then: npm run test:api
require('dotenv').config();
const jwt = require('jsonwebtoken');
const BASE = process.env.API_URL || `http://localhost:${process.env.PORT || 5000}/api/v1`;

let passed = 0;
let failed = 0;
async function call(method, path, body, token) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try { data = await res.json(); } catch { /* empty body */ }
  return { status: res.status, data, headers: res.headers };
}
function check(name, condition, extra = '') {
  if (condition) { passed += 1; console.log(`  PASS  ${name}`); }
  else { failed += 1; console.log(`  FAIL  ${name} ${extra}`); }
}
const futureDate = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

(async () => {
  const stamp = Date.now();
  const pw = 'Secret123';
  console.log(`Testing ${BASE}\n`);

  // ---- Auth
  let r = await call('POST', '/auth/register', { name: 'Pat One', email: `p1_${stamp}@test.com`, password: pw, phone: '9999999999', role: 'admin' });
  check('register patient -> 201', r.status === 201);
  check('privilege escalation ignored (role = patient)', r.data.user && r.data.user.role === 'patient');
  check('password hash not returned', !JSON.stringify(r.data).includes('$2'));
  r = await call('POST', '/auth/register', { name: 'Pat One', email: `p1_${stamp}@test.com`, password: pw });
  check('duplicate email -> 409', r.status === 409);
  r = await call('POST', '/auth/register', { name: 'X', email: `x_${stamp}@test.com`, password: pw, phone: '123' });
  check('bad phone -> 400', r.status === 400);
  await call('POST', '/auth/register', { name: 'Pat Two', email: `p2_${stamp}@test.com`, password: pw });

  r = await call('POST', '/auth/login', { email: `p1_${stamp}@test.com`, password: 'wrong' });
  check('invalid password -> 401', r.status === 401);
  r = await call('POST', '/auth/login', { email: `p1_${stamp}@test.com`, password: pw });
  check('login -> 200 + token', r.status === 200 && !!r.data.token);
  const p1 = r.data.token;
  r = await call('POST', '/auth/login', { email: `p2_${stamp}@test.com`, password: pw });
  const p2 = r.data.token;
  r = await call('POST', '/auth/login', { email: 'doctor@medislot.com', password: 'Doctor@123' });
  check('doctor login (run npm run seed first)', r.status === 200 && r.data.user.role === 'doctor');
  const doc = r.data.token;

  r = await call('GET', '/appointments/my');
  check('missing token -> 401', r.status === 401);
  const expired = jwt.sign({ id: '507f1f77bcf86cd799439011', role: 'patient' }, process.env.JWT_SECRET, { expiresIn: -10 });
  r = await call('GET', '/appointments/my', null, expired);
  check('expired token -> 401', r.status === 401);
  r = await call('PATCH', '/doctors/507f1f77bcf86cd799439011', {}, p1);
  check('patient on doctor-only route -> 403', r.status === 403);

  // ---- Doctors + cache
  r = await call('GET', '/doctors');
  const doctors = r.data.doctors || [];
  check('GET doctors -> 200', r.status === 200 && doctors.length >= 3);
  const cardio = doctors.find((d) => d.specialization === 'Cardiologist');
  const neuro = doctors.find((d) => d.specialization === 'Neurologist');
  r = await call('PATCH', `/doctors/${cardio._id}`, { isAvailable: true }, doc); // forces a cache invalidation
  r = await call('GET', '/doctors');
  check('X-Cache: MISS after invalidation', r.headers.get('x-cache') === 'MISS');
  r = await call('GET', '/doctors');
  check('X-Cache: HIT on second call', r.headers.get('x-cache') === 'HIT');
  await call('PATCH', `/doctors/${cardio._id}`, { isAvailable: false }, doc);
  r = await call('GET', '/doctors');
  check('cache invalidated, fresh data returned', r.headers.get('x-cache') === 'MISS' && r.data.doctors.find((d) => d._id === cardio._id).isAvailable === false);
  await call('PATCH', `/doctors/${cardio._id}`, { isAvailable: true }, doc);

  // ---- Appointments
  const date = futureDate(10 + Math.floor(Math.random() * 300));
  const slot = '10:30';
  r = await call('POST', '/appointments', { doctorId: cardio._id, date, timeSlot: slot, visitType: 'in-person', fee: 1 }, p1);
  check('book in-person -> 201', r.status === 201);
  check(`in-person fee = ${cardio.consultationFee} (client fee ignored)`, r.data.appointment && r.data.appointment.fee === cardio.consultationFee);
  const apt = r.data.appointment;
  r = await call('POST', '/appointments', { doctorId: cardio._id, date, timeSlot: slot }, p2);
  check('double booking -> 409', r.status === 409);
  r = await call('POST', '/appointments', { doctorId: cardio._id, date, timeSlot: '11:00', visitType: 'video' }, p1);
  check('video fee = 80% rounded', r.status === 201 && r.data.appointment.fee === Math.round(cardio.consultationFee * 0.8));
  r = await call('POST', '/appointments', { doctorId: neuro._id, date, timeSlot: slot }, p1);
  check('unavailable doctor -> 400', r.status === 400);
  r = await call('POST', '/appointments', { doctorId: cardio._id, date: '2020-01-01', timeSlot: slot }, p1);
  check('past date -> 400', r.status === 400);
  r = await call('POST', '/appointments', { doctorId: cardio._id, date, timeSlot: '13:00' }, p1);
  check('invalid time slot -> 400', r.status === 400);
  r = await call('POST', '/appointments', { doctorId: 'abc', date, timeSlot: slot }, p1);
  check('invalid doctor id -> 400', r.status === 400);
  r = await call('POST', '/appointments', { doctorId: cardio._id, date, timeSlot: '12:00', visitType: 'phone' }, p1);
  check('invalid visit type -> 400', r.status === 400);

  r = await call('GET', '/appointments/my', null, p1);
  check('my appointments lists 2', r.status === 200 && r.data.count === 2 && !!r.data.appointments[0].doctorName);

  r = await call('PATCH', `/appointments/${apt._id}/cancel`, null, p2);
  check('cancel by another patient -> 403', r.status === 403);
  r = await call('PATCH', `/appointments/${apt._id}/cancel`, null, p1);
  check('cancel own -> 200 cancelled', r.status === 200 && r.data.appointment.status === 'cancelled');
  r = await call('PATCH', `/appointments/${apt._id}/cancel`, null, p1);
  check('cancel non-booked -> 400', r.status === 400);
  r = await call('POST', '/appointments', { doctorId: cardio._id, date, timeSlot: slot }, p2);
  check('cancelled slot can be re-booked -> 201', r.status === 201);
  const apt2 = r.data.appointment;

  // ---- Status flow
  r = await call('PATCH', `/appointments/${apt2._id}/status`, { status: 'completed' }, doc);
  check('skipped transition -> 400', r.status === 400);
  for (const s of ['checked-in', 'in-consultation', 'completed']) {
    r = await call('PATCH', `/appointments/${apt2._id}/status`, { status: s }, doc);
    check(`forward transition -> ${s}`, r.status === 200 && r.data.appointment.status === s);
  }
  r = await call('PATCH', `/appointments/${apt2._id}/status`, { status: 'booked' }, doc);
  check('backward transition -> 400', r.status === 400);
  // ---- Doctor sees only his own data
  r = await call('POST', '/auth/login', { email: 'rohan@medislot.com', password: 'Doctor@123' });
  const doc2 = r.data.token;
  r = await call('GET', '/doctors/me', null, doc);
  check('doctor /me returns own profile (Cardiologist)', r.status === 200 && r.data.doctor.specialization === 'Cardiologist');
  r = await call('GET', '/appointments/doctor', null, doc);
  check('doctor lists own appointments with patient name', r.status === 200 && r.data.count >= 1 && !!r.data.appointments[0].patientName);
  r = await call('GET', '/appointments/doctor', null, doc2);
  check('other doctor does not see these appointments', r.status === 200 && !r.data.appointments.some((a) => a._id === apt2._id));
  r = await call('PATCH', `/appointments/${apt2._id}/status`, { status: 'checked-in' }, doc2);
  check("other doctor cannot update status -> 403", r.status === 403);
  r = await call('PATCH', `/doctors/${cardio._id}`, { isAvailable: true }, doc2);
  check("doctor cannot change another doctor's availability -> 403", r.status === 403);
  r = await call('GET', '/appointments/doctor', null, p1);
  check('patient on doctor appointments route -> 403', r.status === 403);
  r = await call('GET', '/nothing-here');
  check('unknown route -> 404 JSON', r.status === 404 && r.data.success === false);

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('Test run crashed:', e.message); process.exit(1); });
