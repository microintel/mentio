/* Stage 8 – Notifications: data layer and event hooks.
   Notifications are stored in IndexedDB through Store (frontend-only demo; they exist only in this browser and are
   created locally when something happens). Nothing here uses localStorage.
   Each notification belongs to one recipient: "admin", "mentor:<id>" or "mentee:<id>".
   The hooks at the bottom wrap the existing actions (requests, goals, tasks, meetings, messages, feedback) so that
   a notification is created for the other person whenever one of them succeeds. The earlier modules stay unchanged. */

const NOTIFICATION_TYPES = {
  request:   { label:'Request',    icon:'inbox',         tone:'amber' },
  accepted:  { label:'Accepted',   icon:'user-check',    tone:'green' },
  rejected:  { label:'Declined',   icon:'user-x',        tone:'red' },
  mentorship:{ label:'Mentorship', icon:'handshake',     tone:'indigo' },
  task:      { label:'Task',       icon:'list-checks',   tone:'indigo' },
  goal:      { label:'Goal',       icon:'target',        tone:'indigo' },
  meeting:   { label:'Meeting',    icon:'calendar-days', tone:'indigo' },
  message:   { label:'Message',    icon:'message-square',tone:'sky' },
  feedback:  { label:'Feedback',   icon:'star',          tone:'amber' }
};
const NOTIFICATION_LIMIT = 150;   // per recipient; the oldest read ones are dropped first

