const NodeCache = require('node-cache');
const Doctor = require('../models/Doctor');
const User = require('../models/User');

const cache = new NodeCache({ stdTTL: 60 }); // entries live for 60 seconds
const CACHE_KEY = 'doctors:all';

// used by the admin controller after it adds a doctor
exports.clearDoctorCache = () => cache.del(CACHE_KEY);

// GET /api/v1/doctors (public) - cached
exports.getDoctors = async (req, res, next) => {
  try {
    const cached = cache.get(CACHE_KEY);
    if (cached) {
      res.set('X-Cache', 'HIT');
      return res.status(200).json({ success: true, count: cached.length, doctors: cached });
    }
    const doctors = await Doctor.find().sort({ name: 1 }).lean();
    cache.set(CACHE_KEY, doctors);
    res.set('X-Cache', 'MISS');
    res.status(200).json({ success: true, count: doctors.length, doctors });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/doctors/:id (doctor) - toggle availability (or set it with { isAvailable })
exports.toggleAvailability = async (req, res, next) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' });

    const wanted = req.body && req.body.isAvailable;
    doctor.isAvailable = typeof wanted === 'boolean' ? wanted : !doctor.isAvailable;
    await doctor.save();

    cache.del(CACHE_KEY); // invalidate so the next GET returns fresh data (MISS)
    res.status(200).json({ success: true, doctor });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/doctors/me (doctor) - the doctor profile linked to the logged-in doctor
exports.getMyDoctor = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    const doctor = user && user.doctorProfile ? await Doctor.findById(user.doctorProfile) : null;
    if (!doctor) return res.status(404).json({ success: false, message: 'No doctor profile is linked to this account' });
    res.status(200).json({ success: true, doctor });
  } catch (err) {
    next(err);
  }
};
