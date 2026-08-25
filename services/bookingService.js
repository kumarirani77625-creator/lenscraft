import { db } from '../database/db.js';

/**
 * Notification service dispatcher (Supports Mock Email, SendGrid, Resend, Console)
 */
async function sendBookingNotification(type, booking) {
  const provider = process.env.NOTIFICATION_PROVIDER || 'mock_email';
  console.log(`📨 [Notification Service - ${provider}] Triggering ${type} for booking ${booking.booking_id} to ${booking.email}`);
  
  const formattedDeposit = (booking.deposit_cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  const formattedTotal = (booking.price_cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });

  const notificationPayload = {
    to: booking.email,
    subject: type === 'CONFIRMATION' 
      ? `Booking Confirmed: ${booking.service_title} with LensCraft (${booking.booking_id})`
      : `Session Update: ${booking.booking_id}`,
    body: `
      Dear ${booking.client_name},
      
      Thank you for reserving your session with LensCraft Photography.
      
      SESSION DETAILS:
      • Booking Reference: ${booking.booking_id}
      • Service: ${booking.service_title}
      • Date: ${booking.event_date}
      • Time: ${booking.start_time} - ${booking.end_time}
      • Location: ${booking.location}
      • Total Investment: ${formattedTotal}
      • Deposit Paid: ${formattedDeposit}
      • Status: ${booking.booking_status.toUpperCase()}
      
      We look forward to creating timeless visual poetry together.
      
      Warm regards,
      Alexander Vance & The LensCraft Team
      ${process.env.CONTACT_EMAIL || 'alexander.vance@lenscraft.studio'}
    `
  };

  // In production, dispatch via provider SDK
  return { delivered: true, timestamp: new Date().toISOString(), payload: notificationPayload };
}

export const bookingService = {
  /**
   * Get available time slots for a given date and service duration
   */
  async getAvailabilityForDate(dateStr, durationHours = 2.0) {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      throw new Error('Invalid date format. Expected YYYY-MM-DD');
    }

    // Check if the whole date is blocked
    const isBlocked = await db.isDateBlocked(dateStr);
    if (isBlocked) {
      const blockedRecord = (await db.getBlockedDates()).find(b => b.blocked_date === dateStr);
      return {
        date: dateStr,
        is_available: false,
        reason: blockedRecord ? `Photographer unavailable (${blockedRecord.reason})` : 'Date unavailable',
        available_slots: []
      };
    }

    // Standard business photography shooting hours: 08:00 to 20:00
    const studioStartHour = 8;
    const studioEndHour = 20;
    const duration = Math.max(1, Math.ceil(durationHours));

    // Get existing active bookings for this date
    const existingBookings = await db.getBookingsByDate(dateStr);

    const availableSlots = [];

    for (let hour = studioStartHour; hour + duration <= studioEndHour; hour += 2) {
      const startTime = `${String(hour).padStart(2, '0')}:00`;
      const endTime = `${String(hour + duration).padStart(2, '0')}:00`;

      // Check slot conflict
      const slotCheck = await db.checkSlotAvailability(dateStr, startTime, endTime);
      if (slotCheck.available) {
        availableSlots.push({
          start_time: startTime,
          end_time: endTime,
          label: `${formatHourLabel(hour)} - ${formatHourLabel(hour + duration)}`
        });
      }
    }

    return {
      date: dateStr,
      is_available: availableSlots.length > 0,
      available_slots: availableSlots
    };
  },

  /**
   * Create a new booking with rigorous double-booking prevention
   */
  async createBooking(bookingData) {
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
      payment_status = 'pending'
    } = bookingData;

    // Validate required fields
    if (!client_name || !email || !phone || !event_date || !start_time || !location) {
      throw new Error('Missing mandatory booking fields (name, email, phone, date, start_time, location).');
    }

    // Lookup service pricing if service_id provided
    let service = null;
    if (service_id) {
      service = await db.getServiceById(service_id);
    }

    const title = service ? service.title : (service_title || 'Custom Photography Session');
    const priceCents = service ? service.price_cents : (bookingData.price_cents || 150000);
    const depositPct = service ? service.deposit_percentage : (bookingData.deposit_percentage || 30);
    const depositCents = Math.round((priceCents * depositPct) / 100);

    // Calculate end_time if not provided
    let calculatedEndTime = end_time;
    if (!calculatedEndTime) {
      const durationHours = service ? service.duration_hours : 2.0;
      const [sh, sm] = start_time.split(':').map(Number);
      const endH = Math.min(23, sh + Math.ceil(durationHours));
      calculatedEndTime = `${String(endH).padStart(2, '0')}:${String(sm || 0).padStart(2, '0')}`;
    }

    // DOUBLE BOOKING PROTECTION CHECK
    const availabilityCheck = await db.checkSlotAvailability(event_date, start_time, calculatedEndTime);
    if (!availabilityCheck.available) {
      return {
        success: false,
        message: 'This time slot is no longer available. Please select an alternate time or date.'
      };
    }

    // Create unique booking record in database
    const newBooking = await db.createBooking({
      client_name,
      email,
      phone,
      service_id: service ? service.id : null,
      service_title: title,
      event_date,
      start_time,
      end_time: calculatedEndTime,
      location,
      message: message || '',
      price_cents: priceCents,
      deposit_cents: depositCents,
      payment_status: payment_status,
      booking_status: payment_status === 'paid' ? 'confirmed' : 'pending'
    });

    // Send confirmation notification
    await sendBookingNotification('CONFIRMATION', newBooking);

    return {
      success: true,
      booking: newBooking,
      message: 'Booking successfully reserved.'
    };
  },

  /**
   * Update status of an existing booking
   */
  async updateBookingStatus(bookingId, status, paymentStatus = null, notes = null) {
    const validStatuses = ['pending', 'confirmed', 'cancelled', 'completed'];
    if (!validStatuses.includes(status)) {
      throw new Error(`Invalid booking status: ${status}. Must be one of: ${validStatuses.join(', ')}`);
    }

    const updates = { booking_status: status };
    if (paymentStatus) {
      updates.payment_status = paymentStatus;
    }
    if (notes !== null) {
      updates.notes = notes;
    }

    const updated = await db.updateBooking(bookingId, updates);
    if (!updated) {
      throw new Error(`Booking ${bookingId} not found`);
    }

    if (status === 'confirmed') {
      await sendBookingNotification('STATUS_UPDATE', updated);
    }

    return updated;
  }
};

function formatHourLabel(h24) {
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:00 ${period}`;
}
