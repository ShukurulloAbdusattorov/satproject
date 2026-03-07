// ── admin.js — shared admin utilities ────────────────────────

// Redirect to login if not authenticated as admin
function requireAdminAuth() {
  const user  = JSON.parse(localStorage.getItem('sat_user') || 'null');
  const token = localStorage.getItem('sat_token');
  if (!user || !token || user.role !== 'admin') {
    location.href = '/admin/login.html';
    throw new Error('Not authenticated');
  }
  return { user, token };
}

// Show admin name in sidebar footer
function renderAdminBadge(user) {
  const el = document.getElementById('adminBadge');
  if (el) {
    el.querySelector('.admin-name').textContent  = user.name  || 'Admin';
    el.querySelector('.admin-email').textContent = user.email || '';
  }
}

// Logout
function logout() {
  fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
  localStorage.removeItem('sat_token');
  localStorage.removeItem('sat_user');
  location.href = '/admin/login.html';
}

// Generic API wrapper
async function adminFetch(path, opts = {}) {
  const token = localStorage.getItem('sat_token');
  const res   = await fetch('/api' + path, {
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    credentials: 'include',
    ...opts,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 || res.status === 403) {
    logout();
    throw new Error('Unauthorised');
  }
  if (!res.ok) throw new Error(data.error || 'Request failed.');
  return data;
}

// Format currency
function formatCurrency(amount, currency = 'USD') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
}

// Format date
function formatDate(unix) {
  if (!unix) return '—';
  return new Date(unix * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// Show toast
let toastTimer;
function showToast(msg, type = 'success') {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    Object.assign(toast.style, {
      position:'fixed', bottom:'1.5rem', right:'1.5rem', padding:'.75rem 1.25rem',
      borderRadius:'10px', fontSize:'.875rem', fontWeight:'500',
      zIndex:'9999', maxWidth:'320px', transition:'opacity .2s',
    });
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.style.background = type === 'success' ? '#22c55e22' : '#ef444422';
  toast.style.color       = type === 'success' ? '#22c55e'   : '#ef4444';
  toast.style.border      = `1px solid ${type === 'success' ? '#22c55e55' : '#ef444455'}`;
  toast.style.opacity     = '1';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.style.opacity = '0'; }, 3000);
}

// Status badge HTML
function statusBadge(status) {
  const map = {
    pending:   '<span class="badge badge-pending">⏳ Pending</span>',
    approved:  '<span class="badge badge-approved">✅ Approved</span>',
    rejected:  '<span class="badge badge-rejected">❌ Rejected</span>',
    paid:      '<span class="badge badge-paid">💳 Paid</span>',
    succeeded: '<span class="badge badge-paid">💳 Paid</span>',
    not_required: '<span class="badge badge-free">Free</span>',
  };
  return map[status] || `<span class="badge">${status}</span>`;
}

// XSS-safe HTML escaping
function escHtml(t) {
  return String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
