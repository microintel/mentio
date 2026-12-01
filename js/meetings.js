/* Stage 7 – Meeting management: data layer.
   Meetings are stored in IndexedDB through Store (frontend-only demo; not real security). Nothing here uses localStorage.
   A meeting has a calendar date ("YYYY-MM-DD"), a start time ("HH:MM") and a duration in minutes, so it is always
   interpreted in the viewer's local time. Timestamps are ISO strings.
   The Stage 4 helpers Mentorships.upcoming / past / meetings now read from this store, so My Mentor, My Mentees,
   the admin mentorship pages and the dashboards stay consistent with the Meetings page. */

const MEETING_STATUS = {
  'scheduled': { label:'Scheduled', tone:'indigo', icon:'calendar-clock' },
  'completed': { label:'Completed', tone:'green',  icon:'check-circle-2' },
  'cancelled': { label:'Cancelled', tone:'',       icon:'x-circle' },
  'missed':    { label:'Missed',    tone:'red',    icon:'user-x' }
};
const MEETING_TYPES = {
  'online':    { label:'Online',    icon:'video',  place:'Meeting link' },
  'in-person': { label:'In-person', icon:'map-pin', place:'Location' }
};
const MEETING_DURATIONS = [15, 30, 45, 60, 90, 120];
const ATTENDANCE = { attended:{ label:'Attended', tone:'green' }, absent:{ label:'Absent', tone:'red' } };

/* A failed operation, optionally pointing at the form field that caused it */
const badMeeting = (error, field) => ({ ok:false, error, field:field || null });

/* ---------- Date / time helpers ---------- */
const MDate = {
  pad:n => String(n).padStart(2, '0'),
  validTime(t){ const m = /^(\d{2}):(\d{2})$/.exec(String(t || '')); return !!m && Number(m[1]) < 24 && Number(m[2]) < 60; },
  start(m){ const [y, mo, d] = m.date.split('-').map(Number), [h, mi] = m.time.split(':').map(Number); return new Date(y, mo - 1, d, h, mi, 0, 0); },
  end(m){ return new Date(this.start(m).getTime() + m.duration * 6e4); },
  endTime(m){ const e = this.end(m); return `${this.pad(e.getHours())}:${this.pad(e.getMinutes())}`; },
  /* "3:00 PM – 4:00 PM" */
  range(m){ return `${MUI.time(m.time)} – ${MUI.time(this.endTime(m))}`; },
  /* "Today", "Tomorrow", "Sat, Nov 28" */
  day(dateStr){
    const n = GDate.until(dateStr);
    return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : GDate.parse(dateStr).toLocaleDateString('en-US', { weekday:'short', month:'short', day:'numeric' });
  },
  long(dateStr){ return GDate.parse(dateStr).toLocaleDateString('en-US', { weekday:'long', month:'long', day:'numeric', year:'numeric' }); },
  /* Local "now" as a date string and minutes since midnight, used by the form to block past times */
  nowTime(){ const d = new Date(); return `${this.pad(d.getHours())}:${this.pad(d.getMinutes())}`; }
};

