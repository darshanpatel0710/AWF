const express = require('express');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateAppointment = require('../middleware/validateAppointment');
const appointmentEvents = require('../events/appointmentEvents');

const router = express.Router();

const NEXT_STATUS = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

/**
 * Generates a unique appointment number (e.g. MS1733640000000123).
 */
const generateAppointmentNo = () => {
  const randomDigits = Math.floor(100 + Math.random() * 900);
  return `MS${Date.now()}${randomDigits}`;
};

/**
 * POST /api/v1/appointments
 * Patient-only: validates slot & doctor availability, checks clashes, computes fee server-side,
 * saves appointment, and emits appointment-booked asynchronously.
 */
router.post(
  '/',
  authGuard,
  authorize('patient'),
  validateAppointment,
  async (req, res) => {
    const { doctorId, date, timeSlot, visitType } = req.validatedAppointment;

    const doctor = await Doctor.findById(doctorId);
    if (!doctor || !doctor.isAvailable) {
      return res.status(400).json({
        success: false,
        message: !doctor
          ? 'Doctor does not exist.'
          : 'Selected doctor is currently unavailable.',
      });
    }

    const existingBooking = await Appointment.findOne({
      doctorId,
      date,
      timeSlot,
      status: { $ne: 'cancelled' },
    });

    if (existingBooking) {
      return res.status(409).json({
        success: false,
        message: 'This time slot is already booked for the selected doctor.',
      });
    }

    // Server-side fee calculation ignoring any fee sent by the client
    const fee =
      visitType === 'video'
        ? Math.round(doctor.consultationFee * 0.8)
        : doctor.consultationFee;

    const appointment = await Appointment.create({
      appointmentNo: generateAppointmentNo(),
      patientId: req.user.id,
      doctorId,
      date,
      timeSlot,
      visitType,
      fee,
      status: 'booked',
    });

    appointmentEvents.emit('appointment-booked', {
      appointmentNo: appointment.appointmentNo,
      doctorName: doctor.name,
      date: appointment.date.toISOString().split('T')[0],
      timeSlot: appointment.timeSlot,
    });

    return res.status(201).json({
      success: true,
      appointment,
    });
  }
);

/**
 * GET /api/v1/appointments/my
 * Patient-only: lists logged-in patient's appointments sorted newest first.
 */
router.get('/my', authGuard, authorize('patient'), async (req, res) => {
  const appointments = await Appointment.find({ patientId: req.user.id })
    .sort({ date: -1, createdAt: -1 })
    .populate('doctorId', 'name specialization');

  return res.status(200).json({
    success: true,
    appointments,
  });
});

/**
 * PATCH /api/v1/appointments/:id/cancel
 * Owner-only: cancels a booked appointment (403 if not owner, 400 if status !== 'booked').
 */
router.patch('/:id/cancel', authGuard, async (req, res) => {
  const appointment = await Appointment.findById(req.params.id);
  if (!appointment) {
    return res.status(404).json({
      success: false,
      message: 'Appointment not found.',
    });
  }

  if (appointment.patientId.toString() !== req.user.id) {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: you can only cancel your own appointments.',
    });
  }

  if (appointment.status !== 'booked') {
    return res.status(400).json({
      success: false,
      message: 'Only appointments with status "booked" can be cancelled.',
    });
  }

  appointment.status = 'cancelled';
  await appointment.save();
  await appointment.populate('doctorId', 'name specialization');

  return res.status(200).json({
    success: true,
    appointment,
  });
});

/**
 * PATCH /api/v1/appointments/:id/status
 * Doctor-only: advances appointment forward along booked -> checked-in -> in-consultation -> completed.
 */
router.patch('/:id/status', authGuard, authorize('doctor'), async (req, res) => {
  const appointment = await Appointment.findById(req.params.id);
  if (!appointment) {
    return res.status(404).json({
      success: false,
      message: 'Appointment not found.',
    });
  }

  const nextStatus = NEXT_STATUS[appointment.status];
  if (!nextStatus) {
    return res.status(400).json({
      success: false,
      message: `Cannot change status from "${appointment.status}".`,
    });
  }

  if (req.body?.status && req.body.status !== nextStatus) {
    return res.status(400).json({
      success: false,
      message: `Invalid status transition. Next allowed status is "${nextStatus}".`,
    });
  }

  appointment.status = nextStatus;
  await appointment.save();

  return res.status(200).json({
    success: true,
    appointment,
  });
});

module.exports = router;
