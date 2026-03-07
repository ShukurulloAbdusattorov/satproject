// ── SERVER.JS — SAT Uzbek Academy Backend ─────────────────────
require('dotenv').config();

const cluster       = require('cluster');
const os            = require('os');

// ── Cluster mode: optional in production (set CLUSTER_WORKERS=0 to disable) ──
const clusterWorkers = parseInt(process.env.CLUSTER_WORKERS ?? os.cpus().length, 10);
if (cluster.isPrimary && process.env.NODE_ENV === 'production' && clusterWorkers > 1) {
  console.log(`Primary ${process.pid} starting ${clusterWorkers} workers`);
  for (let i = 0; i < clusterWorkers; i++) cluster.fork();
  cluster.on('exit', (worker, code, signal) => {
    console.warn(`Worker ${worker.process.pid} died (${signal || code}). Restarting...`);
    cluster.fork();
  });
} else {

const express       = require('express');
const helmet        = require('helmet');
const cors          = require('cors');
const compression   = require('compression');
const cookieParser  = require('cookie-parser');
const rateLimit     = require('express-rate-limit');
const path          = require('path');

const { setupDatabase } = require('./db/setup');

const authRoutes          = require('./routes/auth');
const adminRoutes         = require('./routes/admin');
const coursesRoutes       = require('./routes/courses');
const paymentsRoutes      = require('./routes/payments');
const notificationsRoutes = require('./routes/notifications');
const materialsRoutes     = require('./routes/materials');
const profileRoutes       = require('./routes/profile');
const messagesRoutes      = require('./routes/messages');
const videosRoutes        = require('./routes/videos');
const chatRoutes          = require('./routes/chat');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── Compression ─────────────────────────────────────────────
app.use(compression());

// ── Security headers ─────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc:    ["'self'"],
      scriptSrc:     ["'self'", "'unsafe-inline'", 'https://js.stripe.com', 'https://www.youtube.com'],
      scriptSrcAttr: ["'unsafe-inline'"],   // allow onclick/onsubmit handlers
      frameSrc:      ["'self'", 'https://js.stripe.com', 'https://www.youtube.com', 'https://www.youtube-nocookie.com'],
      imgSrc:        ["'self'", 'data:', 'https:', 'blob:'],
      connectSrc:    ["'self'", 'https://api.stripe.com', 'https://generativelanguage.googleapis.com'],
      styleSrc:      ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://cdnjs.cloudflare.com'],
      fontSrc:       ["'self'", 'https://fonts.gstatic.com', 'https://cdnjs.cloudflare.com'],
    },
  },
  crossOriginEmbedderPolicy: false,
}));

// ── CORS ─────────────────────────────────────────────────────
app.use(cors({
  origin: (origin, cb) => cb(null, true), // allow all origins (same-server setup)
  credentials: true,
}));

// ── Body parsing ─────────────────────────────────────────────
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(cookieParser());

// ── Rate limiting ─────────────────────────────────────────────
app.use('/api/', rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders:   false,
  message: { error: 'Too many requests — please slow down.' },
}));
app.use('/api/auth', rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: { error: 'Too many auth attempts — try again in 15 minutes.' },
}));

// ── Stripe webhook (needs raw body — mount BEFORE json middleware would matter,
//    but express.raw is applied per-route in payments.js) ────

// ── API routes ───────────────────────────────────────────────
app.use('/api/auth',          authRoutes);
app.use('/api/admin',         adminRoutes);
app.use('/api/courses',       coursesRoutes);
app.use('/api/payments',      paymentsRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/materials',     materialsRoutes);
app.use('/api/profile',       profileRoutes);
app.use('/api/messages',      messagesRoutes);
app.use('/api/videos',        videosRoutes);
app.use('/api/chat',          chatRoutes);

// ── Health check ─────────────────────────────────────────────
app.get('/api/health', (_req, res) => res.json({ status: 'ok', ts: Date.now() }));

// ── Serve static frontend from project root ──────────────────
app.use(express.static(path.join(__dirname, '..')));

// ── SPA fallback (non-API, non-asset requests → index.html) ──
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(__dirname, '..', 'index.html'));
});

// ── 404 for API ───────────────────────────────────────────────
app.use('/api/*', (_req, res) => res.status(404).json({ error: 'Not found.' }));

// ── Global error handler ──────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error('[Error]', err.stack || err.message);
  const status  = err.status  || 500;
  const message = process.env.NODE_ENV === 'production' ? 'Internal server error.' : err.message;
  res.status(status).json({ error: message });
});

// ── Bootstrap ─────────────────────────────────────────────────
(async () => {
  await setupDatabase();
  app.listen(PORT, () => {
    console.log(`\n✅  SAT Uzbek Academy running at http://localhost:${PORT} (worker ${process.pid})`);
    console.log(`   Admin login : ${process.env.ADMIN_EMAIL || 'admin@satprep.com'}`);
    console.log(`   Admin panel : http://localhost:${PORT}/admin/login.html\n`);
  });
})();

} // end cluster worker block
