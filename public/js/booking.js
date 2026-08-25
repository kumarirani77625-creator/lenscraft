/**
 * LensCraft 7-Step Booking Wizard Controller
 */

const BookingState = {
  currentStep: 1,
  selectedService: null,
  selectedDate: null,
  selectedSlot: null,
  clientDetails: {
    name: '',
    email: '',
    phone: '',
    location: '',
    message: ''
  },
  confirmedBooking: null
};

let availabilityCal = null;
let allServices = [];

document.addEventListener('DOMContentLoaded', () => {
  initBookingWizard();
  loadServices();
});

async function loadServices() {
  const container = document.getElementById('bookingServicesOptions');
  try {
    const res = await fetch('/api/portfolio/services');
    const data = await res.json();

    if (data.success && data.services) {
      allServices = data.services;
      renderServiceOptions();

      // Check query param for pre-selected service
      const urlParams = new URLSearchParams(window.location.search);
      const preSelectedId = urlParams.get('service_id');
      if (preSelectedId) {
        const found = allServices.find(s => String(s.id) === String(preSelectedId));
        if (found) {
          selectService(found);
        }
      }
    }
  } catch (err) {
    container.innerHTML = `<div style="color: var(--status-error); text-align: center; grid-column: 1/-1;">Failed to load services.</div>`;
  }
}

function renderServiceOptions() {
  const container = document.getElementById('bookingServicesOptions');
  if (!container) return;

  container.innerHTML = allServices.map((srv, idx) => `
    <div class="service-option-card ${idx === 0 && !BookingState.selectedService ? 'selected' : ''}" 
         data-id="${srv.id}" 
         id="srvCard_${srv.id}">
      <span class="badge badge-info" style="font-size: 0.7rem;">${srv.category}</span>
      <h4 style="font-family: var(--font-serif); font-size: 1.2rem; margin-top: 0.5rem;">${srv.title}</h4>
      <div class="service-option-price">${window.formatCents(srv.price_cents)}</div>
      <p style="font-size: 0.85rem; color: var(--text-secondary); line-height: 1.4;">${srv.description}</p>
      <div style="font-size: 0.8rem; color: var(--text-muted); margin: 0.5rem 0;">⏱ Session: ${srv.duration_hours} Hours</div>
      <ul class="service-deliverables-list">
        ${(srv.deliverables || []).map(d => `<li>✓ ${d}</li>`).join('')}
      </ul>
    </div>
  `).join('');

  if (!BookingState.selectedService && allServices.length > 0) {
    selectService(allServices[0]);
  }

  // Attach card click handlers
  allServices.forEach(srv => {
    const card = document.getElementById(`srvCard_${srv.id}`);
    if (card) {
      card.addEventListener('click', () => {
        selectService(srv);
      });
    }
  });
}

function selectService(srv) {
  BookingState.selectedService = srv;
  document.querySelectorAll('.service-option-card').forEach(c => c.classList.remove('selected'));
  const card = document.getElementById(`srvCard_${srv.id}`);
  if (card) card.classList.add('selected');

  if (availabilityCal) {
    availabilityCal.setDuration(srv.duration_hours);
  }
}

function initBookingWizard() {
  // Initialize availability calendar
  availabilityCal = new window.AvailabilityCalendar({
    onDateSelected: (dateStr) => {
      BookingState.selectedDate = dateStr;
    },
    onSlotSelected: (slotObj) => {
      BookingState.selectedSlot = slotObj;
    }
  });
  availabilityCal.renderMonth();

  // Navigation Buttons
  document.getElementById('btnNextToDate').addEventListener('click', () => {
    if (!BookingState.selectedService) {
      window.showToast('Please select a photography service package.', 'warning');
      return;
    }
    goToStep(2);
  });

  document.getElementById('btnBackToService').addEventListener('click', () => goToStep(1));

  document.getElementById('btnNextToTime').addEventListener('click', () => {
    if (!BookingState.selectedDate) {
      window.showToast('Please select an available date from the calendar.', 'warning');
      return;
    }
    goToStep(3);
  });

  document.getElementById('btnBackToDate').addEventListener('click', () => goToStep(2));

  document.getElementById('btnNextToClient').addEventListener('click', () => {
    if (!BookingState.selectedSlot) {
      window.showToast('Please select an available time window.', 'warning');
      return;
    }
    goToStep(4);
  });

  document.getElementById('btnBackToTime').addEventListener('click', () => goToStep(3));

  document.getElementById('btnNextToReview').addEventListener('click', () => {
    const name = document.getElementById('clientFullName').value.trim();
    const email = document.getElementById('clientEmail').value.trim();
    const phone = document.getElementById('clientPhone').value.trim();
    const location = document.getElementById('eventLocation').value.trim();
    const message = document.getElementById('clientMessage').value.trim();

    if (!name || !email || !phone || !location) {
      window.showToast('Please fill out all required client details.', 'warning');
      return;
    }

    BookingState.clientDetails = { name, email, phone, location, message };
    populateReviewStep();
    goToStep(5);
  });

  document.getElementById('btnBackToClient').addEventListener('click', () => goToStep(4));

  document.getElementById('btnNextToPayment').addEventListener('click', () => {
    populatePaymentStep();
    goToStep(6);
  });

  document.getElementById('btnBackToReview').addEventListener('click', () => goToStep(5));

  // Payment Execution & Booking Submission
  document.getElementById('btnSubmitPayment').addEventListener('click', async () => {
    await executeBookingAndPayment();
  });

  // Calendar Export Button (.ics)
  const icsBtn = document.getElementById('btnDownloadIcs');
  if (icsBtn) {
    icsBtn.addEventListener('click', downloadIcsFile);
  }
}

