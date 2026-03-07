/* ── COURSES.JS — API-based course listing and join flow ── */

const BANNERS = [
  'linear-gradient(135deg,#6C63FF,#A78BFA)',
  'linear-gradient(135deg,#3B82F6,#06B6D4)',
  'linear-gradient(135deg,#F59E0B,#EF4444)',
  'linear-gradient(135deg,#10B981,#3B82F6)',
  'linear-gradient(135deg,#EF4444,#F97316)',
  'linear-gradient(135deg,#8B5CF6,#EC4899)',
];
const BANNER_ICONS = ['🎓','📐','📖','🚀','⚡','🏆'];

function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#x27;');
}

function fmtPrice(course) {
  if (course.is_free) return '<span class="price-badge free">FREE</span>';
  const amt = new Intl.NumberFormat('en-US',{style:'currency',currency:course.currency||'USD'}).format(course.price);
  return `<span class="price-badge paid">${amt}</span>`;
}

function enrollmentStatusHtml(status) {
  if (!status) return '';
  const map = {
    pending:  '<p class="enroll-status pending" style="margin-top:8px;font-size:.85rem;color:#f59e0b">⏳ Awaiting admin approval</p>',
    approved: '<p class="enroll-status approved" style="margin-top:8px;font-size:.85rem;color:#22c55e">✅ You are enrolled</p>',
    rejected: '<p class="enroll-status rejected" style="margin-top:8px;font-size:.85rem;color:#ef4444">❌ Request rejected</p>',
  };
  return map[status] || '';
}

function buildCourseCard(course, enrollment) {
  const idx      = ((course.banner_index || 1) - 1) % BANNERS.length;
  const gradient = BANNERS[idx];
  const icon     = BANNER_ICONS[idx];
  const tags     = Array.isArray(course.tags) ? course.tags : [];
  const es       = enrollment ? enrollment.status : null;

  let actionBtn = '';
  if (es === 'approved') {
    actionBtn = `<button class="btn btn-primary btn-full mt-12" disabled>✅ Enrolled</button>`;
  } else if (es === 'pending') {
    actionBtn = `<button class="btn btn-outline btn-full mt-12" disabled>⏳ Pending Approval</button>`;
  } else if (course.is_free) {
    actionBtn = `<button class="btn btn-primary btn-full mt-12" onclick="requestCourse('${course.id}','${escapeHtml(course.title)}',false)"><i class="fas fa-paper-plane"></i> Request to Join</button>`;
  } else {
    const amt = new Intl.NumberFormat('en-US',{style:'currency',currency:course.currency||'USD'}).format(course.price);
    actionBtn = `<button class="btn btn-primary btn-full mt-12" onclick="requestCourse('${course.id}','${escapeHtml(course.title)}',true)"><i class="fas fa-credit-card"></i> Pay ${amt} &amp; Join</button>`;
  }

  return `
    <div class="course-card" data-id="${course.id}">
      <div class="course-banner" style="background:${gradient};position:relative">
        <span class="course-level">${escapeHtml(course.level)}</span>
        <span style="position:absolute;right:16px;bottom:10px;font-size:2rem;opacity:.3">${icon}</span>
      </div>
      <div class="course-body">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:6px">
          <h3 style="flex:1">${escapeHtml(course.title)}</h3>
          ${fmtPrice(course)}
        </div>
        <p>${escapeHtml(course.description || '')}</p>
        <div class="course-meta">
          <span><i class="fas fa-video"></i> ${course.total_lessons} Lessons</span>
          <span><i class="fas fa-clock"></i> ${course.total_hours}h</span>
          <span><i class="fas fa-users"></i> ${(course.enrolled_count||0).toLocaleString()} Students</span>
        </div>
        <div class="course-tags">${tags.map(t=>`<span class="video-tag">${escapeHtml(t)}</span>`).join('')}</div>
        ${enrollmentStatusHtml(es)}
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${actionBtn}
          <a href="course.html?id=${course.id}" class="btn btn-outline btn-full mt-12" style="text-decoration:none;text-align:center"><i class="fas fa-eye"></i> View Details</a>
        </div>
      </div>
    </div>`;
}

