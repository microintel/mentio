/* Stage 10 – Admin: Mentees and Departments pages (these were placeholders until now).
   Routes: mentees · departments · departments/<slug>. Everything is read from the live data, so the numbers match the
   dashboards and reports. Matching a mentee with a mentor uses the existing "Assign a mentor" dialog. */

const AdminPeople = (() => {
  const esc = escapeHtml, icon = n => `<i data-lucide="${n}"></i>`;
  const slug = name => name.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const deptBySlug = s => MENTOR_DEPARTMENTS.find(d => slug(d) === s) || null;
  const pctTone = p => p >= 75 ? 'green' : p >= 40 ? 'indigo' : 'amber';
  const miniBar = (pct, tone) => `<span class="rp-mini" role="img" aria-label="${pct}%"><span class="rp-bar-fill t-${tone}" style="width:${Math.min(100, pct)}%"></span></span>`;
  const stat = (label, value, sub, ic, tone = '') => `<div class="card stat"><span class="stat-top"><span>${esc(label)}</span><span class="stat-icon ${tone}">${icon(ic)}</span></span><span class="stat-value">${value}</span><span class="stat-sub">${esc(sub)}</span></div>`;
  const head = (title, sub, buttons = '') => `<div class="page-head"><div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div>${buttons ? `<div class="row">${buttons}</div>` : ''}</div>`;

  /* One row of facts per mentee */
  function menteeRows(){
    const active = Mentorships.all().filter(m => m.status === 'active');
    return MENTEES.map(m => {
      const ms = active.find(x => x.menteeId === m.id), mentor = ms ? getMentor(ms.mentorId) : null, r = ReportData.mentee(m.id, 6);
      return { mentee:m, mentor, ms, r, progress:r.goalProgress };
    });
  }

  /* ================= Mentees ================= */
  const mf = { q:'', dept:'all', status:'all', sort:'name' };
  const sorters = {
    name:(a, b) => a.mentee.name.localeCompare(b.mentee.name),
    progress:(a, b) => b.progress - a.progress || a.mentee.name.localeCompare(b.mentee.name),
    department:(a, b) => a.mentee.department.localeCompare(b.mentee.department) || a.mentee.name.localeCompare(b.mentee.name)
  };

  function menteesPage(){
    const meta = pageMeta('admin', 'mentees');
    return `<div data-ap-root="mentees">
      ${head('Mentees', meta.sub, `<button type="button" class="btn btn-primary" data-ap="assign">${icon('user-plus')}Assign mentor</button>`)}
      <div class="grid grid-4" id="apStats"></div>
      <div class="section">
        <div class="gv-filters">
          <div class="input-wrap dir-search">${icon('search')}<input id="apQ" class="input" type="search" autocomplete="off" aria-label="Search mentees" placeholder="Search by name, role, focus or email"></div>
          <select id="apDept" class="input" aria-label="Filter by department"><option value="all">All departments</option>${MENTOR_DEPARTMENTS.map(d => `<option value="${esc(d)}">${esc(d)}</option>`).join('')}</select>
          <select id="apStatus" class="input" aria-label="Filter by mentor status"><option value="all">All mentees</option><option value="matched">With a mentor</option><option value="unmatched">Waiting for a mentor</option></select>
          <select id="apSort" class="input" aria-label="Sort mentees"><option value="name">Name A–Z</option><option value="progress">Highest progress</option><option value="department">Department</option></select>
        </div>
        <p class="muted small req-summary" id="apSummary" aria-live="polite"></p>
        <div id="apList"></div>
      </div></div>`;
  }

  function renderMentees(){
    const root = $('[data-ap-root="mentees"]'); if (!root) return;
    const all = menteeRows(), matched = all.filter(x => x.ms).length;
    const avg = all.length ? Math.round(all.reduce((s, x) => s + x.progress, 0) / all.length) : 0;
    $('#apStats', root).innerHTML = stat('Total mentees', all.length, `${MUI.plural(new Set(all.map(x => x.mentee.department)).size, 'department')}`, 'user-round', 'tone-indigo') +
      stat('With a mentor', matched, `${ReportData.pct(matched, all.length)}% of mentees`, 'handshake', 'tone-green') +
      stat('Waiting for a mentor', all.length - matched, all.length - matched ? 'Can be matched now' : 'Everyone is matched', 'user-search', all.length - matched ? 'tone-amber' : 'tone-green') +
      stat('Average goal progress', `${avg}%`, 'Across all mentees', 'trending-up');
    const q = mf.q.trim().toLowerCase();
    const list = all.filter(x => (mf.dept === 'all' || x.mentee.department === mf.dept) && (mf.status === 'all' || (mf.status === 'matched') === !!x.ms)
      && (!q || q.split(/\s+/).every(w => `${x.mentee.name} ${x.mentee.jobTitle} ${x.mentee.focus} ${x.mentee.email} ${x.mentee.department}`.toLowerCase().includes(w)))).sort(sorters[mf.sort]);
    $('#apSummary', root).textContent = `Showing ${list.length} of ${MUI.plural(all.length, 'mentee')}`;
    $('#apList', root).innerHTML = !all.length ? MUI.empty('user-round', 'No mentees yet', 'Mentees will appear here once they join the programme.')
      : !list.length ? MUI.empty('search-x', 'No mentees match your filters', 'Try a different search or clear the filters.', `<button type="button" class="btn btn-secondary" data-ap="clear">${icon('x')}Clear filters</button>`)
      : `<div class="card tv-table-card"><div class="tv-table-wrap"><table class="tv-table rp-table ap-table">
        <thead><tr><th scope="col">Mentee</th><th scope="col">Department</th><th scope="col">Mentor</th><th scope="col">Goal progress</th><th scope="col">Tasks</th><th scope="col">Attendance</th><th scope="col"><span class="tv-sr">Actions</span></th></tr></thead>
        <tbody>${list.map(x => `<tr>
          <td><button type="button" class="link-btn tv-title rp-person" data-ap="details" data-id="${x.mentee.id}">${MUI.avatar(x.mentee, 'avatar-sm')}<span>${esc(x.mentee.name)}<small class="tv-sub">${esc(x.mentee.jobTitle || '')}</small></span></button></td>
          <td>${esc(x.mentee.department)}</td>
          <td>${x.mentor ? `<button type="button" class="link-btn" data-go="mentors/${x.mentor.id}">${esc(x.mentor.name)}</button>` : '<span class="badge badge-amber">Waiting for a mentor</span>'}</td>
          <td class="rp-cell-bar">${miniBar(x.progress, pctTone(x.progress))}<span>${x.progress}%</span></td>
          <td>${x.r.ts.completed} / ${x.r.ts.total}</td>
          <td>${x.r.attendance.total ? `${x.r.attendance.pct}%` : '–'}</td>
          <td class="tv-actions"><div class="tv-actions-in"><button type="button" class="btn btn-secondary btn-sm" data-ap="details" data-id="${x.mentee.id}">Details</button>
            ${x.ms ? '' : `<button type="button" class="btn btn-primary btn-sm" data-ap="assign" data-id="${x.mentee.id}">Assign mentor</button>`}</div></td></tr>`).join('')}</tbody></table></div></div>`;
    refreshIcons();
  }

  function openDetails(id){
    const x = menteeRows().find(r => r.mentee.id === id); if (!x) return;
    const m = x.mentee, r = x.r, fact = (k, v) => `<div class="fact"><dt>${k}</dt><dd>${v}</dd></div>`;
    Modal.open({
      title:m.name, size:'lg',
      body:`<div class="ap-detail-head">${MUI.avatar(m, 'avatar-lg')}<div><strong>${esc(m.name)}</strong><span class="muted block">${esc(m.jobTitle || '')} · ${esc(m.department)}</span>${x.ms ? '<span class="badge badge-green">Has a mentor</span>' : '<span class="badge badge-amber">Waiting for a mentor</span>'}</div></div>
        ${m.bio ? `<p class="profile-text">${esc(m.bio)}</p>` : ''}
        <dl class="fact-list">
          ${fact('Email', esc(m.email))}
          ${fact('Focus area', esc(m.focus || '–'))}
          ${fact('Mentor', x.mentor ? esc(x.mentor.name) : 'Not matched yet')}
          ${fact('Goals', `${r.gs.completed} of ${r.gs.total} completed · ${r.goalProgress}% average progress`)}
          ${fact('Tasks', `${r.ts.completed} of ${r.ts.total} completed${r.ts.overdue ? ` · ${r.ts.overdue} overdue` : ''}`)}
          ${fact('Sessions', `${r.counts.completed} completed · ${r.upcoming} upcoming${r.attendance.total ? ` · ${r.attendance.pct}% attendance` : ''}`)}
          ${fact('Feedback', r.received.length ? `${r.avgReceived} average from ${MUI.plural(r.received.length, 'review')}` : 'None yet')}
          ${fact('Skills', (m.skills && m.skills.length) ? m.skills.map(s => `<span class="badge">${esc(s)}</span>`).join(' ') : '–')}
        </dl>`,
      actions:[{ label:'Close', variant:'secondary' }].concat(x.ms ? [] : [{ label:'Assign mentor', variant:'primary', close:false, onClick:() => { Modal.close(); AdminMentorshipsView.openAssign(m.id); } }])
    });
  }

  function mountMentees(){
    const root = $('[data-ap-root="mentees"]'); if (!root) return;
    const q = $('#apQ'); let timer;
    q.value = mf.q; $('#apDept').value = mf.dept; $('#apStatus').value = mf.status; $('#apSort').value = mf.sort;
    q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { mf.q = q.value.slice(0, 80); renderMentees(); }, 150); });
    [['apDept', 'dept'], ['apStatus', 'status'], ['apSort', 'sort']].forEach(([id, key]) => $(`#${id}`).addEventListener('change', e => { mf[key] = e.target.value; renderMentees(); }));
    root.addEventListener('click', e => {
      const el = e.target.closest('[data-ap]'); if (!el) return;
      if (el.dataset.ap === 'details') openDetails(el.dataset.id);
      if (el.dataset.ap === 'assign') AdminMentorshipsView.openAssign(el.dataset.id);
      if (el.dataset.ap === 'clear'){ Object.assign(mf, { q:'', dept:'all', status:'all' }); q.value = ''; $('#apDept').value = 'all'; $('#apStatus').value = 'all'; renderMentees(); }
    });
    renderMentees();
  }

  /* ================= Departments ================= */
  function departmentsPage(){
    const d = ReportData.admin(6).departments, meta = pageMeta('admin', 'departments');
    const people = d.reduce((s, x) => s + x.mentors + x.mentees, 0);
    return `<div data-ap-root="departments">
      ${head('Departments', meta.sub)}
      <div class="grid grid-4">
        ${stat('Departments', d.length, 'In the programme', 'building-2', 'tone-indigo')}
        ${stat('People', people, `${MUI.plural(MENTORS.length, 'mentor')} · ${MUI.plural(MENTEES.length, 'mentee')}`, 'users-round')}
        ${stat('Active mentorships', d.reduce((s, x) => s + x.active, 0), 'Matched mentees', 'handshake', 'tone-green')}
        ${stat('Largest department', esc(d.slice().sort((a, b) => (b.mentors + b.mentees) - (a.mentors + a.mentees))[0].name), 'By number of people', 'trophy', 'tone-amber')}
      </div>
      <div class="ap-dept-grid section">${d.map(x => `<article class="card ap-dept" aria-labelledby="dept-${slug(x.name)}">
        <h2 id="dept-${slug(x.name)}">${esc(x.name)}</h2>
        <dl class="ap-dept-stats"><div><dt>Mentors</dt><dd>${x.mentors}</dd></div><div><dt>Mentees</dt><dd>${x.mentees}</dd></div><div><dt>Active</dt><dd>${x.active}</dd></div></dl>
        <div class="ap-dept-bars">
          <div><span class="muted small">Goals completed</span>${miniBar(x.goalPct, pctTone(x.goalPct))}<strong>${x.goalsTotal ? `${x.goalPct}%` : '–'}</strong></div>
          <div><span class="muted small">Tasks completed</span>${miniBar(x.taskPct, pctTone(x.taskPct))}<strong>${x.tasksTotal ? `${x.taskPct}%` : '–'}</strong></div>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" data-go="departments/${slug(x.name)}" aria-label="View members of ${esc(x.name)}">View members</button></article>`).join('')}</div></div>`;
  }

  function departmentDetail(name){
    const x = ReportData.admin(6).departments.find(d => d.name === name);
    const mentors = MENTORS.filter(m => m.department === name), rows = menteeRows().filter(r => r.mentee.department === name);
    const active = Mentorships.all().filter(m => m.status === 'active');
    return `<div data-ap-root="department">
      <div class="profile-back"><button type="button" class="btn btn-ghost btn-sm" data-go="departments">${icon('arrow-left')}Back to Departments</button></div>
      ${head(name, `${MUI.plural(x.mentors, 'mentor')} · ${MUI.plural(x.mentees, 'mentee')} · ${MUI.plural(x.active, 'active mentorship')}`)}
      <div class="grid grid-4">
        ${stat('Mentors', x.mentors, `${mentors.filter(m => m.availability !== 'unavailable').length} accepting mentees`, 'users-round', 'tone-indigo')}
        ${stat('Mentees', x.mentees, `${rows.filter(r => !r.ms).length} waiting for a mentor`, 'user-round', 'tone-green')}
        ${stat('Goals completed', x.goalsTotal ? `${x.goalPct}%` : '–', `${x.goalsDone} of ${MUI.plural(x.goalsTotal, 'goal')}`, 'target')}
        ${stat('Tasks completed', x.tasksTotal ? `${x.taskPct}%` : '–', `${x.tasksDone} of ${MUI.plural(x.tasksTotal, 'task')}`, 'list-checks', 'tone-amber')}
      </div>
      <section class="card section" aria-labelledby="deptMentors"><div class="card-header"><h2 id="deptMentors">Mentors</h2></div>
        ${mentors.length ? `<div class="tv-table-wrap"><table class="tv-table rp-table"><thead><tr><th scope="col">Mentor</th><th scope="col">Availability</th><th scope="col">Active mentees</th></tr></thead><tbody>${mentors.map(m => `<tr>
          <td><button type="button" class="link-btn tv-title rp-person" data-go="mentors/${m.id}">${MUI.avatar(m, 'avatar-sm')}<span>${esc(m.name)}<small class="tv-sub">${esc(m.title || '')}</small></span></button></td>
          <td>${esc(({ available:'Available', limited:'Limited availability', unavailable:'Unavailable' })[m.availability] || m.availability || '–')}</td>
          <td>${active.filter(a => a.mentorId === m.id).length}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No mentors in this department yet.</p>'}</section>
      <section class="card section" aria-labelledby="deptMentees"><div class="card-header"><h2 id="deptMentees">Mentees</h2></div>
        ${rows.length ? `<div class="tv-table-wrap"><table class="tv-table rp-table"><thead><tr><th scope="col">Mentee</th><th scope="col">Mentor</th><th scope="col">Goal progress</th></tr></thead><tbody>${rows.map(r => `<tr>
          <td><button type="button" class="link-btn tv-title rp-person" data-ap="details" data-id="${r.mentee.id}">${MUI.avatar(r.mentee, 'avatar-sm')}<span>${esc(r.mentee.name)}<small class="tv-sub">${esc(r.mentee.jobTitle || '')}</small></span></button></td>
          <td>${r.mentor ? esc(r.mentor.name) : '<span class="badge badge-amber">Waiting for a mentor</span>'}</td>
          <td class="rp-cell-bar">${miniBar(r.progress, pctTone(r.progress))}<span>${r.progress}%</span></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No mentees in this department yet.</p>'}</section>
    </div>`;
  }

  /* ================= Pages ================= */
  const notFound = () => `<div data-ap-root="missing">${MUI.empty('search-x', 'Department not found', 'It may have been renamed or removed.', `<button type="button" class="btn btn-secondary" data-go="departments">${icon('arrow-left')}Back to Departments</button>`)}</div>`;
  const delegate = () => {
    const root = $('[data-ap-root]'); if (!root || root.dataset.apRoot === 'mentees') return;
    root.addEventListener('click', e => { const el = e.target.closest('[data-ap="details"]'); if (el) openDetails(el.dataset.id); });
  };

  PageViews.register(['mentees'], { handles:id => id === 'mentees', subs:() => false, render:() => menteesPage(), mount:mountMentees, liveRefresh(){ if (state.page === 'mentees') renderMentees(); } });
  PageViews.register(['departments'], {
    handles:id => id === 'departments', subs:id => id === 'departments',
    render:(id, sub) => { if (!sub) return departmentsPage(); const d = deptBySlug(sub); return d ? departmentDetail(d) : notFound(); },
    mount:delegate,
    titleFor(sub){ return deptBySlug(sub) || 'Department not found'; }
  });
  return { slug, deptBySlug };
})();