function goToStep(stepNumber) {
  BookingState.currentStep = stepNumber;

  // Update step contents visibility
  for (let i = 1; i <= 7; i++) {
    const content = document.getElementById(`step${i}Content`);
    const node = document.getElementById(`nodeStep${i}`);
    if (content) {
      content.classList.toggle('active', i === stepNumber);
    }
    if (node) {
      if (i < stepNumber) {
        node.className = 'wizard-step-node completed';
      } else if (i === stepNumber) {
        node.className = 'wizard-step-node active';
      } else {
        node.className = 'wizard-step-node';
      }
    }
  }

  // Update progress bar
  const pct = ((stepNumber - 1) / 6) * 100;
  const bar = document.getElementById('wizardProgressBar');
  if (bar) bar.style.width = `${pct}%`;

  // Scroll to top of wizard smoothly
  const wizard = document.getElementById('bookingWizard');
  if (wizard) {
    wizard.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function populateReviewStep() {
  const srv = BookingState.selectedService;
  const depositCents = Math.round(srv.price_cents * (srv.deposit_percentage || 30) / 100);

  document.getElementById('revServiceTitle').textContent = `${srv.title} (${srv.duration_hours} Hours)`;
  document.getElementById('revEventDate').textContent = BookingState.selectedDate;
  document.getElementById('revTimeWindow').textContent = BookingState.selectedSlot.label;
  document.getElementById('revLocation').textContent = BookingState.clientDetails.location;
  document.getElementById('revClientName').textContent = BookingState.clientDetails.name;
  document.getElementById('revClientContact').textContent = `${BookingState.clientDetails.email} • ${BookingState.clientDetails.phone}`;
  document.getElementById('revTotalPrice').textContent = window.formatCents(srv.price_cents);
  document.getElementById('revDepositPrice').textContent = window.formatCents(depositCents);
}

function populatePaymentStep() {
  const srv = BookingState.selectedService;
  const depositCents = Math.round(srv.price_cents * (srv.deposit_percentage || 30) / 100);
  document.getElementById('payDepositDisplay').textContent = `${window.formatCents(depositCents)} USD`;
}

async function executeBookingAndPayment() {
  const submitBtn = document.getElementById('btnSubmitPayment');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Securing Schedule & Processing Deposit...';

  try {
    // 1. Create booking reservation on backend (enforcing double-booking check)
    const payload = {
      service_id: BookingState.selectedService.id,
      service_title: BookingState.selectedService.title,
      event_date: BookingState.selectedDate,
      start_time: BookingState.selectedSlot.start_time,
      end_time: BookingState.selectedSlot.end_time,
      client_name: BookingState.clientDetails.name,
      email: BookingState.clientDetails.email,
      phone: BookingState.clientDetails.phone,
      location: BookingState.clientDetails.location,
      message: BookingState.clientDetails.message
    };

    const bookingRes = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const bookingData = await bookingRes.json();

    if (!bookingData.success) {
      window.showToast(bookingData.message || 'Double booking protection: Date/slot is no longer available.', 'error');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Authorize Deposit & Confirm Reservation';
      // Return to Date/Time step
      goToStep(2);
      availabilityCal.renderMonth();
      return;
    }

    const createdBooking = bookingData.booking;

    // 2. Process deposit payment through payment layer
    const paymentRes = await fetch('/api/payment/process', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        booking_id: createdBooking.booking_id,
        payment_method: 'credit_card',
        card_last4: '4242',
        payment_token: 'tok_mock_' + Date.now()
      })
    });

    const paymentData = await paymentRes.json();

    if (paymentData.success) {
      BookingState.confirmedBooking = paymentData.booking;
      populateConfirmationStep(paymentData.booking);
      window.showToast('Reservation confirmed and deposit settled!', 'success');
      goToStep(7);
    } else {
      window.showToast('Payment processing was declined. Please check details.', 'error');
    }

  } catch (err) {
    window.showToast('A network error occurred while processing your booking.', 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Authorize Deposit & Confirm Reservation';
  }
}

function populateConfirmationStep(b) {
  document.getElementById('confBookingId').textContent = b.booking_id;
  document.getElementById('confService').textContent = b.service_title;
  document.getElementById('confDateTime').textContent = `${b.event_date} (${b.start_time} - ${b.end_time})`;
  document.getElementById('confLocation').textContent = b.location;
  document.getElementById('confDeposit').textContent = `${window.formatCents(b.deposit_cents)} (Paid & Verified)`;
}

function downloadIcsFile() {
  const b = BookingState.confirmedBooking;
  if (!b) return;

  const dateFormatted = b.event_date.replace(/-/g, '');
  const startTimeFormatted = b.start_time.replace(/:/g, '') + '00';
  const endTimeFormatted = b.end_time.replace(/:/g, '') + '00';

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//LensCraft Photography//Booking Calendar//EN',
    'BEGIN:VEVENT',
    `UID:${b.booking_id}@lenscraft.studio`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`,
    `DTSTART:${dateFormatted}T${startTimeFormatted}`,
    `DTEND:${dateFormatted}T${endTimeFormatted}`,
    `SUMMARY:LensCraft Shoot: ${b.service_title}`,
    `DESCRIPTION:Photography session with Alexander Vance for ${b.client_name}. Booking ID: ${b.booking_id}`,
    `LOCATION:${b.location}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const link = document.createElement('a');
  link.href = window.URL.createObjectURL(blob);
  link.setAttribute('download', `LensCraft_Session_${b.booking_id}.ics`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
