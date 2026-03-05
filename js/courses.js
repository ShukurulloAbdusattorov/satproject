/* ── COURSES.JS ── */

const ENROLLED_KEY = 'sat_enrolled_courses';

function getEnrolled() {
  try {
    return JSON.parse(localStorage.getItem(ENROLLED_KEY) || '[]');
  } catch { return []; }
}

function isEnrolled(courseId) {
  return getEnrolled().includes(courseId);
}

function enrollInCourse(courseId) {
  const enrolled = getEnrolled();
  if (!enrolled.includes(courseId)) {
    enrolled.push(courseId);
    localStorage.setItem(ENROLLED_KEY, JSON.stringify(enrolled));
  }
}

function requestCourse(courseId, courseName) {
  const user = typeof getUser === 'function' ? getUser() : null;
  if (!user) {
    window.location.href = 'login.html';
    return;
  }

  const modal = document.getElementById('courseModal');
  const content = document.getElementById('courseModalContent');
  if (!modal || !content) return;

  const alreadyEnrolled = isEnrolled(courseId);

  if (alreadyEnrolled) {
    content.innerHTML =
      '<h2 style="margin-bottom:16px;">Already Enrolled!</h2>' +
      '<div class="course-enrolled">' +
        '<i class="fas fa-check-circle"></i>' +
        '<strong>You are enrolled in "' + escapeHtml(courseName) + '"</strong>' +
        '<p style="color:rgba(255,255,255,0.9);margin-top:6px;">Continue your learning from your dashboard.</p>' +
      '</div>' +
      '<div style="display:flex;gap:12px;margin-top:20px;justify-content:flex-end;">' +
        '<button class="btn btn-outline" onclick="closeCourseModal()">Close</button>' +
        '<a href="dashboard.html" class="btn btn-primary">Go to Dashboard</a>' +
      '</div>';
  } else {
    content.innerHTML =
      '<h2 style="margin-bottom:16px;">Join Course</h2>' +
      '<div style="background:var(--bg-alt);border:1px solid var(--border);border-radius:12px;padding:20px;margin-bottom:20px;">' +
        '<h3>' + escapeHtml(courseName) + '</h3>' +
        '<p style="margin-top:8px;font-size:0.9rem;">You\'re about to join this course. Once confirmed, it will appear in your dashboard and you can start learning right away.</p>' +
      '</div>' +
      '<p style="font-size:0.85rem;margin-bottom:16px;color:var(--text-secondary);">Enrolling as: <strong>' + escapeHtml(user.displayName || user.email) + '</strong></p>' +
      '<div style="display:flex;gap:12px;justify-content:flex-end;">' +
        '<button class="btn btn-outline" onclick="closeCourseModal()">Cancel</button>' +
        '<button class="btn btn-primary" onclick="confirmEnroll(\'' + escapeHtml(courseId) + '\',\'' + escapeHtml(courseName) + '\')">Confirm Enrollment</button>' +
      '</div>';
  }

  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function confirmEnroll(courseId, courseName) {
  enrollInCourse(courseId);

  // Update stats
  const user = typeof getUser === 'function' ? getUser() : null;
  if (user) {
    try {
      const stats = JSON.parse(localStorage.getItem('sat_stats_' + user.uid) || '{}');
      stats.enrolledCourses = getEnrolled().length;
      localStorage.setItem('sat_stats_' + user.uid, JSON.stringify(stats));

      // Log activity
      const actKey = 'sat_activity_' + user.uid;
      const activity = JSON.parse(localStorage.getItem(actKey) || '[]');
      activity.unshift({ type: 'course', title: 'Enrolled in ' + courseName, timestamp: Date.now() });
      localStorage.setItem(actKey, JSON.stringify(activity.slice(0, 20)));
    } catch (e) {}
  }

  const content = document.getElementById('courseModalContent');
  if (content) {
    content.innerHTML =
      '<div style="text-align:center;padding:20px 0;">' +
        '<div style="font-size:3rem;color:var(--success);margin-bottom:12px;"><i class="fas fa-check-circle"></i></div>' +
        '<h2>You\'re In!</h2>' +
        '<p style="margin:12px 0;">You have successfully enrolled in <strong>' + escapeHtml(courseName) + '</strong>.</p>' +
        '<p style="font-size:0.9rem;color:var(--text-secondary);">Head to your dashboard to start learning.</p>' +
        '<div style="display:flex;gap:12px;justify-content:center;margin-top:24px;">' +
          '<button class="btn btn-outline" onclick="closeCourseModal()">Stay Here</button>' +
          '<a href="dashboard.html" class="btn btn-primary">Go to Dashboard</a>' +
        '</div>' +
      '</div>';
  }

  // Update button on course card
  const card = document.querySelector('.course-card[data-id="' + courseId + '"]');
  if (card) {
    const btn = card.querySelector('button');
    if (btn) {
      btn.innerHTML = '<i class="fas fa-check"></i> Enrolled';
      btn.style.background = 'var(--success)';
      btn.style.borderColor = 'var(--success)';
    }
  }
}

function closeCourseModal() {
  const modal = document.getElementById('courseModal');
  if (modal) modal.classList.add('hidden');
  document.body.style.overflow = '';
}

// Mark already-enrolled courses on load
document.addEventListener('DOMContentLoaded', function () {
  const overlay = document.getElementById('courseModal');
  if (overlay) {
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeCourseModal();
    });
  }

  const enrolled = getEnrolled();
  enrolled.forEach(function (courseId) {
    const card = document.querySelector('.course-card[data-id="' + courseId + '"]');
    if (card) {
      const btn = card.querySelector('button');
      if (btn) {
        btn.innerHTML = '<i class="fas fa-check"></i> Enrolled';
        btn.style.background = 'var(--success)';
        btn.style.borderColor = 'var(--success)';
      }
    }
  });
});

function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}
