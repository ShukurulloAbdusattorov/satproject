// ── NOTIFICATION UTILITY ───────────────────────────────────────
// Handles in-memory SSE client registry and DB notification creation

const { db } = require('../db/setup');
const { v4: uuidv4 } = require('uuid');

// Map of userId -> Set of SSE response objects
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

/**
 * Create a notification in DB and push it via SSE to connected clients.
 * @param {string} userId
 * @param {string} type  e.g. 'enrollment_approved' | 'enrollment_rejected' | 'payment_required'
 * @param {string} title
 * @param {string} message
 * @param {object} data   Extra JSON data
 */
function createNotification(userId, type, title, message, data = {}) {
  const id = uuidv4();
  db.prepare(`
    INSERT INTO notifications (id, user_id, type, title, message, data)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, userId, type, title, message, JSON.stringify(data));

  const notification = { id, type, title, message, data, is_read: 0, created_at: Math.floor(Date.now() / 1000) };

  // Push real-time to connected clients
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
