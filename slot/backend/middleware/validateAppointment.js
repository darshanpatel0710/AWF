const mongoose = require('mongoose');
const { TIME_SLOTS, VISIT_TYPES } = require('../config/constants');

// Validates POST /appointments BEFORE any database call.
// On success it stores the date (midnight UTC) in req.appointmentDate.
module.exports = function validateAppointment(req, res, next) {
  const { doctorId, date, timeSlot, visitType } = req.body || {};
  const fail = (message) => res.status(400).json({ success: false, message });

  if (!doctorId || !mongoose.Types.ObjectId.isValid(doctorId)) return fail('A valid doctorId is required');

  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail('Date must be in YYYY-MM-DD format');
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return fail('Date is not valid');

  const now = new Date();
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (parsed < todayUtc) return fail('Date cannot be in the past');

  if (!TIME_SLOTS.includes(timeSlot)) return fail(`timeSlot must be one of: ${TIME_SLOTS.join(', ')}`);
  if (visitType !== undefined && !VISIT_TYPES.includes(visitType)) return fail('visitType must be in-person or video');

  req.appointmentDate = parsed;
  next();
};
