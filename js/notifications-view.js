/* Stage 8 – Notifications (UI): notification center, bell dropdown, live badges and the dashboard sections.
   Routes: notifications */

/* ---------- Shared markup ---------- */
const NotificationsUI = (() => {
  const esc = escapeHtml;
  const icon = n => `<i data-lucide="${n}"></i>`;
  const meta = n => NOTIFICATION_TYPES[n.type] || NOTIFICATION_TYPES.task;
  const ago = iso => MentorshipStats.ago(iso);

  /* Round icon in the type's colour */
  const bubble = n => `<span class="notif-ico tone-${meta(n).tone || 'gray'}" aria-hidden="true">${icon(meta(n).icon)}</span>`;

  /* Open a notification: it counts as read, then we go to what it is about */
  function open(id){
    const res = Notifications.markRead(id);
    const n = res.ok ? res.notification : Notifications.get(id);
    Chrome.refresh();
    if (n && n.link) navigate(n.link);
    else if (state.page === 'notifications') NotificationsView.liveRefresh();
  }

  return { esc, icon, meta, ago, bubble, open };
})();

/* ---------- Header bell, nav badges ---------- */
const Chrome = {
  /* Redraw everything that shows a count: sidebar badges and the bell */
  refresh(){
    if (!state.user) return;
    renderNav();
    this.updateBell();
  },
  updateBell(){
    const badge = $('#bellCount'), btn = $('#bellBtn'); if (!badge || !btn || !state.user) return;
    const n = Notifications.unreadCount();
    badge.textContent = n > 9 ? '9+' : String(n);
    badge.hidden = n === 0;
    btn.setAttribute('aria-label', n ? `Notifications, ${n} unread` : 'Notifications');
    if ($('#bellDrop').classList.contains('open')) this.renderMenu();
  },
  renderMenu(){
    const menu = $('#notifMenu'); if (!menu || !state.user) return;
    const list = Notifications.forActor(), unread = list.filter(n => !n.readAt).length, shown = list.slice(0, 6);
    menu.innerHTML = `
      <div class="notif-head"><strong>Notifications</strong>${unread ? `<span class="badge badge-indigo">${unread} new</span>` : ''}
        <button type="button" class="btn btn-ghost btn-sm" data-nf="all-read" ${unread ? '' : 'disabled'}>Mark all read</button></div>
      <div class="notif-menu-list">${shown.length ? shown.map(n => `
        <button type="button" class="notif-item ${n.readAt ? '' : 'unread'}" data-nf="open" data-id="${n.id}">
          ${NotificationsUI.bubble(n)}
          <span class="notif-body"><strong>${NotificationsUI.esc(n.title)}</strong><span class="notif-text">${NotificationsUI.esc(n.text)}</span><span class="muted small">${NotificationsUI.ago(n.createdAt)}</span></span>
          ${n.readAt ? '' : '<span class="notif-dot" aria-label="Unread"></span>'}
        </button>`).join('') : `<div class="notif-empty">${NotificationsUI.icon('bell-off')}<strong>You’re all caught up</strong><span class="muted small">New notifications will appear here.</span></div>`}</div>
      <div class="notif-foot"><button type="button" class="btn btn-secondary btn-sm btn-block" data-nf="view-all">View all notifications</button></div>`;
    refreshIcons();
  },
  mount(){
    const btn = $('#bellBtn'), menu = $('#notifMenu'), drop = $('#bellDrop');
    if (!btn || btn.dataset.bound) return;
    btn.dataset.bound = '1';
    /* The menu is drawn just before the shared dropdown code toggles it open */
    btn.addEventListener('click', () => { if (!drop.classList.contains('open')) this.renderMenu(); });
    /* Clicks inside the menu are handled here and never reach the shared handler, which would close the menu */
    menu.addEventListener('click', e => {
      e.stopPropagation();
      const el = e.target.closest('[data-nf]'); if (!el) return;
      if (el.dataset.nf === 'open'){ drop.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); NotificationsUI.open(el.dataset.id); }
      else if (el.dataset.nf === 'all-read'){ Notifications.markAllRead(); this.refresh(); if (state.page === 'notifications') NotificationsView.liveRefresh(); }
      else if (el.dataset.nf === 'view-all'){ drop.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); navigate('notifications'); }
    });
  }
};