/* ---------- Persistence ---------- */
const MeetingDB = {
  KEYS:{ meetings:'mentorly.meetings', seed:'mentorly.meetingsSeed' },
  VERSION:'stage7-v1',
  _mem:[],   // fallback if stored data is missing or corrupt
  isDataKey(k){ return k === this.KEYS.meetings || k === this.KEYS.seed; },
  read(){
    const v = Store.get(this.KEYS.meetings);
    return Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : this._mem;
  },
  write(list){ this._mem = list; Store.set(this.KEYS.meetings, list); },
  init(){ if (Store.get(this.KEYS.seed) !== this.VERSION) this.seed(); },
  reset(){ this.seed(); },

  /* Builds the sample meetings from the Stage 4 session history and upcoming sessions, plus a few new ones */
  seed(){
    const out = [];
    let n = 0;
    const ago = d => new Date(Date.now() - d * 864e5).toISOString();
    const make = (menteeId, mentorId, title, offset, time, duration, type, notes, status, extra = {}) => {
      n += 1;
      const date = GDate.offset(offset), stampAt = `${date}T${time}:00`;
      const past = status !== 'scheduled';
      const m = {
        id:`mtg_seed_${n}`, title, menteeId, mentorId, date, time, duration, type, location:type === 'online' ? 'Video call link shared by your mentor' : 'Mentor’s office',
        notes:notes || '', status, attendance:{ mentor:null, mentee:null }, cancelledBy:null, cancelReason:'', cancelledAt:null,
        completedAt:null, rescheduledCount:0, history:[], createdBy:'mentor', createdAt:ago(Math.max(1, (offset < 0 ? -offset : 0) + 3)), updatedAt:new Date(stampAt).toISOString()
      };
      if (status === 'completed'){ m.attendance = { mentor:'attended', mentee:'attended' }; m.completedAt = new Date(stampAt).toISOString(); }
      if (status === 'missed'){ m.attendance = { mentor:'attended', mentee:'absent' }; m.completedAt = new Date(stampAt).toISOString(); }
      if (status === 'cancelled'){ m.cancelledBy = 'mentee'; m.cancelReason = 'Schedule clash. We will find another time.'; m.cancelledAt = ago(Math.max(0, (-offset) + 1)); }
      Object.assign(m, extra);
      if (!past && extra.createdBy == null) m.createdBy = n % 3 === 0 ? 'mentee' : 'mentor';
      out.push(m);
      return m;
    };
    const clashes = (menteeId, mentorId, date, time, duration) => {
      const probe = { date, time, duration }, s = MDate.start(probe), e = MDate.end(probe);
      return out.some(m => m.status === 'scheduled' && (m.menteeId === menteeId || m.mentorId === mentorId) && m.date === date && MDate.start(m) < e && s < MDate.end(m));
    };

    /* Existing sessions: past ones become completed (a few cancelled / missed for variety), future ones scheduled */
    MentorshipDB.read('mentorships').forEach(ms => {
      (ms.meetings || []).forEach(mt => {
        const type = mt.type === 'Video' ? 'online' : 'in-person';
        const past = mt.dayOffset < 0 || ms.status !== 'active';
        let status = 'scheduled';
        if (past){ n += 0; status = (out.length % 11 === 5) ? 'cancelled' : (out.length % 17 === 9) ? 'missed' : 'completed'; }
        make(ms.menteeId, ms.mentorId, mt.title, mt.dayOffset, mt.time, mt.duration, type, mt.notes, status);
      });
    });
    /* A few more upcoming meetings so the calendar is not empty */
    [
      ['e2', 3, '10:30', 45, 'online', 'Review the revised slide deck.', 'Slide polish session'],
      ['e3', 6, '14:00', 45, 'in-person', 'Bring the latest promotion case draft.', 'Promotion case walkthrough'],
      ['e4', 11, '11:00', 60, 'online', 'Practise answers out loud.', 'Mock interview 3'],
      ['e5', 2, '16:00', 45, 'online', '', 'Component API review'],
      ['e6', 8, '13:00', 30, 'in-person', '', 'Update dry run'],
      ['e1', 16, '15:00', 45, 'in-person', 'Review the portfolio redesign together.', 'Portfolio redesign review']
    ].forEach(([menteeId, off, time, dur, type, notes, title]) => {
      const ms = Mentorships.activeForMentee(menteeId);
      if (ms && !clashes(menteeId, ms.mentorId, GDate.offset(off), time, dur)) make(menteeId, ms.mentorId, title, off, time, dur, type, notes, 'scheduled');
    });

    out.sort((a, b) => MDate.start(a) - MDate.start(b));
    this._mem = out;
    Store.set(this.KEYS.meetings, out);
    Store.set(this.KEYS.seed, this.VERSION);
  }
};

/* ---------- Permissions ----------
   Mentor / mentee (participants): view their meetings, schedule with their active pair, edit, reschedule and cancel
   scheduled meetings. Only the mentor marks a meeting completed or missed and records attendance.
   Admin: read-only view of every meeting and its attendance. */
