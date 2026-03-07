// ── DATABASE SETUP — PostgreSQL (production) / pg-mem (local dev) ─
// Production: set DATABASE_URL in .env or Railway/Render environment.
// Local dev:  leave DATABASE_URL unset → uses pg-mem (in-memory, zero install).

require('dotenv').config();
const bcrypt   = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

// ── Choose pool: real PostgreSQL or in-memory pg-mem ───────────
let pool;
const isRealDb = process.env.DATABASE_URL && !process.env.DATABASE_URL.startsWith('pg-mem');

if (isRealDb) {
  const { Pool } = require('pg');
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
    ssl: process.env.DATABASE_URL.includes('sslmode=disable')
      ? false
      : process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  });
  pool.on('error', (err) => console.error('[DB] Pool error:', err.message));
  console.log('[DB] Using PostgreSQL:', process.env.DATABASE_URL.replace(/:\/\/.*@/, '://***@'));
} else {
  const { newDb } = require('pg-mem');
  const memDb = newDb();
  const { Pool } = memDb.adapters.createPg();
  pool = new Pool();
  console.log('[DB] Using pg-mem (in-memory) — data resets on restart. Set DATABASE_URL for persistence.');
}

// ── Thin db wrapper — same interface used across all routes ────
const db = {
  /** Run a query, return all rows */
  async all(sql, params = []) {
    const { rows } = await pool.query(sql, params);
    return rows;
  },
  /** Run a query, return first row */
  async get(sql, params = []) {
    const { rows } = await pool.query(sql, params);
    return rows[0] || null;
  },
  /** Run INSERT/UPDATE/DELETE, return rowCount */
  async run(sql, params = []) {
    const result = await pool.query(sql, params);
    return { changes: result.rowCount };
  },
  /** Execute raw SQL (no params, used for DDL) */
  async exec(sql) {
    await pool.query(sql);
  },
  /** Begin a transaction: fn receives a {get,all,run} client */
  async transaction(fn) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const tx = {
        get:  (sql, p=[]) => client.query(sql, p).then(r => r.rows[0] || null),
        all:  (sql, p=[]) => client.query(sql, p).then(r => r.rows),
        run:  (sql, p=[]) => client.query(sql, p).then(r => ({ changes: r.rowCount })),
      };
      const result = await fn(tx);
      await client.query('COMMIT');
      return result;
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  },
};

