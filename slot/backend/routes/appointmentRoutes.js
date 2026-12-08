const router = require('express').Router();
const c = require('../controllers/appointmentController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateAppointment = require('../middleware/validateAppointment');

router.post('/', authGuard, authorize('patient'), validateAppointment, c.createAppointment);
router.get('/my', authGuard, authorize('patient'), c.getMyAppointments);
router.get('/doctor', authGuard, authorize('doctor'), c.getDoctorAppointments);
router.patch('/:id/cancel', authGuard, authorize('patient'), c.cancelAppointment);
router.patch('/:id/status', authGuard, authorize('doctor'), c.updateStatus);

module.exports = router;
