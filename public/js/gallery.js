/**
 * LensCraft Gallery Deep-Dive & Fullscreen Lightbox Controller
 */

let activeGallery = null;
let currentImageIndex = 0;

document.addEventListener('DOMContentLoaded', () => {
  const urlParams = new URLSearchParams(window.location.search);
  const slug = urlParams.get('slug') || urlParams.get('id') || 'amalfi-coast-destination-wedding';

  loadGalleryDetails(slug);
  initLightboxListeners();
});

async function loadGalleryDetails(slug) {
  const masonry = document.getElementById('galleryMasonryContainer');
  try {
    const res = await fetch(`/api/portfolio/galleries/${encodeURIComponent(slug)}`);
    const data = await res.json();

    if (!data.success || !data.gallery) {
      masonry.innerHTML = `<div style="text-align: center; color: var(--status-error); padding: 4rem;">Gallery collection not found. <a href="/portfolio.html" style="color: var(--accent-gold);">Return to Portfolio</a></div>`;
      return;
    }

    activeGallery = data.gallery;
    renderGalleryDetails();
  } catch (err) {
    masonry.innerHTML = `<div style="text-align: center; color: var(--status-error); padding: 4rem;">Connection error loading gallery images.</div>`;
  }
}

function renderGalleryDetails() {
  const g = activeGallery;
  document.title = `${g.title} — LensCraft Photography`;

  document.getElementById('galleryCategoryBadge').textContent = g.category;
  document.getElementById('galleryTitle').textContent = g.title;
  document.getElementById('gallerySubtitle').textContent = g.subtitle || '';
  document.getElementById('galleryDescription').textContent = g.description || '';
  document.getElementById('galleryLocation').textContent = g.location || 'Location upon request';
  document.getElementById('galleryClient').textContent = g.client_name || 'Private Commission';
  document.getElementById('galleryDate').textContent = g.shoot_date || '2026 Archive';
  document.getElementById('galleryBookSimilarBtn').href = `/booking.html?service_category=${encodeURIComponent(g.category)}`;

  const images = g.images || [];
  document.getElementById('imageCountLabel').textContent = `Showing ${images.length} Captures`;

  const masonry = document.getElementById('galleryMasonryContainer');
  if (images.length === 0) {
    masonry.innerHTML = `<div style="text-align: center; color: var(--text-muted); padding: 3rem;">No photographs uploaded for this collection yet.</div>`;
    return;
  }

  masonry.innerHTML = images.map((img, idx) => `
    <div class="gallery-item" onclick="openLightbox(${idx})">
      <img src="${img.image_url}" alt="${img.title || g.title}" loading="lazy">
      <div class="gallery-item-overlay">
        <h4 style="color: #ffffff; font-family: var(--font-serif); font-size: 1.05rem;">${img.title || `Capture ${idx + 1}`}</h4>
        <p style="color: var(--accent-gold); font-size: 0.78rem;">${img.camera_gear || 'Leica SL2 / Hasselblad'}</p>
      </div>
    </div>
  `).join('');
}

// Lightbox Handlers
function openLightbox(index) {
  if (!activeGallery || !activeGallery.images || activeGallery.images.length === 0) return;
  currentImageIndex = index;
  updateLightboxContent();

  const modal = document.getElementById('lightboxModal');
  modal.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closeLightbox() {
  const modal = document.getElementById('lightboxModal');
  modal.classList.remove('active');
  document.body.style.overflow = '';
}

function prevLightboxImage() {
  if (!activeGallery || !activeGallery.images) return;
  currentImageIndex = (currentImageIndex - 1 + activeGallery.images.length) % activeGallery.images.length;
  updateLightboxContent();
}

function nextLightboxImage() {
  if (!activeGallery || !activeGallery.images) return;
  currentImageIndex = (currentImageIndex + 1) % activeGallery.images.length;
  updateLightboxContent();
}

function updateLightboxContent() {
  const imgData = activeGallery.images[currentImageIndex];
  if (!imgData) return;

  const activeImg = document.getElementById('lightboxActiveImage');
  activeImg.style.opacity = '0';

  setTimeout(() => {
    activeImg.src = imgData.image_url;
    activeImg.alt = imgData.title || activeGallery.title;
    activeImg.onload = () => {
      activeImg.style.opacity = '1';
    };
  }, 100);

  document.getElementById('lightboxProjectTitle').textContent = activeGallery.title;
  document.getElementById('lightboxImageCounter').textContent = `Capture ${currentImageIndex + 1} of ${activeGallery.images.length}`;
  document.getElementById('lightboxCaptionTitle').textContent = imgData.title || '';
  document.getElementById('lightboxCaptionText').textContent = imgData.caption || '';
  document.getElementById('lightboxCameraGear').textContent = imgData.camera_gear ? `📷 ${imgData.camera_gear}` : '';
  document.getElementById('lightboxFooterLocation').textContent = `📍 ${activeGallery.location || 'Studio Commission'}`;
}

function initLightboxListeners() {
  const closeBtn = document.getElementById('lightboxCloseBtn');
  const prevBtn = document.getElementById('lightboxPrevBtn');
  const nextBtn = document.getElementById('lightboxNextBtn');

  if (closeBtn) closeBtn.addEventListener('click', closeLightbox);
  if (prevBtn) prevBtn.addEventListener('click', prevLightboxImage);
  if (nextBtn) nextBtn.addEventListener('click', nextLightboxImage);

  // Keyboard navigation
  window.addEventListener('keydown', (e) => {
    const modal = document.getElementById('lightboxModal');
    if (!modal || !modal.classList.contains('active')) return;

    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') prevLightboxImage();
    if (e.key === 'ArrowRight') nextLightboxImage();
  });

  // Mobile touch swipe gestures
  let touchStartX = 0;
  let touchEndX = 0;

  const lightboxBody = document.getElementById('lightboxBody');
  if (lightboxBody) {
    lightboxBody.addEventListener('touchstart', (e) => {
      touchStartX = e.changedTouches[0].screenX;
    }, { passive: true });

    lightboxBody.addEventListener('touchend', (e) => {
      touchEndX = e.changedTouches[0].screenX;
      handleSwipeGesture();
    }, { passive: true });
  }

  function handleSwipeGesture() {
    const delta = touchEndX - touchStartX;
    if (delta > 50) {
      prevLightboxImage(); // Swiped right
    } else if (delta < -50) {
      nextLightboxImage(); // Swiped left
    }
  }
}
