/* ── NAV.JS — Hamburger, scroll shadow, notification bell ── */
document.addEventListener('DOMContentLoaded', function () {
  const hamburger = document.getElementById('hamburger');
  const navLinks  = document.getElementById('navLinks');
  const navbar    = document.getElementById('navbar');

  if (hamburger && navLinks) {
    hamburger.addEventListener('click', function () { navLinks.classList.toggle('open'); });
    navLinks.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () { navLinks.classList.remove('open'); });
    });
  }

  if (navbar) {
    window.addEventListener('scroll', function () {
      navbar.classList.toggle('scrolled', window.scrollY > 10);
    });
  }

  // Inject notification bell for logged-in students
  const token = localStorage.getItem('sat_token');
  const user  = (() => { try { return JSON.parse(localStorage.getItem('sat_user')); } catch { return null; } })();

  if (token && user && user.role !== 'admin') {
    injectNotificationBell();
  }
});

function injectNotificationBell() {
  const actions = document.querySelector('.nav-actions');
  if (!actions || document.getElementById('notifBell')) return;

  const wrapper = document.createElement('div');
  wrapper.style.cssText = 'position:relative;display:inline-flex;align-items:center';

  wrapper.innerHTML = `
    <button id="notifBell" title="Notifications" style="
      background:none;border:none;cursor:pointer;font-size:1.2rem;padding:.3rem .5rem;
      position:relative;color:var(--text-secondary,#888);transition:color .15s
    " onmouseenter="this.style.color='var(--primary-color,#6C63FF)'"
       onmouseleave="this.style.color='var(--text-secondary,#888)'">
      🔔<span id="notifCount" style="
        display:none;position:absolute;top:-2px;right:-2px;background:#ef4444;color:#fff;
        font-size:.6rem;font-weight:700;padding:1px 5px;border-radius:99px;min-width:16px;text-align:center
      "></span>
    </button>
    <div id="notifDropdown" style="
      display:none;position:absolute;top:110%;right:0;width:320px;max-height:400px;overflow-y:auto;
      background:var(--card-bg,#1a1d27);border:1px solid var(--border-color,#2e3347);border-radius:14px;
      box-shadow:0 10px 40px rgba(0,0,0,.4);z-index:1000;
    ">
      <div style="display:flex;justify-content:space-between;align-items:center;padding:.75rem 1rem;border-bottom:1px solid var(--border-color,#2e3347)">
        <strong style="font-size:.9rem">Notifications</strong>
        <button onclick="markAllRead()" style="background:none;border:none;cursor:pointer;font-size:.75rem;color:var(--primary-color,#6C63FF)">Mark all read</button>
      </div>
      <div id="notifList" style="padding:.5rem 0">
        <p style="text-align:center;padding:1rem;font-size:.85rem;color:var(--text-secondary,#888)">Loading…</p>
      </div>
    </div>`;

  const bellBtn    = wrapper.querySelector('#notifBell');
  const dropdown   = wrapper.querySelector('#notifDropdown');

  bellBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    const isOpen = dropdown.style.display === 'block';
    dropdown.style.display = isOpen ? 'none' : 'block';
    if (!isOpen) loadNotifications();
  });

  document.addEventListener('click', function () { dropdown.style.display = 'none'; });
  dropdown.addEventListener('click', e => e.stopPropagation());

  // Insert bell before hamburger or at the start of nav-actions
  const hamburger = document.getElementById('hamburger');
  if (hamburger) actions.insertBefore(wrapper, hamburger);
  else actions.prepend(wrapper);

  // Poll for unread count every 30 s
  pollUnreadCount();
  setInterval(pollUnreadCount, 30_000);

  // SSE for real-time notifications
  connectSSE();
}

async function pollUnreadCount() {
  const token = localStorage.getItem('sat_token');
  if (!token) return;
  try {
    const d = await fetch('/api/notifications', {
      headers: { Authorization: `Bearer ${token}` }, credentials: 'include',
    }).then(r => r.ok ? r.json() : null);
    if (!d) return;
    updateBadge(d.unread || 0);
  } catch {}
}

function updateBadge(count) {
  const badge = document.getElementById('notifCount');
  if (!badge) return;
  if (count > 0) {
    badge.textContent  = count > 99 ? '99+' : count;
    badge.style.display = 'block';
  } else {
    badge.style.display = 'none';
  }
}

async function loadNotifications() {
  const token = localStorage.getItem('sat_token');
  if (!token) return;
  const list = document.getElementById('notifList');
  if (!list) return;

  try {
    const d = await fetch('/api/notifications', {
      headers: { Authorization: `Bearer ${token}` }, credentials: 'include',
    }).then(r => r.json());

    if (!d.notifications || !d.notifications.length) {
      list.innerHTML = '<p style="text-align:center;padding:1rem;font-size:.85rem;color:var(--text-secondary,#888)">No notifications yet.</p>';
      return;
    }

    list.innerHTML = d.notifications.map(n => `
      <div style="padding:.75rem 1rem;border-bottom:1px solid var(--border-color,#2e3347);cursor:pointer;
        background:${n.is_read ? 'transparent' : 'rgba(108,99,255,.06)'}"
        onclick="markRead('${n.id}', this)">
        <p style="font-size:.85rem;font-weight:600;margin-bottom:.2rem">${escHtml(n.title)}</p>
        <p style="font-size:.8rem;color:var(--text-secondary,#888);line-height:1.4">${escHtml(n.message)}</p>
        <p style="font-size:.72rem;color:var(--text-secondary,#888);margin-top:.3rem">${timeAgo(n.created_at)}</p>
      </div>`).join('');
    updateBadge(d.unread);
  } catch {
    list.innerHTML = '<p style="text-align:center;padding:1rem;font-size:.85rem;color:#ef4444">Failed to load.</p>';
  }
}

async function markRead(id, el) {
  const token = localStorage.getItem('sat_token');
  if (!token) return;
  el.style.background = 'transparent';
  await fetch(`/api/notifications/${id}/read`, {
    method: 'PUT', headers: { Authorization: `Bearer ${token}` }, credentials: 'include',
  }).catch(() => {});
  pollUnreadCount();
}

async function markAllRead() {
  const token = localStorage.getItem('sat_token');
  if (!token) return;
  await fetch('/api/notifications/read-all', {
    method: 'PUT', headers: { Authorization: `Bearer ${token}` }, credentials: 'include',
  }).catch(() => {});
  updateBadge(0);
  document.querySelectorAll('#notifList > div').forEach(d => d.style.background = 'transparent');
}

function connectSSE() {
  const token = localStorage.getItem('sat_token');
  if (!token || !window.EventSource) return;
  try {
    const es = new EventSource(`/api/notifications/stream?token=${token}`, { withCredentials: true });
    es.onmessage = function (e) {
      try {
        const data = JSON.parse(e.data);
        if (data.type === 'notification') {
          pollUnreadCount();
          // Show browser notification if permitted
          if (Notification && Notification.permission === 'granted') {
            new Notification(data.notification.title, { body: data.notification.message });
          }
        }
      } catch {}
    };
    es.onerror = function () { es.close(); };
  } catch {}
}

function timeAgo(unix) {
  const diff = Date.now() / 1000 - unix;
  if (diff < 60)   return 'Just now';
  if (diff < 3600) return Math.floor(diff/60) + 'm ago';
  if (diff < 86400)return Math.floor(diff/3600) + 'h ago';
  return Math.floor(diff/86400) + 'd ago';
}

function escHtml(s) {
  return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

