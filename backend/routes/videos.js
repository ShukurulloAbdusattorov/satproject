// ── ROUTES: /api/videos — Admin-managed video lessons ─────────
const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db/setup');
const { requireAdmin } = require('../middleware/admin');

const router = express.Router();

// GET /api/videos — public list of published videos
router.get('/', async (req, res, next) => {
  try {
    const videos = await db.all(
      `SELECT id, title, youtube_id, category, description, duration, created_at
       FROM videos WHERE is_published = TRUE ORDER BY created_at DESC`
    );
    res.json({ videos });
  } catch (e) { next(e); }
});

// GET /api/videos/admin/all — admin list including unpublished
router.get('/admin/all', requireAdmin, async (req, res, next) => {
  try {
    const videos = await db.all(`SELECT * FROM videos ORDER BY created_at DESC`);
    res.json({ videos });
  } catch (e) { next(e); }
});

// POST /api/videos — admin create
router.post('/', requireAdmin, async (req, res, next) => {
  try {
    const { title, youtube_id, category = 'math', description = '', duration = '' } = req.body;
    if (!title) return res.status(400).json({ error: 'Title is required.' });
    if (!youtube_id) return res.status(400).json({ error: 'YouTube ID is required.' });
    const id = uuidv4();
    const now = Math.floor(Date.now() / 1000);
    await db.run(
      `INSERT INTO videos (id, title, youtube_id, category, description, duration, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [id, title, youtube_id, category, description, duration, now]
    );
    res.status(201).json({ id, message: 'Video created.' });
  } catch (e) { next(e); }
});

// PUT /api/videos/:id — admin update
router.put('/:id', requireAdmin, async (req, res, next) => {
  try {
    const existing = await db.get(`SELECT id FROM videos WHERE id=$1`, [req.params.id]);
    if (!existing) return res.status(404).json({ error: 'Video not found.' });
    const allowed = ['title', 'youtube_id', 'category', 'description', 'duration', 'is_published'];
    const fields = []; const vals = []; let i = 1;
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        fields.push(`${key}=$${i++}`);
        vals.push(key === 'is_published' ? !!req.body[key] : req.body[key]);
      }
    }
    if (!fields.length) return res.status(400).json({ error: 'Nothing to update.' });
    vals.push(req.params.id);
    await db.run(`UPDATE videos SET ${fields.join(',')} WHERE id=$${i}`, vals);
    res.json({ message: 'Video updated.' });
  } catch (e) { next(e); }
});

// DELETE /api/videos/:id — admin delete
router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    await db.run(`DELETE FROM videos WHERE id=$1`, [req.params.id]);
    res.json({ message: 'Video deleted.' });
  } catch (e) { next(e); }
});

module.exports = router;
