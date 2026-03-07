// ── ADMIN MIDDLEWARE ──────────────────────────────────────────
const { authenticateToken } = require('./auth');

async function requireAdmin(req, res, next) {
  await authenticateToken(req, res, () => {
    if (req.user?.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required.' });
    }
    next();
  });
}

module.exports = { requireAdmin };