const MeetingAccess = {
  isParticipant(m, actor){ return (actor.role === 'mentor' && m.mentorId === actor.mentorId) || (actor.role === 'mentee' && m.menteeId === actor.menteeId); },
  canView(m, actor){ return actor.role === 'admin' || this.isParticipant(m, actor); },
  /* Editing, rescheduling and cancelling need a scheduled meeting and a mentorship that is still active */
  canChange(m, actor){
    if (m.status !== 'scheduled' || !this.isParticipant(m, actor)) return false;
    const ms = Mentorships.activeForMentee(m.menteeId);
    return !!ms && ms.mentorId === m.mentorId;
  },
  canMark(m, actor){ return actor.role === 'mentor' && m.mentorId === actor.mentorId && m.status === 'scheduled' && MDate.start(m) <= new Date(); },
  canAttendance(m, actor){ return actor.role === 'mentor' && m.mentorId === actor.mentorId && (m.status === 'completed' || m.status === 'missed'); },
  /* Can this person schedule a meeting at all, and with whom? Returns the list of possible pairs */
  pairsFor(actor){
    if (actor.role === 'mentor') return GoalAccess.menteesFor(actor).map(mentee => ({ menteeId:mentee.id, mentorId:actor.mentorId }));
    if (actor.role === 'mentee'){ const ms = Mentorships.activeForMentee(actor.menteeId); return ms ? [{ menteeId:actor.menteeId, mentorId:ms.mentorId }] : []; }
    return [];
  }
};

