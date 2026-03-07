// ── ROUTES: /api/payments ─────────────────────────────────────
const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { db }  = require('../db/setup');
const { authenticateToken } = require('../middleware/auth');
const { requireAdmin }      = require('../middleware/admin');
const { createNotification } = require('../utils/notifications');

const router = express.Router();

const DEMO_MODE = !process.env.STRIPE_SECRET_KEY || process.env.STRIPE_SECRET_KEY.startsWith('sk_test_51YOUR');

let stripe;
if (!DEMO_MODE) {
  stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
}

// ── POST /api/payments/create-intent ─────────────────────────
router.post('/create-intent', authenticateToken, async (req, res, next) => {
  try {
    const { course_id } = req.body;
    if (!course_id) return res.status(400).json({ error: 'course_id required.' });

    const course = await db.get(`SELECT * FROM courses WHERE id=$1 AND is_published=TRUE`, [course_id]);
    if (!course) return res.status(404).json({ error: 'Course not found.' });
    if (course.is_free) return res.status(400).json({ error: 'This course is free. Use join-request instead.' });

    const existing = await db.get(
      `SELECT id, status FROM enrollments WHERE user_id=$1 AND course_id=$2`,
      [req.user.id, course_id]
    );
    if (existing?.status === 'approved') return res.status(409).json({ error: 'Already enrolled.' });
    if (existing?.status === 'pending')  return res.status(409).json({ error: 'Enrollment already pending.' });

    if (DEMO_MODE) {
      return res.json({ demo_mode: true, amount: course.price, currency: course.currency, course_title: course.title });
    }

    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(course.price * 100),
      currency: course.currency.toLowerCase(),
      metadata: { user_id: req.user.id, course_id },
    });
    res.json({
      client_secret: paymentIntent.client_secret,
      payment_intent_id: paymentIntent.id,
      amount: course.price,
      currency: course.currency,
      course_title: course.title,
      publishable_key: process.env.STRIPE_PUBLISHABLE_KEY,
    });
  } catch (e) { next(e); }
});

// ── POST /api/payments/confirm ────────────────────────────────
router.post('/confirm', authenticateToken, async (req, res, next) => {
  try {
    const { course_id, payment_intent_id, demo_card_last4 = '****', demo_card_brand = 'card' } = req.body;
    if (!course_id) return res.status(400).json({ error: 'course_id required.' });

    const course = await db.get(`SELECT * FROM courses WHERE id=$1 AND is_published=TRUE`, [course_id]);
    if (!course) return res.status(404).json({ error: 'Course not found.' });

    const existing = await db.get(
      `SELECT id, status FROM enrollments WHERE user_id=$1 AND course_id=$2`,
      [req.user.id, course_id]
    );
    if (existing?.status === 'approved') return res.status(409).json({ error: 'Already enrolled.' });
    if (existing?.status === 'pending')  return res.status(409).json({ error: 'Enrollment already pending.' });

    let card_last4 = demo_card_last4, card_brand = demo_card_brand;
    let stripe_pi_id = payment_intent_id || null;

    if (!DEMO_MODE) {
      const pi = await stripe.paymentIntents.retrieve(payment_intent_id);
      if (pi.status !== 'succeeded') {
        return res.status(400).json({ error: `Payment not completed. Status: ${pi.status}` });
      }
      if (pi.latest_charge) {
        const charge = await stripe.charges.retrieve(pi.latest_charge);
        card_last4 = charge.payment_method_details?.card?.last4 || '****';
        card_brand = charge.payment_method_details?.card?.brand || 'card';
      }
    }

    const now = Math.floor(Date.now() / 1000);
    const enrollmentId = await db.transaction(async (tx) => {
      const paymentId = uuidv4();
      await tx.run(`
        INSERT INTO payments (id, user_id, course_id, amount, currency, stripe_payment_intent_id,
          status, card_last4, card_brand, paid_at, created_at)
        VALUES ($1,$2,$3,$4,$5,$6,'succeeded',$7,$8,$9,$9)
      `, [paymentId, req.user.id, course_id, course.price, course.currency,
          stripe_pi_id, card_last4, card_brand, now]);

      if (existing) {
        await tx.run(
          `UPDATE enrollments SET payment_id=$1, payment_status='paid', status='pending' WHERE id=$2`,
          [paymentId, existing.id]
        );
        return existing.id;
      } else {
        const eid = uuidv4();
        await tx.run(`
          INSERT INTO enrollments (id, user_id, course_id, status, payment_status, payment_id, requested_at)
          VALUES ($1,$2,$3,'pending','paid',$4,$5)
        `, [eid, req.user.id, course_id, paymentId, now]);
        return eid;
      }
    });

    res.status(201).json({ message: 'Payment confirmed. Waiting for admin approval.', enrollment_id: enrollmentId });
  } catch (e) { next(e); }
});

// ── GET /api/payments/my-payments ────────────────────────────
router.get('/my-payments', authenticateToken, async (req, res, next) => {
  try {
    const payments = await db.all(`
      SELECT p.id, p.amount, p.currency, p.status, p.card_last4, p.card_brand, p.paid_at, p.created_at,
             c.title as course_title
      FROM payments p
      JOIN courses c ON c.id = p.course_id
      WHERE p.user_id = $1
      ORDER BY p.created_at DESC
    `, [req.user.id]);
    res.json({ payments });
  } catch (e) { next(e); }
});

// ── GET /api/payments (admin) ─────────────────────────────────
router.get('/', requireAdmin, async (req, res, next) => {
  try {
    const payments = await db.all(`
      SELECT p.*, u.name as user_name, u.email as user_email, c.title as course_title
      FROM payments p
      JOIN users u   ON u.id = p.user_id
      JOIN courses c ON c.id = p.course_id
      ORDER BY p.created_at DESC
      LIMIT 200
    `);
    res.json({ payments });
  } catch (e) { next(e); }
});

// ── POST /api/payments/stripe-webhook ─────────────────────────
router.post('/stripe-webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  if (DEMO_MODE) return res.sendStatus(200);
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, req.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }
  if (event.type === 'payment_intent.succeeded') {
    const pi = event.data.object;
    await db.run(
      `UPDATE payments SET status='succeeded', paid_at=$1 WHERE stripe_payment_intent_id=$2`,
      [Math.floor(Date.now() / 1000), pi.id]
    );
  }
  res.sendStatus(200);
});

module.exports = router;
