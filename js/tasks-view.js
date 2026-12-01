/* Stage 6 – Task management (UI).
   Routes: tasks · tasks/<taskId> */

/* ---------- Shared markup (also used by the dashboards and the goal pages) ---------- */
const TaskUI = (() => {
  const esc = escapeHtml;
  const icon = n => `<i data-lucide="${n}"></i>`;

  const statusBadge = t => { const s = TASK_STATUS[t.status] || TASK_STATUS.pending; return MUI.badge(s.label, s.tone); };
  const overdueBadge = t => Tasks.isOverdue(t) ? MUI.badge(TASK_OVERDUE.label, TASK_OVERDUE.tone) : '';
  const priorityBadge = p => MUI.badge(`${p} priority`, TASK_PRIORITY[p].tone, false);
  /* Priority indicator: coloured dot plus the word, so it never relies on colour alone */
  const priorityMark = p => `<span class="prio prio-${p.toLowerCase()}" title="${esc(p)} priority"><span class="prio-dot" aria-hidden="true"></span>${esc(p)}<span class="tv-sr"> priority</span></span>`;
  const catMeta = c => TASK_CATEGORIES[c] || TASK_CATEGORIES.Other;
  const menteeName = id => (getMentee(id) || {}).name || 'Mentee';
  const mentorName = id => (getMentor(id) || {}).name || 'Mentor';
  const statCard = (label, value, sub, ic, tone = '') => `<div class="card stat"><span class="stat-top"><span>${esc(label)}</span><span class="stat-icon ${tone}">${icon(ic)}</span></span>
    <span class="stat-value">${value}</span><span class="stat-sub">${esc(sub)}</span></div>`;

  /* Deadline line for a task */
  function dueLine(t){
    if (t.status === 'completed') return `<span class="goal-due">${icon('check-circle-2')}Completed ${esc(MUI.date(t.completedAt))}</span>`;
    const late = Tasks.isOverdue(t);
    return `<span class="goal-due ${late ? 'is-late' : ''}">${icon(late ? 'alert-triangle' : 'calendar-days')}${esc(GDate.rel(t.dueDate))} · ${esc(GDate.short(t.dueDate))}</span>`;
  }

  /* Small clickable task row (dashboards, goal pages) */
  function compactRow(t, { person = false } = {}){
    const link = canAccess(state.user.roleKey, 'tasks') ? ` data-go="tasks/${t.id}" role="link" tabindex="0"` : '';
    const late = Tasks.isOverdue(t), done = t.status === 'completed';
    const when = done ? `Completed ${MUI.date(t.completedAt)}` : `${GDate.rel(t.dueDate)} · ${GDate.short(t.dueDate)}`;
    const g = t.goalId ? Goals.get(t.goalId) : null;
    return `<div class="list-item"${link}>
      <span class="stat-icon ${done ? 'tone-green' : late ? 'tone-red' : ''}">${icon(done ? 'check' : late ? 'alert-triangle' : TASK_STATUS[t.status].icon)}</span>
      <div class="grow"><strong>${esc(t.title)}</strong><span class="muted small">${person ? `${esc(menteeName(t.menteeId))} · ` : ''}${g ? `${esc(g.title)} · ` : ''}<span class="${late ? 'overdue' : ''}">${esc(when)}</span></span></div>
      ${done ? statusBadge(t) : priorityBadge(t.priority)}</div>`;
  }

  /* "3 of 5 tasks done" line on goal cards */
  function goalLine(g){
    const a = currentActor();
    if (!a.role || a.role === 'admin') return '';
    const list = Tasks.forGoal(g.id).filter(t => TaskAccess.canView(t, a));
    if (!list.length) return '';
    const done = list.filter(t => t.status === 'completed').length;
    return `<p class="task-line muted small">${icon('list-checks')}${done} of ${MUI.plural(list.length, 'task')} done</p>`;
  }

  /* Tasks section of the goal detail page */
  function goalTasksCard(g){
    const a = currentActor();
    if (!a.role || a.role === 'admin') return '';
    const list = Tasks.forGoal(g.id).filter(t => TaskAccess.canView(t, a)).sort(Tasks.byDue);
    const add = GoalAccess.mentorOf(g.menteeId, a);
    const done = list.filter(t => t.status === 'completed').length, pct = list.length ? Math.round(done / list.length * 100) : 0;
    return `<section class="card">
      <div class="card-header"><h3>Tasks</h3>${add ? `<button type="button" class="btn btn-secondary btn-sm" data-tv-new data-goal="${g.id}" data-mentee="${g.menteeId}">${icon('plus')}Assign task</button>` : ''}</div>
      ${list.length ? `<div class="progress-row" style="margin-bottom:var(--sp-4)">
          <div class="progress-meta"><span class="muted small">${done} of ${MUI.plural(list.length, 'task')} completed</span><strong>${pct}%</strong></div>
          ${MUI.progress(pct, pct === 100 ? 'green' : '')}</div>
        <div class="list">${list.map(t => compactRow(t)).join('')}</div>`
        : `<p class="muted">No tasks are linked to this goal yet.${add ? ' Assign a task to break the goal into steps.' : ''}</p>`}
    </section>`;
  }

  return { statusBadge, overdueBadge, priorityBadge, priorityMark, catMeta, menteeName, mentorName, statCard, dueLine, compactRow, goalLine, goalTasksCard };
})();