// ── Schema creation ────────────────────────────────────────────
async function setupDatabase() {
  await db.exec(`
    -- ── USERS ──────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS users (
      id            TEXT        PRIMARY KEY,
      name          TEXT        NOT NULL,
      email         TEXT        UNIQUE NOT NULL,
      password_hash TEXT        NOT NULL,
      role          TEXT        NOT NULL DEFAULT 'student',
      is_active     BOOLEAN     NOT NULL DEFAULT TRUE,
      created_at    BIGINT      NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW()),
      last_login    BIGINT
    );
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_users_role  ON users(role);

    -- ── COURSES ────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS courses (
      id              TEXT    PRIMARY KEY,
      title           TEXT    NOT NULL,
      description     TEXT    DEFAULT '',
      level           TEXT    NOT NULL DEFAULT 'All Levels',
      total_lessons   INTEGER NOT NULL DEFAULT 0,
      total_hours     REAL    NOT NULL DEFAULT 0,
      is_free         BOOLEAN NOT NULL DEFAULT TRUE,
      price           REAL    NOT NULL DEFAULT 0,
      currency        TEXT    NOT NULL DEFAULT 'USD',
      is_published    BOOLEAN NOT NULL DEFAULT TRUE,
      banner_index    INTEGER NOT NULL DEFAULT 1,
      tags            TEXT    NOT NULL DEFAULT '[]',
      enrolled_count  INTEGER NOT NULL DEFAULT 0,
      created_at      BIGINT  NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW()),
      updated_at      BIGINT  NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())
    );

    -- ── ENROLLMENTS ─────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS enrollments (
      id              TEXT    PRIMARY KEY,
      user_id         TEXT    NOT NULL REFERENCES users(id)   ON DELETE CASCADE,
      course_id       TEXT    NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      status          TEXT    NOT NULL DEFAULT 'pending',
      payment_status  TEXT    NOT NULL DEFAULT 'not_required',
      payment_id      TEXT,
      admin_note      TEXT,
      requested_at    BIGINT  NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW()),
      processed_at    BIGINT,
      UNIQUE(user_id, course_id)
    );
    CREATE INDEX IF NOT EXISTS idx_enroll_user   ON enrollments(user_id);
    CREATE INDEX IF NOT EXISTS idx_enroll_course ON enrollments(course_id);
    CREATE INDEX IF NOT EXISTS idx_enroll_status ON enrollments(status);

    -- ── PAYMENTS ────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS payments (
      id                        TEXT    PRIMARY KEY,
      user_id                   TEXT    NOT NULL REFERENCES users(id)   ON DELETE CASCADE,
      course_id                 TEXT    NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      enrollment_id             TEXT,
      amount                    REAL    NOT NULL,
      currency                  TEXT    NOT NULL DEFAULT 'USD',
      stripe_payment_intent_id  TEXT,
      status                    TEXT    NOT NULL DEFAULT 'pending',
      card_last4                TEXT,
      card_brand                TEXT,
      paid_at                   BIGINT,
      created_at                BIGINT  NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())
    );
    CREATE INDEX IF NOT EXISTS idx_pay_user   ON payments(user_id);
    CREATE INDEX IF NOT EXISTS idx_pay_status ON payments(status);

    -- ── NOTIFICATIONS ───────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS notifications (
      id         TEXT    PRIMARY KEY,
      user_id    TEXT    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type       TEXT    NOT NULL,
      title      TEXT    NOT NULL,
      message    TEXT    NOT NULL,
      data       TEXT    NOT NULL DEFAULT '{}',
      is_read    BOOLEAN NOT NULL DEFAULT FALSE,
      created_at BIGINT  NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())
    );
    CREATE INDEX IF NOT EXISTS idx_notif_user   ON notifications(user_id);
    CREATE INDEX IF NOT EXISTS idx_notif_unread ON notifications(user_id, is_read);

    -- ── MATERIALS (books, study guides, etc.) ────────────────────
    CREATE TABLE IF NOT EXISTS materials (
      id          TEXT    PRIMARY KEY,
      title       TEXT    NOT NULL,
      author      TEXT    NOT NULL DEFAULT '',
      description TEXT    NOT NULL DEFAULT '',
      category    TEXT    NOT NULL DEFAULT 'book',
      subject     TEXT    NOT NULL DEFAULT 'general',
      cover_url   TEXT    NOT NULL DEFAULT '',
      file_url    TEXT    NOT NULL DEFAULT '',
      is_published BOOLEAN NOT NULL DEFAULT TRUE,
      created_at  BIGINT  NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())
    );
    CREATE INDEX IF NOT EXISTS idx_materials_cat ON materials(category);

    -- ── VIDEOS (admin-managed) ──────────────────────────────────
    CREATE TABLE IF NOT EXISTS videos (
      id          TEXT    PRIMARY KEY,
      title       TEXT    NOT NULL,
      youtube_id  TEXT    NOT NULL DEFAULT '',
      category    TEXT    NOT NULL DEFAULT 'math',
      description TEXT    NOT NULL DEFAULT '',
      duration    TEXT    NOT NULL DEFAULT '',
      is_published BOOLEAN NOT NULL DEFAULT TRUE,
      created_at  BIGINT  NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())
    );
    CREATE INDEX IF NOT EXISTS idx_videos_cat ON videos(category);

    -- ── MESSAGES (private user ↔ admin) ─────────────────────────
    CREATE TABLE IF NOT EXISTS messages (
      id          TEXT    PRIMARY KEY,
      user_id     TEXT    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      sender_role TEXT    NOT NULL DEFAULT 'student',
      subject     TEXT    NOT NULL DEFAULT '',
      body        TEXT    NOT NULL,
      is_read     BOOLEAN NOT NULL DEFAULT FALSE,
      created_at  BIGINT  NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())
    );
    CREATE INDEX IF NOT EXISTS idx_msg_user ON messages(user_id);
    CREATE INDEX IF NOT EXISTS idx_msg_read ON messages(user_id, is_read);
  `);

  // ── Seed admin ────────────────────────────────────────────────
  const adminEmail    = process.env.ADMIN_EMAIL    || 'admin@satprep.com';
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@SatPrep2026!';
  const adminName     = process.env.ADMIN_NAME     || 'SAT Admin';

  const existingAdmin = await db.get(`SELECT id FROM users WHERE role = 'admin'`);
  if (!existingAdmin) {
    const hash = await bcrypt.hash(adminPassword, 12);
    await db.run(
      `INSERT INTO users (id, name, email, password_hash, role) VALUES ($1,$2,$3,$4,'admin')`,
      [uuidv4(), adminName, adminEmail, hash]
    );
    console.log(`✓ Admin seeded: ${adminEmail}`);
  }

  // ── Seed courses ──────────────────────────────────────────────
  const { count } = await db.get(`SELECT COUNT(*) as count FROM courses`);
  if (parseInt(count) === 0) {
    const courses = [
      { title:'Complete SAT Prep',          description:'A comprehensive end-to-end course covering the entire SAT — from basics to advanced strategies.', level:'All Levels',           total_lessons:45, total_hours:18, banner_index:1, tags:['Math','Reading','Strategy'] },
      { title:'Math Mastery',                description:'Deep dive into SAT Math — algebra, advanced math, geometry, and data analysis with expert walkthroughs.', level:'Beginner–Intermediate', total_lessons:30, total_hours:12, banner_index:2, tags:['Math'] },
      { title:'Reading & Writing Excellence',description:'Master reading comprehension, grammar rules, and expression of ideas with 25+ HD video lessons.', level:'Beginner–Intermediate', total_lessons:25, total_hours:10, banner_index:3, tags:['Reading'] },
      { title:'Score 1400+ Intensive',       description:'Targeted strategies and high-difficulty practice for students aiming for a 1400+ score.', level:'Intermediate',          total_lessons:35, total_hours:15, banner_index:4, tags:['Math','Reading'] },
      { title:'10-Day SAT Bootcamp',          description:'Sprint course for students who need to prepare quickly. Covers highest-yield SAT topics each day.', level:'All Levels',           total_lessons:20, total_hours:8,  banner_index:5, tags:['Math','Reading','Strategy'] },
      { title:'Perfect 800 Math',             description:'Elite-level course for students targeting a perfect math score. Advanced problem solving and edge-case strategies.', level:'Advanced',              total_lessons:28, total_hours:11, banner_index:6, tags:['Math'] },
    ];
    for (const c of courses) {
      await db.run(
        `INSERT INTO courses (id,title,description,level,total_lessons,total_hours,is_free,price,banner_index,tags)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [uuidv4(), c.title, c.description, c.level, c.total_lessons, c.total_hours,
         true, 0, c.banner_index, JSON.stringify(c.tags)]
      );
    }
    console.log('✓ Default courses seeded.');
  }

  // ── Seed materials ────────────────────────────────────────────
  const { count: matCount } = await db.get(`SELECT COUNT(*) as count FROM materials`);
  if (parseInt(matCount) === 0) {
    const materials = [
      { title: 'The Complete Guide to SAT Reading', author: 'Erica Meltzer', category: 'book', subject: 'reading', description: 'The definitive guide to SAT reading comprehension with detailed strategies and practice passages.' },
      { title: 'The Ultimate Guide to SAT Grammar', author: 'Erica Meltzer', category: 'book', subject: 'reading', description: 'Comprehensive grammar and writing guide for the SAT Writing and Language section.' },
      { title: 'The Panda Math SAT Book', author: 'Panda Math', category: 'book', subject: 'math', description: 'Focused SAT math preparation with progressive difficulty levels and real exam-style problems.' },
      { title: 'Acing the New SAT Math', author: 'SAT Math Academy', category: 'book', subject: 'math', description: 'Advanced math strategies and problem-solving techniques for the digital SAT math section.' },
      { title: 'Philadelphia Math Practice Book', author: 'Philadelphia SAT Prep', category: 'book', subject: 'math', description: 'Extensive practice problems organized by topic with step-by-step solutions for SAT math.' },
      { title: 'SAT Math Formula Sheet', author: 'SAT Uzbek Academy', category: 'study_guide', subject: 'math', description: 'Quick reference sheet with all essential formulas and concepts tested on the SAT.' },
      { title: 'SAT Reading Strategy Guide', author: 'SAT Uzbek Academy', category: 'study_guide', subject: 'reading', description: 'Condensed strategy guide covering passage types, question approaches, and time management.' },
      { title: 'SAT Vocabulary Master List', author: 'SAT Uzbek Academy', category: 'study_guide', subject: 'reading', description: 'Top 500 high-frequency SAT vocabulary words with definitions, examples, and practice.' },
    ];
    for (const m of materials) {
      await db.run(
        `INSERT INTO materials (id, title, author, description, category, subject) VALUES ($1,$2,$3,$4,$5,$6)`,
        [uuidv4(), m.title, m.author, m.description, m.category, m.subject]
      );
    }
    console.log('✓ Default materials seeded.');
  }

  // ── Seed videos ───────────────────────────────────────────────
  const { count: vidCount } = await db.get(`SELECT COUNT(*) as count FROM videos`);
  if (parseInt(vidCount) === 0) {
    const videos = [
      { title:'SAT Math: Heart of Algebra',        youtube_id:'DJDPRMzTMBg', category:'math',     description:'Master linear equations, inequalities, and systems of equations.',  duration:'15:30' },
      { title:'SAT Math: Advanced Functions',       youtube_id:'SXJkGPkjnMU', category:'math',     description:'Learn about quadratics, polynomials, and rational functions.',       duration:'18:45' },
      { title:'SAT Math: Data Analysis',            youtube_id:'0oc49DyA3hU', category:'math',     description:'Statistics, probability, and data interpretation strategies.',       duration:'14:20' },
      { title:'SAT Math: Geometry & Trig',          youtube_id:'bjOGNVH3D4Y', category:'math',     description:'Circles, triangles, volumes, and trigonometric ratios.',             duration:'16:10' },
      { title:'SAT Reading: Passage Strategy',      youtube_id:'sSRCxMkFCOg', category:'reading',  description:'How to approach different passage types on the SAT Reading section.', duration:'20:00' },
      { title:'SAT Reading: Evidence Questions',    youtube_id:'MyzGVbCUCVo', category:'reading',  description:'Techniques for command of evidence and textual analysis.',           duration:'17:30' },
      { title:'SAT Writing: Grammar Rules',         youtube_id:'ppoqOCbSm48', category:'reading',  description:'Essential grammar rules tested on the SAT Writing section.',         duration:'19:15' },
      { title:'SAT Strategy: Time Management',      youtube_id:'BZSVJpIIe3I', category:'strategy', description:'How to manage your time effectively across all SAT sections.',       duration:'12:00' },
    ];
    for (const v of videos) {
      await db.run(
        `INSERT INTO videos (id, title, youtube_id, category, description, duration) VALUES ($1,$2,$3,$4,$5,$6)`,
        [uuidv4(), v.title, v.youtube_id, v.category, v.description, v.duration]
      );
    }
    console.log('✓ Default videos seeded.');
  }
}

module.exports = { db, setupDatabase, pool };