/* Sidebar badges are live: unread messages and unread notifications (requests keep their own count) */
(() => {
  const before = MentorshipStats.navCount.bind(MentorshipStats);
  MentorshipStats.navCount = (roleKey, pageId) => {
    if (pageId === 'messages') return roleKey === 'admin' ? 0 : Messages.unreadCount(currentActor());
    if (pageId === 'notifications') return Notifications.unreadCount(currentActor());
    return before(roleKey, pageId);
  };
})();

/* Open a notification from anywhere (dashboard cards) */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-nf-open]');
  if (el && state.user) NotificationsUI.open(el.dataset.nfOpen);
});

/* ---------- Notification center ---------- */
const NotificationsView = (() => {
  const esc = escapeHtml, icon = n => `<i data-lucide="${n}"></i>`;
  const nf = { q:'', status:'all', type:'all' };   // filters, kept for the browser session

  function dayHeading(iso){
    const d = new Date(iso); d.setHours(0, 0, 0, 0);
    const diff = Math.round((new Date().setHours(0, 0, 0, 0) - d) / 864e5);
    return diff <= 0 ? 'Today' : diff === 1 ? 'Yesterday' : diff < 7 ? d.toLocaleDateString('en-US', { weekday:'long' }) : d.toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' });
  }

  function page(){
    const meta = pageMeta(state.user.roleKey, 'notifications');
    return `<div data-nf-root>
      <div class="page-head"><div><h1>Notifications</h1><p>${esc(meta.sub)}</p></div>
        <div class="row">
          <button type="button" class="btn btn-secondary" data-nfp="all-read">${icon('check-check')}Mark all as read</button>
          <button type="button" class="btn btn-secondary btn-danger-text" data-nfp="clear">${icon('trash-2')}Clear history</button>
        </div></div>
      <div class="grid grid-4" id="nfStats"></div>
      <div class="section">
        <div class="gv-filters">
          <div class="input-wrap dir-search">${icon('search')}<input id="nfQ" class="input" type="search" autocomplete="off" aria-label="Search notifications" placeholder="Search notifications"></div>
          <select id="nfType" class="input" aria-label="Filter by type"><option value="all">All types</option>${Object.entries(NOTIFICATION_TYPES).map(([k, t]) => `<option value="${k}">${t.label}</option>`).join('')}</select>
        </div>
        <div class="seg" id="nfSeg" role="group" aria-label="Show notifications"></div>
        <p class="muted small req-summary" id="nfSummary" aria-live="polite"></p>
        <div id="nfList"></div>
      </div></div>`;
  }

  function row(n){
    const t = NotificationsUI.meta(n);
    return `<article class="card notif-row ${n.readAt ? '' : 'unread'}" aria-label="${esc(n.title)}${n.readAt ? '' : ', unread'}">
      ${NotificationsUI.bubble(n)}
      <button type="button" class="notif-main" data-nfp="open" data-id="${n.id}">
        <span class="notif-title"><strong>${esc(n.title)}</strong><span class="badge badge-${t.tone || 'gray'}">${esc(t.label)}</span>${n.readAt ? '' : '<span class="notif-dot" aria-hidden="true"></span>'}</span>
        <span class="notif-text">${esc(n.text)}</span>
        <span class="muted small" title="${esc(MUI.dateTime(n.createdAt))}">${NotificationsUI.ago(n.createdAt)}${n.readAt ? ` · read ${NotificationsUI.ago(n.readAt)}` : ''}</span>
      </button>
      <div class="notif-actions">
        <button type="button" class="icon-btn sm" data-nfp="toggle" data-id="${n.id}" aria-label="${n.readAt ? 'Mark as unread' : 'Mark as read'}" title="${n.readAt ? 'Mark as unread' : 'Mark as read'}">${icon(n.readAt ? 'mail' : 'mail-open')}</button>
        <button type="button" class="icon-btn sm danger" data-nfp="delete" data-id="${n.id}" aria-label="Delete notification" title="Delete">${icon('trash-2')}</button>
      </div></article>`;
  }

  function renderList(){
    const root = $('[data-nf-root]'); if (!root) return;
    const all = Notifications.forActor(), unread = all.filter(n => !n.readAt), read = all.filter(n => n.readAt);
    const today = all.filter(n => new Date(n.createdAt).toDateString() === new Date().toDateString()).length;
    const stat = (label, value, sub, ic, tone = '') => `<div class="card stat"><span class="stat-top"><span>${label}</span><span class="stat-icon ${tone}">${icon(ic)}</span></span><span class="stat-value">${value}</span><span class="stat-sub">${esc(sub)}</span></div>`;
    $('#nfStats', root).innerHTML = stat('Unread', unread.length, unread.length ? 'Waiting for you' : 'All caught up', 'bell-ring', unread.length ? 'tone-amber' : 'tone-green') +
      stat('Today', today, 'Received today', 'calendar-days') + stat('Total', all.length, 'Everything you have', 'inbox') + stat('History', read.length, 'Already read', 'history', 'tone-green');
    $$('[data-nfp="all-read"]', root).forEach(b => { b.disabled = !unread.length; });
    $$('[data-nfp="clear"]', root).forEach(b => { b.disabled = !read.length; });

    const q = nf.q.trim().toLowerCase();
    const base = all.filter(n => (nf.type === 'all' || n.type === nf.type) && (!q || q.split(/\s+/).every(w => `${n.title} ${n.text} ${NotificationsUI.meta(n).label}`.toLowerCase().includes(w))));
    const chips = [['all', 'All', base.length], ['unread', 'Unread', base.filter(n => !n.readAt).length], ['history', 'History', base.filter(n => n.readAt).length]];
    $('#nfSeg', root).innerHTML = chips.map(([k, l, c]) => `<button type="button" class="seg-btn" data-nfp="seg" data-val="${k}" aria-pressed="${nf.status === k}">${l}<span class="seg-count">${c}</span></button>`).join('');
    const list = base.filter(n => nf.status === 'all' || (nf.status === 'unread' ? !n.readAt : !!n.readAt));
    $('#nfSummary', root).textContent = all.length ? `Showing ${list.length} of ${MUI.plural(all.length, 'notification')}` : '';

    let html;
    if (!all.length) html = MUI.empty('bell-off', 'No notifications yet', 'You’ll be notified about requests, tasks, goals, meetings, messages and feedback.');
    else if (!list.length) html = MUI.empty(nf.status === 'unread' && !q && nf.type === 'all' ? 'check-check' : 'search-x', nf.status === 'unread' && !q && nf.type === 'all' ? 'You’re all caught up' : 'No notifications match',
      nf.status === 'unread' && !q && nf.type === 'all' ? 'There is nothing unread right now.' : 'Try a different search or filter.', `<button type="button" class="btn btn-secondary" data-nfp="clear-filters">${icon('x')}Clear filters</button>`);
    else {
      const groups = [];
      list.forEach(n => { const h = dayHeading(n.createdAt), g = groups[groups.length - 1]; if (g && g.h === h) g.items.push(n); else groups.push({ h, items:[n] }); });
      html = groups.map(g => `<section class="gv-section"><h2 class="gv-section-title">${esc(g.h)}<span class="badge">${g.items.length}</span></h2><div class="stack-sm">${g.items.map(row).join('')}</div></section>`).join('');
    }
    $('#nfList', root).innerHTML = html;
    refreshIcons();
  }

  function onClick(e){
    const el = e.target.closest('[data-nfp]'); if (!el) return;
    const act = el.dataset.nfp, id = el.dataset.id;
    switch (act){
      case 'open': return NotificationsUI.open(id);
      case 'toggle': { const n = Notifications.get(id); if (!n) return; n.readAt ? Notifications.markUnread(id) : Notifications.markRead(id); Chrome.refresh(); return renderList(); }
      case 'delete': { const res = Notifications.remove(id); if (res.ok) Toast.show('Notification deleted', 'It was removed from your history.', 'success'); Chrome.refresh(); return renderList(); }
      case 'all-read': { const r = Notifications.markAllRead(); if (r.count) Toast.show('All caught up', `${MUI.plural(r.count, 'notification')} marked as read.`, 'success'); Chrome.refresh(); return renderList(); }
      case 'clear': {
        const count = Notifications.forActor().filter(n => n.readAt).length; if (!count) return;
        return Modal.open({ title:'Clear notification history?', body:`<p>${MUI.plural(count, 'read notification')} will be permanently deleted. Unread notifications are kept.</p>`,
          actions:[{ label:'Cancel', variant:'secondary' }, { label:'Clear history', variant:'danger', onClick:() => { Notifications.clearRead(); Toast.show('History cleared', `${MUI.plural(count, 'notification')} deleted.`, 'success'); Chrome.refresh(); renderList(); } }] });
      }
      case 'seg': nf.status = el.dataset.val; return renderList();
      case 'clear-filters': Object.assign(nf, { q:'', status:'all', type:'all' }); $('#nfQ').value = ''; $('#nfType').value = 'all'; return renderList();
    }
  }

  function mount(){
    const root = $('[data-nf-root]'); if (!root) return;
    root.addEventListener('click', onClick);
    const q = $('#nfQ'), type = $('#nfType'); let timer;
    q.value = nf.q; type.value = nf.type;
    q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { nf.q = q.value.slice(0, 80); renderList(); }, 150); });
    type.addEventListener('change', () => { nf.type = type.value; renderList(); });
    renderList();
  }

  const api = {
    handles:id => id === 'notifications', subs:() => false,
    render:() => page(), mount,
    liveRefresh(){ if (state.page === 'notifications') renderList(); }
  };
  PageViews.register(['notifications'], api);
  return api;
})();

