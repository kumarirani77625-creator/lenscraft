import express from 'express';
import { bookingService } from '../services/bookingService.js';
import { paymentService } from '../services/paymentService.js';
import { db } from '../database/db.js';
import { authenticateAdmin } from '../middleware/auth.js';

const router = express.Router();

/**
 * POST /api/bookings
 * Create real booking with Double-Booking Protection
 */
router.post('/bookings', async (req, res) => {
  try {
    const {
      service_id,
      service_title,
      event_date,
      start_time,
      end_time,
      client_name,
      email,
      phone,
      location,
      message,
      payment_status
    } = req.body;

    // Validate inputs
    if (!client_name || !email || !phone || !event_date || !start_time || !location) {
      return res.status(400).json({
        success: false,
        message: 'Please complete all required fields: full name, email, phone, date, time slot, and location.'
      });
    }

    const result = await bookingService.createBooking({
      service_id,
      service_title,
      event_date,
      start_time,
      end_time,
      client_name,
      email,
      phone,
      location,
      message,
      payment_status: payment_status || 'pending'
    });

    if (!result.success) {
      return res.status(409).json(result);
    }

    // Generate initial payment intent/session for client deposit
    const paymentSession = await paymentService.createPaymentSession(result.booking);

    res.status(201).json({
      success: true,
      message: 'Booking reserved successfully.',
      booking: result.booking,
      payment_session: paymentSession
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({
      success: false,
      message: err.message || 'An error occurred while creating your booking.'
    });
  }
});

/**
 * GET /api/bookings/:bookingId
 * Lookup booking by ID
 */
router.get('/bookings/:bookingId', async (req, res) => {
  try {
    const booking = await db.getBookingByBookingId(req.params.bookingId);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking reference not found.' });
    }

    res.json({ success: true, booking });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/inquiries
 * Submit general contact inquiry
 */
router.post('/inquiries', async (req, res) => {
  try {
    const { name, email, phone, preferred_service, estimated_date, message } = req.body;
    if (!name || !email || !message) {
      return res.status(400).json({ success: false, message: 'Name, email, and message are required.' });
    }

    const inquiry = await db.createInquiry({
      name,
      email,
      phone,
      preferred_service,
      estimated_date,
      message
    });

    res.status(201).json({
      success: true,
      message: 'Thank you for reaching out. Alexander will review your inquiry and respond within 24 hours.',
      inquiry
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// -------------------------------------------------------------------
// Protected Admin Booking Management Endpoints
// -------------------------------------------------------------------

/**
 * GET /api/admin/bookings
 */
router.get('/admin/bookings', authenticateAdmin, async (req, res) => {
  try {
    const { status, payment_status } = req.query;
    const bookings = await db.getBookings({ status, payment_status });
    
    // Calculate dashboard statistics
    const allBookings = await db.getBookings({});
    const totalBookings = allBookings.length;
    const pendingBookings = allBookings.filter(b => b.booking_status === 'pending').length;
    const upcomingBookings = allBookings.filter(b => b.booking_status === 'confirmed' && new Date(b.event_date) >= new Date()).length;
    const totalRevenueCents = allBookings
      .filter(b => b.payment_status === 'paid')
      .reduce((sum, b) => sum + b.deposit_cents, 0);

    const blockedDates = await db.getBlockedDates();

    res.json({
      success: true,
      metrics: {
        total_bookings: totalBookings,
        pending_bookings: pendingBookings,
        upcoming_bookings: upcomingBookings,
        total_revenue_cents: totalRevenueCents,
        formatted_revenue: (totalRevenueCents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' }),
        blocked_dates_count: blockedDates.length
      },
      bookings
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * PATCH /api/admin/bookings/:bookingId/status
 */
router.patch('/admin/bookings/:bookingId/status', authenticateAdmin, async (req, res) => {
  try {
    const { status, payment_status, notes } = req.body;
    const updated = await bookingService.updateBookingStatus(req.params.bookingId, status, payment_status, notes);
    res.json({ success: true, booking: updated, message: `Booking status updated to ${status}.` });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/admin/bookings/:bookingId/refund
 */
router.post('/admin/bookings/:bookingId/refund', authenticateAdmin, async (req, res) => {
  try {
    const { reason } = req.body;
    const result = await paymentService.processRefund(req.params.bookingId, reason);
    res.json(result);
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

/**
 * GET /api/admin/inquiries
 */
router.get('/admin/inquiries', authenticateAdmin, async (req, res) => {
  try {
    const inquiries = await db.getInquiries();
    res.json({ success: true, inquiries });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
