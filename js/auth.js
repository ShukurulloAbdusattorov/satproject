/* ── AUTH.JS — API-based auth (backend required) ── */

function getUser() {
  try { return JSON.parse(localStorage.getItem('sat_user')); } catch { return null; }
}

async function signOut() {
  try { await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }); } catch {}
  localStorage.removeItem('sat_token');
  localStorage.removeItem('sat_user');
  window.location.href = 'index.html';
}

/* ── UI UPDATE (run on every page) ── */
function updateAuthUI() {
  const user = getUser();
  const authButtons = document.getElementById('authButtons');
  const userMenu    = document.getElementById('userMenu');
  const userNameEl  = document.getElementById('userName');
  const userAvatar  = document.getElementById('userAvatar');

  if (!authButtons && !userMenu) return;

  if (user) {
    if (authButtons) authButtons.classList.add('hidden');
    if (userMenu) {
      userMenu.classList.remove('hidden');
      if (userAvatar) userAvatar.style.display = 'none';
      if (userNameEl) userNameEl.textContent = user.name || user.email;
    }
    document.querySelectorAll('.guest-prompt').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('.comment-form').forEach(el => el.classList.remove('hidden'));
    const initials = (user.name || user.email || 'U').charAt(0).toUpperCase();
    document.querySelectorAll('.commenter-avatar').forEach(el => { el.textContent = initials; });
  } else {
    if (authButtons) authButtons.classList.remove('hidden');
    if (userMenu)    userMenu.classList.add('hidden');
  }
}

/* ── TAB SWITCHER (login page) ── */
function switchTab(tab) {
  const loginForm  = document.getElementById('loginForm');
  const signupForm = document.getElementById('signupForm');
  const loginTab   = document.getElementById('loginTab');
  const signupTab  = document.getElementById('signupTab');
  if (!loginForm) return;
  if (tab === 'login') {
    loginForm.classList.remove('hidden'); signupForm.classList.add('hidden');
    loginTab.classList.add('active');     signupTab.classList.remove('active');
  } else {
    loginForm.classList.add('hidden');    signupForm.classList.remove('hidden');
    loginTab.classList.remove('active'); signupTab.classList.add('active');
  }
}

/* ── EMAIL LOGIN ── */
async function handleEmailLogin(e) {
  e.preventDefault();
  const email    = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  if (!email || !password) { showAuthMessage('Please fill in all fields.', 'error'); return; }

  const btn = e.target.querySelector('button[type=submit]');
  if (btn) { btn.disabled = true; btn.textContent = 'Signing in…'; }

  try {
    const res  = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Login failed. Please try again.');

    localStorage.setItem('sat_token', data.token);
    localStorage.setItem('sat_user',  JSON.stringify(data.user));
    showAuthMessage('Welcome back, ' + (data.user.name || email) + '!', 'success');
    setTimeout(() => { window.location.href = 'dashboard.html'; }, 900);
  } catch (err) {
    showAuthMessage(err.message || 'Login failed. Check your connection.', 'error');
    if (btn) { btn.disabled = false; btn.textContent = 'Log In'; }
  }
}

/* ── EMAIL SIGN UP ── */
async function handleEmailSignup(e) {
  e.preventDefault();
  const name     = document.getElementById('signupName').value.trim();
  const email    = document.getElementById('signupEmail').value.trim();
  const password = document.getElementById('signupPassword').value;
  const confirm  = document.getElementById('signupPasswordConfirm').value;

  if (!name || !email || !password) { showAuthMessage('Please fill in all fields.', 'error'); return; }
  if (password !== confirm)          { showAuthMessage('Passwords do not match.', 'error');    return; }
  if (password.length < 8)           { showAuthMessage('Password must be at least 8 characters.', 'error'); return; }

  const btn = e.target.querySelector('button[type=submit]');
  if (btn) { btn.disabled = true; btn.textContent = 'Creating account…'; }

  try {
    const res  = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ name, email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Registration failed.');

    localStorage.setItem('sat_token', data.token);
    localStorage.setItem('sat_user',  JSON.stringify(data.user));
    showAuthMessage('Account created! Welcome, ' + name + '!', 'success');
    setTimeout(() => { window.location.href = 'dashboard.html'; }, 800);
  } catch (err) {
    showAuthMessage(err.message, 'error');
    if (btn) { btn.disabled = false; btn.textContent = 'Create Account'; }
  }
}

/* ── SHOW AUTH MESSAGE ── */
function showAuthMessage(text, type) {
  const el = document.getElementById('authMessage');
  if (!el) return;
  el.textContent = text;
  el.className = 'auth-message ' + type;
  el.classList.remove('hidden');
  el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  clearTimeout(el._timer);
  el._timer = setTimeout(() => { el.classList.add('hidden'); }, 7000);
}

/* ── TOGGLE PASSWORD VISIBILITY ── */
function togglePassword(id) {
  const input = document.getElementById(id);
  const btn = input?.parentElement?.querySelector('.toggle-password i');
  if (!input) return;
  if (input.type === 'password') {
    input.type = 'text';
    if (btn) btn.className = 'fas fa-eye-slash';
  } else {
    input.type = 'password';
    if (btn) btn.className = 'fas fa-eye';
  }
}

/* ── REDIRECT PROTECTED PAGES ── */
function requireAuth() {
  if (!localStorage.getItem('sat_token') || !getUser()) {
    window.location.href = 'login.html';
  }
}

/* ── RUN ON PAGE LOAD ── */
document.addEventListener('DOMContentLoaded', updateAuthUI);
