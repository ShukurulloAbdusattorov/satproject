// ── AUTH MIDDLEWARE ───────────────────────────────────────────
const jwt = require('jsonwebtoken');
const { db } = require('../db/setup');

async function authenticateToken(req, res, next) {
  const token = req.cookies?.sat_token ||
    (req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.slice(7)
      : null);

  if (!token) return res.status(401).json({ error: 'Authentication required.' });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await db.get(
      `SELECT id, name, email, role, is_active FROM users WHERE id = $1`,
      [payload.id]
    );
    if (!user || !user.is_active) return res.status(401).json({ error: 'Account not found or deactivated.' });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token.' });
  }
}

module.exports = { authenticateToken };
