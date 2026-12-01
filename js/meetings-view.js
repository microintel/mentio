/* Stage 7 – Meeting management (UI).
   Routes: meetings (calendar) · meetings/upcoming · meetings/history · meetings/<meetingId> */

/* ---------- Shared markup (also used by the dashboards) ---------- */
const MeetingUI = (() => {
  const esc = escapeHtml;
  const icon = n => `<i data-lucide="${n}"></i>`;
  const menteeName = id => (getMentee(id) || {}).name || 'Mentee';
  const mentorName = id => (getMentor(id) || {}).name || 'Mentor';

  const statusBadge = m => { const s = MEETING_STATUS[m.status] || MEETING_STATUS.scheduled; return MUI.badge(s.label, s.tone); };
  const needsBadge = m => Meetings.needsUpdate(m) ? MUI.badge('Needs update', 'amber', false) : '';
  const typeBadge = m => { const t = MEETING_TYPES[m.type] || MEETING_TYPES.online; return `<span class="mt-type">${icon(t.icon)}${esc(t.label)}</span>`; };
  const participants = m => `Mentor: ${esc(mentorName(m.mentorId))} · Mentee: ${esc(menteeName(m.menteeId))}`;
  const attendanceBadge = v => v ? MUI.badge(ATTENDANCE[v].label, ATTENDANCE[v].tone, false) : MUI.badge('Not recorded', '', false);

  /* Session card used in lists, the day panel and the dashboards */
  function card(m, { link = true } = {}){
    const d = GDate.parse(m.date);
    const href = link && state.user && canAccess(state.user.roleKey, 'meetings') ? ` data-go="meetings/${m.id}" role="link" tabindex="0"` : '';
    return `<div class="session mt-session st-${m.status}"${href}>
      <div class="session-date"><small>${d.toLocaleDateString('en-US', { month:'short' })}</small><strong>${d.getDate()}</strong></div>
      <div class="grow"><strong>${esc(m.title)}</strong>
        <span class="muted small block">${esc(MDate.day(m.date))} · ${esc(MDate.range(m))} · ${m.duration} min</span>
        <span class="muted small block">${participants(m)}</span></div>
      <div class="session-side mt-side">${statusBadge(m)}${needsBadge(m)}${typeBadge(m)}</div>
    </div>`;
  }

  /* "Amara attended · Kiran absent" for tables */
  function attendanceCell(m){
    if (m.status !== 'completed' && m.status !== 'missed') return '<span class="muted">–</span>';
    const a = m.attendance || {};
    return `<div class="mt-att"><span>${esc(mentorName(m.mentorId).split(' ')[0])} ${attendanceBadge(a.mentor)}</span><span>${esc(menteeName(m.menteeId).split(' ')[0])} ${attendanceBadge(a.mentee)}</span></div>`;
  }

  return { statusBadge, needsBadge, typeBadge, participants, attendanceBadge, attendanceCell, card, menteeName, mentorName };
})();

