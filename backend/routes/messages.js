// ── ROUTES: /api/messages — Private user ↔ admin messaging ────
const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db/setup');
const { authenticateToken } = require('../middleware/auth');
const { requireAdmin } = require('../middleware/admin');

const router = express.Router();

// ══════════════════════════════════════════════════════════════
//  STUDENT endpoints
// ══════════════════════════════════════════════════════════════

// GET /api/messages — student gets own conversation
router.get('/', authenticateToken, async (req, res, next) => {
  try {
    const msgs = await db.all(
      `SELECT id, sender_role, subject, body, is_read, created_at
       FROM messages WHERE user_id=$1 ORDER BY created_at ASC`,
      [req.user.id]
    );
    // mark admin replies as read
    await db.run(
      `UPDATE messages SET is_read=TRUE WHERE user_id=$1 AND sender_role='admin' AND is_read=FALSE`,
      [req.user.id]
    );
    res.json({ messages: msgs });
  } catch (e) { next(e); }
});

// POST /api/messages — student sends a message to admin
router.post('/', authenticateToken, async (req, res, next) => {
  try {
    const { subject = '', body } = req.body;
    if (!body || !body.trim()) return res.status(400).json({ error: 'Message body is required.' });
    const id = uuidv4();
    const now = Math.floor(Date.now() / 1000);
    await db.run(
      `INSERT INTO messages (id, user_id, sender_role, subject, body, created_at)
       VALUES ($1,$2,'student',$3,$4,$5)`,
      [id, req.user.id, subject.trim().slice(0, 200), body.trim().slice(0, 5000), now]
    );
    res.status(201).json({ id, message: 'Message sent.' });
  } catch (e) { next(e); }
});

// GET /api/messages/unread-count — student unread count
router.get('/unread-count', authenticateToken, async (req, res, next) => {
  try {
    const r = await db.get(
      `SELECT COUNT(*) as c FROM messages WHERE user_id=$1 AND sender_role='admin' AND is_read=FALSE`,
      [req.user.id]
    );
    res.json({ count: parseInt(r.c) });
  } catch (e) { next(e); }
});

// ══════════════════════════════════════════════════════════════
//  ADMIN endpoints
// ══════════════════════════════════════════════════════════════

// GET /api/messages/admin/conversations — list all users who have messaged
router.get('/admin/conversations', requireAdmin, async (req, res, next) => {
  try {
    const convos = await db.all(`
      SELECT m.user_id, u.name as user_name, u.email as user_email,
             MAX(m.created_at) as last_message_at,
             COUNT(*) as total_messages,
             SUM(CASE WHEN m.sender_role='student' AND m.is_read=FALSE THEN 1 ELSE 0 END) as unread_count
      FROM messages m
      JOIN users u ON u.id = m.user_id
      GROUP BY m.user_id, u.name, u.email
      ORDER BY last_message_at DESC
    `);
    res.json({ conversations: convos });
  } catch (e) { next(e); }
});

// GET /api/messages/admin/user/:userId — get full conversation with a user
router.get('/admin/user/:userId', requireAdmin, async (req, res, next) => {
  try {
    const msgs = await db.all(
      `SELECT id, sender_role, subject, body, is_read, created_at
       FROM messages WHERE user_id=$1 ORDER BY created_at ASC`,
      [req.params.userId]
    );
    // mark student messages as read by admin
    await db.run(
      `UPDATE messages SET is_read=TRUE WHERE user_id=$1 AND sender_role='student' AND is_read=FALSE`,
      [req.params.userId]
    );
    const user = await db.get(`SELECT id, name, email FROM users WHERE id=$1`, [req.params.userId]);
    res.json({ messages: msgs, user });
  } catch (e) { next(e); }
});

// POST /api/messages/admin/user/:userId — admin replies to a user
router.post('/admin/user/:userId', requireAdmin, async (req, res, next) => {
  try {
    const { body } = req.body;
    if (!body || !body.trim()) return res.status(400).json({ error: 'Message body is required.' });
    const id = uuidv4();
    const now = Math.floor(Date.now() / 1000);
    await db.run(
      `INSERT INTO messages (id, user_id, sender_role, subject, body, created_at)
       VALUES ($1,$2,'admin','',$3,$4)`,
      [id, req.params.userId, body.trim().slice(0, 5000), now]
    );
    res.status(201).json({ id, message: 'Reply sent.' });
  } catch (e) { next(e); }
});

module.exports = router;
