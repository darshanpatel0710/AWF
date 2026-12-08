const mongoose = require('mongoose');
const { ALLOWED_TIME_SLOTS, VISIT_TYPES } = require('../models/Appointment');

/**
 * Parses a date input into a UTC midnight Date object, or returns null if invalid.
 */
const parseUtcMidnightDate = (rawDate) => {
  if (!rawDate || typeof rawDate !== 'string') {
    return null;
  }

  const trimmed = rawDate.trim();
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]);
    const day = Number(ymdMatch[3]);
    const utcDate = new Date(Date.UTC(year, month - 1, day));
    if (
      utcDate.getUTCFullYear() !== year ||
      utcDate.getUTCMonth() !== month - 1 ||
      utcDate.getUTCDate() !== day
    ) {
      return null;
    }
    return utcDate;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return new Date(
    Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate())
  );
};

/**
 * Validates POST /api/v1/appointments body before any database query.
 */
const validateAppointment = (req, res, next) => {
  const { doctorId, date, timeSlot, visitType } = req.body || {};

  if (!doctorId || !mongoose.isValidObjectId(doctorId)) {
    return res.status(400).json({
      success: false,
      message: 'Valid doctorId is required.',
    });
  }

  const normalizedDate = parseUtcMidnightDate(date);
  if (!normalizedDate) {
    return res.status(400).json({
      success: false,
      message: 'Valid appointment date is required (YYYY-MM-DD).',
    });
  }

  const now = new Date();
  const todayUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  if (normalizedDate < todayUtc) {
    return res.status(400).json({
      success: false,
      message: 'Appointment date cannot be in the past.',
    });
  }

  if (!timeSlot || !ALLOWED_TIME_SLOTS.includes(timeSlot)) {
    return res.status(400).json({
      success: false,
      message: `Invalid timeSlot. Allowed slots: ${ALLOWED_TIME_SLOTS.join(', ')}.`,
    });
  }

  const resolvedVisitType = visitType === undefined ? 'in-person' : visitType;
  if (!VISIT_TYPES.includes(resolvedVisitType)) {
    return res.status(400).json({
      success: false,
      message: `Invalid visitType. Allowed values: ${VISIT_TYPES.join(', ')}.`,
    });
  }

  req.validatedAppointment = {
    doctorId,
    date: normalizedDate,
    timeSlot,
    visitType: resolvedVisitType,
  };

  return next();
};

module.exports = validateAppointment;
