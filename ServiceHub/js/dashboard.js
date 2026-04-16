// ============================================================
//  ServiceHub – Dashboard (dashboard.js)
//  Handles: view bookings, cancel booking, leave reviews
// ============================================================

let dashBookings     = [];
let filteredBookings = [];
let allDashReviews   = [];
let reviewBooking    = null;    // booking being reviewed
let currentRating    = 0;

// ── Init ─────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  // Wait for auth to resolve
  const poll = setInterval(async () => {
    if (currentUser !== undefined) {
      clearInterval(poll);
      if (!currentUser) {
        window.location.href = 'index.html';
        return;
      }
      await loadDashboard();
    }
  }, 200);
});

async function loadDashboard() {
  await Promise.all([loadBookings(), loadReviews()]);
  updateStats();
}

// ── Bookings ─────────────────────────────────────────────────
async function loadBookings() {
  const { data, error } = await db
    .from('bookings')
    .select('*, service_providers(name, price, image_url, service_categories(name, icon))')
    .eq('user_id', currentUser.id)
    .order('created_at', { ascending: false });

  if (error) { console.error(error); return; }
  dashBookings = data || [];
  filterBookings('all');
}

function filterBookings(status, btn) {
  // Update active filter tab
  if (btn) {
    document.querySelectorAll('#bookingsPanel .filter-tab').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  }

  filteredBookings = status === 'all'
    ? dashBookings
    : dashBookings.filter(b => b.status === status);

  renderBookings();
}

function renderBookings() {
  const list = document.getElementById('bookingsList');
  if (!list) return;

  if (!filteredBookings.length) {
    list.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-calendar-times"></i>
        <h3>No bookings yet</h3>
        <p>Browse our services and book your first appointment</p>
        <a href="index.html" class="btn btn-primary" style="margin-top:16px">
          <i class="fas fa-search"></i> Explore Services
        </a>
      </div>`;
    return;
  }

  list.innerHTML = filteredBookings.map(b => bookingCardHTML(b)).join('');
}

function bookingCardHTML(b) {
  const prov   = b.service_providers || {};
  const cat    = prov.service_categories || {};
  const badge  = `<span class="badge badge-${b.status}">${capitalize(b.status)}</span>`;
  const canCancel   = ['pending','confirmed'].includes(b.status);
  const canReview   = b.status === 'completed';
  const hasReviewed = allDashReviews.some(r => r.booking_id === b.id);

  return `
    <div class="booking-card">
      <div class="booking-card-icon">
        <i class="${cat.icon || 'fas fa-tools'}"></i>
      </div>
      <div>
        <h4>${prov.name || 'Unknown Provider'}</h4>
        <p style="font-size:13px;color:var(--text-muted)">${cat.name || 'General Service'}</p>
        <div class="booking-card-meta">
          <span><i class="fas fa-calendar"></i> ${formatDate(b.booking_date)}</span>
          <span><i class="fas fa-clock"></i> ${b.time_slot}</span>
          <span><i class="fas fa-map-marker-alt"></i> ${truncate(b.address, 35)}</span>
          <span><i class="fas fa-rupee-sign"></i> ₹${Number(prov.price || 0).toLocaleString('en-IN')}/hr</span>
        </div>
        ${b.notes ? `<p style="font-size:12px;color:var(--text-muted);margin-top:6px"><i class="fas fa-sticky-note"></i> ${b.notes}</p>` : ''}
      </div>
      <div class="booking-card-actions">
        ${badge}
        ${canCancel ? `<button class="btn btn-outline btn-sm" onclick="cancelBooking(${b.id})">
          <i class="fas fa-times"></i> Cancel
        </button>` : ''}
        ${canReview && !hasReviewed ? `<button class="btn btn-success btn-sm" onclick="openReviewModal(${b.id})">
          <i class="fas fa-star"></i> Review
        </button>` : ''}
        ${hasReviewed ? `<span class="badge badge-completed"><i class="fas fa-check"></i> Reviewed</span>` : ''}
      </div>
    </div>`;
}

async function cancelBooking(bookingId) {
  if (!confirm('Are you sure you want to cancel this booking?')) return;

  const { error } = await db
    .from('bookings')
    .update({ status: 'cancelled' })
    .eq('id', bookingId)
    .eq('user_id', currentUser.id);

  if (error) { showToast(error.message, 'error'); return; }

  // Update local state
  const idx = dashBookings.findIndex(b => b.id === bookingId);
  if (idx !== -1) dashBookings[idx].status = 'cancelled';
  filterBookings('all');
  updateStats();
  showToast('Booking cancelled.');
}

// ── Reviews ───────────────────────────────────────────────────
async function loadReviews() {
  const { data, error } = await db
    .from('reviews')
    .select('*, service_providers(name, service_categories(name, icon))')
    .eq('user_id', currentUser.id)
    .order('created_at', { ascending: false });

  if (error) { console.error(error); return; }
  allDashReviews = data || [];
  renderReviews();
}

function renderReviews() {
  const list = document.getElementById('reviewsList');
  if (!list) return;

  if (!allDashReviews.length) {
    list.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-star"></i>
        <h3>No reviews yet</h3>
        <p>Complete a booking and share your experience</p>
      </div>`;
    return;
  }

  list.innerHTML = allDashReviews.map(r => {
    const prov = r.service_providers || {};
    const cat  = prov.service_categories || {};
    return `
      <div class="review-card">
        <div class="review-card-header">
          <div>
            <h4><i class="${cat.icon || 'fas fa-tools'}"></i> ${prov.name || 'Unknown'}</h4>
            <div class="review-stars">${renderStars(r.rating)} <span style="font-size:13px;color:var(--text-muted)">(${r.rating}/5)</span></div>
          </div>
          <span class="badge badge-completed">${cat.name || 'General'}</span>
        </div>
        <p class="review-comment">"${r.comment}"</p>
        <p class="review-date"><i class="fas fa-calendar"></i> ${formatDate(r.created_at)}</p>
      </div>`;
  }).join('');
}

