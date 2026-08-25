/**
 * LensCraft Calendar Availability & Time Slot Picker Engine
 */

window.AvailabilityCalendar = class {
  constructor(options = {}) {
    this.container = options.container || document.getElementById('bookingCalendarGrid');
    this.titleEl = options.titleEl || document.getElementById('calMonthYearTitle');
    this.selectedDateDisplay = options.selectedDateDisplay || document.getElementById('selectedDateDisplay');
    this.onDateSelected = options.onDateSelected || (() => {});
    this.onSlotSelected = options.onSlotSelected || (() => {});

    const now = new Date();
    this.currentYear = now.getFullYear();
    this.currentMonth = now.getMonth() + 1; // 1-12
    this.selectedDateStr = null;
    this.selectedSlot = null;
    this.serviceDuration = 2.0;

    this.initControls();
  }

  setDuration(hours) {
    this.serviceDuration = Number(hours) || 2.0;
    if (this.selectedDateStr) {
      this.fetchTimeSlots(this.selectedDateStr);
    }
  }

  initControls() {
    const prevBtn = document.getElementById('calPrevMonthBtn');
    const nextBtn = document.getElementById('calNextMonthBtn');

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        this.currentMonth--;
        if (this.currentMonth < 1) {
          this.currentMonth = 12;
          this.currentYear--;
        }
        this.renderMonth();
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        this.currentMonth++;
        if (this.currentMonth > 12) {
          this.currentMonth = 1;
          this.currentYear++;
        }
        this.renderMonth();
      });
    }
  }

  async renderMonth() {
    if (!this.container) return;

    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];

    if (this.titleEl) {
      this.titleEl.textContent = `${monthNames[this.currentMonth - 1]} ${this.currentYear}`;
    }

    this.container.innerHTML = `<div style="grid-column: 1/-1; padding: 2rem; text-align: center; color: var(--text-muted);">Syncing studio schedule...</div>`;

    try {
      const res = await fetch(`/api/availability/month?year=${this.currentYear}&month=${this.currentMonth}`);
      const data = await res.json();

      if (!data.success) {
        this.container.innerHTML = `<div style="grid-column: 1/-1; text-align: center; color: var(--status-error);">Failed to load schedule.</div>`;
        return;
      }

      const dayHeaders = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      let html = dayHeaders.map(d => `<div class="calendar-day-header">${d}</div>`).join('');

      // Find first day offset of month (0 = Sun, 1 = Mon, etc.)
      const firstDayOffset = new Date(this.currentYear, this.currentMonth - 1, 1).getDay();

      for (let i = 0; i < firstDayOffset; i++) {
        html += `<div class="calendar-day empty"></div>`;
      }

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      data.days.forEach(dayObj => {
        const dateParts = dayObj.date.split('-');
        const cellDate = new Date(Number(dateParts[0]), Number(dateParts[1]) - 1, Number(dateParts[2]));
        cellDate.setHours(0, 0, 0, 0);

        const isPast = cellDate < today;
        let dayClasses = ['calendar-day'];
        let tooltip = '';
        let isClickable = true;

        if (isPast) {
          dayClasses.push('blocked');
          tooltip = 'Past Date';
          isClickable = false;
        } else if (dayObj.status === 'blocked') {
          dayClasses.push('blocked');
          tooltip = `Unavailable: ${dayObj.reason || 'Blocked'}`;
          isClickable = false;
        } else if (dayObj.status === 'fully_booked') {
          dayClasses.push('fully-booked');
          tooltip = 'Fully Booked';
          isClickable = false;
        } else {
          dayClasses.push('available');
          tooltip = 'Open for reservation';
        }

        if (this.selectedDateStr === dayObj.date) {
          dayClasses.push('selected');
        }

        html += `
          <div class="${dayClasses.join(' ')}" 
               data-date="${dayObj.date}" 
               data-clickable="${isClickable}" 
               title="${tooltip}">
            <span style="font-weight: 500;">${dayObj.day}</span>
            ${dayObj.status === 'partially_booked' ? '<span style="width:4px; height:4px; border-radius:50%; background:var(--accent-gold); margin-top:2px;"></span>' : ''}
          </div>
        `;
      });

      this.container.innerHTML = html;
      this.attachDayClickHandlers();

    } catch (err) {
      this.container.innerHTML = `<div style="grid-column: 1/-1; text-align: center; color: var(--status-error);">Connection error loading schedule.</div>`;
    }
  }

  attachDayClickHandlers() {
    const dayCells = this.container.querySelectorAll('.calendar-day[data-clickable="true"]');
    dayCells.forEach(cell => {
      cell.addEventListener('click', () => {
        this.container.querySelectorAll('.calendar-day').forEach(c => c.classList.remove('selected'));
        cell.classList.add('selected');
        
        this.selectedDateStr = cell.getAttribute('data-date');
        
        if (this.selectedDateDisplay) {
          const dateObj = new Date(this.selectedDateStr + 'T00:00:00');
          this.selectedDateDisplay.textContent = dateObj.toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          });
        }

        this.onDateSelected(this.selectedDateStr);
        this.fetchTimeSlots(this.selectedDateStr);
      });
    });
  }

  async fetchTimeSlots(dateStr) {
    const slotsContainer = document.getElementById('bookingTimeSlotsContainer');
    const loading = document.getElementById('timeSlotsLoading');
    if (!slotsContainer) return;

    if (loading) loading.style.display = 'block';
    slotsContainer.innerHTML = '';

    try {
      const res = await fetch(`/api/availability?date=${dateStr}&duration=${this.serviceDuration}`);
      const data = await res.json();

      if (loading) loading.style.display = 'none';

      if (!data.success) {
        slotsContainer.innerHTML = `<div style="grid-column: 1/-1; color: var(--status-error); text-align: center;">${data.message}</div>`;
        return;
      }

      if (!data.available_slots || data.available_slots.length === 0) {
        slotsContainer.innerHTML = `<div style="grid-column: 1/-1; color: var(--status-warning); text-align: center; padding: 2rem;">No open time slots remain for this date. Please choose an alternate date.</div>`;
        return;
      }

      slotsContainer.innerHTML = data.available_slots.map((slot, index) => `
        <div class="time-slot-btn ${index === 0 ? 'selected' : ''}" 
             data-start="${slot.start_time}" 
             data-end="${slot.end_time}"
             data-label="${slot.label}">
          <div style="font-weight: 600; font-size: 1.05rem;">${slot.label}</div>
          <div style="font-size: 0.75rem; color: var(--text-muted); margin-top: 0.2rem;">⏱ ${this.serviceDuration} Hour Session</div>
        </div>
      `).join('');

      // Auto select first slot
      const firstSlot = data.available_slots[0];
      this.selectedSlot = firstSlot;
      this.onSlotSelected(firstSlot);

      // Attach click handlers
      const slotBtns = slotsContainer.querySelectorAll('.time-slot-btn');
      slotBtns.forEach(btn => {
        btn.addEventListener('click', () => {
          slotBtns.forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');

          const slotObj = {
            start_time: btn.getAttribute('data-start'),
            end_time: btn.getAttribute('data-end'),
            label: btn.getAttribute('data-label')
          };
          this.selectedSlot = slotObj;
          this.onSlotSelected(slotObj);
        });
      });

    } catch (err) {
      if (loading) loading.style.display = 'none';
      slotsContainer.innerHTML = `<div style="grid-column: 1/-1; color: var(--status-error); text-align: center;">Error fetching available time windows.</div>`;
    }
  }
};
