/**
 * LensCraft Core Application Script
 * Shared across all public pages
 */

// Toast Notification Manager
window.showToast = function(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast`;
  
  let icon = 'ℹ️';
  if (type === 'success') icon = '✓';
  if (type === 'error') icon = '⚠️';
  if (type === 'warning') icon = '⚡';

  toast.innerHTML = `
    <span style="font-weight: 700; color: ${type === 'success' ? 'var(--status-success)' : (type === 'error' ? 'var(--status-error)' : 'var(--accent-gold)')}; font-size: 1.1rem;">${icon}</span>
    <span style="flex: 1; font-size: 0.88rem;">${message}</span>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
};

// Format Currency
window.formatCents = function(cents) {
  return (cents / 100).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD'
  });
};

document.addEventListener('DOMContentLoaded', () => {
  // Sticky Header Transition
  const header = document.getElementById('siteHeader');
  if (header) {
    window.addEventListener('scroll', () => {
      if (window.scrollY > 40) {
        header.classList.add('scrolled');
      } else {
        header.classList.remove('scrolled');
      }
    });
  }

  // Mobile Drawer Navigation
  const mobileToggle = document.getElementById('mobileMenuToggle');
  const mobileNav = document.getElementById('mobileNav');
  const mobileBackdrop = document.getElementById('mobileNavBackdrop');

  if (mobileToggle && mobileNav && mobileBackdrop) {
    const openMobileMenu = () => {
      mobileNav.classList.add('open');
      mobileBackdrop.classList.add('open');
      document.body.style.overflow = 'hidden';
    };

    const closeMobileMenu = () => {
      mobileNav.classList.remove('open');
      mobileBackdrop.classList.remove('open');
      document.body.style.overflow = '';
    };

    mobileToggle.addEventListener('click', openMobileMenu);
    mobileBackdrop.addEventListener('click', closeMobileMenu);
  }

  // AI Concierge Chat Widget
  const aiChatToggle = document.getElementById('aiChatToggle');
  const aiChatWindow = document.getElementById('aiChatWindow');
  const aiChatClose = document.getElementById('aiChatClose');
  const aiChatForm = document.getElementById('aiChatForm');
  const aiChatInput = document.getElementById('aiChatInput');
  const aiChatMessages = document.getElementById('aiChatMessages');

  let chatHistory = [];

  if (aiChatToggle && aiChatWindow && aiChatClose && aiChatForm) {
    aiChatToggle.addEventListener('click', () => {
      aiChatWindow.classList.toggle('open');
      if (aiChatWindow.classList.contains('open')) {
        aiChatInput.focus();
      }
    });

    aiChatClose.addEventListener('click', () => {
      aiChatWindow.classList.remove('open');
    });

    // Handle Quick Chip Queries
    document.addEventListener('click', (e) => {
      if (e.target && e.target.classList.contains('ai-chip-btn')) {
        const query = e.target.getAttribute('data-query');
        if (query) {
          sendAiMessage(query);
        }
      }
    });

    const sendAiMessage = async (userText) => {
      if (!userText.trim()) return;

      // Append User message in UI
      appendChatMessage(userText, 'user');
      aiChatInput.value = '';

      // Typing indicator
      const typingEl = document.createElement('div');
      typingEl.className = 'ai-msg bot';
      typingEl.id = 'aiTypingIndicator';
      typingEl.innerHTML = '<span style="color: var(--accent-gold);">LensCraft Concierge is thinking...</span>';
      aiChatMessages.appendChild(typingEl);
      aiChatMessages.scrollTop = aiChatMessages.scrollHeight;

      try {
        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: userText,
            history: chatHistory
          })
        });

        const data = await res.json();
        typingEl.remove();

        if (data.reply) {
          // Format bot message
          let content = data.reply.replace(/\n/g, '<br>');
          
          // Append suggested action buttons if present
          if (data.suggestedActions && data.suggestedActions.length > 0) {
            content += '<div class="ai-chips-wrap" style="margin-top: 0.8rem;">';
            data.suggestedActions.forEach(action => {
              if (action.type === 'link') {
                content += `<a href="${action.url}" class="ai-chip-btn" style="text-decoration: none; display: inline-block;">${action.label} →</a>`;
              } else {
                content += `<button class="ai-chip-btn" data-query="${action.label}">${action.label}</button>`;
              }
            });
            content += '</div>';
          }

          appendChatMessage(content, 'bot', true);

          // Update chat memory
          chatHistory.push({ role: 'user', content: userText });
          chatHistory.push({ role: 'assistant', content: data.reply });
        }
      } catch (err) {
        typingEl.remove();
        appendChatMessage('I encountered a brief connection issue. Please feel free to explore our portfolio or check our booking calendar directly.', 'bot');
      }
    };

    const appendChatMessage = (content, sender, isHtml = false) => {
      const msg = document.createElement('div');
      msg.className = `ai-msg ${sender}`;
      if (isHtml) {
        msg.innerHTML = content;
      } else {
        msg.textContent = content;
      }
      aiChatMessages.appendChild(msg);
      aiChatMessages.scrollTop = aiChatMessages.scrollHeight;
    };

    aiChatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      sendAiMessage(aiChatInput.value);
    });
  }

  // Load Homepage Featured Data if on Homepage
  const featuredGrid = document.getElementById('featuredGalleriesGrid');
  if (featuredGrid) {
    loadHomepageContent();
  }
});

