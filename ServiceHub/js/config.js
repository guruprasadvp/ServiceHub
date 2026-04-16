// ============================================================
//  ServiceHub - Supabase Configuration
//
//  HOW TO CONNECT:
//  1. Go to https://supabase.com/dashboard -> your project
//  2. Click Settings -> API
//  3. Copy "Project URL"       -> paste as SUPABASE_URL  below
//  4. Copy "anon / public" key -> paste as SUPABASE_KEY below
//  5. Save this file and reload the app
// ============================================================

const SUPABASE_URL  = 'https://izyqievazjxvlweawpub.supabase.co';       // e.g. https://abcdefgh.supabase.co
const SUPABASE_KEY  = 'sb_publishable_-9_Kk44emrfHNxkykE7RqA_YXIJ7Px8';  // starts with eyJ...

// -- Validate credentials before initialising -----------------
(function checkConfig() {
  const missing =
    SUPABASE_URL  === 'YOUR_SUPABASE_URL'      ||
    SUPABASE_KEY  === 'YOUR_SUPABASE_ANON_KEY' ||
    !SUPABASE_URL || !SUPABASE_KEY;

  if (!missing) return;

  // Show a red banner at the top of every page
  document.addEventListener('DOMContentLoaded', function () {
    const banner = document.createElement('div');
    banner.id = 'supabase-config-warning';
    banner.style.cssText = [
      'position:fixed','top:0','left:0','right:0','z-index:99999',
      'background:#ef4444','color:#fff','font-family:monospace',
      'font-size:13px','padding:10px 16px','text-align:center',
      'box-shadow:0 2px 8px rgba(0,0,0,.3)'
    ].join(';');
    banner.innerHTML =
      '\u26A0\uFE0F <strong>Supabase not connected.</strong> ' +
      'Open <code>js/config.js</code> and replace ' +
      '<code>YOUR_SUPABASE_URL</code> &amp; <code>YOUR_SUPABASE_ANON_KEY</code> ' +
      'with your real credentials. ' +
      '<a href="https://supabase.com/dashboard" target="_blank" ' +
      'style="color:#fde68a;text-decoration:underline">Open Supabase \u2192</a>';
    document.body.prepend(banner);
  });

  console.error(
    '[ServiceHub] Supabase credentials not set.\n' +
    'Edit js/config.js: replace YOUR_SUPABASE_URL and YOUR_SUPABASE_ANON_KEY.'
  );
})();

// -- Initialise Supabase client --------------------------------
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// -- Shared helpers -------------------------------------------

function openModal(id)  { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

function handleOverlayClick(e, id) {
  if (e.target.id === id) closeModal(id);
}

function showToast(msg, type = 'success') {
  const t = document.getElementById('toast');
  if (!t) return;
  document.getElementById('toastMsg').textContent = msg;
  t.className = `toast show${type === 'error' ? ' error' : ''}`;
  setTimeout(() => t.className = 'toast', 3500);
}

function toggleMobileMenu() {
  document.getElementById('mainNav')?.classList.toggle('open');
}

function setLoading(btnId, loading, text = null) {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  btn.disabled = loading;
  if (text) btn.querySelector('span')
    ? btn.querySelector('span').textContent = loading ? '...' : text
    : (btn.textContent = loading ? '...' : text);
}

function formatDate(d) {
  return new Date(d).toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric'
  });
}

function renderStars(rating) {
  const full = Math.round(rating || 0);
  return '★'.repeat(full) + '☆'.repeat(5 - full);
}
