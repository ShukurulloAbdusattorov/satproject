// -- ROUTES: /api/notifications ---------------------------------
const express = require('express');
const { db }  = require('../db/setup');
const { authenticateToken } = require('../middleware/auth');
const { addSSEClient, removeSSEClient } = require('../utils/notifications');

const router = express.Router();
router.use(authenticateToken);

// -- GET /api/notifications/stream  (SSE) ---------------------
router.get('/stream', (req, res) => {
  res.setHeader('Content-Type',  'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection',    'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const userId = req.user.id;
  addSSEClient(userId, res);

  const heartbeat = setInterval(() => {
    try { res.write(': heartbeat\n\n'); } catch { /* client gone */ }
  }, 25_000);

  req.on('close', () => {
    clearInterval(heartbeat);
    removeSSEClient(userId, res);
  });
});

// -- GET /api/notifications  (list + unread count) ------------
router.get('/', async (req, res, next) => {
  try {
    const [notifications, unread] = await Promise.all([
      db.all(`
        SELECT id, type, title, message, data, is_read, created_at
        FROM notifications
        WHERE user_id = $1
        ORDER BY created_at DESC
        LIMIT 50
      `, [req.user.id]),
      db.get(`SELECT COUNT(*) AS c FROM notifications WHERE user_id=$1 AND is_read=FALSE`, [req.user.id]),
    ]);
    notifications.forEach(n => { try { n.data = JSON.parse(n.data); } catch { n.data = {}; } });
    res.json({ notifications, unread: parseInt(unread.c) });
  } catch (e) { next(e); }
});

// -- PUT /api/notifications/:id/read --------------------------
router.put('/:id/read', async (req, res, next) => {
  try {
    await db.run(`UPDATE notifications SET is_read=TRUE WHERE id=$1 AND user_id=$2`, [req.params.id, req.user.id]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// -- PUT /api/notifications/read-all --------------------------
router.put('/read-all', async (req, res, next) => {
  try {
    await db.run(`UPDATE notifications SET is_read=TRUE WHERE user_id=$1`, [req.user.id]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

module.exports = router;
