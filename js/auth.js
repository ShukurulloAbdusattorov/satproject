/* ── AUTH.JS ──
   Email / password sign-up and login using localStorage.
   ──────────────────────────────────────────────────────── */

const AUTH_KEY = 'sat_user';

/* ── HELPERS ── */
function setUser(user) {
  localStorage.setItem(AUTH_KEY, JSON.stringify(user));
}

function getUser() {
  try {
    return JSON.parse(localStorage.getItem(AUTH_KEY));
  } catch { return null; }
}

function signOut() {
  localStorage.removeItem(AUTH_KEY);
  localStorage.removeItem('sat_enrolled_courses');
  window.location.href = 'index.html';
}

/* ── UI UPDATE (run on every page) ── */
function updateAuthUI() {
  const user = getUser();
  const authButtons = document.getElementById('authButtons');
  const userMenu = document.getElementById('userMenu');
  const userAvatar = document.getElementById('userAvatar');
  const userNameEl = document.getElementById('userName');

  if (!authButtons && !userMenu) return;

  if (user) {
    if (authButtons) authButtons.classList.add('hidden');
    if (userMenu) {
      userMenu.classList.remove('hidden');
      if (userAvatar && user.photoURL) {
        userAvatar.src = user.photoURL;
        userAvatar.style.display = 'block';
      } else if (userAvatar) {
        userAvatar.style.display = 'none';
      }
      if (userNameEl) userNameEl.textContent = user.displayName || user.email;
    }

    // Show comment forms, hide guest prompts
    document.querySelectorAll('.guest-prompt').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('.comment-form').forEach(el => el.classList.remove('hidden'));

    // Set commenter avatar initials
    const initials = (user.displayName || user.email || 'U').charAt(0).toUpperCase();
    document.querySelectorAll('.commenter-avatar').forEach(el => {
      el.textContent = initials;
    });
  } else {
    if (authButtons) authButtons.classList.remove('hidden');
    if (userMenu) userMenu.classList.add('hidden');
  }
}

/* ── TAB SWITCHER (login page) ── */
function switchTab(tab) {
  const loginForm = document.getElementById('loginForm');
  const signupForm = document.getElementById('signupForm');
  const loginTab = document.getElementById('loginTab');
  const signupTab = document.getElementById('signupTab');
  if (!loginForm) return;
  if (tab === 'login') {
    loginForm.classList.remove('hidden');
    signupForm.classList.add('hidden');
    loginTab.classList.add('active');
    signupTab.classList.remove('active');
  } else {
    loginForm.classList.add('hidden');
    signupForm.classList.remove('hidden');
    loginTab.classList.remove('active');
    signupTab.classList.add('active');
  }
}

/* ── EMAIL LOGIN ── */
function handleEmailLogin(e) {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;

  if (!email || !password) {
    showAuthMessage('Please fill in all fields.', 'error'); return;
  }

  // Check if account exists in localStorage (demo)
  const accounts = JSON.parse(localStorage.getItem('sat_accounts') || '{}');
  if (accounts[email] && accounts[email].password === hashSimple(password)) {
    const user = { uid: accounts[email].uid, email, displayName: accounts[email].name, photoURL: null, provider: 'email' };
    setUser(user);
    showAuthMessage('Welcome back, ' + (accounts[email].name || email) + '!', 'success');
    setTimeout(() => { window.location.href = 'dashboard.html'; }, 900);
  } else if (accounts[email]) {
    showAuthMessage('Incorrect password. Please try again.', 'error');
  } else {
    showAuthMessage('No account found. Please sign up first.', 'error');
  }
}

/* ── EMAIL SIGN UP ── */
function handleEmailSignup(e) {
  e.preventDefault();
  const name = document.getElementById('signupName').value.trim();
  const email = document.getElementById('signupEmail').value.trim();
  const password = document.getElementById('signupPassword').value;
  const confirm = document.getElementById('signupPasswordConfirm').value;

  if (!name || !email || !password) {
    showAuthMessage('Please fill in all fields.', 'error'); return;
  }
  if (password !== confirm) {
    showAuthMessage('Passwords do not match.', 'error'); return;
  }
  if (password.length < 8) {
    showAuthMessage('Password must be at least 8 characters.', 'error'); return;
  }

  const accounts = JSON.parse(localStorage.getItem('sat_accounts') || '{}');
  if (accounts[email]) {
    showAuthMessage('An account with this email already exists.', 'error'); return;
  }

  const uid = 'user-' + Date.now();
  accounts[email] = { uid, name, password: hashSimple(password) };
  localStorage.setItem('sat_accounts', JSON.stringify(accounts));

  const user = { uid, email, displayName: name, photoURL: null, provider: 'email' };
  setUser(user);
  showAuthMessage('Account created! Welcome, ' + name + '!', 'success');
  setTimeout(() => { window.location.href = 'dashboard.html'; }, 900);
}

/* ── SIMPLE HASH (demo only, NOT for production) ── */
function hashSimple(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const chr = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + chr;
    hash |= 0;
  }
  return hash.toString(16);
}

/* ── SHOW AUTH MESSAGE ── */
function showAuthMessage(text, type) {
  const el = document.getElementById('authMessage');
  if (!el) return;
  el.textContent = text;
  el.className = 'auth-message ' + type;
  el.classList.remove('hidden');
  setTimeout(() => { el.classList.add('hidden'); }, 5000);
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
  if (!getUser()) {
    window.location.href = 'login.html';
  }
}

/* ── RUN ON PAGE LOAD ── */
document.addEventListener('DOMContentLoaded', updateAuthUI);
