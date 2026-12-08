// Run with: npm run seed   (safe to run many times - no duplicates)
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Doctor = require('../models/Doctor');
const User = require('../models/User');

const doctors = [
  { name: 'Dr. Anita Sharma', specialization: 'Cardiologist', consultationFee: 800, isAvailable: true },
  { name: 'Dr. Rohan Mehta', specialization: 'Dermatologist', consultationFee: 500, isAvailable: true },
  { name: 'Dr. Kavita Joshi', specialization: 'Neurologist', consultationFee: 1000, isAvailable: false },
];

// Login accounts: one per doctor, plus ONE admin
const logins = [
  { name: 'Dr. Anita Sharma', email: 'doctor@medislot.com', phone: '9876543210', role: 'doctor', password: 'Doctor@123' },
  { name: 'Dr. Rohan Mehta', email: 'rohan@medislot.com', phone: '9876543211', role: 'doctor', password: 'Doctor@123' },
  { name: 'Dr. Kavita Joshi', email: 'kavita@medislot.com', phone: '9876543212', role: 'doctor', password: 'Doctor@123' },
  { name: 'Clinic Admin', email: 'admin@medislot.com', phone: '9876543200', role: 'admin', password: 'Admin@123' },
];

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);

  for (const d of doctors) {
    await Doctor.updateOne({ name: d.name }, { $setOnInsert: d }, { upsert: true });
  }
  for (const l of logins) {
    if (!(await User.findOne({ email: l.email }))) {
      await User.create({ ...l, password: await bcrypt.hash(l.password, 10) });
    }
  }

  // Link every doctor login to the doctor profile with the same name (also fixes older accounts)
  const profiles = await Doctor.find();
  const doctorUsers = await User.find({ role: 'doctor', doctorProfile: null });
  for (const u of doctorUsers) {
    const profile = profiles.find((d) => d.name === u.name);
    if (profile) await User.updateOne({ _id: u._id }, { doctorProfile: profile._id });
  }

  console.log(`[SEED] Doctors in DB: ${await Doctor.countDocuments()}`);
  logins.forEach((l) => console.log(`[SEED] ${l.role} login -> ${l.email} / ${l.password}`));
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('[SEED] Failed:', err.message);
  process.exit(1);
});
