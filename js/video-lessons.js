/* ── VIDEO-LESSONS.JS ── */

let allVideos = [];
let currentFilter = 'all';

async function loadVideos() {
  const grid = document.getElementById('videoGrid');
  try {
    const res = await api.get('/videos');
    allVideos = res.videos || res || [];
    renderVideoGrid(allVideos);
  } catch {
    grid.innerHTML = '<p style="color:var(--text-secondary)">Could not load videos.</p>';
  }
}

function escapeVideoHtml(str) {
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}

function renderVideoGrid(videos) {
  const grid = document.getElementById('videoGrid');
  const noResults = document.getElementById('noResults');
  if (!videos.length) {
    grid.innerHTML = '<p style="color:var(--text-secondary)">No videos available yet.</p>';
    if (noResults) noResults.classList.add('hidden');
    return;
  }
  grid.innerHTML = videos.map(function (v) {
    const cat = (v.category || 'math').toLowerCase();
    const ytId = escapeVideoHtml(v.youtube_id || '');
    const title = escapeVideoHtml(v.title || 'Untitled');
    const desc = escapeVideoHtml(v.description || '');
    const dur = escapeVideoHtml(v.duration || '');
    return '<div class="video-card" data-cat="' + cat + '" data-title="' + title + '">' +
      '<div class="video-thumb" onclick="openVideo(\'' + ytId + '\',\'' + title.replace(/'/g, "\\'") + '\')">' +
        '<img src="https://img.youtube.com/vi/' + ytId + '/mqdefault.jpg" alt="' + title + '" />' +
        '<div class="play-overlay"><i class="fas fa-play-circle"></i></div>' +
        (dur ? '<span class="video-duration">' + dur + '</span>' : '') +
      '</div>' +
      '<div class="video-info">' +
        '<span class="video-tag ' + cat + '">' + cat.charAt(0).toUpperCase() + cat.slice(1) + '</span>' +
        '<h3>' + title + '</h3>' +
        '<p>' + desc + '</p>' +
      '</div>' +
    '</div>';
  }).join('');
  if (noResults) noResults.classList.add('hidden');
  // Re-apply guest lock overlays
  const user = typeof getUser === 'function' ? getUser() : null;
  if (!user) addGuestLocks();
}

function addGuestLocks() {
  document.querySelectorAll('.video-thumb').forEach(function (thumb) {
    if (thumb.querySelector('.lock-overlay')) return;
    const lock = document.createElement('div');
    lock.className = 'lock-overlay';
    lock.style.cssText = 'position:absolute;inset:0;background:rgba(10,20,50,.55);display:flex;align-items:center;justify-content:center;border-radius:inherit;';
    lock.innerHTML = '<i class="fas fa-lock" style="font-size:2rem;color:#fff;"></i>';
    thumb.style.position = 'relative';
    thumb.appendChild(lock);
  });
}

function filterLessons() {
  const query = document.getElementById('lessonSearch').value.toLowerCase();
  let filtered = allVideos;
  if (currentFilter !== 'all') {
    filtered = filtered.filter(function (v) { return (v.category || '').toLowerCase() === currentFilter; });
  }
  if (query) {
    filtered = filtered.filter(function (v) {
      return (v.title || '').toLowerCase().includes(query) || (v.description || '').toLowerCase().includes(query);
    });
  }
  renderVideoGrid(filtered);
  const noResults = document.getElementById('noResults');
  if (noResults) noResults.classList.toggle('hidden', filtered.length > 0);
}

function filterByCategory(btn, cat) {
  document.querySelectorAll('.filter-btn').forEach(function (b) { b.classList.remove('active'); });
  btn.classList.add('active');
  currentFilter = cat;
  const search = document.getElementById('lessonSearch');
  if (search) search.value = '';
  filterLessons();
}

function openVideo(videoId, title) {
  const user = typeof getUser === 'function' ? getUser() : null;
  if (!user) {
    document.getElementById('loginPromptModal').classList.remove('hidden');
    return;
  }

  const modal = document.getElementById('videoModal');
  const iframe = document.getElementById('videoIframe');
  const titleEl = document.getElementById('videoModalTitle');
  if (!modal || !iframe) return;

  iframe.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(videoId) + '?autoplay=1&rel=0';
  if (titleEl) titleEl.textContent = title || '';
  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';

  // Load comments for this specific video
  const videoCommentsList = document.getElementById('videoCommentsList');
  if (videoCommentsList) {
    const videoSectionId = 'video_' + videoId;
    loadComments(videoSectionId);
    const form = document.getElementById('videoCommentForm');
    if (form) {
      form.onsubmit = function (e) {
        const ta = document.getElementById('videoCommentText');
        submitCommentFromVideo(e, videoSectionId, ta, videoCommentsList, videoId);
      };
    }
  }

  // Auth state for modal comment form
  const guestPrompt = document.getElementById('videoGuestPrompt');
  const commentForm = document.getElementById('videoCommentForm');
  if (user) {
    if (guestPrompt) guestPrompt.classList.add('hidden');
    if (commentForm) commentForm.classList.remove('hidden');
    const avatar = document.getElementById('videoCommenterAvatar');
    if (avatar) avatar.textContent = (user.name || user.email || 'U').charAt(0).toUpperCase();
  } else {
    if (guestPrompt) guestPrompt.classList.remove('hidden');
    if (commentForm) commentForm.classList.add('hidden');
  }

  logActivity('video', title);
}

function closeVideo() {
  const modal = document.getElementById('videoModal');
  const iframe = document.getElementById('videoIframe');
  if (modal) modal.classList.add('hidden');
  if (iframe) iframe.src = '';
  document.body.style.overflow = '';
}

function logActivity(type, title) {
  const user = typeof getUser === 'function' ? getUser() : null;
  if (!user) return;
  const key = 'sat_activity_' + user.id;
  try {
    const activity = JSON.parse(localStorage.getItem(key) || '[]');
    activity.unshift({ type, title, timestamp: Date.now() });
    localStorage.setItem(key, JSON.stringify(activity.slice(0, 20)));
    const stats = JSON.parse(localStorage.getItem('sat_stats_' + user.id) || '{}');
    if (type === 'video') stats.videosWatched = (stats.videosWatched || 0) + 1;
    localStorage.setItem('sat_stats_' + user.id, JSON.stringify(stats));
  } catch (e) {}
}

document.addEventListener('DOMContentLoaded', function () {
  loadVideos();

  const user = typeof getUser === 'function' ? getUser() : null;
  if (!user) document.getElementById('guestBanner').style.display = 'block';

  const overlay = document.getElementById('videoModal');
  if (overlay) {
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeVideo();
    });
  }
});

