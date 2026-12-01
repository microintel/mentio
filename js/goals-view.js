/* Stage 5 – Goals, skill roadmaps and the mentee Progress page (UI).
   Routes: goals · goals/roadmaps · goals/<goalId> · goals/<roadmapId> · progress */

/* ---------- Shared markup (also used by dashboards and My Mentees) ---------- */
const GoalUI = (() => {
  const esc = escapeHtml;
  const icon = n => `<i data-lucide="${n}"></i>`;

  const statusBadge = g => { const s = Goals.display(g); return MUI.badge(s.label, s.tone); };
  const priorityBadge = p => MUI.badge(`${p} priority`, GOAL_PRIORITY[p].tone, false);
  const barTone = g => { const k = Goals.display(g).key; return k === 'completed' ? 'green' : k === 'overdue' ? 'red' : k === 'on-hold' ? 'amber' : ''; };
  const catMeta = c => GOAL_CATEGORIES[c] || GOAL_CATEGORIES.Other;
  const menteeName = id => (getMentee(id) || {}).name || 'Mentee';
  const statCard = (label, value, sub, ic, tone = '') => `<div class="card stat"><span class="stat-top"><span>${esc(label)}</span><span class="stat-icon ${tone}">${icon(ic)}</span></span>
    <span class="stat-value">${value}</span><span class="stat-sub">${esc(sub)}</span></div>`;

  /* Deadline line for a goal */
  function dueLine(g){
    if (g.status === 'completed') return `<span class="goal-due">${icon('check-circle-2')}Completed ${esc(MUI.date(g.completedAt))}</span>`;
    const late = Goals.isOverdue(g);
    return `<span class="goal-due ${late ? 'is-late' : ''}">${icon(late ? 'alert-triangle' : 'calendar-days')}${esc(GDate.rel(g.deadline))} · ${esc(GDate.short(g.deadline))}</span>`;
  }

  /* Small clickable goal row (dashboards, My Mentees, My Mentor) */
  function compactGoal(g, linkTo){
    const link = linkTo && canAccess(state.user.roleKey, 'goals') ? ` data-go="${linkTo}" role="link" tabindex="0"` : '';
    return `<div class="goal"${link}>
      <div class="goal-top"><strong>${esc(g.title)}</strong>${statusBadge(g)}</div>
      ${MUI.progress(g.progress, barTone(g))}
      <div class="goal-meta muted small"><span>${g.progress}% · ${esc(g.category)}</span>${dueLine(g)}</div></div>`;
  }

  /* Full goal card */
  function goalCard(g, { showMentee = false } = {}){
    const a = currentActor(), track = GoalAccess.canTrack(g, a), edit = GoalAccess.canEdit(g, a), done = g.status === 'completed', late = Goals.isOverdue(g);
    const cat = catMeta(g.category);
    return `
    <article class="card goal-card ${done ? 'is-done' : ''} ${late ? 'is-late' : ''}" aria-labelledby="gc-${g.id}">
      <div class="goal-card-top">
        <span class="goal-ico ${cat.tone ? `tone-${cat.tone}` : ''}" aria-hidden="true">${icon(cat.icon)}</span>
        <div class="grow"><h3 id="gc-${g.id}"><button type="button" class="link-btn" data-gv="open" data-id="${g.id}">${esc(g.title)}</button></h3>
          <p class="muted small">${showMentee ? `${esc(menteeName(g.menteeId))} · ` : ''}${esc(g.category)}</p></div>
        ${statusBadge(g)}
      </div>
      ${g.description ? `<p class="goal-desc">${esc(g.description)}</p>` : ''}
      <div class="progress-row">
        <div class="progress-meta"><span class="muted small">Progress</span><strong>${g.progress}%</strong></div>
        ${MUI.progress(g.progress, barTone(g))}
      </div>
      ${TaskUI.goalLine(g)}
      <div class="goal-card-foot">${dueLine(g)}${priorityBadge(g.priority)}</div>
      <div class="goal-actions">
        <button type="button" class="btn btn-secondary btn-sm" data-gv="open" data-id="${g.id}">Details</button>
        ${track && !done ? `<button type="button" class="btn btn-secondary btn-sm" data-gv="progress" data-id="${g.id}">${icon('sliders-horizontal')}Update progress</button>
          <button type="button" class="btn btn-primary btn-sm" data-gv="complete" data-id="${g.id}">${icon('check')}Complete</button>` : ''}
        ${track && done ? `<button type="button" class="btn btn-secondary btn-sm" data-gv="reopen" data-id="${g.id}">${icon('rotate-ccw')}Reopen</button>` : ''}
        ${edit ? `<span class="spacer"></span>
          <button type="button" class="icon-btn sm" data-gv="edit-goal" data-id="${g.id}" aria-label="Edit ${esc(g.title)}">${icon('pencil')}</button>
          <button type="button" class="icon-btn sm danger" data-gv="delete-goal" data-id="${g.id}" aria-label="Delete ${esc(g.title)}">${icon('trash-2')}</button>` : ''}
      </div>
    </article>`;
  }

  /* One dot per milestone: filled = done, red outline = overdue */
  const dots = r => `<div class="dots" aria-hidden="true">${Roadmaps.milestones(r).map(m =>
    `<span class="dot-m ${m.completed ? 'done' : Roadmaps.isLate(m) ? 'late' : ''}" title="${esc(m.title)}"></span>`).join('')}</div>`;

  function nextLine(p){
    if (!p.total) return `<p class="road-next">${icon('flag')}No milestones yet</p>`;
    if (!p.next) return `<p class="road-next">${icon('check-circle-2')}All milestones complete</p>`;
    const late = GDate.until(p.next.deadline) < 0;
    return `<p class="road-next ${late ? 'is-late' : ''}">${icon(late ? 'alert-triangle' : 'flag')}<span>Next: ${esc(p.next.title)} · ${esc(GDate.rel(p.next.deadline))}</span></p>`;
  }

  /* Roadmap card */
  function roadmapCard(r, { showMentee = false } = {}){
    const a = currentActor(), edit = GoalAccess.canEdit(r, a), p = Roadmaps.progress(r), goal = r.goalId ? Goals.get(r.goalId) : null;
    return `
    <article class="card road-card" aria-labelledby="rc-${r.id}">
      <div class="goal-card-top">
        <span class="goal-ico tone-indigo" aria-hidden="true">${icon('route')}</span>
        <div class="grow"><h3 id="rc-${r.id}"><button type="button" class="link-btn" data-gv="open" data-id="${r.id}">${esc(r.title)}</button></h3>
          <p class="muted small">${showMentee ? `${esc(menteeName(r.menteeId))} · ` : ''}${esc(r.skillCategory)}${goal ? ` · Goal: ${esc(goal.title)}` : ''}</p></div>
        ${p.total && p.pct === 100 ? MUI.badge('Complete', 'green') : p.overdue ? MUI.badge(`${p.overdue} overdue`, 'red') : ''}
      </div>
      <div class="progress-row">
        <div class="progress-meta"><span class="muted small">${p.done} of ${MUI.plural(p.total, 'milestone')}</span><strong>${p.pct}%</strong></div>
        ${MUI.progress(p.pct, p.pct === 100 ? 'green' : p.overdue ? 'red' : '')}
      </div>
      ${p.total ? dots(r) : ''}
      ${nextLine(p)}
      <div class="goal-actions">
        <button type="button" class="btn btn-secondary btn-sm" data-gv="open" data-id="${r.id}">${icon('route')}Open roadmap</button>
        ${edit ? `<span class="spacer"></span>
          <button type="button" class="icon-btn sm" data-gv="edit-road" data-id="${r.id}" aria-label="Edit ${esc(r.title)}">${icon('pencil')}</button>
          <button type="button" class="icon-btn sm danger" data-gv="delete-road" data-id="${r.id}" aria-label="Delete ${esc(r.title)}">${icon('trash-2')}</button>` : ''}
      </div>
    </article>`;
  }

  /* Vertical milestone timeline for one roadmap */
  function timeline(r, { manage = true } = {}){
    const a = currentActor(), list = Roadmaps.milestones(r);
    if (!list.length) return '<p class="muted">No milestones yet.</p>';
    const canToggle = manage && GoalAccess.canTrack(r, a);
    return `<ol class="mtl">${list.map(m => {
      const late = Roadmaps.isLate(m), edit = manage && GoalAccess.canEditMilestone(r, m, a);
      const node = canToggle
        ? `<button type="button" class="mtl-node" data-gv="toggle-ms" data-id="${r.id}" data-ms="${m.id}" aria-pressed="${m.completed}" aria-label="Mark milestone done: ${esc(m.title)}">${m.completed ? icon('check') : ''}</button>`
        : `<span class="mtl-node" role="img" aria-label="${m.completed ? 'Completed' : 'Not completed'}">${m.completed ? icon('check') : ''}</span>`;
      const when = m.completed
        ? `<span>Completed ${esc(MUI.date(m.completedAt))}</span><span>Deadline ${esc(GDate.fmt(m.deadline))}</span>`
        : `<span class="${late ? 'is-late' : ''}">${esc(GDate.rel(m.deadline))}</span><span>${esc(GDate.fmt(m.deadline))}</span>`;
      return `<li class="mtl-item ${m.completed ? 'done' : ''} ${late ? 'late' : ''}">${node}
        <div class="mtl-body"><div class="mtl-top"><span class="mtl-title">${esc(m.title)}</span>
          ${edit ? `<span class="mtl-actions">
            <button type="button" class="icon-btn sm" data-gv="edit-ms" data-id="${r.id}" data-ms="${m.id}" aria-label="Edit milestone ${esc(m.title)}">${icon('pencil')}</button>
            <button type="button" class="icon-btn sm danger" data-gv="delete-ms" data-id="${r.id}" data-ms="${m.id}" aria-label="Delete milestone ${esc(m.title)}">${icon('trash-2')}</button></span>` : ''}</div>
          <div class="mtl-meta">${when}</div>
          ${m.description ? `<p class="mtl-desc">${esc(m.description)}</p>` : ''}</div></li>`;
    }).join('')}</ol>`;
  }

  return { statusBadge, priorityBadge, barTone, catMeta, menteeName, statCard, dueLine, compactGoal, goalCard, roadmapCard, timeline, dots, nextLine };
})();

