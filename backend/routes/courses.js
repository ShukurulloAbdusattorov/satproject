// ── ROUTES: /api/courses ──────────────────────────────────────
const express  = require('express');
const { body, validationResult } = require('express-validator');
const { v4: uuidv4 } = require('uuid');
const { db }   = require('../db/setup');
const { authenticateToken } = require('../middleware/auth');
const { requireAdmin }      = require('../middleware/admin');

const router = express.Router();

// ── GET /api/courses  (public) ───────────────────────────────
router.get('/', async (req, res, next) => {
  try {
    const courses = await db.all(`
      SELECT id, title, description, level, total_lessons, total_hours,
             is_free, price, currency, banner_index, tags, enrolled_count, created_at
      FROM courses WHERE is_published = TRUE
      ORDER BY created_at DESC
    `);
    courses.forEach(c => { try { c.tags = JSON.parse(c.tags); } catch { c.tags = []; } });
    res.json({ courses });
  } catch (e) { next(e); }
});

// ── GET /api/courses/user/my-enrollments ─────────────────────
router.get('/user/my-enrollments', authenticateToken, async (req, res, next) => {
  try {
    const enrollments = await db.all(`
      SELECT e.id, e.status, e.payment_status, e.requested_at,
             c.id as course_id, c.title, c.level, c.total_lessons, c.total_hours,
             c.banner_index, c.description
      FROM enrollments e
      JOIN courses c ON c.id = e.course_id
      WHERE e.user_id = $1
      ORDER BY e.requested_at DESC
    `, [req.user.id]);
    res.json({ enrollments });
  } catch (e) { next(e); }
});

// ── GET /api/courses/:id (public) ────────────────────────────
router.get('/:id', async (req, res, next) => {
  try {
    const course = await db.get(`SELECT * FROM courses WHERE id = $1 AND is_published = TRUE`, [req.params.id]);
    if (!course) return res.status(404).json({ error: 'Course not found.' });
    try { course.tags = JSON.parse(course.tags); } catch { course.tags = []; }
    res.json({ course });
  } catch (e) { next(e); }
});

// ── POST /api/courses (admin) ────────────────────────────────
router.post('/',
  requireAdmin,
  [
    body('title').trim().notEmpty().withMessage('Title is required.'),
    body('price').isFloat({ min: 0 }).withMessage('Price must be >= 0.'),
    body('is_free').isBoolean(),
  ],
  async (req, res, next) => {
    try {
      const errs = validationResult(req);
      if (!errs.isEmpty()) return res.status(400).json({ error: errs.array()[0].msg });

      const { title, description = '', level = 'All Levels', total_lessons = 0,
              total_hours = 0, is_free, price, currency = 'USD',
              banner_index = 1, tags = [] } = req.body;

      const id  = uuidv4();
      const now = Math.floor(Date.now() / 1000);
      await db.run(`
        INSERT INTO courses (id, title, description, level, total_lessons, total_hours,
          is_free, price, currency, banner_index, tags, created_at, updated_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$12)
      `, [id, title, description, level, total_lessons, total_hours,
          !!is_free, is_free ? 0 : Number(price), currency,
          banner_index, JSON.stringify(tags), now]);

      res.status(201).json({ id, message: 'Course created.' });
    } catch (e) { next(e); }
  }
);

// ── PUT /api/courses/:id (admin) ─────────────────────────────
router.put('/:id', requireAdmin, async (req, res, next) => {
  try {
    const course = await db.get(`SELECT id FROM courses WHERE id = $1`, [req.params.id]);
    if (!course) return res.status(404).json({ error: 'Course not found.' });

    const allowed = ['title','description','level','total_lessons','total_hours',
                     'is_free','price','currency','banner_index','tags','is_published'];
    const fields  = [];
    const vals    = [];
    let   i       = 1;

    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        let val = req.body[key];
        if (key === 'tags') val = JSON.stringify(val);
        if (key === 'is_free' || key === 'is_published') val = !!val;
        fields.push(`${key}=$${i++}`);
        vals.push(val);
      }
    }

    if (!fields.length) return res.status(400).json({ error: 'No fields to update.' });

    const now = Math.floor(Date.now() / 1000);
    fields.push(`updated_at=$${i++}`);
    vals.push(now, req.params.id);
    await db.run(`UPDATE courses SET ${fields.join(', ')} WHERE id=$${i}`, vals);
    res.json({ message: 'Course updated.' });
  } catch (e) { next(e); }
});

