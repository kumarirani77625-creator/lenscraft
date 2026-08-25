import express from 'express';
import { bookingService } from '../services/bookingService.js';
import { db } from '../database/db.js';
import { authenticateAdmin } from '../middleware/auth.js';

const router = express.Router();

/**
 * GET /api/availability?date=YYYY-MM-DD&duration=2
 * Returns available time slots for specific date
 */
router.get('/availability', async (req, res) => {
  try {
    const { date, duration } = req.query;
    if (!date) {
      return res.status(400).json({
        success: false,
        message: 'Query parameter "date" (YYYY-MM-DD) is required.'
      });
    }

    const durationHours = duration ? Number(duration) : 2.0;
    const availability = await bookingService.getAvailabilityForDate(date, durationHours);

    res.json({
      success: true,
      ...availability
    });
  } catch (err) {
    res.status(400).json({
      success: false,
      message: err.message
    });
  }
});

/**
 * GET /api/availability/month?year=2026&month=9
 * Returns day-by-day availability status for an entire month
 */
router.get('/availability/month', async (req, res) => {
  try {
    const now = new Date();
    const year = Number(req.query.year) || now.getFullYear();
    const month = Number(req.query.month) || (now.getMonth() + 1);

    const daysInMonth = new Date(year, month, 0).getDate();
    const blockedDatesList = await db.getBlockedDates();
    const allBookings = await db.getBookings({});

    const calendarDays = [];

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const blockedRecord = blockedDatesList.find(b => b.blocked_date === dateStr);
      const bookingsOnDate = allBookings.filter(b => b.event_date === dateStr && b.booking_status !== 'cancelled');

      let status = 'available';
      let reason = null;

      if (blockedRecord) {
        status = 'blocked';
        reason = blockedRecord.reason;
      } else if (bookingsOnDate.length >= 3) {
        status = 'fully_booked';
        reason = 'Fully Booked';
      } else if (bookingsOnDate.length > 0) {
        status = 'partially_booked';
        reason = `${bookingsOnDate.length} session(s) scheduled`;
      }

      calendarDays.push({
        date: dateStr,
        day,
        status,
        reason,
        bookings_count: bookingsOnDate.length
      });
    }

    res.json({
      success: true,
      year,
      month,
      days: calendarDays
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// -------------------------------------------------------------------
// Protected Admin Date Blocking & Availability Management Endpoints
// -------------------------------------------------------------------

/**
 * GET /api/admin/blocked-dates
 */
router.get('/admin/blocked-dates', authenticateAdmin, async (req, res) => {
  try {
    const blockedDates = await db.getBlockedDates();
    res.json({ success: true, blocked_dates: blockedDates });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/admin/block-date
 * Photographer blocks dates (Vacation, Personal Event, Fully Booked, Travel)
 */
router.post('/admin/block-date', authenticateAdmin, async (req, res) => {
  try {
    const { blocked_date, reason, notes } = req.body;
    if (!blocked_date) {
      return res.status(400).json({ success: false, message: 'blocked_date (YYYY-MM-DD) is required.' });
    }

    const blocked = await db.blockDate(blocked_date, reason || 'Unavailable', notes || '');
    res.status(201).json({
      success: true,
      message: `Date ${blocked_date} successfully marked as blocked (${blocked.reason}).`,
      blocked
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * DELETE /api/admin/block-date/:idOrDate
 */
router.delete('/admin/block-date/:idOrDate', authenticateAdmin, async (req, res) => {
  try {
    const unblocked = await db.unblockDate(req.params.idOrDate);
    if (!unblocked) {
      return res.status(404).json({ success: false, message: 'Blocked date record not found.' });
    }
    res.json({ success: true, message: 'Date availability restored.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
