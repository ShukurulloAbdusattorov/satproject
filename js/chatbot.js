/* ── CHATBOT.JS — AI chatbot widget ── */
(function () {
  var user = typeof getUser === 'function' ? getUser() : null;

  // Create floating button
  var fab = document.createElement('button');
  fab.id = 'chatFab';
  fab.innerHTML = '<i class="fas fa-robot"></i>';
  fab.title = 'AI Study Assistant';
  fab.setAttribute('aria-label', 'Open AI chatbot');
  fab.style.cssText = 'position:fixed;bottom:24px;right:24px;width:56px;height:56px;border-radius:50%;background:var(--primary,#6C63FF);color:#fff;border:none;cursor:pointer;font-size:1.4rem;z-index:9999;box-shadow:0 4px 20px rgba(0,0,0,.25);display:flex;align-items:center;justify-content:center;transition:transform .2s;';
  document.body.appendChild(fab);

  // Create chat panel
  var panel = document.createElement('div');
  panel.id = 'chatPanel';
  panel.style.cssText = 'position:fixed;bottom:90px;right:24px;width:380px;max-height:520px;background:var(--bg-card,#fff);border:1px solid var(--border,#e5e7eb);border-radius:16px;box-shadow:0 8px 40px rgba(0,0,0,.18);z-index:9999;display:none;flex-direction:column;overflow:hidden;';
  panel.innerHTML =
    '<div style="padding:16px 20px;background:var(--primary,#6C63FF);color:#fff;display:flex;align-items:center;justify-content:space-between;border-radius:16px 16px 0 0">' +
      '<div style="display:flex;align-items:center;gap:10px"><i class="fas fa-robot" style="font-size:1.2rem"></i><div><strong style="font-size:.95rem">SAT Study Assistant</strong><br><small style="opacity:.8">Powered by AI</small></div></div>' +
      '<button onclick="document.getElementById(\'chatPanel\').style.display=\'none\'" style="background:none;border:none;color:#fff;cursor:pointer;font-size:1.1rem"><i class="fas fa-times"></i></button>' +
    '</div>' +
    '<div id="chatMessages" style="flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:10px;min-height:280px;max-height:360px">' +
      '<div class="chat-msg bot" style="align-self:flex-start;background:var(--bg-alt,#f3f4f6);padding:10px 14px;border-radius:12px 12px 12px 4px;font-size:.88rem;max-width:85%;line-height:1.5">' +
        'Hi! I\'m your SAT study assistant. Ask me anything about SAT prep — math problems, reading strategies, or study tips! 📚' +
      '</div>' +
    '</div>' +
    '<div style="padding:12px 16px;border-top:1px solid var(--border,#e5e7eb);display:flex;gap:8px">' +
      '<input type="text" id="chatInput" placeholder="Ask about SAT..." style="flex:1;border:1px solid var(--border,#e5e7eb);border-radius:8px;padding:8px 12px;font-size:.9rem;background:var(--bg-alt,#f9fafb);color:var(--text,#111);font-family:inherit" />' +
      '<button id="chatSendBtn" onclick="sendChatMessage()" style="background:var(--primary,#6C63FF);color:#fff;border:none;border-radius:8px;padding:8px 14px;cursor:pointer;font-size:.9rem"><i class="fas fa-paper-plane"></i></button>' +
    '</div>';
  document.body.appendChild(panel);

  fab.addEventListener('click', function () {
    var p = document.getElementById('chatPanel');
    p.style.display = p.style.display === 'none' ? 'flex' : 'none';
    if (p.style.display === 'flex') {
      document.getElementById('chatInput').focus();
    }
  });

  var chatInput = document.getElementById('chatInput');
  chatInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); sendChatMessage(); }
  });

  window.sendChatMessage = async function () {
    var input = document.getElementById('chatInput');
    var text = input.value.trim();
    if (!text) return;

    var u = typeof getUser === 'function' ? getUser() : null;
    if (!u) {
      addChatMsg('Please log in to use the AI assistant.', 'bot');
      return;
    }

    addChatMsg(text, 'user');
    input.value = '';
    var sendBtn = document.getElementById('chatSendBtn');
    sendBtn.disabled = true;

    var typingEl = addChatMsg('Thinking…', 'bot');

    try {
      var res = await api.post('/chat', { message: text });
      typingEl.textContent = res.reply || 'Sorry, I could not generate a response.';
    } catch (err) {
      typingEl.textContent = 'Sorry, something went wrong. Please try again.';
    } finally {
      sendBtn.disabled = false;
      input.focus();
    }
  };

  function addChatMsg(text, role) {
    var msgs = document.getElementById('chatMessages');
    var div = document.createElement('div');
    div.style.cssText = role === 'user'
      ? 'align-self:flex-end;background:var(--primary,#6C63FF);color:#fff;padding:10px 14px;border-radius:12px 12px 4px 12px;font-size:.88rem;max-width:85%;line-height:1.5;white-space:pre-wrap'
      : 'align-self:flex-start;background:var(--bg-alt,#f3f4f6);padding:10px 14px;border-radius:12px 12px 12px 4px;font-size:.88rem;max-width:85%;line-height:1.5;white-space:pre-wrap';
    div.textContent = text;
    msgs.appendChild(div);
    msgs.scrollTop = msgs.scrollHeight;
    return div;
  }
})();
