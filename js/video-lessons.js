/* ── VIDEO-LESSONS.JS ── */

function filterLessons() {
  const query = document.getElementById('lessonSearch').value.toLowerCase();
  const cards = document.querySelectorAll('.video-card');
  let visible = 0;
  cards.forEach(function (card) {
    const title = (card.dataset.title || '').toLowerCase();
    const infoText = card.querySelector('.video-info')?.textContent.toLowerCase() || '';
    const matches = title.includes(query) || infoText.includes(query);
    card.style.display = matches ? '' : 'none';
    if (matches) visible++;
  });
  const noResults = document.getElementById('noResults');
  if (noResults) noResults.classList.toggle('hidden', visible > 0);
}

function filterByCategory(btn, cat) {
  document.querySelectorAll('.filter-btn').forEach(function (b) { b.classList.remove('active'); });
  btn.classList.add('active');
  document.querySelectorAll('.video-card').forEach(function (card) {
    if (cat === 'all' || card.dataset.cat === cat) {
      card.style.display = '';
    } else {
      card.style.display = 'none';
    }
  });
  const search = document.getElementById('lessonSearch');
  if (search) search.value = '';
  const noResults = document.getElementById('noResults');
  if (noResults) noResults.classList.add('hidden');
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
