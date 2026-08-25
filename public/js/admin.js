/**
 * LensCraft Admin Studio Portal Controller
 */

let adminToken = localStorage.getItem('lenscraft_admin_token');
let allAdminBookings = [];
let allAdminGalleries = [];
let allAdminServices = [];

document.addEventListener('DOMContentLoaded', () => {
  initAuthFlow();
  initTabNavigation();
  initDateBlockForm();
  initGalleryModal();
});

// -------------------------------------------------------------------
// Authentication
// -------------------------------------------------------------------

function initAuthFlow() {
  const loginForm = document.getElementById('adminLoginForm');
  const logoutBtn = document.getElementById('btnAdminLogout');

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('loginEmail').value.trim();
      const password = document.getElementById('loginPassword').value.trim();
      const submitBtn = document.getElementById('btnLoginSubmit');

      submitBtn.disabled = true;
      submitBtn.textContent = 'Verifying Credentials...';

      try {
        const res = await fetch('/api/admin/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password })
        });

        const data = await res.json();
        if (data.success) {
          adminToken = data.token;
          localStorage.setItem('lenscraft_admin_token', adminToken);
          window.showToast('Welcome back, Alexander.', 'success');
          showDashboardView();
        } else {
          window.showToast(data.message || 'Invalid credentials.', 'error');
        }
      } catch (err) {
        window.showToast('Authentication network error.', 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Authenticate & Enter Studio Portal';
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      localStorage.removeItem('lenscraft_admin_token');
      adminToken = null;
      window.showToast('Logged out of Studio Portal.', 'info');
      showLoginView();
    });
  }

  // Check existing token
  if (adminToken) {
    verifyTokenAndLoad();
  } else {
    showLoginView();
  }
}

async function verifyTokenAndLoad() {
  try {
    const res = await fetch('/api/admin/auth/me', {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    const data = await res.json();

    if (data.success) {
      showDashboardView();
    } else {
      localStorage.removeItem('lenscraft_admin_token');
      showLoginView();
    }
  } catch (err) {
    showLoginView();
  }
}

function showLoginView() {
  document.getElementById('adminLoginSection').style.display = 'flex';
  document.getElementById('adminDashboardLayout').style.display = 'none';
}

function showDashboardView() {
  document.getElementById('adminLoginSection').style.display = 'none';
  document.getElementById('adminDashboardLayout').style.display = 'flex';
  loadOverviewData();
  loadBookingsData();
  loadBlockedDatesData();
  loadGalleriesData();
  loadServicesData();
  loadInquiriesData();
}

// -------------------------------------------------------------------
// Tab Navigation
// -------------------------------------------------------------------

function initTabNavigation() {
  const navItems = document.querySelectorAll('.admin-nav-item');
  navItems.forEach(item => {
    item.addEventListener('click', () => {
      navItems.forEach(n => n.classList.remove('active'));
      item.classList.add('active');

      const tabName = item.getAttribute('data-tab');
      document.querySelectorAll('.admin-view-panel').forEach(panel => panel.classList.remove('active'));

      const targetPanel = document.getElementById(`tabPanel${tabName.charAt(0).toUpperCase() + tabName.slice(1)}`);
      if (targetPanel) {
        targetPanel.classList.add('active');
      }
    });
  });

  const refreshBtn = document.getElementById('btnRefreshOverview');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => {
      loadOverviewData();
      window.showToast('Data refreshed.', 'info');
    });
  }
}

// -------------------------------------------------------------------
// TAB 1: Overview & Metrics
// -------------------------------------------------------------------

