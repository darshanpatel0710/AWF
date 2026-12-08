# MediSlot (Set B) — Requirement Analysis & Implementation Plan

## 1. Requirement Analysis Summary

**Project:** MediSlot Clinic Appointment Booking System (`ITUE301` Open-Book Practical Exam — Set B)  
**Target Repository Structure:** `itue301-exam-[roll-number]-[batch]` containing `/frontend`, `/backend`, `README.md`, and `.env.example` (no `.env` committed).

### Core Domain & Business Rules
- **Collections (exact names):**
  - `User`: `name`, `email` (unique, lowercase), `password` (bcrypt hashed, `select: false`), `phone` (10-digit regex `/^\d{10}$/`), `role` (`patient | doctor | admin`, default `patient`), `{ timestamps: true }`.
  - `Doctor`: `name`, `specialization`, `consultationFee` (`100`–`5000`), `isAvailable` (`Boolean`, default `true`), `{ timestamps: true }`.
  - `Appointment`: `appointmentNo` (unique), `patientId` (`ref: User`), `doctorId` (`ref: Doctor`), `date` (`Date`, normalized to midnight UTC), `timeSlot` (8 allowed slots: `09:00`, `09:30`, `10:00`, `10:30`, `11:00`, `11:30`, `12:00`, `12:30`), `visitType` (`in-person | video`, default `in-person`), `fee` (`min: 0`), `status` (`booked | checked-in | in-consultation | completed | cancelled`, default `booked`), `{ timestamps: true }`.
- **Indexes on `Appointment`:** `{ doctorId: 1, date: 1, timeSlot: 1 }` and `{ patientId: 1, date: -1 }`.
- **Fee Calculation Rule:** `consultationFee` for `in-person`; `Math.round(consultationFee * 0.8)` for `video`. Computed on the server (ignoring client-sent `fee`) and derived during render on the frontend (not stored in separate React state).
- **Status Transitions:**
  - Cancel (`PATCH /api/v1/appointments/:id/cancel`): Owner-only (`403` otherwise); allowed only when `status === 'booked'` (`400` otherwise). Cancelled slots become bookable again.
  - Advance (`PATCH /api/v1/appointments/:id/status`): Doctor-only; strictly forward-only (`booked -> checked-in -> in-consultation -> completed`), returning `400` on any backward or skipped step.

---

## 2. Planned Directory Structure

```text
AWF_Practical/
├── .env.example                    # Root or per-folder template (committed)
├── README.md                       # Run steps, Richardson level, tables, scaling analysis
├── backend/
│   ├── .env.example                # MONGO_URI, JWT_SECRET, PORT
│   ├── package.json                # start script: "node server.js"
│   ├── server.js                   # Entry point: DB connect, register listener, start Express
│   ├── seed.js                     # Seeds >=3 doctors (1 unavailable) + doctor login account
│   ├── config/
│   │   └── db.js                   # Mongoose connection helper
│   ├── models/
│   │   ├── User.js
│   │   ├── Doctor.js
│   │   └── Appointment.js
│   ├── middleware/
│   │   ├── requestLogger.js        # [METHOD] [PATH] [STATUS] [RESPONSE-TIME ms] via res.on('finish')
│   │   ├── authGuard.js            # Verifies Bearer JWT, sets req.user = { id, role }
│   │   ├── authorize.js            # authorize(...roles) -> 403 if role not permitted
│   │   ├── validateAppointment.js  # Validates POST body before any DB call -> 400
│   │   └── errorHandler.js         # 404 handler + global error mapper (ValidationError, 11000, CastError)
│   ├── events/
│   │   └── appointmentEvents.js    # Custom EventEmitter subclass, singleton export
│   ├── listeners/
│   │   └── reminderListener.js     # Async 2s SMS reminder logger with try/catch error safety
│   ├── utils/
│   │   └── cache.js                # Shared node-cache instance (TTL: 60s, key: 'doctors:all')
│   └── routes/
│       ├── authRoutes.js           # /api/v1/auth/register, /api/v1/auth/login
│       ├── doctorRoutes.js         # /api/v1/doctors, /api/v1/doctors/:id
│       └── appointmentRoutes.js    # /api/v1/appointments, /my, /:id/cancel, /:id/status
└── frontend/
    ├── .env.example                # VITE_API_URL=http://localhost:5000/api/v1
    ├── package.json
    └── src/
        ├── App.jsx                 # BrowserRouter, Routes, Suspense + React.lazy(DoctorPanel)
        ├── main.jsx
        ├── api/
        │   └── client.js           # fetch/axios wrapper reading import.meta.env.VITE_API_URL
        ├── context/
        │   └── AuthContext.jsx     # { user, token, role, login, logout }
        ├── components/
        │   ├── NavBar.jsx          # React Router <Link> navigation
        │   ├── ProtectedRoute.jsx  # Token check + optional role guard
        │   └── AppointmentCard.jsx # Pure presentational card (DD/MM/YYYY, colour pill, VIDEO tag, Cancel btn)
        └── pages/
            ├── LoginPage.jsx       # Login & Patient Registration UI
            ├── BookAppointmentPage.jsx
            ├── MyAppointmentsPage.jsx
            └── DoctorPanel.jsx     # Lazy-loaded chunk; role 'doctor' check
```

