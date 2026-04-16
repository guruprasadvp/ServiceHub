// ============================================================
//  ServiceHub – Main Page (main.js)
//  Handles: categories, providers, booking modal, search/filter
// ============================================================

let allProviders    = [];
let allCategories   = [];
let selectedCategoryId = null;
let selectedProvider   = null;

// ── Init ─────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', async () => {
  // Set minimum date for booking to today
  const dateInput = document.getElementById('bookingDate');
  if (dateInput) dateInput.min = new Date().toISOString().split('T')[0];

  await loadCategories();
  await loadProviders();
});

// ── Categories ────────────────────────────────────────────────
async function loadCategories() {
  const { data, error } = await db.from('service_categories').select('*').order('name');
  if (error) { console.error(error); return; }

  allCategories = data || [];
  renderCategories();
  populateCategoryFilter();
}

function renderCategories() {
  const grid = document.getElementById('categoriesGrid');
  if (!grid) return;

  if (!allCategories.length) {
    grid.innerHTML = '<p style="color:var(--text-muted);grid-column:1/-1;text-align:center">No categories found. Add some from the admin panel.</p>';
    return;
  }

  const allCard = `
    <div class="category-card active" id="cat-all" onclick="selectCategory(null)">
      <div class="cat-icon"><i class="fas fa-th-large"></i></div>
      <h3>All Services</h3>
      <p>Browse everything</p>
    </div>`;

  const cards = allCategories.map(cat => `
    <div class="category-card" id="cat-${cat.id}" onclick="selectCategory(${cat.id})">
      <div class="cat-icon"><i class="${cat.icon || 'fas fa-tools'}"></i></div>
      <h3>${cat.name}</h3>
      <p>${cat.description || ''}</p>
    </div>`).join('');

  grid.innerHTML = allCard + cards;
}

