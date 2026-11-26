const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { auth } = require('../middleware/auth');
const { h, HttpError } = require('../middleware/errors');
const { log } = require('../utils/helpers');

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const publicUser = (u) => ({ id: u.id, fullName: u.full_name, email: u.email, role: u.role, establishmentId: u.establishment_id });
const sign = (u) => jwt.sign({ id: u.id, role: u.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES || '8h' });

// Registration always creates a CONSUMER. Admins promote users to store_rep and assign an establishment.
router.post('/register', h(async (req, res) => {
  const { fullName, email, password } = req.body || {};
  if (!fullName || String(fullName).trim().length < 2) throw new HttpError(400, 'Enter your full name.');
  if (!EMAIL.test(email || '')) throw new HttpError(400, 'Enter a valid email address.');
  if (!password || String(password).length < 8) throw new HttpError(400, 'Password must be at least 8 characters.');
  const hash = await bcrypt.hash(String(password), 10);
  const [r] = await db.query(`INSERT INTO users (role_id, full_name, email, password_hash)
    VALUES ((SELECT id FROM roles WHERE name='consumer'), ?, ?, ?)`, [String(fullName).trim(), String(email).toLowerCase(), hash]);
  log(r.insertId, 'REGISTER', 'user', r.insertId, email, req.ip);
  res.status(201).json({ message: 'Account created. You can now log in.' });
}));

router.post('/login', h(async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) throw new HttpError(400, 'Enter your email and password.');
  const [[u]] = await db.query(`SELECT u.*, r.name AS role FROM users u JOIN roles r ON r.id=u.role_id WHERE u.email=?`, [String(email).toLowerCase()]);
  if (!u || !(await bcrypt.compare(String(password), u.password_hash))) throw new HttpError(401, 'Incorrect email or password.');
  if (!u.is_active) throw new HttpError(403, 'This account is deactivated. Contact an administrator.');
  log(u.id, 'LOGIN', 'user', u.id, null, req.ip);
  res.json({ token: sign(u), user: publicUser(u) });
}));

router.get('/me', auth, h(async (req, res) => {
  const [[u]] = await db.query(`SELECT u.*, r.name AS role FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=? AND u.is_active=1`, [req.user.id]);
  if (!u) throw new HttpError(401, 'Account not found or deactivated.');
  res.json(publicUser(u));
}));
module.exports = router;