/* ---------- Page ---------- */
const TasksView = (() => {
  const esc = escapeHtml;
  const icon = n => `<i data-lucide="${n}"></i>`;
  const role = () => state.user.roleKey;
  const DEFAULTS = { q:'', status:'all', priority:'all', due:'any', from:'', to:'', category:'all', mentee:'all', sort:'due' };
  const tf = { ...DEFAULTS, view:'cards' };   // filters and view mode (kept for the browser session)
  let viewLoaded = false;
  function loadView(){
    if (viewLoaded) return;
    viewLoaded = true;
    const v = Store.get(TaskDB.KEYS.view);   // saved in IndexedDB
    if (v === 'table' || v === 'cards') tf.view = v;
  }

  const canAssign = () => role() === 'mentor';
  const personName = t => role() === 'mentor' ? TaskUI.menteeName(t.menteeId) : TaskUI.mentorName(t.mentorId);
  const personLine = t => role() === 'mentor' ? TaskUI.menteeName(t.menteeId) : `Assigned by ${TaskUI.mentorName(t.mentorId)}`;
  const notFound = () => `<div data-tv-root="missing">${MUI.empty('search-x', 'Task not found', 'It may have been deleted, or you may not have access to it.',
    `<button type="button" class="btn btn-secondary" data-go="tasks">${icon('arrow-left')}Back to Tasks</button>`)}</div>`;

  function pageHead(title, sub, buttons = ''){
    return `<div class="page-head"><div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div>${buttons ? `<div class="row">${buttons}</div>` : ''}</div>`;
  }

  /* Status control used on cards, table rows and the detail page */
  const statusSelect = t => `<select class="input tv-status" data-tv="status" data-id="${t.id}" aria-label="Update status of ${esc(t.title)}">${
    Object.entries(TASK_STATUS).map(([k, s]) => `<option value="${k}"${t.status === k ? ' selected' : ''}>${s.label}</option>`).join('')}</select>`;

  /* ================= List page ================= */
  function listPage(){
    loadView();
    const a = currentActor(), mentees = TaskAccess.menteesFor(a), meta = pageMeta(role(), 'tasks');
    const opt = (list, all) => `<option value="all">${all}</option>${list.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('')}`;
    return `<div data-tv-root="list">
      ${pageHead('Tasks', meta.sub, canAssign() ? `<button type="button" class="btn btn-primary" data-tv="new">${icon('plus')}Assign task</button>` : '')}
      <div class="grid grid-4" id="tvStats"></div>
      <div class="section">
        <div class="gv-filters">
          <div class="input-wrap dir-search">${icon('search')}<input id="tvQ" class="input" type="search" autocomplete="off" aria-label="Search tasks" placeholder="Search tasks${canAssign() ? ' or mentees' : ''}"></div>
          <select id="tvPri" class="input" aria-label="Filter by priority">${opt(Object.keys(TASK_PRIORITY), 'All priorities')}</select>
          <select id="tvDue" class="input" aria-label="Filter by due date">
            <option value="any">Any due date</option><option value="overdue">Overdue</option><option value="today">Due today</option>
            <option value="week">Next 7 days</option><option value="month">Next 30 days</option><option value="range">Custom range…</option></select>
          <select id="tvCat" class="input" aria-label="Filter by category">${opt(Object.keys(TASK_CATEGORIES), 'All categories')}</select>
          ${canAssign() ? `<select id="tvMentee" class="input" aria-label="Filter by mentee"><option value="all">All mentees</option>${mentees.map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select>` : ''}
          <select id="tvSort" class="input" aria-label="Sort tasks"><option value="due">Soonest due date</option><option value="priority">Highest priority</option><option value="status">Status</option><option value="updated">Recently updated</option><option value="title">Title A–Z</option></select>
        </div>
        <div class="tv-range" id="tvRange" hidden>
          <label class="tv-range-field" for="tvFrom">Due from <input id="tvFrom" class="input" type="date"></label>
          <label class="tv-range-field" for="tvTo">to <input id="tvTo" class="input" type="date"></label>
        </div>
        <div class="tv-bar">
          <div class="seg" id="tvSeg" role="group" aria-label="Filter by status"></div>
          <div class="view-toggle" role="group" aria-label="Task layout">
            <button type="button" class="view-btn" data-tv="view" data-val="cards" aria-label="Card view" title="Card view">${icon('layout-grid')}</button>
            <button type="button" class="view-btn" data-tv="view" data-val="table" aria-label="Table view" title="Table view">${icon('table-2')}</button>
          </div>
        </div>
        <p class="muted small req-summary" id="tvSummary" aria-live="polite"></p>
        <div id="tvResults"></div>
      </div>
    </div>`;
  }

  const order = { 'pending':0, 'in-progress':1, 'completed':2 };
  const openFirst = (a, b) => Number(Tasks.isOpen(b)) - Number(Tasks.isOpen(a));
  const sorters = {
    due:(a, b) => openFirst(a, b) || Tasks.byDue(a, b),
    priority:(a, b) => openFirst(a, b) || TASK_PRIORITY[a.priority].rank - TASK_PRIORITY[b.priority].rank || Tasks.byDue(a, b),
    status:(a, b) => order[a.status] - order[b.status] || Tasks.byDue(a, b),
    updated:(a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)),
    title:(a, b) => a.title.localeCompare(b.title)
  };
  function dueMatch(t){
    const n = GDate.until(t.dueDate);
    switch (tf.due){
      case 'overdue': return Tasks.isOverdue(t);
      case 'today':   return n === 0;
      case 'week':    return n >= 0 && n <= 7;
      case 'month':   return n >= 0 && n <= 30;
      case 'range':   return (!tf.from || t.dueDate >= tf.from) && (!tf.to || t.dueDate <= tf.to);
      default:        return true;
    }
  }
  const chips = [
    ['all', 'All', () => true],
    ['pending', 'Pending', t => t.status === 'pending'],
    ['in-progress', 'In progress', t => t.status === 'in-progress'],
    ['overdue', 'Overdue', t => Tasks.isOverdue(t)],
    ['completed', 'Completed', t => t.status === 'completed']
  ];

  /* ---- Card ---- */
  function taskCard(t){
    const a = currentActor(), track = TaskAccess.canTrack(t, a), manage = TaskAccess.canManage(t, a), done = t.status === 'completed', late = Tasks.isOverdue(t);
    const cat = TaskUI.catMeta(t.category), goal = t.goalId ? Goals.get(t.goalId) : null;
    return `
    <article class="card goal-card task-card prio-${t.priority.toLowerCase()} ${done ? 'is-done' : ''} ${late ? 'is-late' : ''}" aria-labelledby="tc-${t.id}">
      <div class="goal-card-top">
        <span class="goal-ico ${cat.tone ? `tone-${cat.tone}` : ''}" aria-hidden="true">${icon(cat.icon)}</span>
        <div class="grow"><h3 id="tc-${t.id}"><button type="button" class="link-btn" data-tv="open" data-id="${t.id}">${esc(t.title)}</button></h3>
          <p class="muted small">${esc(personLine(t))} · ${esc(t.category)}</p></div>
        <span class="tv-badges">${TaskUI.statusBadge(t)}${TaskUI.overdueBadge(t)}</span>
      </div>
      ${t.description ? `<p class="goal-desc task-desc">${esc(t.description)}</p>` : ''}
      ${goal ? `<p class="task-goal">${icon('target')}<button type="button" class="link-btn" data-go="goals/${goal.id}">${esc(goal.title)}</button></p>` : ''}
      <div class="goal-card-foot">${TaskUI.dueLine(t)}${TaskUI.priorityMark(t.priority)}</div>
      <div class="goal-actions">
        <button type="button" class="btn btn-secondary btn-sm" data-tv="open" data-id="${t.id}">Details</button>
        ${track && !done ? `${statusSelect(t)}<button type="button" class="btn btn-primary btn-sm" data-tv="complete" data-id="${t.id}">${icon('check')}Complete</button>` : ''}
        ${track && done ? `<button type="button" class="btn btn-secondary btn-sm" data-tv="reopen" data-id="${t.id}">${icon('rotate-ccw')}Reopen</button>` : ''}
        ${manage ? `<span class="spacer"></span>
          <button type="button" class="icon-btn sm" data-tv="edit" data-id="${t.id}" aria-label="Edit ${esc(t.title)}">${icon('pencil')}</button>
          <button type="button" class="icon-btn sm danger" data-tv="delete" data-id="${t.id}" aria-label="Delete ${esc(t.title)}">${icon('trash-2')}</button>` : ''}
      </div>
    </article>`;
  }

  /* ---- Table ---- */
  function taskTable(list){
    const a = currentActor();
    return `<div class="card tv-table-card"><div class="tv-table-wrap"><table class="tv-table">
      <thead><tr><th scope="col">Task</th><th scope="col">${canAssign() ? 'Mentee' : 'Mentor'}</th><th scope="col">Category</th><th scope="col">Priority</th><th scope="col">Due date</th><th scope="col">Status</th><th scope="col"><span class="tv-sr">Actions</span></th></tr></thead>
      <tbody>${list.map(t => {
        const track = TaskAccess.canTrack(t, a), manage = TaskAccess.canManage(t, a), done = t.status === 'completed', goal = t.goalId ? Goals.get(t.goalId) : null;
        return `<tr class="${done ? 'is-done' : ''} ${Tasks.isOverdue(t) ? 'is-late' : ''}">
          <td><button type="button" class="link-btn tv-title" data-tv="open" data-id="${t.id}">${esc(t.title)}</button>
            ${goal ? `<span class="tv-sub">${icon('target')}<button type="button" class="link-btn" data-go="goals/${goal.id}">${esc(goal.title)}</button></span>` : ''}</td>
          <td>${esc(personName(t))}</td>
          <td>${esc(t.category)}</td>
          <td>${TaskUI.priorityMark(t.priority)}</td>
          <td class="tv-due">${TaskUI.dueLine(t)}</td>
          <td><span class="tv-badges">${TaskUI.statusBadge(t)}${TaskUI.overdueBadge(t)}</span></td>
          <td class="tv-actions"><div class="tv-actions-in">
            ${track && !done ? `${statusSelect(t)}<button type="button" class="icon-btn sm" data-tv="complete" data-id="${t.id}" aria-label="Mark ${esc(t.title)} as completed" title="Mark completed">${icon('check')}</button>` : ''}
            ${track && done ? `<button type="button" class="btn btn-secondary btn-sm" data-tv="reopen" data-id="${t.id}">${icon('rotate-ccw')}Reopen</button>` : ''}
            ${manage ? `<button type="button" class="icon-btn sm" data-tv="edit" data-id="${t.id}" aria-label="Edit ${esc(t.title)}">${icon('pencil')}</button>
              <button type="button" class="icon-btn sm danger" data-tv="delete" data-id="${t.id}" aria-label="Delete ${esc(t.title)}">${icon('trash-2')}</button>` : ''}
          </div></td></tr>`;
      }).join('')}</tbody></table></div></div>`;
  }

  function renderResults(){
    const root = $('[data-tv-root="list"]'); if (!root) return;
    const a = currentActor(), mentor = canAssign(), all = Tasks.visible(a), s = TaskStats.summary(all);
    $('#tvStats', root).innerHTML =
      TaskUI.statCard('Total tasks', s.total, `${s.inProgress} in progress`, 'list-checks') +
      TaskUI.statCard('Pending tasks', s.pending, s.pending ? 'Not started yet' : 'Nothing waiting', 'clock', 'tone-amber') +
      TaskUI.statCard('Completed tasks', s.completed, s.total ? `${s.pct}% of all tasks` : 'No tasks yet', 'check-circle-2', 'tone-green') +
      TaskUI.statCard('Overdue tasks', s.overdue, s.overdue ? 'Past their due date' : s.dueSoon ? `${s.dueSoon} due this week` : 'Nothing overdue', 'alert-triangle', s.overdue ? 'tone-red' : 'tone-amber');

    const q = tf.q.trim().toLowerCase();
    const base = all.filter(t => {
      if (tf.priority !== 'all' && t.priority !== tf.priority) return false;
      if (tf.category !== 'all' && t.category !== tf.category) return false;
      if (mentor && tf.mentee !== 'all' && t.menteeId !== tf.mentee) return false;
      if (!dueMatch(t)) return false;
      if (!q) return true;
      const g = t.goalId ? Goals.get(t.goalId) : null;
      return q.split(/\s+/).every(w => `${t.title} ${t.description} ${t.category} ${personName(t)} ${g ? g.title : ''}`.toLowerCase().includes(w));
    });
    $('#tvSeg', root).innerHTML = chips.map(([k, label, test]) =>
      `<button type="button" class="seg-btn" data-tv="seg" data-val="${k}" aria-pressed="${tf.status === k}">${label}<span class="seg-count">${base.filter(test).length}</span></button>`).join('');
    $$('.view-btn', root).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.val === tf.view)));

    const test = (chips.find(c => c[0] === tf.status) || chips[0])[2];
    const list = base.filter(test).sort(sorters[tf.sort] || sorters.due);
    $('#tvSummary', root).textContent = all.length ? `Showing ${list.length} of ${MUI.plural(all.length, 'task')}` : '';
    const cards = items => `<div class="goal-grid">${items.map(taskCard).join('')}</div>`;
    let html;
    if (!all.length){
      html = MUI.empty('list-checks', 'No tasks yet',
        mentor ? 'Assign a task to one of your mentees to get started. You can link it to one of their goals.' : 'Tasks your mentor assigns to you will appear here, with their priority and deadline.',
        mentor ? `<button type="button" class="btn btn-primary" data-tv="new">${icon('plus')}Assign task</button>` : '');
    } else if (!list.length){
      html = MUI.empty('search-x', 'No tasks match your filters', 'Try a different search or clear the filters.', `<button type="button" class="btn btn-secondary" data-tv="clear">${icon('x')}Clear filters</button>`);
    } else if (tf.view === 'table'){
      html = taskTable(list);
    } else if (tf.status === 'all' && (tf.sort === 'due' || tf.sort === 'priority')){
      const open = list.filter(t => Tasks.isOpen(t)), done = list.filter(t => !Tasks.isOpen(t));
      html = (open.length ? `<section class="gv-section"><h2 class="gv-section-title">Open tasks <span class="badge">${open.length}</span></h2>${cards(open)}</section>` : '') +
             (done.length ? `<section class="gv-section"><h2 class="gv-section-title">Completed tasks <span class="badge badge-green">${done.length}</span></h2>${cards(done)}</section>` : '');
    } else html = cards(list);
    $('#tvResults', root).innerHTML = html;
    refreshIcons();
  }

  /* ================= Detail page ================= */
  const fact = (k, v) => `<div class="fact"><dt>${k}</dt><dd>${v}</dd></div>`;

  function detailPage(t){
    const a = currentActor(), track = TaskAccess.canTrack(t, a), manage = TaskAccess.canManage(t, a), done = t.status === 'completed', late = Tasks.isOverdue(t);
    const cat = TaskUI.catMeta(t.category), goal = t.goalId ? Goals.get(t.goalId) : null, mentee = getMentee(t.menteeId), mentor = getMentor(t.mentorId);
    const idx = order[t.status], left = GDate.until(t.dueDate);
    const siblings = goal ? Tasks.forGoal(goal.id).filter(x => x.id !== t.id && TaskAccess.canView(x, a)).sort(Tasks.byDue) : [];
    const steps = Object.entries(TASK_STATUS).map(([k, s], i) => {
      const reached = i < idx || (k === 'completed' && idx === 2), inner = `<span class="tv-step-dot">${reached ? icon('check') : i + 1}</span><span class="tv-step-label">${s.label}</span>`;
      return `<li class="tv-step ${reached ? 'done' : ''} ${i === idx ? 'current' : ''}">${track
        ? `<button type="button" class="tv-step-btn" data-tv="set-status" data-id="${t.id}" data-val="${k}" aria-pressed="${i === idx}">${inner}</button>`
        : `<span class="tv-step-btn"${i === idx ? ' aria-current="step"' : ''}>${inner}</span>`}</li>`;
    }).join('');
    return `<div data-tv-root="detail" data-id="${t.id}">
      <div class="profile-back"><button type="button" class="btn btn-ghost btn-sm" data-go="tasks">${icon('arrow-left')}Back to Tasks</button></div>
      <section class="card mentor-hero task-hero prio-${t.priority.toLowerCase()}">
        <span class="goal-ico ${cat.tone ? `tone-${cat.tone}` : ''}" style="width:56px;height:56px" aria-hidden="true">${icon(cat.icon)}</span>
        <div class="mentor-hero-main">
          <h1>${esc(t.title)}</h1>
          <div class="chips" style="margin-top:var(--sp-3)">${TaskUI.statusBadge(t)}${TaskUI.overdueBadge(t)}${TaskUI.priorityBadge(t.priority)}<span class="badge">${esc(t.category)}</span></div>
          ${t.description ? `<p class="profile-text" style="margin-top:var(--sp-3)">${esc(t.description)}</p>` : ''}
        </div>
        <div class="mentor-hero-actions">
          ${track && !done ? `<button type="button" class="btn btn-primary" data-tv="complete" data-id="${t.id}">${icon('check')}Mark completed</button>` : ''}
          ${track && done ? `<button type="button" class="btn btn-secondary" data-tv="reopen" data-id="${t.id}">${icon('rotate-ccw')}Reopen task</button>` : ''}
          ${manage ? `<button type="button" class="btn btn-secondary" data-tv="edit" data-id="${t.id}">${icon('pencil')}Edit</button>
            <button type="button" class="btn btn-secondary btn-danger-text" data-tv="delete" data-id="${t.id}">${icon('trash-2')}Delete</button>` : ''}
        </div>
      </section>
      <div class="profile-layout">
        <div class="stack">
          <section class="card"><h3>Status</h3>
            <ol class="tv-steps" aria-label="Task status">${steps}</ol>
            <div class="kv">
              <div><strong>${done ? '–' : left < 0 ? Math.abs(left) : left}</strong><span class="muted small">${done ? 'Days left' : left < 0 ? 'Days overdue' : 'Days left'}</span></div>
              <div><strong>${esc(t.priority)}</strong><span class="muted small">Priority</span></div>
              <div><strong>${esc(TASK_STATUS[t.status].label)}</strong><span class="muted small">Status</span></div>
            </div>
            ${track ? `<p class="note-box" style="margin-top:var(--sp-4)">Select a step above to update the status. ${manage ? '' : 'Only your mentor can edit or delete the task itself.'}</p>` : ''}
          </section>
          ${goal ? `<section class="card"><div class="card-header"><h3>Linked goal</h3><button type="button" class="btn btn-ghost btn-sm" data-go="goals/${goal.id}">View goal</button></div>
            ${GoalUI.compactGoal(goal, null)}
            ${siblings.length ? `<h4 class="tv-subhead">Other tasks for this goal</h4><div class="list">${siblings.map(x => TaskUI.compactRow(x)).join('')}</div>` : ''}</section>` : ''}
        </div>
        <div class="stack">
          <section class="card"><h3>Details</h3>
            <dl class="fact-list">
              ${fact('Mentee', a.role === 'mentor' && mentee ? `<button type="button" class="link-btn" data-go="my-mentees/${mentee.id}">${esc(mentee.name)}</button>` : esc(mentee ? mentee.name : '–'))}
              ${fact('Assigned mentor', esc(mentor ? mentor.name : '–') + (a.role === 'mentor' && t.mentorId === a.mentorId ? ' (you)' : ''))}
              ${fact('Category', esc(t.category))}
              ${fact('Priority', esc(t.priority))}
              ${fact('Status', TaskUI.statusBadge(t))}
              ${fact('Due date', esc(GDate.fmt(t.dueDate)))}
              ${done ? fact('Completed', esc(MUI.date(t.completedAt))) : fact('Time left', late ? `<span class="overdue">${esc(GDate.rel(t.dueDate))}</span>` : esc(GDate.rel(t.dueDate, 'Due')))}
              ${fact('Linked goal', goal ? `<button type="button" class="link-btn" data-go="goals/${goal.id}">${esc(goal.title)}</button>` : 'None')}
              ${fact('Assigned', esc(MUI.date(t.createdAt)))}
              ${fact('Last updated', esc(MUI.date(t.updatedAt)))}
            </dl>
          </section>
        </div>
      </div>
    </div>`;
  }

  /* ================= Forms ================= */
  const field = (id, label, control, extra = '') => `<div class="field ${extra}"><label for="${id}">${label}</label>${control}<p class="field-error" id="${id}Err" role="alert" hidden></p></div>`;
  const select = (id, options, value) => `<select id="${id}" class="input">${options.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const val = id => ($(`#${id}`) || {}).value || '';
  function showErrors(errs){
    $$('#tvForm .field-error').forEach(p => { p.hidden = true; });
    $$('#tvForm .input').forEach(i => i.classList.remove('invalid'));
    let first = null;
    Object.entries(errs).forEach(([id, msg]) => {
      const p = $(`#${id}Err`), i = $(`#${id}`);
      if (p){ p.textContent = msg; p.hidden = false; }
      if (i){ i.classList.add('invalid'); first = first || i; }
    });
    if (first) first.focus();
  }
  function submitOnEnter(submit){
    const f = $('#tvForm'); if (!f) return;
    f.addEventListener('submit', e => { e.preventDefault(); submit(); });
    f.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'BUTTON'){ e.preventDefault(); submit(); } });
  }
  const failToast = res => Toast.show('Couldn’t save', res.error, 'error');

  function confirmBox({ title, text, label, variant = 'primary', onYes, onNo }){
    Modal.open({ title, body:`<p>${text}</p>`, actions:[{ label:'Cancel', variant:'secondary', onClick:onNo }, { label, variant, onClick:onYes }] });
  }

  /* Create or edit a task (mentors only) */
  function openForm(task, preset = {}){
    const a = currentActor(), editing = !!task, mentees = TaskAccess.menteesFor(a);
    if (!canAssign()) return;
    if (!editing && !mentees.length) return Toast.show('No mentees yet', 'You can assign tasks once you have an active mentee.', 'info');
    if (editing && !TaskAccess.canManage(task, a)) return Toast.show('Not allowed', 'Only the mentor who assigned this task can edit it.', 'warning');
    const goalPreset = preset.goalId ? Goals.get(preset.goalId) : null;
    const defMentee = editing ? task.menteeId
      : (goalPreset && mentees.some(m => m.id === goalPreset.menteeId) ? goalPreset.menteeId
        : preset.menteeId && mentees.some(m => m.id === preset.menteeId) ? preset.menteeId
        : tf.mentee !== 'all' && mentees.some(m => m.id === tf.mentee) ? tf.mentee : mentees[0].id);
    const t = task || { title:'', description:'', category:'Learning', priority:'Medium', status:'pending', dueDate:GDate.offset(7), menteeId:defMentee, goalId:goalPreset ? goalPreset.id : '' };
    const goalOptions = (menteeId, keep) => [['', 'None']].concat(Goals.forMentee(menteeId)
      .filter(g => GoalAccess.canView(g, a) && (g.status !== 'completed' || g.id === keep)).sort((x, y) => x.title.localeCompare(y.title)).map(g => [g.id, g.title]));
    Modal.open({
      title:editing ? 'Edit task' : 'Assign a task', size:'lg',
      body:`<form id="tvForm" class="form-grid" novalidate>
        ${field('tfMentee', editing ? 'Assigned mentee' : 'Mentee', select('tfMentee', mentees.map(m => [m.id, m.name]), t.menteeId), 'full')}
        ${field('tfMentor', 'Assigned mentor', `<div class="static-val" id="tfMentor">${esc(a.name)} (you)</div>`, 'full')}
        ${field('tfTitle', 'Task title', `<input id="tfTitle" class="input" maxlength="80" autocomplete="off" placeholder="e.g. Write the project report introduction" value="${esc(t.title)}">`, 'full')}
        ${field('tfDesc', 'Description', `<textarea id="tfDesc" class="input textarea" maxlength="500" placeholder="What should be done, and what does done look like?">${esc(t.description)}</textarea>`, 'full')}
        ${field('tfGoal', 'Linked goal (optional)', select('tfGoal', goalOptions(t.menteeId, t.goalId), t.goalId || ''), 'full')}
        ${field('tfCat', 'Category', select('tfCat', Object.keys(TASK_CATEGORIES).map(c => [c, c]), t.category))}
        ${field('tfPri', 'Priority', select('tfPri', Object.keys(TASK_PRIORITY).map(p => [p, p]), t.priority))}
        ${field('tfDue', 'Due date', `<input id="tfDue" class="input" type="date" value="${esc(t.dueDate)}">`)}
        ${field('tfStatus', 'Status', select('tfStatus', Object.entries(TASK_STATUS).map(([k, s]) => [k, s.label]), t.status))}
        ${editing ? '<p class="note-box full">Changing the mentee reassigns this task to them. The linked goal is cleared if it belongs to someone else.</p>' : ''}
      </form>`,
      actions:[{ label:'Cancel', variant:'secondary' }, { label:editing ? 'Save changes' : 'Assign task', variant:'primary', close:false, onClick:() => submit() }]
    });
    const ms = $('#tfMentee');
    ms.addEventListener('change', () => {
      $('#tfGoal').innerHTML = goalOptions(ms.value, '').map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
    });
    function submit(){
      const data = { menteeId:val('tfMentee'), title:val('tfTitle'), description:val('tfDesc'), goalId:val('tfGoal'), category:val('tfCat'), priority:val('tfPri'), dueDate:val('tfDue'), status:val('tfStatus') };
      const errs = {};
      if (!data.title.trim()) errs.tfTitle = 'Enter a task title.';
      else if (data.title.trim().length > 80) errs.tfTitle = 'Keep the title under 80 characters.';
      if (!GDate.valid(data.dueDate)) errs.tfDue = 'Choose a due date.';
      else if ((!editing || task.dueDate !== data.dueDate) && data.status !== 'completed' && GDate.until(data.dueDate) < 0) errs.tfDue = 'The due date can’t be in the past.';
      if (Object.keys(errs).length) return showErrors(errs);
      const res = editing ? Tasks.update(task.id, data) : Tasks.create(data);
      if (!res.ok) return failToast(res);
      Modal.close();
      const who = TaskUI.menteeName(res.task.menteeId);
      Toast.show(editing ? (res.reassigned ? 'Task reassigned' : 'Task updated') : 'Task assigned',
        editing ? (res.reassigned ? `“${res.task.title}” now belongs to ${who}.` : 'Your changes were saved.') : `“${res.task.title}” was assigned to ${who}.`, 'success');
      refresh();
    }
    submitOnEnter(submit);
  }

  /* ================= Actions ================= */
  /* Re-draw the Tasks page in place, keeping the scroll position */
  function afterChange(){
    if (!state.user || state.page !== 'tasks') return;
    const y = window.scrollY;
    $('#content').innerHTML = api.render('tasks', state.sub);
    refreshIcons();
    api.mount('tasks', state.sub);
    window.scrollTo(0, y);
  }
  /* Re-draw whichever page is open (tasks can also be created from a goal page) */
  function refresh(){
    if (state.page === 'tasks') return afterChange();
    const y = window.scrollY;
    navigate(state.route, false);
    window.scrollTo(0, y);
  }

  function askComplete(id){
    const t = Tasks.get(id);
    if (!t || t.status === 'completed') return afterChange();
    confirmBox({
      title:'Mark task as completed?', label:'Mark completed',
      text:`“${esc(t.title)}” will be marked as completed. You can reopen it later if needed.`,
      onYes:() => {
        const res = Tasks.complete(id);
        if (!res.ok) failToast(res); else Toast.show('Task completed', `“${t.title}” is done. Nice work.`, 'success');
        afterChange();
      },
      onNo:afterChange   // puts a status dropdown back to its saved value
    });
  }
  function changeStatus(id, status){
    if (status === 'completed') return askComplete(id);
    const res = Tasks.setStatus(id, status);
    if (!res.ok){ failToast(res); return afterChange(); }
    if (res.changed) Toast.show('Status updated', `“${res.task.title}” is now ${TASK_STATUS[status].label.toLowerCase()}.`, 'success');
    afterChange();
  }
  function askDelete(id){
    const t = Tasks.get(id); if (!t) return;
    confirmBox({
      title:'Delete this task?', label:'Delete', variant:'danger',
      text:`“${esc(t.title)}” will be permanently removed for ${esc(TaskUI.menteeName(t.menteeId))}.${t.goalId ? ' The linked goal is not affected.' : ''}`,
      onYes:() => {
        const res = Tasks.remove(id);
        if (!res.ok) return failToast(res);
        Toast.show('Task deleted', `“${t.title}” was removed.`, 'success');
        state.sub === id ? navigate('tasks') : afterChange();
      }
    });
  }

  function onClick(e){
    const el = e.target.closest('[data-tv]'); if (!el) return;
    const act = el.dataset.tv, id = el.dataset.id;
    switch (act){
      case 'open': return navigate(`tasks/${id}`);
      case 'new': return openForm(null);
      case 'edit': return openForm(Tasks.get(id));
      case 'delete': return askDelete(id);
      case 'complete': return askComplete(id);
      case 'reopen': {
        const res = Tasks.reopen(id);
        if (!res.ok) return failToast(res);
        Toast.show('Task reopened', 'Status set to in progress.', 'info');
        return afterChange();
      }
      case 'set-status': return changeStatus(id, el.dataset.val);
      case 'seg': tf.status = el.dataset.val; return renderResults();
      case 'view': tf.view = el.dataset.val; Store.set(TaskDB.KEYS.view, tf.view); return renderResults();
      case 'clear': Object.assign(tf, DEFAULTS); return syncControls();
    }
  }
  function onChange(e){
    const el = e.target.closest('select[data-tv="status"]');
    if (el) changeStatus(el.dataset.id, el.value);
  }

  /* ================= Mounting ================= */
  const controls = { tvQ:'q', tvPri:'priority', tvDue:'due', tvCat:'category', tvMentee:'mentee', tvSort:'sort', tvFrom:'from', tvTo:'to' };
  function syncControls(){
    Object.entries(controls).forEach(([id, key]) => { const el = $(`#${id}`); if (el) el.value = tf[key]; });
    $('#tvRange').hidden = tf.due !== 'range';
    renderResults();
  }
  function bindFilters(){
    let timer;
    Object.entries(controls).forEach(([id, key]) => {
      const el = $(`#${id}`); if (!el) return;
      const search = el.type === 'search';
      el.addEventListener(search ? 'input' : 'change', () => {
        const run = () => {
          tf[key] = search ? el.value.slice(0, 80) : el.value;
          if (key === 'due') $('#tvRange').hidden = tf.due !== 'range';
          renderResults();
        };
        search ? (clearTimeout(timer), timer = setTimeout(run, 150)) : run();
      });
    });
  }

  function mount(pageId, sub){
    const root = $('[data-tv-root]'); if (!root) return;
    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange);
    if (root.dataset.tvRoot === 'list'){
      if (tf.mentee !== 'all' && !$('#tvMentee')) tf.mentee = 'all';
      bindFilters();
      syncControls();
      if ($('#tvMentee') && !$('#tvMentee').value){ tf.mentee = 'all'; $('#tvMentee').value = 'all'; renderResults(); }
    }
  }

  /* "Assign task" buttons on other pages (goal detail) */
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-tv-new]');
    if (el && state.user) openForm(null, { goalId:el.dataset.goal, menteeId:el.dataset.mentee });
  });

  /* ================= Public API ================= */
  function render(pageId, sub){
    if (!sub) return listPage();
    const t = Tasks.get(sub);
    return t && TaskAccess.canView(t, currentActor()) ? detailPage(t) : notFound();
  }
  const api = {
    handles:id => id === 'tasks',
    subs:id => id === 'tasks',
    render, mount,
    titleFor(sub){ const t = Tasks.get(sub); return t ? t.title : 'Task not found'; },
    /* Used by My Mentees: open the task list filtered to one mentee */
    openFor(menteeId){ Object.assign(tf, DEFAULTS, { mentee:menteeId }); navigate('tasks'); }
  };
  PageViews.register(['tasks'], api);
  return api;
})();
