// ── ROUTES: /api/profile ──────────────────────────────────────
const express = require('express');
const bcrypt = require('bcryptjs');
const { db } = require('../db/setup');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
router.use(authenticateToken);

// ── GET /api/profile ─────────────────────────────────────────
router.get('/', async (req, res, next) => {
  try {
    const user = await db.get(
      `SELECT id, name, email, role, created_at, last_login FROM users WHERE id=$1`,
      [req.user.id]
    );
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const enrollments = await db.all(`
      SELECT e.status, e.requested_at, c.title, c.id as course_id
      FROM enrollments e JOIN courses c ON c.id = e.course_id
      WHERE e.user_id = $1 ORDER BY e.requested_at DESC
    `, [req.user.id]);

    const payments = await db.all(`
      SELECT p.amount, p.currency, p.status, p.paid_at, c.title as course_title
      FROM payments p JOIN courses c ON c.id = p.course_id
      WHERE p.user_id = $1 ORDER BY p.created_at DESC LIMIT 20
    `, [req.user.id]);

    res.json({ user, enrollments, payments });
  } catch (e) { next(e); }
});

// ── PUT /api/profile (update name/email) ─────────────────────
router.put('/', async (req, res, next) => {
  try {
    const { name, email } = req.body;
    const fields = []; const vals = []; let i = 1;
    if (name && name.trim().length >= 2) { fields.push(`name=$${i++}`); vals.push(name.trim()); }
    if (email && email.includes('@')) {
      const exists = await db.get(`SELECT id FROM users WHERE LOWER(email)=LOWER($1) AND id != $2`, [email, req.user.id]);
      if (exists) return res.status(409).json({ error: 'Email already in use.' });
      fields.push(`email=$${i++}`); vals.push(email.trim());
    }
    if (!fields.length) return res.status(400).json({ error: 'Nothing to update.' });
    vals.push(req.user.id);
    await db.run(`UPDATE users SET ${fields.join(',')} WHERE id=$${i}`, vals);

    const updated = await db.get(`SELECT id, name, email, role FROM users WHERE id=$1`, [req.user.id]);
    res.json({ message: 'Profile updated.', user: updated });
  } catch (e) { next(e); }
});

// ── PUT /api/profile/password ────────────────────────────────
router.put('/password', async (req, res, next) => {
  try {
    const { current_password, new_password } = req.body;
    if (!current_password || !new_password) return res.status(400).json({ error: 'Both passwords required.' });
    if (new_password.length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters.' });

    const user = await db.get(`SELECT password_hash FROM users WHERE id=$1`, [req.user.id]);
    const match = await bcrypt.compare(current_password, user.password_hash);
    if (!match) return res.status(401).json({ error: 'Current password is incorrect.' });

    const hash = await bcrypt.hash(new_password, 12);
    await db.run(`UPDATE users SET password_hash=$1 WHERE id=$2`, [hash, req.user.id]);
    res.json({ message: 'Password changed successfully.' });
  } catch (e) { next(e); }
});

module.exports = router;