/* ---------- Dashboard sections (mentor, mentee, admin) ---------- */
const CommUI = (() => {
  const esc = escapeHtml, icon = n => `<i data-lucide="${n}"></i>`;
  const linked = page => canAccess(state.user.roleKey, page);
  const stat = (label, value, sub, ic, go, tone = '') => {
    const inner = `<span class="stat-top"><span>${esc(label)}</span><span class="stat-icon ${tone}">${icon(ic)}</span></span><span class="stat-value">${value}</span><span class="stat-sub">${esc(sub)}</span>`;
    return go && linked(go) ? `<button type="button" class="card stat stat-link" data-go="${go}" aria-label="${esc(label)}: ${esc(String(value).replace(/<[^>]*>/g, ''))}. Open ${esc(label)}">${inner}</button>` : `<div class="card stat">${inner}</div>`;
  };
  const head = (title, go, extra = '') => `<div class="card-header"><h3>${title}</h3>${extra}${go && linked(go) ? `<button class="btn btn-ghost btn-sm" data-go="${go}">View all</button>` : ''}</div>`;
  const empty = t => `<p class="muted">${esc(t)}</p>`;
  const stars = r => `<span class="stars" role="img" aria-label="${r} out of 5 stars">${[1, 2, 3, 4, 5].map(i => `<span class="star${i <= r ? ' on' : ''}" aria-hidden="true">★</span>`).join('')}</span>`;
  const clip = (t, n) => t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;

  function notificationsCard(){
    const list = Notifications.forActor(), unread = list.filter(n => !n.readAt).length;
    return `<div class="card">
      ${head(`Notifications ${unread ? `<span class="badge badge-indigo">${unread} new</span>` : ''}`, 'notifications')}
      <div class="list">${list.length ? list.slice(0, 4).map(n => `
        <div class="list-item notif-dash ${n.readAt ? '' : 'unread'}" data-nf-open="${n.id}" role="link" tabindex="0">
          ${NotificationsUI.bubble(n)}
          <div class="grow"><strong>${esc(n.title)}</strong><span class="muted small">${esc(clip(n.text, 70))} · ${NotificationsUI.ago(n.createdAt)}</span></div>
          ${n.readAt ? '' : '<span class="notif-dot" aria-label="Unread"></span>'}</div>`).join('') : empty('You’re all caught up.')}</div>
    </div>`;
  }

  function messagesCard(){
    const actor = currentActor(), list = Messages.recent(actor, 3), unread = Messages.unreadCount(actor);
    return `<div class="card">
      ${head(`Recent messages ${unread ? `<span class="badge badge-indigo">${unread} unread</span>` : ''}`, 'messages')}
      <div class="list">${list.length ? list.map(c => {
        const p = actor.role === 'mentor' ? getMentee(c.menteeId) : getMentor(c.mentorId), mine = c.last.senderRole === actor.role;
        return `<div class="list-item" data-go="messages/${c.id}" role="link" tabindex="0">
          ${MUI.avatar(p, 'avatar-sm')}
          <div class="grow"><strong>${esc(p.name)}</strong><span class="muted small">${mine ? 'You: ' : ''}${esc(clip(c.last.text, 60))}</span></div>
          <span class="muted small">${NotificationsUI.ago(c.last.createdAt)}</span>${c.unread ? `<span class="badge badge-indigo">${c.unread}</span>` : ''}</div>`;
      }).join('') : empty(actor.role === 'mentee' ? 'Messages with your mentor will appear here.' : 'Messages with your mentees will appear here.')}</div>
    </div>`;
  }

  function feedbackCard(){
    const actor = currentActor(), got = Feedback.received(actor).slice(0, 2), awaiting = Feedback.awaiting(actor).slice(0, 3);
    return `<div class="card">
      ${head('Recent feedback', 'feedback')}
      <div class="list">${got.length ? got.map(f => {
        const from = f.fromRole === 'mentor' ? getMentor(f.mentorId) : getMentee(f.menteeId);
        return `<div class="list-item" data-go="feedback" role="link" tabindex="0">
          ${MUI.avatar(from, 'avatar-sm')}
          <div class="grow"><strong>${esc(from.name)} ${stars(f.rating)}</strong><span class="muted small">${esc(clip(f.comment, 80))}</span></div>
          <span class="muted small">${NotificationsUI.ago(f.createdAt)}</span></div>`;
      }).join('') : empty('Feedback you receive will appear here.')}</div>
      ${awaiting.length ? `<h4 class="tv-subhead">Awaiting your feedback</h4><div class="list">${awaiting.map(m => `
        <div class="list-item"><div class="grow"><strong>${esc(m.title)}</strong><span class="muted small">${esc(GDate.short(m.date))} · with ${esc(actor.role === 'mentor' ? (getMentee(m.menteeId) || {}).name : (getMentor(m.mentorId) || {}).name)}</span></div>
          <button type="button" class="btn btn-secondary btn-sm" data-fb-open data-meeting="${m.id}">Give feedback</button></div>`).join('')}</div>` : ''}
    </div>`;
  }

  /* Stat row + cards, inserted into the mentor and mentee dashboards */
  function dashboard(){
    const role = state.user.roleKey, actor = currentActor();
    if (role === 'admin') return `<div class="section">${notificationsCard()}</div>`;
    const unreadMsgs = Messages.unreadCount(actor), unreadNtf = Notifications.unreadCount(actor);
    const got = Feedback.received(actor), avg = Feedback.average(got), awaiting = Feedback.awaiting(actor).length;
    return `
    <div class="grid grid-4 section">
      ${stat('Unread messages', unreadMsgs, unreadMsgs ? 'Waiting for a reply' : 'No new messages', 'message-square', 'messages', unreadMsgs ? 'tone-indigo' : '')}
      ${stat('Notifications', unreadNtf, unreadNtf ? 'Unread' : 'All caught up', 'bell', 'notifications', unreadNtf ? 'tone-amber' : 'tone-green')}
      ${stat('Feedback received', got.length, got.length ? `${avg} average rating` : 'None yet', 'star', 'feedback', 'tone-amber')}
      ${stat('Awaiting feedback', awaiting, awaiting ? 'Sessions to review' : 'Nothing pending', 'message-square-heart', 'feedback', awaiting ? 'tone-indigo' : 'tone-green')}
    </div>
    <div class="grid grid-2 section">${messagesCard()}${notificationsCard()}</div>
    <div class="section">${feedbackCard()}</div>`;
  }

  return { dashboard, stars, stat };
})();