/* ---------- Meetings ---------- */
const Meetings = {
  all(){ return MeetingDB.read(); },
  get(id){ return this.all().find(m => m.id === id) || null; },
  visible(actor = currentActor()){ return this.all().filter(m => MeetingAccess.canView(m, actor)); },
  forPair(menteeId, mentorId){ return this.all().filter(m => m.menteeId === menteeId && m.mentorId === mentorId); },
  byStart(a, b){ return MDate.start(a) - MDate.start(b) || a.title.localeCompare(b.title); },
  /* A scheduled meeting that has already ended and still needs a status */
  needsUpdate(m){ return m.status === 'scheduled' && MDate.end(m) < new Date(); },
  /* Scheduled and not finished yet */
  isUpcoming(m){ return m.status === 'scheduled' && MDate.end(m) >= new Date(); },
  /* Everything that is no longer coming up */
  isHistory(m){ return !this.isUpcoming(m); },

  /* Another scheduled meeting of the same mentor or mentee that overlaps the given time */
  conflict(d, ignoreId){
    const probe = { date:d.date, time:d.time, duration:Number(d.duration) }, s = MDate.start(probe), e = MDate.end(probe);
    const hit = this.all().find(m => m.id !== ignoreId && m.status === 'scheduled' && (m.menteeId === d.menteeId || m.mentorId === d.mentorId) && m.date === d.date && MDate.start(m) < e && s < MDate.end(m));
    if (!hit) return null;
    const who = hit.mentorId === d.mentorId ? (getMentor(hit.mentorId) || {}).name || 'The mentor' : (getMentee(hit.menteeId) || {}).name || 'The mentee';
    return `${who} already has a meeting at ${MUI.time(hit.time)} that day. Choose another time.`;
  },

  validate(d, { checkFuture = true } = {}){
    const title = String(d.title || '').trim();
    if (!title) return badMeeting('Enter a meeting title.', 'title');
    if (title.length > 80) return badMeeting('Keep the title under 80 characters.', 'title');
    if (!GDate.valid(d.date)) return badMeeting('Choose a date.', 'date');
    if (!MDate.validTime(d.time)) return badMeeting('Choose a start time.', 'time');
    const dur = Number(d.duration);
    if (!Number.isInteger(dur) || dur < 15 || dur > 240) return badMeeting('Choose a duration between 15 and 240 minutes.', 'duration');
    if (!MEETING_TYPES[d.type]) return badMeeting('Choose a meeting type.', 'type');
    if (String(d.location || '').length > 120) return badMeeting('Keep the location under 120 characters.', 'location');
    if (String(d.notes || '').length > 500) return badMeeting('Keep the notes under 500 characters.', 'notes');
    if (checkFuture && MDate.start({ date:d.date, time:d.time }) < new Date()) return badMeeting('Choose a date and time in the future.', GDate.until(d.date) < 0 ? 'date' : 'time');
    return null;
  },

  create(d, actor = currentActor()){
    let menteeId, mentorId;
    if (actor.role === 'mentor'){
      menteeId = d.menteeId; mentorId = actor.mentorId;
      if (!GoalAccess.mentorOf(menteeId, actor)) return badMeeting('Choose one of your active mentees.', 'mentee');
    } else if (actor.role === 'mentee'){
      const ms = Mentorships.activeForMentee(actor.menteeId);
      if (!ms) return badMeeting('You need an active mentor before you can schedule a meeting.');
      menteeId = actor.menteeId; mentorId = ms.mentorId;
    } else return badMeeting('Only mentors and mentees can schedule meetings.');
    const err = this.validate(d); if (err) return err;
    const duration = Number(d.duration), clash = this.conflict({ menteeId, mentorId, date:d.date, time:d.time, duration });
    if (clash) return badMeeting(clash, 'time');
    const t = stamp();
    const m = {
      id:uid('mtg'), title:d.title.trim(), menteeId, mentorId, date:d.date, time:d.time, duration, type:d.type,
      location:String(d.location || '').trim(), notes:String(d.notes || '').trim(), status:'scheduled',
      attendance:{ mentor:null, mentee:null }, cancelledBy:null, cancelReason:'', cancelledAt:null, completedAt:null,
      rescheduledCount:0, history:[], createdBy:actor.role, createdAt:t, updatedAt:t
    };
    MeetingDB.write(this.all().concat(m));
    return { ok:true, meeting:m };
  },

  /* Title, type, location, notes and duration (date and time change through reschedule) */
  update(id, d, actor = currentActor()){
    const list = this.all(), m = list.find(x => x.id === id);
    if (!m) return badMeeting('This meeting no longer exists.');
    if (!MeetingAccess.canChange(m, actor)) return badMeeting('This meeting can’t be edited any more.');
    const next = { ...m, ...d, date:m.date, time:m.time };
    const err = this.validate(next, { checkFuture:false }); if (err) return err;
    const clash = this.conflict({ menteeId:m.menteeId, mentorId:m.mentorId, date:m.date, time:m.time, duration:Number(next.duration) }, m.id);
    if (clash) return badMeeting(clash, 'duration');
    Object.assign(m, { title:next.title.trim(), type:next.type, duration:Number(next.duration), location:String(next.location || '').trim(), notes:String(next.notes || '').trim(), updatedAt:stamp() });
    MeetingDB.write(list);
    return { ok:true, meeting:m };
  },

  reschedule(id, d, actor = currentActor()){
    const list = this.all(), m = list.find(x => x.id === id);
    if (!m) return badMeeting('This meeting no longer exists.');
    if (!MeetingAccess.canChange(m, actor)) return badMeeting('This meeting can’t be rescheduled any more.');
    const next = { ...m, date:d.date, time:d.time, duration:d.duration != null ? d.duration : m.duration };
    const err = this.validate(next); if (err) return err;
    if (next.date === m.date && next.time === m.time && Number(next.duration) === m.duration) return badMeeting('Choose a different date or time to reschedule.', 'time');
    const clash = this.conflict({ menteeId:m.menteeId, mentorId:m.mentorId, date:next.date, time:next.time, duration:Number(next.duration) }, m.id);
    if (clash) return badMeeting(clash, 'time');
    m.history = (m.history || []).concat({ date:m.date, time:m.time, at:stamp(), by:actor.role, reason:String(d.reason || '').trim().slice(0, 200) });
    Object.assign(m, { date:next.date, time:next.time, duration:Number(next.duration), rescheduledCount:(m.rescheduledCount || 0) + 1, updatedAt:stamp() });
    MeetingDB.write(list);
    return { ok:true, meeting:m };
  },

  cancel(id, reason, actor = currentActor()){
    const list = this.all(), m = list.find(x => x.id === id);
    if (!m) return badMeeting('This meeting no longer exists.');
    if (!MeetingAccess.canChange(m, actor)) return badMeeting('This meeting can’t be cancelled any more.');
    if (String(reason || '').length > 200) return badMeeting('Keep the reason under 200 characters.', 'reason');
    Object.assign(m, { status:'cancelled', cancelledBy:actor.role, cancelReason:String(reason || '').trim(), cancelledAt:stamp(), updatedAt:stamp() });
    MeetingDB.write(list);
    return { ok:true, meeting:m };
  },

  _attendance(a){
    const ok = v => v === 'attended' || v === 'absent';
    return a && ok(a.mentor) && ok(a.mentee) ? { mentor:a.mentor, mentee:a.mentee } : null;
  },
  /* Mentor only: complete a meeting that has started, recording who attended */
  complete(id, { attendance, notes }, actor = currentActor()){
    const list = this.all(), m = list.find(x => x.id === id);
    if (!m) return badMeeting('This meeting no longer exists.');
    if (m.status !== 'scheduled') return badMeeting('Only scheduled meetings can be marked completed.');
    if (actor.role !== 'mentor' || m.mentorId !== actor.mentorId) return badMeeting('Only the mentor can mark a meeting completed.');
    if (MDate.start(m) > new Date()) return badMeeting('You can mark a meeting completed once it has started.');
    const att = this._attendance(attendance); if (!att) return badMeeting('Record attendance for both people.');
    if (att.mentor === 'absent' && att.mentee === 'absent') return badMeeting('A completed meeting needs at least one person who attended. Mark it as missed instead.');
    if (String(notes || '').length > 500) return badMeeting('Keep the notes under 500 characters.', 'notes');
    Object.assign(m, { status:'completed', attendance:att, notes:String(notes != null ? notes : m.notes).trim(), completedAt:stamp(), updatedAt:stamp() });
    MeetingDB.write(list);
    return { ok:true, meeting:m };
  },
  /* Mentor only: a meeting that started but did not take place */
  markMissed(id, { attendance }, actor = currentActor()){
    const list = this.all(), m = list.find(x => x.id === id);
    if (!m) return badMeeting('This meeting no longer exists.');
    if (m.status !== 'scheduled') return badMeeting('Only scheduled meetings can be marked missed.');
    if (actor.role !== 'mentor' || m.mentorId !== actor.mentorId) return badMeeting('Only the mentor can mark a meeting missed.');
    if (MDate.start(m) > new Date()) return badMeeting('You can mark a meeting missed once it has started.');
    const att = this._attendance(attendance); if (!att) return badMeeting('Record attendance for both people.');
    if (att.mentor === 'attended' && att.mentee === 'attended') return badMeeting('At least one person must be absent for a missed meeting.');
    Object.assign(m, { status:'missed', attendance:att, completedAt:stamp(), updatedAt:stamp() });
    MeetingDB.write(list);
    return { ok:true, meeting:m };
  },
  /* Mentor only: correct the attendance of a completed or missed meeting */
  setAttendance(id, attendance, actor = currentActor()){
    const list = this.all(), m = list.find(x => x.id === id);
    if (!m) return badMeeting('This meeting no longer exists.');
    if (!MeetingAccess.canAttendance(m, actor)) return badMeeting('Attendance can’t be changed for this meeting.');
    const att = this._attendance(attendance); if (!att) return badMeeting('Record attendance for both people.');
    if (m.status === 'completed' && att.mentor === 'absent' && att.mentee === 'absent') return badMeeting('A completed meeting needs at least one person who attended.');
    if (m.status === 'missed' && att.mentor === 'attended' && att.mentee === 'attended') return badMeeting('At least one person must be absent for a missed meeting.');
    m.attendance = att; m.updatedAt = stamp();
    MeetingDB.write(list);
    return { ok:true, meeting:m };
  },
  /* Used when a mentorship ends: its future meetings are cancelled */
  _cancelFuture(menteeId, mentorId, reason){
    const list = this.all(); let touched = 0;
    list.forEach(m => {
      if (m.menteeId === menteeId && m.mentorId === mentorId && m.status === 'scheduled' && MDate.end(m) >= new Date()){
        Object.assign(m, { status:'cancelled', cancelledBy:'admin', cancelReason:reason, cancelledAt:stamp(), updatedAt:stamp() }); touched += 1;
      }
    });
    if (touched) MeetingDB.write(list);
    return touched;
  }
};

