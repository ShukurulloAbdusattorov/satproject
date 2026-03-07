// ── ROUTES: /api/materials ─────────────────────────────────────
const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db/setup');
const { authenticateToken } = require('../middleware/auth');
const { requireAdmin } = require('../middleware/admin');

const router = express.Router();

// ── GET /api/materials (public — list all published) ─────────
router.get('/', async (req, res, next) => {
  try {
    const materials = await db.all(`
      SELECT id, title, author, description, category, subject, cover_url, file_url, created_at
      FROM materials WHERE is_published = TRUE
      ORDER BY created_at DESC
    `);
    res.json({ materials });
  } catch (e) { next(e); }
});

// ── GET /api/materials/admin/all (admin - list including unpublished) ──
router.get('/admin/all', requireAdmin, async (req, res, next) => {
  try {
    const materials = await db.all(`SELECT * FROM materials ORDER BY created_at DESC`);
    res.json({ materials });
  } catch (e) { next(e); }
});

// ── GET /api/materials/:id ───────────────────────────────────
router.get('/:id', async (req, res, next) => {
  try {
    const material = await db.get(`SELECT * FROM materials WHERE id = $1 AND is_published = TRUE`, [req.params.id]);
    if (!material) return res.status(404).json({ error: 'Material not found.' });
    res.json({ material });
  } catch (e) { next(e); }
});

// ── POST /api/materials (admin — create) ─────────────────────
router.post('/', requireAdmin, async (req, res, next) => {
  try {
    const { title, author = '', description = '', category = 'book', subject = 'general', cover_url = '', file_url = '' } = req.body;
    if (!title) return res.status(400).json({ error: 'Title is required.' });
    const id = uuidv4();
    const now = Math.floor(Date.now() / 1000);
    await db.run(
      `INSERT INTO materials (id, title, author, description, category, subject, cover_url, file_url, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [id, title, author, description, category, subject, cover_url, file_url, now]
    );
    res.status(201).json({ id, message: 'Material created.' });
  } catch (e) { next(e); }
});

// ── PUT /api/materials/:id (admin — update) ──────────────────
router.put('/:id', requireAdmin, async (req, res, next) => {
  try {
    const existing = await db.get(`SELECT id FROM materials WHERE id = $1`, [req.params.id]);
    if (!existing) return res.status(404).json({ error: 'Material not found.' });
    const allowed = ['title', 'author', 'description', 'category', 'subject', 'cover_url', 'file_url', 'is_published'];
    const fields = []; const vals = []; let i = 1;
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        fields.push(`${key}=$${i++}`);
        vals.push(key === 'is_published' ? !!req.body[key] : req.body[key]);
      }
    }
    if (!fields.length) return res.status(400).json({ error: 'Nothing to update.' });
    vals.push(req.params.id);
    await db.run(`UPDATE materials SET ${fields.join(',')} WHERE id=$${i}`, vals);
    res.json({ message: 'Material updated.' });
  } catch (e) { next(e); }
});

// ── DELETE /api/materials/:id (admin — delete) ───────────────
router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    await db.run(`DELETE FROM materials WHERE id=$1`, [req.params.id]);
    res.json({ message: 'Material deleted.' });
  } catch (e) { next(e); }
});

module.exports = router;
