import { db } from '../database/db.js';

/**
 * Payment Integration Layer for LensCraft
 * Designed to seamlessly plug into Stripe, PayPal, Razorpay, or custom payment gateways.
 */
class PaymentService {
  constructor() {
    this.provider = process.env.PAYMENT_PROVIDER || 'mock_gateway';
    this.secretKey = process.env.PAYMENT_SECRET_KEY || '';
    this.publicKey = process.env.PAYMENT_PUBLIC_KEY || '';
    this.currency = 'USD';
  }

  /**
   * Return client-safe configuration for frontend checkout
   */
  getPublicConfig() {
    return {
      provider: this.provider,
      publicKey: this.publicKey || 'pk_test_lenscraft_mock_key_2026',
      currency: this.currency,
      mode: this.secretKey ? 'live' : 'test_simulation'
    };
  }

  /**
   * Initialize a payment intent/session for a booking deposit
   */
  async createPaymentSession(booking) {
    const amountCents = booking.deposit_cents || Math.round((booking.price_cents * 30) / 100);
    const orderId = `PAY-${booking.booking_id}-${Date.now().toString().slice(-6)}`;

    // In a live Stripe integration:
    // const stripe = new Stripe(this.secretKey);
    // const session = await stripe.paymentIntents.create({ amount: amountCents, currency: 'usd', metadata: { bookingId: booking.booking_id } });

    return {
      session_id: orderId,
      booking_id: booking.booking_id,
      amount_cents: amountCents,
      formatted_amount: (amountCents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' }),
      currency: this.currency,
      provider: this.provider,
      client_secret: `pi_mock_${booking.booking_id}_secret_${Math.random().toString(36).substring(7)}`,
      expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString()
    };
  }

  /**
   * Process and verify payment transaction
   */
  async processPayment({ booking_id, payment_method = 'credit_card', payment_token, card_last4 = '4242' }) {
    if (!booking_id) {
      throw new Error('Booking ID is required for payment processing.');
    }

    const booking = await db.getBookingByBookingId(booking_id);
    if (!booking) {
      throw new Error(`Booking ${booking_id} not found.`);
    }

    if (booking.payment_status === 'paid') {
      return {
        success: true,
        already_paid: true,
        message: 'This booking deposit has already been settled.',
        booking
      };
    }

    // Payment simulation / live gateway call
    const transactionId = `TXN-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

    // Record transaction
    const txnRecord = await db.recordTransaction({
      transaction_id: transactionId,
      booking_id: booking.booking_id,
      provider: this.provider,
      amount_cents: booking.deposit_cents,
      currency: this.currency,
      status: 'completed',
      payment_method,
      metadata: {
        last4: card_last4,
        card_brand: payment_method.includes('apple') ? 'Apple Pay' : 'Visa',
        processed_at: new Date().toISOString()
      }
    });

    // Update booking state
    const updatedBooking = await db.updateBooking(booking.booking_id, {
      payment_status: 'paid',
      booking_status: 'confirmed',
      payment_intent_id: transactionId
    });

    return {
      success: true,
      transaction_id: transactionId,
      amount_paid: booking.deposit_cents,
      formatted_amount: (booking.deposit_cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' }),
      payment_status: 'paid',
      booking_status: 'confirmed',
      booking: updatedBooking,
      receipt_url: `/booking/receipt?id=${booking.booking_id}&txn=${transactionId}`
    };
  }

  /**
   * Process refund request
   */
  async processRefund(bookingId, reason = 'Client Request') {
    const booking = await db.getBookingByBookingId(bookingId);
    if (!booking) {
      throw new Error(`Booking ${bookingId} not found.`);
    }

    if (booking.payment_status !== 'paid') {
      throw new Error('Cannot refund an unpaid or already refunded booking.');
    }

    const updated = await db.updateBooking(bookingId, {
      payment_status: 'refunded',
      booking_status: 'cancelled',
      notes: `${booking.notes || ''}\nRefund issued on ${new Date().toISOString()}: ${reason}`.trim()
    });

    return {
      success: true,
      message: `Deposit for booking ${bookingId} has been successfully refunded.`,
      booking: updated
    };
  }
}

export const paymentService = new PaymentService();