/* ---------- Statistics ---------- */
const MeetingStats = {
  summary(list){
    const upcoming = list.filter(m => Meetings.isUpcoming(m)), week = upcoming.filter(m => GDate.until(m.date) <= 7);
    return {
      total:list.length, upcoming:upcoming.length, today:upcoming.filter(m => GDate.until(m.date) === 0).length, week:week.length,
      completed:list.filter(m => m.status === 'completed').length, cancelled:list.filter(m => m.status === 'cancelled').length,
      missed:list.filter(m => m.status === 'missed').length, needsUpdate:list.filter(m => Meetings.needsUpdate(m)).length
    };
  },
  /* Share of recorded attendance slots that were "attended" (completed and missed meetings only) */
  attendance(list){
    let slots = 0, attended = 0;
    list.filter(m => m.status === 'completed' || m.status === 'missed').forEach(m => ['mentor', 'mentee'].forEach(k => {
      if (m.attendance && m.attendance[k]){ slots += 1; if (m.attendance[k] === 'attended') attended += 1; }
    }));
    return { slots, attended, pct:slots ? Math.round(attended / slots * 100) : 0 };
  },
  events(actor){
    const ev = [], role = actor.role, q = t => `“${t}”`;
    Meetings.all().filter(m => MeetingAccess.canView(m, actor)).forEach(m => {
      const mentee = getMentee(m.menteeId), mentor = getMentor(m.mentorId); if (!mentee || !mentor) return;
      const meta = at => `${MDate.day(m.date)}, ${MUI.time(m.time)} · ${MentorshipStats.ago(at)}`;
      const withWho = role === 'mentor' ? mentee.name : role === 'mentee' ? mentor.name : `${mentor.name} & ${mentee.name}`;
      const by = m.createdBy === 'mentee' ? mentee : mentor, you = (m.createdBy === 'mentor' && role === 'mentor') || (m.createdBy === 'mentee' && role === 'mentee');
      ev.push({ at:m.createdAt, initials:mentee.initials, badge:'Meeting', tone:'indigo', meta:meta(m.createdAt),
        title:role === 'admin' ? `${by.name} scheduled ${q(m.title)} with ${m.createdBy === 'mentee' ? mentor.name : mentee.name}` : `${you ? 'You' : by.name} scheduled ${q(m.title)}${you ? ` with ${withWho}` : ''}` });
      if (m.status === 'completed' && m.completedAt) ev.push({ at:m.completedAt, initials:mentee.initials, badge:'Meeting', tone:'green', meta:meta(m.completedAt), title:`${q(m.title)} with ${withWho} was completed` });
      if (m.status === 'cancelled' && m.cancelledAt) ev.push({ at:m.cancelledAt, initials:mentee.initials, badge:'Meeting', tone:'red', meta:meta(m.cancelledAt), title:`${q(m.title)} with ${withWho} was cancelled` });
    });
    return ev;
  }
};

