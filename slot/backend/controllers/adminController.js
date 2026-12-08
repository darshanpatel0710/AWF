const bcrypt = require('bcryptjs');
const Doctor = require('../models/Doctor');
const User = require('../models/User');
const { clearDoctorCache } = require('./doctorController');

// POST /api/v1/admin/doctors (admin) - creates the Doctor profile AND the doctor's login account
exports.createDoctor = async (req, res, next) => {
  try {
    const { name, specialization, consultationFee, email, password, phone, isAvailable } = req.body || {};
    if (!name || !specialization || consultationFee === undefined || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'name, specialization, consultationFee, email and password are required',
      });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }
    const loginEmail = String(email).toLowerCase();
    if (await User.findOne({ email: loginEmail })) {
      return res.status(409).json({ success: false, message: 'A user with this email already exists' });
    }

    const doctor = await Doctor.create({
      name,
      specialization,
      consultationFee: Number(consultationFee),
      isAvailable: isAvailable !== false,
    });
    try {
      await User.create({
        name,
        email: loginEmail,
        password: await bcrypt.hash(String(password), 10),
        phone: phone || undefined,
        role: 'doctor',
        doctorProfile: doctor._id, // this login manages this doctor profile
      });
    } catch (err) {
      await Doctor.findByIdAndDelete(doctor._id); // roll back so no half-created doctor remains
      throw err;
    }

    clearDoctorCache(); // the public doctor list must show the new doctor immediately
    res.status(201).json({ success: true, message: 'Doctor created', doctor, loginEmail });
  } catch (err) {
    next(err);
  }
};
