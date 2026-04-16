// ============================================================
//  ServiceHub – Admin Panel (admin.js)
//  Handles: manage providers, categories, bookings, reviews
// ============================================================

let adminCategories = [];
let adminProviders  = [];
let adminBookings   = [];
let adminReviews    = [];
let editingId       = null;

// ── Init ─────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  const poll = setInterval(async () => {
    if (currentUser !== undefined) {
      clearInterval(poll);
      if (!currentUser) { window.location.href = 'index.html'; return; }

      // Wait a tick for profile to load
      setTimeout(async () => {
        if (currentProfile?.role !== 'admin') {
          document.getElementById('adminContent').style.display = 'none';
          document.getElementById('accessDenied').style.display = 'block';
          return;
        }
        document.getElementById('adminContent').style.display = 'block';
        await loadAdminData();
      }, 300);
    }
  }, 200);
});

async function loadAdminData() {
  await Promise.all([
    loadAdminCategories(),
    loadAdminProviders(),
    loadAdminBookings(),
    loadAdminReviews()
  ]);
  updateAdminStats();
}

// ── Categories ────────────────────────────────────────────────
async function loadAdminCategories() {
  const { data } = await db.from('service_categories').select('*').order('name');
  adminCategories = data || [];
  renderAdminCategories();
  populateProviderCatSelect();
}

function renderAdminCategories() {
  const grid = document.getElementById('categoriesAdminGrid');
  if (!grid) return;

  if (!adminCategories.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><i class="fas fa-th-large"></i><h3>No categories</h3><p>Add your first service category</p></div>`;
    return;
  }

  grid.innerHTML = adminCategories.map(c => `
    <div class="cat-admin-card">
      <div class="cat-admin-icon"><i class="${c.icon || 'fas fa-tools'}"></i></div>
      <div class="cat-admin-info">
        <h4>${c.name}</h4>
        <p>${c.description || 'No description'}</p>
      </div>
      <button class="btn btn-danger btn-sm" onclick="deleteCategory(${c.id})" title="Delete">
        <i class="fas fa-trash"></i>
      </button>
    </div>`).join('');
}

function populateProviderCatSelect() {
  const sel = document.getElementById('providerCategory');
  if (!sel) return;
  sel.innerHTML = '<option value="">Select category…</option>' +
    adminCategories.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
}

async function handleSaveCategory(e) {
  e.preventDefault();
  const name = document.getElementById('catName').value.trim();
  const icon = document.getElementById('catIcon').value.trim();
  const desc = document.getElementById('catDescription').value.trim();
  const err  = document.getElementById('categoryError');
  err.textContent = '';

  const { error } = await db.from('service_categories').insert({ name, icon, description: desc });
  if (error) { err.textContent = error.message; return; }

  closeModal('addCategoryModal');
  e.target.reset();
  showToast('Category added!');
  await loadAdminCategories();
  updateAdminStats();
}

async function deleteCategory(id) {
  if (!confirm('Delete this category? Providers in this category will need re-assigning.')) return;
  const { error } = await db.from('service_categories').delete().eq('id', id);
  if (error) { showToast(error.message, 'error'); return; }
  showToast('Category deleted.');
  await loadAdminCategories();
}

// ── Providers ─────────────────────────────────────────────────
async function loadAdminProviders() {
  const { data } = await db
    .from('service_providers')
    .select('*, service_categories(name)')
    .order('created_at', { ascending: false });
  adminProviders = data || [];
  renderAdminProviders();
}

function renderAdminProviders() {
  const tbody = document.getElementById('providersTableBody');
  if (!tbody) return;

  if (!adminProviders.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="table-loading">No providers found. Add one above.</td></tr>`;
    return;
  }

  tbody.innerHTML = adminProviders.map(p => `
    <tr>
      <td>
        <div style="display:flex;align-items:center;gap:10px">
          <div style="width:36px;height:36px;background:var(--primary-light);border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;color:var(--primary)">
            ${p.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0,2)}
          </div>
          <div>
            <div style="font-weight:600">${p.name}</div>
            <div style="font-size:12px;color:var(--text-muted)">${p.description ? p.description.slice(0,40)+'…' : ''}</div>
          </div>
        </div>
      </td>
      <td>${p.service_categories?.name || '–'}</td>
      <td><strong>₹${Number(p.price).toLocaleString('en-IN')}</strong></td>
      <td>${p.experience || 0} yrs</td>
      <td>
        <div style="color:#f59e0b">${renderStars(p.rating || 0)}</div>
        <div style="font-size:12px;color:var(--text-muted)">${(p.rating || 0).toFixed(1)} (${p.total_reviews || 0})</div>
      </td>
      <td>
        <div class="toggle-wrap">
          <div class="toggle ${p.is_active ? 'on' : ''}" onclick="toggleProvider(${p.id}, ${p.is_active})"></div>
          <span style="font-size:13px;color:var(--text-muted)">${p.is_active ? 'Active' : 'Inactive'}</span>
        </div>
      </td>
      <td>
        <div style="display:flex;gap:6px">
          <button class="btn btn-outline btn-sm" onclick="openEditProvider(${p.id})">
            <i class="fas fa-edit"></i>
          </button>
          <button class="btn btn-danger btn-sm" onclick="deleteProvider(${p.id})">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      </td>
    </tr>`).join('');
}

