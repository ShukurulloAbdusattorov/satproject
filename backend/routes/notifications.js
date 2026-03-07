// ── ROUTES: /api/notifications ────────────────────────────────
const express = require('express');
const { db }  = require('../db/setup');
const { authenticateToken } = require('../middleware/auth');
const { addSSEClient, removeSSEClient } = require('../utils/notifications');

const router = express.Router();
router.use(authenticateToken);

// ── GET /api/notifications/stream  (SSE) ─────────────────────
router.get('/stream', (req, res) => {
  res.setHeader('Content-Type',  'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection',    'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // disable Nginx buffering
  res.flushHeaders();

  const userId = req.user.id;
  addSSEClient(userId, res);

  // Heartbeat every 25 s to keep connection alive through proxies
  const heartbeat = setInterval(() => {
    try { res.write(': heartbeat\n\n'); } catch { /* client gone */ }
  }, 25_000);

  req.on('close', () => {
    clearInterval(heartbeat);
    removeSSEClient(userId, res);
  });
});

// ── GET /api/notifications  (list + unread count) ────────────
router.get('/', (req, res) => {
  const notifications = db.prepare(`
    SELECT id, type, title, message, data, is_read, created_at
    FROM notifications
    WHERE user_id = ?
    ORDER BY created_at DESC
    LIMIT 50
  `).all(req.user.id);

  const unread = db.prepare(`SELECT COUNT(*) as c FROM notifications WHERE user_id=? AND is_read=0`)
    .get(req.user.id).c;

  notifications.forEach(n => { try { n.data = JSON.parse(n.data); } catch { n.data = {}; } });
  res.json({ notifications, unread });
});

// ── PUT /api/notifications/:id/read ──────────────────────────
router.put('/:id/read', (req, res) => {
  db.prepare(`UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?`).run(req.params.id, req.user.id);
  res.json({ ok: true });
});

// ── PUT /api/notifications/read-all ──────────────────────────
router.put('/read-all', (req, res) => {
  db.prepare(`UPDATE notifications SET is_read=1 WHERE user_id=?`).run(req.user.id);
  res.json({ ok: true });
});

module.exports = router;
