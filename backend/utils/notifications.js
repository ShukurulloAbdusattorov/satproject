// ── NOTIFICATION UTILITY ──────────────────────────────────────
const { db } = require('../db/setup');
const { v4: uuidv4 } = require('uuid');

// Map of userId -> Set of SSE response objects (in-memory per process)
const sseClients = new Map();

function addSSEClient(userId, res) {
  if (!sseClients.has(userId)) sseClients.set(userId, new Set());
  sseClients.get(userId).add(res);
}

function removeSSEClient(userId, res) {
  const clients = sseClients.get(userId);
  if (clients) {
    clients.delete(res);
    if (clients.size === 0) sseClients.delete(userId);
  }
}

async function createNotification(userId, type, title, message, data = {}) {
  const id = uuidv4();
  const now = Math.floor(Date.now() / 1000);
  await db.run(
    `INSERT INTO notifications (id, user_id, type, title, message, data, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [id, userId, type, title, message, JSON.stringify(data), now]
  );

  const notification = { id, type, title, message, data, is_read: false, created_at: now };

  const clients = sseClients.get(userId);
  if (clients && clients.size > 0) {
    const line = `data: ${JSON.stringify({ type: 'notification', notification })}\n\n`;
    clients.forEach(res => {
      try { res.write(line); } catch { removeSSEClient(userId, res); }
    });
  }

  return notification;
}

module.exports = { addSSEClient, removeSSEClient, createNotification };


