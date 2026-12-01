/* Stage 4 – My Mentees (mentor): assigned mentees, search, and a mentee profile
   (goals and roadmaps from Stage 5, tasks from Stage 6, progress, meeting history). */
const MyMenteesView = (() => {
  const esc = escapeHtml;
  const ui = { q:'', status:'all' };
  const STATUS_FILTERS = ['On track', 'Ahead', 'Needs attention', 'New'];
  const fact = (k, v) => `<div class="fact"><dt>${k}</dt><dd>${v}</dd></div>`;
  const priorityTone = p => ({ High:'red', Medium:'amber' }[p] || '');

  /* Active mentees of the signed-in mentor, joined with profile + schedule */
  function rows(){
    const a = currentActor();
    return Mentorships.forMentor(a.mentorId).map(ms => {
      const mentee = getMentee(ms.menteeId);
      return mentee ? { ms, mentee, prog:MenteeProgress.of(mentee), upcoming:Mentorships.upcoming(ms), past:Mentorships.past(ms) } : null;
    }).filter(Boolean).sort((x, y) => x.mentee.name.localeCompare(y.mentee.name));
  }
  const matches = r => {
    if (ui.status !== 'all' && r.prog.status !== ui.status) return false;
    const q = ui.q.trim().toLowerCase();
    if (!q) return true;
    const hay = [r.mentee.name, r.mentee.focus, r.mentee.department, r.mentee.jobTitle, ...r.prog.goals.map(g => g.title)].join(' | ').toLowerCase();
    return q.split(/\s+/).every(t => hay.includes(t));
  };

  /* ---------- List ---------- */
  function cardHTML(r){
    const { mentee, prog, upcoming } = r, next = upcoming[0];
    return `
    <article class="card mentee-card" aria-labelledby="mm-${mentee.id}">
      <div class="mentor-card-top">${MUI.avatar(mentee, 'avatar-lg')}
        <div class="mentor-card-id"><h3 id="mm-${mentee.id}"><button type="button" class="link-btn" data-mm-open="${mentee.id}">${esc(mentee.name)}</button></h3>
          <p class="muted small">${esc(mentee.jobTitle)} · ${esc(mentee.department)}</p></div></div>
      <div class="chips"><span class="badge badge-${prog.tone}">${esc(prog.status)}</span><span class="badge">${esc(mentee.focus)}</span></div>
      <div class="progress-row">
        <div class="progress-meta"><span class="muted small">Overall progress</span><strong>${prog.overall}%</strong></div>
        ${MUI.progress(prog.overall, MUI.progressTone(prog.tone))}
      </div>
      <p class="muted small mentee-next"><i data-lucide="calendar-days"></i>${next ? `Next session: ${MUI.dayLabel(next.dayOffset)}, ${MUI.time(next.time)}` : 'No session scheduled'}</p>
      <div class="mentor-actions"><button type="button" class="btn btn-secondary btn-sm" data-mm-open="${mentee.id}"><i data-lucide="user-round"></i>View profile</button></div>
    </article>`;
  }

  function listHTML(pageId){
    const item = navItemsFor(state.user.roleKey).find(n => n.id === pageId), meta = pageMeta(state.user.roleKey, pageId);
    return `
    <div data-mm-root="list">
      <div class="page-head"><div><h1>${item.label}</h1><p>${meta.sub}</p></div></div>
      <div class="grid grid-4" id="mmStats"></div>
      <div class="dir-toolbar section">
        <div class="input-wrap dir-search"><i data-lucide="search"></i>
          <input id="mmSearch" class="input" type="search" autocomplete="off" aria-label="Search mentees" placeholder="Search by name, focus, department or goal"></div>
        <div class="dir-sort"><label for="mmStatus" class="sr-only">Filter by status</label>
          <select id="mmStatus" class="input"><option value="all">All statuses</option>${STATUS_FILTERS.map(s => `<option>${s}</option>`).join('')}</select></div>
      </div>
      <p class="muted small req-summary" id="mmSummary" aria-live="polite"></p>
      <div class="mentor-grid" id="mmResults"></div>
    </div>`;
  }

  function renderList(){
    const root = $('[data-mm-root="list"]'); if (!root) return;
    const all = rows(), list = all.filter(matches);
    const avg = all.length ? Math.round(all.reduce((s, r) => s + r.prog.overall, 0) / all.length) : 0;
    const attention = all.filter(r => r.prog.status === 'Needs attention').length;
    const sessions = all.reduce((s, r) => s + r.upcoming.length, 0);
    const stat = (label, value, sub, icon, tone = '') => `<div class="card stat"><span class="stat-top"><span>${label}</span><span class="stat-icon ${tone}"><i data-lucide="${icon}"></i></span></span>
      <span class="stat-value">${value}</span><span class="stat-sub">${esc(sub)}</span></div>`;
    $('#mmStats', root).innerHTML =
      stat('Active mentees', all.length, 'Assigned to you', 'users') +
      stat('Average progress', `${avg}%`, 'Across all mentees', 'trending-up', 'tone-green') +
      stat('Needs attention', attention, attention ? 'Check in soon' : 'Everyone is on track', 'alert-triangle', 'tone-amber') +
      stat('Upcoming sessions', sessions, 'Scheduled with mentees', 'calendar-days');
    $('#mmSearch', root).value !== ui.q && ($('#mmSearch', root).value = ui.q);
    $('#mmStatus', root).value = ui.status;
    $('#mmSummary', root).textContent = all.length ? `Showing ${list.length} of ${MUI.plural(all.length, 'mentee')}` : '';
    $('#mmResults', root).innerHTML = !all.length
      ? `<div class="dir-empty">${MUI.empty('users', 'No mentees yet', 'Mentees appear here after you accept their requests.', '<button type="button" class="btn btn-primary" data-go="requests"><i data-lucide="inbox"></i>Review requests</button>')}</div>`
      : !list.length
        ? `<div class="dir-empty">${MUI.empty('search-x', 'No mentees match your search', 'Try a different name or status.', '<button type="button" class="btn btn-secondary" data-mm-clear><i data-lucide="x"></i>Clear filters</button>')}</div>`
        : list.map(cardHTML).join('');
    refreshIcons();
  }

  function mountList(){
    const root = $('[data-mm-root="list"]'); let timer;
    $('#mmSearch', root).addEventListener('input', e => { clearTimeout(timer); timer = setTimeout(() => { ui.q = e.target.value.slice(0, 80); renderList(); }, 150); });
    $('#mmStatus', root).addEventListener('change', e => { ui.status = e.target.value; renderList(); });
    root.addEventListener('click', e => {
      const open = e.target.closest('[data-mm-open]');
      if (open) return navigate(`my-mentees/${open.dataset.mmOpen}`);
      if (e.target.closest('[data-mm-clear]')){ ui.q = ''; ui.status = 'all'; renderList(); }
    });
    renderList();
  }

  /* ---------- Profile ---------- */
  const notFound = () => `<div data-mm-root="missing">${MUI.empty('user-round-x', 'Mentee not found', 'This mentee isn’t one of your active mentees.',
    '<button type="button" class="btn btn-secondary" data-go="my-mentees"><i data-lucide="arrow-left"></i>Back to My Mentees</button>')}</div>`;

  function profileHTML(menteeId){
    const r = rows().find(x => x.mentee.id === menteeId);
    if (!r) return notFound();
    const { mentee, ms, prog, upcoming, past } = r;
    return `
    <div data-mm-root="profile">
      <div class="profile-back"><button type="button" class="btn btn-ghost btn-sm" data-go="my-mentees"><i data-lucide="arrow-left"></i>Back to My Mentees</button></div>
      <section class="card mentor-hero">
        ${MUI.avatar(mentee, 'avatar-xl')}
        <div class="mentor-hero-main">
          <h1>${esc(mentee.name)}</h1>
          <p class="muted">${esc(mentee.jobTitle)} · ${esc(mentee.department)}</p>
          <div class="chips" style="margin-top:var(--sp-3)"><span class="badge badge-dot badge-${prog.tone}">${esc(prog.status)}</span><span class="badge">${esc(mentee.focus)}</span>${MUI.msBadge(ms.status)}</div>
        </div>
        <div class="mentor-hero-actions"><a class="btn btn-primary" href="mailto:${esc(mentee.email)}"><i data-lucide="mail"></i>Email mentee</a></div>
      </section>

      <div class="profile-layout">
        <div class="stack">
          <section class="card"><h3>About</h3><p class="profile-text">${esc(mentee.bio)}</p></section>
          <section class="card"><div class="card-header"><h3>Goals</h3><button type="button" class="btn btn-secondary btn-sm" data-mm-goals="${mentee.id}"><i data-lucide="target"></i>Manage goals</button></div>
            ${prog.goals.length ? `<div class="stack">${prog.goals.slice().sort((x, y) => (x.status === 'completed') - (y.status === 'completed') || x.deadline.localeCompare(y.deadline)).map(g => GoalUI.compactGoal(g, `goals/${g.id}`)).join('')}</div>`
              : '<p class="muted">No goals have been set yet.</p>'}
          </section>
          <section class="card"><div class="card-header"><h3>Skill roadmaps</h3><button type="button" class="btn btn-secondary btn-sm" data-go="goals/roadmaps"><i data-lucide="route"></i>Roadmaps</button></div>
            ${(() => { const roads = Roadmaps.forMentee(mentee.id); return roads.length ? `<div class="stack">${roads.map(r => { const p = Roadmaps.progress(r); return `
              <div class="goal" data-go="goals/${r.id}" role="link" tabindex="0"><div class="goal-top"><strong>${esc(r.title)}</strong><span class="badge">${esc(r.skillCategory)}</span></div>
                ${MUI.progress(p.pct, p.pct === 100 ? 'green' : p.overdue ? 'red' : '')}
                <div class="goal-meta muted small"><span>${p.done} of ${MUI.plural(p.total, 'milestone')} · ${p.pct}%</span>${p.overdue ? `<span class="overdue">${p.overdue} overdue</span>` : ''}</div></div>`; }).join('')}</div>` : '<p class="muted">No roadmaps yet.</p>'; })()}
          </section>
          <section class="card"><div class="card-header"><h3>Tasks</h3><button type="button" class="btn btn-secondary btn-sm" data-mm-tasks="${mentee.id}"><i data-lucide="list-checks"></i>Manage tasks</button></div>
            ${prog.openTasks.length ? `<div class="list">${prog.openTasks.map(t => `
              <div class="list-item" data-go="tasks/${t.id}" role="link" tabindex="0"><div class="grow"><strong>${esc(t.title)}</strong><span class="muted small">${esc(t.goal)} · ${t.dueOffset < 0 ? '<span class="overdue">Overdue</span>' : `Due ${MUI.dayLabel(t.dueOffset)}`}</span></div>
                <span class="badge ${priorityTone(t.priority) ? `badge-${priorityTone(t.priority)}` : ''}">${esc(t.priority)}</span></div>`).join('')}</div>`
              : '<p class="muted">No open tasks.</p>'}
          </section>
          <section class="card"><div class="card-header"><h3>Meeting history</h3><button type="button" class="btn btn-secondary btn-sm" data-mm-meetings="${mentee.id}"><i data-lucide="calendar-days"></i>All meetings</button></div>
            ${past.length ? MUI.meetingHistory(past) : '<p class="muted">No meetings have taken place yet.</p>'}
          </section>
        </div>

        <div class="stack">
          <section class="card"><h3>Progress</h3>
            <div class="progress-row"><div class="progress-meta"><span>Overall progress</span><strong>${prog.overall}%</strong></div>${MUI.progress(prog.overall, MUI.progressTone(prog.tone))}</div>
            <div class="kv">
              <div><strong>${prog.activeGoals.length}</strong><span class="muted small">Active goals</span></div>
              <div><strong>${prog.doneGoals.length}</strong><span class="muted small">Completed</span></div>
              <div><strong>${prog.openTasks.length}</strong><span class="muted small">Open tasks</span></div>
            </div>
          </section>
          <section class="card"><h3>Mentorship</h3>
            <dl class="fact-list">
              ${fact('Status', MUI.msBadge(ms.status))}
              ${fact('Started', MUI.date(ms.startedAt))}
              ${fact('Duration', MUI.duration(ms.startedAt))}
              ${fact('Matched through', ms.source === 'admin' ? 'Admin assignment' : 'Mentee request')}
              ${fact('Sessions held', past.length)}
            </dl>
          </section>
          <section class="card"><h3>Upcoming sessions</h3>
            ${upcoming.length ? `<div class="stack-sm">${upcoming.map(mt => MUI.meetingCard(mt, `with ${mentee.name}`)).join('')}</div>` : '<p class="muted">No sessions scheduled.</p>'}
          </section>
          <section class="card"><h3>Contact</h3>
            <ul class="contact-list"><li><i data-lucide="mail"></i><a href="mailto:${esc(mentee.email)}">${esc(mentee.email)}</a></li></ul>
            <p class="muted small" style="margin-top:var(--sp-3)">Demo contact details (mock data).</p></section>
        </div>
      </div>
    </div>`;
  }

  const api = {
    handles:id => id === 'my-mentees',
    subs:() => true,
    render:(pageId, sub) => sub ? profileHTML(sub) : listHTML(pageId),
    mount(pageId, sub){
      if (!sub) return mountList();
      const root = $('[data-mm-root="profile"]');
      if (root) root.addEventListener('click', e => {
        const g = e.target.closest('[data-mm-goals]'), t = e.target.closest('[data-mm-tasks]'), mt = e.target.closest('[data-mm-meetings]');
        if (g) GoalsView.openFor(g.dataset.mmGoals);
        if (t) TasksView.openFor(t.dataset.mmTasks);
        if (mt) MeetingsView.openFor(mt.dataset.mmMeetings);
      });
    },
    titleFor(sub){ const m = getMentee(sub); return m ? m.name : 'Mentee not found'; }
  };
  PageViews.register(['my-mentees'], api);
  return api;
})();
