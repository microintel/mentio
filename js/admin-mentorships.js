/* Stage 4 – Admin mentorship management: all relationships, search/filter, manual assignment, removal,
   and a read-only view of every request (Mentorships > Requests tab). */
const AdminMentorshipsView = (() => {
  const esc = escapeHtml;
  const ui = { q:'', status:'all', dept:'all', mentor:'all' };
  const fact = (k, v) => `<div class="fact"><dt>${k}</dt><dd>${v}</dd></div>`;
  const tab = () => state.sub === 'requests' ? 'requests' : 'relationships';

  function entries(){
    return Mentorships.all().map(ms => ({ ms, mentee:getMentee(ms.menteeId), mentor:getMentor(ms.mentorId) })).filter(e => e.mentee && e.mentor)
      .sort((a, b) => (a.ms.status === b.ms.status ? 0 : a.ms.status === 'active' ? -1 : 1) || new Date(b.ms.startedAt) - new Date(a.ms.startedAt));
  }
  const matches = e => {
    if (ui.status !== 'all' && e.ms.status !== ui.status) return false;
    if (ui.dept !== 'all' && e.mentee.department !== ui.dept) return false;
    if (ui.mentor !== 'all' && e.mentor.id !== ui.mentor) return false;
    const q = ui.q.trim().toLowerCase();
    if (!q) return true;
    const hay = [e.mentee.name, e.mentor.name, e.mentee.department, e.mentor.department, e.mentee.focus].join(' | ').toLowerCase();
    return q.split(/\s+/).every(t => hay.includes(t));
  };

  /* ---------- Markup ---------- */
  function relRow(e){
    const { ms, mentee, mentor } = e;
    return `
    <div class="rel-row">
      <div class="rel-person" data-label="Mentee">${MUI.avatar(mentee, 'avatar-sm')}<div class="grow"><strong>${esc(mentee.name)}</strong><span class="muted small">${esc(mentee.department)}</span></div></div>
      <div class="rel-person" data-label="Mentor">${MUI.avatar(mentor, 'avatar-sm')}<div class="grow"><strong>${esc(mentor.name)}</strong><span class="muted small">${esc(mentor.department)}</span></div></div>
      <div class="rel-status" data-label="Status">${MUI.msBadge(ms.status)}
        <span class="muted small">${ms.status === 'active' ? `Since ${MUI.date(ms.startedAt)}` : `Ended ${MUI.date(ms.endedAt)}`}</span></div>
      <div class="rel-actions">
        <button type="button" class="btn btn-secondary btn-sm" data-am-action="view" data-id="${ms.id}"><i data-lucide="eye"></i>Details</button>
        ${ms.status === 'active' ? `<button type="button" class="btn btn-secondary btn-sm btn-danger-text" data-am-action="remove" data-id="${ms.id}"><i data-lucide="user-minus"></i>Remove</button>` : ''}
      </div>
    </div>`;
  }

  function render(pageId){
    const item = navItemsFor('admin').find(n => n.id === pageId), meta = pageMeta('admin', pageId), t = tab();
    return `
    <div data-am-root>
      <div class="page-head"><div><h1>${item.label}</h1><p>${meta.sub}</p></div>
        <div class="row">
          <button type="button" class="btn btn-ghost" data-am-action="reset"><i data-lucide="rotate-ccw"></i>Reset demo data</button>
          <button type="button" class="btn btn-primary" data-am-action="assign"><i data-lucide="plus"></i>${meta.cta || 'New mentorship'}</button>
        </div></div>
      <div class="grid grid-4" id="amStats"></div>
      <div class="tabs section" role="tablist" aria-label="Mentorship views">
        <button type="button" role="tab" class="tab" data-go="mentorships" aria-selected="${t === 'relationships'}">Relationships</button>
        <button type="button" role="tab" class="tab" data-go="mentorships/requests" aria-selected="${t === 'requests'}">All requests</button>
      </div>
      ${t === 'requests' ? RequestsView.panelHTML() : `
        <div id="amUnmatched"></div>
        <div class="dir-toolbar">
          <div class="input-wrap dir-search"><i data-lucide="search"></i>
            <input id="amSearch" class="input" type="search" autocomplete="off" aria-label="Search mentorships" placeholder="Search by mentee, mentor or department"></div>
          <div class="am-filters">
            <label class="sr-only" for="amStatus">Status</label>
            <select id="amStatus" class="input"><option value="all">All statuses</option><option value="active">Active</option><option value="ended">Ended</option></select>
            <label class="sr-only" for="amDept">Department</label>
            <select id="amDept" class="input"><option value="all">All departments</option>${MENTOR_DEPARTMENTS.map(d => `<option>${esc(d)}</option>`).join('')}</select>
            <label class="sr-only" for="amMentor">Mentor</label>
            <select id="amMentor" class="input"><option value="all">All mentors</option>${MENTORS.slice().sort((a, b) => a.name.localeCompare(b.name)).map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select>
          </div>
        </div>
        <p class="muted small req-summary" id="amSummary" aria-live="polite"></p>
        <div id="amList"></div>`}
    </div>`;
  }

  function renderStats(){
    const all = Mentorships.all(), active = all.filter(m => m.status === 'active').length;
    const unmatched = Mentorships.unmatchedMentees().length, pending = MentorRequests.pending().length;
    const stat = (label, value, sub, icon, tone = '', go = '') => {
      const inner = `<span class="stat-top"><span>${label}</span><span class="stat-icon ${tone}"><i data-lucide="${icon}"></i></span></span><span class="stat-value">${value}</span><span class="stat-sub">${esc(sub)}</span>`;
      return go ? `<button type="button" class="card stat stat-link" data-go="${go}">${inner}</button>` : `<div class="card stat">${inner}</div>`;
    };
    $('#amStats').innerHTML =
      stat('Active mentorships', active, 'Currently in progress', 'handshake', 'tone-green') +
      stat('Ended', all.length - active, 'Kept for history', 'archive') +
      stat('Mentees without a mentor', unmatched, 'Available to assign', 'user-round-x', 'tone-amber') +
      stat('Pending requests', pending, 'Awaiting mentor response', 'inbox', 'tone-amber', 'mentorships/requests');
  }

  function renderUnmatched(){
    const box = $('#amUnmatched'); if (!box) return;
    const list = Mentorships.unmatchedMentees();
    box.innerHTML = list.length ? `
      <div class="card unmatched">
        <div class="card-header"><h3>Mentees without a mentor <span class="badge badge-amber">${list.length}</span></h3></div>
        <div class="list">${list.map(m => { const p = MentorRequests.forMentee(m.id).filter(r => r.status === 'pending').length;
          return `<div class="list-item">${MUI.avatar(m, 'avatar-sm')}
            <div class="grow"><strong>${esc(m.name)}</strong><span class="muted small">${esc(m.department)} · ${esc(m.focus)}${p ? ` · ${MUI.plural(p, 'pending request')}` : ''}</span></div>
            <button type="button" class="btn btn-secondary btn-sm" data-am-action="assign" data-mentee="${m.id}"><i data-lucide="user-plus"></i>Assign mentor</button></div>`; }).join('')}</div>
      </div>` : '';
  }

  function renderList(){
    const box = $('#amList'); if (!box) return;
    const all = entries(), list = all.filter(matches);
    $('#amSearch').value !== ui.q && ($('#amSearch').value = ui.q);
    $('#amStatus').value = ui.status; $('#amDept').value = ui.dept; $('#amMentor').value = ui.mentor;
    $('#amSummary').textContent = all.length ? `Showing ${list.length} of ${MUI.plural(all.length, 'mentorship')}` : '';
    box.innerHTML = !all.length
      ? MUI.empty('handshake', 'No mentorships yet', 'Assign a mentor to a mentee to create the first mentorship.', '<button type="button" class="btn btn-primary" data-am-action="assign"><i data-lucide="plus"></i>New mentorship</button>')
      : !list.length
        ? MUI.empty('search-x', 'No mentorships match your filters', 'Try a different search term or clear the filters.', '<button type="button" class="btn btn-secondary" data-am-action="clear"><i data-lucide="x"></i>Clear filters</button>')
        : `<div class="card rel-list"><div class="rel-head" aria-hidden="true"><span>Mentee</span><span>Mentor</span><span>Status</span><span></span></div>${list.map(relRow).join('')}</div>`;
    refreshIcons();
  }

  /* ---------- Modals ---------- */
  function refresh(){
    const y = window.scrollY;
    $('#content').innerHTML = render(state.page);
    refreshIcons();
    mount(state.page, state.sub);
    window.scrollTo(0, y);
    renderNav();
  }

  function openAssign(preMenteeId){
    const mentees = Mentorships.unmatchedMentees().sort((a, b) => a.name.localeCompare(b.name));
    if (!mentees.length){
      Modal.open({ title:'Assign a mentor', body:'<p>Every mentee already has an active mentor. Remove a mentorship first to assign someone new.</p>' });
      return;
    }
    const mentors = MENTORS.slice().sort((a, b) => a.name.localeCompare(b.name));
    Modal.open({
      title:'Assign a mentor',
      body:`<form class="stack" id="asnForm" novalidate>
        <div class="field"><label for="asnMentee">Mentee</label>
          <select id="asnMentee" class="input"><option value="">Choose a mentee…</option>${mentees.map(m => {
            const p = MentorRequests.forMentee(m.id).filter(r => r.status === 'pending').length;
            return `<option value="${m.id}" ${m.id === preMenteeId ? 'selected' : ''}>${esc(m.name)} · ${esc(m.department)}${p ? ` · ${p} pending` : ''}</option>`; }).join('')}</select>
          <p class="field-error" id="asnMenteeErr" hidden>Choose a mentee.</p></div>
        <div class="field"><label for="asnMentor">Mentor</label>
          <select id="asnMentor" class="input"><option value="">Choose a mentor…</option>${mentors.map(m =>
            `<option value="${m.id}" ${m.availability === 'unavailable' ? 'disabled' : ''}>${esc(m.name)} · ${esc(m.department)} · ${esc(AVAILABILITY[m.availability].label)}</option>`).join('')}</select>
          <p class="field-error" id="asnMentorErr" hidden>Choose a mentor.</p></div>
        <p class="muted small">Unavailable mentors can’t be assigned. Any pending requests from this mentee will be closed automatically.</p>
      </form>`,
      actions:[{ label:'Cancel', variant:'secondary' }, { label:'Assign mentor', variant:'primary', close:false, onClick:submitAssign }]
    });
    $('#asnForm').addEventListener('submit', e => { e.preventDefault(); submitAssign(); });
    ['asnMentee', 'asnMentor'].forEach(id => $('#' + id).addEventListener('change', () => { $(`#${id}Err`).hidden = true; }));
  }
  function submitAssign(){
    const menteeId = $('#asnMentee').value, mentorId = $('#asnMentor').value;
    $('#asnMenteeErr').hidden = !!menteeId; $('#asnMentorErr').hidden = !!mentorId;
    if (!menteeId || !mentorId) return;
    const res = Mentorships.assign({ menteeId, mentorId });
    if (!res.ok){ Toast.show('Couldn’t assign mentor', res.error, 'error'); return; }
    Modal.close();
    Toast.show('Mentor assigned', `${getMentee(menteeId).name} is now mentored by ${getMentor(mentorId).name}.`, 'success');
    refresh();
  }

  function openRemove(id){
    const ms = Mentorships.get(id); if (!ms) return;
    const mentee = getMentee(ms.menteeId), mentor = getMentor(ms.mentorId);
    Modal.open({
      title:'Remove this mentorship?',
      body:`<div class="stack"><p><strong>${esc(mentee.name)}</strong> and <strong>${esc(mentor.name)}</strong> will no longer be paired. The record stays in history as “Ended”, and ${esc(mentee.name.split(' ')[0])} can request or be assigned a new mentor.</p>
        <div class="field"><label for="rmReason">Reason (optional)</label><textarea id="rmReason" class="input textarea" maxlength="300" placeholder="For example: mentorship completed."></textarea></div></div>`,
      actions:[{ label:'Keep mentorship', variant:'secondary' }, { label:'Remove mentorship', variant:'danger', onClick:() => {
        const res = Mentorships.remove(id, $('#rmReason').value);
        if (!res.ok) Toast.show('Couldn’t remove mentorship', res.error, 'error');
        else Toast.show('Mentorship removed', `${mentee.name} and ${mentor.name} are no longer paired.`, 'info');
        refresh();
      } }]
    });
  }

  function openDetails(id){
    const ms = Mentorships.get(id); if (!ms) return;
    const mentee = getMentee(ms.menteeId), mentor = getMentor(ms.mentorId), req = ms.requestId ? MentorRequests.get(ms.requestId) : null;
    const prog = MenteeProgress.of(mentee), past = Mentorships.past(ms), up = Mentorships.upcoming(ms);
    const actions = [{ label:'Close', variant:'secondary' }];
    if (ms.status === 'active') actions.push({ label:'Remove mentorship', variant:'danger', close:false, onClick:() => openRemove(id) });
    Modal.open({
      title:'Mentorship details',
      body:`<div class="stack">
        <div class="rel-pair">
          <div class="req-mentor">${MUI.avatar(mentee, 'avatar-sm')}<div class="grow"><strong class="block">${esc(mentee.name)}</strong><span class="muted small">Mentee · ${esc(mentee.department)}</span></div></div>
          <div class="req-mentor">${MUI.avatar(mentor, 'avatar-sm')}<div class="grow"><strong class="block">${esc(mentor.name)}</strong><span class="muted small">Mentor · ${esc(mentor.department)}</span></div></div>
        </div>
        <dl class="fact-list">
          ${fact('Status', MUI.msBadge(ms.status))}
          ${fact('Started', MUI.date(ms.startedAt))}
          ${ms.status === 'ended' ? fact('Ended', MUI.date(ms.endedAt)) : fact('Duration', MUI.duration(ms.startedAt))}
          ${fact('Matched through', ms.source === 'admin' ? 'Admin assignment' : 'Mentee request')}
          ${req ? fact('Original request', esc(req.topic)) : ''}
          ${fact('Sessions held', past.length)}
          ${ms.status === 'active' ? fact('Upcoming sessions', up.length) : ''}
          ${fact('Mentee progress', `${prog.overall}%`)}
          ${ms.status === 'ended' && ms.endReason ? fact('Reason', esc(ms.endReason)) : ''}
        </dl></div>`,
      actions
    });
    const x = $('.modal [data-close]'); if (x) x.focus();
  }

  function openReset(){
    Modal.open({
      title:'Reset demo data?',
      body:'<p>This restores the original sample requests, mentorships, goals, roadmaps, tasks, meetings, messages, feedback and notifications, and removes any changes you made. Your sign-in, profile and settings are not affected.</p>',
      actions:[{ label:'Cancel', variant:'secondary' }, { label:'Reset data', variant:'danger', onClick:() => {
        /* Every store is reset, in the order they depend on each other, so nothing is left pointing at removed data */
        [MentorshipDB, GoalDB, TaskDB, MeetingDB, MessageDB, FeedbackDB, NotificationDB].forEach(db => db.reset());
        Chrome.refresh(); Toast.show('Demo data reset', 'Everything is back to its sample state.', 'success'); refresh();
      } }]
    });
  }

  /* ---------- Mount ---------- */
  function mount(pageId, sub){
    const root = $('[data-am-root]'); if (!root) return;
    renderStats();
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-am-action]'); if (!b) return;
      switch (b.dataset.amAction){
        case 'assign': return openAssign(b.dataset.mentee);
        case 'view': return openDetails(b.dataset.id);
        case 'remove': return openRemove(b.dataset.id);
        case 'reset': return openReset();
        case 'clear': ui.q = ''; ui.status = ui.dept = ui.mentor = 'all'; return renderList();
      }
    });
    if (tab() === 'requests'){ RequestsView.mountPanel(); return; }
    renderUnmatched();
    let timer;
    $('#amSearch').addEventListener('input', e => { clearTimeout(timer); timer = setTimeout(() => { ui.q = e.target.value.slice(0, 80); renderList(); }, 150); });
    [['amStatus', 'status'], ['amDept', 'dept'], ['amMentor', 'mentor']].forEach(([id, key]) =>
      $('#' + id).addEventListener('change', e => { ui[key] = e.target.value; renderList(); }));
    renderList();
  }

  const api = {
    handles:id => id === 'mentorships',
    subs:() => true,
    render, mount, openAssign,
    titleFor:sub => sub === 'requests' ? 'All requests' : ''
  };
  PageViews.register(['mentorships'], api);
  return api;
})();