/* ---------- Persistence ---------- */
const NotificationDB = {
  KEYS:{ notifications:'mentorly.notifications', seed:'mentorly.notificationsSeed' },
  VERSION:'stage8-v1',
  _mem:[],   // fallback if stored data is missing or corrupt
  isDataKey(k){ return k === this.KEYS.notifications || k === this.KEYS.seed; },
  read(){
    const v = Store.get(this.KEYS.notifications);
    return Array.isArray(v) ? v.filter(x => x && typeof x === 'object' && NOTIFICATION_TYPES[x.type]) : this._mem;
  },
  write(list){ this._mem = list; Store.set(this.KEYS.notifications, list); },
  init(){ if (Store.get(this.KEYS.seed) !== this.VERSION) this.seed(); },
  reset(){ this.seed(); },

  /* Sample notifications built from the sample requests, tasks, meetings, messages and feedback */
  seed(){
    const out = [];
    let n = 0;
    const at = h => new Date(Date.now() - h * 36e5).toISOString();
    const add = (recipient, type, title, text, link, hours, read) => {
      n += 1;
      out.push({ id:`ntf_seed_${n}`, recipient, type, title, text, link, ref:null, createdAt:at(hours), readAt:read ? at(Math.max(0, hours - 2)) : null });
    };
    const quote = t => `“${t}”`;
    const mr = `mentor:${MENTOR_USER_ID}`, me = `mentee:${MENTEE_USER_ID}`;
    const mentor = getMentor(MENTOR_USER_ID), jordan = getMentee(MENTEE_USER_ID);

    /* Mentor */
    MentorRequests.forMentor(MENTOR_USER_ID).filter(r => r.status === 'pending').slice(0, 2).forEach((r, i) =>
      add(mr, 'request', 'New mentorship request', `${r.menteeName} would like you as a mentor · ${r.topic}`, 'requests', 3 + i * 22, false));
    Messages.conversationsFor({ role:'mentor', mentorId:MENTOR_USER_ID, menteeId:null }).filter(c => c.unread).forEach((c, i) =>
      add(mr, 'message', c.unread > 1 ? `${c.unread} new messages from ${getMentee(c.menteeId).name}` : `New message from ${getMentee(c.menteeId).name}`, c.last.text, `messages/${c.id}`, 5 + i, false));
    const doneTask = Tasks.all().filter(t => t.mentorId === MENTOR_USER_ID && t.status === 'completed').sort((a, b) => String(b.completedAt).localeCompare(String(a.completedAt)))[0];
    if (doneTask) add(mr, 'task', 'Task completed', `${getMentee(doneTask.menteeId).name} completed ${quote(doneTask.title)}`, `tasks/${doneTask.id}`, 8, false);
    const menteeGoal = Goals.all().filter(g => g.createdBy === 'mentee' && Mentorships.activeForMentee(g.menteeId) && Mentorships.activeForMentee(g.menteeId).mentorId === MENTOR_USER_ID)[0];
    if (menteeGoal) add(mr, 'goal', 'New goal added', `${getMentee(menteeGoal.menteeId).name} added the goal ${quote(menteeGoal.title)}`, `goals/${menteeGoal.id}`, 30, true);
    const nextM = Meetings.all().filter(m => m.mentorId === MENTOR_USER_ID && Meetings.isUpcoming(m) && m.createdBy === 'mentee').sort(Meetings.byStart)[0];
    if (nextM) add(mr, 'meeting', 'Meeting scheduled', `${getMentee(nextM.menteeId).name} scheduled ${quote(nextM.title)} · ${MDate.day(nextM.date)} at ${MUI.time(nextM.time)}`, `meetings/${nextM.id}`, 14, false);
    const fbMentor = Feedback.all().filter(f => f.mentorId === MENTOR_USER_ID && f.fromRole === 'mentee').sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    if (fbMentor) add(mr, 'feedback', 'New feedback', `${getMentee(fbMentor.menteeId).name} rated you ${'★'.repeat(fbMentor.rating)}${'☆'.repeat(5 - fbMentor.rating)}`, 'feedback', 18, false);

    /* Mentee (Kiran) */
    const ms = Mentorships.activeForMentee(MENTEE_USER_ID);
    if (ms) add(me, 'accepted', 'Request accepted', `${mentor.name} accepted your mentorship request`, 'my-mentor', 24 * 19, true);
    MentorRequests.forMentee(MENTEE_USER_ID).filter(r => r.status === 'rejected').slice(0, 1).forEach(r =>
      add(me, 'rejected', 'Request declined', `${r.mentorName} declined your request${r.decisionNote ? `: ${r.decisionNote}` : ''}`, 'find-mentor', 24 * 25, true));
    const newTask = Tasks.all().filter(t => t.menteeId === MENTEE_USER_ID && t.status !== 'completed').sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    if (newTask) add(me, 'task', 'New task assigned', `${quote(newTask.title)} · due ${GDate.short(newTask.dueDate)}`, `tasks/${newTask.id}`, 6, false);
    const mentorGoal = Goals.all().filter(g => g.menteeId === MENTEE_USER_ID && g.createdBy === 'mentor')[0];
    if (mentorGoal) add(me, 'goal', 'New goal', `${mentor.name} set the goal ${quote(mentorGoal.title)}`, `goals/${mentorGoal.id}`, 52, true);
    const nextJ = Meetings.all().filter(m => m.menteeId === MENTEE_USER_ID && Meetings.isUpcoming(m)).sort(Meetings.byStart)[0];
    if (nextJ) add(me, 'meeting', 'Meeting scheduled', `${quote(nextJ.title)} · ${MDate.day(nextJ.date)} at ${MUI.time(nextJ.time)}`, `meetings/${nextJ.id}`, 10, false);
    Messages.conversationsFor({ role:'mentee', menteeId:MENTEE_USER_ID, mentorId:null }).filter(c => c.unread).forEach(c =>
      add(me, 'message', `New message from ${getMentor(c.mentorId).name}`, c.last.text, `messages/${c.id}`, 20, false));
    const fbJordan = Feedback.all().filter(f => f.menteeId === MENTEE_USER_ID && f.fromRole === 'mentor').sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    if (fbJordan) add(me, 'feedback', 'New feedback', `${mentor.name} rated you ${'★'.repeat(fbJordan.rating)}${'☆'.repeat(5 - fbJordan.rating)}`, 'feedback', 40, false);

    /* Admin */
    MentorRequests.pending().slice(0, 2).forEach((r, i) => add('admin', 'request', 'New mentorship request', `${r.menteeName} requested ${r.mentorName} · ${r.topic}`, 'mentorships/requests', 7 + i * 20, false));
    Mentorships.all().filter(m => m.status === 'active').sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, 1).forEach(m =>
      add('admin', 'accepted', 'Mentorship started', `${(getMentee(m.menteeId) || {}).name} and ${(getMentor(m.mentorId) || {}).name} are now matched`, 'mentorships', 60, true));
    Mentorships.all().filter(m => m.status === 'ended').slice(0, 1).forEach(m =>
      add('admin', 'mentorship', 'Mentorship ended', `${(getMentee(m.menteeId) || {}).name} and ${(getMentor(m.mentorId) || {}).name} are no longer matched`, 'mentorships', 24 * 12, true));

    this._mem = out;
    Store.set(this.KEYS.notifications, out);
    Store.set(this.KEYS.seed, this.VERSION);
  }
};

