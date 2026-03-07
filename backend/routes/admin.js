// ── ROUTES: /api/admin ────────────────────────────────────────
const express = require('express');
const { db }  = require('../db/setup');
const { requireAdmin } = require('../middleware/admin');
const { createNotification } = require('../utils/notifications');

const router = express.Router();
router.use(requireAdmin);  // All routes require admin

// ── GET /api/admin/stats ─────────────────────────────────────
router.get('/stats', (req, res) => {
  const stats = {
    totalUsers:       db.prepare(`SELECT COUNT(*) as c FROM users WHERE role='student'`).get().c,
    activeUsers:      db.prepare(`SELECT COUNT(*) as c FROM users WHERE role='student' AND is_active=1`).get().c,
    totalCourses:     db.prepare(`SELECT COUNT(*) as c FROM courses`).get().c,
    pendingRequests:  db.prepare(`SELECT COUNT(*) as c FROM enrollments WHERE status='pending'`).get().c,
    totalEnrollments: db.prepare(`SELECT COUNT(*) as c FROM enrollments WHERE status='approved'`).get().c,
    totalRevenue:     db.prepare(`SELECT COALESCE(SUM(amount),0) as s FROM payments WHERE status='succeeded'`).get().s,
    recentUsers:      db.prepare(`SELECT id,name,email,created_at FROM users WHERE role='student' ORDER BY created_at DESC LIMIT 5`).all(),
    recentRequests:   db.prepare(`
      SELECT e.id, e.status, e.payment_status, e.requested_at,
             u.name as user_name, u.email as user_email,
             c.title as course_title, c.price
      FROM enrollments e
      JOIN users u ON u.id = e.user_id
      JOIN courses c ON c.id = e.course_id
      ORDER BY e.requested_at DESC LIMIT 8
    `).all(),
  };
  res.json(stats);
});

// ── GET /api/admin/users ─────────────────────────────────────
router.get('/users', (req, res) => {
  const { search = '', page = 1, limit = 30 } = req.query;
  const offset = (Number(page) - 1) * Number(limit);
  const like = `%${search}%`;

  const users = db.prepare(`
    SELECT u.id, u.name, u.email, u.is_active, u.created_at, u.last_login,
           COUNT(DISTINCT e.id) as enrolled_courses
    FROM users u
    LEFT JOIN enrollments e ON e.user_id = u.id AND e.status = 'approved'
    WHERE u.role = 'student' AND (u.name LIKE ? OR u.email LIKE ?)
    GROUP BY u.id
    ORDER BY u.created_at DESC
    LIMIT ? OFFSET ?
  `).all(like, like, Number(limit), offset);

  const total = db.prepare(`
    SELECT COUNT(*) as c FROM users WHERE role='student' AND (name LIKE ? OR email LIKE ?)
  `).get(like, like).c;

  res.json({ users, total, page: Number(page), limit: Number(limit) });
});

// ── PATCH /api/admin/users/:id/toggle ───────────────────────
router.patch('/users/:id/toggle', (req, res) => {
  const user = db.prepare(`SELECT id, is_active FROM users WHERE id = ? AND role='student'`).get(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  db.prepare(`UPDATE users SET is_active = ? WHERE id = ?`).run(user.is_active ? 0 : 1, user.id);
  res.json({ is_active: !user.is_active });
});

// ── GET /api/admin/enrollments ───────────────────────────────
router.get('/enrollments', (req, res) => {
  const { status = 'all', page = 1, limit = 20 } = req.query;
  const offset = (Number(page) - 1) * Number(limit);
  const where  = status === 'all' ? '' : `AND e.status = '${status}'`;

  const rows = db.prepare(`
    SELECT e.id, e.status, e.payment_status, e.admin_note, e.requested_at, e.processed_at,
           u.id as user_id, u.name as user_name, u.email as user_email,
           c.id as course_id, c.title as course_title, c.price, c.is_free,
           p.amount as paid_amount, p.card_last4, p.card_brand, p.stripe_payment_intent_id, p.status as stripe_status
    FROM enrollments e
    JOIN users u   ON u.id = e.user_id
    JOIN courses c ON c.id = e.course_id
    LEFT JOIN payments p ON p.id = e.payment_id
    WHERE 1=1 ${where}
    ORDER BY e.requested_at DESC
    LIMIT ? OFFSET ?
  `).all(Number(limit), offset);

  const total = status === 'all'
    ? db.prepare(`SELECT COUNT(*) as c FROM enrollments`).get().c
    : db.prepare(`SELECT COUNT(*) as c FROM enrollments WHERE status=?`).get(status).c;

  res.json({ enrollments: rows, total });
});

// ── PUT /api/admin/enrollments/:id/approve ───────────────────
router.put('/enrollments/:id/approve', (req, res) => {
  const { note = '' } = req.body;
  const enrollment = db.prepare(`
    SELECT e.*, c.title as course_title, u.name as user_name
    FROM enrollments e
    JOIN courses c ON c.id = e.course_id
    JOIN users u   ON u.id = e.user_id
    WHERE e.id = ?
  `).get(req.params.id);

  if (!enrollment) return res.status(404).json({ error: 'Enrollment not found.' });
  if (enrollment.status === 'approved') return res.status(400).json({ error: 'Already approved.' });

  db.prepare(`
    UPDATE enrollments SET status='approved', admin_note=?, processed_at=unixepoch() WHERE id=?
  `).run(note, enrollment.id);
  db.prepare(`UPDATE courses SET enrolled_count = enrolled_count + 1 WHERE id = ?`).run(enrollment.course_id);

  createNotification(
    enrollment.user_id,
    'enrollment_approved',
    '🎉 Enrollment Approved!',
    `You have been approved to join "${enrollment.course_title}". Start learning now!`,
    { course_id: enrollment.course_id }
  );

  res.json({ message: 'Enrollment approved.', enrollment_id: enrollment.id });
});

// ── PUT /api/admin/enrollments/:id/reject ────────────────────
router.put('/enrollments/:id/reject', (req, res) => {
  const note = (req.body.note || '').slice(0, 500);
  const enrollment = db.prepare(`
    SELECT e.*, c.title as course_title
    FROM enrollments e
    JOIN courses c ON c.id = e.course_id
    WHERE e.id = ?
  `).get(req.params.id);

  if (!enrollment) return res.status(404).json({ error: 'Enrollment not found.' });

  db.prepare(`
    UPDATE enrollments SET status='rejected', admin_note=?, processed_at=unixepoch() WHERE id=?
  `).run(note, enrollment.id);

  // If paid, mark for refund
  if (enrollment.payment_id) {
    db.prepare(`UPDATE payments SET status='refund_pending' WHERE id=?`).run(enrollment.payment_id);
  }

  createNotification(
    enrollment.user_id,
    'enrollment_rejected',
    'Enrollment Not Approved',
    `Your request to join "${enrollment.course_title}" was not approved.${note ? ' Note: ' + note : ''}`,
    { course_id: enrollment.course_id }
  );

  res.json({ message: 'Enrollment rejected.', enrollment_id: enrollment.id });
});

// ── GET /api/admin/payments ──────────────────────────────────
router.get('/payments', (req, res) => {
  const payments = db.prepare(`
    SELECT p.*, u.name as user_name, u.email as user_email, c.title as course_title
    FROM payments p
    JOIN users u   ON u.id = p.user_id
    JOIN courses c ON c.id = p.course_id
    ORDER BY p.created_at DESC
    LIMIT 100
  `).all();
  res.json({ payments });
});

// ── POST /api/admin/courses ──────────────────────────────────
// (proxied here for admin-only creation, or from courses route)

module.exports = router;
