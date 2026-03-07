// ── js/api.js — Client-side API wrapper ──────────────────────
const API_BASE = '/api';

async function _req(method, path, body) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
  };
  if (body !== undefined) opts.body = JSON.stringify(body);

  const res  = await fetch(API_BASE + path, opts);
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    // If 401 and not on login page, redirect to login
    if (res.status === 401 && !location.pathname.includes('login')) {
      localStorage.removeItem('sat_token');
      localStorage.removeItem('sat_user');
      location.href = '/login.html';
    }
    const err = new Error(data.error || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

const api = {
  get:    (path)        => _req('GET',    path),
  post:   (path, body)  => _req('POST',   path, body),
  put:    (path, body)  => _req('PUT',    path, body),
  patch:  (path, body)  => _req('PATCH',  path, body),
  delete: (path)        => _req('DELETE', path),
};

// ── Auth helpers ──────────────────────────────────────────────
function getStoredUser() {
  try { return JSON.parse(localStorage.getItem('sat_user')); } catch { return null; }
}

function isLoggedIn() {
  return !!localStorage.getItem('sat_token');
}

function requireAuth() {
  if (!isLoggedIn()) {
    location.href = '/login.html';
    return false;
  }
  return true;
}