async function loadOverviewData() {
  try {
    const res = await fetch('/api/admin/bookings', {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    const data = await res.json();

    if (data.success) {
      document.getElementById('metricTotalBookings').textContent = data.metrics.total_bookings;
      document.getElementById('metricUpcomingBookings').textContent = data.metrics.upcoming_bookings;
      document.getElementById('metricPendingBookings').textContent = data.metrics.pending_bookings;
      document.getElementById('metricTotalRevenue').textContent = data.metrics.formatted_revenue;

      allAdminBookings = data.bookings;
      renderRecentBookingsTable(data.bookings.slice(0, 5));
    }
  } catch (err) {
    console.error('Error loading overview:', err);
  }
}

function renderRecentBookingsTable(bookings) {
  const tbody = document.getElementById('recentBookingsTbody');
  if (!tbody) return;

  if (bookings.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted);">No bookings recorded yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = bookings.map(b => `
    <tr>
      <td><strong style="color: var(--accent-gold); font-family: monospace;">${b.booking_id}</strong></td>
      <td><strong>${b.client_name}</strong><br><span style="font-size: 0.75rem; color: var(--text-muted);">${b.email}</span></td>
      <td>${b.service_title}</td>
      <td>${b.event_date}<br><span style="font-size: 0.75rem; color: var(--text-muted);">${b.start_time} - ${b.end_time}</span></td>
      <td>${b.location}</td>
      <td>${window.formatCents(b.deposit_cents)}<br><span class="badge ${b.payment_status === 'paid' ? 'badge-success' : 'badge-warning'}">${b.payment_status}</span></td>
      <td><span class="badge ${b.booking_status === 'confirmed' ? 'badge-success' : (b.booking_status === 'pending' ? 'badge-warning' : 'badge-error')}">${b.booking_status}</span></td>
    </tr>
  `).join('');
}

// -------------------------------------------------------------------
// TAB 2: Bookings Management
// -------------------------------------------------------------------

async function loadBookingsData() {
  const tbody = document.getElementById('fullBookingsTbody');
  try {
    const res = await fetch('/api/admin/bookings', {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    const data = await res.json();

    if (data.success) {
      allAdminBookings = data.bookings;
      renderFullBookingsTable(allAdminBookings);
    }
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="8" style="color: var(--status-error); text-align: center;">Error loading bookings.</td></tr>`;
  }
}

function renderFullBookingsTable(bookings) {
  const tbody = document.getElementById('fullBookingsTbody');
  if (!tbody) return;

  if (bookings.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--text-muted); padding: 2rem;">No bookings found.</td></tr>`;
    return;
  }

  tbody.innerHTML = bookings.map(b => `
    <tr>
      <td><strong style="color: var(--accent-gold); font-family: monospace;">${b.booking_id}</strong></td>
      <td>
        <strong>${b.client_name}</strong><br>
        <span style="font-size: 0.78rem; color: var(--text-muted);">✉ ${b.email}</span><br>
        <span style="font-size: 0.78rem; color: var(--text-muted);">📞 ${b.phone}</span>
      </td>
      <td>${b.service_title}</td>
      <td>
        <strong>${b.event_date}</strong><br>
        <span style="font-size: 0.75rem; color: var(--text-muted);">${b.start_time} - ${b.end_time}</span>
      </td>
      <td>${b.location}</td>
      <td>
        ${window.formatCents(b.deposit_cents)}<br>
        <span class="badge ${b.payment_status === 'paid' ? 'badge-success' : 'badge-warning'}">${b.payment_status}</span>
      </td>
      <td>
        <select class="form-select status-changer" data-booking="${b.booking_id}" style="font-size: 0.8rem; padding: 0.35rem 0.6rem; width: 120px;">
          <option value="pending" ${b.booking_status === 'pending' ? 'selected' : ''}>Pending</option>
          <option value="confirmed" ${b.booking_status === 'confirmed' ? 'selected' : ''}>Confirmed</option>
          <option value="completed" ${b.booking_status === 'completed' ? 'selected' : ''}>Completed</option>
          <option value="cancelled" ${b.booking_status === 'cancelled' ? 'selected' : ''}>Cancelled</option>
        </select>
      </td>
      <td>
        <button class="btn btn-outline btn-sm btn-refund" data-booking="${b.booking_id}" style="font-size: 0.75rem; padding: 0.3rem 0.6rem;">
          Refund
        </button>
      </td>
    </tr>
  `).join('');

  // Attach status changer handlers
  document.querySelectorAll('.status-changer').forEach(select => {
    select.addEventListener('change', async (e) => {
      const bookingId = e.target.getAttribute('data-booking');
      const newStatus = e.target.value;
      await updateBookingStatus(bookingId, newStatus);
    });
  });

  // Attach refund handlers
  document.querySelectorAll('.btn-refund').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const bookingId = e.target.getAttribute('data-booking');
      const reason = prompt('Please enter refund reason:', 'Client requested cancellation');
      if (reason) {
        await executeRefund(bookingId, reason);
      }
    });
  });
}