/* ---------- Notifications ---------- */
const Notifications = {
  /* Who the actor is, as a recipient key */
  recipient(actor = currentActor()){
    return actor.role === 'admin' ? 'admin' : actor.role === 'mentor' ? `mentor:${actor.mentorId}` : actor.role === 'mentee' ? `mentee:${actor.menteeId}` : null;
  },
  all(){ return NotificationDB.read(); },
  forActor(actor = currentActor()){
    const r = this.recipient(actor);
    return r ? this.all().filter(n => n.recipient === r).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : [];
  },
  unreadCount(actor = currentActor()){ return this.forActor(actor).filter(n => !n.readAt).length; },
  get(id){ return this.all().find(n => n.id === id) || null; },

  /* Create a notification for a recipient (no-op without one) */
  add({ recipient, type, title, text, link, ref = null }){
    if (!recipient || !NOTIFICATION_TYPES[type]) return null;
    let list = this.all();
    const n = { id:uid('ntf'), recipient, type, title:String(title).slice(0, 80), text:String(text || '').slice(0, 200), link:link || null, ref, createdAt:stamp(), readAt:null };
    list = list.concat(n);
    /* keep each recipient's list bounded: drop the oldest read notifications first */
    const mine = list.filter(x => x.recipient === recipient);
    if (mine.length > NOTIFICATION_LIMIT){
      const drop = new Set(mine.sort((a, b) => (a.readAt ? 0 : 1) - (b.readAt ? 0 : 1) || a.createdAt.localeCompare(b.createdAt)).slice(0, mine.length - NOTIFICATION_LIMIT).map(x => x.id));
      list = list.filter(x => !drop.has(x.id));
    }
    NotificationDB.write(list);
    return n;
  },
  /* One notification per conversation while it has unread messages: later messages update it instead of piling up */
  addMessage({ recipient, convId, fromName, text }){
    const list = this.all(), existing = list.find(n => n.recipient === recipient && n.type === 'message' && n.ref === convId && !n.readAt);
    if (!existing) return this.add({ recipient, type:'message', title:`New message from ${fromName}`, text, link:`messages/${convId}`, ref:convId });
    existing.count = (existing.count || 1) + 1;
    existing.title = `${existing.count} new messages from ${fromName}`;
    existing.text = String(text).slice(0, 200); existing.createdAt = stamp();
    NotificationDB.write(list);
    return existing;
  },

  _mine(n, actor){ return n && n.recipient === this.recipient(actor); },
  markRead(id, actor = currentActor()){
    const list = this.all(), n = list.find(x => x.id === id);
    if (!this._mine(n, actor)) return fail('This notification isn’t available.');
    if (!n.readAt){ n.readAt = stamp(); NotificationDB.write(list); }
    return { ok:true, notification:n };
  },
  markUnread(id, actor = currentActor()){
    const list = this.all(), n = list.find(x => x.id === id);
    if (!this._mine(n, actor)) return fail('This notification isn’t available.');
    if (n.readAt){ n.readAt = null; NotificationDB.write(list); }
    return { ok:true, notification:n };
  },
  markAllRead(actor = currentActor()){
    const r = this.recipient(actor), list = this.all(); let count = 0, t = stamp();
    list.forEach(n => { if (n.recipient === r && !n.readAt){ n.readAt = t; count += 1; } });
    if (count) NotificationDB.write(list);
    return { ok:true, count };
  },
  /* Mark as read the notifications that point at something the person has just opened (e.g. a conversation) */
  markReadWhere(test, actor = currentActor()){
    const r = this.recipient(actor), list = this.all(); let count = 0, t = stamp();
    list.forEach(n => { if (n.recipient === r && !n.readAt && test(n)){ n.readAt = t; count += 1; } });
    if (count) NotificationDB.write(list);
    return count;
  },
  remove(id, actor = currentActor()){
    const n = this.get(id);
    if (!this._mine(n, actor)) return fail('This notification isn’t available.');
    NotificationDB.write(this.all().filter(x => x.id !== id));
    return { ok:true, notification:n };
  },
  /* Delete every read notification (history) */
  clearRead(actor = currentActor()){
    const r = this.recipient(actor), before = this.all(), after = before.filter(n => !(n.recipient === r && n.readAt));
    if (after.length !== before.length) NotificationDB.write(after);
    return { ok:true, count:before.length - after.length };
  }
};

