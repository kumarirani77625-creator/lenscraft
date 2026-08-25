import express from 'express';
import { paymentService } from '../services/paymentService.js';
import { db } from '../database/db.js';

const router = express.Router();

/**
 * GET /api/payment/config
 */
router.get('/config', (req, res) => {
  res.json({
    success: true,
    config: paymentService.getPublicConfig()
  });
});

/**
 * POST /api/payment/create-session
 */
router.post('/create-session', async (req, res) => {
  try {
    const { booking_id } = req.body;
    if (!booking_id) {
      return res.status(400).json({ success: false, message: 'booking_id is required.' });
    }

    const booking = await db.getBookingByBookingId(booking_id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    const session = await paymentService.createPaymentSession(booking);
    res.json({ success: true, session });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/payment/process
 * Process deposit payment for booking
 */
router.post('/process', async (req, res) => {
  try {
    const { booking_id, payment_method, card_last4, payment_token } = req.body;
    if (!booking_id) {
      return res.status(400).json({ success: false, message: 'booking_id is required.' });
    }

    const result = await paymentService.processPayment({
      booking_id,
      payment_method: payment_method || 'credit_card',
      payment_token,
      card_last4: card_last4 || '4242'
    });

    res.json(result);
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/payment/webhook
 * Extensible webhook handler for Stripe, PayPal, etc.
 */
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  try {
    // In production Stripe implementation:
    // const sig = req.headers['stripe-signature'];
    // const event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
    console.log('🔔 Payment webhook received');
    res.json({ received: true });
  } catch (err) {
    res.status(400).send(`Webhook Error: ${err.message}`);
  }
});

export default router;