---

## 3. Step-by-Step Implementation Plan

### Phase 1: Backend Foundation, Models & Middleware (Tasks 3 & 4)
1. **Initialize `/backend`:**
   - Run `npm init -y` and install `express`, `mongoose`, `dotenv`, `cors`, `jsonwebtoken`, `bcrypt`, `node-cache`.
   - Configure `package.json` `"start": "node server.js"` and create `backend/.env.example` + local `backend/.env`.
2. **Database & Mongoose Schemas (`/models`):**
   - `User.js`: Exact field rules (`select: false` on password, 10-digit regex on phone, `lowercase: true` on email, role enum).
   - `Doctor.js`: `consultationFee` min `100` max `5000`, `isAvailable` default `true`.
   - `Appointment.js`: 8-slot enum, `visitType` enum, `fee` min `0`, `status` enum, and both compound indexes (`{ doctorId: 1, date: 1, timeSlot: 1 }` and `{ patientId: 1, date: -1 }`).
3. **Seed Script (`seed.js`):**
   - Seed at least 3 doctors (with 1 having `isAvailable: false`) and a doctor user account (`role: 'doctor'`, hashed password) so doctor endpoints & `DoctorPanel` can be tested immediately.
4. **Middleware Pipeline (`/middleware`):**
   - `requestLogger.js`: Record `process.hrtime.bigint()` or `Date.now()` at request start and log `[METHOD] [PATH] [STATUS] [RESPONSE-TIME ms]` inside `res.on('finish')`.
   - `authGuard.js`: Extract `Bearer <token>`, verify with `JWT_SECRET`, attach `req.user = { id, role }`, return `401` on missing/invalid/expired tokens.
   - `authorize.js`: Factory `authorize(...roles)` returning `403` if `!roles.includes(req.user?.role)`.
   - `validateAppointment.js`: Validate `doctorId` (`mongoose.isValidObjectId`), `date` (valid date and normalized UTC date >= today's UTC midnight), `timeSlot` (in allowed 8 slots), `visitType` (`in-person` | `video`) -> return `400` before any DB query.
   - `errorHandler.js`: Export `notFoundHandler` (`404`) and `globalErrorHandler` (`ValidationError` -> `400` with message list; `code === 11000` -> `409`; `CastError` -> `400`; fallback `500`), always `{ success: false, message }` with zero stack traces.

### Phase 2: Backend Endpoints, Caching & Event-Driven Reminders (Tasks 3, 4 & 5)
1. **Auth Routes (`/api/v1/auth`):**
   - `POST /register`: Hash password with `bcrypt`, force `role: 'patient'` (ignoring any client-supplied role), never return password hash, return `201`.
   - `POST /login`: Query user with `.select('+password')`, compare with `bcrypt.compare`, sign JWT `{ id: user._id, role: user.role }` (`expiresIn: '1h'`), return `{ token, user: { id, name, email, role } }` (`200`).
2. **Cache & Doctor Routes (`/api/v1/doctors`):**
   - `utils/cache.js`: `new NodeCache({ stdTTL: 60 })`, key `'doctors:all'`.
   - `GET /`: Check cache; if hit, set `X-Cache: HIT` and return cached list. If miss, query `Doctor.find()`, store in cache, set `X-Cache: MISS`, return `200`.
   - `PATCH /:id` (`authGuard`, `authorize('doctor')`): Toggle `isAvailable` (`!doctor.isAvailable` or explicit toggle), save, call `cache.del('doctors:all')`, return `200`.
3. **Events & Reminder Listener (`/events`, `/listeners`):**
   - `events/appointmentEvents.js`: `class AppointmentEmitter extends EventEmitter {}`, export `new AppointmentEmitter()`.
   - `listeners/reminderListener.js`: Subscribe to `'appointment-booked'`; log `[REMINDER] start` with ISO timestamp, wait 2000ms asynchronously, log `[REMINDER] done` with ISO timestamp inside `try/catch` so listener failures never crash Node. Require once in `server.js`.
4. **Appointment Routes (`/api/v1/appointments`):**
   - `POST /` (`authGuard`, `authorize('patient')`, `validateAppointment`):
     - Check doctor exists & `isAvailable === true` (else `400`).
     - Normalize `date` to UTC midnight; check clash `Appointment.findOne({ doctorId, date: normalizedDate, timeSlot, status: { $ne: 'cancelled' } })` (else `409`).
     - Compute `fee` on server (`visitType === 'video' ? Math.round(doc.consultationFee * 0.8) : doc.consultationFee`).
     - Generate `appointmentNo` (e.g. `MS${Date.now()}${Math.floor(100 + Math.random() * 900)}`).
     - Save appointment, emit `'appointment-booked'` (fire-and-forget, do not await), return `201`.
   - `GET /my` (`authGuard`, `authorize('patient')`):
     - Filter `{ patientId: req.user.id }`, `.sort({ date: -1 })`, `.populate('doctorId', 'name specialization')`.
   - `PATCH /:id/cancel` (`authGuard`):
     - Fetch appointment (`404` if missing); verify `appointment.patientId.toString() === req.user.id` (`403` if not owner); verify `status === 'booked'` (`400` otherwise); set `status = 'cancelled'`, save, return `200`.
   - `PATCH /:id/status` (`authGuard`, `authorize('doctor')`):
     - Enforce ordered map: `booked -> checked-in -> in-consultation -> completed`; return `400` if transition invalid.

### Phase 3: React Frontend (Vite), Routing, State & Lazy Loading (Tasks 1 & 2)
1. **Initialize `/frontend`:**
   - Scaffold Vite React app (`npm create vite@latest frontend -- --template react`), install `react-router-dom`.
   - Configure `.env` / `.env.example` with `VITE_API_URL=http://localhost:5000/api/v1`.
2. **Baseline Bundle Measurement (Task 2 Evidence):**
   - Before implementing `React.lazy` on `DoctorPanel`, run `npm run build` once with a static import of `DoctorPanel` to record the "Before lazy loading" main JS bundle size for `README.md`.
3. **Auth Context & Routing:**
   - `AuthContext.jsx`: Stores `{ user, token, role }` (persisted in `localStorage` or state) and exposes `login(userData, jwtToken)` and `logout()`.
   - `ProtectedRoute.jsx`: Redirects to `/` if `!token`; if `requiredRole` prop is passed and `role !== requiredRole`, redirects to `/my-appointments`.
   - `NavBar.jsx`: Uses `<Link>` (no `<a>` full-page reload) to `/book`, `/my-appointments`, `/doctor` (when doctor), and Logout button.
4. **Components & Pages:**
   - `AppointmentCard.jsx`: Accepts `{ appointmentNo, doctorName, date, timeSlot, visitType, status, fee, onCancel }`. Formats `date` as `DD/MM/YYYY`, uses status colour-map pill badge (`blue`, `teal`, `orange`, `green`, `grey`), shows `"VIDEO"` tag only when `visitType === 'video'`, shows `"Cancel"` button only when `status === 'booked'` calling `onCancel(appointmentNo)`.
   - `LoginPage.jsx`: Login form + tab/toggle for Patient Registration calling `/auth/login` and `/auth/register`.
   - `BookAppointmentPage.jsx`: Controlled `useState` inputs for doctor, date, timeSlot, visitType. Fetches doctors from `GET /api/v1/doctors`. Derives `payableFee` directly during render (`Payable fee: ₹___`). Submits `POST /api/v1/appointments` and shows returned `appointmentNo` or server error message.
   - `MyAppointmentsPage.jsx`: Fetches `GET /api/v1/appointments/my` in `useEffect` with `Authorization: Bearer <token>`. Manages `appointments`, `loading` (reset in `finally`), `error` (`"Unable to load your appointments. Please try again."`), and `401` auto-logout + redirect to `/`. Client-side status & visit-type dropdowns filter the fetched array without extra API calls. `onCancel(appointmentNo)` finds the matching appointment's `_id`, calls `PATCH /api/v1/appointments/:id/cancel`, and updates that item in state from the response.
   - `DoctorPanel.jsx`: Imported in `App.jsx` via `React.lazy(() => import('./pages/DoctorPanel'))` wrapped in `<Suspense fallback={<div>Loading doctor tools...</div>}>`. Checks role `doctor` (redirects to `/my-appointments` otherwise), renders heading and status-update placeholder.
5. **Post-Lazy Build Measurement:**
   - Re-run `npm run build` after switching `DoctorPanel` to `React.lazy` + `Suspense`, confirming separate chunk creation and recording the reduced main JS bundle size.

### Phase 4: Verification, Documentation (`README.md`) & Evidence Prep
1. **End-to-End API & UI Verification:**
   - Verify all 8 endpoints, status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`), error mappings (`ValidationError`, `11000`, `CastError`), `X-Cache: MISS` -> `HIT` -> `MISS` after `PATCH /doctors/:id`, and console log ordering (`POST /api/v1/appointments` logged before `[REMINDER] done`).
   - Verify frontend flows (register/login, booking + fee preview, double-booking error, filtering, inline cancel, lazy chunk load on `/doctor` in Network tab).
2. **Complete `README.md`:**
   - Project name, MongoDB setup & seed instructions, backend (`node server.js` / `npm start`) and frontend run commands.
   - Richardson Maturity Model level (Level 2) + 2-line justification.
   - 2-row bundle-size comparison table (before vs. after `React.lazy`).
   - `node-cache` 3 MISS vs. 3 HIT response-time table with averages + 1-sentence interpretation.
   - 3–5 line scaling analysis (3 instances behind a load balancer covering `node-cache`, `EventEmitter`, slot-clash race condition, replacements, and stateless design).
3. **Report Checklist:**
   - Guide/prepare the exact screenshots needed for `[RollNo]_SetB_Report.pdf` and verify `.env.example` & `.gitignore` before Git push.
