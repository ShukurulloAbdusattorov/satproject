/* ── DASHBOARD.JS — API-based ── */

const DASH_GRADIENTS = [
  'linear-gradient(135deg,#6C63FF,#A78BFA)',
  'linear-gradient(135deg,#3B82F6,#06B6D4)',
  'linear-gradient(135deg,#F59E0B,#EF4444)',
  'linear-gradient(135deg,#10B981,#3B82F6)',
  'linear-gradient(135deg,#EF4444,#F97316)',
  'linear-gradient(135deg,#8B5CF6,#EC4899)',
];

function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#x27;');
}

function setStatEl(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

function timeAgoSimple(unixOrMs) {
  const diff = (Date.now() - (unixOrMs > 1e10 ? unixOrMs : unixOrMs * 1000)) / 1000;
  if (diff < 60)    return 'just now';
  if (diff < 3600)  return Math.floor(diff/60) + 'm ago';
  if (diff < 86400) return Math.floor(diff/3600) + 'h ago';
  return Math.floor(diff/86400) + 'd ago';
}

document.addEventListener('DOMContentLoaded', async function () {
  const user = typeof getUser === 'function' ? getUser() : null;
  if (!user || !localStorage.getItem('sat_token')) {
    window.location.href = 'login.html'; return;
  }

  const dashName = document.getElementById('dashName');
  if (dashName) dashName.textContent = user.name || user.email;

  // Local stats (videos/practice still use localStorage)
  const stats = (() => { try { return JSON.parse(localStorage.getItem('sat_stats_' + user.id) || '{}'); } catch { return {}; } })();
  setStatEl('videosWatched',      stats.videosWatched      || 0);
  setStatEl('questionsAnswered',  stats.questionsAnswered  || 0);
  setStatEl('currentScore',       stats.currentScore       || '—');

  // Load enrollments from API
  try {
    const token = localStorage.getItem('sat_token');
    const { enrollments } = await fetch('/api/courses/user/my-enrollments', {
      headers: { Authorization: `Bearer ${token}` }, credentials: 'include',
    }).then(r => r.ok ? r.json() : { enrollments: [] });

    const approved = enrollments.filter(e => e.status === 'approved');
    const pending  = enrollments.filter(e => e.status === 'pending');

    setStatEl('enrolledCourses', approved.length);

    renderDashCourses(approved, pending);
  } catch {
    setStatEl('enrolledCourses', 0);
    renderDashCourses([], []);
  }

  renderActivity(user.id || user.uid);
});

function renderDashCourses(approved, pending) {
  const container = document.getElementById('dashCourses');
  if (!container) return;

  let html = '';

  if (pending.length) {
    html += `
      <div style="grid-column:1/-1;background:rgba(245,158,11,.1);border:1px solid rgba(245,158,11,.3);border-radius:12px;padding:14px 18px;margin-bottom:4px">
        <strong>⏳ ${pending.length} pending request${pending.length > 1 ? 's' : ''}</strong>
        <span style="font-size:.85rem;color:var(--text-secondary);margin-left:.5rem">— you'll be notified once approved.</span>
        ${pending.map(e => `<div style="font-size:.8rem;margin-top:4px;color:var(--text-secondary)">→ ${escapeHtml(e.title)}</div>`).join('')}
      </div>`;
  }

  if (!approved.length) {
    html += `
      <div class="empty-state">
        <i class="fas fa-book-open"></i>
        <p>No approved courses yet. <a href="courses.html">Browse courses →</a></p>
      </div>`;
  } else {
    html += approved.map((e, i) => {
      const gradient = DASH_GRADIENTS[i % DASH_GRADIENTS.length];
      return `
        <div class="course-card" data-id="${e.course_id}">
          <div class="course-banner" style="background:${gradient}">
            <span class="course-level">Enrolled</span>
          </div>
          <div class="course-body">
            <h3>${escapeHtml(e.title)}</h3>
            <p style="font-size:.85rem;color:var(--text-secondary)">${escapeHtml(e.level || '')} &bull; ${e.total_lessons || 0} lessons</p>
            <div style="display:flex;gap:10px;margin-top:12px">
              <a href="video-lessons.html" class="btn btn-primary btn-sm">Continue</a>
              <a href="courses.html" class="btn btn-outline btn-sm">Details</a>
            </div>
          </div>
        </div>`;
    }).join('');
  }

  container.innerHTML = html;
}

function renderActivity(uid) {
  const container = document.getElementById('recentActivity');
  if (!container) return;

  let activity = [];
  try {
    activity = JSON.parse(localStorage.getItem('sat_activity_' + uid) || '[]');
  } catch {}

  if (!activity.length) {
    container.innerHTML = '<div class="empty-state"><i class="fas fa-history"></i><p>No activity yet. Start learning!</p></div>';
    return;
  }

  const icons = { video: 'fas fa-play-circle', course: 'fas fa-book-open', practice: 'fas fa-pencil-alt' };
  container.innerHTML = activity.slice(0, 10).map(function (item) {
    return `<div class="activity-item">
      <i class="${icons[item.type] || 'fas fa-circle'}"></i>
      <span>${escapeHtml(item.title || 'Activity')}</span>
      <span style="margin-left:auto;font-size:.78rem;color:var(--text-secondary)">${timeAgoSimple(item.timestamp)}</span>
    </div>`;
  }).join('');
}

