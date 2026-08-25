/**
 * LensCraft Portfolio Page Controller
 */

let allGalleries = [];
let currentCategory = 'All';

document.addEventListener('DOMContentLoaded', () => {
  // Check URL query param for initial category
  const urlParams = new URLSearchParams(window.location.search);
  const catParam = urlParams.get('cat');
  if (catParam) {
    currentCategory = catParam;
  }

  initFilterTabs();
  loadGalleries();
});

function initFilterTabs() {
  const tabs = document.querySelectorAll('.filter-tab');
  tabs.forEach(tab => {
    const tabCat = tab.getAttribute('data-category');
    if (tabCat === currentCategory) {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
    }

    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      currentCategory = tab.getAttribute('data-category');
      
      // Update browser URL without reload
      const newUrl = currentCategory === 'All' ? '/portfolio.html' : `/portfolio.html?cat=${encodeURIComponent(currentCategory)}`;
      window.history.pushState({ path: newUrl }, '', newUrl);

      renderGalleries();
    });
  });
}

async function loadGalleries() {
  const grid = document.getElementById('portfolioGalleriesGrid');
  try {
    const res = await fetch('/api/portfolio/galleries');
    const data = await res.json();

    if (data.success) {
      allGalleries = data.galleries;
      renderGalleries();
    } else {
      grid.innerHTML = `<div style="text-align: center; grid-column: 1/-1; color: var(--status-error);">Failed to load galleries.</div>`;
    }
  } catch (err) {
    grid.innerHTML = `<div style="text-align: center; grid-column: 1/-1; color: var(--status-error);">Connection error loading photography works.</div>`;
  }
}

function renderGalleries() {
  const grid = document.getElementById('portfolioGalleriesGrid');
  if (!grid) return;

  const filtered = currentCategory === 'All' 
    ? allGalleries 
    : allGalleries.filter(g => g.category.toLowerCase() === currentCategory.toLowerCase());

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div style="text-align: center; grid-column: 1/-1; padding: 4rem; color: var(--text-muted);">
        <p style="font-size: 1.1rem; margin-bottom: 0.5rem;">No galleries currently listed in "${currentCategory}".</p>
        <button class="btn btn-outline btn-sm" onclick="document.querySelector('.filter-tab[data-category=\\'All\\']').click()">Show All Categories</button>
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered.map(gallery => `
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
          <span style="color: var(--accent-gold); font-weight: 500;">View Story →</span>
        </div>
      </div>
    </div>
  `).join('');
}
