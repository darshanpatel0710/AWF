const router = require('express').Router();
const { createDoctor } = require('../controllers/adminController');
const { toggleAvailability } = require('../controllers/doctorController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');

router.use(authGuard, authorize('admin')); // every admin route needs a valid admin token

router.post('/doctors', createDoctor);
router.patch('/doctors/:id/availability', toggleAvailability); // same logic + cache clearing

module.exports = router;