// ── DELETE /api/courses/:id (admin) ──────────────────────────
router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    const course = await db.get(`SELECT id FROM courses WHERE id = $1`, [req.params.id]);
    if (!course) return res.status(404).json({ error: 'Course not found.' });
    await db.run(`DELETE FROM courses WHERE id = $1`, [req.params.id]);
    res.json({ message: 'Course deleted.' });
  } catch (e) { next(e); }
});

// ── POST /api/courses/:id/join-request ───────────────────────
router.post('/:id/join-request', authenticateToken, async (req, res, next) => {
  try {
    const course = await db.get(`SELECT * FROM courses WHERE id = $1 AND is_published = TRUE`, [req.params.id]);
    if (!course) return res.status(404).json({ error: 'Course not found.' });
    if (!course.is_free) {
      return res.status(400).json({ error: 'This course requires payment. Use /api/payments/create-intent.' });
    }

    const existing = await db.get(
      `SELECT id, status FROM enrollments WHERE user_id=$1 AND course_id=$2`,
      [req.user.id, course.id]
    );
    if (existing) {
      const msgs = { pending: 'Your request is already pending admin review.', approved: 'You are already enrolled.', rejected: 'Your previous request was rejected.' };
      return res.status(409).json({ error: msgs[existing.status] || 'Already requested.' });
    }

    const id  = uuidv4();
    const now = Math.floor(Date.now() / 1000);
    await db.run(
      `INSERT INTO enrollments (id, user_id, course_id, status, payment_status, requested_at)
       VALUES ($1,$2,$3,'pending','not_required',$4)`,
      [id, req.user.id, course.id, now]
    );

    res.status(201).json({ message: 'Join request submitted. Waiting for admin approval.', enrollment_id: id });
  } catch (e) { next(e); }
});

// ── GET /api/courses/:id/my-status ───────────────────────────
router.get('/:id/my-status', authenticateToken, async (req, res, next) => {
  try {
    const enrollment = await db.get(
      `SELECT * FROM enrollments WHERE user_id=$1 AND course_id=$2`,
      [req.user.id, req.params.id]
    );
    res.json({ enrollment: enrollment || null });
  } catch (e) { next(e); }
});

module.exports = router;


// ── GET /api/courses  (public) ───────────────────────────────
router.get('/', (req, res) => {
  const courses = db.prepare(`
    SELECT id, title, description, level, total_lessons, total_hours,
           is_free, price, currency, banner_index, tags, enrolled_count, created_at
    FROM courses WHERE is_published = 1
    ORDER BY created_at DESC
  `).all();
  courses.forEach(c => { try { c.tags = JSON.parse(c.tags); } catch { c.tags = []; } });
  res.json({ courses });
});

// ── GET /api/courses/:id (public) ────────────────────────────
router.get('/:id', (req, res) => {
  const course = db.prepare(`SELECT * FROM courses WHERE id = ? AND is_published = 1`).get(req.params.id);
  if (!course) return res.status(404).json({ error: 'Course not found.' });
  try { course.tags = JSON.parse(course.tags); } catch { course.tags = []; }
  res.json({ course });
});

