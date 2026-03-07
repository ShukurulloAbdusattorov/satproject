/* ── COMMENTS.JS ──
   Persistent per-section comment threads using localStorage.
   Each section has its own key (e.g. 'overviewComments').
   ── */

const COMMENTS_PREFIX = 'sat_comments_';

function getComments(sectionId) {
  try {
    return JSON.parse(localStorage.getItem(COMMENTS_PREFIX + sectionId) || '[]');
  } catch { return []; }
}

function saveComments(sectionId, comments) {
  localStorage.setItem(COMMENTS_PREFIX + sectionId, JSON.stringify(comments));
}

function timeAgo(ts) {
  const diff = (Date.now() - ts) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return Math.floor(diff / 60) + 'm ago';
  if (diff < 86400) return Math.floor(diff / 3600) + 'h ago';
  return Math.floor(diff / 86400) + 'd ago';
}

function renderComments(sectionId) {
  const listId = sectionId + 'List';
  let list = document.getElementById(listId);
  // Fallback for video comments where the list element keeps its original ID
  if (!list && sectionId.startsWith('video_')) {
    list = document.getElementById('videoCommentsList');
  }
  if (!list) return;

  const comments = getComments(sectionId);
  if (comments.length === 0) {
    list.innerHTML = '<p style="text-align:center;padding:24px;color:var(--text-secondary);">No comments yet. Be the first to share your thoughts!</p>';
    return;
  }

  list.innerHTML = comments.map(function (c, idx) {
    const avatarHtml = c.photoURL
      ? '<img src="' + escapeHtml(c.photoURL) + '" alt="' + escapeHtml(c.author.charAt(0)) + '" />'
      : escapeHtml(c.author.charAt(0).toUpperCase());
    return '<div class="comment-item" data-idx="' + idx + '">' +
      '<div class="comment-header">' +
        '<div class="comment-author-avatar">' + avatarHtml + '</div>' +
        '<span class="comment-name">' + escapeHtml(c.author) + '</span>' +
        '<span class="comment-time">' + timeAgo(c.timestamp) + '</span>' +
      '</div>' +
      '<div class="comment-body">' + escapeHtml(c.text) + '</div>' +
      '<button class="comment-like-btn' + (c.liked ? ' liked' : '') + '" onclick="toggleLike(\'' + sectionId + '\',' + idx + ')">' +
        '<i class="fas fa-heart"></i> ' + (c.likes || 0) +
      '</button>' +
    '</div>';
  }).reverse().join('');
}

function loadComments(sectionId) {
  renderComments(sectionId);
}

function submitComment(e, sectionId) {
  e.preventDefault();

  const user = typeof getUser === 'function' ? getUser() : null;
  if (!user) {
    window.location.href = 'login.html';
    return;
  }

  // Find textarea by looking at all possible IDs
  const possibleIds = [
    'commentText', 'videoCommentText', 'practiceCommentText', 'coursesCommentText', 'courseDetailCommentText'
  ];
  let textarea = null;
  for (const id of possibleIds) {
    const el = document.getElementById(id);
    if (el && el.value.trim()) { textarea = el; break; }
  }
  if (!textarea || !textarea.value.trim()) return;

  const text = textarea.value.trim();
  if (text.length > 2000) {
    alert('Comment is too long. Max 2000 characters.'); return;
  }

  const comments = getComments(sectionId);
  comments.push({
    author: user.name || user.email,
    email: user.email,
    text: text,
    timestamp: Date.now(),
    likes: 0,
    liked: false
  });
  saveComments(sectionId, comments);
  textarea.value = '';
  renderComments(sectionId);
}

function toggleLike(sectionId, idx) {
  const user = typeof getUser === 'function' ? getUser() : null;
  if (!user) { window.location.href = 'login.html'; return; }

  const comments = getComments(sectionId);
  if (!comments[idx]) return;
  comments[idx].liked = !comments[idx].liked;
  comments[idx].likes = (comments[idx].likes || 0) + (comments[idx].liked ? 1 : -1);
  if (comments[idx].likes < 0) comments[idx].likes = 0;
  saveComments(sectionId, comments);
  renderComments(sectionId);
}

/* ── XSS PREVENTION ── */
function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}
