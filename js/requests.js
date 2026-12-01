/* Stage 4 – Request management.
   Mentor: incoming requests (accept / reject). Mentee: own requests (cancel). Admin: read-only list (Mentorships > Requests). */
const RequestsView = (() => {
  const esc = escapeHtml;
  const STATUSES = ['pending', 'accepted', 'rejected', 'cancelled'];
  const ui = { q:'', status:'all', sort:'new' };   // kept for the browser session

  const scoped = () => {
    const a = currentActor();
    return a.role === 'mentor' ? MentorRequests.forMentor(a.mentorId)
         : a.role === 'mentee' ? MentorRequests.forMentee(a.menteeId)
         : MentorRequests.all();
  };
  const canAct = (r, a) => r.status === 'pending' && (
    (a.role === 'mentor' && a.mentorId === r.mentorId) || (a.role === 'mentee' && a.menteeId === r.menteeId));

  /* ---------- Markup ---------- */
  function who(r, a){
    const mentee = getMentee(r.menteeId), mentor = getMentor(r.mentorId);
    const menteeP = mentee || { id:r.menteeId, initials:initialsOf(r.menteeName) };
    const mentorP = mentor || { id:r.mentorId, initials:initialsOf(r.mentorName) };
    if (a.role === 'mentor') return { person:menteeP, name:esc(r.menteeName), sub:mentee ? `${mentee.jobTitle} · ${mentee.department}` : 'Mentee' };
    if (a.role === 'mentee') return { person:mentorP, name:esc(r.mentorName), sub:mentor ? `${mentor.title} · ${mentor.department}` : 'Mentor' };
    return { person:menteeP, name:`${esc(r.menteeName)} <span class="muted req-arrow">→</span> ${esc(r.mentorName)}`, sub:mentee ? `${mentee.jobTitle} · ${mentee.department}` : '' };
  }

  function rowHTML(r, a){
    const w = who(r, a), mine = canAct(r, a);
    const when = r.status === 'pending' ? `Sent ${MentorshipStats.ago(r.createdAt)}` : `${REQUEST_STATUS[r.status].label} ${MentorshipStats.ago(r.decidedAt || r.updatedAt)}`;
    return `
    <div class="req-row" data-req-id="${r.id}">
      ${MUI.avatar(w.person, 'avatar-sm')}
      <div class="req-main">
        <div class="req-title"><strong>${w.name}</strong>${MUI.reqBadge(r.status)}</div>
        <span class="muted small">${esc(r.topic)} · ${esc(when)}</span>
        <p class="req-msg">${esc(r.message)}</p>
      </div>
      <div class="req-actions">
        <button type="button" class="btn btn-secondary btn-sm" data-req-action="view" data-id="${r.id}"><i data-lucide="eye"></i>Details</button>
        ${mine && a.role === 'mentor' ? `
          <button type="button" class="btn btn-primary btn-sm" data-req-action="accept" data-id="${r.id}"><i data-lucide="check"></i>Accept</button>
          <button type="button" class="btn btn-secondary btn-sm" data-req-action="reject" data-id="${r.id}"><i data-lucide="x"></i>Reject</button>` : ''}
        ${mine && a.role === 'mentee' ? `<button type="button" class="btn btn-secondary btn-sm" data-req-action="cancel" data-id="${r.id}"><i data-lucide="ban"></i>Cancel request</button>` : ''}
      </div>
    </div>`;
  }

  function panelHTML(){
    const a = currentActor();
    const chips = [['all', 'All'], ...STATUSES.map(s => [s, REQUEST_STATUS[s].label])];
    return `
    <div data-req-root>
      <div class="dir-toolbar">
        <div class="input-wrap dir-search"><i data-lucide="search"></i>
          <input id="reqSearch" class="input" type="search" autocomplete="off" aria-label="Search requests"
            placeholder="${a.role === 'mentor' ? 'Search by mentee, topic or message' : a.role === 'mentee' ? 'Search by mentor, topic or message' : 'Search by mentee, mentor or topic'}"></div>
        <div class="dir-sort"><label for="reqSort" class="sr-only">Sort requests</label>
          <select id="reqSort" class="input"><option value="new">Newest first</option><option value="old">Oldest first</option></select></div>
      </div>
      <div class="seg" role="group" aria-label="Filter by status">
        ${chips.map(([k, label]) => `<button type="button" class="seg-btn" data-req-status="${k}" aria-pressed="false">${label}<span class="seg-count">0</span></button>`).join('')}
      </div>
      <p class="muted small req-summary" id="reqSummary" aria-live="polite"></p>
      <div id="reqList"></div>
    </div>`;
  }

  function matches(r){
    const q = ui.q.trim().toLowerCase();
    if (ui.status !== 'all' && r.status !== ui.status) return false;
    if (!q) return true;
    const mentee = getMentee(r.menteeId), mentor = getMentor(r.mentorId);
    const hay = [r.menteeName, r.mentorName, r.topic, r.message, mentee && mentee.department, mentor && mentor.department].join(' | ').toLowerCase();
    return q.split(/\s+/).every(t => hay.includes(t));
  }

  function renderList(){
    const root = $('[data-req-root]'); if (!root) return;
    const a = currentActor(), all = scoped();
    const byDate = (x, y) => ui.sort === 'new' ? new Date(y.createdAt) - new Date(x.createdAt) : new Date(x.createdAt) - new Date(y.createdAt);
    const list = all.filter(matches).sort(byDate);

    $$('[data-req-status]', root).forEach(b => {
      const k = b.dataset.reqStatus;
      b.setAttribute('aria-pressed', k === ui.status);
      $('.seg-count', b).textContent = k === 'all' ? all.length : all.filter(r => r.status === k).length;
    });
    $('#reqSearch', root).value !== ui.q && ($('#reqSearch', root).value = ui.q);
    $('#reqSort', root).value = ui.sort;
    $('#reqSummary', root).textContent = all.length ? `Showing ${list.length} of ${MUI.plural(all.length, 'request')}` : '';

    const box = $('#reqList', root);
    if (!all.length){
      box.innerHTML = a.role === 'mentee'
        ? MUI.empty('inbox', 'You haven’t sent any requests', 'Browse mentors and send a request to get started.', '<button type="button" class="btn btn-primary" data-go="find-mentor"><i data-lucide="search"></i>Find a mentor</button>')
        : a.role === 'mentor' ? MUI.empty('inbox', 'No requests yet', 'Requests addressed to you will appear here.')
        : MUI.empty('inbox', 'No requests yet', 'Requests sent by mentees will appear here.');
    } else if (!list.length){
      box.innerHTML = MUI.empty('search-x', 'No requests match your filters', 'Try a different search term or choose another status.',
        '<button type="button" class="btn btn-secondary" data-req-action="clear"><i data-lucide="x"></i>Clear filters</button>');
    } else if (ui.status === 'all'){
      const pending = list.filter(r => r.status === 'pending'), history = list.filter(r => r.status !== 'pending');
      const section = (title, tone, items) => items.length ? `
        <section class="req-section"><h3 class="req-section-title">${title} <span class="badge ${tone ? `badge-${tone}` : ''}">${items.length}</span></h3>
          <div class="card req-list">${items.map(r => rowHTML(r, a)).join('')}</div></section>` : '';
      box.innerHTML = section('Pending', 'amber', pending) + section('History', '', history);
    } else {
      box.innerHTML = `<section class="req-section"><div class="card req-list">${list.map(r => rowHTML(r, a)).join('')}</div></section>`;
    }
    refreshIcons();
  }

  function mountPanel(){
    const root = $('[data-req-root]'); if (!root) return;
    let timer;
    $('#reqSearch', root).addEventListener('input', e => { clearTimeout(timer); timer = setTimeout(() => { ui.q = e.target.value.slice(0, 80); renderList(); }, 150); });
    $('#reqSort', root).addEventListener('change', e => { ui.sort = e.target.value; renderList(); });
    root.addEventListener('click', e => {
      const chip = e.target.closest('[data-req-status]');
      if (chip){ ui.status = chip.dataset.reqStatus; return renderList(); }
      const btn = e.target.closest('[data-req-action]');
      if (!btn) return;
      const id = btn.dataset.id;
      switch (btn.dataset.reqAction){
        case 'view': return openDetails(id);
        case 'accept': return doAccept(id);
        case 'reject': return openReject(id);
        case 'cancel': return openCancel(id);
        case 'clear': ui.q = ''; ui.status = 'all'; return renderList();
      }
    });
    renderList();
  }

  /* ---------- Actions ---------- */
  function afterChange(){ renderNav(); renderList(); document.dispatchEvent(new CustomEvent('mentorship:changed')); }

  function doAccept(id){
    const r = MentorRequests.get(id), res = MentorRequests.accept(id);
    if (!res.ok) Toast.show('Couldn’t accept request', res.error, 'error');
    else Toast.show('Request accepted', `${r.menteeName} is now your mentee. Find them under My Mentees.`, 'success');
    afterChange();
  }
  function doReject(id, note){
    const r = MentorRequests.get(id), res = MentorRequests.reject(id, note);
    if (!res.ok) Toast.show('Couldn’t reject request', res.error, 'error');
    else Toast.show('Request rejected', `${r.menteeName} will see that the request was declined.`, 'info');
    afterChange();
  }
  function doCancel(id){
    const r = MentorRequests.get(id), res = MentorRequests.cancel(id);
    if (!res.ok) Toast.show('Couldn’t cancel request', res.error, 'error');
    else Toast.show('Request cancelled', `Your request to ${r.mentorName} was cancelled.`, 'info');
    afterChange();
  }

  function openReject(id){
    const r = MentorRequests.get(id); if (!r) return;
    Modal.open({
      title:`Reject ${r.menteeName}’s request?`,
      body:`<div class="stack"><p>${esc(r.menteeName)} will be told the request was declined. You can add a short note to help them find the right mentor.</p>
        <div class="field"><label for="rejNote">Note (optional)</label>
          <textarea id="rejNote" class="input textarea" maxlength="300" placeholder="For example: I’m at capacity this quarter."></textarea></div></div>`,
      actions:[{ label:'Keep request', variant:'secondary' },
               { label:'Reject request', variant:'danger', onClick:() => doReject(id, $('#rejNote').value) }]
    });
  }
  function openCancel(id){
    const r = MentorRequests.get(id); if (!r) return;
    Modal.open({
      title:'Cancel this request?',
      body:`<p>Your request to <strong>${esc(r.mentorName)}</strong> about “${esc(r.topic)}” will be cancelled. You can send a new request later.</p>`,
      actions:[{ label:'Keep request', variant:'secondary' }, { label:'Cancel request', variant:'danger', onClick:() => doCancel(id) }]
    });
  }

  function openDetails(id){
    const r = MentorRequests.get(id); if (!r) return;
    const a = currentActor(), w = who(r, a);
    const mentee = getMentee(r.menteeId), mentor = getMentor(r.mentorId);
    const by = { mentor:'the mentor', mentee:'the mentee', admin:'an administrator', system:'the system' }[r.decidedBy] || '';
    const fact = (k, v) => `<div class="fact"><dt>${k}</dt><dd>${v}</dd></div>`;
    const events = [`<li><span class="tl-dot"></span><div><strong>Request sent</strong><span class="muted small block">${MUI.dateTime(r.createdAt)}</span></div></li>`];
    if (r.status === 'pending') events.push(`<li class="tl-pending"><span class="tl-dot"></span><div><strong>Awaiting a response</strong><span class="muted small block">${esc(r.mentorName)} hasn’t replied yet</span></div></li>`);
    else events.push(`<li><span class="tl-dot tl-${r.status}"></span><div><strong>${REQUEST_STATUS[r.status].label}${by ? ` by ${by}` : ''}</strong><span class="muted small block">${MUI.dateTime(r.decidedAt || r.updatedAt)}</span></div></li>`);

    const actions = [{ label:'Close', variant:'secondary' }];
    if (canAct(r, a) && a.role === 'mentor'){
      actions.push({ label:'Reject', variant:'secondary', close:false, onClick:() => openReject(id) },
                   { label:'Accept request', variant:'primary', onClick:() => doAccept(id) });
    } else if (canAct(r, a) && a.role === 'mentee'){
      actions.push({ label:'Cancel request', variant:'danger', close:false, onClick:() => openCancel(id) });
    }
    Modal.open({
      title:'Request details',
      body:`<div class="stack">
        <div class="req-mentor">${MUI.avatar(w.person, 'avatar-sm')}
          <div class="grow"><strong class="block">${w.name}</strong><span class="muted small">${esc(w.sub)}</span></div>${MUI.reqBadge(r.status)}</div>
        <dl class="fact-list">
          ${a.role === 'admin' ? '' : fact(a.role === 'mentor' ? 'From' : 'To', esc(a.role === 'mentor' ? r.menteeName : r.mentorName))}
          ${a.role === 'admin' ? fact('Mentee', esc(r.menteeName)) + fact('Mentor', esc(r.mentorName)) : ''}
          ${fact('Topic', esc(r.topic))}
          ${fact('Preferred format', esc(r.format))}
          ${fact('Sent', MUI.dateTime(r.createdAt))}
          ${mentee && a.role !== 'mentee' ? fact('Mentee department', esc(mentee.department)) : ''}
          ${mentor && a.role !== 'mentor' ? fact('Mentor availability', esc(AVAILABILITY[mentor.availability].label)) : ''}
        </dl>
        <div><strong class="block detail-label">Message</strong><p class="req-quote">${esc(r.message)}</p></div>
        ${r.decisionNote ? `<div><strong class="block detail-label">${r.status === 'rejected' ? 'Reason given' : 'Note'}</strong><p class="req-quote">${esc(r.decisionNote)}</p></div>` : ''}
        <div><strong class="block detail-label">Status history</strong><ol class="timeline">${events.join('')}</ol></div>
      </div>`,
      actions
    });
    const x = $('.modal [data-close]'); if (x) x.focus();
  }

  /* ---------- Page ---------- */
  function render(pageId){
    const item = navItemsFor(state.user.roleKey).find(n => n.id === pageId), m = pageMeta(state.user.roleKey, pageId);
    return `
    <div class="page-head"><div><h1>${item.label}</h1><p>${m.sub}</p></div>
      ${state.user.roleKey === 'mentee' ? '<button type="button" class="btn btn-primary" data-go="find-mentor"><i data-lucide="search"></i>Find a mentor</button>' : ''}</div>
    ${panelHTML()}`;
  }

  const api = {
    handles:id => id === 'requests',
    subs:() => false,
    render, mount:mountPanel, titleFor:() => '',
    panelHTML, mountPanel, renderList
  };
  PageViews.register(['requests'], api);
  return api;
})();
