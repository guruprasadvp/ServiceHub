// ============================================================
//  ServiceHub – Authentication (auth.js)
//  Handles: login, signup, logout, session state, nav updates
// ============================================================

let currentUser   = null;
let currentProfile = null;

// ── Bootstrap ────────────────────────────────────────────────
(async function initAuth() {
  const { data: { session } } = await db.auth.getSession();
  if (session) await setUser(session.user);
  else          clearUser();

  db.auth.onAuthStateChange(async (_event, session) => {
    if (session) await setUser(session.user);
    else          clearUser();
  });
})();

async function setUser(user) {
  currentUser = user;

  // Fetch profile
  const { data } = await db.from('profiles').select('*').eq('id', user.id).single();
  currentProfile = data;

  updateUI(user, data);
}

function clearUser() {
  currentUser   = null;
  currentProfile = null;
  updateUI(null, null);
}

function updateUI(user, profile) {
  const guestBtns  = document.getElementById('guestButtons');
  const userBtns   = document.getElementById('userButtons');
  const navDash    = document.getElementById('navDashboard');
  const navAdmin   = document.getElementById('navAdmin');
  const userAvatar = document.getElementById('userAvatar');
  const userName   = document.getElementById('userName');

  if (user) {
    if (guestBtns) guestBtns.style.display = 'none';
    if (userBtns)  userBtns.style.display  = 'flex';
    if (navDash)   navDash.style.display   = 'block';

    const name   = profile?.full_name || user.email.split('@')[0];
    const initials = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0,2);

    if (userAvatar) userAvatar.textContent = initials;
    if (userName)   userName.textContent   = name;

    // Admin link
    if (navAdmin && profile?.role === 'admin') navAdmin.style.display = 'block';

    closeModal('authModal');
  } else {
    if (guestBtns) guestBtns.style.display = 'flex';
    if (userBtns)  userBtns.style.display  = 'none';
    if (navDash)   navDash.style.display   = 'none';
    if (navAdmin)  navAdmin.style.display  = 'none';
  }
}

// ── Auth Modal helpers ────────────────────────────────────────
function openAuthModal(tab) {
  switchTab(tab);
  openModal('authModal');
}

function switchTab(tab) {
  const loginForm  = document.getElementById('loginForm');
  const signupForm = document.getElementById('signupForm');
  const loginBtn   = document.getElementById('loginTabBtn');
  const signupBtn  = document.getElementById('signupTabBtn');

  if (tab === 'login') {
    if (loginForm)  loginForm.style.display  = 'block';
    if (signupForm) signupForm.style.display = 'none';
    if (loginBtn)   { loginBtn.classList.add('active');  }
    if (signupBtn)  { signupBtn.classList.remove('active'); }
  } else {
    if (loginForm)  loginForm.style.display  = 'none';
    if (signupForm) signupForm.style.display = 'block';
    if (loginBtn)   { loginBtn.classList.remove('active'); }
    if (signupBtn)  { signupBtn.classList.add('active'); }
  }
}

// ── Login ────────────────────────────────────────────────────
async function handleLogin(e) {
  e.preventDefault();
  const email    = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const errEl    = document.getElementById('loginError');
  errEl.textContent = '';
  setLoading('loginBtn', true, 'Login');

  const { error } = await db.auth.signInWithPassword({ email, password });

  setLoading('loginBtn', false, 'Login');
  if (error) {
    errEl.textContent = error.message;
    return;
  }
  showToast('Welcome back!');
  e.target.reset();
}

// ── Signup ────────────────────────────────────────────────────
async function handleSignup(e) {
  e.preventDefault();
  const name     = document.getElementById('signupName').value.trim();
  const email    = document.getElementById('signupEmail').value.trim();
  const password = document.getElementById('signupPassword').value;
  const phone    = document.getElementById('signupPhone')?.value.trim() || '';
  const errEl    = document.getElementById('signupError');
  errEl.textContent = '';
  setLoading('signupBtn', true, 'Create Account');

  const { data, error } = await db.auth.signUp({ email, password, options: { data: { full_name: name } } });

  if (error) {
    errEl.textContent = error.message;
    setLoading('signupBtn', false, 'Create Account');
    return;
  }

  // Create profile row
  if (data.user) {
    await db.from('profiles').upsert({
      id: data.user.id,
      full_name: name,
      email,
      phone,
      role: 'user'
    });
  }

  setLoading('signupBtn', false, 'Create Account');
  showToast('Account created! Welcome to ServiceHub 🎉');
  e.target.reset();
}

// ── Logout ────────────────────────────────────────────────────
async function logout() {
  await db.auth.signOut();
  showToast('You have been logged out.');
  // Redirect to home if on a protected page
  if (window.location.pathname.includes('dashboard') || window.location.pathname.includes('admin')) {
    window.location.href = 'index.html';
  }
}