async function updateBookingStatus(bookingId, newStatus) {
  try {
    const res = await fetch(`/api/admin/bookings/${bookingId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`
      },
      body: JSON.stringify({ status: newStatus })
    });
    const data = await res.json();
    if (data.success) {
      window.showToast(`Booking ${bookingId} marked as ${newStatus}`, 'success');
      loadOverviewData();
      loadBookingsData();
    } else {
      window.showToast(data.message || 'Status update failed', 'error');
    }
  } catch (err) {
    window.showToast('Network error updating status', 'error');
  }
}

async function executeRefund(bookingId, reason) {
  try {
    const res = await fetch(`/api/admin/bookings/${bookingId}/refund`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`
      },
      body: JSON.stringify({ reason })
    });
    const data = await res.json();
    if (data.success) {
      window.showToast(data.message, 'success');
      loadOverviewData();
      loadBookingsData();
    } else {
      window.showToast(data.message || 'Refund could not be processed', 'error');
    }
  } catch (err) {
    window.showToast('Error processing refund request', 'error');
  }
}

// -------------------------------------------------------------------
// TAB 3: Date Blocking & Availability
// -------------------------------------------------------------------

function initDateBlockForm() {
  const form = document.getElementById('blockDateForm');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const blocked_date = document.getElementById('blockDateInput').value;
    const reason = document.getElementById('blockReasonInput').value;
    const notes = document.getElementById('blockNotesInput').value;

    try {
      const res = await fetch('/api/admin/block-date', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${adminToken}`
        },
        body: JSON.stringify({ blocked_date, reason, notes })
      });
      const data = await res.json();

      if (data.success) {
        window.showToast(data.message, 'success');
        form.reset();
        loadBlockedDatesData();
      } else {
        window.showToast(data.message || 'Failed to block date', 'error');
      }
    } catch (err) {
      window.showToast('Error blocking date', 'error');
    }
  });
}

