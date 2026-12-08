const express = require('express');
const Doctor = require('../models/Doctor');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const { cache, DOCTORS_CACHE_KEY } = require('../utils/cache');

const router = express.Router();

/**
 * GET /api/v1/doctors
 * Lists all doctors with fees, cached for 60s via node-cache.
 */
router.get('/', async (_req, res) => {
  const cachedDoctors = cache.get(DOCTORS_CACHE_KEY);
  if (cachedDoctors) {
    res.set('X-Cache', 'HIT');
    return res.status(200).json({
      success: true,
      doctors: cachedDoctors,
    });
  }

  const doctors = await Doctor.find().sort({ name: 1 }).lean();
  cache.set(DOCTORS_CACHE_KEY, doctors);

  res.set('X-Cache', 'MISS');
  return res.status(200).json({
    success: true,
    doctors,
  });
});

/**
 * PATCH /api/v1/doctors/:id
 * Doctor-only: toggles doctor availability and invalidates doctors cache.
 */
router.patch('/:id', authGuard, authorize('doctor'), async (req, res) => {
  const doctor = await Doctor.findById(req.params.id);
  if (!doctor) {
    return res.status(404).json({
      success: false,
      message: 'Doctor not found.',
    });
  }

  doctor.isAvailable =
    typeof req.body?.isAvailable === 'boolean'
      ? req.body.isAvailable
      : !doctor.isAvailable;

  await doctor.save();
  cache.del(DOCTORS_CACHE_KEY);

  return res.status(200).json({
    success: true,
    doctor,
  });
});

module.exports = router;
