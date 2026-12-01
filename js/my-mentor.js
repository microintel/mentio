/* Stage 4 – My Mentor (mentee): assigned mentor, mentorship status, meetings and progress overview. */
const MyMentorView = (() => {
  const esc = escapeHtml;
  const fact = (k, v) => `<div class="fact"><dt>${k}</dt><dd>${v}</dd></div>`;

  function emptyView(a){
    const pending = MentorRequests.forMentee(a.menteeId).filter(r => r.status === 'pending');
    const ended = Mentorships.forMentee(a.menteeId).filter(m => m.status === 'ended').sort((x, y) => new Date(y.endedAt) - new Date(x.endedAt))[0];
    return `
      ${MUI.empty('user-check', 'No mentor assigned yet',
        pending.length ? `You have ${MUI.plural(pending.length, 'pending request')}. Your mentor will appear here once a request is accepted.`
                       : 'Browse mentors and send a request. Your mentor’s profile, meetings and progress will appear here.',
        `<button type="button" class="btn btn-primary" data-go="find-mentor"><i data-lucide="search"></i>Find a mentor</button>
         <button type="button" class="btn btn-secondary" data-go="requests"><i data-lucide="inbox"></i>View my requests</button>`)}
      ${pending.length ? `<div class="card section"><div class="card-header"><h3>Pending requests <span class="badge badge-amber">${pending.length}</span></h3></div>
        <div class="list">${pending.map(r => { const m = getMentor(r.mentorId);
          return `<div class="list-item">${MUI.avatar(m, 'avatar-sm')}<div class="grow"><strong>${esc(r.mentorName)}</strong><span class="muted small">${esc(r.topic)} · Sent ${MentorshipStats.ago(r.createdAt)}</span></div>${MUI.reqBadge('pending')}</div>`; }).join('')}</div></div>` : ''}
      ${ended ? `<p class="muted small prev-note">Your previous mentorship with ${esc((getMentor(ended.mentorId) || {}).name || 'your mentor')} ended on ${MUI.date(ended.endedAt)}.</p>` : ''}`;
  }

  function render(pageId){
    const a = currentActor(), item = navItemsFor(state.user.roleKey).find(n => n.id === pageId), meta = pageMeta(state.user.roleKey, pageId);
    const head = `<div class="page-head"><div><h1>${item.label}</h1><p>${meta.sub}</p></div></div>`;
    const ms = Mentorships.activeForMentee(a.menteeId), mentor = ms && getMentor(ms.mentorId);
    if (!ms || !mentor) return head + emptyView(a);

    const mentee = getMentee(a.menteeId), prog = MenteeProgress.of(mentee), c = mentor.contact;
    const upcoming = Mentorships.upcoming(ms), past = Mentorships.past(ms), next = upcoming[0];
    const topGoals = prog.activeGoals.slice(0, 3);

    return `${head}
    <div data-mm-root>
      <section class="card mentor-hero">
        ${MUI.avatar(mentor, 'avatar-xl')}
        <div class="mentor-hero-main">
          <h2 class="hero-name">${esc(mentor.name)}</h2>
          <p class="muted">${esc(mentor.title)} · ${esc(mentor.department)}</p>
          <div class="chips" style="margin-top:var(--sp-3)">${MUI.msBadge(ms.status)}
            <span class="badge">${MUI.plural(mentor.experience, 'year')} experience</span>
            <span class="badge">Mentoring you for ${MUI.duration(ms.startedAt)}</span></div>
        </div>
        <div class="mentor-hero-actions">
          <button type="button" class="btn btn-secondary" data-go="find-mentor/${mentor.id}"><i data-lucide="user-round"></i>Full profile</button>
          <a class="btn btn-primary" href="mailto:${esc(c.email)}"><i data-lucide="mail"></i>Email mentor</a>
        </div>
      </section>

      <div class="profile-layout">
        <div class="stack">
          <section class="card"><h3>Next meeting</h3>
            ${next ? `<div class="stack-sm">${upcoming.slice(0, 2).map(mt => MUI.meetingCard(mt, `with ${mentor.name}`)).join('')}</div>`
                   : '<p class="muted">No meetings are scheduled yet. Agree a time with your mentor, who is usually available ' + esc(mentor.availabilityNote) + '.</p>'}
            <dl class="fact-list" style="margin-top:var(--sp-4)">
              ${fact('Usual availability', esc(mentor.availabilityNote))}
              ${fact('Session format', esc(c.format))}
              ${fact('Time zone', esc(c.timezone))}
            </dl>
          </section>
          <section class="card"><h3>Meeting history</h3>
            ${past.length ? MUI.meetingHistory(past) : '<p class="muted">No meetings have taken place yet.</p>'}
          </section>
          <section class="card"><h3>About ${esc(mentor.name.split(' ')[0])}</h3><p class="profile-text">${esc(mentor.bio)}</p>
            <h4 class="sub-h">Mentoring approach</h4><p class="profile-text">${esc(mentor.approach)}</p>
            <h4 class="sub-h">Expertise</h4><div class="chips">${mentor.expertise.map(x => `<span class="badge badge-indigo">${esc(x)}</span>`).join('')}</div>
            <h4 class="sub-h">Skills</h4><div class="chips">${mentor.skills.map(x => `<span class="badge">${esc(x)}</span>`).join('')}</div>
          </section>
        </div>

        <div class="stack">
          <section class="card"><h3>Mentorship status</h3>
            <dl class="fact-list">
              ${fact('Status', MUI.msBadge(ms.status))}
              ${fact('Started', MUI.date(ms.startedAt))}
              ${fact('Duration', MUI.duration(ms.startedAt))}
              ${fact('Matched through', ms.source === 'admin' ? 'Admin assignment' : 'Your request')}
              ${fact('Sessions held', past.length)}
              ${fact('Upcoming sessions', upcoming.length)}
            </dl>
          </section>
          <section class="card"><div class="card-header"><h3>Progress overview</h3><button type="button" class="btn btn-ghost btn-sm" data-go="progress">Details</button></div>
            <div class="progress-row">
              <div class="progress-meta"><span>Overall progress</span><strong>${prog.overall}%</strong></div>
              ${MUI.progress(prog.overall)}
            </div>
            <div class="kv">
              <div><strong>${prog.activeGoals.length}</strong><span class="muted small">Active goals</span></div>
              <div><strong>${prog.doneGoals.length}</strong><span class="muted small">Completed</span></div>
              <div><strong>${prog.openTasks.length}</strong><span class="muted small">Open tasks</span></div>
            </div>
            ${topGoals.length ? `<div class="stack" style="margin-top:var(--sp-4)">${topGoals.map(g => GoalUI.compactGoal(g, `goals/${g.id}`)).join('')}</div>` : ''}
          </section>
          <section class="card"><h3>Contact</h3>
            <ul class="contact-list">
              <li><i data-lucide="mail"></i><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></li>
              <li><i data-lucide="phone"></i><span>${esc(c.phone)}</span></li>
              <li><i data-lucide="map-pin"></i><span>${esc(c.location)}</span></li>
            </ul>
            <p class="muted small" style="margin-top:var(--sp-3)">Demo contact details (mock data).</p>
          </section>
        </div>
      </div>
    </div>`;
  }

  const api = { handles:id => id === 'my-mentor', subs:() => false, render, mount(){}, titleFor:() => '' };
  PageViews.register(['my-mentor'], api);
  return api;
})();