/* ── Request to join (free) or redirect to payment (paid) ── */
async function requestCourse(courseId, courseName, requiresPayment) {
  const user = typeof getUser === 'function' ? getUser() : null;
  if (!user) { window.location.href = 'login.html'; return; }

  if (requiresPayment) {
    window.location.href = `/payment.html?course=${encodeURIComponent(courseId)}`;
    return;
  }

  // Free course — show confirm modal
  const modal   = document.getElementById('courseModal');
  const content = document.getElementById('courseModalContent');
  if (!modal || !content) return;

  content.innerHTML = `
    <h2 style="margin-bottom:16px">Request to Join</h2>
    <div style="background:var(--bg-alt);border:1px solid var(--border);border-radius:12px;padding:20px;margin-bottom:20px">
      <h3>${escapeHtml(courseName)}</h3>
      <p style="margin-top:8px;font-size:.9rem">This is a <strong>free course</strong>. Your request will be reviewed by an admin — you'll get a notification once approved!</p>
    </div>
    <p style="font-size:.85rem;margin-bottom:16px;color:var(--text-secondary)">Requesting as: <strong>${escapeHtml(user.name || user.email)}</strong></p>
    <div style="display:flex;gap:12px;justify-content:flex-end">
      <button class="btn btn-outline" onclick="closeCourseModal()">Cancel</button>
      <button class="btn btn-primary" id="confirmJoinBtn" onclick="submitJoinRequest('${courseId}','${escapeHtml(courseName)}')">
        <i class="fas fa-paper-plane"></i> Submit Request
      </button>
    </div>`;
  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

async function submitJoinRequest(courseId, courseName) {
  const btn = document.getElementById('confirmJoinBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Submitting…'; }
  try {
    const res = await fetch(`/api/courses/${courseId}/join-request`, {
      method: 'POST',
      headers: { 'Content-Type':'application/json', Authorization:`Bearer ${localStorage.getItem('sat_token')||''}` },
      credentials: 'include',
    });
    const d = await res.json();
    if (!res.ok) throw new Error(d.error || 'Request failed.');

    const content = document.getElementById('courseModalContent');
    if (content) {
      content.innerHTML = `
        <div style="text-align:center;padding:20px 0">
          <div style="font-size:3rem;margin-bottom:12px">🎉</div>
          <h2>Request Submitted!</h2>
          <p style="margin:12px 0">Your request to join <strong>${escapeHtml(courseName)}</strong> is pending admin approval.</p>
          <p style="font-size:.9rem;color:var(--text-secondary)">Check your notifications for updates.</p>
          <div style="margin-top:24px"><button class="btn btn-primary" onclick="closeCourseModal();location.reload()">OK</button></div>
        </div>`;
    }
  } catch (err) {
    if (btn) { btn.disabled = false; btn.textContent = 'Submit Request'; }
    const el = document.getElementById('courseModalContent');
    if (el) el.insertAdjacentHTML('beforeend', `<p style="color:#ef4444;margin-top:12px">${escapeHtml(err.message)}</p>`);
  }
}

function closeCourseModal() {
  const modal = document.getElementById('courseModal');
  if (modal) modal.classList.add('hidden');
  document.body.style.overflow = '';
}

/* ── Load and render all courses from API ── */
async function loadAndRenderCourses() {
  const allList = document.getElementById('allCoursesList');
  if (!allList) return;
  allList.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:40px;color:var(--text-secondary)">Loading courses…</div>';

  try {
    const { courses } = await fetch('/api/courses').then(r => r.json());

    let enrollmentMap = {};
    const token = localStorage.getItem('sat_token');
    if (token) {
      try {
        const ed = await fetch('/api/courses/user/my-enrollments', {
          headers: { Authorization: `Bearer ${token}` }, credentials: 'include',
        }).then(r => r.json());
        (ed.enrollments || []).forEach(e => { enrollmentMap[e.course_id] = e; });
      } catch {}
    }

    // "My Courses" section
    const myCourses = courses.filter(c => enrollmentMap[c.id] && enrollmentMap[c.id].status === 'approved');
    const mySection = document.getElementById('myCoursesSection');
    const myList    = document.getElementById('myCoursesList');
    if (mySection && myList && myCourses.length) {
      mySection.style.display = '';
      myList.innerHTML = myCourses.map(c => buildCourseCard(c, enrollmentMap[c.id])).join('');
    }

    allList.innerHTML = courses.map(c => buildCourseCard(c, enrollmentMap[c.id] || null)).join('');
  } catch (err) {
    allList.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:40px;color:#ef4444">Failed to load courses: ${escapeHtml(err.message)}</div>`;
  }
}

document.addEventListener('DOMContentLoaded', function () {
  const overlay = document.getElementById('courseModal');
  if (overlay) overlay.addEventListener('click', e => { if (e.target === overlay) closeCourseModal(); });
  loadAndRenderCourses();
});