/* ---------- Integration with earlier stages ---------- */
/* The Stage 4 meeting helpers now read from the meeting store (same shape as before, plus id and status) */
(() => {
  const legacy = m => ({ id:m.id, title:m.title, dayOffset:GDate.until(m.date), time:m.time, duration:m.duration, type:m.type === 'online' ? 'Video' : 'In person', notes:m.notes, status:m.status });
  const pair = ms => Meetings.forPair(ms.menteeId, ms.mentorId);
  Mentorships.meetings = ms => pair(ms).sort(Meetings.byStart).map(legacy);
  Mentorships.upcoming = ms => ms.status === 'active' ? pair(ms).filter(m => Meetings.isUpcoming(m)).sort(Meetings.byStart).map(legacy) : [];
  Mentorships.past = ms => pair(ms).filter(m => m.status === 'completed').sort((a, b) => Meetings.byStart(b, a)).map(legacy);
})();

/* Removing a mentorship cancels its future meetings */
(() => {
  const remove = Mentorships.remove.bind(Mentorships);
  Mentorships.remove = (id, reason, actor) => {
    const ms = Mentorships.get(id), res = remove(id, reason, actor);
    if (res.ok && ms) Meetings._cancelFuture(ms.menteeId, ms.mentorId, 'The mentorship ended.');
    return res;
  };
})();

/* Meeting events join the activity feed */
(() => {
  const before = MentorshipStats.recent.bind(MentorshipStats);
  MentorshipStats.recent = (actor, limit = 4) =>
    before(actor, 500).concat(MeetingStats.events(actor)).sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, limit);
})();