async function loadBlockedDatesData() {
  const container = document.getElementById('blockedDatesList');
  try {
    const res = await fetch('/api/admin/blocked-dates', {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    const data = await res.json();

    if (data.success) {
      const dates = data.blocked_dates || [];
      if (dates.length === 0) {
        container.innerHTML = `<div style="color: var(--text-muted); font-size: 0.9rem;">No manual date blocks active.</div>`;
        return;
      }

      container.innerHTML = dates.map(d => `
        <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.8rem 1rem; background: var(--bg-secondary); border-radius: var(--radius-sm); border: 1px solid var(--border-subtle);">
          <div>
            <strong style="color: var(--accent-gold);">${d.blocked_date}</strong>
            <span style="font-size: 0.82rem; color: var(--text-secondary); margin-left: 0.5rem;">(${d.reason})</span>
            ${d.notes ? `<div style="font-size: 0.75rem; color: var(--text-muted);">${d.notes}</div>` : ''}
          </div>
          <button class="btn btn-ghost btn-sm" onclick="unblockDate('${d.blocked_date}')" style="color: var(--status-error); padding: 0.2rem 0.5rem; font-size: 0.75rem;">
            Unblock ✕
          </button>
        </div>
      `).join('');
    }
  } catch (err) {
    container.innerHTML = `<div style="color: var(--status-error);">Error loading blocked dates.</div>`;
  }
}

window.unblockDate = async function(dateStr) {
  if (!confirm(`Restore availability for ${dateStr}?`)) return;

  try {
    const res = await fetch(`/api/admin/block-date/${dateStr}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    const data = await res.json();

    if (data.success) {
      window.showToast('Date restored to available.', 'success');
      loadBlockedDatesData();
    }
  } catch (err) {
    window.showToast('Error removing date block.', 'error');
  }
};

// -------------------------------------------------------------------
// TAB 4: Portfolio & Galleries
// -------------------------------------------------------------------

function initGalleryModal() {
  const modal = document.getElementById('adminGalleryModal');
  const openBtn = document.getElementById('btnOpenNewGalleryModal');
  const closeBtn = document.getElementById('btnCloseGalleryModal');
  const form = document.getElementById('newGalleryForm');

  if (openBtn) openBtn.addEventListener('click', () => modal.classList.add('active'));
  if (closeBtn) closeBtn.addEventListener('click', () => modal.classList.remove('active'));

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        title: document.getElementById('galTitle').value.trim(),
        category: document.getElementById('galCategory').value,
        location: document.getElementById('galLocation').value.trim(),
        cover_image_url: document.getElementById('galCoverUrl').value.trim(),
        description: document.getElementById('galDescription').value.trim(),
        featured: document.getElementById('galFeatured').checked
      };

      try {
        const res = await fetch('/api/portfolio/galleries', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${adminToken}`
          },
          body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (data.success) {
          window.showToast('New gallery collection created!', 'success');
          modal.classList.remove('active');
          form.reset();
          loadGalleriesData();
        } else {
          window.showToast(data.message || 'Failed to create gallery', 'error');
        }
      } catch (err) {
        window.showToast('Network error creating gallery', 'error');
      }
    });
  }
}

async function loadGalleriesData() {
  const grid = document.getElementById('adminGalleriesGrid');
  try {
    const res = await fetch('/api/portfolio/galleries');
    const data = await res.json();

    if (data.success) {
      allAdminGalleries = data.galleries;
      grid.innerHTML = allAdminGalleries.map(g => `
        <div class="gallery-card" style="cursor: default;">
          <div class="gallery-card-img-wrapper">
            <img src="${g.cover_image_url}" alt="${g.title}" class="gallery-card-img">
            <span class="gallery-card-category">${g.category}</span>
          </div>
          <div class="gallery-card-content">
            <h3 class="gallery-card-title">${g.title}</h3>
            <p class="gallery-card-subtitle">${g.location || 'Studio'}</p>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 1rem; border-top: 1px solid var(--border-subtle); padding-top: 0.8rem;">
              <a href="/gallery.html?slug=${g.slug}" target="_blank" class="btn btn-outline btn-sm" style="font-size: 0.78rem;">View Live ↗</a>
              <button class="btn btn-ghost btn-sm" onclick="deleteGallery(${g.id})" style="color: var(--status-error); font-size: 0.78rem;">Delete</button>
            </div>
          </div>
        </div>
      `).join('');
    }
  } catch (err) {
    grid.innerHTML = `<div style="color: var(--status-error);">Error loading portfolio galleries.</div>`;
  }
}

