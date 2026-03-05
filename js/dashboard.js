/* ── DASHBOARD.JS ── */

document.addEventListener('DOMContentLoaded', function () {
  const user = typeof getUser === 'function' ? getUser() : null;
  if (!user) {
    window.location.href = 'login.html';
    return;
  }

  // Set name
  const dashName = document.getElementById('dashName');
  if (dashName) dashName.textContent = user.displayName || user.email;

  // Load stats
  let stats = {};
  try {
    stats = JSON.parse(localStorage.getItem('sat_stats_' + user.uid) || '{}');
  } catch (e) {}

  const enrolled = JSON.parse(localStorage.getItem('sat_enrolled_courses') || '[]');

  setStatEl('videosWatched', stats.videosWatched || 0);
  setStatEl('questionsAnswered', stats.questionsAnswered || 0);
  setStatEl('currentScore', stats.currentScore || '—');
  setStatEl('enrolledCourses', enrolled.length);

  // Enrolled courses
  renderDashCourses(enrolled);

  // Recent activity
  renderActivity(user.uid);
});

function setStatEl(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

const COURSE_NAMES = {
  'sat-complete': 'Complete SAT Prep',
  'math-mastery': 'Math Mastery',
  'reading-writing': 'Reading & Writing Excellence',
  'score-1400': 'Score 1400+ Intensive',
  '10-day-bootcamp': '10-Day SAT Bootcamp',
  'perfect-800-math': 'Perfect 800 Math'
};

const COURSE_GRADIENTS = {
  'sat-complete': 'linear-gradient(135deg,#6C63FF,#A78BFA)',
  'math-mastery': 'linear-gradient(135deg,#3B82F6,#06B6D4)',
  'reading-writing': 'linear-gradient(135deg,#F59E0B,#EF4444)',
  'score-1400': 'linear-gradient(135deg,#10B981,#3B82F6)',
  '10-day-bootcamp': 'linear-gradient(135deg,#EF4444,#F97316)',
  'perfect-800-math': 'linear-gradient(135deg,#8B5CF6,#EC4899)'
};

function renderDashCourses(enrolled) {
  const container = document.getElementById('dashCourses');
  if (!container) return;

  if (enrolled.length === 0) {
    container.innerHTML =
      '<div class="empty-state">' +
        '<i class="fas fa-book-open"></i>' +
        '<p>You haven\'t joined any courses yet.</p>' +
        '<a href="courses.html" class="btn btn-primary btn-sm">Browse Courses</a>' +
      '</div>';
    return;
  }

  container.innerHTML = enrolled.map(function (id) {
    const name = COURSE_NAMES[id] || id;
    const gradient = COURSE_GRADIENTS[id] || 'linear-gradient(135deg,var(--primary),var(--secondary))';
    return '<div class="course-card" data-id="' + id + '">' +
      '<div class="course-banner" style="background:' + gradient + '">' +
        '<span class="course-level">Enrolled</span>' +
      '</div>' +
      '<div class="course-body">' +
        '<h3>' + escapeHtml(name) + '</h3>' +
        '<div style="display:flex;gap:10px;margin-top:12px;">' +
          '<a href="video-lessons.html" class="btn btn-primary btn-sm">Continue</a>' +
          '<a href="courses.html" class="btn btn-outline btn-sm">Details</a>' +
        '</div>' +
      '</div>' +
    '</div>';
  }).join('');
}

function renderActivity(uid) {
  const container = document.getElementById('recentActivity');
  if (!container) return;

  let activity = [];
  try {
    activity = JSON.parse(localStorage.getItem('sat_activity_' + uid) || '[]');
  } catch (e) {}

  if (activity.length === 0) {
    container.innerHTML = '<div class="empty-state"><i class="fas fa-history"></i><p>No activity yet. Start learning!</p></div>';
    return;
  }

  const icons = { video: 'fas fa-play-circle', course: 'fas fa-book-open', practice: 'fas fa-pencil-alt' };

  container.innerHTML = activity.slice(0, 10).map(function (item) {
    const icon = icons[item.type] || 'fas fa-circle';
    return '<div class="activity-item">' +
      '<i class="' + icon + '"></i>' +
      '<span>' + escapeHtml(item.title || 'Activity') + '</span>' +
      '<span style="margin-left:auto;font-size:0.78rem;color:var(--text-secondary);">' + timeAgoSimple(item.timestamp) + '</span>' +
    '</div>';
  }).join('');
}

function timeAgoSimple(ts) {
  const diff = (Date.now() - ts) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return Math.floor(diff / 60) + 'm ago';
  if (diff < 86400) return Math.floor(diff / 3600) + 'h ago';
  return Math.floor(diff / 86400) + 'd ago';
}

function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}