/* ---------- Hooks: create notifications when things happen ----------
   `after(obj, name, cb)` runs cb only when the wrapped action succeeded; failures in a hook never break the action. */
(() => {
  const after = (obj, name, cb) => {
    const orig = obj[name].bind(obj);
    obj[name] = (...args) => {
      const res = orig(...args);
      if (res && res.ok){ try { cb(res, ...args); } catch (e) { console.error('Notification hook failed:', name, e); } }
      return res;
    };
  };
  /* Like `after`, but also hands the callback what the action was about before it ran (e.g. a record about to be deleted) */
  const around = (obj, name, snapshot, cb) => {
    const orig = obj[name].bind(obj);
    obj[name] = (...args) => {
      let before = null; try { before = snapshot(...args); } catch (e) { before = null; }
      const res = orig(...args);
      if (res && res.ok){ try { cb(res, before, ...args); } catch (e) { console.error('Notification hook failed:', name, e); } }
      return res;
    };
  };
  const q = t => `“${t}”`;
  const nm = {
    mentee:id => (getMentee(id) || {}).name || 'A mentee',
    mentor:id => (getMentor(id) || {}).name || 'A mentor'
  };
  const to = (role, id) => id ? `${role}:${id}` : null;
  /* The person on the other side of an action by `actor`, for a given pair */
  const other = (actor, menteeId, mentorId) => {
    if (actor.role === 'mentor') return to('mentee', menteeId);
    if (actor.role === 'mentee'){ const ms = mentorId ? { mentorId } : Mentorships.activeForMentee(menteeId); return ms ? to('mentor', ms.mentorId) : null; }
    return null;
  };
  const notify = (recipient, type, title, text, link) => Notifications.add({ recipient, type, title, text, link });
  const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);

  /* Mentorship requests and relationships */
  after(MentorRequests, 'create', (res) => {
    const r = res.request;
    notify(to('mentor', r.mentorId), 'request', 'New mentorship request', `${r.menteeName} would like you as a mentor · ${r.topic}`, 'requests');
    notify('admin', 'request', 'New mentorship request', `${r.menteeName} requested ${r.mentorName} · ${r.topic}`, 'mentorships/requests');
  });
  around(MentorRequests, 'accept', id => MentorRequests.get(id), (res, r) => {
    notify(to('mentee', r.menteeId), 'accepted', 'Request accepted', `${nm.mentor(r.mentorId)} accepted your mentorship request`, 'my-mentor');
    notify('admin', 'accepted', 'Mentorship started', `${nm.mentee(r.menteeId)} and ${nm.mentor(r.mentorId)} are now matched`, 'mentorships');
  });
  around(MentorRequests, 'reject', id => MentorRequests.get(id), (res, r, id, note) => {
    notify(to('mentee', r.menteeId), 'rejected', 'Request declined', `${nm.mentor(r.mentorId)} declined your request${String(note || '').trim() ? `: ${String(note).trim()}` : ''}`, 'find-mentor');
  });
  around(MentorRequests, 'cancel', id => MentorRequests.get(id), (res, r) => {
    notify(to('mentor', r.mentorId), 'request', 'Request cancelled', `${nm.mentee(r.menteeId)} cancelled their mentorship request`, 'requests');
  });
  after(Mentorships, 'assign', res => {
    const ms = res.mentorship;
    notify(to('mentee', ms.menteeId), 'accepted', 'Mentor assigned', `${nm.mentor(ms.mentorId)} was assigned as your mentor`, 'my-mentor');
    notify(to('mentor', ms.mentorId), 'accepted', 'New mentee assigned', `${nm.mentee(ms.menteeId)} was assigned to you`, 'my-mentees');
  });
  after(Mentorships, 'remove', res => {
    const ms = res.mentorship;
    notify(to('mentee', ms.menteeId), 'mentorship', 'Mentorship ended', `Your mentorship with ${nm.mentor(ms.mentorId)} has ended`, 'my-mentor');
    notify(to('mentor', ms.mentorId), 'mentorship', 'Mentorship ended', `Your mentorship with ${nm.mentee(ms.menteeId)} has ended`, 'my-mentees');
  });

  /* Goals */
  after(Goals, 'create', (res, d, actor = currentActor()) => {
    const g = res.goal;
    notify(other(actor, g.menteeId), 'goal', 'New goal', `${actor.name} set the goal ${q(g.title)}`, `goals/${g.id}`);
  });
  after(Goals, 'update', (res, id, d, actor = currentActor()) => {
    const g = res.goal;
    notify(other(actor, g.menteeId), 'goal', 'Goal updated', `${actor.name} updated ${q(g.title)}`, `goals/${g.id}`);
  });
  after(Goals, 'updateProgress', (res, id, value, actor = currentActor()) => {
    const g = res.goal;
    notify(other(actor, g.menteeId), 'goal', res.completed ? 'Goal completed' : 'Goal progress', res.completed ? `${actor.name} marked ${q(g.title)} as completed` : `${actor.name} updated ${q(g.title)} to ${g.progress}%`, `goals/${g.id}`);
  });
  after(Goals, 'reopen', (res, id, actor = currentActor()) => {
    const g = res.goal;
    notify(other(actor, g.menteeId), 'goal', 'Goal reopened', `${actor.name} reopened ${q(g.title)}`, `goals/${g.id}`);
  });
  around(Goals, 'remove', id => Goals.get(id), (res, g, id, actor = currentActor()) => {
    notify(other(actor, g.menteeId), 'goal', 'Goal deleted', `${actor.name} deleted the goal ${q(g.title)}`, 'goals');
  });

  /* Tasks */
  after(Tasks, 'create', (res, d, actor = currentActor()) => {
    const t = res.task;
    notify(to('mentee', t.menteeId), 'task', 'New task assigned', `${q(t.title)} · due ${GDate.short(t.dueDate)}`, `tasks/${t.id}`);
  });
  around(Tasks, 'update', id => Tasks.get(id), (res, before, id) => {
    const t = res.task;
    if (before && before.menteeId !== t.menteeId){
      notify(to('mentee', t.menteeId), 'task', 'New task assigned', `${q(t.title)} · due ${GDate.short(t.dueDate)}`, `tasks/${t.id}`);
      notify(to('mentee', before.menteeId), 'task', 'Task reassigned', `${q(before.title)} was reassigned to someone else`, 'tasks');
    } else notify(to('mentee', t.menteeId), 'task', 'Task updated', `${q(t.title)} was updated · due ${GDate.short(t.dueDate)}`, `tasks/${t.id}`);
  });
  after(Tasks, 'setStatus', (res, id, status, actor = currentActor()) => {
    if (!res.changed) return;
    const t = res.task, recipient = actor.role === 'mentee' ? to('mentor', t.mentorId) : to('mentee', t.menteeId);
    notify(recipient, 'task', res.completed ? 'Task completed' : 'Task status updated',
      res.completed ? `${actor.name} completed ${q(t.title)}` : `${actor.name} set ${q(t.title)} to ${TASK_STATUS[t.status].label.toLowerCase()}`, `tasks/${t.id}`);
  });
  around(Tasks, 'remove', id => Tasks.get(id), (res, t) => {
    if (t) notify(to('mentee', t.menteeId), 'task', 'Task removed', `${q(t.title)} was removed by your mentor`, 'tasks');
  });

  /* Meetings */
  const when = m => `${MDate.day(m.date)} at ${MUI.time(m.time)}`;
  after(Meetings, 'create', (res, d, actor = currentActor()) => {
    const m = res.meeting;
    notify(other(actor, m.menteeId, m.mentorId), 'meeting', 'Meeting scheduled', `${actor.name} scheduled ${q(m.title)} · ${when(m)}`, `meetings/${m.id}`);
  });
  after(Meetings, 'update', (res, id, d, actor = currentActor()) => {
    const m = res.meeting;
    notify(other(actor, m.menteeId, m.mentorId), 'meeting', 'Meeting updated', `${actor.name} updated ${q(m.title)} · ${when(m)}`, `meetings/${m.id}`);
  });
  after(Meetings, 'reschedule', (res, id, d, actor = currentActor()) => {
    const m = res.meeting;
    notify(other(actor, m.menteeId, m.mentorId), 'meeting', 'Meeting rescheduled', `${actor.name} moved ${q(m.title)} to ${when(m)}`, `meetings/${m.id}`);
  });
  after(Meetings, 'cancel', (res, id, reason, actor = currentActor()) => {
    const m = res.meeting;
    notify(other(actor, m.menteeId, m.mentorId), 'meeting', 'Meeting cancelled', `${actor.name} cancelled ${q(m.title)}${m.cancelReason ? `: ${m.cancelReason}` : ''}`, `meetings/${m.id}`);
  });
  after(Meetings, 'complete', res => {
    const m = res.meeting;
    notify(to('mentee', m.menteeId), 'meeting', 'Meeting completed', `${q(m.title)} was marked as completed`, `meetings/${m.id}`);
    /* Prompt both people to leave session feedback */
    notify(to('mentee', m.menteeId), 'feedback', 'Share your feedback', `How was ${q(m.title)}? Rate the session`, 'feedback');
    notify(to('mentor', m.mentorId), 'feedback', 'Share your feedback', `How was ${q(m.title)} with ${nm.mentee(m.menteeId)}?`, 'feedback');
  });
  after(Meetings, 'markMissed', res => {
    const m = res.meeting;
    notify(to('mentee', m.menteeId), 'meeting', 'Meeting marked as missed', `${q(m.title)} on ${GDate.short(m.date)} was marked as missed`, `meetings/${m.id}`);
  });

  /* Messages (one message at a time; replies from the simulation pass through here too) */
  after(Messages, '_add', res => {
    const { message:m, conversation:c } = res;
    const toMentor = m.senderRole === 'mentee';
    Notifications.addMessage({ recipient:toMentor ? to('mentor', c.mentorId) : to('mentee', c.menteeId), convId:c.id, fromName:toMentor ? nm.mentee(c.menteeId) : nm.mentor(c.mentorId), text:m.text });
  });

  /* Feedback */
  after(Feedback, 'create', res => {
    const f = res.feedback, fromMentor = f.fromRole === 'mentor';
    notify(fromMentor ? to('mentee', f.menteeId) : to('mentor', f.mentorId), 'feedback', 'New feedback',
      `${fromMentor ? nm.mentor(f.mentorId) : nm.mentee(f.menteeId)} rated you ${stars(f.rating)}`, 'feedback');
  });
  after(Feedback, 'update', res => {
    const f = res.feedback, fromMentor = f.fromRole === 'mentor';
    notify(fromMentor ? to('mentee', f.menteeId) : to('mentor', f.mentorId), 'feedback', 'Feedback updated',
      `${fromMentor ? nm.mentor(f.mentorId) : nm.mentee(f.menteeId)} updated their feedback to ${stars(f.rating)}`, 'feedback');
  });
})();
