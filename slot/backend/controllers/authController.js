const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, phone: u.phone, role: u.role });

// POST /api/v1/auth/register  (public) - ALWAYS creates a patient
exports.register = async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email and password are required' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }
    if (await User.findOne({ email: String(email).toLowerCase() })) {
      return res.status(409).json({ success: false, message: 'Email is already registered' });
    }
    const hashed = await bcrypt.hash(String(password), 10);
    // role is NOT read from the request body -> no privilege escalation
    const user = await User.create({ name, email, password: hashed, phone, role: 'patient' });
    res.status(201).json({ success: true, message: 'Registration successful', user: publicUser(user) });
  } catch (err) {
    next(err);
  }
};

// POST /api/v1/auth/login (public) - returns a JWT (id + role) valid for 1 hour
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }
    const user = await User.findOne({ email: String(email).toLowerCase() }).select('+password');
    const ok = user && (await bcrypt.compare(String(password), user.password));
    if (!ok) return res.status(401).json({ success: false, message: 'Invalid email or password' });

    const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1h' });
    res.status(200).json({ success: true, token, user: publicUser(user) });
  } catch (err) {
    next(err);
  }
};
