// ── ROUTES: /api/auth ─────────────────────────────────────────
const express  = require('express');
const bcrypt   = require('bcryptjs');
const jwt      = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { v4: uuidv4 } = require('uuid');
const { db }   = require('../db/setup');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 7 * 24 * 3600 * 1000  // 7 days
};

function issueToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

// POST /api/auth/register
router.post('/register',
  body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2–80 characters.'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required.'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters.'),
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ error: errors.array()[0].msg });

      const { name, email, password } = req.body;

      const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
      if (existing) return res.status(409).json({ error: 'An account with this email already exists.' });

      const hash = await bcrypt.hash(password, 12);
      const id   = uuidv4();
      db.prepare(`INSERT INTO users (id, name, email, password_hash) VALUES (?,?,?,?)`).run(id, name, email, hash);

      const user  = { id, name, email, role: 'student' };
      const token = issueToken(user);
      res.cookie('sat_token', token, COOKIE_OPTS);
      res.status(201).json({ token, user: { id, name, email, role: 'student' } });
    } catch (e) { next(e); }
  }
);

// POST /api/auth/login  (students)
router.post('/login',
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty(),
  async (req, res, next) => {
    try {
      const { email, password } = req.body;
      const user = db.prepare(`SELECT * FROM users WHERE email = ?`).get(email);

      if (!user || user.role === 'admin') return res.status(401).json({ error: 'Invalid email or password.' });
      if (!user.is_active) return res.status(403).json({ error: 'Account suspended. Contact support.' });

      const match = await bcrypt.compare(password, user.password_hash);
      if (!match) return res.status(401).json({ error: 'Invalid email or password.' });

      db.prepare(`UPDATE users SET last_login = unixepoch() WHERE id = ?`).run(user.id);

      const token = issueToken(user);
      res.cookie('sat_token', token, COOKIE_OPTS);
      res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
    } catch (e) { next(e); }
  }
);

// POST /api/auth/admin-login  (admin only)
router.post('/admin-login',
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty(),
  async (req, res, next) => {
    try {
      const { email, password } = req.body;
      const user = db.prepare(`SELECT * FROM users WHERE email = ? AND role = 'admin'`).get(email);

      if (!user) return res.status(401).json({ error: 'Invalid credentials.' });

      const match = await bcrypt.compare(password, user.password_hash);
      if (!match) return res.status(401).json({ error: 'Invalid credentials.' });

      db.prepare(`UPDATE users SET last_login = unixepoch() WHERE id = ?`).run(user.id);

      const token = issueToken(user);
      res.cookie('sat_token', token, COOKIE_OPTS);
      res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: 'admin' } });
    } catch (e) { next(e); }
  }
);

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  res.clearCookie('sat_token');
  res.json({ message: 'Logged out.' });
});

// GET /api/auth/me
router.get('/me', authenticateToken, (req, res) => {
  res.json({ user: { id: req.user.id, name: req.user.name, email: req.user.email, role: req.user.role } });
});

module.exports = router;
