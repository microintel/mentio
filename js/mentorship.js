/* Stage 4 – Mentorship data layer: requests, mentorships, rules, permissions and shared UI helpers.
   Everything is persisted in IndexedDB through Store (frontend-only demo; not real security). */

const REQUEST_STATUS = {
  pending:  { label:'Pending',   tone:'amber' },
  accepted: { label:'Accepted',  tone:'green' },
  rejected: { label:'Rejected',  tone:'red' },
  cancelled:{ label:'Cancelled', tone:'' }
};
const MENTORSHIP_STATUS = {
  active:{ label:'Active', tone:'green' },
  ended: { label:'Ended',  tone:'' }
};

const getMentor = id => MENTORS.find(m => m.id === id) || null;
const getMentee = id => MENTEES.find(m => m.id === id) || null;
const menteeIdByEmail = email => (MENTEES.find(m => m.email === String(email || '').toLowerCase()) || {}).id || null;
const initialsOf = name => String(name || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();

/* Who is acting right now (derived from the demo role) */
function currentActor(){
  const u = state.user;
  if (!u) return { role:null, menteeId:null, mentorId:null, name:'', email:'' };
  return {
    role:u.roleKey, name:u.name, email:u.email,
    menteeId:u.roleKey === 'mentee' ? MENTEE_USER_ID : null,
    mentorId:u.roleKey === 'mentor' ? MENTOR_USER_ID : null
  };
}
const fail = error => ({ ok:false, error });

/* ---------- Persistence ---------- */
const MentorshipDB = {
  KEYS:{ requests:'mentorly.mentorRequests', mentorships:'mentorly.mentorships', seed:'mentorly.mentorshipSeed' },
  VERSION:'stage4-v2',
  _mem:{ requests:[], mentorships:[] },   // fallback if stored data is missing or corrupt
  isDataKey(k){ return k === this.KEYS.requests || k === this.KEYS.mentorships || k === this.KEYS.seed; },
  read(name){
    const v = Store.get(this.KEYS[name]);
    return Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : this._mem[name];
  },
  write(name, list){ this._mem[name] = list; Store.set(this.KEYS[name], list); },
  init(){
    if (Store.get(this.KEYS.seed) === this.VERSION) return;
    this.seed(true);
  },
  reset(){ this.seed(false); },

  /* Builds demo data. When keepExisting is true, requests saved by Stage 3 are migrated, not lost. */
  seed(keepExisting){
    const ago = d => new Date(Date.now() - d * 864e5).toISOString();
    const requests = [], mentorships = [];
    let n = 0;
    const rid = () => `req_seed_${++n}`;
    const meetingsFor = (menteeId, mentee, mentor) => {
      const past = (SEED_MEETINGS[menteeId] || []).map(([dayOffset, title, time, duration, type, notes], i) =>
        ({ id:`mt_${menteeId}_p${i}`, title, dayOffset, time, duration, type, notes }));
      const upcoming = DASH_SESSIONS.filter(s => s.mentee === mentee.name && s.mentor === mentor.name).map(s =>
        ({ id:`mt_${menteeId}_u${s.id}`, title:s.title, dayOffset:s.dayOffset, time:s.time, duration:s.duration, type:s.type, notes:'' }));
      return [...past, ...upcoming];
    };
    const base = (menteeId, mentorId, topic, message, format = 'Video call') => {
      const mentee = getMentee(menteeId), mentor = getMentor(mentorId);
      return { menteeId, mentorId, menteeName:mentee.name, menteeEmail:mentee.email, mentorName:mentor.name, topic, message, format };
    };
    SEED_MENTORSHIPS.forEach(([menteeId, mentorId, started, topic, message]) => {
      const id = rid(), mentee = getMentee(menteeId), mentor = getMentor(mentorId);
      requests.push({ id, ...base(menteeId, mentorId, topic, message), status:'accepted', createdAt:ago(started + 1), updatedAt:ago(started), decidedAt:ago(started), decidedBy:'mentor', decisionNote:'' });
      mentorships.push({ id:`ms_seed_${menteeId}`, menteeId, mentorId, status:'active', source:'request', requestId:id, startedAt:ago(started), endedAt:null, endedBy:null, endReason:'', meetings:meetingsFor(menteeId, mentee, mentor) });
    });
    SEED_ENDED.forEach(([menteeId, mentorId, started, ended, topic, message, reason]) => {
      const id = rid(), mentee = getMentee(menteeId), mentor = getMentor(mentorId);
      requests.push({ id, ...base(menteeId, mentorId, topic, message), status:'accepted', createdAt:ago(started + 1), updatedAt:ago(started), decidedAt:ago(started), decidedBy:'mentor', decisionNote:'' });
      mentorships.push({ id:`ms_seed_${menteeId}`, menteeId, mentorId, status:'ended', source:'request', requestId:id, startedAt:ago(started), endedAt:ago(ended), endedBy:'admin', endReason:reason, meetings:meetingsFor(menteeId, mentee, mentor) });
    });
    SEED_REQUESTS.forEach(r => {
      const decided = r.decidedDaysAgo != null ? ago(r.decidedDaysAgo) : null;
      requests.push({ id:rid(), ...base(r.menteeId, r.mentorId, r.topic, r.message, r.format), status:r.status, createdAt:ago(r.daysAgo), updatedAt:decided || ago(r.daysAgo),
        decidedAt:decided, decidedBy:r.decidedBy || null, decisionNote:r.note || '' });
    });

    /* Migrate requests created in Stage 3 (older shape) */
    if (keepExisting){
      (Store.get(this.KEYS.requests) || []).forEach(old => {
        if (!old || typeof old !== 'object' || !getMentor(old.mentorId) || typeof old.id !== 'string' || /^req_seed_/.test(old.id)) return;
        const menteeId = old.menteeId || menteeIdByEmail(old.menteeEmail) || MENTEE_USER_ID, mentee = getMentee(menteeId);
        const matched = mentorships.some(m => m.menteeId === menteeId && m.status === 'active');
        const status = REQUEST_STATUS[old.status] ? old.status : 'pending';
        const stale = status === 'pending' && matched;
        requests.push({ ...base(menteeId, old.mentorId, old.topic || 'Something else', old.message || '', old.format || 'Video call'),
          id:old.id, status:stale ? 'cancelled' : status, createdAt:old.createdAt || new Date().toISOString(),
          updatedAt:stale ? new Date().toISOString() : (old.updatedAt || old.createdAt || new Date().toISOString()),
          decidedAt:stale ? new Date().toISOString() : (old.decidedAt || null), decidedBy:stale ? 'system' : (old.decidedBy || null),
          decisionNote:stale ? 'Closed automatically because you already have a mentor.' : (old.decisionNote || '') });
      });
    }
    this._mem = { requests, mentorships };
    Store.set(this.KEYS.requests, requests);
    Store.set(this.KEYS.mentorships, mentorships);
    Store.set(this.KEYS.seed, this.VERSION);
  }
};

const uid = prefix => `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const stamp = () => new Date().toISOString();

/* ---------- Mentorship relationships ---------- */
const Mentorships = {
  all(){ return MentorshipDB.read('mentorships'); },
  get(id){ return this.all().find(m => m.id === id) || null; },
  activeForMentee(menteeId){ return this.all().find(m => m.menteeId === menteeId && m.status === 'active') || null; },
  forMentee(menteeId){ return this.all().filter(m => m.menteeId === menteeId); },
  forMentor(mentorId, activeOnly = true){ return this.all().filter(m => m.mentorId === mentorId && (!activeOnly || m.status === 'active')); },
  activeCount(){ return this.all().filter(m => m.status === 'active').length; },
  unmatchedMentees(){ return MENTEES.filter(m => !this.activeForMentee(m.id)); },

  /* Meetings sorted by date; ended mentorships have no upcoming meetings */
  meetings(ms){ return (ms.meetings || []).slice().sort((a, b) => a.dayOffset - b.dayOffset || a.time.localeCompare(b.time)); },
  upcoming(ms){ return ms.status === 'active' ? this.meetings(ms).filter(m => m.dayOffset >= 0) : []; },
  past(ms){ return this.meetings(ms).filter(m => m.dayOffset < 0 || ms.status !== 'active').reverse(); },

  /* Internal: the only place an active mentorship is created, so the one-active-mentor rule can't be bypassed */
  _start(menteeId, mentorId, source, requestId){
    const mentee = getMentee(menteeId), mentor = getMentor(mentorId);
    if (!mentee || !mentor) return fail('That mentor or mentee no longer exists.');
    const current = this.activeForMentee(menteeId);
    if (current) return fail(`${mentee.name} already has an active mentor (${(getMentor(current.mentorId) || {}).name || 'unknown'}). Remove that mentorship first.`);
    const ms = { id:uid('ms'), menteeId, mentorId, status:'active', source, requestId:requestId || null, startedAt:stamp(), endedAt:null, endedBy:null, endReason:'', meetings:[] };
    MentorshipDB.write('mentorships', this.all().concat(ms));
    return { ok:true, mentorship:ms };
  },

  /* Admin only: assign a mentor manually */
  assign({ menteeId, mentorId }, actor = currentActor()){
    if (actor.role !== 'admin') return fail('Only administrators can assign mentors.');
    const mentor = getMentor(mentorId);
    if (!getMentee(menteeId)) return fail('Choose a mentee.');
    if (!mentor) return fail('Choose a mentor.');
    if (mentor.availability === 'unavailable') return fail(`${mentor.name} isn’t accepting new mentees.`);
    const res = this._start(menteeId, mentorId, 'admin', null);
    if (!res.ok) return res;
    MentorRequests._resolveOnMatch(menteeId, mentorId, null, 'Assigned by an administrator.', 'admin');
    return res;
  },

  /* Admin only: end a relationship (kept in history) */
  remove(id, reason, actor = currentActor()){
    if (actor.role !== 'admin') return fail('Only administrators can remove a mentorship.');
    const list = this.all(), ms = list.find(m => m.id === id);
    if (!ms) return fail('This mentorship no longer exists.');
    if (ms.status !== 'active') return fail('This mentorship has already ended.');
    Object.assign(ms, { status:'ended', endedAt:stamp(), endedBy:'admin', endReason:String(reason || '').trim() });
    MentorshipDB.write('mentorships', list);
    return { ok:true, mentorship:ms };
  }
};

/* ---------- Mentor requests ---------- */
const MentorRequests = {
  all(){ return MentorshipDB.read('requests'); },
  get(id){ return this.all().find(r => r.id === id) || null; },
  forMentee(menteeId){ return this.all().filter(r => r.menteeId === menteeId); },
  forMentor(mentorId){ return this.all().filter(r => r.mentorId === mentorId); },
  pending(){ return this.all().filter(r => r.status === 'pending'); },
  /* Stage 3 API kept for the directory */
  pendingFor(mentorId, email){
    const menteeId = menteeIdByEmail(email);
    return this.all().find(r => r.mentorId === mentorId && r.menteeId === menteeId && r.status === 'pending') || null;
  },

  /* Can this mentee request this mentor? Returns { ok } or { ok:false, code, reason } */
  check(menteeId, mentorId){
    const mentee = getMentee(menteeId), mentor = getMentor(mentorId);
    if (!mentee || !mentor) return { ok:false, code:'unknown', reason:'That mentor or mentee no longer exists.' };
    const active = Mentorships.activeForMentee(menteeId);
    if (active) return active.mentorId === mentorId
      ? { ok:false, code:'current', reason:`${mentor.name} is already your mentor.` }
      : { ok:false, code:'has-mentor', reason:'You already have an active mentor.' };
    if (mentor.availability === 'unavailable') return { ok:false, code:'unavailable', reason:`${mentor.name} isn’t accepting new mentees right now.` };
    if (this.all().some(r => r.menteeId === menteeId && r.mentorId === mentorId && r.status === 'pending'))
      return { ok:false, code:'pending', reason:`You already have a pending request with ${mentor.name}.` };
    return { ok:true };
  },

  create({ mentorId, menteeId, topic, message, format }, actor = currentActor()){
    if (actor.role !== 'mentee' || actor.menteeId !== menteeId) return fail('Only mentees can send mentor requests.');
    const chk = this.check(menteeId, mentorId);
    if (!chk.ok) return fail(chk.reason);
    const mentee = getMentee(menteeId), mentor = getMentor(mentorId), t = stamp();
    const rec = { id:uid('req'), mentorId, mentorName:mentor.name, menteeId, menteeName:mentee.name, menteeEmail:mentee.email,
      topic, message, format, status:'pending', createdAt:t, updatedAt:t, decidedAt:null, decidedBy:null, decisionNote:'' };
    MentorshipDB.write('requests', this.all().concat(rec));
    return { ok:true, request:rec };
  },

  _patch(id, fields){
    const list = this.all(), r = list.find(x => x.id === id);
    if (r){ Object.assign(r, fields, { updatedAt:stamp() }); MentorshipDB.write('requests', list); }
    return r;
  },
  /* After a mentee is matched, resolve their other pending requests */
  _resolveOnMatch(menteeId, mentorId, exceptId, note, by){
    const t = stamp(), list = this.all();
    list.forEach(r => {
      if (r.menteeId !== menteeId || r.status !== 'pending' || r.id === exceptId) return;
      const same = by === 'admin' && r.mentorId === mentorId;
      Object.assign(r, { status:same ? 'accepted' : 'cancelled', decidedAt:t, updatedAt:t, decidedBy:same ? 'admin' : 'system',
        decisionNote:same ? note : 'Closed automatically because the mentee was matched with a mentor.' });
    });
    MentorshipDB.write('requests', list);
  },
  _mine(r, actor, who){
    if (who === 'mentor') return actor.role === 'mentor' && actor.mentorId === r.mentorId;
    return actor.role === 'mentee' && actor.menteeId === r.menteeId;
  },

  accept(id, actor = currentActor()){
    const r = this.get(id);
    if (!r) return fail('This request no longer exists.');
    if (!this._mine(r, actor, 'mentor')) return fail('Only the mentor who received this request can accept it.');
    if (r.status !== 'pending') return fail(`This request is already ${r.status}.`);
    const res = Mentorships._start(r.menteeId, r.mentorId, 'request', r.id);
    if (!res.ok) return res;
    this._patch(id, { status:'accepted', decidedAt:stamp(), decidedBy:'mentor' });
    this._resolveOnMatch(r.menteeId, r.mentorId, id, '', 'mentor');
    return res;
  },
  reject(id, note, actor = currentActor()){
    const r = this.get(id);
    if (!r) return fail('This request no longer exists.');
    if (!this._mine(r, actor, 'mentor')) return fail('Only the mentor who received this request can reject it.');
    if (r.status !== 'pending') return fail(`This request is already ${r.status}.`);
    this._patch(id, { status:'rejected', decidedAt:stamp(), decidedBy:'mentor', decisionNote:String(note || '').trim() });
    return { ok:true };
  },
  cancel(id, actor = currentActor()){
    const r = this.get(id);
    if (!r) return fail('This request no longer exists.');
    if (!this._mine(r, actor, 'mentee')) return fail('You can only cancel your own requests.');
    if (r.status !== 'pending') return fail(`This request is already ${r.status}.`);
    this._patch(id, { status:'cancelled', decidedAt:stamp(), decidedBy:'mentee' });
    return { ok:true };
  }
};

/* ---------- Progress summary (read-only; goals & tasks arrive in a later stage) ---------- */
const MenteeProgress = {
  of(mentee){
    const goals = (mentee && mentee.goals) || [], tasks = (mentee && mentee.tasks) || [];
    return {
      overall:mentee ? mentee.progress : 0,
      status:mentee ? mentee.status : 'New', tone:mentee ? mentee.tone : 'indigo',
      goals, tasks,
      activeGoals:goals.filter(g => g.status === 'active'),
      doneGoals:goals.filter(g => g.status === 'completed'),
      openTasks:tasks.slice().sort((a, b) => a.dueOffset - b.dueOffset)
    };
  }
};

/* ---------- Counts and recent activity (feed the nav badge and dashboards) ---------- */
const MentorshipStats = {
  navCount(roleKey, pageId){
    if (pageId !== 'requests') return 0;
    if (roleKey === 'mentor') return MentorRequests.forMentor(MENTOR_USER_ID).filter(r => r.status === 'pending').length;
    if (roleKey === 'mentee') return MentorRequests.forMentee(MENTEE_USER_ID).filter(r => r.status === 'pending').length;
    return 0;
  },
  ago(iso){
    const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 6e4));
    if (mins < 2) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const h = Math.round(mins / 60);
    if (h < 24) return `${h}h ago`;
    const d = Math.floor(h / 24);
    return d === 1 ? 'Yesterday' : `${d}d ago`;
  },
  /* Newest events involving the actor, shaped like the Stage 2 activity items */
  recent(actor, limit = 4){
    const ev = [], role = actor.role;
    const mineR = r => role === 'admin' || (role === 'mentor' && r.mentorId === actor.mentorId) || (role === 'mentee' && r.menteeId === actor.menteeId);
    MentorRequests.all().filter(mineR).forEach(r => {
      const mentee = getMentee(r.menteeId), mentor = getMentor(r.mentorId);
      const mI = (mentee && mentee.initials) || initialsOf(r.menteeName), tI = (mentor && mentor.initials) || initialsOf(r.mentorName);
      const item = (at, initials, title, tone) => ev.push({ at, initials, title, meta:`${r.topic} · ${this.ago(at)}`, badge:'Request', tone });
      const you = { mentor:role === 'mentor', mentee:role === 'mentee' };
      item(r.createdAt, you.mentee ? tI : mI,
        you.mentor ? `${r.menteeName} requested you as a mentor` : you.mentee ? `You requested ${r.mentorName}` : `${r.menteeName} requested ${r.mentorName}`, 'amber');
      if (r.status === 'accepted' && r.decidedAt)
        item(r.decidedAt, you.mentee ? tI : mI,
          you.mentor ? `You accepted ${r.menteeName}` : you.mentee ? `${r.mentorName} accepted your request` : `${r.mentorName} accepted ${r.menteeName}`, 'green');
      if (r.status === 'rejected' && r.decidedAt)
        item(r.decidedAt, you.mentee ? tI : mI,
          you.mentor ? `You declined ${r.menteeName}` : you.mentee ? `${r.mentorName} declined your request` : `${r.mentorName} declined ${r.menteeName}`, 'red');
      if (r.status === 'cancelled' && r.decidedAt && r.decidedBy !== 'system')
        item(r.decidedAt, you.mentee ? tI : mI,
          you.mentor ? `${r.menteeName} cancelled their request` : you.mentee ? `You cancelled your request to ${r.mentorName}` : `${r.menteeName} cancelled a request to ${r.mentorName}`, '');
    });
    Mentorships.all().forEach(m => {
      const mentee = getMentee(m.menteeId), mentor = getMentor(m.mentorId);
      if (!mentee || !mentor) return;
      const mine = role === 'admin' || (role === 'mentor' && m.mentorId === actor.mentorId) || (role === 'mentee' && m.menteeId === actor.menteeId);
      if (!mine) return;
      const meta = at => `${mentee.name} & ${mentor.name} · ${this.ago(at)}`;
      if (m.source === 'admin') ev.push({ at:m.startedAt, initials:mentee.initials, badge:'Mentorship', tone:'indigo', meta:meta(m.startedAt),
        title:role === 'mentee' ? `${mentor.name} was assigned as your mentor` : role === 'mentor' ? `${mentee.name} was assigned to you` : `${mentee.name} was assigned to ${mentor.name}` });
      if (m.status === 'ended' && m.endedAt) ev.push({ at:m.endedAt, initials:mentee.initials, badge:'Mentorship', tone:'red', meta:meta(m.endedAt),
        title:role === 'mentee' ? `Your mentorship with ${mentor.name} ended` : role === 'mentor' ? `Your mentorship with ${mentee.name} ended` : `Mentorship ended: ${mentee.name} & ${mentor.name}` });
    });
    return ev.sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, limit);
  }
};

/* ---------- Shared UI helpers ---------- */
const MUI = {
  avatar(person, cls = ''){
    const tone = Number(String((person && person.id) || '0').replace(/\D/g, '')) % 6;
    if (person && person.avatar) return `<span class="avatar ${cls} avatar-t${tone} has-img" aria-hidden="true"><img src="${escapeHtml(person.avatar)}" alt=""></span>`;
    return `<span class="avatar ${cls} avatar-t${tone}" aria-hidden="true">${escapeHtml((person && person.initials) || '?')}</span>`;
  },
  day(offset){ const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + offset); return d; },
  dayLabel(offset){
    return offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : offset === -1 ? 'Yesterday'
      : this.day(offset).toLocaleDateString('en-US', { weekday:'short', month:'short', day:'numeric' });
  },
  time(t){ const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; },
  date(iso){ return iso ? new Date(iso).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' }) : '–'; },
  dateTime(iso){ return iso ? new Date(iso).toLocaleString('en-US', { month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit' }) : '–'; },
  plural(n, w){ return `${n} ${w}${n === 1 ? '' : 's'}`; },
  duration(iso, endIso){
    const days = Math.max(0, Math.floor(((endIso ? new Date(endIso) : new Date()) - new Date(iso)) / 864e5));
    return days < 14 ? this.plural(days, 'day') : days < 90 ? this.plural(Math.round(days / 7), 'week') : this.plural(Math.round(days / 30), 'month');
  },
  badge(label, tone = '', dot = true){ return `<span class="badge ${dot ? 'badge-dot' : ''} ${tone ? `badge-${tone}` : ''}">${escapeHtml(label)}</span>`; },
  reqBadge(status){ const s = REQUEST_STATUS[status] || REQUEST_STATUS.pending; return this.badge(s.label, s.tone); },
  msBadge(status){ const s = MENTORSHIP_STATUS[status] || MENTORSHIP_STATUS.active; return this.badge(s.label, s.tone); },
  progress(pct, tone = ''){ return `<div class="progress lg ${tone}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="width:${pct}%"></span></div>`; },
  progressTone(tone){ return tone === 'amber' ? 'amber' : tone === 'green' ? '' : ''; },
  empty(icon, title, text, actions = ''){
    return `<div class="empty"><span class="stat-icon"><i data-lucide="${icon}"></i></span><h3>${escapeHtml(title)}</h3><p>${escapeHtml(text)}</p>${actions ? `<div class="row empty-actions">${actions}</div>` : ''}</div>`;
  },
  /* Stage 2 session card look for a meeting object */
  meetingCard(mt, who){
    const d = this.day(mt.dayOffset);
    const link = mt.id && state.user && canAccess(state.user.roleKey, 'meetings') ? ` data-go="meetings/${mt.id}" role="link" tabindex="0"` : '';
    return `<div class="session"${link}>
      <div class="session-date"><small>${d.toLocaleDateString('en-US', { month:'short' })}</small><strong>${d.getDate()}</strong></div>
      <div class="grow"><strong>${escapeHtml(mt.title)}</strong>
        <span class="muted small">${escapeHtml(who)} · ${this.time(mt.time)} · ${mt.duration} min</span></div>
      <div class="session-side"><span class="badge badge-indigo">${this.dayLabel(mt.dayOffset)}</span>
        <span class="muted small"><i data-lucide="${mt.type === 'Video' ? 'video' : 'map-pin'}"></i>${escapeHtml(mt.type)}</span></div></div>`;
  },
  /* Past meeting row (with notes) */
  meetingHistory(list){
    return `<div class="list">${list.map(mt => `
      <div class="list-item meeting-past"${mt.id && state.user && canAccess(state.user.roleKey, 'meetings') ? ` data-go="meetings/${mt.id}" role="link" tabindex="0"` : ''}><span class="stat-icon tone-green"><i data-lucide="check"></i></span>
        <div class="grow"><strong>${escapeHtml(mt.title)}</strong>
          <span class="muted small">${this.dayLabel(mt.dayOffset)} · ${this.time(mt.time)} · ${mt.duration} min · ${escapeHtml(mt.type)}</span>
          ${mt.notes ? `<span class="small meeting-notes">${escapeHtml(mt.notes)}</span>` : ''}</div></div>`).join('')}</div>`;
  }
};

/* ---------- Page registry (pages implemented by Stage 4 view files) ---------- */
const PageViews = {
  _v:{},
  register(ids, view){ ids.forEach(id => { this._v[id] = view; }); },
  get(id){ return this._v[id] || null; }
};

/* MentorshipDB.init() runs from app.js once IndexedDB has loaded */
