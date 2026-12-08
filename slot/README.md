# MediSlot – Clinic Appointment Booking System

ITUE301 Advanced Web Development Frameworks – Practical Examination, Set B (CHARUSAT).
MediSlot lets patients book doctor appointments online, prevents two patients getting the same slot, and lets doctors manage availability.

## Features
- Patient registration (always creates a `patient`) and login with JWT (1 hour expiry)
- Role-based access: patient, doctor, admin
- Doctor list with fees, cached with node-cache (60 s, `X-Cache: HIT/MISS`)
- Booking with date, 8 time slots, in-person / video; fee calculated on the server (video = 80%, rounded)
- Double-booking prevention (HTTP 409); cancelled slots can be re-booked
- My Appointments with combined status + visit-type filters, cancel without re-fetching
- Doctor panel (lazy-loaded chunk): availability toggle, placeholder for status updates
- Status flow `booked → checked-in → in-consultation → completed` (doctor only)
- Async SMS-reminder simulation with EventEmitter (the API does not wait for it)

## Optional admin (extra, not required by the exam)
`npm run seed` also creates one admin: `admin@medislot.com` / `Admin@123` (change it after the exam). The admin panel at `/admin` adds doctors (profile + login account) and toggles any doctor's availability.
Each doctor login is linked to its own doctor profile (`User.doctorProfile`, an optional extra field). A doctor sees only his own appointments (`GET /api/v1/appointments/doctor`), his own profile (`GET /api/v1/doctors/me`), can change only his own availability and can move only his own patients' appointments to the next status.
Extra endpoints: `POST /api/v1/admin/doctors` and `PATCH /api/v1/admin/doctors/:id/availability` (admin only). Doctor logins from the seed: `doctor@medislot.com`, `rohan@medislot.com`, `kavita@medislot.com` (all `Doctor@123`).

## Tech stack
React 18 + Vite, React Router DOM, Context API, CSS · Node.js, Express, Mongoose, MongoDB, bcryptjs, jsonwebtoken, cors, dotenv, node-cache, EventEmitter.

## Folder structure
```
backend/   config/ models/ controllers/ routes/ middleware/ events/ listeners/ seed/ scripts/ server.js
frontend/  src/{components,pages,context,services} App.jsx main.jsx index.css
```

## Prerequisites
Node.js 18+, npm, Git, MongoDB (local Community Server with Compass, or a free Atlas cluster).

## Setup
### 1. Backend (terminal inside `backend/`)
```
npm install
copy .env.example .env        (Windows)   |   cp .env.example .env   (Mac/Linux)
```
Edit `.env`: `MONGO_URI` (local: `mongodb://127.0.0.1:27017/medislot`, or your Atlas string) and a long random `JWT_SECRET`.
```
npm run seed     # 3 doctors + doctor login (doctor@medislot.com / Doctor@123); safe to repeat
npm start        # http://localhost:5000
```
### 2. Frontend (terminal inside `frontend/`)
```
npm install
copy .env.example .env
npm run dev      # http://localhost:5173
```
Environment variables: backend `PORT`, `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`; frontend `VITE_API_URL`. Real `.env` files are git-ignored.

## API (base `/api/v1`)
| # | Method & path | Access | Purpose |
|---|---|---|---|
| 1 | POST `/auth/register` | Public | Register patient (bcrypt) |
| 2 | POST `/auth/login` | Public | Returns JWT `{id, role}` (1 h) |
| 3 | GET `/doctors` | Public | Doctor list (cached, `X-Cache`) |
| 4 | PATCH `/doctors/:id` | Doctor | Toggle availability, clears cache |
| 5 | POST `/appointments` | Patient | Book (201 / 400 / 409) |
| 6 | GET `/appointments/my` | Patient | Own appointments |
| 7 | PATCH `/appointments/:id/cancel` | Owner | Cancel a `booked` appointment (403 / 400) |
| 8 | PATCH `/appointments/:id/status` | Doctor | Move to the next status only (400 otherwise) |

Example – book (header `Authorization: Bearer <token>`):
```
POST /api/v1/appointments
{ "doctorId": "<id>", "date": "2027-03-17", "timeSlot": "10:30", "visitType": "video" }
→ 201 { "success": true, "appointment": { "appointmentNo": "MS-20270317-53N25", "fee": 640, "status": "booked", ... } }
Same doctor/date/slot again → 409 { "success": false, "message": "This time slot is already booked for the doctor" }
```
Errors always look like `{ "success": false, "message": "..." }`.

## Richardson Maturity Model
Level 2. Resources have their own URLs (`/doctors`, `/appointments`) and HTTP verbs plus status codes (201, 400, 401, 403, 404, 409) are used meaningfully.
It is not Level 3 because responses carry no hypermedia links (HATEOAS).

## Lazy-loading measurement (real `vite build` output, sizes in bytes)
| Build | Main bundle (`index-*.js`) | DoctorPanel chunk |
|---|---|---|
| Before (static import of DoctorPanel) | 180,136 B (180.14 kB) | – (inside main bundle) |
| After (`React.lazy` + `Suspense`) | 177,370 B (177.37 kB) | 2,903 B (2.90 kB) |

DoctorPanel is a separate file now, but it is small, so the main bundle shrinks by only 2,766 bytes. (AdminPanel is also lazy-loaded in both builds; verified locally via `npm run build`: `index-BzvUBI06.js` = 177,370 B, `DoctorPanel-DyNy2_P5.js` = 2,903 B, `AdminPanel-Bs3QRCzA.js` = 3,269 B.)
**Verification:** Chrome DevTools → Network → Slow 3G, open `/book` (no `DoctorPanel-*.js`), then open `/doctor` (chunk appears).

## Cache measurement (`npm run measure:cache`)
Measured locally on the backend (`GET /api/v1/doctors` alternating cache invalidation and cached hits):
| Request | Cache status | Response time (ms) |
|---|---|---|
| 1 | MISS | 22.86 |
| 2 | HIT | 4.26 |
| 3 | MISS | 26.59 |
| 4 | HIT | 3.87 |
| 5 | MISS | 26.90 |
| 6 | HIT | 2.94 |

Average MISS 25.45 ms, average HIT 3.69 ms. A HIT is served from memory, while a MISS must query MongoDB first.

## Scaling analysis (3 instances behind a load balancer)
Each instance would have its own node-cache, so one instance could serve stale availability after another changed it, and an in-process EventEmitter would only fire on the instance that took the booking (a crash loses the reminder). The slot-clash `findOne` check is not atomic, so two instances could both pass it and double-book.
Fixes: a shared Redis cache, a message broker/queue (e.g. RabbitMQ, BullMQ) for reminders, and a database-enforced unique constraint or transaction on doctor+date+slot. These keep the services stateless so any instance can handle any request.

## Testing
Start MongoDB, `npm run seed`, `npm start`, then in another terminal inside `backend/`: `npm run test:api` (41 checks: auth, escalation, expired token, fees, 409, cancel, status flow, cache MISS/HIT/invalidation).
Reminder order: in the server console, `[POST] [/api/v1/appointments] [201]` appears before `[REMINDER] done` (about 2 s later).
Frontend checks (login, filters, cancel, 401 logout, doctor route) are done manually in the browser.