function selectCategory(id) {
  selectedCategoryId = id;

  // Update active card
  document.querySelectorAll('.category-card').forEach(c => c.classList.remove('active'));
  document.getElementById(id ? `cat-${id}` : 'cat-all')?.classList.add('active');

  // Sync select
  const sel = document.getElementById('categoryFilter');
  if (sel) sel.value = id || '';

  filterProviders();

  // Scroll to providers
  document.getElementById('providers')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function populateCategoryFilter() {
  const sel = document.getElementById('categoryFilter');
  if (!sel) return;
  sel.innerHTML = '<option value="">All Categories</option>' +
    allCategories.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
}

// ── Providers ─────────────────────────────────────────────────
async function loadProviders() {
  const { data, error } = await db
    .from('service_providers')
    .select('*, service_categories(name, icon)')
    .eq('is_active', true)
    .order('rating', { ascending: false });

  if (error) { console.error(error); return; }
  allProviders = data || [];
  filterProviders();
}

function filterProviders() {
  const search   = document.getElementById('searchInput')?.value.toLowerCase() || '';
  const catId    = document.getElementById('categoryFilter')?.value || '';
  const sort     = document.getElementById('sortFilter')?.value || 'rating';

  let filtered = [...allProviders];

  // Category filter
  if (catId) filtered = filtered.filter(p => String(p.category_id) === catId);

  // Search filter
  if (search) {
    filtered = filtered.filter(p =>
      p.name.toLowerCase().includes(search) ||
      (p.description || '').toLowerCase().includes(search) ||
      (p.service_categories?.name || '').toLowerCase().includes(search)
    );
  }

  // Sort
  filtered.sort((a, b) => {
    if (sort === 'rating')      return (b.rating || 0) - (a.rating || 0);
    if (sort === 'price_low')   return a.price - b.price;
    if (sort === 'price_high')  return b.price - a.price;
    if (sort === 'experience')  return (b.experience || 0) - (a.experience || 0);
    return 0;
  });

  renderProviders(filtered);

  const count = document.getElementById('resultsCount');
  if (count) count.textContent = `${filtered.length} provider${filtered.length !== 1 ? 's' : ''} found`;
}

function renderProviders(providers) {
  const grid = document.getElementById('providersGrid');
  if (!grid) return;

  if (!providers.length) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <i class="fas fa-search"></i>
        <h3>No providers found</h3>
        <p>Try adjusting your search or filters</p>
      </div>`;
    return;
  }

  grid.innerHTML = providers.map(p => providerCardHTML(p)).join('');
}

function providerCardHTML(p) {
  const cat      = p.service_categories || {};
  const initials = p.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  const stars    = renderStars(p.rating || 0);
  const imgHTML  = p.image_url
    ? `<img src="${p.image_url}" alt="${p.name}" onerror="this.parentElement.textContent='${initials}'" />`
    : initials;

  return `
    <div class="provider-card">
      <div class="provider-card-header">
        <div class="provider-avatar">${imgHTML}</div>
        <div class="provider-card-title">
          <h3>${p.name}</h3>
          <div class="provider-category-tag">
            <i class="${cat.icon || 'fas fa-tools'}"></i> ${cat.name || 'General'}
          </div>
        </div>
      </div>
      <div class="provider-card-body">
        <div class="provider-stats">
          <div class="prov-stat">
            <strong>₹${Number(p.price).toLocaleString('en-IN')}</strong>
            <span>Per Hour</span>
          </div>
          <div class="prov-stat">
            <strong>${p.experience || 0}y</strong>
            <span>Experience</span>
          </div>
          <div class="prov-stat">
            <strong>${(p.rating || 0).toFixed(1)}</strong>
            <span>Rating</span>
          </div>
        </div>
        ${p.description ? `<p class="provider-description">${p.description}</p>` : ''}
        <div class="stars-display">
          ${stars}<span>(${p.total_reviews || 0} reviews)</span>
        </div>
      </div>
      <div class="provider-card-footer">
        <div>
          <div class="price-label">Starting from</div>
          <div class="price-value">₹${Number(p.price).toLocaleString('en-IN')} <small>/hr</small></div>
        </div>
        <button class="btn btn-primary btn-sm" onclick="openBooking(${p.id})">
          <i class="fas fa-calendar-plus"></i> Book Now
        </button>
      </div>
    </div>`;
}

// ── Booking Modal ─────────────────────────────────────────────
function openBooking(providerId) {
  if (!currentUser) {
    openAuthModal('login');
    showToast('Please login to book a service', 'error');
    return;
  }

  const provider = allProviders.find(p => p.id === providerId);
  if (!provider) return;
  selectedProvider = provider;

  // Fill summary card
  const cat      = provider.service_categories || {};
  const initials = provider.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  document.getElementById('providerSummaryCard').innerHTML = `
    <div class="psc-avatar">${initials}</div>
    <div>
      <h4>${provider.name}</h4>
      <p>${cat.name || 'General'} • ₹${Number(provider.price).toLocaleString('en-IN')}/hr • ${provider.experience || 0} years exp</p>
    </div>`;

  document.getElementById('bookingForm').reset();
  document.getElementById('bookingError').textContent = '';
  openModal('bookingModal');
}

async function handleBooking(e) {
  e.preventDefault();
  if (!currentUser || !selectedProvider) return;

  const date    = document.getElementById('bookingDate').value;
  const time    = document.getElementById('bookingTime').value;
  const address = document.getElementById('bookingAddress').value.trim();
  const notes   = document.getElementById('bookingNotes').value.trim();
  const errEl   = document.getElementById('bookingError');
  errEl.textContent = '';

  setLoading('bookingBtn', true, 'Confirm Booking');

  const { error } = await db.from('bookings').insert({
    user_id:      currentUser.id,
    provider_id:  selectedProvider.id,
    booking_date: date,
    time_slot:    time,
    address,
    notes,
    status:       'pending'
  });

  setLoading('bookingBtn', false, 'Confirm Booking');

  if (error) {
    errEl.textContent = error.message;
    return;
  }

  closeModal('bookingModal');
  showToast('Booking confirmed! Check your dashboard for details.');
  selectedProvider = null;
}