function submitCommentFromVideo(e, sectionId, textarea, listEl, videoId) {
  e.preventDefault();
  const user = typeof getUser === 'function' ? getUser() : null;
  if (!user) { window.location.href = 'login.html'; return; }

  const text = textarea ? textarea.value.trim() : '';
  if (!text) return;
  if (text.length > 2000) { alert('Comment is too long. Max 2000 characters.'); return; }

  const COMMENTS_PREFIX = 'sat_comments_';
  let comments = [];
  try { comments = JSON.parse(localStorage.getItem(COMMENTS_PREFIX + sectionId) || '[]'); } catch { comments = []; }
  comments.push({
    author: user.name || user.email,
    email: user.email,
    text: text,
    timestamp: Date.now(),
    likes: 0,
    liked: false
  });
  localStorage.setItem(COMMENTS_PREFIX + sectionId, JSON.stringify(comments));
  if (textarea) textarea.value = '';
  loadComments(sectionId);
}

function loadComments(sectionId) {
  const listEl = document.getElementById('videoCommentsList');
  if (listEl) {
    const originalId = listEl.id;
    listEl.id = sectionId + 'List';
    if (typeof renderComments === 'function') renderComments(sectionId);
    listEl.id = originalId;
  } else {
    if (typeof renderComments === 'function') renderComments(sectionId);
  }
}
