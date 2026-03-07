// ── DATABASE SETUP ────────────────────────────────────────────
// Uses better-sqlite3 (synchronous, no separate DB server needed)
// WAL mode makes reads concurrent even with many simultaneous users

const Database = require('better-sqlite3');
const bcrypt   = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const fs   = require('fs');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH  = path.join(DATA_DIR, 'satprep.db');

fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(DB_PATH);

// Performance settings — WAL allows concurrent reads with writes
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');
db.pragma('cache_size = -64000');  // 64 MB page cache
db.pragma('foreign_keys = ON');
db.pragma('temp_store = MEMORY');

function setupDatabase() {
  db.exec(`
    -- ── USERS ──────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS users (
      id           TEXT    PRIMARY KEY,
      name         TEXT    NOT NULL,
      email        TEXT    UNIQUE NOT NULL COLLATE NOCASE,
      password_hash TEXT   NOT NULL,
      role         TEXT    NOT NULL DEFAULT 'student',
      is_active    INTEGER NOT NULL DEFAULT 1,
      created_at   INTEGER NOT NULL DEFAULT (unixepoch()),
      last_login   INTEGER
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
      is_free         INTEGER NOT NULL DEFAULT 1,
      price           REAL    NOT NULL DEFAULT 0,
      currency        TEXT    NOT NULL DEFAULT 'USD',
      is_published    INTEGER NOT NULL DEFAULT 1,
      banner_index    INTEGER NOT NULL DEFAULT 1,
      tags            TEXT    NOT NULL DEFAULT '[]',
      enrolled_count  INTEGER NOT NULL DEFAULT 0,
      created_at      INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at      INTEGER NOT NULL DEFAULT (unixepoch())
    );

    -- ── ENROLLMENTS (join requests + status) ───────────────────
    CREATE TABLE IF NOT EXISTS enrollments (
      id              TEXT    PRIMARY KEY,
      user_id         TEXT    NOT NULL,
      course_id       TEXT    NOT NULL,
      status          TEXT    NOT NULL DEFAULT 'pending',
      payment_status  TEXT    NOT NULL DEFAULT 'not_required',
      payment_id      TEXT,
      admin_note      TEXT,
      requested_at    INTEGER NOT NULL DEFAULT (unixepoch()),
      processed_at    INTEGER,
      UNIQUE(user_id, course_id),
      FOREIGN KEY (user_id)   REFERENCES users(id)   ON DELETE CASCADE,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_enroll_user   ON enrollments(user_id);
    CREATE INDEX IF NOT EXISTS idx_enroll_course ON enrollments(course_id);
    CREATE INDEX IF NOT EXISTS idx_enroll_status ON enrollments(status);

    -- ── PAYMENTS ───────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS payments (
      id                        TEXT    PRIMARY KEY,
      user_id                   TEXT    NOT NULL,
      course_id                 TEXT    NOT NULL,
      enrollment_id             TEXT,
      amount                    REAL    NOT NULL,
      currency                  TEXT    NOT NULL DEFAULT 'USD',
      stripe_payment_intent_id  TEXT,
      status                    TEXT    NOT NULL DEFAULT 'pending',
      card_last4                TEXT,
      card_brand                TEXT,
      paid_at                   INTEGER,
      created_at                INTEGER NOT NULL DEFAULT (unixepoch()),
      FOREIGN KEY (user_id)   REFERENCES users(id)   ON DELETE CASCADE,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_pay_user   ON payments(user_id);
    CREATE INDEX IF NOT EXISTS idx_pay_status ON payments(status);

    -- ── NOTIFICATIONS ──────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS notifications (
      id         TEXT    PRIMARY KEY,
      user_id    TEXT    NOT NULL,
      type       TEXT    NOT NULL,
      title      TEXT    NOT NULL,
      message    TEXT    NOT NULL,
      data       TEXT    NOT NULL DEFAULT '{}',
      is_read    INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_notif_user     ON notifications(user_id);
    CREATE INDEX IF NOT EXISTS idx_notif_unread   ON notifications(user_id, is_read);
  `);

  // ── Seed admin user ─────────────────────────────────────────
  const adminEmail    = process.env.ADMIN_EMAIL    || 'admin@satprep.com';
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@SatPrep2026!';
  const adminName     = process.env.ADMIN_NAME     || 'SAT Admin';

  const existingAdmin = db.prepare(`SELECT id FROM users WHERE role = 'admin'`).get();
  if (!existingAdmin) {
    const hash = bcrypt.hashSync(adminPassword, 12);
    db.prepare(`INSERT INTO users (id, name, email, password_hash, role) VALUES (?,?,?,?,'admin')`)
      .run(uuidv4(), adminName, adminEmail, hash);
    console.log(`✓ Admin seeded: ${adminEmail}`);
  }

  // ── Seed default courses ────────────────────────────────────
  const courseCount = db.prepare(`SELECT COUNT(*) as c FROM courses`).get().c;
  if (courseCount === 0) {
    const seed = db.transaction(() => {
      const ins = db.prepare(`
        INSERT INTO courses (id,title,description,level,total_lessons,total_hours,is_free,price,banner_index,tags)
        VALUES (@id,@title,@description,@level,@total_lessons,@total_hours,@is_free,@price,@banner_index,@tags)
      `);
      [
        { title:'Complete SAT Prep',         description:'A comprehensive end-to-end course covering the entire SAT — from basics to advanced strategies.', level:'All Levels',          total_lessons:45, total_hours:18, is_free:0, price:49.99, banner_index:1, tags:JSON.stringify(['Math','Reading','Strategy']) },
        { title:'Math Mastery',               description:'Deep dive into SAT Math — algebra, advanced math, geometry, and data analysis with expert walkthroughs.', level:'Beginner–Intermediate', total_lessons:30, total_hours:12, is_free:0, price:29.99, banner_index:2, tags:JSON.stringify(['Math']) },
        { title:'Reading & Writing Excellence',description:'Master reading comprehension, grammar rules, and expression of ideas with 25+ HD video lessons.', level:'Beginner–Intermediate', total_lessons:25, total_hours:10, is_free:0, price:24.99, banner_index:3, tags:JSON.stringify(['Reading']) },
        { title:'Score 1400+ Intensive',      description:'Targeted strategies and high-difficulty practice for students aiming for a 1400+ score.', level:'Intermediate',         total_lessons:35, total_hours:15, is_free:0, price:39.99, banner_index:4, tags:JSON.stringify(['Math','Reading']) },
        { title:'10-Day SAT Bootcamp',         description:'Sprint course for students who need to prepare quickly. Covers highest-yield SAT topics each day.', level:'All Levels',          total_lessons:20, total_hours:8,  is_free:1, price:0,     banner_index:5, tags:JSON.stringify(['Math','Reading','Strategy']) },
        { title:'Perfect 800 Math',            description:'Elite-level course for students targeting a perfect math score. Advanced problem solving and edge-case strategies.', level:'Advanced',             total_lessons:28, total_hours:11, is_free:0, price:34.99, banner_index:6, tags:JSON.stringify(['Math']) },
      ].forEach(c => ins.run({ ...c, id: uuidv4() }));
    });
    seed();
    console.log('✓ Default courses seeded.');
  }
}

module.exports = { db, setupDatabase };
