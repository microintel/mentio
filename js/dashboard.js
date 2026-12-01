/* Role-based dashboards (Stage 2). Renders HTML strings from data.js and mounts Chart.js charts. */
const Dash = (() => {
  const esc = escapeHtml;
  let charts = [];
  let pending = [];   // chart builders queued by the current render

  /* ---------- Helpers ---------- */
  const role = () => state.user.roleKey;
  const day = n => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
  const relDay = n => n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : day(n).toLocaleDateString('en-US', { weekday:'short', month:'short', day:'numeric' });
  const shortDay = n => n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : day(n).toLocaleDateString('en-US', { weekday:'short' });
  const fmtTime = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const sum = a => a.reduce((x, y) => x + y, 0);
  const priorityTone = p => ({ High:'red', Medium:'amber', Low:'' }[p] || '');
  const toneClass = t => t ? `badge-${t}` : '';

  /* Live activity from requests and mentorships (falls back to the Stage 2 sample items) */
  const liveActivity = fallback => { const ev = MentorshipStats.recent(currentActor()); return ev.length ? ev : fallback; };
  const emptyNote = text => `<p class="muted">${text}</p>`;

  /* Only link to pages the current role may open (avoids "Access restricted" toasts) */
  const linkAttrs = page => canAccess(role(), page) ? ` data-go="${page}" role="link" tabindex="0"` : '';

  const progress = (pct, tone = '') => `<div class="progress lg ${tone}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="width:${pct}%"></span></div>`;

  const statCard = ({ label, value, sub = '', icon, go, tone = '' }) => {
    const linked = go && canAccess(role(), go);
    const inner = `<span class="stat-top"><span>${esc(label)}</span><span class="stat-icon ${tone}"><i data-lucide="${icon}"></i></span></span>
      <span class="stat-value">${value}</span>${sub ? `<span class="stat-sub">${esc(sub)}</span>` : ''}`;
    return linked
      ? `<button type="button" class="card stat stat-link" data-go="${go}" aria-label="${esc(label)}: ${esc(String(value).replace(/<[^>]*>/g, ''))}. Open ${esc(label)}">${inner}</button>`
      : `<div class="card stat">${inner}</div>`;
  };

  const cardHead = (title, go, linkLabel = 'View all', extra = '') => `
    <div class="card-header"><h3>${title}</h3>${extra}${go && canAccess(role(), go) ? `<button class="btn btn-ghost btn-sm" data-go="${go}">${linkLabel}</button>` : ''}</div>`;

  const sessionCard = (s, who) => {
    const d = day(s.dayOffset);
    return `<div class="session"${linkAttrs(s.id ? `meetings/${s.id}` : 'meetings')}>
      <div class="session-date"><small>${d.toLocaleDateString('en-US', { month:'short' })}</small><strong>${d.getDate()}</strong></div>
      <div class="grow"><strong>${esc(s.title)}</strong>
        <span class="muted small">${esc(who)} · ${fmtTime(s.time)} · ${s.duration} min</span></div>
      <div class="session-side"><span class="badge badge-indigo">${shortDay(s.dayOffset)}</span>
        <span class="muted small"><i data-lucide="${s.type === 'Video' ? 'video' : 'map-pin'}"></i>${s.type}</span></div>
    </div>`;
  };

  const activityList = items => `<div class="list">${items.map(a => {
    const target = ACTIVITY_ROUTE[a.badge];
    return `<div class="list-item"${target ? linkAttrs(target) : ''}><span class="avatar avatar-sm">${a.initials}</span>
      <div class="grow"><strong>${esc(a.title)}</strong><span class="muted small">${esc(a.meta)}</span></div>
      <span class="badge badge-${a.tone}">${a.badge}</span></div>`;
  }).join('')}</div>`;

  const quickActions = actions => `<div class="card">
    <div class="card-header"><h3>Quick actions</h3></div>
    <div class="quick-grid">${actions.filter(a => canAccess(role(), a.go)).map(a => `
      <button type="button" class="quick" data-go="${a.go}"><span class="stat-icon"><i data-lucide="${a.icon}"></i></span>
        <span class="quick-label">${esc(a.label)}</span></button>`).join('')}</div></div>`;

  const chartCard = (title, id, label, { go, h = '' } = {}) => `<div class="card">
    ${cardHead(title, go, 'Details')}
    <div class="chart-box ${h}"><canvas id="${id}" role="img" aria-label="${esc(label)}"></canvas></div></div>`;

  /* ---------- Charts ---------- */
  const COLORS = { indigo:'#6366f1', indigoDark:'#4f46e5', indigoSoft:'#c7d2fe', green:'#16a34a', amber:'#d97706', red:'#dc2626', gray:'#e5e7eb', grid:'#eef0f3', text:'#6b7280', surface:'#ffffff' };
  const queue = (id, build) => pending.push({ id, build });

  function destroyCharts(){
    charts.forEach(c => { try { c.destroy(); } catch (e) { /* ignore */ } });
    charts = [];
    pending = [];
  }
  function mountCharts(){
    pending.forEach(({ id, build }) => {
      const canvas = document.getElementById(id);
      if (!canvas) return;
      if (!window.Chart){
        canvas.parentElement.innerHTML = '<div class="chart-fallback"><i data-lucide="wifi-off"></i><span>Chart unavailable. Check your connection and reload.</span></div>';
        return;
      }
      /* Chart.js needs real colour values, so take them from the active (light or dark) theme */
      const theme = Theme.chartColors();
      Object.assign(COLORS, { text:theme.text, grid:theme.grid, gray:theme.gray, surface:theme.surface, indigoSoft:Theme.resolved() === 'dark' ? '#4338ca' : '#c7d2fe' });
      Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
      Chart.defaults.font.size = 12;
      Chart.defaults.color = COLORS.text;
      charts.push(new Chart(canvas, build()));
    });
    pending = [];
  }
  const baseOpts = (extra = {}) => ({ responsive:true, maintainAspectRatio:false, ...extra });
  const pctScale = () => ({ y:{ min:0, max:100, ticks:{ stepSize:25, callback:v => v + '%' }, grid:{ color:COLORS.grid }, border:{ display:false } }, x:{ grid:{ display:false }, border:{ display:false } } });
  const pctTooltip = { callbacks:{ label:c => ` ${c.parsed.y}%` } };

  const lineConfig = (labels, values, name) => ({
    type:'line',
    data:{ labels, datasets:[{ label:name, data:values, borderColor:COLORS.indigo, backgroundColor:'rgba(99,102,241,.12)', fill:true, tension:.35, borderWidth:2.5, pointRadius:4, pointBackgroundColor:'#fff', pointBorderColor:COLORS.indigo, pointBorderWidth:2 }] },
    options:baseOpts({ plugins:{ legend:{ display:false }, tooltip:pctTooltip }, scales:pctScale() })
  });
  const countLine = (labels, values, name) => {
    const c = lineConfig(labels, values, name);
    c.options.scales = { y:{ beginAtZero:true, grid:{ color:COLORS.grid }, border:{ display:false } }, x:{ grid:{ display:false }, border:{ display:false } } };
    c.options.plugins.tooltip = {};
    return c;
  };
  const doughnutConfig = (labels, values, colors) => ({
    type:'doughnut',
    data:{ labels, datasets:[{ data:values, backgroundColor:colors, borderWidth:2, borderColor:COLORS.surface }] },
    options:baseOpts({ cutout:'66%', plugins:{ legend:{ position:'bottom', labels:{ usePointStyle:true, boxWidth:8, padding:14 } } } })
  });

  /* ============ MENTEE ============ */
  function menteeView(){
    const d = MENTEE_DASH, first = state.user.name.split(' ')[0];
    /* Mentor, meetings and requests come from the live mentorship data */
    const me = currentActor(), ms = Mentorships.activeForMentee(me.menteeId), mr = ms && getMentor(ms.mentorId);
    const m = mr ? { name:mr.name, initials:mr.initials, title:mr.title, department:mr.department, bio:mr.bio, expertise:mr.expertise,
      since:new Date(ms.startedAt).toLocaleDateString('en-US', { month:'short', year:'numeric' }), sessionsCompleted:Mentorships.past(ms).length } : null;
    const pendingReqs = MentorRequests.forMentee(me.menteeId).filter(r => r.status === 'pending').length;
    /* Goals and roadmaps come from the live goal data */
    const myGoals = Goals.forMentee(me.menteeId), gs = GoalStats.summary(myGoals);
    const active = myGoals.filter(g => g.status !== 'completed').sort((x, y) => x.deadline.localeCompare(y.deadline));
    const done = myGoals.filter(g => g.status === 'completed').sort((x, y) => String(y.completedAt).localeCompare(String(x.completedAt)));
    const overall = gs.avg;
    const roads = Roadmaps.forMentee(me.menteeId), rs = GoalStats.roadmapSummary(roads), upMiles = GoalStats.upcoming(roads, 4);
    /* Tasks come from the live task data */
    const myTasks = Tasks.forMentee(me.menteeId), ts = TaskStats.summary(myTasks);
    const openTasks = myTasks.filter(t => Tasks.isOpen(t)).sort(Tasks.byDue);
    const dueWeek = ts.dueWeek;
    const sessions = ms ? Mentorships.upcoming(ms) : [];
    const next = sessions[0];
    const w = TaskStats.weekly(myTasks), weekDone = w.done, weekPct = w.pct, todayIdx = w.todayIdx;

    queue('chartTrend', () => lineConfig(d.trend.labels.slice(0, d.trend.values.length), d.trend.values, 'Overall progress'));
    queue('chartWeek', () => ({
      type:'bar',
      data:{ labels:w.labels, datasets:[{ label:'Tasks completed', data:w.completed, borderRadius:6, maxBarThickness:34,
        backgroundColor:w.labels.map((_, i) => i <= todayIdx ? COLORS.indigo : COLORS.indigoSoft) }] },
      options:baseOpts({ plugins:{ legend:{ display:false } }, scales:{ y:{ beginAtZero:true, ticks:{ stepSize:1, precision:0 }, grid:{ color:COLORS.grid }, border:{ display:false } }, x:{ grid:{ display:false }, border:{ display:false } } } })
    }));

    return `
    <section class="card welcome" aria-label="Welcome">
      <div class="welcome-text">
        <h1>${greeting()}, ${esc(first)}</h1>
        <p>${m ? (next ? `Your next session with ${esc(m.name)} is <strong>${relDay(next.dayOffset)} at ${fmtTime(next.time)}</strong>. ` : '') : `You don’t have a mentor yet${pendingReqs ? ` (${plural(pendingReqs, 'request', 'requests')} pending)` : ''}. `}You have ${plural(dueWeek, 'task', 'tasks')} due this week.</p>
        <div class="row welcome-cta">
          <button class="btn btn-primary" data-go="find-mentor"><i data-lucide="search"></i>Find a mentor</button>
          <button class="btn btn-secondary" data-go="goals"><i data-lucide="target"></i>View goals</button>
        </div>
      </div>
      <div class="welcome-progress progress-row">
        <div class="progress-meta"><span>Overall progress</span><strong>${overall}%</strong></div>
        ${progress(overall)}
        <span class="muted small">Across ${plural(active.length, 'active goal', 'active goals')}</span>
      </div>
    </section>

    <div class="grid grid-4 section">
      ${statCard({ label:'Active goals', value:active.length, sub:gs.overdue ? `${gs.overdue} overdue · ${overall}% average` : `${overall}% average progress`, icon:'target', go:'goals', tone:gs.overdue ? 'tone-red' : '' })}
      ${statCard({ label:'Completed goals', value:done.length, sub:myGoals.length ? `${Math.round(done.length / myGoals.length * 100)}% of all goals` : 'Set your first goal', icon:'check-circle-2', go:'goals', tone:'tone-green' })}
      ${statCard({ label:'Open tasks', value:ts.open, sub:`${dueWeek} due this week`, icon:'list-checks', go:'tasks', tone:'tone-amber' })}
      ${statCard({ label:'Upcoming meetings', value:sessions.length, sub:next ? `Next: ${relDay(next.dayOffset)}, ${fmtTime(next.time)}` : 'None scheduled', icon:'calendar-days', go:'meetings' })}
    </div>

    <div class="grid grid-4 section">
      ${statCard({ label:'Total tasks', value:ts.total, sub:`${ts.inProgress} in progress`, icon:'list-checks', go:'tasks' })}
      ${statCard({ label:'Pending tasks', value:ts.pending, sub:ts.pending ? 'Not started yet' : 'Nothing waiting', icon:'clock', go:'tasks', tone:'tone-amber' })}
      ${statCard({ label:'Completed tasks', value:ts.completed, sub:ts.total ? `${ts.pct}% of all tasks` : 'No tasks yet', icon:'check-circle-2', go:'tasks', tone:'tone-green' })}
      ${statCard({ label:'Overdue tasks', value:ts.overdue, sub:ts.overdue ? 'Past their due date' : 'Nothing overdue', icon:'alert-triangle', go:'tasks', tone:ts.overdue ? 'tone-red' : 'tone-amber' })}
    </div>

    ${CommUI.dashboard()}

    <div class="section">${quickActions([
      { label:'Find a mentor', icon:'search', go:'find-mentor' },
      { label:'Message mentor', icon:'message-square', go:'messages' },
      { label:'Schedule meeting', icon:'calendar-plus', go:'meetings' },
      { label:'View tasks', icon:'list-checks', go:'tasks' },
      { label:'Set a goal', icon:'target', go:'goals' }
    ])}</div>

    <div class="grid grid-2 section">
      ${m ? `<div class="card">
        ${cardHead('My mentor', 'my-mentor', 'View profile')}
        <div class="profile-head">${MUI.avatar(m, 'avatar-lg')}
          <div><strong class="profile-name">${esc(m.name)}</strong><span class="muted small block">${esc(m.title)} · ${esc(m.department)}</span></div></div>
        <p class="muted profile-bio">${esc(m.bio)}</p>
        <div class="chips">${m.expertise.map(x => `<span class="badge badge-indigo">${esc(x)}</span>`).join('')}</div>
        <div class="kv">
          <div><strong>${m.sessionsCompleted}</strong><span class="muted small">Sessions held</span></div>
          <div><strong>${esc(m.since)}</strong><span class="muted small">Mentoring since</span></div>
          <div><strong>${next ? shortDay(next.dayOffset) : '–'}</strong><span class="muted small">Next session</span></div>
        </div>
      </div>`
        : `<div class="card">
        ${cardHead('My mentor', 'requests', 'My requests')}
        ${emptyNote('You don’t have a mentor yet.' + (pendingReqs ? ' Your ' + plural(pendingReqs, 'pending request', 'pending requests') + ' will appear under My Requests.' : ' Browse mentors and send a request to get started.'))}
        <div class="row" style="margin-top:var(--sp-4)"><button type="button" class="btn btn-primary" data-go="find-mentor"><i data-lucide="search"></i>Find a mentor</button></div></div>`}
      <div class="card">
        ${cardHead(`Upcoming meetings <span class="badge">${sessions.length}</span>`, 'meetings')}
        <div class="stack-sm">${sessions.length ? sessions.slice(0, 3).map(s => sessionCard(s, `with ${m.name}`)).join('') + (sessions.length > 3 ? `<button type="button" class="btn btn-ghost btn-sm" data-go="meetings/upcoming">View all ${sessions.length} upcoming meetings</button>` : '')
          : `<p class="muted">${m ? 'No meetings scheduled. Pick a time with your mentor.' : 'Meetings will appear here once you have a mentor.'}</p>${m ? '<div class="row"><button type="button" class="btn btn-primary btn-sm" data-go="meetings"><i data-lucide="calendar-plus"></i>Schedule a meeting</button></div>' : ''}`}</div>
      </div>
    </div>

    <div class="grid grid-2 section">
      <div class="card">
        ${cardHead('Active goals', 'goals')}
        <div class="stack">${active.length ? active.slice(0, 4).map(g => GoalUI.compactGoal(g, `goals/${g.id}`)).join('')
          : `<p class="muted">${myGoals.length ? 'All your goals are complete. Time to set a new one.' : 'No goals yet. Set one to start tracking progress.'}</p>
             <div class="row"><button type="button" class="btn btn-primary btn-sm" data-go="goals"><i data-lucide="plus"></i>Set a goal</button></div>`}</div>
      </div>
      ${chartCard('Progress over time', 'chartTrend', 'Line chart of your overall progress by month, rising to ' + overall + ' percent', { go:'progress' })}
    </div>

    <div class="grid grid-2 section">
      <div class="card">
        ${cardHead('Weekly progress', 'tasks', 'Tasks')}
        <div class="progress-row week-summary">
          <div class="progress-meta"><span>${weekDone} of ${w.target} tasks completed this week</span><strong>${weekPct}%</strong></div>
          ${progress(weekPct, 'green')}
        </div>
        <div class="chart-box sm"><canvas id="chartWeek" role="img" aria-label="Bar chart of tasks completed each day this week, ${weekDone} in total"></canvas></div>
      </div>
      <div class="card">
        ${cardHead('Completed goals', 'goals')}
        <div class="list">${done.length ? done.slice(0, 4).map(g => `
          <div class="list-item"${linkAttrs(`goals/${g.id}`)}><span class="stat-icon tone-green"><i data-lucide="check"></i></span>
            <div class="grow"><strong>${esc(g.title)}</strong><span class="muted small">Completed ${esc(MUI.date(g.completedAt))} · ${esc(g.category)}</span></div>
            <span class="badge badge-green">100%</span></div>`).join('') : emptyNote('No completed goals yet.')}</div>
      </div>
    </div>

    <div class="grid grid-2 section">
      <div class="card">
        ${cardHead('Skill roadmaps', 'goals/roadmaps')}
        ${roads.length ? `<div class="progress-row week-summary">
          <div class="progress-meta"><span>${rs.done} of ${rs.milestones} milestones completed</span><strong>${rs.pct}%</strong></div>
          ${progress(rs.pct, rs.overdue ? 'red' : 'green')}</div>
          <div class="stack">${roads.map(r => { const p = Roadmaps.progress(r); return `
            <div class="goal"${linkAttrs(`goals/${r.id}`)}>
              <div class="goal-top"><strong>${esc(r.title)}</strong><span class="badge">${esc(r.skillCategory)}</span></div>
              ${progress(p.pct, p.pct === 100 ? 'green' : p.overdue ? 'red' : '')}
              <div class="goal-meta muted small"><span>${p.done} of ${plural(p.total, 'milestone', 'milestones')} · ${p.pct}%</span>${p.overdue ? `<span class="overdue">${p.overdue} overdue</span>` : ''}</div></div>`; }).join('')}</div>`
          : `${emptyNote('No skill roadmaps yet. Break a skill into milestones to track it here.')}
             <div class="row" style="margin-top:var(--sp-4)"><button type="button" class="btn btn-secondary btn-sm" data-go="goals/roadmaps"><i data-lucide="route"></i>Open roadmaps</button></div>`}
      </div>
      <div class="card">
        ${cardHead('Upcoming milestones', 'goals/roadmaps')}
        <div class="list">${upMiles.length ? upMiles.map(({ roadmap, milestone }) => { const late = Roadmaps.isLate(milestone); return `
          <div class="list-item"${linkAttrs(`goals/${roadmap.id}`)}><span class="stat-icon ${late ? 'tone-red' : ''}"><i data-lucide="flag"></i></span>
            <div class="grow"><strong>${esc(milestone.title)}</strong><span class="muted small">${esc(roadmap.title)} · ${esc(GDate.fmt(milestone.deadline))}</span></div>
            <span class="badge ${late ? 'badge-red' : ''}">${esc(GDate.rel(milestone.deadline))}</span></div>`; }).join('') : emptyNote('No open milestones.')}</div>
      </div>
    </div>

    <div class="grid grid-2 section">
      <div class="card">
        ${cardHead(`Upcoming tasks <span class="badge">${openTasks.length}</span>`, 'tasks')}
        <div class="list">${openTasks.length ? openTasks.slice(0, 5).map(t => TaskUI.compactRow(t)).join('')
          : emptyNote(myTasks.length ? 'You have completed every task. Great work.' : 'No tasks yet. Tasks your mentor assigns will appear here.')}</div>
      </div>
      <div class="card">
        ${cardHead('Recent activity', 'notifications')}
        ${activityList(liveActivity(ROLE_DASHBOARD.mentee.activity))}
      </div>
    </div>`;
  }

  /* ============ MENTOR ============ */
  function mentorView(){
    const d = MENTOR_DASH, base = ROLE_DASHBOARD.mentor;
    /* Mentees, requests and sessions come from the live mentorship data */
    const me = currentActor();
    const assigned = Mentorships.forMentor(me.mentorId).map(ms => ({ ms, mentee:getMentee(ms.menteeId) })).filter(x => x.mentee);
    const mentees = assigned.map(({ mentee }) => { const p = MenteeProgress.of(mentee); return { id:mentee.id, name:mentee.name, initials:mentee.initials, focus:mentee.focus, progress:p.overall, status:p.status, tone:p.tone }; });
    const requests = MentorRequests.forMentor(me.mentorId).filter(r => r.status === 'pending').sort((x, y) => new Date(y.createdAt) - new Date(x.createdAt))
      .map(r => ({ name:r.menteeName, initials:(getMentee(r.menteeId) || {}).initials || r.menteeName.slice(0, 2).toUpperCase(), topic:r.topic, when:MentorshipStats.ago(r.createdAt) }));
    const sessions = assigned.flatMap(({ ms, mentee }) => Mentorships.upcoming(ms).map(x => ({ ...x, mentee:mentee.name, mentor:state.user.name })))
      .sort((a, b) => a.dayOffset - b.dayOffset || a.time.localeCompare(b.time));
    const thisWeek = sessions.filter(s => s.dayOffset <= 7).length;
    const attention = mentees.filter(x => x.status === 'Needs attention').length;
    /* Task statistics for this mentor's mentees */
    const mentorTasks = Tasks.visible(me), tsum = TaskStats.summary(mentorTasks), tb = TaskStats.buckets(mentorTasks), donePct = tsum.pct;
    const watchTasks = mentorTasks.filter(t => Tasks.isOpen(t) && GDate.until(t.dueDate) <= 3).sort(Tasks.byDue).slice(0, 4);
    const avg = mentees.length ? Math.round(sum(mentees.map(x => x.progress)) / mentees.length) : 0;
    /* Goal and roadmap statistics for this mentor's mentees */
    const menteeGoals = Goals.visible(me), gs = GoalStats.summary(menteeGoals);
    const menteeRoads = Roadmaps.visible(me), rs = GoalStats.roadmapSummary(menteeRoads);
    const watch = menteeGoals.filter(g => g.status !== 'completed' && GDate.until(g.deadline) <= 7).sort((x, y) => x.deadline.localeCompare(y.deadline)).slice(0, 5);

    queue('chartMentorTrend', () => lineConfig(d.trend.labels, d.trend.values, 'Average mentee progress'));
    if (mentorTasks.length) queue('chartTasks', () => doughnutConfig(['Completed', 'In progress', 'Pending', 'Overdue'], [tb.completed, tb.inProgress, tb.pending, tb.overdue], [COLORS.green, COLORS.indigo, COLORS.amber, COLORS.red]));

    return `
    <div class="page-head"><div><h1>Dashboard</h1><p>${base.sub}</p></div>
      <button class="btn btn-primary" data-go="${base.cta.go}"><i data-lucide="${base.cta.icon}"></i>${base.cta.label}</button></div>

    <div class="grid grid-4">
      ${statCard({ label:'Total mentees', value:mentees.length, sub:attention ? `${attention} needs attention` : 'All on track', icon:'users', go:'my-mentees' })}
      ${statCard({ label:'Pending requests', value:requests.length, sub:'Awaiting your review', icon:'inbox', go:'requests', tone:'tone-amber' })}
      ${statCard({ label:'Upcoming sessions', value:sessions.length, sub:`${thisWeek} in the next 7 days`, icon:'calendar-days', go:'meetings' })}
      ${statCard({ label:'Tasks assigned', value:tsum.total, sub:`${tsum.open} still open`, icon:'list-checks', go:'tasks', tone:'tone-green' })}
    </div>

    <div class="grid grid-4 section">
      ${statCard({ label:'Mentee goals', value:gs.total, sub:`${gs.active} active · ${gs.avg}% average progress`, icon:'target', go:'goals' })}
      ${statCard({ label:'Goals completed', value:gs.completed, sub:gs.total ? `${Math.round(gs.completed / gs.total * 100)}% of all goals` : 'No goals yet', icon:'check-circle-2', go:'goals', tone:'tone-green' })}
      ${statCard({ label:'Overdue goals', value:gs.overdue, sub:gs.overdue ? 'Check in with these mentees' : `${gs.dueSoon} due this week`, icon:'alert-triangle', go:'goals', tone:gs.overdue ? 'tone-red' : 'tone-amber' })}
      ${statCard({ label:'Roadmap progress', value:`${rs.pct}%`, sub:`${rs.done} of ${rs.milestones} milestones · ${plural(rs.roadmaps, 'roadmap', 'roadmaps')}`, icon:'route', go:'goals/roadmaps', tone:'tone-indigo' })}
    </div>

    <div class="grid grid-4 section">
      ${statCard({ label:'Total tasks', value:tsum.total, sub:`${tsum.inProgress} in progress`, icon:'list-checks', go:'tasks' })}
      ${statCard({ label:'Pending tasks', value:tsum.pending, sub:tsum.pending ? 'Not started yet' : 'Nothing waiting', icon:'clock', go:'tasks', tone:'tone-amber' })}
      ${statCard({ label:'Completed tasks', value:tsum.completed, sub:tsum.total ? `${tsum.pct}% of all tasks` : 'No tasks yet', icon:'check-circle-2', go:'tasks', tone:'tone-green' })}
      ${statCard({ label:'Overdue tasks', value:tsum.overdue, sub:tsum.overdue ? 'Follow up with these mentees' : 'Nothing overdue', icon:'alert-triangle', go:'tasks', tone:tsum.overdue ? 'tone-red' : 'tone-amber' })}
    </div>

    ${CommUI.dashboard()}

    <div class="section">${quickActions([
      { label:'Review requests', icon:'inbox', go:'requests' },
      { label:'Create goal', icon:'target', go:'goals' },
      { label:'Assign task', icon:'clipboard-plus', go:'tasks' },
      { label:'Schedule session', icon:'calendar-plus', go:'meetings' },
      { label:'Message mentees', icon:'message-square', go:'messages' },
      { label:'View reports', icon:'bar-chart-3', go:'reports' }
    ])}</div>

    <div class="grid grid-2 section">
      <div class="card">
        ${cardHead(`Upcoming sessions <span class="badge">${sessions.length}</span>`, 'meetings')}
        <div class="stack-sm">${sessions.length ? sessions.slice(0, 4).map(s => sessionCard(s, s.mentee)).join('') + (sessions.length > 4 ? `<button type="button" class="btn btn-ghost btn-sm" data-go="meetings/upcoming">View all ${sessions.length} upcoming sessions</button>` : '')
          : `${emptyNote('No upcoming sessions.')}<div class="row" style="margin-top:var(--sp-3)"><button type="button" class="btn btn-primary btn-sm" data-go="meetings"><i data-lucide="calendar-plus"></i>Schedule a session</button></div>`}</div>
      </div>
      <div class="card">
        ${cardHead(`Pending requests <span class="badge badge-amber">${requests.length}</span>`, 'requests', 'Review')}
        <div class="list">${requests.length ? requests.slice(0, 4).map(r => `
          <div class="list-item"${linkAttrs('requests')}><span class="avatar avatar-sm">${r.initials}</span>
            <div class="grow"><strong>${esc(r.name)}</strong><span class="muted small">${esc(r.topic)} · ${esc(r.when)}</span></div>
            <i data-lucide="chevron-right" class="chev"></i></div>`).join('') : emptyNote('No pending requests.')}</div>
      </div>
    </div>

    <div class="grid grid-2 section">
      <div class="card">
        ${cardHead('Mentee progress', 'my-mentees', 'View all', `<span class="muted small grow-end">Avg ${avg}%</span>`)}
        <div class="list">${mentees.length ? mentees.map(x => `
          <div class="list-item mentee-row"${linkAttrs('my-mentees')}><span class="avatar avatar-sm">${x.initials}</span>
            <div class="grow"><div class="goal-top"><strong>${esc(x.name)}</strong><span class="badge badge-${x.tone}">${x.status}</span></div>
              <div class="mentee-bar">${progress(x.progress, x.tone === 'amber' ? 'amber' : '')}<span class="small"><strong>${x.progress}%</strong></span></div>
              <span class="muted small">${esc(x.focus)}</span></div></div>`).join('') : emptyNote('No mentees yet. Accepted requests will appear here.')}</div>
      </div>
      ${chartCard('Average mentee progress', 'chartMentorTrend', 'Line chart of average mentee progress by month, now ' + avg + ' percent', { go:'reports' })}
    </div>

    <div class="grid grid-2 section">
      <div class="card">
        ${cardHead('Goals needing attention', 'goals', 'View goals')}
        <div class="list">${watch.length ? watch.map(g => { const late = Goals.isOverdue(g); return `
          <div class="list-item"${linkAttrs(`goals/${g.id}`)}><span class="stat-icon ${late ? 'tone-red' : 'tone-amber'}"><i data-lucide="${late ? 'alert-triangle' : 'clock'}"></i></span>
            <div class="grow"><strong>${esc(g.title)}</strong><span class="muted small">${esc(GoalUI.menteeName(g.menteeId))} · ${g.progress}% complete</span></div>
            <span class="badge ${late ? 'badge-red' : 'badge-amber'}">${esc(GDate.rel(g.deadline))}</span></div>`; }).join('') : emptyNote(menteeGoals.length ? 'No goals are overdue or due this week.' : 'No goals yet. Create one for a mentee.')}</div>
      </div>
      <div class="card">
        ${cardHead('Mentee roadmaps', 'goals/roadmaps', 'View all')}
        <div class="list">${menteeRoads.length ? menteeRoads.slice(0, 4).map(r => { const p = Roadmaps.progress(r); return `
          <div class="list-item mentee-row"${linkAttrs(`goals/${r.id}`)}>
            <div class="grow"><div class="goal-top"><strong>${esc(r.title)}</strong><span class="muted small">${esc(GoalUI.menteeName(r.menteeId))}</span></div>
              <div class="mentee-bar">${progress(p.pct, p.pct === 100 ? 'green' : p.overdue ? 'red' : '')}<span class="small"><strong>${p.pct}%</strong></span></div>
              <span class="muted small">${p.done} of ${plural(p.total, 'milestone', 'milestones')}${p.overdue ? ` · ${p.overdue} overdue` : ''}</span></div></div>`; }).join('') : emptyNote('No roadmaps yet.')}</div>
      </div>
    </div>

    <div class="grid grid-2 section">
      <div class="card">
        ${cardHead('Tasks assigned', 'tasks')}
        ${mentorTasks.length ? `<div class="progress-row week-summary">
          <div class="progress-meta"><span>${tsum.completed} of ${tsum.total} completed</span><strong>${donePct}%</strong></div>
          ${progress(donePct, 'green')}
        </div>
        <div class="chart-box sm"><canvas id="chartTasks" role="img" aria-label="Doughnut chart of assigned tasks: ${tb.completed} completed, ${tb.inProgress} in progress, ${tb.pending} pending, ${tb.overdue} overdue"></canvas></div>
        ${watchTasks.length ? `<h4 class="tv-subhead">Overdue or due soon</h4><div class="list">${watchTasks.map(x => TaskUI.compactRow(x, { person:true })).join('')}</div>` : ''}`
          : `${emptyNote('No tasks yet. Assign a task to one of your mentees.')}<div class="row" style="margin-top:var(--sp-4)"><button type="button" class="btn btn-primary btn-sm" data-go="tasks"><i data-lucide="plus"></i>Assign task</button></div>`}
      </div>
      <div class="card">
        ${cardHead('Recent activity', base.viewAll)}
        ${activityList(liveActivity(base.activity))}
      </div>
    </div>`;
  }

  /* ============ ADMIN ============ */
  function adminView(){
    const d = ADMIN_DASH, base = ROLE_DASHBOARD.admin;
    /* Department, mentorship and request numbers are computed from the live data */
    const all = Mentorships.all();
    const departments = MENTOR_DEPARTMENTS.map(name => ({ name,
      mentors:MENTORS.filter(m => m.department === name).length, mentees:MENTEES.filter(m => m.department === name).length,
      active:all.filter(ms => ms.status === 'active' && (getMentee(ms.menteeId) || {}).department === name).length }));
    const mentors = MENTORS.length, mentees = MENTEES.length, activeM = Mentorships.activeCount();
    const matched = mentees ? Math.round(activeM / mentees * 100) : 0;
    const pendingReqs = MentorRequests.pending().length;
    const trend = { labels:[], values:[] };
    for (let i = 5; i >= 0; i--){
      const now = new Date(), end = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59), cutoff = i === 0 ? now : end;
      trend.labels.push(end.toLocaleDateString('en-US', { month:'short' }));
      trend.values.push(all.filter(ms => new Date(ms.startedAt) <= cutoff && (!ms.endedAt || new Date(ms.endedAt) > cutoff)).length);
    }

    /* Goal statistics across the whole programme */
    const allTasks = Tasks.all(), tsum = TaskStats.summary(allTasks);
    const allMeet = Meetings.all(), msum = MeetingStats.summary(allMeet), matt = MeetingStats.attendance(allMeet);
    const nextMeet = allMeet.filter(x => Meetings.isUpcoming(x)).sort(Meetings.byStart).slice(0, 4);
    const lastHeld = allMeet.filter(x => x.status === 'completed' || x.status === 'missed').sort((x, y) => Meetings.byStart(y, x)).slice(0, 5);
    const allGoals = Goals.all(), gs = GoalStats.summary(allGoals), rs = GoalStats.roadmapSummary(Roadmaps.all()), byMonth = GoalStats.completedByMonth(allGoals, 6);

    queue('chartDeptMentees', () => doughnutConfig(departments.map(x => x.name), departments.map(x => x.mentees), ['#4f46e5', '#6366f1', '#818cf8', '#a5b4fc', '#c7d2fe', '#e0e7ff']));
    queue('chartMentorships', () => countLine(trend.labels, trend.values, 'Active mentorships'));
    queue('chartGoals', () => ({
      type:'bar',
      data:{ labels:byMonth.labels, datasets:[{ label:'Goals completed', data:byMonth.values, backgroundColor:COLORS.indigo, borderRadius:6, maxBarThickness:34 }] },
      options:baseOpts({ plugins:{ legend:{ display:false } }, scales:{ y:{ beginAtZero:true, ticks:{ stepSize:1, precision:0 }, grid:{ color:COLORS.grid }, border:{ display:false } }, x:{ grid:{ display:false }, border:{ display:false } } } })
    }));

    return `
    <div class="page-head"><div><h1>Dashboard</h1><p>${base.sub}</p></div>
      <button class="btn btn-primary" data-go="${base.cta.go}"><i data-lucide="${base.cta.icon}"></i>${base.cta.label}</button></div>

    <div class="grid grid-4">
      ${statCard({ label:'Total mentors', value:mentors, sub:`Across ${plural(departments.length, 'department', 'departments')}`, icon:'users-round', go:'mentors' })}
      ${statCard({ label:'Total mentees', value:mentees, sub:`${matched}% matched with a mentor`, icon:'user-round', go:'mentees' })}
      ${statCard({ label:'Active mentorships', value:activeM, sub:'Currently in progress', icon:'handshake', go:'mentorships', tone:'tone-green' })}
      ${statCard({ label:'Pending requests', value:pendingReqs, sub:'Awaiting mentor response', icon:'inbox', go:'mentorships/requests', tone:'tone-amber' })}
    </div>

    <div class="grid grid-4 section">
      ${statCard({ label:'Total goals', value:gs.total, sub:`${gs.active} active across all mentees`, icon:'target' })}
      ${statCard({ label:'Goals completed', value:gs.completed, sub:gs.total ? `${Math.round(gs.completed / gs.total * 100)}% completion rate` : 'No goals yet', icon:'check-circle-2', tone:'tone-green' })}
      ${statCard({ label:'Overdue goals', value:gs.overdue, sub:gs.overdue ? 'Past their deadline' : 'Nothing overdue', icon:'alert-triangle', tone:gs.overdue ? 'tone-red' : 'tone-amber' })}
      ${statCard({ label:'Roadmap progress', value:`${rs.pct}%`, sub:`${rs.done} of ${rs.milestones} milestones · ${plural(rs.roadmaps, 'roadmap', 'roadmaps')}`, icon:'route', tone:'tone-indigo' })}
    </div>

    <div class="grid grid-4 section">
      ${statCard({ label:'Total tasks', value:tsum.total, sub:`${tsum.inProgress} in progress`, icon:'list-checks' })}
      ${statCard({ label:'Pending tasks', value:tsum.pending, sub:tsum.pending ? 'Not started yet' : 'Nothing waiting', icon:'clock', tone:'tone-amber' })}
      ${statCard({ label:'Completed tasks', value:tsum.completed, sub:tsum.total ? `${tsum.pct}% completion rate` : 'No tasks yet', icon:'check-circle-2', tone:'tone-green' })}
      ${statCard({ label:'Overdue tasks', value:tsum.overdue, sub:tsum.overdue ? 'Past their due date' : 'Nothing overdue', icon:'alert-triangle', tone:tsum.overdue ? 'tone-red' : 'tone-amber' })}
    </div>

    <div class="grid grid-4 section">
      ${statCard({ label:'Upcoming meetings', value:msum.upcoming, sub:msum.today ? `${msum.today} today` : `${msum.week} in the next 7 days`, icon:'calendar-clock', go:'meetings/upcoming' })}
      ${statCard({ label:'Completed meetings', value:msum.completed, sub:matt.slots ? `${matt.pct}% attendance rate` : 'No sessions held yet', icon:'check-circle-2', go:'meetings/history', tone:'tone-green' })}
      ${statCard({ label:'Cancelled meetings', value:msum.cancelled, sub:msum.cancelled ? 'Called off in advance' : 'None cancelled', icon:'x-circle', go:'meetings/history' })}
      ${statCard({ label:'Missed meetings', value:msum.missed, sub:msum.needsUpdate ? `${msum.needsUpdate} past ${msum.needsUpdate === 1 ? 'meeting needs' : 'meetings need'} a status` : msum.missed ? 'Did not take place' : 'None missed', icon:'user-x', go:'meetings/history', tone:msum.missed || msum.needsUpdate ? 'tone-red' : 'tone-amber' })}
    </div>

    <div class="grid grid-2 section">
      <div class="card">
        ${cardHead(`Upcoming meetings <span class="badge">${msum.upcoming}</span>`, 'meetings/upcoming')}
        <div class="stack-sm">${nextMeet.length ? nextMeet.map(x => MeetingUI.card(x)).join('') : emptyNote('No meetings are scheduled.')}</div>
      </div>
      <div class="card">
        ${cardHead('Recent attendance', 'meetings/history', 'View history')}
        <div class="list">${lastHeld.length ? lastHeld.map(x => `
          <div class="list-item"${linkAttrs(`meetings/${x.id}`)}>
            <div class="grow"><strong>${esc(x.title)}</strong><span class="muted small">${esc(MeetingUI.mentorName(x.mentorId))} &amp; ${esc(MeetingUI.menteeName(x.menteeId))} · ${esc(GDate.short(x.date))}</span></div>
            ${MeetingUI.attendanceCell(x)}</div>`).join('') : emptyNote('No meetings have been held yet.')}</div>
      </div>
    </div>

    ${CommUI.dashboard()}

    <div class="grid grid-2 section">
      <div class="card">
        ${cardHead(`Departments <span class="badge">${departments.length}</span>`, 'departments', 'Manage')}
        <div class="list">${departments.map(x => {
          const pct = x.mentees ? Math.round(x.active / x.mentees * 100) : 0;
          return `<div class="list-item dept-row"${linkAttrs('departments')}>
            <div class="grow"><div class="goal-top"><strong>${esc(x.name)}</strong><span class="muted small">${x.mentors} mentors · ${x.mentees} mentees</span></div>
              <div class="mentee-bar">${progress(pct)}<span class="small"><strong>${pct}%</strong></span></div>
              <span class="muted small">${x.active} active mentorships</span></div></div>`;
        }).join('')}</div>
      </div>
      ${chartCard('Mentees by department', 'chartDeptMentees', 'Doughnut chart of mentees per department', { go:'departments', h:'tall' })}
    </div>

    <div class="grid grid-2 section">
      ${chartCard('Active mentorships', 'chartMentorships', 'Line chart of active mentorships per month, growing to ' + activeM, { go:'mentorships' })}
      ${chartCard('Goals completed per month', 'chartGoals', 'Bar chart of goals completed per month over the last six months', { go:'reports' })}
    </div>

    <div class="grid grid-2 section">
      <div class="card">
        ${cardHead('Recent activity', base.viewAll, 'Reports')}
        ${activityList(liveActivity(base.activity))}
      </div>
      <div class="card">
        <div class="card-header"><h3>Management shortcuts</h3></div>
        <div class="shortcut-list">${d.shortcuts.filter(s => canAccess(role(), s.go)).map(s => `
          <button type="button" class="shortcut" data-go="${s.go}"><span class="stat-icon"><i data-lucide="${s.icon}"></i></span>
            <span class="grow"><strong>${esc(s.label)}</strong><span class="muted small block">${esc(s.hint)}</span></span>
            <i data-lucide="chevron-right" class="chev"></i></button>`).join('')}</div>
      </div>
    </div>`;
  }

  /* ---------- Public API ---------- */
  function render(){
    destroyCharts();
    const r = role();
    return r === 'mentee' ? menteeView() : r === 'mentor' ? mentorView() : adminView();
  }

  /* Keyboard support for clickable non-button elements */
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const el = e.target.closest && e.target.closest('[role="link"][data-go]');
    if (el && el === e.target){ e.preventDefault(); el.click(); }
  });

  return { render, mountCharts, destroyCharts };
})();
