/* Stage 10 – Reports: data layer and chart helpers.
   Every number is computed from the live data (goals, tasks, meetings, feedback, requests, mentorships), so the
   reports always agree with the dashboards. Nothing is stored. The charts are small SVG / CSS components with no
   external library, so they work offline, follow the light/dark theme and can be printed. */

const ReportData = {
  pct:(a, b) => b ? Math.round(a / b * 100) : 0,
  avg:list => list.length ? Math.round(list.reduce((s, x) => s + x, 0) / list.length * 10) / 10 : 0,

  /* The last N calendar months, oldest first */
  months(n){
    const out = [], now = new Date();
    for (let i = n - 1; i >= 0; i--){
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1), end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      out.push({ start, end, label:start.toLocaleDateString('en-US', { month:'short' }), full:start.toLocaleDateString('en-US', { month:'long', year:'numeric' }) });
    }
    return out;
  },
  inMonth(iso, mo){ if (!iso) return false; const d = new Date(iso.length <= 10 ? `${iso}T12:00:00` : iso); return d >= mo.start && d < mo.end; },

  /* Attendance of one side ('mentor' | 'mentee') over completed and missed meetings that have attendance recorded */
  attendance(meetings, side){
    let attended = 0, absent = 0;
    meetings.filter(m => m.status === 'completed' || m.status === 'missed').forEach(m => {
      const v = m.attendance && m.attendance[side];
      if (v === 'attended') attended += 1; else if (v === 'absent') absent += 1;
    });
    return { attended, absent, total:attended + absent, pct:this.pct(attended, attended + absent) };
  },
  meetingCounts(meetings){
    const c = { total:meetings.length, completed:0, cancelled:0, missed:0, scheduled:0 };
    meetings.forEach(m => { c[m.status] = (c[m.status] || 0) + 1; });
    return c;
  },
  /* Star rating distribution, 5 down to 1 */
  distribution(list){ return [5, 4, 3, 2, 1].map(r => ({ rating:r, count:list.filter(f => f.rating === r).length })); },
  onTime(tasks){
    const done = tasks.filter(t => t.status === 'completed' && t.completedAt);
    const early = done.filter(t => new Date(t.completedAt) <= new Date(`${t.dueDate}T23:59:59`));
    return { done:done.length, onTime:early.length, pct:this.pct(early.length, done.length) };
  },
  overallProgress(goals){ return goals.length ? Math.round(goals.reduce((s, g) => s + (g.status === 'completed' ? 100 : g.progress), 0) / goals.length) : 0; },

  /* Everything about one mentee (the mentee's own report, and one row of the mentor's) */
  mentee(menteeId, monthsBack = 6){
    const months = this.months(monthsBack);
    const goals = Goals.forMentee(menteeId), tasks = Tasks.forMentee(menteeId), meetings = Meetings.all().filter(m => m.menteeId === menteeId);
    const fb = Feedback.all().filter(f => f.menteeId === menteeId);
    const received = fb.filter(f => f.fromRole === 'mentor'), given = fb.filter(f => f.fromRole === 'mentee');
    const gs = GoalStats.summary(goals), ts = TaskStats.summary(tasks);
    const byCategory = Object.keys(GOAL_CATEGORIES).map(category => {
      const list = goals.filter(g => g.category === category);
      return { category, count:list.length, completed:list.filter(g => g.status === 'completed').length, avg:this.overallProgress(list),
        tasksDone:tasks.filter(t => t.status === 'completed' && this.skillOfTask(t) === category).length };
    }).filter(x => x.count > 0).sort((a, b) => b.avg - a.avg);
    const taskCats = Object.keys(TASK_CATEGORIES).map(category => {
      const list = tasks.filter(t => t.category === category);
      return { category, total:list.length, done:list.filter(t => t.status === 'completed').length };
    }).filter(x => x.total > 0).sort((a, b) => b.total - a.total);
    const attendance = this.attendance(meetings, 'mentee');
    return {
      menteeId, goals, tasks, meetings, received, given, gs, ts,
      goalProgress:this.overallProgress(goals), byCategory, taskCats, buckets:TaskStats.buckets(tasks), onTime:this.onTime(tasks),
      counts:this.meetingCounts(meetings), attendance, upcoming:meetings.filter(m => Meetings.isUpcoming(m)).length,
      recentMeetings:meetings.filter(m => Meetings.isHistory(m)).sort((a, b) => Meetings.byStart(b, a)).slice(0, 6),
      avgReceived:Feedback.average(received), avgGiven:Feedback.average(given), distribution:this.distribution(received),
      monthly:{
        labels:months.map(m => m.label), full:months.map(m => m.full),
        goals:months.map(mo => goals.filter(g => this.inMonth(g.completedAt, mo)).length),
        tasks:months.map(mo => tasks.filter(t => this.inMonth(t.completedAt, mo)).length),
        meetings:months.map(mo => meetings.filter(m => m.status === 'completed' && m.attendance && m.attendance.mentee === 'attended' && this.inMonth(m.date, mo)).length)
      }
    };
  },
  /* Task categories are matched to the goal category ("skill area") they most closely support */
  skillOfTask(t){
    if (t.goalId){ const g = Goals.get(t.goalId); if (g) return g.category; }
    return null;
  },

  /* A mentor's report over some of their active mentees (one, or all of them) */
  mentor(mentorId, menteeIds, monthsBack = 6){
    const rows = menteeIds.map(id => ({ mentee:getMentee(id), r:this.mentee(id, monthsBack) })).filter(x => x.mentee)
      .map(({ mentee, r }) => ({ mentee, ...r }));
    const months = this.months(monthsBack);
    const goals = rows.flatMap(x => x.goals), tasks = rows.flatMap(x => x.tasks), meetings = rows.flatMap(x => x.meetings).filter(m => m.mentorId === mentorId);
    const fb = Feedback.all().filter(f => f.mentorId === mentorId && menteeIds.includes(f.menteeId));
    const received = fb.filter(f => f.fromRole === 'mentee'), given = fb.filter(f => f.fromRole === 'mentor');
    return {
      rows, goals, tasks, meetings, received, given,
      gs:GoalStats.summary(goals), ts:TaskStats.summary(tasks), buckets:TaskStats.buckets(tasks), onTime:this.onTime(tasks),
      goalProgress:this.overallProgress(goals), counts:this.meetingCounts(meetings),
      menteeAttendance:this.attendance(meetings, 'mentee'), mentorAttendance:this.attendance(meetings, 'mentor'),
      avgReceived:Feedback.average(received), avgGiven:Feedback.average(given), distribution:this.distribution(received),
      recentMeetings:meetings.filter(m => Meetings.isHistory(m)).sort((a, b) => Meetings.byStart(b, a)).slice(0, 8),
      monthly:{
        labels:months.map(m => m.label),
        goals:months.map(mo => goals.filter(g => this.inMonth(g.completedAt, mo)).length),
        tasks:months.map(mo => tasks.filter(t => this.inMonth(t.completedAt, mo)).length),
        meetings:months.map(mo => meetings.filter(m => m.status === 'completed' && this.inMonth(m.date, mo)).length)
      }
    };
  },

  /* Programme-wide numbers for administrators */
  admin(monthsBack = 6){
    const ms = Mentorships.all(), active = ms.filter(m => m.status === 'active'), ended = ms.filter(m => m.status === 'ended');
    const requests = MentorRequests.all(), months = this.months(monthsBack);
    const goals = Goals.all(), tasks = Tasks.all(), meetings = Meetings.all(), fb = Feedback.all();
    const matchedMentees = new Set(active.map(m => m.menteeId)), busyMentors = new Set(active.map(m => m.mentorId));
    const departments = MENTOR_DEPARTMENTS.map(name => {
      const menteeIds = MENTEES.filter(m => m.department === name).map(m => m.id);
      const g = goals.filter(x => menteeIds.includes(x.menteeId)), t = tasks.filter(x => menteeIds.includes(x.menteeId)), mt = meetings.filter(x => menteeIds.includes(x.menteeId));
      return {
        name, mentors:MENTORS.filter(m => m.department === name).length, mentees:menteeIds.length,
        active:active.filter(x => menteeIds.includes(x.menteeId)).length,
        goalsDone:g.filter(x => x.status === 'completed').length, goalsTotal:g.length, goalPct:this.pct(g.filter(x => x.status === 'completed').length, g.length),
        tasksDone:t.filter(x => x.status === 'completed').length, tasksTotal:t.length, taskPct:this.pct(t.filter(x => x.status === 'completed').length, t.length),
        attendance:this.attendance(mt, 'mentee').pct, rated:this.avg(fb.filter(f => menteeIds.includes(f.menteeId)).map(f => f.rating))
      };
    });
    const decided = requests.filter(r => r.decidedAt && (r.status === 'accepted' || r.status === 'rejected'));
    const decisionHours = decided.map(r => (new Date(r.decidedAt) - new Date(r.createdAt)) / 36e5).filter(h => h >= 0);
    const load = MENTORS.map(m => ({ mentor:m, mentees:active.filter(x => x.mentorId === m.id).length })).sort((a, b) => b.mentees - a.mentees || a.mentor.name.localeCompare(b.mentor.name));
    const rc = s => requests.filter(r => r.status === s).length;
    return {
      mentors:MENTORS.length, mentees:MENTEES.length, active:active.length, ended:ended.length, pending:MentorRequests.pending().length,
      unmatched:MENTEES.filter(m => !matchedMentees.has(m.id)).length, idleMentors:MENTORS.filter(m => !busyMentors.has(m.id)).length,
      available:MENTORS.filter(m => m.availability === 'available').length,
      departments,
      goals:GoalStats.summary(goals), tasks:TaskStats.summary(tasks), meetings:this.meetingCounts(meetings), attendance:this.attendance(meetings, 'mentee'),
      mentorAttendance:this.attendance(meetings, 'mentor'), roadmaps:GoalStats.roadmapSummary(Roadmaps.all()),
      feedback:{ count:fb.length, avg:this.avg(fb.map(f => f.rating)), distribution:this.distribution(fb) },
      messages:Messages.all().length,
      requests:{ total:requests.length, accepted:rc('accepted'), rejected:rc('rejected'), cancelled:rc('cancelled'), pending:rc('pending'),
        acceptance:this.pct(rc('accepted'), rc('accepted') + rc('rejected')), avgDecisionHours:this.avg(decisionHours) },
      avgDurationDays:active.length ? Math.round(active.reduce((s, m) => s + (Date.now() - new Date(m.startedAt)) / 864e5, 0) / active.length) : 0,
      load, topFormats:null,
      monthly:{
        labels:months.map(m => m.label),
        started:months.map(mo => ms.filter(m => this.inMonth(m.startedAt, mo)).length),
        requests:months.map(mo => requests.filter(r => this.inMonth(r.createdAt, mo)).length),
        active:months.map(mo => ms.filter(m => new Date(m.startedAt) < mo.end && (!m.endedAt || new Date(m.endedAt) >= mo.end)).length),
        goals:months.map(mo => goals.filter(g => this.inMonth(g.completedAt, mo)).length),
        tasks:months.map(mo => tasks.filter(t => this.inMonth(t.completedAt, mo)).length),
        meetings:months.map(mo => meetings.filter(m => m.status === 'completed' && this.inMonth(m.date, mo)).length)
      }
    };
  }
};

