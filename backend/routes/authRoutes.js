const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const router = express.Router();

const formatUserResponse = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
});

/**
 * POST /api/v1/auth/register
 * Registers a patient account (always sets role: 'patient', ignores any client role).
 */
router.post('/register', async (req, res) => {
  const { name, email, password, phone } = req.body || {};

  if (!password || typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({
      success: false,
      message: 'Password is required and must be at least 6 characters.',
    });
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await User.create({
    name,
    email,
    password: hashedPassword,
    phone,
    role: 'patient',
  });

  return res.status(201).json({
    success: true,
    message: 'Patient registered successfully.',
    user: formatUserResponse(user),
  });
});

/**
 * POST /api/v1/auth/login
 * Verifies password and issues a 1h JWT containing { id, role }.
 */
router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({
      success: false,
      message: 'Email and password are required.',
    });
  }

  const user = await User.findOne({
    email: String(email).toLowerCase().trim(),
  }).select('+password');

  if (!user || !(await bcrypt.compare(String(password), user.password))) {
    return res.status(401).json({
      success: false,
      message: 'Invalid email or password.',
    });
  }

  const token = jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  return res.status(200).json({
    success: true,
    token,
    user: formatUserResponse(user),
  });
});

module.exports = router;