/* ---------- Page ---------- */
const MeetingsView = (() => {
  const esc = escapeHtml;
  const icon = n => `<i data-lucide="${n}"></i>`;
  const role = () => state.user.roleKey;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const DEFAULTS = { q:'', status:'all', type:'all', mentor:'all', mentee:'all', from:'', to:'' };
  const mf = { ...DEFAULTS };                                   // filters (kept for the browser session)
  const cal = { y:new Date().getFullYear(), m:new Date().getMonth(), sel:GDate.today() };   // calendar position
  const tabOf = () => state.sub === 'upcoming' ? 'upcoming' : state.sub === 'history' ? 'history' : 'calendar';
  const canSchedule = () => role() === 'mentor' || role() === 'mentee';

  function pageHead(title, sub, buttons = ''){
    return `<div class="page-head"><div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div>${buttons ? `<div class="row">${buttons}</div>` : ''}</div>`;
  }
  const tabs = active => `<nav class="tabs" aria-label="Meetings sections">
    <button type="button" class="tab" data-go="meetings" ${active === 'calendar' ? 'aria-current="page"' : ''}>Calendar</button>
    <button type="button" class="tab" data-go="meetings/upcoming" ${active === 'upcoming' ? 'aria-current="page"' : ''}>Upcoming</button>
    <button type="button" class="tab" data-go="meetings/history" ${active === 'history' ? 'aria-current="page"' : ''}>History</button></nav>`;
  const notFound = () => `<div data-mv-root="missing">${MUI.empty('search-x', 'Meeting not found', 'It may have been removed, or you may not have access to it.',
    `<button type="button" class="btn btn-secondary" data-go="meetings">${icon('arrow-left')}Back to Meetings</button>`)}</div>`;

  /* ================= Filtering ================= */
  function filtered(list, tab){
    const q = mf.q.trim().toLowerCase();
    return list.filter(m => {
      if (tab !== 'upcoming' && mf.status !== 'all' && m.status !== mf.status) return false;
      if (mf.type !== 'all' && m.type !== mf.type) return false;
      if (mf.mentor !== 'all' && m.mentorId !== mf.mentor) return false;
      if (mf.mentee !== 'all' && m.menteeId !== mf.mentee) return false;
      if (tab !== 'calendar'){ if (mf.from && m.date < mf.from) return false; if (mf.to && m.date > mf.to) return false; }
      if (!q) return true;
      return q.split(/\s+/).every(w => `${m.title} ${m.notes} ${m.location} ${MeetingUI.menteeName(m.menteeId)} ${MeetingUI.mentorName(m.mentorId)}`.toLowerCase().includes(w));
    });
  }

  function filterBar(tab){
    const all = Meetings.visible(currentActor());
    const uniq = (ids, nameOf) => [...new Set(ids)].map(id => [id, nameOf(id)]).sort((a, b) => a[1].localeCompare(b[1]));
    const mentees = uniq(all.map(m => m.menteeId), MeetingUI.menteeName), mentors = uniq(all.map(m => m.mentorId), MeetingUI.mentorName);
    const sel = (id, label, all0, opts) => `<select id="${id}" class="input" aria-label="${label}"><option value="all">${all0}</option>${opts.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('')}</select>`;
    return `<div class="gv-filters">
      <div class="input-wrap dir-search">${icon('search')}<input id="mvQ" class="input" type="search" autocomplete="off" aria-label="Search meetings" placeholder="Search meetings${role() === 'mentee' ? '' : ' or people'}"></div>
      ${tab !== 'upcoming' ? sel('mvStatus', 'Filter by status', 'All statuses', Object.entries(MEETING_STATUS).map(([k, s]) => [k, s.label])) : ''}
      ${sel('mvType', 'Filter by meeting type', 'All types', Object.entries(MEETING_TYPES).map(([k, t]) => [k, t.label]))}
      ${role() === 'admin' ? sel('mvMentor', 'Filter by mentor', 'All mentors', mentors) : ''}
      ${role() !== 'mentee' ? sel('mvMentee', 'Filter by mentee', 'All mentees', mentees) : ''}
    </div>
    ${tab !== 'calendar' ? `<div class="tv-range" id="mvRange">
      <label class="tv-range-field" for="mvFrom">From <input id="mvFrom" class="input" type="date"></label>
      <label class="tv-range-field" for="mvTo">to <input id="mvTo" class="input" type="date"></label></div>` : ''}`;
  }

  /* ================= Page shells ================= */
  function shell(tab, inner){
    const meta = pageMeta(role(), 'meetings');
    return `<div data-mv-root="${tab}">
      ${pageHead('Meetings', meta.sub, canSchedule() ? `<button type="button" class="btn btn-primary" data-mv="new">${icon('calendar-plus')}Schedule meeting</button>` : '')}
      ${tabs(tab)}
      <div class="grid grid-4" id="mvStats"></div>
      <div class="section">${filterBar(tab)}${inner}</div>
    </div>`;
  }
  const calendarPage = () => shell('calendar', `
    <div class="mt-layout">
      <section class="card mt-cal" id="mvCal" aria-label="Monthly calendar"></section>
      <aside class="card mt-panel" id="mvDay" aria-live="polite"></aside>
    </div>
    <ul class="mt-legend" aria-label="Legend">${Object.entries(MEETING_STATUS).map(([k, s]) => `<li><span class="mt-dot st-${k}" aria-hidden="true"></span>${s.label}</li>`).join('')}</ul>`);
  const listPage = tab => shell(tab, `<p class="muted small req-summary" id="mvSummary" aria-live="polite"></p><div id="mvList"></div>`);

  /* ================= Rendering ================= */
  function renderStats(){
    const root = $('#mvStats'); if (!root) return;
    const s = MeetingStats.summary(Meetings.visible(currentActor())), att = MeetingStats.attendance(Meetings.visible(currentActor()));
    const card = (label, value, sub, ic, tone = '') => `<div class="card stat"><span class="stat-top"><span>${esc(label)}</span><span class="stat-icon ${tone}">${icon(ic)}</span></span>
      <span class="stat-value">${value}</span><span class="stat-sub">${esc(sub)}</span></div>`;
    root.innerHTML =
      card('Upcoming', s.upcoming, s.today ? `${s.today} today` : `${s.week} in the next 7 days`, 'calendar-clock') +
      card('Completed', s.completed, att.slots ? `${att.pct}% attendance` : 'No sessions held yet', 'check-circle-2', 'tone-green') +
      card('Cancelled', s.cancelled, s.cancelled ? 'Called off in advance' : 'None cancelled', 'x-circle') +
      card('Missed', s.missed, s.needsUpdate ? `${s.needsUpdate} past ${s.needsUpdate === 1 ? 'meeting needs' : 'meetings need'} a status` : s.missed ? 'Did not take place' : 'None missed', 'user-x', s.missed || s.needsUpdate ? 'tone-red' : 'tone-amber');
  }

  /* ---- Calendar ---- */
  function renderCalendar(focus = false){
    const root = $('#mvCal'); if (!root) return;
    const list = filtered(Meetings.visible(currentActor()), 'calendar'), byDate = {};
    list.forEach(m => (byDate[m.date] = byDate[m.date] || []).push(m));
    const first = new Date(cal.y, cal.m, 1), todayIso = GDate.today(), cells = [];
    for (let i = 0; i < 42; i++){
      const d = new Date(cal.y, cal.m, 1 - first.getDay() + i), iso = GDate.iso(d), items = (byDate[iso] || []).sort(Meetings.byStart);
      const other = d.getMonth() !== cal.m, selected = iso === cal.sel, today = iso === todayIso;
      const label = `${MDate.long(iso)}${today ? ', today' : ''}, ${items.length ? MUI.plural(items.length, 'meeting') : 'no meetings'}`;
      cells.push(`<button type="button" class="mt-day${other ? ' other' : ''}${today ? ' today' : ''}${items.length ? ' has' : ''}" data-mv="day" data-date="${iso}"
        aria-label="${esc(label)}" aria-pressed="${selected}" ${today ? 'aria-current="date"' : ''} tabindex="${selected ? 0 : -1}">
        <span class="mt-num">${d.getDate()}</span>
        ${items.length ? `<span class="mt-dots">${items.slice(0, 4).map(m => `<span class="mt-dot st-${m.status}" title="${esc(m.title)}"></span>`).join('')}${items.length > 4 ? `<span class="mt-more">+${items.length - 4}</span>` : ''}</span>
        <span class="mt-label">${MUI.plural(items.length, 'meeting')}</span>` : ''}
      </button>`);
    }
    root.innerHTML = `<div class="mt-cal-head">
        <h2 id="mvMonth" aria-live="polite">${MONTHS[cal.m]} ${cal.y}</h2>
        <div class="row">
          <button type="button" class="btn btn-secondary btn-sm" data-mv="today">Today</button>
          <button type="button" class="icon-btn" data-mv="prev" aria-label="Previous month">${icon('chevron-left')}</button>
          <button type="button" class="icon-btn" data-mv="next" aria-label="Next month">${icon('chevron-right')}</button>
        </div></div>
      <div class="mt-weekdays" aria-hidden="true">${WEEKDAYS.map(w => `<span>${w}</span>`).join('')}</div>
      <div class="mt-grid" role="group" aria-labelledby="mvMonth">${cells.join('')}</div>
      <p class="muted small mt-hint">Select a day to see its meetings. Use the arrow keys to move between days.</p>`;
    refreshIcons();
    if (focus){ const b = $('.mt-day[aria-pressed="true"]', root); if (b) b.focus(); }
    renderDay();
  }

  function renderDay(){
    const root = $('#mvDay'); if (!root) return;
    const items = filtered(Meetings.visible(currentActor()), 'calendar').filter(m => m.date === cal.sel).sort(Meetings.byStart);
    const past = GDate.until(cal.sel) < 0;
    root.innerHTML = `<div class="card-header"><div><h3>${esc(MDate.long(cal.sel))}</h3><p class="muted small">${items.length ? MUI.plural(items.length, 'meeting') : 'No meetings'}${cal.sel === GDate.today() ? ' · Today' : ''}</p></div>
        ${canSchedule() && !past ? `<button type="button" class="btn btn-secondary btn-sm" data-mv="new" data-date="${cal.sel}">${icon('plus')}Schedule</button>` : ''}</div>
      ${items.length ? `<div class="stack-sm">${items.map(m => MeetingUI.card(m)).join('')}</div>`
        : MUI.empty('calendar-x', 'Nothing scheduled', canSchedule() && !past ? 'This day is free. Schedule a meeting for it.' : past ? 'No meetings took place on this day.' : 'There are no meetings on this day.',
          canSchedule() && !past ? `<button type="button" class="btn btn-primary btn-sm" data-mv="new" data-date="${cal.sel}">${icon('calendar-plus')}Schedule meeting</button>` : '')}`;
    refreshIcons();
  }

  function selectDate(iso, focus = false){
    const d = GDate.parse(iso);
    cal.sel = iso; cal.y = d.getFullYear(); cal.m = d.getMonth();
    renderCalendar(focus);
  }
  function shiftMonth(delta){
    const d = new Date(cal.y, cal.m + delta, 1);
    cal.y = d.getFullYear(); cal.m = d.getMonth();
    const t = new Date();
    cal.sel = t.getFullYear() === cal.y && t.getMonth() === cal.m ? GDate.today() : GDate.iso(d);
    renderCalendar();
  }
  function onCalKey(e){
    const b = e.target.closest('.mt-day'); if (!b) return;
    const step = { ArrowLeft:-1, ArrowRight:1, ArrowUp:-7, ArrowDown:7 }[e.key];
    if (step){ e.preventDefault(); const d = GDate.parse(b.dataset.date); d.setDate(d.getDate() + step); selectDate(GDate.iso(d), true); }
    else if (e.key === 'PageUp' || e.key === 'PageDown'){ e.preventDefault(); shiftMonth(e.key === 'PageUp' ? -1 : 1); const s = $('.mt-day[aria-pressed="true"]'); if (s) s.focus(); }
  }

  /* ---- Upcoming list ---- */
  function renderUpcoming(){
    const root = $('#mvList'); if (!root) return;
    const all = Meetings.visible(currentActor()).filter(m => Meetings.isUpcoming(m));
    const list = filtered(all, 'upcoming').sort(Meetings.byStart);
    $('#mvSummary').textContent = all.length ? `Showing ${list.length} of ${MUI.plural(all.length, 'upcoming meeting')}` : '';
    if (!all.length){
      root.innerHTML = MUI.empty('calendar-clock', 'No upcoming meetings', canSchedule() ? 'Schedule a meeting to put the next session in the calendar.' : 'Scheduled meetings will appear here.',
        canSchedule() ? `<button type="button" class="btn btn-primary" data-mv="new">${icon('calendar-plus')}Schedule meeting</button>` : '');
    } else if (!list.length){
      root.innerHTML = MUI.empty('search-x', 'No meetings match your filters', 'Try a different search or clear the filters.', `<button type="button" class="btn btn-secondary" data-mv="clear">${icon('x')}Clear filters</button>`);
    } else {
      const groups = {}; list.forEach(m => (groups[m.date] = groups[m.date] || []).push(m));
      root.innerHTML = Object.keys(groups).sort().map(date => `<section class="gv-section"><h2 class="gv-section-title">${esc(MDate.day(date))}<span class="muted small mt-group-date">${esc(GDate.fmt(date))}</span><span class="badge">${groups[date].length}</span></h2>
        <div class="stack-sm">${groups[date].map(m => MeetingUI.card(m)).join('')}</div></section>`).join('');
    }
    refreshIcons();
  }

  /* ---- History table ---- */
  function renderHistory(){
    const root = $('#mvList'); if (!root) return;
    const all = Meetings.visible(currentActor()).filter(m => Meetings.isHistory(m));
    const list = filtered(all, 'history').sort((a, b) => Meetings.byStart(b, a));
    $('#mvSummary').textContent = all.length ? `Showing ${list.length} of ${MUI.plural(all.length, 'past meeting')}` : '';
    if (!all.length){ root.innerHTML = MUI.empty('history', 'No meeting history yet', 'Completed, cancelled and missed meetings will appear here.'); }
    else if (!list.length){ root.innerHTML = MUI.empty('search-x', 'No meetings match your filters', 'Try a different search or clear the filters.', `<button type="button" class="btn btn-secondary" data-mv="clear">${icon('x')}Clear filters</button>`); }
    else {
      root.innerHTML = `<div class="card tv-table-card"><div class="tv-table-wrap"><table class="tv-table mt-table">
        <thead><tr><th scope="col">Date</th><th scope="col">Meeting</th><th scope="col">Participants</th><th scope="col">Type</th><th scope="col">Status</th><th scope="col">Attendance</th><th scope="col"><span class="tv-sr">Actions</span></th></tr></thead>
        <tbody>${list.map(m => `<tr>
          <td class="mt-when"><strong>${esc(GDate.fmt(m.date))}</strong><span class="tv-sub">${esc(MDate.range(m))}</span></td>
          <td><button type="button" class="link-btn tv-title" data-mv="open" data-id="${m.id}">${esc(m.title)}</button></td>
          <td><span class="mt-person">${esc(MeetingUI.mentorName(m.mentorId))}<small>Mentor</small></span><span class="mt-person">${esc(MeetingUI.menteeName(m.menteeId))}<small>Mentee</small></span></td>
          <td>${MeetingUI.typeBadge(m)}</td>
          <td><span class="tv-badges">${MeetingUI.statusBadge(m)}${MeetingUI.needsBadge(m)}</span></td>
          <td>${MeetingUI.attendanceCell(m)}</td>
          <td class="tv-actions"><button type="button" class="btn btn-secondary btn-sm" data-mv="open" data-id="${m.id}">Details</button></td></tr>`).join('')}</tbody></table></div></div>`;
    }
    refreshIcons();
  }

  function renderAll(){
    renderStats();
    const tab = $('[data-mv-root]') ? $('[data-mv-root]').dataset.mvRoot : '';
    if (tab === 'calendar') renderCalendar();
    else if (tab === 'upcoming') renderUpcoming();
    else if (tab === 'history') renderHistory();
  }

  /* ================= Detail page ================= */
  const fact = (k, v) => `<div class="fact"><dt>${k}</dt><dd>${v}</dd></div>`;

  function detailPage(m){
    const a = currentActor(), mentee = getMentee(m.menteeId), mentor = getMentor(m.mentorId), type = MEETING_TYPES[m.type];
    const change = MeetingAccess.canChange(m, a), mark = MeetingAccess.canMark(m, a), attend = MeetingAccess.canAttendance(m, a);
    const waiting = a.role === 'mentor' && m.mentorId === a.mentorId && m.status === 'scheduled' && !mark;
    const att = m.attendance || {}, hasAtt = m.status === 'completed' || m.status === 'missed';
    const by = r => r === 'admin' ? 'an administrator' : r === a.role ? 'you' : r === 'mentor' ? mentorName() : menteeName();
    function mentorName(){ return mentor ? mentor.name : 'the mentor'; }
    function menteeName(){ return mentee ? mentee.name : 'the mentee'; }
    return `<div data-mv-root="detail" data-id="${m.id}">
      <div class="profile-back"><button type="button" class="btn btn-ghost btn-sm" data-go="meetings">${icon('arrow-left')}Back to Meetings</button></div>
      <section class="card mentor-hero mt-hero st-${m.status}">
        <span class="goal-ico tone-${MEETING_STATUS[m.status].tone || ''}" style="width:56px;height:56px" aria-hidden="true">${icon(MEETING_STATUS[m.status].icon)}</span>
        <div class="mentor-hero-main">
          <h1>${esc(m.title)}</h1>
          <p class="muted" style="margin-top:var(--sp-1)">${esc(MDate.long(m.date))} · ${esc(MDate.range(m))}</p>
          <div class="chips" style="margin-top:var(--sp-3)">${MeetingUI.statusBadge(m)}${MeetingUI.needsBadge(m)}${MeetingUI.typeBadge(m)}<span class="badge">${m.duration} min</span>${m.rescheduledCount ? `<span class="badge badge-amber">Rescheduled ${m.rescheduledCount}×</span>` : ''}</div>
        </div>
        <div class="mentor-hero-actions">
          ${mark ? `<button type="button" class="btn btn-primary" data-mv="complete" data-id="${m.id}">${icon('check')}Mark completed</button>
            <button type="button" class="btn btn-secondary" data-mv="missed" data-id="${m.id}">${icon('user-x')}Mark missed</button>` : ''}
          ${attend ? `<button type="button" class="btn btn-secondary" data-mv="attendance" data-id="${m.id}">${icon('user-check')}Update attendance</button>` : ''}
          ${change ? `<button type="button" class="btn btn-secondary" data-mv="resched" data-id="${m.id}">${icon('calendar-clock')}Reschedule</button>
            <button type="button" class="btn btn-secondary" data-mv="edit" data-id="${m.id}">${icon('pencil')}Edit</button>
            <button type="button" class="btn btn-secondary btn-danger-text" data-mv="cancel" data-id="${m.id}">${icon('calendar-x')}Cancel meeting</button>` : ''}
        </div>
      </section>
      <div class="profile-layout">
        <div class="stack">
          <section class="card"><h3>Attendance</h3>
            ${hasAtt ? `<div class="mt-attend">
                <div class="mt-attend-row"><div>${MUI.avatar(mentor, 'avatar-sm')}<span><strong>${esc(mentor ? mentor.name : 'Mentor')}</strong><small class="muted block">Mentor</small></span></div>${MeetingUI.attendanceBadge(att.mentor)}</div>
                <div class="mt-attend-row"><div>${MUI.avatar(mentee, 'avatar-sm')}<span><strong>${esc(mentee ? mentee.name : 'Mentee')}</strong><small class="muted block">Mentee</small></span></div>${MeetingUI.attendanceBadge(att.mentee)}</div></div>`
              : `<p class="muted">${m.status === 'cancelled' ? 'This meeting was cancelled, so no attendance was recorded.' : 'Attendance is recorded by the mentor after the meeting takes place.'}</p>`}
            ${waiting ? '<p class="note-box" style="margin-top:var(--sp-4)">You can mark this meeting completed or missed once it has started.</p>' : ''}
            ${Meetings.needsUpdate(m) && !mark ? '<p class="note-box" style="margin-top:var(--sp-4)">This meeting has ended but still has no outcome. The mentor can mark it completed or missed.</p>' : ''}
          </section>
          <section class="card"><h3>Notes</h3>
            ${m.notes ? `<p class="profile-text mt-notes">${esc(m.notes)}</p>` : '<p class="muted">No notes were added.</p>'}
          </section>
          ${FeedbackUI.meetingCard(m)}
          ${m.status === 'cancelled' ? `<section class="card"><h3>Cancellation</h3>
            <p>Cancelled by ${esc(by(m.cancelledBy))}${m.cancelledAt ? ` on ${esc(MUI.date(m.cancelledAt))}` : ''}.</p>
            ${m.cancelReason ? `<p class="profile-text mt-notes" style="margin-top:var(--sp-2)">${esc(m.cancelReason)}</p>` : '<p class="muted" style="margin-top:var(--sp-2)">No reason was given.</p>'}</section>` : ''}
          ${(m.history || []).length ? `<section class="card"><h3>Reschedule history</h3><ol class="mt-history">${m.history.slice().reverse().map(h => `<li>
            <strong>Moved from ${esc(GDate.fmt(h.date))}, ${esc(MUI.time(h.time))}</strong>
            <span class="muted small block">By ${esc(by(h.by))} · ${esc(MUI.date(h.at))}${h.reason ? ` · ${esc(h.reason)}` : ''}</span></li>`).join('')}</ol></section>` : ''}
        </div>
        <div class="stack">
          <section class="card"><h3>Details</h3>
            <dl class="fact-list">
              ${fact('Status', MeetingUI.statusBadge(m))}
              ${fact('Mentor', esc(mentor ? mentor.name : '–') + (a.role === 'mentor' && m.mentorId === a.mentorId ? ' (you)' : ''))}
              ${fact('Mentee', a.role === 'mentor' && mentee ? `<button type="button" class="link-btn" data-go="my-mentees/${mentee.id}">${esc(mentee.name)}</button>` : esc(mentee ? mentee.name : '–') + (a.role === 'mentee' ? ' (you)' : ''))}
              ${fact('Date', esc(GDate.fmt(m.date)))}
              ${fact('Time', esc(MDate.range(m)))}
              ${fact('Duration', `${m.duration} minutes`)}
              ${fact('Meeting type', MeetingUI.typeBadge(m))}
              ${fact(esc(type.place), m.location ? esc(m.location) : '<span class="muted">Not added</span>')}
              ${fact('Scheduled by', esc(by(m.createdBy)))}
              ${fact('Created', esc(MUI.date(m.createdAt)))}
              ${fact('Last updated', esc(MUI.date(m.updatedAt)))}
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
    $$('#mvForm .field-error').forEach(p => { p.hidden = true; });
    $$('#mvForm .input').forEach(i => i.classList.remove('invalid'));
    let first = null;
    Object.entries(errs).forEach(([id, msg]) => {
      const p = $(`#${id}Err`), i = $(`#${id}`);
      if (p){ p.textContent = msg; p.hidden = false; }
      if (i){ i.classList.add('invalid'); first = first || i; }
    });
    if (first) first.focus();
  }
  /* Shows a failed result next to the right field, or as a toast when it has no field */
  function showFailure(res, ids){
    const id = res.field && ids[res.field];
    if (id && $(`#${id}`)) return showErrors({ [id]:res.error });
    Toast.show('Couldn’t save', res.error, 'error');
  }
  function submitOnEnter(submit){
    const f = $('#mvForm'); if (!f) return;
    f.addEventListener('submit', e => { e.preventDefault(); submit(); });
    f.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'BUTTON'){ e.preventDefault(); submit(); } });
  }
  const durationOptions = current => MEETING_DURATIONS.concat(MEETING_DURATIONS.includes(Number(current)) ? [] : [Number(current)]).sort((x, y) => x - y)
    .map(n => [n, n >= 60 && n % 60 === 0 ? `${n / 60} hour${n === 60 ? '' : 's'}` : `${n} minutes`]);

  /* Schedule a new meeting, or edit the details of one */
  function openForm(meeting, preset = {}){
    const a = currentActor(), editing = !!meeting, pairs = MeetingAccess.pairsFor(a);
    if (!canSchedule()) return;
    if (!editing && !pairs.length) return Toast.show(a.role === 'mentee' ? 'No mentor yet' : 'No mentees yet',
      a.role === 'mentee' ? 'You can schedule meetings once you have an active mentor.' : 'You can schedule meetings once you have an active mentee.', 'info');
    if (editing && !MeetingAccess.canChange(meeting, a)) return Toast.show('Not allowed', 'This meeting can’t be edited any more.', 'warning');
    const mentees = a.role === 'mentor' ? pairs.map(p => getMentee(p.menteeId)).filter(Boolean).sort((x, y) => x.name.localeCompare(y.name)) : [];
    const pair = editing ? { menteeId:meeting.menteeId, mentorId:meeting.mentorId } : pairs[0];
    const m = meeting || { title:'', date:preset.date || GDate.offset(1), time:'15:00', duration:45, type:'online', location:'', notes:'', menteeId:preset.menteeId || pair.menteeId };
    const ids = { title:'mfTitle', date:'mfDate', time:'mfTime', duration:'mfDur', type:'mfType', location:'mfLoc', notes:'mfNotes', mentee:'mfMentee' };
    const mentorLabel = a.role === 'mentor' ? `${esc(a.name)} (you)` : esc(MeetingUI.mentorName(pair.mentorId));
    Modal.open({
      title:editing ? 'Edit meeting' : 'Schedule a meeting', size:'lg',
      body:`<form id="mvForm" class="form-grid" novalidate>
        ${a.role === 'mentor'
          ? field('mfMentee', 'Mentee', editing ? `<div class="static-val" id="mfMentee">${esc(MeetingUI.menteeName(m.menteeId))}</div>` : select('mfMentee', mentees.map(x => [x.id, x.name]), m.menteeId))
          : field('mfMentee', 'Mentee', `<div class="static-val" id="mfMentee">${esc(a.name)} (you)</div>`)}
        ${field('mfMentor', 'Mentor', `<div class="static-val" id="mfMentor">${mentorLabel}</div>`)}
        ${field('mfTitle', 'Meeting title', `<input id="mfTitle" class="input" maxlength="80" autocomplete="off" placeholder="e.g. Portfolio review" value="${esc(m.title)}">`, 'full')}
        ${editing
          ? field('mfWhen', 'Date and time', `<div class="static-val" id="mfWhen">${esc(GDate.fmt(m.date))} · ${esc(MDate.range(m))}</div>`, 'full')
          : `${field('mfDate', 'Date', `<input id="mfDate" class="input" type="date" min="${GDate.today()}" value="${esc(m.date)}">`)}
             ${field('mfTime', 'Time', `<input id="mfTime" class="input" type="time" step="300" value="${esc(m.time)}">`)}`}
        ${field('mfDur', 'Duration', select('mfDur', durationOptions(m.duration), m.duration))}
        ${field('mfType', 'Meeting type', select('mfType', Object.entries(MEETING_TYPES).map(([k, t]) => [k, t.label]), m.type))}
        ${field('mfLoc', `<span id="mfLocLabel">${esc(MEETING_TYPES[m.type].place)}</span> (optional)`, `<input id="mfLoc" class="input" maxlength="120" autocomplete="off" placeholder="${m.type === 'online' ? 'Paste a video call link' : 'Room, address or office'}" value="${esc(m.location)}">`, 'full')}
        ${field('mfNotes', 'Notes (optional)', `<textarea id="mfNotes" class="input textarea" maxlength="500" placeholder="Agenda, what to prepare, or anything to remember">${esc(m.notes)}</textarea>`, 'full')}
        ${field('mfStatus', 'Status', `<div class="static-val" id="mfStatus">${editing ? esc(MEETING_STATUS[m.status].label) : 'Scheduled'}</div>`, 'full')}
        ${editing ? '<p class="note-box full">To change the date or time, use Reschedule. Completing and cancelling are separate actions too.</p>' : ''}
      </form>`,
      actions:[{ label:'Cancel', variant:'secondary' }, { label:editing ? 'Save changes' : 'Schedule meeting', variant:'primary', close:false, onClick:() => submit() }]
    });
    const typeSel = $('#mfType');
    typeSel.addEventListener('change', () => {
      $('#mfLocLabel').textContent = MEETING_TYPES[typeSel.value].place;
      $('#mfLoc').placeholder = typeSel.value === 'online' ? 'Paste a video call link' : 'Room, address or office';
    });
    function submit(){
      const data = { menteeId:editing ? m.menteeId : (a.role === 'mentor' ? val('mfMentee') : a.menteeId), title:val('mfTitle'), date:editing ? m.date : val('mfDate'), time:editing ? m.time : val('mfTime'),
        duration:Number(val('mfDur')), type:val('mfType'), location:val('mfLoc'), notes:val('mfNotes') };
      const res = editing ? Meetings.update(meeting.id, data) : Meetings.create(data);
      if (!res.ok) return showFailure(res, ids);
      Modal.close();
      const withWho = a.role === 'mentor' ? MeetingUI.menteeName(res.meeting.menteeId) : MeetingUI.mentorName(res.meeting.mentorId);
      Toast.show(editing ? 'Meeting updated' : 'Meeting scheduled', editing ? 'Your changes were saved.' : `${res.meeting.title} with ${withWho}, ${MDate.day(res.meeting.date)} at ${MUI.time(res.meeting.time)}.`, 'success');
      if (!editing && state.page === 'meetings' && !state.sub){ cal.sel = res.meeting.date; const d = GDate.parse(res.meeting.date); cal.y = d.getFullYear(); cal.m = d.getMonth(); }
      refresh();
    }
    submitOnEnter(submit);
  }

  function openReschedule(m){
    const a = currentActor();
    if (!MeetingAccess.canChange(m, a)) return Toast.show('Not allowed', 'This meeting can’t be rescheduled any more.', 'warning');
    const ids = { date:'rsDate', time:'rsTime', duration:'rsDur' };
    Modal.open({
      title:'Reschedule meeting',
      body:`<form id="mvForm" class="stack" novalidate>
        <p class="muted small"><strong>${esc(m.title)}</strong><br>Currently ${esc(GDate.fmt(m.date))}, ${esc(MDate.range(m))}</p>
        <div class="form-grid">
          ${field('rsDate', 'New date', `<input id="rsDate" class="input" type="date" min="${GDate.today()}" value="${esc(m.date)}">`)}
          ${field('rsTime', 'New time', `<input id="rsTime" class="input" type="time" step="300" value="${esc(m.time)}">`)}
          ${field('rsDur', 'Duration', select('rsDur', durationOptions(m.duration), m.duration), 'full')}
        </div>
        ${field('rsReason', 'Reason (optional)', `<textarea id="rsReason" class="input textarea" maxlength="200" style="min-height:72px" placeholder="Let the other person know why"></textarea>`)}
      </form>`,
      actions:[{ label:'Keep current time', variant:'secondary' }, { label:'Reschedule', variant:'primary', close:false, onClick:() => submit() }]
    });
    function submit(){
      const res = Meetings.reschedule(m.id, { date:val('rsDate'), time:val('rsTime'), duration:Number(val('rsDur')), reason:val('rsReason') });
      if (!res.ok) return showFailure(res, ids);
      Modal.close();
      Toast.show('Meeting rescheduled', `Now ${MDate.day(res.meeting.date)} at ${MUI.time(res.meeting.time)}.`, 'success');
      if (state.page === 'meetings' && !state.sub){ cal.sel = res.meeting.date; const d = GDate.parse(res.meeting.date); cal.y = d.getFullYear(); cal.m = d.getMonth(); }
      refresh();
    }
    submitOnEnter(submit);
  }

  function openCancel(m){
    const a = currentActor();
    if (!MeetingAccess.canChange(m, a)) return Toast.show('Not allowed', 'This meeting can’t be cancelled any more.', 'warning');
    const other = a.role === 'mentor' ? MeetingUI.menteeName(m.menteeId) : MeetingUI.mentorName(m.mentorId);
    Modal.open({
      title:'Cancel this meeting?',
      body:`<form id="mvForm" class="stack" novalidate>
        <p><strong>${esc(m.title)}</strong> with ${esc(other)} on ${esc(GDate.fmt(m.date))} at ${esc(MUI.time(m.time))} will be cancelled. It stays in your history.</p>
        ${field('cnReason', 'Reason (optional)', `<textarea id="cnReason" class="input textarea" maxlength="200" style="min-height:72px" placeholder="Let ${esc(other)} know why"></textarea>`)}
      </form>`,
      actions:[{ label:'Keep meeting', variant:'secondary' }, { label:'Cancel meeting', variant:'danger', close:false, onClick:() => submit() }]
    });
    function submit(){
      const res = Meetings.cancel(m.id, val('cnReason'));
      if (!res.ok) return showFailure(res, { reason:'cnReason' });
      Modal.close();
      Toast.show('Meeting cancelled', `“${m.title}” was cancelled.`, 'success');
      refresh();
    }
    submitOnEnter(submit);
  }

  /* mode: 'complete' | 'missed' | 'edit' */
  function openAttendance(m, mode){
    const a = currentActor();
    if (mode === 'edit' ? !MeetingAccess.canAttendance(m, a) : !MeetingAccess.canMark(m, a)) return Toast.show('Not allowed', 'Only the mentor can record attendance, and only after the meeting has started.', 'warning');
    const cur = m.attendance || {};
    const start = mode === 'missed' ? { mentor:'attended', mentee:'absent' } : { mentor:cur.mentor || 'attended', mentee:cur.mentee || 'attended' };
    const opts = Object.entries(ATTENDANCE).map(([k, v]) => [k, v.label]);
    const title = mode === 'complete' ? 'Mark meeting completed' : mode === 'missed' ? 'Mark meeting missed' : 'Update attendance';
    Modal.open({
      title,
      body:`<form id="mvForm" class="stack" novalidate>
        <p class="muted small"><strong>${esc(m.title)}</strong><br>${esc(GDate.fmt(m.date))}, ${esc(MDate.range(m))}</p>
        <div class="form-grid">
          ${field('atMentor', `${esc(MeetingUI.mentorName(m.mentorId))} (mentor)`, select('atMentor', opts, start.mentor))}
          ${field('atMentee', `${esc(MeetingUI.menteeName(m.menteeId))} (mentee)`, select('atMentee', opts, start.mentee))}
        </div>
        ${mode === 'complete' ? field('atNotes', 'Session notes (optional)', `<textarea id="atNotes" class="input textarea" maxlength="500" placeholder="What was discussed, and what are the next steps?">${esc(m.notes)}</textarea>`) : ''}
        ${mode === 'missed' ? '<p class="note-box">At least one person must be marked absent for a missed meeting.</p>' : ''}
        <p class="field-error" id="atFormErr" role="alert" hidden></p>
      </form>`,
      actions:[{ label:'Cancel', variant:'secondary' }, { label:mode === 'complete' ? 'Mark completed' : mode === 'missed' ? 'Mark missed' : 'Save attendance', variant:mode === 'missed' ? 'danger' : 'primary', close:false, onClick:() => submit() }]
    });
    function submit(){
      const attendance = { mentor:val('atMentor'), mentee:val('atMentee') };
      const res = mode === 'complete' ? Meetings.complete(m.id, { attendance, notes:val('atNotes') }) : mode === 'missed' ? Meetings.markMissed(m.id, { attendance }) : Meetings.setAttendance(m.id, attendance);
      if (!res.ok){ const e = $('#atFormErr'); if (res.field === 'notes') return showErrors({ atNotes:res.error }); e.textContent = res.error; e.hidden = false; return; }
      Modal.close();
      Toast.show(mode === 'complete' ? 'Meeting completed' : mode === 'missed' ? 'Meeting marked as missed' : 'Attendance saved', mode === 'edit' ? 'Attendance was updated.' : `“${m.title}” was updated.`, mode === 'missed' ? 'info' : 'success');
      refresh();
    }
    submitOnEnter(submit);
  }

  /* ================= Actions ================= */
  /* Re-draw the Meetings page in place, keeping the scroll position */
  function refresh(){
    if (!state.user || state.page !== 'meetings') return;
    const y = window.scrollY;
    $('#content').innerHTML = api.render('meetings', state.sub);
    refreshIcons();
    api.mount('meetings', state.sub);
    window.scrollTo(0, y);
  }

  function onClick(e){
    const el = e.target.closest('[data-mv]'); if (!el) return;
    const act = el.dataset.mv, id = el.dataset.id, m = id ? Meetings.get(id) : null;
    switch (act){
      case 'day': return selectDate(el.dataset.date, e.detail === 0);   // keyboard clicks keep focus on the day
      case 'prev': return shiftMonth(-1);
      case 'next': return shiftMonth(1);
      case 'today': return selectDate(GDate.today(), false);
      case 'open': return navigate(`meetings/${id}`);
      case 'new': return openForm(null, { date:el.dataset.date });
      case 'edit': return m && openForm(m);
      case 'resched': return m && openReschedule(m);
      case 'cancel': return m && openCancel(m);
      case 'complete': return m && openAttendance(m, 'complete');
      case 'missed': return m && openAttendance(m, 'missed');
      case 'attendance': return m && openAttendance(m, 'edit');
      case 'clear': Object.assign(mf, DEFAULTS); return syncControls();
    }
  }

  /* ================= Mounting ================= */
  const controls = { mvQ:'q', mvStatus:'status', mvType:'type', mvMentor:'mentor', mvMentee:'mentee', mvFrom:'from', mvTo:'to' };
  function syncControls(){
    Object.entries(controls).forEach(([id, key]) => { const el = $(`#${id}`); if (el) el.value = mf[key]; });
    renderAll();
  }
  function bindFilters(){
    let timer;
    Object.entries(controls).forEach(([id, key]) => {
      const el = $(`#${id}`); if (!el) return;
      const search = el.type === 'search';
      el.addEventListener(search ? 'input' : 'change', () => {
        const run = () => { mf[key] = search ? el.value.slice(0, 80) : el.value; renderAll(); };
        search ? (clearTimeout(timer), timer = setTimeout(run, 150)) : run();
      });
    });
  }

  function mount(pageId, sub){
    const root = $('[data-mv-root]'); if (!root) return;
    root.addEventListener('click', onClick);
    const kind = root.dataset.mvRoot;
    if (kind === 'calendar' || kind === 'upcoming' || kind === 'history'){
      /* Drop filters that this person can no longer see (e.g. after a role switch) */
      ['mentor', 'mentee'].forEach(k => { if (mf[k] !== 'all' && !$(`#mv${k[0].toUpperCase()}${k.slice(1)}`)) mf[k] = 'all'; });
      bindFilters();
      const grid = $('#mvCal'); if (grid) grid.addEventListener('keydown', onCalKey);
      syncControls();
      ['mvStatus', 'mvMentor', 'mvMentee'].forEach(id => { const el = $(`#${id}`); if (el && !el.value){ el.value = 'all'; mf[controls[id]] = 'all'; renderAll(); } });
    }
  }

  /* ================= Public API ================= */
  function render(pageId, sub){
    if (!sub) return calendarPage();
    if (sub === 'upcoming' || sub === 'history') return listPage(sub);
    const m = Meetings.get(sub);
    return m && MeetingAccess.canView(m, currentActor()) ? detailPage(m) : notFound();
  }
  const api = {
    handles:id => id === 'meetings',
    subs:id => id === 'meetings',
    render, mount,
    titleFor(sub){
      if (sub === 'upcoming') return 'Upcoming meetings';
      if (sub === 'history') return 'Meeting history';
      const m = Meetings.get(sub); return m ? m.title : 'Meeting not found';
    },
    /* Used by My Mentees: show the history filtered to one mentee */
    openFor(menteeId){ Object.assign(mf, DEFAULTS, { mentee:menteeId }); navigate('meetings/history'); }
  };
  PageViews.register(['meetings'], api);
  return api;
})();
