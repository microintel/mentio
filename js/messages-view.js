/* Stage 8 – Messaging (UI).
   Routes: messages (conversation list) · messages/<conversationId> (chat; full screen on mobile) */

const MessagesView = (() => {
  const esc = escapeHtml, icon = n => `<i data-lucide="${n}"></i>`;
  const role = () => state.user.roleKey;
  const ui = { q:'' };           // conversation search (kept for the session)
  const drafts = {};              // unsent text per conversation, so a refresh never loses what you typed
  let typingFor = null;           // conversation where the simulated reply is "typing"
  let firstUnreadId = null;       // message the "New messages" divider sits above
  const isDesktop = () => window.matchMedia('(min-width: 769px)').matches;

  const personOf = (c, actor = currentActor()) => actor.role === 'mentor' ? getMentee(c.menteeId) : getMentor(c.mentorId);
  const subtitleOf = p => p ? (p.jobTitle || p.title || p.department || '') : '';

  /* ---------- Times ---------- */
  const clock = iso => new Date(iso).toLocaleTimeString('en-US', { hour:'numeric', minute:'2-digit' });
  const dayDiff = iso => { const d = new Date(iso); d.setHours(0, 0, 0, 0); return Math.round((new Date().setHours(0, 0, 0, 0) - d) / 864e5); };
  const dayLabel = iso => { const n = dayDiff(iso); return n <= 0 ? 'Today' : n === 1 ? 'Yesterday' : new Date(iso).toLocaleDateString('en-US', { weekday:'long', month:'short', day:'numeric' }); };
  /* Short time for the conversation list: clock today, "Yesterday", weekday, or date */
  const listTime = iso => { const n = dayDiff(iso); return n <= 0 ? clock(iso) : n === 1 ? 'Yesterday' : n < 7 ? new Date(iso).toLocaleDateString('en-US', { weekday:'short' }) : new Date(iso).toLocaleDateString('en-US', { month:'short', day:'numeric' }); };
  const stamp24 = iso => new Date(iso).toLocaleString('en-US', { weekday:'long', month:'long', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit' });

  /* ---------- Markup ---------- */
  function convItem(c, selectedId){
    const p = personOf(c), actor = currentActor(), mine = c.last && c.last.senderRole === actor.role;
    const preview = c.last ? `${mine ? 'You: ' : ''}${c.last.text}` : 'No messages yet. Say hello!';
    return `<button type="button" class="conv-item ${c.id === selectedId ? 'active' : ''} ${c.unread ? 'unread' : ''}" data-ms="open" data-id="${c.id}" role="listitem" ${c.id === selectedId ? 'aria-current="true"' : ''}>
      ${MUI.avatar(p, '')}
      <span class="conv-body">
        <span class="conv-top"><strong>${esc(p.name)}</strong>${c.last ? `<span class="conv-time">${esc(listTime(c.last.createdAt))}</span>` : ''}</span>
        <span class="conv-bottom"><span class="conv-preview">${esc(preview)}</span>${c.unread ? `<span class="conv-badge" aria-label="${c.unread} unread">${c.unread}</span>` : ''}</span>
        ${c.active ? '' : '<span class="conv-ended">Mentorship ended</span>'}
      </span></button>`;
  }

  function renderList(selectedId){
    const root = $('#msList'); if (!root) return;
    const actor = currentActor(), all = Messages.conversationsFor(actor), q = ui.q.trim().toLowerCase();
    const list = !q ? all : all.filter(c => {
      const p = personOf(c);
      return q.split(/\s+/).every(w => `${p.name} ${subtitleOf(p)}`.toLowerCase().includes(w) || Messages.forConv(c.id).some(m => m.text.toLowerCase().includes(w)));
    });
    root.innerHTML = list.length ? list.map(c => convItem(c, selectedId)).join('')
      : `<div class="conv-empty">${all.length ? `${icon('search-x')}<strong>No conversations match</strong><span class="muted small">Try a different name or word.</span>`
        : `${icon('message-square')}<strong>No conversations yet</strong><span class="muted small">${role() === 'mentee' ? 'Once you have a mentor you can message them here.' : 'Once you have a mentee you can message them here.'}</span>`}</div>`;
    $('#msCount').textContent = all.length ? `${MUI.plural(list.length, 'conversation')}${q ? ` of ${all.length}` : ''}` : '';
    refreshIcons();
  }

  function bubble(m, actor, lastMineId){
    const mine = m.senderRole === actor.role;
    return `<div class="msg-row ${mine ? 'mine' : 'theirs'}" data-msg="${m.id}">
      <div class="bubble"><span class="bubble-text">${esc(m.text)}</span>
        <span class="bubble-meta"><time datetime="${esc(m.createdAt)}" title="${esc(stamp24(m.createdAt))}">${esc(clock(m.createdAt))}</time>${mine && m.id === lastMineId ? `<span class="bubble-seen">${m.readAt ? icon('check-check') + 'Seen' : icon('check') + 'Sent'}</span>` : ''}</span>
      </div></div>`;
  }

  function threadHtml(conv, actor){
    const msgs = Messages.forConv(conv.id);
    if (!msgs.length) return `<div class="msg-intro">${icon('message-circle')}<strong>Start the conversation</strong><span class="muted small">Send a first message to ${esc(personOf(conv).name)}.</span></div>`;
    const lastMine = [...msgs].reverse().find(m => m.senderRole === actor.role), out = [];
    let day = '';
    msgs.forEach(m => {
      const d = dayLabel(m.createdAt);
      if (d !== day){ day = d; out.push(`<div class="msg-day"><span>${esc(d)}</span></div>`); }
      if (m.id === firstUnreadId) out.push('<div class="msg-new" role="separator"><span>New messages</span></div>');
      out.push(bubble(m, actor, lastMine && lastMine.id));
    });
    return out.join('');
  }

  function chatPanel(conv){
    const actor = currentActor(), p = personOf(conv, actor);
    return `
      <header class="msg-head">
        <button type="button" class="icon-btn msg-back" data-go="messages" aria-label="Back to conversations">${icon('arrow-left')}</button>
        ${MUI.avatar(p, '')}
        <div class="msg-head-body"><strong>${esc(p.name)}</strong><span class="muted small">${esc(subtitleOf(p))}${conv.active ? '' : ' · Mentorship ended'}</span></div>
        <span class="msg-sim" title="There is no server: replies are simulated in your browser for this demo.">${icon('bot')}<span>Simulated replies</span></span>
      </header>
      <div class="msg-scroll" id="msScroll" role="log" aria-live="polite" aria-label="Messages with ${esc(p.name)}" tabindex="0">
        <div id="msThread">${threadHtml(conv, actor)}</div>
        <div class="msg-row theirs typing" id="msTyping" ${typingFor === conv.id ? '' : 'hidden'}><div class="bubble"><span class="typing-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="tv-sr">${esc(p.name)} is typing</span></div></div>
      </div>
      ${conv.active ? `<form class="msg-composer" id="msForm" novalidate>
          <label class="tv-sr" for="msInput">Message to ${esc(p.name)}</label>
          <textarea id="msInput" class="input" rows="1" maxlength="${MESSAGE_MAX}" placeholder="Write a message…" autocomplete="off"></textarea>
          <button type="submit" class="btn btn-primary msg-send" id="msSend" aria-label="Send message" disabled>${icon('send')}<span>Send</span></button>
        </form>
        <p class="msg-hint muted small" id="msHint">Press Enter to send, Shift + Enter for a new line.</p>`
        : '<p class="msg-ended note-box">This mentorship has ended, so this conversation is read-only.</p>'}`;
  }

  function page(convId){
    const actor = currentActor(), meta = pageMeta(role(), 'messages'), convs = Messages.conversationsFor(actor);
    const conv = convId ? Messages.conversation(convId, actor) : null;
    if (convId && !conv) return `<div data-ms-root="missing">${MUI.empty('search-x', 'Conversation not found', 'It may not exist, or you may not have access to it.', `<button type="button" class="btn btn-secondary" data-go="messages">${icon('arrow-left')}Back to Messages</button>`)}</div>`;
    return `<div data-ms-root="${conv ? 'chat' : 'list'}" data-id="${conv ? conv.id : ''}">
      <div class="page-head"><div><h1>Messages</h1><p>${esc(meta.sub)}</p></div></div>
      <div class="card msg-layout ${conv ? 'has-chat' : ''}">
        <aside class="msg-list" aria-label="Conversations">
          <div class="msg-search"><div class="input-wrap dir-search">${icon('search')}<input id="msSearch" class="input" type="search" autocomplete="off" aria-label="Search conversations" placeholder="Search conversations" value="${esc(ui.q)}"></div>
            <p class="muted small" id="msCount" aria-live="polite"></p></div>
          <div id="msList" role="list"></div>
        </aside>
        <section class="msg-chat" id="msChat" aria-label="Chat">${conv ? chatPanel(conv)
          : `<div class="msg-placeholder">${icon('messages-square')}<strong>${convs.length ? 'Select a conversation' : 'No conversations yet'}</strong><span class="muted small">${convs.length ? 'Choose someone from the list to read and send messages.' : 'Conversations start once you have a mentorship.'}</span></div>`}</section>
      </div></div>`;
  }

  /* ---------- Behaviour ---------- */
  const scrollDown = () => { const s = $('#msScroll'); if (s) s.scrollTop = s.scrollHeight; };

  /* The unread counts changed: sidebar, bell and the list */
  function afterReadChange(convId){
    Chrome.refresh();
    renderList(convId);
  }

  function redrawThread(convId){
    const conv = Messages.conversation(convId); if (!conv || !$('#msThread')) return;
    const keep = $('#msScroll'), nearBottom = keep ? keep.scrollHeight - keep.scrollTop - keep.clientHeight < 80 : true;
    $('#msThread').innerHTML = threadHtml(conv, currentActor());
    $('#msTyping').hidden = typingFor !== convId;
    refreshIcons();
    if (nearBottom) scrollDown();
  }

  function send(convId){
    const ta = $('#msInput'); if (!ta) return;
    const res = Messages.send(convId, ta.value);
    if (!res.ok){ Toast.show('Couldn’t send', res.error, 'error'); return; }
    ta.value = ''; drafts[convId] = ''; autosize(ta); updateSend();
    firstUnreadId = null;
    redrawThread(convId); scrollDown();
    renderList(convId);
    simulateReply(convId, res.message.text);
    ta.focus();
  }

  /* There is no server: after a short "typing" pause the other person answers from a small set of canned replies */
  function simulateReply(convId, text){
    const actor = currentActor(), delay = 1400 + Math.random() * 1600;
    typingFor = convId;
    const t = $('#msTyping'); if (t){ t.hidden = false; scrollDown(); }
    setTimeout(() => {
      if (typingFor === convId) typingFor = null;
      const res = Messages.autoReply(convId, text, actor);
      if (!res.ok) { const tt = $('#msTyping'); if (tt) tt.hidden = true; return; }
      const sameUser = state.user && state.user.roleKey === actor.role;
      const viewing = sameUser && state.page === 'messages' && state.sub === convId;
      if (viewing){
        Messages.markRead(convId, actor);
        Notifications.markReadWhere(n => n.type === 'message' && n.ref === convId, actor);
        redrawThread(convId); scrollDown();
      } else if (sameUser && Prefs.toasts(Notifications.recipient(actor))){
        const p = personOf(res.conversation, actor);
        Toast.show(`New message from ${p.name}`, res.message.text.slice(0, 80), 'info');
      }
      if (sameUser){ Chrome.refresh(); if (state.page === 'messages') renderList(state.sub); else if (state.page === 'dashboard') navigate(state.route, false); }
    }, delay);
  }

  function autosize(ta){ ta.style.height = 'auto'; ta.style.height = `${Math.min(ta.scrollHeight, 130)}px`; }
  function updateSend(){ const ta = $('#msInput'), b = $('#msSend'); if (ta && b) b.disabled = !ta.value.trim(); }

  function mount(pageId, sub){
    const root = $('[data-ms-root]'); if (!root) return;
    const convId = root.dataset.id || null;
    renderList(convId);
    const search = $('#msSearch');
    if (search){ let timer; search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { ui.q = search.value.slice(0, 60); renderList(convId); }, 120); }); }
    root.addEventListener('click', e => { const el = e.target.closest('[data-ms="open"]'); if (el) navigate(`messages/${el.dataset.id}`); });
    if (!convId) return;

    /* Opening a conversation reads it: remember where the new messages start, then clear the counts */
    const actor = currentActor();
    const unread = Messages.forConv(convId).filter(m => Messages._isUnread(m, actor));
    firstUnreadId = unread.length ? unread[0].id : null;
    const changed = Messages.markRead(convId, actor) + Notifications.markReadWhere(n => n.type === 'message' && n.ref === convId, actor);
    if (changed) afterReadChange(convId);
    redrawThread(convId);
    const div = $('.msg-new'); if (div) div.scrollIntoView({ block:'center' }); else scrollDown();

    const ta = $('#msInput'), form = $('#msForm');
    if (!ta) return;
    ta.value = drafts[convId] || ''; autosize(ta); updateSend();
    ta.addEventListener('input', () => { drafts[convId] = ta.value; autosize(ta); updateSend(); });
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing){ e.preventDefault(); send(convId); } });
    form.addEventListener('submit', e => { e.preventDefault(); send(convId); });
    if (isDesktop()) ta.focus();
  }

  const api = {
    handles:id => id === 'messages', subs:id => id === 'messages',
    render:(id, sub) => page(sub), mount,
    titleFor(sub){ const c = Messages.conversation(sub); const p = c && personOf(c); return p ? `Chat with ${p.name}` : 'Conversation not found'; },
    /* Another tab changed messages: redraw the list and thread without losing the draft */
    liveRefresh(){
      if (state.page !== 'messages') return;
      const convId = state.sub; renderList(convId);
      if (convId && $('#msThread')){
        const actor = currentActor();
        if (Messages.markRead(convId, actor)) Notifications.markReadWhere(n => n.type === 'message' && n.ref === convId, actor);
        redrawThread(convId); Chrome.refresh();
      }
    }
  };
  PageViews.register(['messages'], api);
  return api;
})();
