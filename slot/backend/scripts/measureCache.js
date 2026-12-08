// Measures 3 MISS + 3 HIT response times for GET /doctors and prints a README-ready table.
// Start the server and seed first. Usage: npm run measure:cache
require('dotenv').config();
const BASE = process.env.API_URL || `http://localhost:${process.env.PORT || 5000}/api/v1`;

async function timedGet() {
  const t0 = process.hrtime.bigint();
  const res = await fetch(`${BASE}/doctors`);
  await res.json();
  return { cache: res.headers.get('x-cache'), ms: Number(process.hrtime.bigint() - t0) / 1e6 };
}

(async () => {
  const login = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'doctor@medislot.com', password: 'Doctor@123' }),
  }).then((r) => r.json());
  const me = await fetch(`${BASE}/doctors/me`, { headers: { Authorization: `Bearer ${login.token}` } }).then((r) => r.json());
  const target = me.doctor;
  const rows = [];
  const misses = [];
  const hits = [];
  for (let i = 0; i < 3; i += 1) {
    // setting the same availability still deletes the cache key -> next GET is a MISS
    await fetch(`${BASE}/doctors/${target._id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${login.token}` },
      body: JSON.stringify({ isAvailable: target.isAvailable }),
    });
    const miss = await timedGet();
    const hit = await timedGet();
    misses.push(miss.ms); hits.push(hit.ms);
    rows.push(miss, hit);
  }
  const avg = (a) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2);
  console.log('| Request | Cache status | Response time (ms) |\n|---|---|---|');
  rows.forEach((r, i) => console.log(`| ${i + 1} | ${r.cache} | ${r.ms.toFixed(2)} |`));
  console.log(`\nAverage MISS: ${avg(misses)} ms`);
  console.log(`Average HIT : ${avg(hits)} ms`);
})().catch((e) => { console.error('Failed:', e.message); process.exit(1); });
