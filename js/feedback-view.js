/* Stage 8 – Feedback (UI).
   Route: feedback. Also provides FeedbackUI.meetingCard for completed meetings and the "Give feedback" form. */

const FeedbackUI = (() => {
  const esc = escapeHtml, icon = n => `<i data-lucide="${n}"></i>`;
  const role = () => state.user.roleKey;
  const nameOf = (f, which) => which === 'from' ? (f.fromRole === 'mentor' ? (getMentor(f.mentorId) || {}).name : (getMentee(f.menteeId) || {}).name) || 'Someone'
    : (f.fromRole === 'mentor' ? (getMentee(f.menteeId) || {}).name : (getMentor(f.mentorId) || {}).name) || 'Someone';
  const personOf = (f, which) => which === 'from' ? (f.fromRole === 'mentor' ? getMentor(f.mentorId) : getMentee(f.menteeId)) : (f.fromRole === 'mentor' ? getMentee(f.menteeId) : getMentor(f.mentorId));
  const stars = r => CommUI.stars(r);

  /* Re-draw whatever page is open (the form can be opened from the feedback page, a meeting or the dashboard) */
  function rerender(){
    if (!state.user) return;
    const y = window.scrollY;
    if (state.page === 'feedback'){ $('#content').innerHTML = FeedbackView.render('feedback'); refreshIcons(); FeedbackView.mount('feedback'); }
    else navigate(state.route, false);
    Chrome.refresh();
    window.scrollTo(0, y);
  }

  /* ---------- Star rating input ---------- */
  function starsInput(value){
    return `<div class="stars-input" id="fbStars" role="radiogroup" aria-label="Rating" data-value="${value || 0}">
      ${[1, 2, 3, 4, 5].map(i => `<button type="button" class="star-btn${i <= value ? ' on' : ''}" role="radio" aria-checked="${i === value}" aria-label="${i} star${i > 1 ? 's' : ''}, ${RATING_LABELS[i]}" data-star="${i}" tabindex="${(value ? i === value : i === 1) ? 0 : -1}">★</button>`).join('')}
      <span class="stars-label" id="fbStarLabel" aria-live="polite">${value ? RATING_LABELS[value] : 'Select a rating'}</span></div>`;
  }
  function bindStars(){
    const box = $('#fbStars'); if (!box) return;
    const set = v => {
      box.dataset.value = v;
      $$('.star-btn', box).forEach(b => { const i = Number(b.dataset.star); b.classList.toggle('on', i <= v); b.setAttribute('aria-checked', String(i === v)); b.tabIndex = i === v ? 0 : -1; });
      $('#fbStarLabel').textContent = RATING_LABELS[v] || 'Select a rating';
      const err = $('#fbRatingErr'); if (err) err.hidden = true;
    };
    box.addEventListener('click', e => { const b = e.target.closest('.star-btn'); if (b) set(Number(b.dataset.star)); });
    box.addEventListener('keydown', e => {
      const cur = Number(box.dataset.value) || 0, step = { ArrowRight:1, ArrowUp:1, ArrowLeft:-1, ArrowDown:-1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const next = Math.min(5, Math.max(1, (cur || (step > 0 ? 0 : 6)) + step)); set(next);
      const b = $(`.star-btn[data-star="${next}"]`, box); if (b) b.focus();
    });
    /* Hover preview */
    box.addEventListener('mouseover', e => { const b = e.target.closest('.star-btn'); if (!b) return; $$('.star-btn', box).forEach(x => x.classList.toggle('hover', Number(x.dataset.star) <= Number(b.dataset.star))); });
    box.addEventListener('mouseleave', () => $$('.star-btn', box).forEach(x => x.classList.remove('hover')));
  }

  const field = (id, label, control, extra = '') => `<div class="field ${extra}"><label for="${id}">${label}</label>${control}<p class="field-error" id="${id}Err" role="alert" hidden></p></div>`;
  const select = (id, options, value) => `<select id="${id}" class="input">${options.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;

  /* ---------- Give or edit feedback ---------- */
  function open({ meetingId = null, feedbackId = null } = {}){
    if (!state.user) return;
    const actor = currentActor();
    if (actor.role !== 'mentor' && actor.role !== 'mentee') return;
    const editing = feedbackId ? Feedback.get(feedbackId) : null;
    if (feedbackId && (!editing || !Feedback.isMine(editing, actor))) return Toast.show('Not allowed', 'You can only edit feedback that you wrote.', 'warning');
    const awaiting = Feedback.awaiting(actor), people = Feedback.recipientsFor(actor);
    let session = editing ? editing.type === 'session' : (!!meetingId || awaiting.length > 0);
    if (!editing && !awaiting.length) session = false;
    if (!editing && !awaiting.length && !people.length) return Toast.show('Nobody to review yet', actor.role === 'mentee' ? 'You can give feedback once you have an active mentor.' : 'You can give feedback once you have an active mentee.', 'info');
    if (meetingId && !editing && !awaiting.some(m => m.id === meetingId)){
      const mine = Feedback.mineForMeeting(meetingId, actor);
      if (mine) return open({ feedbackId:mine.id });
      return Toast.show('Not available', 'Session feedback is available for your completed meetings.', 'warning');
    }
    const meetingLabel = m => `${m.title} · ${GDate.short(m.date)} · with ${actor.role === 'mentor' ? (getMentee(m.menteeId) || {}).name : (getMentor(m.mentorId) || {}).name}`;
    const forWho = editing ? nameOf(editing, 'to') : null;
    const meeting = editing && editing.meetingId ? Meetings.get(editing.meetingId) : null;
    Modal.open({
      title:editing ? 'Edit feedback' : 'Give feedback', size:'lg',
      body:`<form id="fbForm" class="form-grid" novalidate>
        ${editing
          ? field('fbFor', 'About', `<div class="static-val" id="fbFor">${esc(forWho)}${meeting ? ` · ${esc(meeting.title)}, ${esc(GDate.short(meeting.date))}` : ' · General feedback'}</div>`, 'full')
          : `${field('fbType', 'Feedback type', select('fbType', [['session', 'Session feedback'], ['general', 'General feedback']].filter(([k]) => k === 'general' ? people.length : awaiting.length), session ? 'session' : 'general'), 'full')}
             <div class="field full" id="fbSessionWrap" ${session ? '' : 'hidden'}><label for="fbMeeting">Session</label>
               ${select('fbMeeting', awaiting.map(m => [m.id, meetingLabel(m)]), meetingId || (awaiting[0] && awaiting[0].id))}<p class="field-error" id="fbMeetingErr" role="alert" hidden></p></div>
             <div class="field full" id="fbPersonWrap" ${session ? 'hidden' : ''}><label for="fbPerson">${actor.role === 'mentor' ? 'Mentee' : 'Mentor'}</label>
               ${select('fbPerson', people.map(p => [actor.role === 'mentor' ? p.menteeId : p.mentorId, p.name]), people[0] && (actor.role === 'mentor' ? people[0].menteeId : people[0].mentorId))}<p class="field-error" id="fbPersonErr" role="alert" hidden></p></div>`}
        <div class="field full"><span class="label-like" id="fbRatingLabel">Rating</span>${starsInput(editing ? editing.rating : 0)}<p class="field-error" id="fbRatingErr" role="alert" hidden></p></div>
        ${field('fbComment', 'Comment', `<textarea id="fbComment" class="input textarea" maxlength="${FEEDBACK_COMMENT_MAX}" placeholder="${actor.role === 'mentor' ? 'What went well, and what could they focus on next?' : 'What was helpful, and what could be better?'}">${esc(editing ? editing.comment : '')}</textarea>
          <p class="muted small fb-count" id="fbCount" aria-live="off">0 / ${FEEDBACK_COMMENT_MAX}</p>`, 'full')}
        <p class="note-box full">${actor.role === 'mentor' ? 'Your mentee will see this feedback.' : 'Your mentor will see this feedback.'} You can edit or delete it later.</p>
      </form>`,
      actions:[{ label:'Cancel', variant:'secondary' }, { label:editing ? 'Save changes' : 'Submit feedback', variant:'primary', close:false, onClick:() => submit() }]
    });
    bindStars();
    const comment = $('#fbComment'), count = $('#fbCount');
    const updateCount = () => { count.textContent = `${comment.value.length} / ${FEEDBACK_COMMENT_MAX}`; };
    comment.addEventListener('input', updateCount); updateCount();
    const typeSel = $('#fbType');
    if (typeSel) typeSel.addEventListener('change', () => { const s = typeSel.value === 'session'; $('#fbSessionWrap').hidden = !s; $('#fbPersonWrap').hidden = s; });

    function showErr(id, msg){ const p = $(`#${id}`); if (p){ p.textContent = msg; p.hidden = false; } }
    function submit(){
      $$('#fbForm .field-error').forEach(p => { p.hidden = true; });
      const rating = Number($('#fbStars').dataset.value) || 0;
      if (!rating){ showErr('fbRatingErr', 'Choose a star rating.'); const b = $('.star-btn'); if (b) b.focus(); return; }
      const data = { rating, comment:comment.value };
      let res;
      if (editing) res = Feedback.update(editing.id, data);
      else if ($('#fbType').value === 'session') res = Feedback.create({ ...data, meetingId:$('#fbMeeting').value });
      else res = Feedback.create({ ...data, menteeId:actor.role === 'mentor' ? $('#fbPerson').value : undefined });
      if (!res.ok){
        if (res.field === 'comment'){ showErr('fbCommentErr', res.error); comment.classList.add('invalid'); comment.focus(); }
        else Toast.show('Couldn’t save', res.error, 'error');
        return;
      }
      Modal.close();
      Toast.show(editing ? 'Feedback updated' : 'Feedback submitted', editing ? 'Your changes were saved.' : `Thanks, ${nameOf(res.feedback, 'to')} will see your ${res.feedback.rating}-star feedback.`, 'success');
      rerender();
    }
  }

  function askDelete(id){
    const f = Feedback.get(id); if (!f) return;
    Modal.open({ title:'Delete this feedback?', body:`<p>Your ${f.rating}-star feedback for ${esc(nameOf(f, 'to'))} will be permanently removed for both of you.</p>`,
      actions:[{ label:'Cancel', variant:'secondary' }, { label:'Delete', variant:'danger', onClick:() => {
        const res = Feedback.remove(id);
        if (!res.ok) Toast.show('Couldn’t delete', res.error, 'error'); else Toast.show('Feedback deleted', 'It was removed.', 'success');
        rerender();
      } }] });
  }

  /* One feedback card (used on the page) */
  function card(f){
    const actor = currentActor(), mine = Feedback.isMine(f, actor), m = f.meetingId ? Meetings.get(f.meetingId) : null, other = personOf(f, mine ? 'to' : 'from');
    const link = m && canAccess(role(), 'meetings') && MeetingAccess.canView(m, actor);
    return `<article class="card fb-card" aria-label="Feedback ${mine ? 'to' : 'from'} ${esc(other ? other.name : '')}, ${f.rating} out of 5 stars">
      <div class="fb-top">
        ${MUI.avatar(other, 'avatar-sm')}
        <div class="grow"><strong>${mine ? 'To' : 'From'} ${esc(other ? other.name : 'Someone')}</strong><span class="muted small">${esc(MUI.date(f.createdAt))}${f.updatedAt !== f.createdAt ? ' · edited' : ''}</span></div>
        <div class="fb-rating">${stars(f.rating)}<span class="muted small">${esc(RATING_LABELS[f.rating])}</span></div>
      </div>
      <p class="fb-comment">${esc(f.comment)}</p>
      <div class="fb-foot">
        <span class="badge ${f.type === 'session' ? 'badge-indigo' : ''}">${esc(FEEDBACK_TYPES[f.type].label)}</span>
        ${m ? (link ? `<button type="button" class="link-btn small" data-go="meetings/${m.id}">${esc(m.title)} · ${esc(GDate.short(m.date))}</button>` : `<span class="muted small">${esc(m.title)} · ${esc(GDate.short(m.date))}</span>`) : ''}
        <span class="spacer"></span>
        ${mine ? `<button type="button" class="icon-btn sm" data-fbp="edit" data-id="${f.id}" aria-label="Edit feedback">${icon('pencil')}</button>
          <button type="button" class="icon-btn sm danger" data-fbp="delete" data-id="${f.id}" aria-label="Delete feedback">${icon('trash-2')}</button>` : ''}
      </div></article>`;
  }

  /* Feedback card shown on a completed meeting's page */
  function meetingCard(m){
    const actor = currentActor();
    if (m.status !== 'completed' || !MeetingAccess.isParticipant(m, actor)) return '';
    const list = Feedback.forMeeting(m.id).filter(f => Feedback.canView(f, actor)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const mine = Feedback.mineForMeeting(m.id, actor);
    const canGive = !mine && Feedback.awaiting(actor).some(x => x.id === m.id);
    return `<section class="card"><div class="card-header"><h3>Session feedback</h3>
        ${canGive ? `<button type="button" class="btn btn-primary btn-sm" data-fb-open data-meeting="${m.id}">${icon('star')}Give feedback</button>` : ''}</div>
      ${list.length ? `<div class="stack-sm">${list.map(f => { const own = Feedback.isMine(f, actor); return `<div class="fb-mini">
          <div class="fb-top"><div class="grow"><strong>${own ? 'Your feedback' : `${esc(nameOf(f, 'from'))}’s feedback`}</strong><span class="muted small">${esc(MUI.date(f.createdAt))}</span></div>${stars(f.rating)}</div>
          <p class="fb-comment">${esc(f.comment)}</p>
          ${own ? `<div class="row"><button type="button" class="btn btn-ghost btn-sm" data-fb-edit data-id="${f.id}">${icon('pencil')}Edit</button></div>` : ''}</div>`; }).join('')}</div>`
        : `<p class="muted">${canGive ? 'How did this session go? Your feedback helps the other person improve.' : 'No feedback has been shared for this session yet.'}</p>`}
    </section>`;
  }

  /* Feedback buttons anywhere in the app (dashboard, meeting page) */
  document.addEventListener('click', e => {
    if (!state.user) return;
    const o = e.target.closest('[data-fb-open]'), ed = e.target.closest('[data-fb-edit]');
    if (o) open({ meetingId:o.dataset.meeting || null });
    if (ed) open({ feedbackId:ed.dataset.id });
  });

  return { open, askDelete, card, meetingCard, stars, nameOf, personOf, rerender };
})();

/* ---------- Page ---------- */
const FeedbackView = (() => {
  const esc = escapeHtml, icon = n => `<i data-lucide="${n}"></i>`;
  const role = () => state.user.roleKey;
  const ff = { q:'', show:'all', rating:'all', type:'all' };   // filters, kept for the session

  function page(){
    const meta = pageMeta(role(), 'feedback');
    return `<div data-fb-root>
      <div class="page-head"><div><h1>Feedback</h1><p>${esc(meta.sub)}</p></div>
        <div class="row"><button type="button" class="btn btn-primary" data-fbp="new">${icon('star')}Give feedback</button></div></div>
      <div class="grid grid-4" id="fbStats"></div>
      <div id="fbAwaiting"></div>
      <div class="section">
        <div class="gv-filters">
          <div class="input-wrap dir-search">${icon('search')}<input id="fbQ" class="input" type="search" autocomplete="off" aria-label="Search feedback" placeholder="Search feedback"></div>
          <select id="fbRating" class="input" aria-label="Filter by rating"><option value="all">All ratings</option>${[5, 4, 3, 2, 1].map(n => `<option value="${n}">${n} star${n > 1 ? 's' : ''}</option>`).join('')}</select>
          <select id="fbTypeF" class="input" aria-label="Filter by type"><option value="all">All types</option>${Object.entries(FEEDBACK_TYPES).map(([k, t]) => `<option value="${k}">${t.label}</option>`).join('')}</select>
        </div>
        <div class="seg" id="fbSeg" role="group" aria-label="Show feedback"></div>
        <p class="muted small req-summary" id="fbSummary" aria-live="polite"></p>
        <div id="fbList"></div>
      </div></div>`;
  }

  function render(){
    const root = $('[data-fb-root]'); if (!root) return;
    const actor = currentActor(), all = Feedback.visible(actor), got = all.filter(f => Feedback.isAboutMe(f, actor)), gave = all.filter(f => Feedback.isMine(f, actor));
    const awaiting = Feedback.awaiting(actor), avg = Feedback.average(got);
    const stat = (label, value, sub, ic, tone = '') => `<div class="card stat"><span class="stat-top"><span>${label}</span><span class="stat-icon ${tone}">${icon(ic)}</span></span><span class="stat-value">${value}</span><span class="stat-sub">${esc(sub)}</span></div>`;
    $('#fbStats', root).innerHTML =
      stat('Average rating', got.length ? `${avg}<small class="stat-unit"> / 5</small>` : '–', got.length ? `${MUI.plural(got.length, 'review')} received` : 'No feedback received yet', 'star', 'tone-amber') +
      stat('Received', got.length, got.length ? 'From your ' + (role() === 'mentor' ? 'mentees' : 'mentor') : 'Nothing yet', 'inbox') +
      stat('Given', gave.length, gave.length ? 'Written by you' : 'Share your thoughts', 'send', 'tone-indigo') +
      stat('Awaiting', awaiting.length, awaiting.length ? 'Sessions to review' : 'All reviewed', 'message-square-heart', awaiting.length ? 'tone-amber' : 'tone-green');

    $('#fbAwaiting', root).innerHTML = awaiting.length ? `<section class="card fb-await"><div class="card-header"><h3>Awaiting your feedback <span class="badge badge-amber">${awaiting.length}</span></h3></div>
      <div class="list">${awaiting.slice(0, 4).map(m => `<div class="list-item">
        <span class="stat-icon tone-green">${icon('check')}</span>
        <div class="grow"><strong>${esc(m.title)}</strong><span class="muted small">${esc(GDate.fmt(m.date))} · with ${esc(role() === 'mentor' ? (getMentee(m.menteeId) || {}).name : (getMentor(m.mentorId) || {}).name)}</span></div>
        <button type="button" class="btn btn-secondary btn-sm" data-fbp="session" data-meeting="${m.id}">Give feedback</button></div>`).join('')}</div>
      ${awaiting.length > 4 ? `<p class="muted small" style="margin-top:var(--sp-3)">And ${awaiting.length - 4} more completed sessions.</p>` : ''}</section>` : '';

    const q = ff.q.trim().toLowerCase();
    const base = all.filter(f => (ff.rating === 'all' || f.rating === Number(ff.rating)) && (ff.type === 'all' || f.type === ff.type)
      && (!q || q.split(/\s+/).every(w => `${f.comment} ${FeedbackUI.nameOf(f, 'from')} ${FeedbackUI.nameOf(f, 'to')} ${(f.meetingId && (Meetings.get(f.meetingId) || {}).title) || ''}`.toLowerCase().includes(w))));
    const chips = [['all', 'History', base.length], ['received', 'Received', base.filter(f => Feedback.isAboutMe(f, actor)).length], ['given', 'Given', base.filter(f => Feedback.isMine(f, actor)).length]];
    $('#fbSeg', root).innerHTML = chips.map(([k, l, c]) => `<button type="button" class="seg-btn" data-fbp="seg" data-val="${k}" aria-pressed="${ff.show === k}">${l}<span class="seg-count">${c}</span></button>`).join('');
    const list = base.filter(f => ff.show === 'all' || (ff.show === 'received' ? Feedback.isAboutMe(f, actor) : Feedback.isMine(f, actor)));
    $('#fbSummary', root).textContent = all.length ? `Showing ${list.length} of ${MUI.plural(all.length, 'feedback entry', )}`.replace('entrys', 'entries') : '';
    $('#fbList', root).innerHTML = !all.length ? MUI.empty('star', 'No feedback yet', 'Rate a completed session or share general feedback to start your history.', `<button type="button" class="btn btn-primary" data-fbp="new">${icon('star')}Give feedback</button>`)
      : !list.length ? MUI.empty('search-x', 'No feedback matches', 'Try a different search or clear the filters.', `<button type="button" class="btn btn-secondary" data-fbp="clear">${icon('x')}Clear filters</button>`)
      : `<div class="stack-sm">${list.map(FeedbackUI.card).join('')}</div>`;
    refreshIcons();
  }

  function onClick(e){
    const el = e.target.closest('[data-fbp]'); if (!el) return;
    switch (el.dataset.fbp){
      case 'new': return FeedbackUI.open();
      case 'session': return FeedbackUI.open({ meetingId:el.dataset.meeting });
      case 'edit': return FeedbackUI.open({ feedbackId:el.dataset.id });
      case 'delete': return FeedbackUI.askDelete(el.dataset.id);
      case 'seg': ff.show = el.dataset.val; return render();
      case 'clear': Object.assign(ff, { q:'', show:'all', rating:'all', type:'all' }); syncControls(); return render();
    }
  }
  function syncControls(){ $('#fbQ').value = ff.q; $('#fbRating').value = ff.rating; $('#fbTypeF').value = ff.type; }
  function mount(){
    const root = $('[data-fb-root]'); if (!root) return;
    root.addEventListener('click', onClick);
    syncControls();
    let timer; const q = $('#fbQ');
    q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { ff.q = q.value.slice(0, 80); render(); }, 150); });
    $('#fbRating').addEventListener('change', e => { ff.rating = e.target.value; render(); });
    $('#fbTypeF').addEventListener('change', e => { ff.type = e.target.value; render(); });
    render();
  }

  const api = { handles:id => id === 'feedback', subs:() => false, render:() => page(), mount, liveRefresh(){ if (state.page === 'feedback') render(); } };
  PageViews.register(['feedback'], api);
  return api;
})();