window.deleteGallery = async function(galleryId) {
  if (!confirm('Are you sure you want to delete this gallery collection?')) return;

  try {
    const res = await fetch(`/api/portfolio/galleries/${galleryId}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    const data = await res.json();
    if (data.success) {
      window.showToast('Gallery deleted successfully.', 'success');
      loadGalleriesData();
    }
  } catch (err) {
    window.showToast('Error deleting gallery', 'error');
  }
};

// -------------------------------------------------------------------
// TAB 5: Services & Pricing
// -------------------------------------------------------------------

async function loadServicesData() {
  const grid = document.getElementById('adminServicesGrid');
  try {
    const res = await fetch('/api/portfolio/services');
    const data = await res.json();

    if (data.success) {
      allAdminServices = data.services;
      grid.innerHTML = allAdminServices.map(srv => `
        <div class="service-option-card" style="cursor: default;">
          <span class="badge badge-info" style="font-size: 0.7rem;">${srv.category}</span>
          <h3 style="font-family: var(--font-serif); font-size: 1.25rem; margin-top: 0.5rem;">${srv.title}</h3>
          
          <div style="margin: 1rem 0;">
            <label style="font-size: 0.75rem; color: var(--text-muted); display: block;">Price in Cents (USD)</label>
            <input type="number" class="form-input srv-price-input" data-id="${srv.id}" value="${srv.price_cents}" style="padding: 0.4rem 0.6rem; font-size: 1rem; font-weight: 600; color: var(--accent-gold);">
          </div>

          <div style="margin-bottom: 1rem;">
            <label style="font-size: 0.75rem; color: var(--text-muted); display: block;">Duration (Hours)</label>
            <input type="number" step="0.5" class="form-input srv-duration-input" data-id="${srv.id}" value="${srv.duration_hours}" style="padding: 0.4rem 0.6rem; font-size: 0.9rem;">
          </div>

          <div style="margin-bottom: 1rem;">
            <label style="font-size: 0.75rem; color: var(--text-muted); display: block;">Deposit (%)</label>
            <input type="number" class="form-input srv-deposit-input" data-id="${srv.id}" value="${srv.deposit_percentage || 30}" style="padding: 0.4rem 0.6rem; font-size: 0.9rem;">
          </div>

          <button class="btn btn-outline btn-sm" onclick="saveServicePrice(${srv.id})" style="width: 100%; margin-top: 0.5rem;">
            Save Rate Changes
          </button>
        </div>
      `).join('');
    }
  } catch (err) {
    grid.innerHTML = `<div style="color: var(--status-error);">Error loading services.</div>`;
  }
}

window.saveServicePrice = async function(serviceId) {
  const priceInput = document.querySelector(`.srv-price-input[data-id="${serviceId}"]`);
  const durationInput = document.querySelector(`.srv-duration-input[data-id="${serviceId}"]`);
  const depositInput = document.querySelector(`.srv-deposit-input[data-id="${serviceId}"]`);

  const payload = {
    price_cents: Number(priceInput.value),
    duration_hours: Number(durationInput.value),
    deposit_percentage: Number(depositInput.value)
  };

  try {
    const res = await fetch(`/api/portfolio/services/${serviceId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`
      },
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (data.success) {
      window.showToast('Service package updated successfully.', 'success');
      loadServicesData();
    }
  } catch (err) {
    window.showToast('Error updating service package.', 'error');
  }
};

// -------------------------------------------------------------------
// TAB 6: Inquiries
// -------------------------------------------------------------------

async function loadInquiriesData() {
  const tbody = document.getElementById('inquiriesTbody');
  try {
    const res = await fetch('/api/admin/inquiries', {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    const data = await res.json();

    if (data.success) {
      const list = data.inquiries || [];
      if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 2rem;">No inquiries recorded.</td></tr>`;
        return;
      }

      tbody.innerHTML = list.map(inq => `
        <tr>
          <td><span style="font-size: 0.8rem; color: var(--text-muted);">${new Date(inq.created_at).toLocaleDateString()}</span></td>
          <td><strong>${inq.name}</strong></td>
          <td><a href="mailto:${inq.email}" style="color: var(--accent-gold);">${inq.email}</a></td>
          <td>${inq.phone || '—'}</td>
          <td><span class="badge badge-info">${inq.preferred_service || 'General'}</span></td>
          <td style="max-width: 320px; font-size: 0.85rem; line-height: 1.4;">${inq.message}</td>
        </tr>
      `).join('');
    }
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" style="color: var(--status-error); text-align: center;">Error loading inquiries.</td></tr>`;
  }
}