function openEditProvider(id) {
  const p = adminProviders.find(p => p.id === id);
  if (!p) return;
  editingId = id;

  document.getElementById('providerModalTitle').innerHTML = '<i class="fas fa-edit"></i> Edit Provider';
  document.getElementById('editProviderId').value      = id;
  document.getElementById('providerName').value        = p.name;
  document.getElementById('providerCategory').value    = p.category_id || '';
  document.getElementById('providerPrice').value       = p.price;
  document.getElementById('providerExperience').value  = p.experience || 0;
  document.getElementById('providerDescription').value = p.description || '';
  document.getElementById('providerImage').value       = p.image_url || '';

  openModal('addProviderModal');
}

async function handleSaveProvider(e) {
  e.preventDefault();
  const id   = document.getElementById('editProviderId').value;
  const name = document.getElementById('providerName').value.trim();
  const cat  = parseInt(document.getElementById('providerCategory').value);
  const price= parseFloat(document.getElementById('providerPrice').value);
  const exp  = parseInt(document.getElementById('providerExperience').value);
  const desc = document.getElementById('providerDescription').value.trim();
  const img  = document.getElementById('providerImage').value.trim();
  const err  = document.getElementById('providerError');
  err.textContent = '';

  setLoading('saveProviderBtn', true, 'Save Provider');

  const payload = { name, category_id: cat, price, experience: exp, description: desc, image_url: img || null };

  let error;
  if (id) {
    ({ error } = await db.from('service_providers').update(payload).eq('id', parseInt(id)));
  } else {
    ({ error } = await db.from('service_providers').insert({ ...payload, is_active: true, rating: 0, total_reviews: 0 }));
  }

  setLoading('saveProviderBtn', false, 'Save Provider');
  if (error) { err.textContent = error.message; return; }

  closeModal('addProviderModal');
  document.getElementById('addProviderForm').reset();
  document.getElementById('editProviderId').value = '';
  document.getElementById('providerModalTitle').innerHTML = '<i class="fas fa-user-plus"></i> Add Provider';
  editingId = null;
  showToast(id ? 'Provider updated!' : 'Provider added!');
  await loadAdminProviders();
  updateAdminStats();
}

async function toggleProvider(id, current) {
  await db.from('service_providers').update({ is_active: !current }).eq('id', id);
  await loadAdminProviders();
}

async function deleteProvider(id) {
  if (!confirm('Delete this provider? This will also delete all associated bookings and reviews.')) return;
  const { error } = await db.from('service_providers').delete().eq('id', id);
  if (error) { showToast(error.message, 'error'); return; }
  showToast('Provider deleted.');
  await loadAdminProviders();
  updateAdminStats();
}

// ── Bookings ─────────────────────────────────────────────────
async function loadAdminBookings() {
  const { data } = await db
    .from('bookings')
    .select('*, profiles(full_name, email), service_providers(name)')
    .order('created_at', { ascending: false });
  adminBookings = data || [];
  renderAdminBookings(adminBookings);
}

