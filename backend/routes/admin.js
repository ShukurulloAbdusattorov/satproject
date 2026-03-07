// ── ROUTES: /api/admin ────────────────────────────────────────
const express = require('express');
const { db }  = require('../db/setup');
const { requireAdmin } = require('../middleware/admin');
const { createNotification } = require('../utils/notifications');

const router = express.Router();
router.use(requireAdmin);

// ── GET /api/admin/stats ─────────────────────────────────────
router.get('/stats', async (req, res, next) => {
  try {
    const [totalUsers, activeUsers, totalCourses, pendingReqs, totalEnrolls, revenue, recentUsers, recentReqs] =
      await Promise.all([
        db.get(`SELECT COUNT(*) as c FROM users WHERE role='student'`),
        db.get(`SELECT COUNT(*) as c FROM users WHERE role='student' AND is_active=TRUE`),
        db.get(`SELECT COUNT(*) as c FROM courses`),
        db.get(`SELECT COUNT(*) as c FROM enrollments WHERE status='pending'`),
        db.get(`SELECT COUNT(*) as c FROM enrollments WHERE status='approved'`),
        db.get(`SELECT COALESCE(SUM(amount),0) as s FROM payments WHERE status='succeeded'`),
        db.all(`SELECT id,name,email,created_at FROM users WHERE role='student' ORDER BY created_at DESC LIMIT 5`),
        db.all(`
          SELECT e.id, e.status, e.payment_status, e.requested_at,
                 u.name as user_name, u.email as user_email,
                 c.title as course_title, c.price
          FROM enrollments e
          JOIN users u ON u.id = e.user_id
          JOIN courses c ON c.id = e.course_id
          ORDER BY e.requested_at DESC LIMIT 8
        `),
      ]);

    res.json({
      totalUsers: parseInt(totalUsers.c),
      activeUsers: parseInt(activeUsers.c),
      totalCourses: parseInt(totalCourses.c),
      pendingRequests: parseInt(pendingReqs.c),
      totalEnrollments: parseInt(totalEnrolls.c),
      totalRevenue: parseFloat(revenue.s),
      recentUsers,
      recentRequests: recentReqs,
    });
  } catch (e) { next(e); }
});

// ── GET /api/admin/users ─────────────────────────────────────
router.get('/users', async (req, res, next) => {
  try {
    const { search = '', page = 1, limit = 30 } = req.query;
    const numLimit = parseInt(limit, 10) || 30;
    const numPage = parseInt(page, 10) || 1;
    const offset = (numPage - 1) * numLimit;
    const like = `%${search}%`;

    const [users, total] = await Promise.all([
      db.all(`
        SELECT id, name, email, is_active, created_at, last_login
        FROM users
        WHERE role = 'student' AND (LOWER(name) LIKE LOWER($1) OR LOWER(email) LIKE LOWER($2))
        ORDER BY created_at DESC
        LIMIT ${numLimit} OFFSET ${offset}
      `, [like, like]),
      db.get(`
        SELECT COUNT(*) as c FROM users
        WHERE role='student' AND (LOWER(name) LIKE LOWER($1) OR LOWER(email) LIKE LOWER($2))
      `, [like, like]),
    ]);

    // Fetch enrollment counts separately (pg-mem doesn't handle COUNT+LEFT JOIN+GROUP BY well)
    for (const u of users) {
      const row = await db.get(`SELECT COUNT(*) as c FROM enrollments WHERE user_id=$1 AND status='approved'`, [u.id]);
      u.enrolled_courses = parseInt(row.c);
    }

    res.json({ users, total: parseInt(total.c), page: numPage, limit: numLimit });
  } catch (e) { next(e); }
});

// ── PATCH /api/admin/users/:id/toggle ───────────────────────
router.patch('/users/:id/toggle', async (req, res, next) => {
  try {
    const user = await db.get(`SELECT id, is_active FROM users WHERE id = $1 AND role='student'`, [req.params.id]);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    await db.run(`UPDATE users SET is_active = $1 WHERE id = $2`, [!user.is_active, user.id]);
    res.json({ is_active: !user.is_active });
  } catch (e) { next(e); }
});