// ── POST /api/courses (admin) ────────────────────────────────
router.post('/',
  requireAdmin,
  [
    body('title').trim().notEmpty().withMessage('Title is required.'),
    body('price').isFloat({ min: 0 }).withMessage('Price must be >= 0.'),
    body('is_free').isBoolean(),
  ],
  (req, res) => {
    const errs = validationResult(req);
    if (!errs.isEmpty()) return res.status(400).json({ error: errs.array()[0].msg });

    const { title, description = '', level = 'All Levels', total_lessons = 0,
            total_hours = 0, is_free, price, currency = 'USD',
            banner_index = 1, tags = [] } = req.body;

    const id = uuidv4();
    db.prepare(`
      INSERT INTO courses (id, title, description, level, total_lessons, total_hours,
        is_free, price, currency, banner_index, tags)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, title, description, level, total_lessons, total_hours,
           is_free ? 1 : 0, is_free ? 0 : Number(price), currency,
           banner_index, JSON.stringify(tags));

    res.status(201).json({ id, message: 'Course created.' });
  }
);

// ── PUT /api/courses/:id (admin) ─────────────────────────────
router.put('/:id', requireAdmin, (req, res) => {
  const course = db.prepare(`SELECT id FROM courses WHERE id = ?`).get(req.params.id);
  if (!course) return res.status(404).json({ error: 'Course not found.' });

  const { title, description, level, total_lessons, total_hours,
          is_free, price, currency, banner_index, tags, is_published } = req.body;

  const fields = [];
  const vals   = [];

  if (title        !== undefined) { fields.push('title=?');          vals.push(title); }
  if (description  !== undefined) { fields.push('description=?');    vals.push(description); }
  if (level        !== undefined) { fields.push('level=?');          vals.push(level); }
  if (total_lessons!== undefined) { fields.push('total_lessons=?');  vals.push(total_lessons); }
  if (total_hours  !== undefined) { fields.push('total_hours=?');    vals.push(total_hours); }
  if (is_free      !== undefined) { fields.push('is_free=?');        vals.push(is_free ? 1 : 0); }
  if (price        !== undefined) { fields.push('price=?');          vals.push(Number(price)); }
  if (currency     !== undefined) { fields.push('currency=?');       vals.push(currency); }
  if (banner_index !== undefined) { fields.push('banner_index=?');   vals.push(banner_index); }
  if (tags         !== undefined) { fields.push('tags=?');           vals.push(JSON.stringify(tags)); }
  if (is_published !== undefined) { fields.push('is_published=?');   vals.push(is_published ? 1 : 0); }

  if (!fields.length) return res.status(400).json({ error: 'No fields to update.' });

  fields.push('updated_at=unixepoch()');
  vals.push(req.params.id);
  db.prepare(`UPDATE courses SET ${fields.join(', ')} WHERE id=?`).run(...vals);
  res.json({ message: 'Course updated.' });
});

// ── DELETE /api/courses/:id (admin) ──────────────────────────
router.delete('/:id', requireAdmin, (req, res) => {
  const course = db.prepare(`SELECT id FROM courses WHERE id = ?`).get(req.params.id);
  if (!course) return res.status(404).json({ error: 'Course not found.' });
  db.prepare(`DELETE FROM courses WHERE id = ?`).run(req.params.id);
  res.json({ message: 'Course deleted.' });
});

// ── POST /api/courses/:id/join-request ───────────────────────
// For FREE courses: directly creates enrollment request
router.post('/:id/join-request', authenticateToken, (req, res) => {
  const course = db.prepare(`SELECT * FROM courses WHERE id = ? AND is_published = 1`).get(req.params.id);
  if (!course) return res.status(404).json({ error: 'Course not found.' });
  if (!course.is_free) {
    return res.status(400).json({ error: 'This course requires payment. Use /api/payments/create-intent.' });
  }

  // Check existing enrollment
  const existing = db.prepare(`SELECT id, status FROM enrollments WHERE user_id=? AND course_id=?`)
    .get(req.user.id, course.id);
  if (existing) {
    const msgs = { pending: 'Your request is already pending admin review.', approved: 'You are already enrolled.', rejected: 'Your previous request was rejected.' };
    return res.status(409).json({ error: msgs[existing.status] || 'Already requested.' });
  }

  const id = uuidv4();
  db.prepare(`
    INSERT INTO enrollments (id, user_id, course_id, status, payment_status)
    VALUES (?, ?, ?, 'pending', 'not_required')
  `).run(id, req.user.id, course.id);

  res.status(201).json({ message: 'Join request submitted. Waiting for admin approval.', enrollment_id: id });
});

// ── GET /api/courses/:id/my-status ───────────────────────────
router.get('/:id/my-status', authenticateToken, (req, res) => {
  const enrollment = db.prepare(`SELECT * FROM enrollments WHERE user_id=? AND course_id=?`)
    .get(req.user.id, req.params.id);
  res.json({ enrollment: enrollment || null });
});

// ── GET /api/courses/my-enrollments ──────────────────────────
router.get('/user/my-enrollments', authenticateToken, (req, res) => {
  const enrollments = db.prepare(`
    SELECT e.id, e.status, e.payment_status, e.requested_at,
           c.id as course_id, c.title, c.level, c.total_lessons, c.total_hours,
           c.banner_index, c.description
    FROM enrollments e
    JOIN courses c ON c.id = e.course_id
    WHERE e.user_id = ?
    ORDER BY e.requested_at DESC
  `).all(req.user.id);
  res.json({ enrollments });
});

module.exports = router;