function renderAdminBookings(bookings) {
  const tbody = document.getElementById('bookingsTableBody');
  if (!tbody) return;

  if (!bookings.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="table-loading">No bookings found.</td></tr>`;
    return;
  }

  tbody.innerHTML = bookings.map(b => `
    <tr>
      <td style="font-weight:600;color:var(--text-muted)">#${b.id}</td>
      <td>
        <div style="font-weight:600">${b.profiles?.full_name || 'Unknown'}</div>
        <div style="font-size:12px;color:var(--text-muted)">${b.profiles?.email || ''}</div>
      </td>
      <td>${b.service_providers?.name || '–'}</td>
      <td>${formatDate(b.booking_date)}</td>
      <td>${b.time_slot}</td>
      <td><span class="badge badge-${b.status}">${capitalize(b.status)}</span></td>
      <td>
        <select class="status-select" onchange="updateBookingStatus(${b.id}, this.value)"
          style="padding:6px 10px;border-radius:6px;border:1px solid var(--border);font-size:13px;background:white">
          <option value="pending"   ${b.status==='pending'   ? 'selected':''}>Pending</option>
          <option value="confirmed" ${b.status==='confirmed' ? 'selected':''}>Confirmed</option>
          <option value="completed" ${b.status==='completed' ? 'selected':''}>Completed</option>
          <option value="cancelled" ${b.status==='cancelled' ? 'selected':''}>Cancelled</option>
        </select>
      </td>
    </tr>`).join('');
}

async function updateBookingStatus(id, status) {
  const { error } = await db.from('bookings').update({ status }).eq('id', id);
  if (error) { showToast(error.message, 'error'); return; }
  showToast(`Booking #${id} → ${status}`);
  await loadAdminBookings();
  updateAdminStats();
}

function filterAdminBookings(status, btn) {
  document.querySelectorAll('#bookingsPanel .filter-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  const filtered = status === 'all' ? adminBookings : adminBookings.filter(b => b.status === status);
  renderAdminBookings(filtered);
}

// ── Reviews ───────────────────────────────────────────────────
async function loadAdminReviews() {
  const { data } = await db
    .from('reviews')
    .select('*, profiles(full_name), service_providers(name)')
    .order('created_at', { ascending: false });
  adminReviews = data || [];
  renderAdminReviews();
}

function renderAdminReviews() {
  const tbody = document.getElementById('reviewsTableBody');
  if (!tbody) return;

  if (!adminReviews.length) {
    tbody.innerHTML = `<tr><td colspan="6" class="table-loading">No reviews yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = adminReviews.map(r => `
    <tr>
      <td><strong>${r.profiles?.full_name || 'Unknown'}</strong></td>
      <td>${r.service_providers?.name || '–'}</td>
      <td><span style="color:#f59e0b">${renderStars(r.rating)}</span> (${r.rating}/5)</td>
      <td style="max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${r.comment}">${r.comment}</td>
      <td>${formatDate(r.created_at)}</td>
      <td>
        <button class="btn btn-danger btn-sm" onclick="deleteReview(${r.id})">
          <i class="fas fa-trash"></i>
        </button>
      </td>
    </tr>`).join('');
}

async function deleteReview(id) {
  if (!confirm('Delete this review?')) return;
  await db.from('reviews').delete().eq('id', id);
  showToast('Review deleted.');
  await loadAdminReviews();
}

// ── Stats ─────────────────────────────────────────────────────
function updateAdminStats() {
  document.getElementById('statProviders').textContent = adminProviders.filter(p => p.is_active).length;
  document.getElementById('statBookings').textContent  = adminBookings.length;
  document.getElementById('statPending').textContent   = adminBookings.filter(b => b.status === 'pending').length;
  document.getElementById('statReviews').textContent   = adminReviews.length;
}

// ── Tab Switcher ──────────────────────────────────────────────
function switchAdminTab(tab, btn) {
  ['providers','bookings','categories','reviews'].forEach(t => {
    document.getElementById(`${t}Panel`).style.display = t === tab ? 'block' : 'none';
  });
  document.querySelectorAll('.dash-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}

function capitalize(s) { return s ? s[0].toUpperCase() + s.slice(1) : ''; }