/**
 * Load Homepage Data (Featured Galleries, Services, Reviews)
 */
async function loadHomepageContent() {
  const featuredGrid = document.getElementById('featuredGalleriesGrid');
  const servicesGrid = document.getElementById('homeServicesGrid');
  const testimonialsGrid = document.getElementById('testimonialsGrid');

  try {
    const res = await fetch('/api/portfolio/featured');
    const data = await res.json();

    if (data.success) {
      // 1. Render Featured Galleries
      if (featuredGrid && data.featured_galleries) {
        featuredGrid.innerHTML = data.featured_galleries.map(gallery => `
          <div class="gallery-card" onclick="window.location.href='/gallery.html?slug=${gallery.slug}'">
            <div class="gallery-card-img-wrapper">
              <img src="${gallery.cover_image_url}" alt="${gallery.title}" class="gallery-card-img" loading="lazy">
              <span class="gallery-card-category">${gallery.category}</span>
            </div>
            <div class="gallery-card-content">
              <h3 class="gallery-card-title">${gallery.title}</h3>
              <p class="gallery-card-subtitle">${gallery.subtitle || ''}</p>
              <div class="gallery-card-meta">
                <span>📍 ${gallery.location || 'Studio Commission'}</span>
                <span>${gallery.image_count || 6} Photographs →</span>
              </div>
            </div>
          </div>
        `).join('');
      }

      // 2. Render Services on Home
      if (servicesGrid && data.services) {
        servicesGrid.innerHTML = data.services.map(service => `
          <div class="service-option-card" onclick="window.location.href='/booking.html?service_id=${service.id}'">
            <span class="badge badge-info" style="font-size: 0.7rem;">${service.category}</span>
            <h3 style="font-family: var(--font-serif); font-size: 1.25rem; margin-top: 0.6rem;">${service.title}</h3>
            <div class="service-option-price">${window.formatCents(service.price_cents)}</div>
            <p style="font-size: 0.85rem; color: var(--text-secondary); line-height: 1.5;">${service.description}</p>
            <div style="font-size: 0.8rem; color: var(--text-muted); margin-top: 0.6rem;">⏱ Duration: ${service.duration_hours} hours</div>
            <ul class="service-deliverables-list">
              ${(service.deliverables || []).slice(0, 3).map(d => `<li>✓ ${d}</li>`).join('')}
            </ul>
            <div style="margin-top: 1.25rem;">
              <span style="font-size: 0.82rem; color: var(--accent-gold); font-weight: 600;">Reserve Session →</span>
            </div>
          </div>
        `).join('');
      }

      // 3. Render Reviews
      if (testimonialsGrid && data.reviews) {
        testimonialsGrid.innerHTML = data.reviews.map(rev => `
          <div style="background-color: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: var(--radius-md); padding: 2rem;">
            <div style="color: var(--accent-gold); margin-bottom: 0.8rem; letter-spacing: 0.1em;">★★★★★</div>
            <p style="color: var(--text-primary); font-size: 0.95rem; line-height: 1.6; margin-bottom: 1.25rem; font-style: italic;">
              "${rev.comment}"
            </p>
            <div style="border-top: 1px solid var(--border-subtle); padding-top: 0.8rem; display: flex; justify-content: space-between; align-items: center;">
              <div>
                <strong style="display: block; font-size: 0.9rem;">${rev.client_name}</strong>
                <span style="font-size: 0.78rem; color: var(--text-muted);">${rev.service_category}</span>
              </div>
              <span style="font-size: 0.8rem; color: var(--accent-gold);">Verified Client</span>
            </div>
          </div>
        `).join('');
      }
    }
  } catch (err) {
    console.error('Error loading homepage content:', err);
  }
}
