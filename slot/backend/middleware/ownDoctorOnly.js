const User = require('../models/User');

// A doctor may change only HIS OWN doctor profile (the one linked to his login)
module.exports = async function ownDoctorOnly(req, res, next) {
  try {
    const me = await User.findById(req.user.id);
    if (!me || !me.doctorProfile) {
      return res.status(403).json({ success: false, message: 'Your account is not linked to a doctor profile' });
    }
    if (String(me.doctorProfile) !== req.params.id) {
      return res.status(403).json({ success: false, message: 'You can change only your own availability' });
    }
    next();
  } catch (err) {
    next(err);
  }
};
