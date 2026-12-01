/* Stage 10 – Reports (UI).
   Route: reports (a different report for each role). */

const ReportsView = (() => {
  const esc = escapeHtml, icon = n => `<i data-lucide="${n}"></i>`;
  const role = () => state.user.roleKey;
  const rp = { months:6, mentee:'all' };   // report controls, kept for the browser session
  const { hbars, columns, line, donut, ratings } = ReportCharts;
  const stars = r => CommUI.stars(Math.round(r));

  /* ---------- Small building blocks ---------- */
  const kpi = (label, value, sub, ic, tone = '') => `<div class="card stat"><span class="stat-top"><span>${esc(label)}</span><span class="stat-icon ${tone}">${icon(ic)}</span></span>
    <span class="stat-value">${value}</span><span class="stat-sub">${esc(sub)}</span></div>`;
  const section = (id, title, sub, body) => `<section class="card rp-section" aria-labelledby="rp-${id}">
    <div class="card-header"><div><h2 id="rp-${id}">${esc(title)}</h2>${sub ? `<p class="muted small">${esc(sub)}</p>` : ''}</div></div>${body}</section>`;
  const table = (heads, rows, { cls = '' } = {}) => `<div class="tv-table-wrap rp-table-wrap"><table class="tv-table rp-table ${cls}"><thead><tr>${heads.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
  const miniBar = (pct, tone = 'indigo') => `<span class="rp-mini" role="img" aria-label="${pct}%"><span class="rp-bar-fill t-${tone}" style="width:${Math.min(100, pct)}%"></span></span>`;
  const pctTone = p => p >= 75 ? 'green' : p >= 40 ? 'indigo' : 'amber';
  const hours = h => !h ? '–' : h < 1 ? 'Under 1 hour' : h < 48 ? `${Math.round(h)} hours` : `${Math.round(h / 24)} days`;
  const fbCard = (f, who) => `<div class="rp-quote"><div class="row">${stars(f.rating)}<span class="muted small">${esc(who)} · ${esc(MUI.date(f.createdAt))}</span></div><p>${esc(f.comment)}</p></div>`;
  const empty = (t, ic = 'bar-chart-3') => MUI.empty(ic, 'Nothing to report yet', t);
  const meetingRows = (list, withMentee) => list.map(m => `<tr>
    <td class="mt-when"><strong>${esc(GDate.fmt(m.date))}</strong><span class="tv-sub">${esc(MDate.range(m))}</span></td>
    <td><button type="button" class="link-btn tv-title" data-go="meetings/${m.id}">${esc(m.title)}</button></td>
    ${withMentee ? `<td>${esc(MeetingUI.menteeName(m.menteeId))}</td>` : ''}
    <td>${MeetingUI.statusBadge(m)}</td><td>${MeetingUI.attendanceCell(m)}</td></tr>`);

  /* ================= Mentee ================= */
  function menteeBody(){
    const a = currentActor(), r = ReportData.mentee(a.menteeId, rp.months), me = getMentee(a.menteeId);
    if (!r.goals.length && !r.tasks.length && !r.meetings.length) return empty('Goals, tasks and meetings will build your report as you use the app.');
    const skills = (me && me.skills) || [];
    return `
    <div class="grid grid-4">
      ${kpi('Goal completion', `${ReportData.pct(r.gs.completed, r.gs.total)}%`, `${r.gs.completed} of ${MUI.plural(r.gs.total, 'goal')} completed`, 'target', 'tone-green')}
      ${kpi('Task completion', `${ReportData.pct(r.ts.completed, r.ts.total)}%`, `${r.ts.completed} of ${MUI.plural(r.ts.total, 'task')} done`, 'list-checks', 'tone-indigo')}
      ${kpi('Meeting attendance', r.attendance.total ? `${r.attendance.pct}%` : '–', r.attendance.total ? `${r.attendance.attended} of ${MUI.plural(r.attendance.total, 'session')} attended` : 'No sessions held yet', 'calendar-check', 'tone-amber')}
      ${kpi('Average feedback', r.received.length ? `${r.avgReceived}<small class="stat-unit"> / 5</small>` : '–', r.received.length ? `${MUI.plural(r.received.length, 'review')} received` : 'No feedback yet', 'star', 'tone-amber')}
    </div>
    ${section('goals', 'Goal completion', 'Where each goal stands', `<div class="rp-grid2">
      <div>${donut([{ label:'Completed', value:r.gs.completed, tone:'green' }, { label:'In progress', value:r.gs.inProgress, tone:'indigo' }, { label:'Not started', value:r.gs.notStarted, tone:'gray' }, { label:'On hold', value:r.gs.onHold, tone:'amber' }],
        { center:`${ReportData.pct(r.gs.completed, r.gs.total)}%`, sub:'completed', aria:'Goals by status' })}</div>
      <div>${hbars(r.goals.slice().sort((x, y) => (y.status === 'completed' ? 100 : y.progress) - (x.status === 'completed' ? 100 : x.progress)).map(g => ({ label:g.title, value:g.status === 'completed' ? 100 : g.progress, text:`${g.status === 'completed' ? 100 : g.progress}%`, tone:g.status === 'completed' ? 'green' : GDate.until(g.deadline) < 0 ? 'red' : 'indigo' })), { empty:'No goals yet.' })}</div></div>`)}
    ${section('tasks', 'Task completion', `${r.onTime.done ? `${r.onTime.pct}% of completed tasks were finished on time` : 'Tasks assigned by your mentor'}`, `<div class="rp-grid2">
      <div>${donut([{ label:'Completed', value:r.buckets.completed, tone:'green' }, { label:'In progress', value:r.buckets.inProgress, tone:'indigo' }, { label:'Pending', value:r.buckets.pending, tone:'gray' }, { label:'Overdue', value:r.buckets.overdue, tone:'red' }],
        { center:`${ReportData.pct(r.ts.completed, r.ts.total)}%`, sub:'done', aria:'Tasks by status' })}</div>
      <div><h3 class="rp-sub">By category</h3>${hbars(r.taskCats.map(c => ({ label:c.category, value:c.done, text:`${c.done} of ${c.total}`, tone:'green' })), { max:Math.max(1, ...r.taskCats.map(c => c.total)), empty:'No tasks yet.' })}</div></div>`)}
    ${section('skills', 'Skills progress', 'Average progress of your goals in each skill area', `<div class="rp-grid2">
      <div>${hbars(r.byCategory.map(c => ({ label:c.category, value:c.avg, text:`${c.avg}% · ${MUI.plural(c.count, 'goal')}`, tone:pctTone(c.avg) })), { empty:'Add goals to see skills progress.' })}</div>
      <div><h3 class="rp-sub">Your skills</h3>${skills.length ? `<div class="chips">${skills.map(s => `<span class="badge badge-indigo">${esc(s)}</span>`).join('')}</div>` : `<p class="muted">You haven’t added skills yet.</p>`}
        <p class="muted small" style="margin-top:var(--sp-3)">Add or edit your skills in <button type="button" class="link-btn" data-go="settings">Settings</button>.</p></div></div>`)}
    ${section('attendance', 'Meeting attendance', 'Sessions with your mentor', `<div class="rp-grid2">
      <div>${donut([{ label:'Attended', value:r.attendance.attended, tone:'green' }, { label:'Absent', value:r.attendance.absent, tone:'red' }],
        { center:r.attendance.total ? `${r.attendance.pct}%` : '–', sub:'attended', aria:'Your attendance' })}
        <ul class="rp-facts"><li><span>Completed</span><strong>${r.counts.completed}</strong></li><li><span>Upcoming</span><strong>${r.upcoming}</strong></li><li><span>Cancelled</span><strong>${r.counts.cancelled}</strong></li><li><span>Missed</span><strong>${r.counts.missed}</strong></li></ul></div>
      <div><h3 class="rp-sub">Recent meetings</h3>${r.recentMeetings.length ? table(['Date', 'Meeting', 'Status', 'Attendance'], meetingRows(r.recentMeetings, false)) : '<p class="muted">No past meetings yet.</p>'}</div></div>`)}
    ${section('monthly', 'Monthly progress', `Last ${rp.months} months`, `${columns(r.monthly.labels, [{ name:'Goals completed', values:r.monthly.goals, tone:'green' }, { name:'Tasks completed', values:r.monthly.tasks, tone:'indigo' }, { name:'Sessions attended', values:r.monthly.meetings, tone:'amber' }], { aria:'Monthly goals, tasks and sessions' })}
      ${table(['Month', 'Goals completed', 'Tasks completed', 'Sessions attended'], r.monthly.labels.map((l, i) => `<tr><th scope="row">${esc(r.monthly.full[i])}</th><td>${r.monthly.goals[i]}</td><td>${r.monthly.tasks[i]}</td><td>${r.monthly.meetings[i]}</td></tr>`), { cls:'rp-compact' })}`)}
    ${section('feedback', 'Feedback summary', 'What your mentor says about you', r.received.length || r.given.length ? `<div class="rp-grid2">
      <div><div class="rp-score"><strong>${r.received.length ? r.avgReceived : '–'}</strong>${r.received.length ? stars(r.avgReceived) : ''}<span class="muted small">${MUI.plural(r.received.length, 'review')} received</span></div>${ratings(r.distribution)}
        <p class="muted small" style="margin-top:var(--sp-3)">You have given ${MUI.plural(r.given.length, 'review')}${r.given.length ? ` (average ${r.avgGiven})` : ''}.</p></div>
      <div><h3 class="rp-sub">Latest comments</h3>${r.received.length ? r.received.slice().sort((x, y) => y.createdAt.localeCompare(x.createdAt)).slice(0, 3).map(f => fbCard(f, MeetingUI.mentorName(f.mentorId))).join('') : '<p class="muted">No comments yet.</p>'}</div></div>`
      : '<p class="muted">No feedback yet. Feedback from sessions will be summarised here.</p>')}`;
  }

  /* ================= Mentor ================= */
  function mentorBody(){
    const a = currentActor(), mentees = GoalAccess.menteesFor(a);
    if (!mentees.length) return empty('Once you have mentees, their progress will be reported here.', 'users-round');
    const ids = rp.mentee === 'all' || !mentees.some(m => m.id === rp.mentee) ? mentees.map(m => m.id) : [rp.mentee];
    const r = ReportData.mentor(a.mentorId, ids, rp.months), scope = ids.length === 1 ? getMentee(ids[0]).name : `all ${ids.length} mentees`;
    const rows = r.rows.slice().sort((x, y) => x.mentee.name.localeCompare(y.mentee.name));
    return `
    <p class="muted rp-scope">Showing ${esc(scope)} · last ${rp.months} months</p>
    <div class="grid grid-4">
      ${kpi('Mentee progress', `${r.goalProgress}%`, `Average across ${MUI.plural(r.goals.length, 'goal')}`, 'trending-up', 'tone-indigo')}
      ${kpi('Task completion', `${ReportData.pct(r.ts.completed, r.ts.total)}%`, `${r.ts.completed} of ${MUI.plural(r.ts.total, 'task')}${r.ts.overdue ? ` · ${r.ts.overdue} overdue` : ''}`, 'list-checks', 'tone-green')}
      ${kpi('Mentee attendance', r.menteeAttendance.total ? `${r.menteeAttendance.pct}%` : '–', r.menteeAttendance.total ? `${r.menteeAttendance.attended} of ${MUI.plural(r.menteeAttendance.total, 'session')}` : 'No sessions held yet', 'calendar-check', 'tone-amber')}
      ${kpi('Feedback from mentees', r.received.length ? `${r.avgReceived}<small class="stat-unit"> / 5</small>` : '–', r.received.length ? `${MUI.plural(r.received.length, 'review')}` : 'No feedback yet', 'star', 'tone-amber')}
    </div>
    ${section('progress', 'Mentee progress', 'Goals, tasks and sessions for each mentee', table(['Mentee', 'Goals', 'Goal progress', 'Tasks', 'Attendance', 'Sessions', 'Your rating'],
      rows.map(x => `<tr>
        <td><button type="button" class="link-btn tv-title rp-person" data-go="my-mentees/${x.mentee.id}">${MUI.avatar(x.mentee, 'avatar-sm')}<span>${esc(x.mentee.name)}<small class="tv-sub">${esc(x.mentee.focus || x.mentee.jobTitle || '')}</small></span></button></td>
        <td>${x.gs.completed} / ${x.gs.total}</td>
        <td class="rp-cell-bar">${miniBar(x.goalProgress, pctTone(x.goalProgress))}<span>${x.goalProgress}%</span></td>
        <td>${x.ts.completed} / ${x.ts.total}${x.ts.overdue ? ` <span class="badge badge-red">${x.ts.overdue} overdue</span>` : ''}</td>
        <td>${x.attendance.total ? `${x.attendance.pct}%` : '–'}</td>
        <td>${x.counts.completed}</td>
        <td>${x.given.length ? `${stars(x.avgGiven)} <span class="muted small">${x.avgGiven}</span>` : '<span class="muted">–</span>'}</td></tr>`)))}
    ${section('tasks', 'Task completion', `${r.onTime.done ? `${r.onTime.pct}% of completed tasks were on time` : 'Tasks you assigned'}`, `<div class="rp-grid2">
      <div>${donut([{ label:'Completed', value:r.buckets.completed, tone:'green' }, { label:'In progress', value:r.buckets.inProgress, tone:'indigo' }, { label:'Pending', value:r.buckets.pending, tone:'gray' }, { label:'Overdue', value:r.buckets.overdue, tone:'red' }],
        { center:`${ReportData.pct(r.ts.completed, r.ts.total)}%`, sub:'done', aria:'Tasks by status' })}</div>
      <div><h3 class="rp-sub">Completed per month</h3>${columns(r.monthly.labels, [{ name:'Tasks completed', values:r.monthly.tasks, tone:'indigo' }], { aria:'Tasks completed per month', height:170 })}</div></div>`)}
    ${section('goals', 'Goals', 'Status and progress of your mentees’ goals', `<div class="rp-grid2">
      <div>${donut([{ label:'Completed', value:r.gs.completed, tone:'green' }, { label:'In progress', value:r.gs.inProgress, tone:'indigo' }, { label:'Not started', value:r.gs.notStarted, tone:'gray' }, { label:'On hold', value:r.gs.onHold, tone:'amber' }],
        { center:String(r.gs.total), sub:r.gs.total === 1 ? 'goal' : 'goals', aria:'Goals by status' })}
        <ul class="rp-facts"><li><span>Overdue goals</span><strong>${r.gs.overdue}</strong></li><li><span>Due within 7 days</span><strong>${r.gs.dueSoon}</strong></li></ul></div>
      <div><h3 class="rp-sub">Average progress by mentee</h3>${hbars(rows.map(x => ({ label:x.mentee.name, value:x.goalProgress, text:`${x.goalProgress}%`, tone:pctTone(x.goalProgress) })), { empty:'No goals yet.' })}</div></div>`)}
    ${section('meetings', 'Meeting history', `${r.counts.completed} completed · ${r.counts.cancelled} cancelled · ${r.counts.missed} missed`, `<div class="rp-grid2 rp-wide-right">
      <div><h3 class="rp-sub">Sessions held per month</h3>${columns(r.monthly.labels, [{ name:'Completed meetings', values:r.monthly.meetings, tone:'green' }], { aria:'Completed meetings per month', height:170 })}</div>
      <div><h3 class="rp-sub">Recent meetings</h3>${r.recentMeetings.length ? table(['Date', 'Meeting', 'Mentee', 'Status', 'Attendance'], meetingRows(r.recentMeetings, true)) : '<p class="muted">No past meetings yet.</p>'}</div></div>`)}
    ${section('attendance', 'Attendance', 'Who showed up to completed and missed sessions', `<div class="rp-grid2">
      <div><h3 class="rp-sub">Mentee attendance</h3>${hbars(rows.map(x => ({ label:x.mentee.name, value:x.attendance.pct, text:x.attendance.total ? `${x.attendance.pct}% (${x.attendance.attended}/${x.attendance.total})` : '–', tone:pctTone(x.attendance.pct) })), { empty:'No sessions yet.' })}</div>
      <div><h3 class="rp-sub">Your attendance</h3>${donut([{ label:'Attended', value:r.mentorAttendance.attended, tone:'green' }, { label:'Absent', value:r.mentorAttendance.absent, tone:'red' }], { center:r.mentorAttendance.total ? `${r.mentorAttendance.pct}%` : '–', sub:'attended', aria:'Your attendance' })}</div></div>`)}
    ${section('feedback', 'Feedback', 'Ratings your mentees gave you, and the feedback you gave them', r.received.length || r.given.length ? `<div class="rp-grid2">
      <div><div class="rp-score"><strong>${r.received.length ? r.avgReceived : '–'}</strong>${r.received.length ? stars(r.avgReceived) : ''}<span class="muted small">${MUI.plural(r.received.length, 'review')} received</span></div>${ratings(r.distribution)}
        <p class="muted small" style="margin-top:var(--sp-3)">You gave ${MUI.plural(r.given.length, 'review')}${r.given.length ? ` (average ${r.avgGiven})` : ''}.</p></div>
      <div><h3 class="rp-sub">Latest comments</h3>${r.received.length ? r.received.slice().sort((x, y) => y.createdAt.localeCompare(x.createdAt)).slice(0, 3).map(f => fbCard(f, MeetingUI.menteeName(f.menteeId))).join('') : '<p class="muted">No comments yet.</p>'}</div></div>`
      : '<p class="muted">No feedback yet.</p>')}`;
  }

  /* ================= Admin ================= */
  function adminBody(){
    const d = ReportData.admin(rp.months), maxLoad = Math.max(1, ...d.load.map(x => x.mentees));
    const tile = (label, value, sub) => `<div class="rp-tile"><span class="muted small">${esc(label)}</span><strong>${value}</strong><span class="muted small">${esc(sub)}</span></div>`;
    return `
    <div class="grid grid-4">
      ${kpi('Total mentors', d.mentors, `${d.available} accepting mentees`, 'users-round', 'tone-indigo')}
      ${kpi('Total mentees', d.mentees, `${d.unmatched} without a mentor`, 'user-round', 'tone-green')}
      ${kpi('Active mentorships', d.active, `${d.ended} ended · ${ReportData.pct(d.active, d.mentees)}% of mentees matched`, 'handshake', 'tone-indigo')}
      ${kpi('Pending requests', d.pending, d.pending ? 'Waiting for a decision' : 'Nothing waiting', 'inbox', d.pending ? 'tone-amber' : 'tone-green')}
    </div>
    ${section('departments', 'Departments', `${MENTOR_DEPARTMENTS.length} departments · members, mentorships and outcomes`, table(['Department', 'Mentors', 'Mentees', 'Active mentorships', 'Goals completed', 'Tasks completed', 'Attendance', 'Rating'],
      d.departments.map(x => `<tr><th scope="row">${esc(x.name)}</th><td>${x.mentors}</td><td>${x.mentees}</td><td>${x.active}</td>
        <td class="rp-cell-bar">${miniBar(x.goalPct, pctTone(x.goalPct))}<span>${x.goalsTotal ? `${x.goalPct}%` : '–'}</span></td>
        <td class="rp-cell-bar">${miniBar(x.taskPct, pctTone(x.taskPct))}<span>${x.tasksTotal ? `${x.taskPct}%` : '–'}</span></td>
        <td>${x.attendance ? `${x.attendance}%` : '–'}</td><td>${x.rated ? `${x.rated} ★` : '–'}</td></tr>`)
      .concat(`<tr class="rp-total"><th scope="row">Total</th><td>${d.mentors}</td><td>${d.mentees}</td><td>${d.active}</td><td colspan="4"></td></tr>`)))}
    ${section('stats', 'Programme statistics', 'Everything recorded across the programme', `<div class="rp-tiles">
      ${tile('Goals', `${d.goals.completed} / ${d.goals.total}`, `${ReportData.pct(d.goals.completed, d.goals.total)}% completed · ${d.goals.overdue} overdue`)}
      ${tile('Tasks', `${d.tasks.completed} / ${d.tasks.total}`, `${ReportData.pct(d.tasks.completed, d.tasks.total)}% completed · ${d.tasks.overdue} overdue`)}
      ${tile('Roadmap milestones', `${d.roadmaps.done} / ${d.roadmaps.milestones}`, `${d.roadmaps.pct}% done · ${MUI.plural(d.roadmaps.roadmaps, 'roadmap')}`)}
      ${tile('Meetings', String(d.meetings.total), `${d.meetings.completed} completed · ${d.meetings.cancelled} cancelled · ${d.meetings.missed} missed`)}
      ${tile('Attendance', d.attendance.total ? `${d.attendance.pct}%` : '–', `Mentees · mentors ${d.mentorAttendance.total ? `${d.mentorAttendance.pct}%` : '–'}`)}
      ${tile('Feedback', d.feedback.count ? `${d.feedback.avg} ★` : '–', `${MUI.plural(d.feedback.count, 'review')} · ${MUI.plural(d.messages, 'message')} sent`)}
    </div>
    <h3 class="rp-sub" style="margin-top:var(--sp-6)">Activity per month</h3>
    ${columns(d.monthly.labels, [{ name:'Goals completed', values:d.monthly.goals, tone:'green' }, { name:'Tasks completed', values:d.monthly.tasks, tone:'indigo' }, { name:'Meetings held', values:d.monthly.meetings, tone:'amber' }], { aria:'Monthly goals, tasks and meetings' })}`)}
    ${section('analytics', 'Mentorship analytics', 'Requests, matches and mentor workload', `
      <div class="rp-grid2">
        <div><h3 class="rp-sub">Mentorship requests</h3>${donut([{ label:'Accepted', value:d.requests.accepted, tone:'green' }, { label:'Pending', value:d.requests.pending, tone:'amber' }, { label:'Declined', value:d.requests.rejected, tone:'red' }, { label:'Cancelled', value:d.requests.cancelled, tone:'gray' }],
          { center:`${d.requests.acceptance}%`, sub:'accepted', aria:'Requests by outcome' })}
          <ul class="rp-facts"><li><span>Total requests</span><strong>${d.requests.total}</strong></li><li><span>Average time to decide</span><strong>${hours(d.requests.avgDecisionHours)}</strong></li><li><span>Average mentorship length</span><strong>${d.avgDurationDays} days</strong></li></ul></div>
        <div><h3 class="rp-sub">Requests and new mentorships per month</h3>${columns(d.monthly.labels, [{ name:'Requests sent', values:d.monthly.requests, tone:'amber' }, { name:'Mentorships started', values:d.monthly.started, tone:'green' }], { aria:'Requests and new mentorships per month', height:180 })}</div>
      </div>
      <div class="rp-grid2" style="margin-top:var(--sp-6)">
        <div><h3 class="rp-sub">Active mentorships over time</h3>${line(d.monthly.labels, d.monthly.active, { aria:'Active mentorships per month', tone:'indigo' })}</div>
        <div><h3 class="rp-sub">Mentor workload</h3>${hbars(d.load.slice(0, 8).map(x => ({ label:x.mentor.name, value:x.mentees, text:MUI.plural(x.mentees, 'mentee'), tone:x.mentees ? 'indigo' : 'gray' })), { max:maxLoad })}
          <p class="muted small" style="margin-top:var(--sp-3)">${d.idleMentors} of ${d.mentors} mentors have no active mentee · ${d.unmatched} of ${d.mentees} mentees are waiting for a mentor.</p></div>
      </div>`)}`;
  }

  /* ================= CSV ================= */
  function csvRows(){
    const today = new Date().toISOString().slice(0, 10);
    if (role() === 'mentee'){
      const a = currentActor(), r = ReportData.mentee(a.menteeId, rp.months);
      return { name:`my-report-${today}.csv`, rows:[
        ['Goals'], ['Title', 'Category', 'Status', 'Progress %', 'Deadline'], ...r.goals.map(g => [g.title, g.category, GOAL_STATUS[g.status].label, g.status === 'completed' ? 100 : g.progress, g.deadline]), [],
        ['Tasks'], ['Title', 'Category', 'Priority', 'Status', 'Due date'], ...r.tasks.map(t => [t.title, t.category, t.priority, TASK_STATUS[t.status].label, t.dueDate]), [],
        ['Monthly progress'], ['Month', 'Goals completed', 'Tasks completed', 'Sessions attended'], ...r.monthly.labels.map((l, i) => [r.monthly.full[i], r.monthly.goals[i], r.monthly.tasks[i], r.monthly.meetings[i]])] };
    }
    if (role() === 'mentor'){
      const a = currentActor(), mentees = GoalAccess.menteesFor(a), ids = rp.mentee === 'all' || !mentees.some(m => m.id === rp.mentee) ? mentees.map(m => m.id) : [rp.mentee];
      const r = ReportData.mentor(a.mentorId, ids, rp.months);
      return { name:`mentor-report-${today}.csv`, rows:[
        ['Mentee', 'Goals completed', 'Goals total', 'Goal progress %', 'Tasks completed', 'Tasks total', 'Overdue tasks', 'Attendance %', 'Sessions held', 'Average rating you gave'],
        ...r.rows.map(x => [x.mentee.name, x.gs.completed, x.gs.total, x.goalProgress, x.ts.completed, x.ts.total, x.ts.overdue, x.attendance.total ? x.attendance.pct : '', x.counts.completed, x.given.length ? x.avgGiven : ''])] };
    }
    const d = ReportData.admin(rp.months);
    return { name:`programme-report-${today}.csv`, rows:[
      ['Metric', 'Value'], ['Total mentors', d.mentors], ['Total mentees', d.mentees], ['Active mentorships', d.active], ['Pending requests', d.pending], ['Request acceptance %', d.requests.acceptance], [],
      ['Department', 'Mentors', 'Mentees', 'Active mentorships', 'Goals completed %', 'Tasks completed %', 'Attendance %', 'Average rating'],
      ...d.departments.map(x => [x.name, x.mentors, x.mentees, x.active, x.goalsTotal ? x.goalPct : '', x.tasksTotal ? x.taskPct : '', x.attendance || '', x.rated || ''])] };
  }

  /* ================= Page ================= */
  function page(){
    const meta = pageMeta(role(), 'reports'), a = currentActor();
    const mentees = role() === 'mentor' ? GoalAccess.menteesFor(a) : [];
    return `<div data-rp-root class="rp-page">
      <div class="page-head"><div><h1>Reports</h1><p>${esc(meta.sub)}</p></div>
        <div class="row rp-controls">
          <label class="tv-sr" for="rpPeriod">Time period</label>
          <select id="rpPeriod" class="input" aria-label="Time period"><option value="3">Last 3 months</option><option value="6">Last 6 months</option><option value="12">Last 12 months</option></select>
          ${role() === 'mentor' ? `<label class="tv-sr" for="rpMentee">Mentee</label><select id="rpMentee" class="input" aria-label="Mentee"><option value="all">All mentees</option>${mentees.map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select>` : ''}
          <button type="button" class="btn btn-secondary" data-rp="csv">${icon('download')}Download CSV</button>
          <button type="button" class="btn btn-secondary" data-rp="print">${icon('printer')}Print</button>
        </div></div>
      <div class="rp-print-head" aria-hidden="true"><strong>Mentio report</strong> · ${esc(state.user.name)} · ${esc(new Date().toLocaleDateString('en-US', { dateStyle:'long' }))}</div>
      <div id="rpBody" class="stack"></div></div>`;
  }
  function renderBody(){
    const body = $('#rpBody'); if (!body) return;
    body.innerHTML = role() === 'mentee' ? menteeBody() : role() === 'mentor' ? mentorBody() : adminBody();
    refreshIcons();
  }
  function mount(){
    const root = $('[data-rp-root]'); if (!root) return;
    const period = $('#rpPeriod'), mentee = $('#rpMentee');
    period.value = String(rp.months);
    if (mentee){ mentee.value = rp.mentee; if (!mentee.value) { rp.mentee = 'all'; mentee.value = 'all'; } }
    period.addEventListener('change', () => { rp.months = Number(period.value) || 6; renderBody(); });
    if (mentee) mentee.addEventListener('change', () => { rp.mentee = mentee.value; renderBody(); });
    root.addEventListener('click', e => {
      const el = e.target.closest('[data-rp]'); if (!el) return;
      if (el.dataset.rp === 'print') window.print();
      if (el.dataset.rp === 'csv'){ const { name, rows } = csvRows(); CSV.download(name, rows); Toast.show('Report downloaded', `${name} was saved to your downloads.`, 'success'); }
    });
    renderBody();
  }

  const api = { handles:id => id === 'reports', subs:() => false, render:() => page(), mount, liveRefresh(){ if (state.page === 'reports') renderBody(); } };
  PageViews.register(['reports'], api);
  return api;
})();