// ── GET /api/admin/enrollments ───────────────────────────────
router.get('/enrollments', async (req, res, next) => {
  try {
    const { status = 'all', page = 1, limit = 20 } = req.query;
    const numLimit = parseInt(limit, 10) || 20;
    const numPage = parseInt(page, 10) || 1;
    const offset = (numPage - 1) * numLimit;

    const validStatuses = ['pending', 'approved', 'rejected'];
    const filterStatus = validStatuses.includes(status) ? status : null;

    let rows, total;
    if (filterStatus) {
      [rows, total] = await Promise.all([
        db.all(`
          SELECT e.id, e.status, e.payment_status, e.admin_note, e.requested_at, e.processed_at,
                 u.id as user_id, u.name as user_name, u.email as user_email,
                 c.id as course_id, c.title as course_title, c.price, c.is_free,
                 p.amount as paid_amount, p.card_last4, p.card_brand, p.stripe_payment_intent_id, p.status as stripe_status
          FROM enrollments e
          JOIN users u   ON u.id = e.user_id
          JOIN courses c ON c.id = e.course_id
          LEFT JOIN payments p ON p.id = e.payment_id
          WHERE e.status = $1
          ORDER BY e.requested_at DESC
          LIMIT ${numLimit} OFFSET ${offset}
        `, [filterStatus]),
        db.get(`SELECT COUNT(*) as c FROM enrollments WHERE status=$1`, [filterStatus]),
      ]);
    } else {
      [rows, total] = await Promise.all([
        db.all(`
          SELECT e.id, e.status, e.payment_status, e.admin_note, e.requested_at, e.processed_at,
                 u.id as user_id, u.name as user_name, u.email as user_email,
                 c.id as course_id, c.title as course_title, c.price, c.is_free,
                 p.amount as paid_amount, p.card_last4, p.card_brand, p.stripe_payment_intent_id, p.status as stripe_status
          FROM enrollments e
          JOIN users u   ON u.id = e.user_id
          JOIN courses c ON c.id = e.course_id
          LEFT JOIN payments p ON p.id = e.payment_id
          ORDER BY e.requested_at DESC
          LIMIT ${numLimit} OFFSET ${offset}
        `, []),
        db.get(`SELECT COUNT(*) as c FROM enrollments`),
      ]);
    }

    res.json({ enrollments: rows, total: parseInt(total.c) });
  } catch (e) { next(e); }
});

// ── PUT /api/admin/enrollments/:id/approve ───────────────────
router.put('/enrollments/:id/approve', async (req, res, next) => {
  try {
    const { note = '' } = req.body;
    const enrollment = await db.get(`
      SELECT e.*, c.title as course_title, u.name as user_name
      FROM enrollments e
      JOIN courses c ON c.id = e.course_id
      JOIN users u   ON u.id = e.user_id
      WHERE e.id = $1
    `, [req.params.id]);

    if (!enrollment) return res.status(404).json({ error: 'Enrollment not found.' });
    if (enrollment.status === 'approved') return res.status(400).json({ error: 'Already approved.' });

    const now = Math.floor(Date.now() / 1000);
    await db.run(
      `UPDATE enrollments SET status='approved', admin_note=$1, processed_at=$2 WHERE id=$3`,
      [note, now, enrollment.id]
    );
    await db.run(`UPDATE courses SET enrolled_count = enrolled_count + 1 WHERE id = $1`, [enrollment.course_id]);

    await createNotification(
      enrollment.user_id,
      'enrollment_approved',
      '🎉 Enrollment Approved!',
      `You have been approved to join "${enrollment.course_title}". Start learning now!`,
      { course_id: enrollment.course_id }
    );

    res.json({ message: 'Enrollment approved.', enrollment_id: enrollment.id });
  } catch (e) { next(e); }
});

// ── PUT /api/admin/enrollments/:id/reject ────────────────────
router.put('/enrollments/:id/reject', async (req, res, next) => {
  try {
    const note = (req.body.note || '').slice(0, 500);
    const enrollment = await db.get(`
      SELECT e.*, c.title as course_title
      FROM enrollments e
      JOIN courses c ON c.id = e.course_id
      WHERE e.id = $1
    `, [req.params.id]);

    if (!enrollment) return res.status(404).json({ error: 'Enrollment not found.' });

    const now = Math.floor(Date.now() / 1000);
    await db.run(
      `UPDATE enrollments SET status='rejected', admin_note=$1, processed_at=$2 WHERE id=$3`,
      [note, now, enrollment.id]
    );

    if (enrollment.payment_id) {
      await db.run(`UPDATE payments SET status='refund_pending' WHERE id=$1`, [enrollment.payment_id]);
    }

    await createNotification(
      enrollment.user_id,
      'enrollment_rejected',
      'Enrollment Not Approved',
      `Your request to join "${enrollment.course_title}" was not approved.${note ? ' Note: ' + note : ''}`,
      { course_id: enrollment.course_id }
    );

    res.json({ message: 'Enrollment rejected.', enrollment_id: enrollment.id });
  } catch (e) { next(e); }
});

// ── GET /api/admin/payments ──────────────────────────────────
router.get('/payments', async (req, res, next) => {
  try {
    const payments = await db.all(`
      SELECT p.*, u.name as user_name, u.email as user_email, c.title as course_title
      FROM payments p
      JOIN users u   ON u.id = p.user_id
      JOIN courses c ON c.id = p.course_id
      ORDER BY p.created_at DESC
      LIMIT 100
    `);
    res.json({ payments });
  } catch (e) { next(e); }
});

// ── DELETE /api/admin/enrollments/:id — remove user from course ──
router.delete('/enrollments/:id', async (req, res, next) => {
  try {
    const enrollment = await db.get(
      `SELECT e.id, e.course_id, e.status FROM enrollments e WHERE e.id=$1`, [req.params.id]
    );
    if (!enrollment) return res.status(404).json({ error: 'Enrollment not found.' });
    await db.run(`DELETE FROM enrollments WHERE id=$1`, [enrollment.id]);
    if (enrollment.status === 'approved') {
      await db.run(`UPDATE courses SET enrolled_count = GREATEST(enrolled_count - 1, 0) WHERE id=$1`, [enrollment.course_id]);
    }
    res.json({ message: 'Enrollment removed.' });
  } catch (e) { next(e); }
});

module.exports = router;
