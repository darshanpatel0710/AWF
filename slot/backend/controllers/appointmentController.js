const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const User = require('../models/User');
const appointmentEvents = require('../events/appointmentEvents');
const { STATUS_FLOW, VIDEO_DISCOUNT } = require('../config/constants');

// Fee is ALWAYS calculated here; any fee sent by the client is ignored
const calculateFee = (baseFee, visitType) =>
  visitType === 'video' ? Math.round(baseFee * VIDEO_DISCOUNT) : baseFee;

// Unique, readable number e.g. MS-20261215-K3F9Q
const generateAppointmentNo = (date) =>
  `MS-${date.toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

// Shape returned to the frontend (adds doctorName for the card)
const toDTO = (a, doctor) => {
  const d = doctor || a.doctorId || {};
  return {
    _id: a._id,
    appointmentNo: a.appointmentNo,
    doctorId: d._id || a.doctorId,
    doctorName: d.name,
    specialization: d.specialization,
    date: a.date,
    timeSlot: a.timeSlot,
    visitType: a.visitType,
    fee: a.fee,
    status: a.status,
    // filled only when the patient was populated (doctor views)
    patientName: a.patientId && a.patientId.name,
    patientPhone: a.patientId && a.patientId.phone,
  };
};

// POST /api/v1/appointments (patient)
exports.createAppointment = async (req, res, next) => {
  try {
    const { doctorId, timeSlot } = req.body;
    const visitType = req.body.visitType || 'in-person';
    const date = req.appointmentDate; // midnight UTC, set by validateAppointment

    const doctor = await Doctor.findById(doctorId);
    if (!doctor || !doctor.isAvailable) {
      return res.status(400).json({ success: false, message: 'Doctor not found or currently unavailable' });
    }

    // Slot clash check (cancelled appointments do not block a slot)
    const clash = await Appointment.findOne({ doctorId, date, timeSlot, status: { $ne: 'cancelled' } });
    if (clash) {
      return res.status(409).json({ success: false, message: 'This time slot is already booked for the doctor' });
    }

    let appointment;
    // retry in the very unlikely case two generated numbers collide
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        appointment = await Appointment.create({
          appointmentNo: generateAppointmentNo(date),
          patientId: req.user.id,
          doctorId,
          date,
          timeSlot,
          visitType,
          fee: calculateFee(doctor.consultationFee, visitType),
        });
        break;
      } catch (err) {
        if (!(err.code === 11000 && err.keyPattern && err.keyPattern.appointmentNo)) throw err;
      }
    }
    if (!appointment) throw new Error('Could not generate a unique appointment number');

    // Fire-and-forget: the listener runs in the background, the response is NOT delayed
    appointmentEvents.emit('appointment-booked', {
      appointmentNo: appointment.appointmentNo,
      doctorName: doctor.name,
      date: appointment.date,
      timeSlot: appointment.timeSlot,
    });

    res.status(201).json({ success: true, message: 'Appointment booked', appointment: toDTO(appointment, doctor) });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/appointments/my (patient)
exports.getMyAppointments = async (req, res, next) => {
  try {
    const list = await Appointment.find({ patientId: req.user.id })
      .populate('doctorId', 'name specialization')
      .sort({ date: -1, timeSlot: 1 });
    res.status(200).json({ success: true, count: list.length, appointments: list.map((a) => toDTO(a)) });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/appointments/:id/cancel (owner only)
exports.cancelAppointment = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id).populate('doctorId', 'name specialization');
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });

    if (String(appointment.patientId) !== String(req.user.id)) {
      return res.status(403).json({ success: false, message: 'You can cancel only your own appointment' });
    }
    if (appointment.status !== 'booked') {
      return res.status(400).json({ success: false, message: 'Only appointments with status "booked" can be cancelled' });
    }
    appointment.status = 'cancelled';
    await appointment.save();
    res.status(200).json({ success: true, message: 'Appointment cancelled', appointment: toDTO(appointment) });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/appointments/:id/status (doctor) - moves to the NEXT status only
exports.updateStatus = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate('doctorId', 'name specialization')
      .populate('patientId', 'name phone');
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });

    // a doctor may update only appointments that belong to HIS OWN profile
    const me = await User.findById(req.user.id);
    if (!me || !me.doctorProfile || String(me.doctorProfile) !== String(appointment.doctorId._id)) {
      return res.status(403).json({ success: false, message: 'You can update only your own patients\' appointments' });
    }

    const index = STATUS_FLOW.indexOf(appointment.status);
    if (index === -1 || index === STATUS_FLOW.length - 1) {
      return res.status(400).json({ success: false, message: `Cannot change status from "${appointment.status}"` });
    }
    const next_ = STATUS_FLOW[index + 1];
    const requested = req.body && req.body.status;
    if (requested !== undefined && requested !== next_) {
      return res.status(400).json({
        success: false,
        message: `Invalid transition: "${appointment.status}" can only move to "${next_}"`,
      });
    }
    appointment.status = next_;
    await appointment.save();
    res.status(200).json({ success: true, message: `Status updated to ${next_}`, appointment: toDTO(appointment) });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/appointments/doctor (doctor) - appointments of the logged-in doctor only
exports.getDoctorAppointments = async (req, res, next) => {
  try {
    const me = await User.findById(req.user.id);
    if (!me || !me.doctorProfile) {
      return res.status(403).json({ success: false, message: 'No doctor profile is linked to this account' });
    }
    const list = await Appointment.find({ doctorId: me.doctorProfile })
      .populate('doctorId', 'name specialization')
      .populate('patientId', 'name phone')
      .sort({ date: 1, timeSlot: 1 });
    res.status(200).json({ success: true, count: list.length, appointments: list.map((a) => toDTO(a)) });
  } catch (err) {
    next(err);
  }
};