/* ---------- CSV export (built in memory and downloaded; nothing is stored) ---------- */
const CSV = {
  /* Cells that start with = + - @ are prefixed so spreadsheets never run them as formulas */
  cell(v){
    let s = String(v == null ? '' : v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  },
  build(rows){ return rows.map(r => r.map(c => this.cell(c)).join(',')).join('\r\n'); },
  download(filename, rows){
    const blob = new Blob(['\ufeff' + this.build(rows)], { type:'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
};

/* ---------- Charts ---------- */
const ReportCharts = (() => {
  const esc = escapeHtml;
  const TONES = ['indigo', 'green', 'amber', 'sky', 'red', 'gray'];

  /* Horizontal bars: rows of { label, value (0–max), text, tone } */
  function hbars(rows, { max = 100, empty = 'No data yet.' } = {}){
    if (!rows.length) return `<p class="muted">${esc(empty)}</p>`;
    return `<ul class="rp-bars">${rows.map(r => {
      const w = Math.max(0, Math.min(100, max ? r.value / max * 100 : 0));
      return `<li><span class="rp-bar-label" title="${esc(r.label)}">${esc(r.label)}</span>
        <span class="rp-bar-track" role="img" aria-label="${esc(r.label)}: ${esc(r.text != null ? r.text : String(r.value))}"><span class="rp-bar-fill t-${r.tone || 'indigo'}" style="width:${w}%"></span></span>
        <span class="rp-bar-val">${esc(r.text != null ? r.text : String(r.value))}</span></li>`;
    }).join('')}</ul>`;
  }

  /* Grouped vertical bars: series of { name, values, tone } over shared labels */
  function columns(labels, series, { aria = 'Bar chart', height = 200 } = {}){
    const W = 560, H = height, padL = 34, padR = 8, padT = 12, padB = 28, innerW = W - padL - padR, innerH = H - padT - padB;
    const maxRaw = Math.max(1, ...series.flatMap(s => s.values)), step = maxRaw <= 4 ? 1 : Math.ceil(maxRaw / 4), max = step * (maxRaw <= 4 ? maxRaw : 4);
    const ticks = maxRaw <= 4 ? Array.from({ length:maxRaw + 1 }, (_, i) => i) : [0, 1, 2, 3, 4].map(i => i * step);
    const groupW = innerW / labels.length, barW = Math.min(26, (groupW * 0.72) / series.length), gap = 3;
    const y = v => padT + innerH - (v / max) * innerH;
    let svg = `<svg class="rp-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(aria)}" preserveAspectRatio="xMidYMid meet">`;
    ticks.forEach(t => { svg += `<line class="rp-grid" x1="${padL}" x2="${W - padR}" y1="${y(t)}" y2="${y(t)}"/><text class="rp-axis" x="${padL - 6}" y="${y(t) + 4}" text-anchor="end">${t}</text>`; });
    labels.forEach((l, i) => {
      const gx = padL + i * groupW + groupW / 2, total = series.length * barW + (series.length - 1) * gap;
      series.forEach((s, j) => {
        const v = s.values[i], x = gx - total / 2 + j * (barW + gap), h = Math.max(v ? 2 : 0, innerH - (y(v) - padT));
        svg += `<rect class="rp-col t-${s.tone}" x="${x}" y="${padT + innerH - h}" width="${barW}" height="${h}" rx="4"><title>${esc(`${l} · ${s.name}: ${v}`)}</title></rect>`;
      });
      svg += `<text class="rp-axis" x="${gx}" y="${H - 8}" text-anchor="middle">${esc(l)}</text>`;
    });
    svg += '</svg>';
    const legend = series.length > 1 ? `<ul class="rp-legend">${series.map(s => `<li><span class="rp-swatch t-${s.tone}" aria-hidden="true"></span>${esc(s.name)}</li>`).join('')}</ul>` : '';
    return `<div class="rp-chart">${svg}${legend}</div>`;
  }

  /* Line over months with dots */
  function line(labels, values, { aria = 'Line chart', tone = 'indigo', max = null, height = 180, suffix = '' } = {}){
    const W = 560, H = height, padL = 34, padR = 12, padT = 14, padB = 28, innerW = W - padL - padR, innerH = H - padT - padB;
    const top = max || Math.max(1, ...values), niceTop = max ? max : Math.max(1, Math.ceil(top / 4) * 4);
    const x = i => padL + (labels.length === 1 ? innerW / 2 : (i / (labels.length - 1)) * innerW), y = v => padT + innerH - (v / niceTop) * innerH;
    let svg = `<svg class="rp-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(aria)}" preserveAspectRatio="xMidYMid meet">`;
    [0, 1, 2, 3, 4].forEach(i => { const t = niceTop / 4 * i; svg += `<line class="rp-grid" x1="${padL}" x2="${W - padR}" y1="${y(t)}" y2="${y(t)}"/><text class="rp-axis" x="${padL - 6}" y="${y(t) + 4}" text-anchor="end">${Math.round(t)}${suffix}</text>`; });
    const pts = values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
    svg += `<polygon class="rp-area t-${tone}" points="${x(0)},${padT + innerH} ${pts} ${x(values.length - 1)},${padT + innerH}"/><polyline class="rp-line t-${tone}" points="${pts}"/>`;
    values.forEach((v, i) => { svg += `<circle class="rp-dot t-${tone}" cx="${x(i)}" cy="${y(v)}" r="4"><title>${esc(`${labels[i]}: ${v}${suffix}`)}</title></circle><text class="rp-axis" x="${x(i)}" y="${H - 8}" text-anchor="middle">${esc(labels[i])}</text>`; });
    return `<div class="rp-chart">${svg}</div>`;
  }

  /* Donut: slices of { label, value, tone } with a legend; centre text is the headline number */
  function donut(slices, { center = '', sub = '', aria = 'Donut chart' } = {}){
    const total = slices.reduce((s, x) => s + x.value, 0), R = 46, C = 2 * Math.PI * R;
    let offset = 0, arcs = '';
    if (total > 0) slices.filter(s => s.value > 0).forEach(s => {
      const len = s.value / total * C;
      arcs += `<circle class="rp-arc t-${s.tone}" cx="60" cy="60" r="${R}" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-offset}" transform="rotate(-90 60 60)"><title>${esc(`${s.label}: ${s.value}`)}</title></circle>`;
      offset += len;
    });
    return `<div class="rp-donut">
      <svg viewBox="0 0 120 120" role="img" aria-label="${esc(aria)}: ${esc(slices.map(s => `${s.label} ${s.value}`).join(', '))}"><circle class="rp-ring" cx="60" cy="60" r="${R}"/>${arcs}
        <text class="rp-center" x="60" y="${sub ? 60 : 65}" text-anchor="middle">${esc(center)}</text>${sub ? `<text class="rp-center-sub" x="60" y="76" text-anchor="middle">${esc(sub)}</text>` : ''}</svg>
      <ul class="rp-legend rp-legend-col">${slices.map(s => `<li><span class="rp-swatch t-${s.tone}" aria-hidden="true"></span><span>${esc(s.label)}</span><strong>${s.value}</strong></li>`).join('')}</ul></div>`;
  }

  /* Star distribution bars (5 down to 1) */
  function ratings(dist){
    const max = Math.max(1, ...dist.map(d => d.count));
    return `<ul class="rp-bars rp-ratings">${dist.map(d => `<li><span class="rp-bar-label">${d.rating} ★</span><span class="rp-bar-track" role="img" aria-label="${d.rating} stars: ${d.count}"><span class="rp-bar-fill t-amber" style="width:${d.count / max * 100}%"></span></span><span class="rp-bar-val">${d.count}</span></li>`).join('')}</ul>`;
  }

  return { hbars, columns, line, donut, ratings, TONES };
})();
