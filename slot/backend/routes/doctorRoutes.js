const router = require('express').Router();
const { getDoctors, getMyDoctor, toggleAvailability } = require('../controllers/doctorController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const ownDoctorOnly = require('../middleware/ownDoctorOnly');

router.get('/', getDoctors);
router.get('/me', authGuard, authorize('doctor'), getMyDoctor); // must come before '/:id'
router.patch('/:id', authGuard, authorize('doctor'), ownDoctorOnly, toggleAvailability);

module.exports = router;
