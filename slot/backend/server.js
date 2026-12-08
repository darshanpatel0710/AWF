require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const requestLogger = require('./middleware/requestLogger');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const registerReminderListener = require('./listeners/reminderListener');

const app = express();

app.use(requestLogger); // logs every request
app.use(cors({ origin: (process.env.CLIENT_URL || 'http://localhost:5173').split(','), exposedHeaders: ['X-Cache'] }));
app.use(express.json());

app.use('/api/v1/auth', require('./routes/authRoutes'));
app.use('/api/v1/doctors', require('./routes/doctorRoutes'));
app.use('/api/v1/appointments', require('./routes/appointmentRoutes'));
app.use('/api/v1/admin', require('./routes/adminRoutes'));

app.use(notFound);
app.use(errorHandler); // must be last

async function start() {
  try {
    if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is missing in .env');
    await connectDB();
    registerReminderListener(); // registered exactly once
    const port = process.env.PORT || 5000;
    app.listen(port, () => console.log(`[SERVER] MediSlot API running on http://localhost:${port}`));
  } catch (err) {
    console.error('[SERVER] Failed to start:', err.message);
    process.exit(1);
  }
}

start();