// ── Review Modal ──────────────────────────────────────────────
function openReviewModal(bookingId) {
  reviewBooking = dashBookings.find(b => b.id === bookingId);
  if (!reviewBooking) return;

  currentRating = 0;
  setRating(0);

  const prov = reviewBooking.service_providers || {};
  const cat  = prov.service_categories || {};
  const init = (prov.name || 'P').split(' ').map(n => n[0]).join('').toUpperCase().slice(0,2);
  document.getElementById('reviewProviderCard').innerHTML = `
    <div class="psc-avatar">${init}</div>
    <div>
      <h4>${prov.name || 'Provider'}</h4>
      <p>${cat.name || 'Service'} • Booked on ${formatDate(reviewBooking.booking_date)}</p>
    </div>`;

  document.getElementById('reviewComment').value = '';
  document.getElementById('reviewError').textContent = '';
  openModal('reviewModal');
}

function setRating(val) {
  currentRating = val;
  document.getElementById('ratingValue').value = val;
  document.querySelectorAll('#starRating .star').forEach((s, i) => {
    s.classList.toggle('active', i < val);
  });
}

async function handleReview(e) {
  e.preventDefault();
  if (!currentUser || !reviewBooking) return;

  const rating  = parseInt(document.getElementById('ratingValue').value);
  const comment = document.getElementById('reviewComment').value.trim();
  const errEl   = document.getElementById('reviewError');
  errEl.textContent = '';

  if (!rating || rating < 1) { errEl.textContent = 'Please select a rating.'; return; }
  if (!comment)               { errEl.textContent = 'Please enter a comment.'; return; }

  setLoading('reviewBtn', true, 'Submit Review');

  const prov = reviewBooking.service_providers || {};

  const { error } = await db.from('reviews').insert({
    user_id:     currentUser.id,
    provider_id: reviewBooking.provider_id,
    booking_id:  reviewBooking.id,
    rating,
    comment
  });

  if (error) {
    errEl.textContent = error.message;
    setLoading('reviewBtn', false, 'Submit Review');
    return;
  }

  // Update provider rating average
  await updateProviderRating(reviewBooking.provider_id);

  // Mark booking as completed (in case it wasn't)
  await db.from('bookings').update({ status: 'completed' }).eq('id', reviewBooking.id);

  setLoading('reviewBtn', false, 'Submit Review');
  closeModal('reviewModal');
  showToast('Review submitted! Thank you 🌟');
  await loadDashboard();
}

async function updateProviderRating(providerId) {
  const { data } = await db.from('reviews').select('rating').eq('provider_id', providerId);
  if (!data || !data.length) return;
  const avg = data.reduce((s, r) => s + r.rating, 0) / data.length;
  await db.from('service_providers').update({
    rating: Math.round(avg * 10) / 10,
    total_reviews: data.length
  }).eq('id', providerId);
}

// ── Stats ─────────────────────────────────────────────────────
function updateStats() {
  const total     = dashBookings.length;
  const pending   = dashBookings.filter(b => b.status === 'pending').length;
  const completed = dashBookings.filter(b => b.status === 'completed').length;

  document.getElementById('totalBookings').textContent    = total;
  document.getElementById('pendingBookings').textContent  = pending;
  document.getElementById('completedBookings').textContent= completed;
  document.getElementById('totalReviews').textContent     = allDashReviews.length;
}

// ── Tab Switcher ──────────────────────────────────────────────
function switchDashTab(tab, btn) {
  document.getElementById('bookingsPanel').style.display = tab === 'bookings' ? 'block' : 'none';
  document.getElementById('reviewsPanel').style.display  = tab === 'reviews'  ? 'block' : 'none';
  document.querySelectorAll('.dash-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}

// ── Helpers ───────────────────────────────────────────────────
function capitalize(s) { return s ? s[0].toUpperCase() + s.slice(1) : ''; }
function truncate(s, n) { return s && s.length > n ? s.slice(0, n) + '…' : (s || ''); }
