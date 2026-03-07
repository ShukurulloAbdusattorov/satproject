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
// Step 1: Create payment intent before charging the card
router.post('/create-intent', authenticateToken, async (req, res) => {
  const { course_id } = req.body;
  if (!course_id) return res.status(400).json({ error: 'course_id required.' });

  const course = db.prepare(`SELECT * FROM courses WHERE id=? AND is_published=1`).get(course_id);
  if (!course) return res.status(404).json({ error: 'Course not found.' });
  if (course.is_free) return res.status(400).json({ error: 'This course is free. Use join-request instead.' });

  // Check existing enrollment
  const existing = db.prepare(`SELECT id, status FROM enrollments WHERE user_id=? AND course_id=?`)
    .get(req.user.id, course_id);
  if (existing) {
    if (existing.status === 'approved') return res.status(409).json({ error: 'Already enrolled.' });
    if (existing.status === 'pending')  return res.status(409).json({ error: 'Enrollment already pending.' });
  }

  const amountCents = Math.round(course.price * 100);

  if (DEMO_MODE) {
    // Demo mode — no real Stripe, just return a fake client secret
    return res.json({
      demo_mode: true,
      amount: course.price,
      currency: course.currency,
      course_title: course.title,
    });
  }

  try {
    const paymentIntent = await stripe.paymentIntents.create({
      amount: amountCents,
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
  } catch (err) {
    console.error('Stripe error:', err.message);
    res.status(502).json({ error: 'Payment service error. Please try again.' });
  }
});

// ── POST /api/payments/confirm ────────────────────────────────
// Step 2: Called after Stripe card payment succeeds on the frontend
router.post('/confirm', authenticateToken, async (req, res) => {
  const { course_id, payment_intent_id, demo_card_last4 = '****', demo_card_brand = 'card' } = req.body;
  if (!course_id) return res.status(400).json({ error: 'course_id required.' });

  const course = db.prepare(`SELECT * FROM courses WHERE id=? AND is_published=1`).get(course_id);
  if (!course) return res.status(404).json({ error: 'Course not found.' });

  // Block duplicate paid enrollments
  const existing = db.prepare(`SELECT id, status FROM enrollments WHERE user_id=? AND course_id=?`)
    .get(req.user.id, course_id);
  if (existing && existing.status === 'approved') return res.status(409).json({ error: 'Already enrolled.' });
  if (existing && existing.status === 'pending')  return res.status(409).json({ error: 'Enrollment already pending.' });

  let card_last4 = demo_card_last4;
  let card_brand = demo_card_brand;
  let stripe_pi_id = payment_intent_id || null;
  let payStatus = 'succeeded';

  if (!DEMO_MODE) {
    try {
      const pi = await stripe.paymentIntents.retrieve(payment_intent_id);
      if (pi.status !== 'succeeded') {
        return res.status(400).json({ error: `Payment not completed. Status: ${pi.status}` });
      }
      if (pi.latest_charge) {
        const charge = await stripe.charges.retrieve(pi.latest_charge);
        card_last4 = charge.payment_method_details?.card?.last4 || '****';
        card_brand = charge.payment_method_details?.card?.brand || 'card';
      }
    } catch (err) {
      return res.status(502).json({ error: 'Could not verify payment with Stripe.' });
    }
  }

  // Record payment and enrollment in one transaction
  const doTransaction = db.transaction(() => {
    const paymentId = uuidv4();
    db.prepare(`
      INSERT INTO payments (id, user_id, course_id, amount, currency, stripe_payment_intent_id,
        status, card_last4, card_brand, paid_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, unixepoch())
    `).run(paymentId, req.user.id, course_id, course.price, course.currency,
           stripe_pi_id, payStatus, card_last4, card_brand);

    if (existing) {
      db.prepare(`UPDATE enrollments SET payment_id=?, payment_status='paid', status='pending' WHERE id=?`)
        .run(paymentId, existing.id);
      return existing.id;
    } else {
      const enrollmentId = uuidv4();
      db.prepare(`
        INSERT INTO enrollments (id, user_id, course_id, status, payment_status, payment_id)
        VALUES (?, ?, ?, 'pending', 'paid', ?)
      `).run(enrollmentId, req.user.id, course_id, paymentId);
      return enrollmentId;
    }
  });

  const enrollmentId = doTransaction();
  res.status(201).json({ message: 'Payment confirmed. Waiting for admin approval.', enrollment_id: enrollmentId });
});

// ── GET /api/payments/my-payments ────────────────────────────
router.get('/my-payments', authenticateToken, (req, res) => {
  const payments = db.prepare(`
    SELECT p.id, p.amount, p.currency, p.status, p.card_last4, p.card_brand, p.paid_at, p.created_at,
           c.title as course_title
    FROM payments p
    JOIN courses c ON c.id = p.course_id
    WHERE p.user_id = ?
    ORDER BY p.created_at DESC
  `).all(req.user.id);
  res.json({ payments });
});

// ── GET /api/payments (admin only) ───────────────────────────
router.get('/', requireAdmin, (req, res) => {
  const payments = db.prepare(`
    SELECT p.*, u.name as user_name, u.email as user_email, c.title as course_title
    FROM payments p
    JOIN users u   ON u.id = p.user_id
    JOIN courses c ON c.id = p.course_id
    ORDER BY p.created_at DESC
    LIMIT 200
  `).all();
  res.json({ payments });
});

// ── POST /api/payments/stripe-webhook ────────────────────────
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
    db.prepare(`UPDATE payments SET status='succeeded', paid_at=unixepoch() WHERE stripe_payment_intent_id=?`).run(pi.id);
  }

  res.sendStatus(200);
});

module.exports = router;