/* ---------- Pages ---------- */
const GoalsView = (() => {
  const esc = escapeHtml;
  const icon = n => `<i data-lucide="${n}"></i>`;
  const gf = { q:'', status:'all', category:'all', priority:'all', mentee:'all', sort:'deadline' };   // goal filters (kept for the browser session)
  const rf = { q:'', category:'all', mentee:'all', sort:'deadline' };                                   // roadmap filters
  const role = () => state.user.roleKey;
  const clamp = v => Math.min(100, Math.max(0, Math.round(Number(v) || 0)));

  const notFound = (what, back = 'goals', label = 'Back to Goals') => `<div data-gv-root>${MUI.empty('search-x', `${what} not found`, 'It may have been deleted, or you may not have access to it.',
    `<button type="button" class="btn btn-secondary" data-go="${back}">${icon('arrow-left')}${label}</button>`)}</div>`;

  const tabs = active => `<nav class="tabs" aria-label="Goals sections">
    <button type="button" class="tab" data-go="goals" ${active === 'goals' ? 'aria-current="page"' : ''}>Goals</button>
    <button type="button" class="tab" data-go="goals/roadmaps" ${active === 'roadmaps' ? 'aria-current="page"' : ''}>Skill roadmaps</button></nav>`;

  function pageHead(title, sub, buttons = ''){
    return `<div class="page-head"><div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div>${buttons ? `<div class="row">${buttons}</div>` : ''}</div>`;
  }
  const canCreate = () => role() === 'mentor' || role() === 'mentee';

  /* ================= Goals list ================= */
  function goalsPage(){
    const a = currentActor(), mentees = GoalAccess.menteesFor(a), meta = pageMeta(role(), 'goals');
    const opt = (list, all) => `<option value="all">${all}</option>${list.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('')}`;
    return `<div data-gv-root="goals">
      ${pageHead('Goals', meta.sub, canCreate() ? `<button type="button" class="btn btn-primary" data-gv="new-goal">${icon('plus')}New goal</button>` : '')}
      ${tabs('goals')}
      <div class="grid grid-4" id="gvStats"></div>
      <div class="section">
        <div class="gv-filters">
          <div class="input-wrap dir-search">${icon('search')}<input id="gvQ" class="input" type="search" autocomplete="off" aria-label="Search goals" placeholder="Search goals${role() === 'mentor' ? ' or mentees' : ''}"></div>
          <select id="gvCat" class="input" aria-label="Filter by category">${opt(Object.keys(GOAL_CATEGORIES), 'All categories')}</select>
          <select id="gvPri" class="input" aria-label="Filter by priority">${opt(Object.keys(GOAL_PRIORITY), 'All priorities')}</select>
          ${role() === 'mentor' ? `<select id="gvMentee" class="input" aria-label="Filter by mentee"><option value="all">All mentees</option>${mentees.map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select>` : ''}
          <select id="gvSort" class="input" aria-label="Sort goals"><option value="deadline">Soonest deadline</option><option value="priority">Highest priority</option><option value="progress">Most progress</option><option value="updated">Recently updated</option><option value="title">Title A–Z</option></select>
        </div>
        <div class="seg" id="gvSeg" role="group" aria-label="Filter by status"></div>
        <p class="muted small req-summary" id="gvSummary" aria-live="polite"></p>
        <div id="gvResults"></div>
      </div>
    </div>`;
  }

  const priRank = g => GOAL_PRIORITY[g.priority].rank;
  const sorters = {
    deadline:(a, b) => a.deadline.localeCompare(b.deadline) || priRank(a) - priRank(b),
    priority:(a, b) => priRank(a) - priRank(b) || a.deadline.localeCompare(b.deadline),
    progress:(a, b) => b.progress - a.progress || a.deadline.localeCompare(b.deadline),
    updated:(a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)),
    title:(a, b) => a.title.localeCompare(b.title)
  };

  function renderGoalResults(){
    const root = $('[data-gv-root="goals"]'); if (!root) return;
    const a = currentActor(), all = Goals.visible(a), mentor = role() === 'mentor';
    const s = GoalStats.summary(all);
    $('#gvStats', root).innerHTML =
      GoalUI.statCard('Total goals', s.total, `${s.active} active`, 'target') +
      GoalUI.statCard('Average progress', `${s.avg}%`, 'Across active goals', 'trending-up', 'tone-green') +
      GoalUI.statCard('Completed', s.completed, s.total ? `${Math.round(s.completed / s.total * 100)}% of all goals` : 'No goals yet', 'check-circle-2', 'tone-green') +
      GoalUI.statCard('Overdue', s.overdue, s.overdue ? 'Past their deadline' : s.dueSoon ? `${s.dueSoon} due this week` : 'Nothing overdue', 'alert-triangle', s.overdue ? 'tone-red' : 'tone-amber');

    const q = gf.q.trim().toLowerCase();
    const base = all.filter(g => {
      if (gf.category !== 'all' && g.category !== gf.category) return false;
      if (gf.priority !== 'all' && g.priority !== gf.priority) return false;
      if (mentor && gf.mentee !== 'all' && g.menteeId !== gf.mentee) return false;
      if (!q) return true;
      return q.split(/\s+/).every(t => `${g.title} ${g.description} ${g.category} ${GoalUI.menteeName(g.menteeId)}`.toLowerCase().includes(t));
    });
    const keyOf = g => Goals.display(g).key;
    const counts = { all:base.length };
    [...Object.keys(GOAL_STATUS), 'overdue'].forEach(k => { counts[k] = base.filter(g => keyOf(g) === k).length; });
    const chips = [['all', 'All'], ['not-started', 'Not started'], ['in-progress', 'In progress'], ['on-hold', 'On hold'], ['overdue', 'Overdue'], ['completed', 'Completed']];
    $('#gvSeg', root).innerHTML = chips.map(([k, l]) => `<button type="button" class="seg-btn" data-gv="seg" data-val="${k}" aria-pressed="${gf.status === k}">${l}<span class="seg-count">${counts[k]}</span></button>`).join('');

    const list = base.filter(g => gf.status === 'all' || keyOf(g) === gf.status).sort(sorters[gf.sort] || sorters.deadline);
    $('#gvSummary', root).textContent = all.length ? `Showing ${list.length} of ${MUI.plural(all.length, 'goal')}` : '';
    const cards = items => `<div class="goal-grid">${items.map(g => GoalUI.goalCard(g, { showMentee:mentor })).join('')}</div>`;
    let html;
    if (!all.length){
      html = MUI.empty('target', 'No goals yet',
        mentor ? 'Create a goal for one of your mentees to get started.' : 'Set a goal to start tracking your progress. Your mentor can add goals for you too.',
        canCreate() ? `<button type="button" class="btn btn-primary" data-gv="new-goal">${icon('plus')}New goal</button>` : '');
    } else if (!list.length){
      html = MUI.empty('search-x', 'No goals match your filters', 'Try a different search or clear the filters.', `<button type="button" class="btn btn-secondary" data-gv="clear-goals">${icon('x')}Clear filters</button>`);
    } else if (gf.status === 'all'){
      const active = list.filter(g => g.status !== 'completed'), done = list.filter(g => g.status === 'completed');
      html = (active.length ? `<section class="gv-section"><h2 class="gv-section-title">Active goals <span class="badge">${active.length}</span></h2>${cards(active)}</section>` : '') +
             (done.length ? `<section class="gv-section"><h2 class="gv-section-title">Completed goals <span class="badge badge-green">${done.length}</span></h2>${cards(done)}</section>` : '');
    } else html = cards(list);
    $('#gvResults', root).innerHTML = html;
    refreshIcons();
  }

  /* ================= Roadmaps list ================= */
  function roadmapsPage(){
    const a = currentActor(), mentees = GoalAccess.menteesFor(a), meta = pageMeta(role(), 'goals');
    return `<div data-gv-root="roadmaps">
      ${pageHead('Goals', meta.sub, canCreate() ? `<button type="button" class="btn btn-primary" data-gv="new-road">${icon('plus')}New roadmap</button>` : '')}
      ${tabs('roadmaps')}
      <div class="grid grid-4" id="gvStats"></div>
      <div class="section">
        <div class="gv-filters">
          <div class="input-wrap dir-search">${icon('search')}<input id="rvQ" class="input" type="search" autocomplete="off" aria-label="Search roadmaps" placeholder="Search roadmaps${role() === 'mentor' ? ' or mentees' : ''}"></div>
          <select id="rvCat" class="input" aria-label="Filter by skill category"><option value="all">All skill categories</option>${SKILL_CATEGORIES.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select>
          ${role() === 'mentor' ? `<select id="rvMentee" class="input" aria-label="Filter by mentee"><option value="all">All mentees</option>${mentees.map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select>` : ''}
          <select id="rvSort" class="input" aria-label="Sort roadmaps"><option value="deadline">Next milestone</option><option value="high">Progress (highest)</option><option value="low">Progress (lowest)</option><option value="title">Title A–Z</option></select>
        </div>
        <p class="muted small req-summary" id="rvSummary" aria-live="polite"></p>
        <div id="rvResults"></div>
      </div>
    </div>`;
  }

  function renderRoadResults(){
    const root = $('[data-gv-root="roadmaps"]'); if (!root) return;
    const a = currentActor(), all = Roadmaps.visible(a), mentor = role() === 'mentor', s = GoalStats.roadmapSummary(all);
    $('#gvStats', root).innerHTML =
      GoalUI.statCard('Roadmaps', s.roadmaps, s.roadmaps ? 'Skill paths in progress' : 'None yet', 'route') +
      GoalUI.statCard('Overall progress', `${s.pct}%`, `${s.done} of ${s.milestones} milestones done`, 'trending-up', 'tone-green') +
      GoalUI.statCard('Milestones left', s.open, 'Still to complete', 'flag', 'tone-amber') +
      GoalUI.statCard('Overdue milestones', s.overdue, s.overdue ? 'Past their deadline' : 'Nothing overdue', 'alert-triangle', s.overdue ? 'tone-red' : 'tone-green');
    const q = rf.q.trim().toLowerCase();
    const list = all.filter(r => {
      if (rf.category !== 'all' && r.skillCategory !== rf.category) return false;
      if (mentor && rf.mentee !== 'all' && r.menteeId !== rf.mentee) return false;
      if (!q) return true;
      const g = r.goalId ? Goals.get(r.goalId) : null;
      return q.split(/\s+/).every(t => `${r.title} ${r.description} ${r.skillCategory} ${GoalUI.menteeName(r.menteeId)} ${g ? g.title : ''}`.toLowerCase().includes(t));
    });
    const key = r => { const p = Roadmaps.progress(r); return p.next ? p.next.deadline : '9999-12-31'; };
    const by = { deadline:(x, y) => key(x).localeCompare(key(y)), high:(x, y) => Roadmaps.progress(y).pct - Roadmaps.progress(x).pct,
                 low:(x, y) => Roadmaps.progress(x).pct - Roadmaps.progress(y).pct, title:(x, y) => x.title.localeCompare(y.title) };
    list.sort(by[rf.sort] || by.deadline);
    $('#rvSummary', root).textContent = all.length ? `Showing ${list.length} of ${MUI.plural(all.length, 'roadmap')}` : '';
    $('#rvResults', root).innerHTML = !all.length
      ? MUI.empty('route', 'No skill roadmaps yet', mentor ? 'Create a roadmap with milestones to map out a mentee’s next skills.' : 'Create a roadmap to break a skill into milestones. Your mentor can add roadmaps and milestones for you too.',
          canCreate() ? `<button type="button" class="btn btn-primary" data-gv="new-road">${icon('plus')}New roadmap</button>` : '')
      : !list.length ? MUI.empty('search-x', 'No roadmaps match your filters', 'Try a different search or clear the filters.', `<button type="button" class="btn btn-secondary" data-gv="clear-roads">${icon('x')}Clear filters</button>`)
      : `<div class="goal-grid">${list.map(r => GoalUI.roadmapCard(r, { showMentee:mentor })).join('')}</div>`;
    refreshIcons();
  }

  /* ================= Goal detail ================= */
  const fact = (k, v) => `<div class="fact"><dt>${k}</dt><dd>${v}</dd></div>`;

  function goalDetail(g){
    const a = currentActor(), track = GoalAccess.canTrack(g, a), edit = GoalAccess.canEdit(g, a), done = g.status === 'completed';
    const cat = GoalUI.catMeta(g.category), creator = GoalAccess.creatorOf(g), mentee = getMentee(g.menteeId);
    const roads = Roadmaps.forGoal(g.id), left = GDate.until(g.deadline), late = Goals.isOverdue(g);
    const setBy = (creator.role === 'mentor' && a.role === 'mentor') || (creator.role === 'mentee' && a.role === 'mentee') ? 'You' : `${creator.name} (${creator.role})`;
    return `<div data-gv-root="goal">
      <div class="profile-back"><button type="button" class="btn btn-ghost btn-sm" data-go="goals">${icon('arrow-left')}Back to Goals</button></div>
      <section class="card mentor-hero">
        <span class="goal-ico ${cat.tone ? `tone-${cat.tone}` : ''}" style="width:56px;height:56px" aria-hidden="true">${icon(cat.icon)}</span>
        <div class="mentor-hero-main">
          <h1>${esc(g.title)}</h1>
          <div class="chips" style="margin-top:var(--sp-3)">${GoalUI.statusBadge(g)}${GoalUI.priorityBadge(g.priority)}<span class="badge">${esc(g.category)}</span></div>
          ${g.description ? `<p class="profile-text" style="margin-top:var(--sp-3)">${esc(g.description)}</p>` : ''}
        </div>
        <div class="mentor-hero-actions">
          ${track && !done ? `<button type="button" class="btn btn-secondary" data-gv="progress" data-id="${g.id}">${icon('sliders-horizontal')}Update progress</button>
            <button type="button" class="btn btn-primary" data-gv="complete" data-id="${g.id}">${icon('check')}Mark completed</button>` : ''}
          ${track && done ? `<button type="button" class="btn btn-secondary" data-gv="reopen" data-id="${g.id}">${icon('rotate-ccw')}Reopen goal</button>` : ''}
          ${edit ? `<button type="button" class="btn btn-secondary" data-gv="edit-goal" data-id="${g.id}">${icon('pencil')}Edit</button>
            <button type="button" class="btn btn-secondary btn-danger-text" data-gv="delete-goal" data-id="${g.id}">${icon('trash-2')}Delete</button>` : ''}
        </div>
      </section>
      <div class="profile-layout">
        <div class="stack">
          <section class="card"><h3>Progress</h3>
            <div class="progress-row">
              <div class="progress-meta"><span class="big-pct">${g.progress}%</span><span class="muted small">${done ? 'Goal completed' : late ? 'Past deadline' : 'Complete'}</span></div>
              <div class="progress xl ${GoalUI.barTone(g)}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${g.progress}"><span style="width:${g.progress}%"></span></div>
            </div>
            <div class="kv">
              <div><strong>${done ? '–' : left < 0 ? Math.abs(left) : left}</strong><span class="muted small">${done ? 'Days left' : left < 0 ? 'Days overdue' : 'Days left'}</span></div>
              <div><strong>${roads.length}</strong><span class="muted small">Roadmaps</span></div>
              <div><strong>${roads.reduce((n, r) => n + Roadmaps.progress(r).done, 0)}/${roads.reduce((n, r) => n + Roadmaps.progress(r).total, 0)}</strong><span class="muted small">Milestones</span></div>
            </div>
          </section>
          <section class="card">
            <div class="card-header"><h3>Roadmap &amp; milestones</h3>${canCreate() ? `<button type="button" class="btn btn-secondary btn-sm" data-gv="new-road" data-goal="${g.id}">${icon('plus')}New roadmap</button>` : ''}</div>
            ${roads.length ? roads.map(r => { const p = Roadmaps.progress(r), addOk = GoalAccess.canAddMilestone(r, a); return `
              <div class="road-block">
                <div class="road-block-head"><div><button type="button" class="link-btn" data-gv="open" data-id="${r.id}"><strong>${esc(r.title)}</strong></button>
                  <span class="muted small block">${esc(r.skillCategory)} · ${p.done} of ${MUI.plural(p.total, 'milestone')} · ${p.pct}%</span></div>
                  ${addOk ? `<button type="button" class="btn btn-ghost btn-sm" data-gv="add-ms" data-id="${r.id}">${icon('plus')}Milestone</button>` : ''}</div>
                <div class="progress-row" style="margin-bottom:var(--sp-4)">${MUI.progress(p.pct, p.pct === 100 ? 'green' : p.overdue ? 'red' : '')}</div>
                ${GoalUI.timeline(r)}</div>`; }).join('')
              : '<p class="muted">No roadmap is linked to this goal yet. Create one to break the goal into milestones with deadlines.</p>'}
          </section>
          ${TaskUI.goalTasksCard(g)}
        </div>
        <div class="stack">
          <section class="card"><h3>Details</h3>
            <dl class="fact-list">
              ${fact('Mentee', a.role === 'mentor' && mentee ? `<button type="button" class="link-btn" data-go="my-mentees/${mentee.id}">${esc(mentee.name)}</button>` : esc(mentee ? mentee.name : '–'))}
              ${fact('Category', esc(g.category))}
              ${fact('Priority', esc(g.priority))}
              ${fact('Status', GoalUI.statusBadge(g))}
              ${fact('Start date', esc(GDate.fmt(g.startDate)))}
              ${fact('Deadline', esc(GDate.fmt(g.deadline)))}
              ${done ? fact('Completed', esc(MUI.date(g.completedAt))) : fact('Time left', late ? `<span class="overdue">${esc(GDate.rel(g.deadline))}</span>` : esc(GDate.rel(g.deadline, 'Due')))}
              ${fact('Set by', esc(setBy))}
              ${fact('Last updated', esc(MUI.date(g.updatedAt)))}
            </dl>
            ${!edit && track ? `<p class="note-box" style="margin-top:var(--sp-4)">Only ${creator.role === 'mentor' ? 'the mentor who set' : 'the mentee who set'} this goal can edit or delete it. You can still update progress and complete milestones.</p>` : ''}
          </section>
        </div>
      </div>
    </div>`;
  }

  /* ================= Roadmap detail ================= */
  function roadmapDetail(r){
    const a = currentActor(), edit = GoalAccess.canEdit(r, a), addOk = GoalAccess.canAddMilestone(r, a), p = Roadmaps.progress(r);
    const goal = r.goalId ? Goals.get(r.goalId) : null, creator = GoalAccess.creatorOf(r), mentee = getMentee(r.menteeId);
    const setBy = creator.role === a.role ? 'You' : `${creator.name} (${creator.role})`;
    return `<div data-gv-root="road">
      <div class="profile-back"><button type="button" class="btn btn-ghost btn-sm" data-go="goals/roadmaps">${icon('arrow-left')}Back to Skill roadmaps</button></div>
      <section class="card mentor-hero">
        <span class="goal-ico tone-indigo" style="width:56px;height:56px" aria-hidden="true">${icon('route')}</span>
        <div class="mentor-hero-main">
          <h1>${esc(r.title)}</h1>
          <div class="chips" style="margin-top:var(--sp-3)"><span class="badge badge-indigo">${esc(r.skillCategory)}</span>
            ${p.total && p.pct === 100 ? MUI.badge('Complete', 'green') : p.overdue ? MUI.badge(`${p.overdue} overdue`, 'red') : ''}
            ${goal ? `<button type="button" class="badge badge-sky link-btn" data-go="goals/${goal.id}">${esc(goal.title)}</button>` : ''}</div>
          ${r.description ? `<p class="profile-text" style="margin-top:var(--sp-3)">${esc(r.description)}</p>` : ''}
        </div>
        <div class="mentor-hero-actions">
          ${addOk ? `<button type="button" class="btn btn-primary" data-gv="add-ms" data-id="${r.id}">${icon('plus')}Add milestone</button>` : ''}
          ${edit ? `<button type="button" class="btn btn-secondary" data-gv="edit-road" data-id="${r.id}">${icon('pencil')}Edit</button>
            <button type="button" class="btn btn-secondary btn-danger-text" data-gv="delete-road" data-id="${r.id}">${icon('trash-2')}Delete</button>` : ''}
        </div>
      </section>
      <div class="profile-layout">
        <section class="card"><h3>Milestone timeline</h3>
          ${p.total ? GoalUI.timeline(r) : MUI.empty('flag', 'No milestones yet', addOk ? 'Add the first milestone to start tracking this roadmap.' : 'Milestones will appear here once they are added.',
            addOk ? `<button type="button" class="btn btn-primary" data-gv="add-ms" data-id="${r.id}">${icon('plus')}Add milestone</button>` : '')}
        </section>
        <div class="stack">
          <section class="card"><h3>Roadmap progress</h3>
            <div class="progress-row">
              <div class="progress-meta"><span class="big-pct">${p.pct}%</span><span class="muted small">${p.done} of ${MUI.plural(p.total, 'milestone')}</span></div>
              <div class="progress xl ${p.pct === 100 ? 'green' : p.overdue ? 'red' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.pct}"><span style="width:${p.pct}%"></span></div>
            </div>
            <div class="kv">
              <div><strong>${p.done}</strong><span class="muted small">Done</span></div>
              <div><strong>${p.open}</strong><span class="muted small">Remaining</span></div>
              <div><strong>${p.overdue}</strong><span class="muted small">Overdue</span></div>
            </div>
            ${p.total ? `<div style="margin-top:var(--sp-4)">${GoalUI.nextLine(p)}</div>` : ''}
          </section>
          <section class="card"><h3>Details</h3>
            <dl class="fact-list">
              ${fact('Mentee', a.role === 'mentor' && mentee ? `<button type="button" class="link-btn" data-go="my-mentees/${mentee.id}">${esc(mentee.name)}</button>` : esc(mentee ? mentee.name : '–'))}
              ${fact('Skill category', esc(r.skillCategory))}
              ${fact('Linked goal', goal ? `<button type="button" class="link-btn" data-go="goals/${goal.id}">${esc(goal.title)}</button>` : 'None')}
              ${fact('Created by', esc(setBy))}
              ${fact('Created', esc(MUI.date(r.createdAt)))}
            </dl>
            ${!edit ? `<p class="note-box" style="margin-top:var(--sp-4)">Only ${creator.role === 'mentor' ? 'the mentor who created' : 'the mentee who created'} this roadmap can edit or delete it. You can still complete milestones${addOk ? ' and add new ones' : ''}.</p>` : ''}
          </section>
        </div>
      </div>
    </div>`;
  }

  /* ================= Mentee Progress page ================= */
  function progressPage(){
    const a = currentActor(), goals = Goals.visible(a), roads = Roadmaps.visible(a), s = GoalStats.summary(goals), rs = GoalStats.roadmapSummary(roads);
    const active = goals.filter(g => g.status !== 'completed').sort(sorters.deadline), done = goals.filter(g => g.status === 'completed');
    const up = GoalStats.upcoming(roads, 6);
    return `<div data-gv-root="progress">
      ${pageHead('Progress', pageMeta(role(), 'progress').sub, `<button type="button" class="btn btn-secondary" data-go="goals">${icon('target')}Goals</button><button type="button" class="btn btn-secondary" data-go="goals/roadmaps">${icon('route')}Roadmaps</button>`)}
      <div class="grid grid-4">
        ${GoalUI.statCard('Active goals', s.active, `${s.avg}% average progress`, 'target')}
        ${GoalUI.statCard('Completed goals', s.completed, s.total ? `${Math.round(s.completed / s.total * 100)}% of all goals` : 'No goals yet', 'check-circle-2', 'tone-green')}
        ${GoalUI.statCard('Roadmap progress', `${rs.pct}%`, `${rs.done} of ${rs.milestones} milestones`, 'route', 'tone-indigo')}
        ${GoalUI.statCard('Overdue', s.overdue + rs.overdue, `${s.overdue} goals · ${rs.overdue} milestones`, 'alert-triangle', s.overdue + rs.overdue ? 'tone-red' : 'tone-green')}
      </div>
      <div class="grid grid-2 section">
        <div class="card"><div class="card-header"><h3>Goal progress</h3><button type="button" class="btn btn-ghost btn-sm" data-go="goals">View all</button></div>
          ${goals.length ? `<div class="stack">${active.concat(done).map(g => GoalUI.compactGoal(g, `goals/${g.id}`)).join('')}</div>` : '<p class="muted">No goals yet. Set one from the Goals page.</p>'}</div>
        <div class="card"><div class="card-header"><h3>Roadmap progress</h3><button type="button" class="btn btn-ghost btn-sm" data-go="goals/roadmaps">View all</button></div>
          ${roads.length ? `<div class="stack">${roads.map(r => { const p = Roadmaps.progress(r); return `
            <div class="goal" data-go="goals/${r.id}" role="link" tabindex="0">
              <div class="goal-top"><strong>${esc(r.title)}</strong><span class="badge">${esc(r.skillCategory)}</span></div>
              ${MUI.progress(p.pct, p.pct === 100 ? 'green' : p.overdue ? 'red' : '')}
              <div class="goal-meta muted small"><span>${p.done} of ${MUI.plural(p.total, 'milestone')} · ${p.pct}%</span>${p.overdue ? `<span class="overdue">${p.overdue} overdue</span>` : ''}</div></div>`; }).join('')}</div>` : '<p class="muted">No roadmaps yet.</p>'}</div>
      </div>
      <div class="card section"><div class="card-header"><h3>Upcoming milestones</h3></div>
        ${up.length ? `<div class="list">${up.map(({ roadmap, milestone }) => { const late = Roadmaps.isLate(milestone); return `
          <div class="list-item" data-go="goals/${roadmap.id}" role="link" tabindex="0"><span class="stat-icon ${late ? 'tone-red' : ''}">${icon('flag')}</span>
            <div class="grow"><strong>${esc(milestone.title)}</strong><span class="muted small">${esc(roadmap.title)}</span></div>
            <span class="badge ${late ? 'badge-red' : ''}">${esc(GDate.rel(milestone.deadline))}</span></div>`; }).join('')}</div>` : '<p class="muted">No open milestones.</p>'}</div>
    </div>`;
  }

  /* ================= Forms ================= */
  const field = (id, label, control, extra = '') => `<div class="field ${extra}"><label for="${id}">${label}</label>${control}<p class="field-error" id="${id}Err" role="alert" hidden></p></div>`;
  const select = (id, options, value) => `<select id="${id}" class="input">${options.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  function showErrors(errs){
    $$('#gvForm .field-error').forEach(p => { p.hidden = true; });
    $$('#gvForm .input').forEach(i => i.classList.remove('invalid'));
    let first = null;
    Object.entries(errs).forEach(([id, msg]) => {
      const p = $(`#${id}Err`), i = $(`#${id}`);
      if (p){ p.textContent = msg; p.hidden = false; }
      if (i){ i.classList.add('invalid'); first = first || i; }
    });
    if (first) first.focus();
  }
  const val = id => ($(`#${id}`) || {}).value || '';
  /* Enter submits the form (except inside a textarea) */
  function submitOnEnter(submit){
    const f = $('#gvForm'); if (!f) return;
    f.addEventListener('submit', e => { e.preventDefault(); submit(); });
    f.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'BUTTON'){ e.preventDefault(); submit(); } });
  }
  function fail(res){ Toast.show('Couldn’t save', res.error, 'error'); }

  function openGoalForm(goal, preset = {}){
    const a = currentActor(), editing = !!goal, mentees = GoalAccess.menteesFor(a);
    if (!canCreate()) return;
    if (!editing && a.role === 'mentor' && !mentees.length) return Toast.show('No mentees yet', 'You can create goals once you have an active mentee.', 'info');
    if (editing && !GoalAccess.canEdit(goal, a)) return Toast.show('Not allowed', 'You can only edit goals that you created.', 'warning');
    const defMentee = preset.menteeId || (gf.mentee !== 'all' && mentees.some(m => m.id === gf.mentee) ? gf.mentee : (mentees[0] || {}).id);
    const g = goal || { title:'', description:'', category:'Career', priority:'Medium', status:'not-started', progress:0, startDate:GDate.today(), deadline:GDate.offset(30), menteeId:defMentee };
    Modal.open({
      title:editing ? 'Edit goal' : a.role === 'mentor' ? 'New goal for a mentee' : 'New goal', size:'lg',
      body:`<form id="gvForm" class="form-grid" novalidate>
        ${a.role === 'mentor' ? (editing
          ? field('gfMentee', 'Mentee', `<div class="static-val" id="gfMentee">${esc(GoalUI.menteeName(g.menteeId))}</div>`, 'full')
          : field('gfMentee', 'Mentee', select('gfMentee', mentees.map(m => [m.id, m.name]), g.menteeId), 'full')) : ''}
        ${field('gfTitle', 'Title', `<input id="gfTitle" class="input" maxlength="80" autocomplete="off" placeholder="e.g. Build a portfolio website" value="${esc(g.title)}">`, 'full')}
        ${field('gfDesc', 'Description', `<textarea id="gfDesc" class="input textarea" maxlength="500" placeholder="What does success look like?">${esc(g.description)}</textarea>`, 'full')}
        ${field('gfCat', 'Category', select('gfCat', Object.keys(GOAL_CATEGORIES).map(c => [c, c]), g.category))}
        ${field('gfPri', 'Priority', select('gfPri', Object.keys(GOAL_PRIORITY).map(p => [p, p]), g.priority))}
        ${field('gfStart', 'Start date', `<input id="gfStart" class="input" type="date" value="${esc(g.startDate)}">`)}
        ${field('gfDue', 'Deadline', `<input id="gfDue" class="input" type="date" value="${esc(g.deadline)}">`)}
        ${field('gfStatus', 'Status', select('gfStatus', Object.entries(GOAL_STATUS).map(([k, s]) => [k, s.label]), g.status))}
        ${field('gfProg', 'Progress (%)', `<div class="range-row"><input id="gfRange" type="range" min="0" max="100" step="1" value="${g.progress}" aria-label="Progress slider"><input id="gfProg" class="input" type="number" min="0" max="100" step="1" inputmode="numeric" value="${g.progress}"></div>`)}
      </form>`,
      actions:[{ label:'Cancel', variant:'secondary' }, { label:editing ? 'Save changes' : 'Create goal', variant:'primary', close:false, onClick:() => submit() }]
    });
    const st = $('#gfStatus'), rg = $('#gfRange'), nm = $('#gfProg');
    const setP = v => { rg.value = v; nm.value = v; };
    const fromProgress = () => { const p = Number(rg.value); if (p === 100) st.value = 'completed'; else if (st.value === 'completed') st.value = 'in-progress'; if (p > 0 && st.value === 'not-started') st.value = 'in-progress'; };
    rg.addEventListener('input', () => { nm.value = rg.value; fromProgress(); });
    nm.addEventListener('input', () => { if (nm.value === '') return; const v = clamp(nm.value); rg.value = v; fromProgress(); });
    nm.addEventListener('blur', () => { nm.value = clamp(nm.value === '' ? rg.value : nm.value); rg.value = nm.value; });
    st.addEventListener('change', () => { if (st.value === 'completed') setP(100); else if (st.value === 'not-started') setP(0); else if (Number(rg.value) === 100) setP(90); });
    function submit(){
      const data = { title:val('gfTitle'), description:val('gfDesc'), category:val('gfCat'), priority:val('gfPri'), status:val('gfStatus'),
        startDate:val('gfStart'), deadline:val('gfDue'), progress:nm.value === '' ? NaN : clamp(nm.value), menteeId:editing ? g.menteeId : (a.role === 'mentor' ? val('gfMentee') : a.menteeId) };
      const errs = {};
      if (!data.title.trim()) errs.gfTitle = 'Enter a goal title.';
      else if (data.title.trim().length > 80) errs.gfTitle = 'Keep the title under 80 characters.';
      if (!GDate.valid(data.startDate)) errs.gfStart = 'Choose a start date.';
      if (!GDate.valid(data.deadline)) errs.gfDue = 'Choose a deadline.';
      else if (!errs.gfStart && data.deadline < data.startDate) errs.gfDue = 'The deadline can’t be before the start date.';
      if (!Number.isFinite(data.progress)) errs.gfProg = 'Enter a number from 0 to 100.';
      if (Object.keys(errs).length) return showErrors(errs);
      const res = editing ? Goals.update(g.id, data) : Goals.create(data);
      if (!res.ok) return fail(res);
      Modal.close();
      Toast.show(editing ? 'Goal updated' : 'Goal created', editing ? 'Your changes were saved.' : a.role === 'mentor' ? `Added for ${GoalUI.menteeName(res.goal.menteeId)}.` : 'It now appears in your goals.', 'success');
      afterChange();
    }
    submitOnEnter(submit);
  }

  function openProgress(goal){
    const a = currentActor();
    if (!GoalAccess.canTrack(goal, a)) return;
    const roads = Roadmaps.forGoal(goal.id).filter(r => (r.milestones || []).length);
    const rs = GoalStats.roadmapSummary(roads);
    Modal.open({
      title:'Update progress',
      body:`<form id="gvForm" class="progress-pop" novalidate>
        <div><strong>${esc(goal.title)}</strong><p class="muted small">Currently ${goal.progress}%</p></div>
        ${field('gpProg', 'New progress (%)', `<div class="range-row"><input id="gpRange" type="range" min="0" max="100" step="1" value="${goal.progress}" aria-label="Progress slider"><input id="gpProg" class="input" type="number" min="0" max="100" step="1" inputmode="numeric" value="${goal.progress}"></div>`)}
        <div class="progress lg" aria-hidden="true"><span id="gpBar" style="width:${goal.progress}%"></span></div>
        ${roads.length ? `<button type="button" class="btn btn-secondary btn-sm" id="gpMatch" style="align-self:flex-start">${icon('route')}Match roadmap progress (${rs.pct}%)</button>` : ''}
        <p class="note-box">Setting progress to 100% marks the goal as completed.</p>
      </form>`,
      actions:[{ label:'Cancel', variant:'secondary' }, { label:'Save progress', variant:'primary', close:false, onClick:() => submit() }]
    });
    const rg = $('#gpRange'), nm = $('#gpProg'), bar = $('#gpBar');
    const set = v => { rg.value = v; nm.value = v; bar.style.width = `${v}%`; };
    rg.addEventListener('input', () => set(rg.value));
    nm.addEventListener('input', () => { if (nm.value !== '') set(clamp(nm.value)); });
    nm.addEventListener('blur', () => set(clamp(nm.value === '' ? rg.value : nm.value)));
    const match = $('#gpMatch'); if (match) match.addEventListener('click', () => set(rs.pct));
    function submit(){
      if (nm.value === '') return showErrors({ gpProg:'Enter a number from 0 to 100.' });
      const res = Goals.updateProgress(goal.id, clamp(nm.value));
      if (!res.ok) return fail(res);
      Modal.close();
      Toast.show(res.completed ? 'Goal completed' : 'Progress updated', res.completed ? `“${goal.title}” is now complete.` : `“${goal.title}” is at ${res.goal.progress}%.`, 'success');
      afterChange();
    }
    submitOnEnter(submit);
  }

  function confirmDelete(title, text, onYes){
    Modal.open({ title, body:`<p>${text}</p>`, actions:[{ label:'Cancel', variant:'secondary' }, { label:'Delete', variant:'danger', onClick:onYes }] });
  }

  function openRoadForm(road, preset = {}){
    const a = currentActor(), editing = !!road, mentees = GoalAccess.menteesFor(a);
    if (!canCreate()) return;
    if (!editing && a.role === 'mentor' && !mentees.length) return Toast.show('No mentees yet', 'You can create roadmaps once you have an active mentee.', 'info');
    if (editing && !GoalAccess.canEdit(road, a)) return Toast.show('Not allowed', 'You can only edit roadmaps that you created.', 'warning');
    const goalFor = menteeId => Goals.forMentee(menteeId).filter(g => GoalAccess.canView(g, a)).sort((x, y) => x.title.localeCompare(y.title));
    const goalPreset = preset.goalId ? Goals.get(preset.goalId) : null;
    const menteeId = editing ? road.menteeId : (goalPreset ? goalPreset.menteeId : preset.menteeId || (rf.mentee !== 'all' && mentees.some(m => m.id === rf.mentee) ? rf.mentee : (mentees[0] || {}).id));
    const r = road || { title:'', description:'', skillCategory:SKILL_CATEGORIES[0], goalId:preset.goalId || '', menteeId };
    const goalOptions = id => [['', 'None']].concat(goalFor(id).map(g => [g.id, g.title]));
    Modal.open({
      title:editing ? 'Edit roadmap' : a.role === 'mentor' ? 'New roadmap for a mentee' : 'New skill roadmap', size:'lg',
      body:`<form id="gvForm" class="form-grid" novalidate>
        ${a.role === 'mentor' ? (editing
          ? field('rfMentee', 'Mentee', `<div class="static-val" id="rfMentee">${esc(GoalUI.menteeName(r.menteeId))}</div>`, 'full')
          : field('rfMentee', 'Mentee', select('rfMentee', mentees.map(m => [m.id, m.name]), menteeId), 'full')) : ''}
        ${field('rfTitle', 'Roadmap title', `<input id="rfTitle" class="input" maxlength="80" autocomplete="off" placeholder="e.g. Frontend development" value="${esc(r.title)}">`, 'full')}
        ${field('rfCat', 'Skill category', select('rfCat', SKILL_CATEGORIES.map(c => [c, c]), r.skillCategory))}
        ${field('rfGoal', 'Linked goal (optional)', select('rfGoal', goalOptions(menteeId), r.goalId || ''))}
        ${field('rfDesc', 'Description', `<textarea id="rfDesc" class="input textarea" maxlength="500" placeholder="What skills will this roadmap build?">${esc(r.description)}</textarea>`, 'full')}
      </form>`,
      actions:[{ label:'Cancel', variant:'secondary' }, { label:editing ? 'Save changes' : 'Create roadmap', variant:'primary', close:false, onClick:() => submit() }]
    });
    const ms = $('select#rfMentee');
    if (ms) ms.addEventListener('change', () => { $('#rfGoal').innerHTML = goalOptions(ms.value).map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join(''); });
    function submit(){
      const data = { title:val('rfTitle'), description:val('rfDesc'), skillCategory:val('rfCat'), goalId:val('rfGoal'), menteeId:editing ? r.menteeId : (a.role === 'mentor' ? val('rfMentee') : a.menteeId) };
      if (!data.title.trim()) return showErrors({ rfTitle:'Enter a roadmap title.' });
      const res = editing ? Roadmaps.update(road.id, data) : Roadmaps.create(data);
      if (!res.ok) return fail(res);
      Modal.close();
      Toast.show(editing ? 'Roadmap updated' : 'Roadmap created', editing ? 'Your changes were saved.' : 'Add milestones to start tracking it.', 'success');
      if (!editing && state.page === 'goals' && state.sub === 'roadmaps') return navigate(`goals/${res.roadmap.id}`);
      afterChange();
    }
    submitOnEnter(submit);
  }

  function openMilestoneForm(roadId, milestone){
    const a = currentActor(), road = Roadmaps.get(roadId), editing = !!milestone;
    if (!road) return;
    if (editing ? !GoalAccess.canEditMilestone(road, milestone, a) : !GoalAccess.canAddMilestone(road, a)) return Toast.show('Not allowed', 'You can’t change milestones on this roadmap.', 'warning');
    const m = milestone || { title:'', description:'', deadline:GDate.offset(14), completed:false };
    Modal.open({
      title:editing ? 'Edit milestone' : 'Add milestone',
      body:`<form id="gvForm" class="stack" novalidate>
        <p class="muted small">Roadmap: <strong>${esc(road.title)}</strong></p>
        ${field('mfTitle', 'Milestone title', `<input id="mfTitle" class="input" maxlength="80" autocomplete="off" placeholder="e.g. Finish the first prototype" value="${esc(m.title)}">`)}
        ${field('mfDue', 'Deadline', `<input id="mfDue" class="input" type="date" value="${esc(m.deadline)}">`)}
        ${field('mfDesc', 'Description (optional)', `<textarea id="mfDesc" class="input textarea" maxlength="300" style="min-height:80px">${esc(m.description)}</textarea>`)}
        ${editing ? `<label class="check" for="mfDone"><input type="checkbox" id="mfDone" ${m.completed ? 'checked' : ''}><span>Mark as completed</span></label>` : ''}
      </form>`,
      actions:[{ label:'Cancel', variant:'secondary' }, { label:editing ? 'Save milestone' : 'Add milestone', variant:'primary', close:false, onClick:() => submit() }]
    });
    function submit(){
      const data = { title:val('mfTitle'), description:val('mfDesc'), deadline:val('mfDue'), completed:editing ? $('#mfDone').checked : false };
      const errs = {};
      if (!data.title.trim()) errs.mfTitle = 'Enter a milestone title.';
      if (!GDate.valid(data.deadline)) errs.mfDue = 'Choose a deadline.';
      if (Object.keys(errs).length) return showErrors(errs);
      const res = editing ? Roadmaps.updateMilestone(roadId, milestone.id, data) : Roadmaps.addMilestone(roadId, data);
      if (!res.ok) return fail(res);
      Modal.close();
      Toast.show(editing ? 'Milestone updated' : 'Milestone added', editing ? 'Your changes were saved.' : `Added to “${road.title}”.`, 'success');
      afterChange();
    }
    submitOnEnter(submit);
  }

  /* ================= Actions ================= */
  /* Re-draw the current page in place, keeping the scroll position */
  function afterChange(){
    if (!state.user || (state.page !== 'goals' && state.page !== 'progress')) return;
    const y = window.scrollY;
    $('#content').innerHTML = api.render(state.page, state.sub);
    refreshIcons();
    api.mount(state.page, state.sub);
    window.scrollTo(0, y);
  }

  function onClick(e){
    const el = e.target.closest('[data-gv]'); if (!el) return;
    const act = el.dataset.gv, id = el.dataset.id, a = currentActor();
    switch (act){
      case 'open': return navigate(`goals/${id}`);
      case 'new-goal': return openGoalForm(null);
      case 'edit-goal': return openGoalForm(Goals.get(id));
      case 'progress': { const g = Goals.get(id); return g && openProgress(g); }
      case 'complete': {
        const g = Goals.get(id), res = Goals.complete(id);
        if (!res.ok) return fail(res);
        Toast.show('Goal completed', `“${g.title}” is now complete.`, 'success');
        return afterChange();
      }
      case 'reopen': {
        const res = Goals.reopen(id);
        if (!res.ok) return fail(res);
        Toast.show('Goal reopened', `Progress set to ${res.goal.progress}%.`, 'info');
        return afterChange();
      }
      case 'delete-goal': {
        const g = Goals.get(id); if (!g) return;
        const n = Roadmaps.forGoal(id).length;
        return confirmDelete('Delete this goal?', `“${esc(g.title)}” will be permanently removed.${n ? ` ${MUI.plural(n, 'linked roadmap')} will be kept but unlinked.` : ''}`, () => {
          const res = Goals.remove(id);
          if (!res.ok) return fail(res);
          Toast.show('Goal deleted', `“${g.title}” was removed.`, 'success');
          state.sub === id ? navigate('goals') : afterChange();
        });
      }
      case 'seg': gf.status = el.dataset.val; return renderGoalResults();
      case 'clear-goals': Object.assign(gf, { q:'', status:'all', category:'all', priority:'all', mentee:'all' }); return syncGoalControls();
      case 'clear-roads': Object.assign(rf, { q:'', category:'all', mentee:'all' }); return syncRoadControls();
      case 'new-road': return openRoadForm(null, { goalId:el.dataset.goal });
      case 'edit-road': return openRoadForm(Roadmaps.get(id));
      case 'delete-road': {
        const r = Roadmaps.get(id); if (!r) return;
        return confirmDelete('Delete this roadmap?', `“${esc(r.title)}” and its ${MUI.plural((r.milestones || []).length, 'milestone')} will be permanently removed.`, () => {
          const res = Roadmaps.remove(id);
          if (!res.ok) return fail(res);
          Toast.show('Roadmap deleted', `“${r.title}” was removed.`, 'success');
          state.sub === id ? navigate('goals/roadmaps') : afterChange();
        });
      }
      case 'add-ms': return openMilestoneForm(id, null);
      case 'edit-ms': { const r = Roadmaps.get(id); return r && openMilestoneForm(id, r.milestones.find(m => m.id === el.dataset.ms)); }
      case 'delete-ms': {
        const r = Roadmaps.get(id), m = r && r.milestones.find(x => x.id === el.dataset.ms); if (!m) return;
        return confirmDelete('Delete this milestone?', `“${esc(m.title)}” will be removed from “${esc(r.title)}”.`, () => {
          const res = Roadmaps.removeMilestone(id, m.id);
          if (!res.ok) return fail(res);
          Toast.show('Milestone deleted', '', 'success');
          afterChange();
        });
      }
      case 'toggle-ms': {
        const res = Roadmaps.toggleMilestone(id, el.dataset.ms);
        if (!res.ok) return fail(res);
        const p = Roadmaps.progress(res.roadmap);
        Toast.show(res.milestone.completed ? 'Milestone completed' : 'Milestone reopened', `${res.roadmap.title}: ${p.pct}% complete.`, res.milestone.completed ? 'success' : 'info');
        return afterChange();
      }
    }
  }

  /* ================= Mounting ================= */
  function syncGoalControls(){
    $('#gvQ').value = gf.q; $('#gvCat').value = gf.category; $('#gvPri').value = gf.priority; $('#gvSort').value = gf.sort;
    const m = $('#gvMentee'); if (m) m.value = gf.mentee;
    renderGoalResults();
  }
  function syncRoadControls(){
    $('#rvQ').value = rf.q; $('#rvCat').value = rf.category; $('#rvSort').value = rf.sort;
    const m = $('#rvMentee'); if (m) m.value = rf.mentee;
    renderRoadResults();
  }
  function bindFilters(map, render){
    let timer;
    Object.entries(map).forEach(([id, [state, key]]) => {
      const el = $(`#${id}`); if (!el) return;
      el.addEventListener(el.type === 'search' ? 'input' : 'change', () => {
        const run = () => { state[key] = el.type === 'search' ? el.value.slice(0, 80) : el.value; render(); };
        el.type === 'search' ? (clearTimeout(timer), timer = setTimeout(run, 150)) : run();
      });
    });
  }

  function mount(pageId, sub){
    const root = $('[data-gv-root]'); if (!root) return;
    root.addEventListener('click', onClick);
    const kind = root.dataset.gvRoot;
    if (kind === 'goals'){
      if (gf.mentee !== 'all' && !$('#gvMentee')) gf.mentee = 'all';
      bindFilters({ gvQ:[gf, 'q'], gvCat:[gf, 'category'], gvPri:[gf, 'priority'], gvMentee:[gf, 'mentee'], gvSort:[gf, 'sort'] }, renderGoalResults);
      syncGoalControls();
      if ($('#gvMentee') && !$('#gvMentee').value) { gf.mentee = 'all'; $('#gvMentee').value = 'all'; renderGoalResults(); }
    } else if (kind === 'roadmaps'){
      if (rf.mentee !== 'all' && !$('#rvMentee')) rf.mentee = 'all';
      bindFilters({ rvQ:[rf, 'q'], rvCat:[rf, 'category'], rvMentee:[rf, 'mentee'], rvSort:[rf, 'sort'] }, renderRoadResults);
      syncRoadControls();
    }
  }

  /* ================= Public API ================= */
  function render(pageId, sub){
    const a = currentActor();
    if (pageId === 'progress') return progressPage();
    if (!sub) return goalsPage();
    if (sub === 'roadmaps') return roadmapsPage();
    const g = Goals.get(sub);
    if (g) return GoalAccess.canView(g, a) ? goalDetail(g) : notFound('Goal');
    const r = Roadmaps.get(sub);
    if (r) return GoalAccess.canView(r, a) ? roadmapDetail(r) : notFound('Roadmap', 'goals/roadmaps', 'Back to Skill roadmaps');
    return notFound('Goal');
  }
  const api = {
    handles:id => id === 'goals' || id === 'progress',
    subs:id => id === 'goals',
    render, mount,
    titleFor(sub){
      if (sub === 'roadmaps') return 'Skill roadmaps';
      const item = Goals.get(sub) || Roadmaps.get(sub);
      return item ? item.title : 'Not found';
    },
    /* Used by My Mentees: open the goals list filtered to one mentee */
    openFor(menteeId){ Object.assign(gf, { q:'', status:'all', category:'all', priority:'all', mentee:menteeId }); navigate('goals'); }
  };
  PageViews.register(['goals', 'progress'], api);
  return api;
})();
