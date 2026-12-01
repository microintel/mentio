/* Stage 8 – Feedback: data layer.
   Mentors give feedback to their mentees and mentees give feedback to their mentor. Feedback is either tied to a
   completed meeting ("session" feedback, one per person per meeting) or general. Each entry has a 1–5 star rating
   and a comment, and is visible to the author and the person it is about. Stored in IndexedDB through Store
   (frontend-only demo). Nothing here uses localStorage. */

const FEEDBACK_TYPES = {
  session:{ label:'Session feedback', icon:'calendar-check' },
  general:{ label:'General feedback', icon:'message-square-heart' }
};
const RATING_LABELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];
const FEEDBACK_COMMENT_MAX = 600;

/* ---------- Persistence ---------- */
const FeedbackDB = {
  KEYS:{ feedback:'mentorly.feedback', seed:'mentorly.feedbackSeed' },
  VERSION:'stage8-v2',
  _mem:[],   // fallback if stored data is missing or corrupt
  isDataKey(k){ return k === this.KEYS.feedback || k === this.KEYS.seed; },
  read(){
    const v = Store.get(this.KEYS.feedback);
    return Array.isArray(v) ? v.filter(x => x && typeof x === 'object' && Number.isInteger(x.rating)) : this._mem;
  },
  write(list){ this._mem = list; Store.set(this.KEYS.feedback, list); },
  init(){ if (Store.get(this.KEYS.seed) !== this.VERSION) this.seed(); },
  reset(){ this.seed(); },

  /* Sample feedback on a share of the completed meetings, plus a few general entries */
  seed(){
    const out = [];
    let n = 0;
    const ratings = [5, 4, 5, 4, 3, 5, 4, 5];
    const menteeSays = [
      'Really clear advice and great examples. I left the session knowing exactly what to do next.',
      'Helpful session. I would like a little more time for questions next time.',
      'Thoughtful feedback on my work, it gave me a lot of confidence.',
      'Good conversation. The action items were practical and easy to follow.',
      'A bit rushed this time, but the key points were useful.'
    ];
    const mentorSays = [
      'Came well prepared and asked sharp questions. Great progress since the last session.',
      'Engaged and open to feedback. Keep up the steady practice.',
      'Strong effort this week. Next step is to apply the ideas in a real project.',
      'Good session. A little more preparation beforehand would help us go deeper.'
    ];
    const general = [
      ['e1', 'mentee', 5, 'Shobha is generous with her time and always gives honest, actionable feedback. I’ve learned a lot in a short time.', 9],
      ['e1', 'mentor', 4, 'Kiran takes feedback on board quickly and follows through on every task. I’d like to see more confidence when presenting.', 7]
    ];
    const at = (iso, plusHours) => new Date(new Date(iso).getTime() + plusHours * 36e5).toISOString();
    const add = (m, fromRole, rating, comment, createdAt) => {
      n += 1;
      out.push({ id:`fb_seed_${n}`, type:m ? 'session' : 'general', meetingId:m ? m.id : null, menteeId:m ? m.menteeId : m, mentorId:m ? m.mentorId : null,
        fromRole, rating, comment, createdAt, updatedAt:createdAt });
    };
    let i = 0;
    const completed = Meetings.all().filter(m => m.status === 'completed').sort(Meetings.byStart);
    /* The most recent completed session of each pair is left without feedback, so there is something to review */
    const latest = new Set();
    [...completed].reverse().forEach(m => { const k = `${m.menteeId}|${m.mentorId}`; if (!latest.has(k)) latest.add(k), latest.add(m.id); });
    completed.forEach(m => {
      const done = m.completedAt || new Date(MDate.start(m).getTime() + 36e5).toISOString();
      if (!latest.has(m.id)){
        if (i % 3 !== 2) add(m, 'mentee', ratings[i % ratings.length], menteeSays[i % menteeSays.length], at(done, 2));
        if (i % 4 === 0) add(m, 'mentor', ratings[(i + 3) % ratings.length], mentorSays[i % mentorSays.length], at(done, 5));
      }
      i += 1;
    });
    general.forEach(([menteeId, fromRole, rating, comment, daysAgo]) => {
      const ms = Mentorships.activeForMentee(menteeId); if (!ms) return;
      n += 1;
      const t = new Date(Date.now() - daysAgo * 864e5).toISOString();
      out.push({ id:`fb_seed_${n}`, type:'general', meetingId:null, menteeId, mentorId:ms.mentorId, fromRole, rating, comment, createdAt:t, updatedAt:t });
    });
    this._mem = out;
    Store.set(this.KEYS.feedback, out);
    Store.set(this.KEYS.seed, this.VERSION);
  }
};

/* ---------- Feedback ---------- */
const Feedback = {
  all(){ return FeedbackDB.read(); },
  get(id){ return this.all().find(f => f.id === id) || null; },
  isMine(f, actor){ return (actor.role === 'mentor' && f.fromRole === 'mentor' && f.mentorId === actor.mentorId) || (actor.role === 'mentee' && f.fromRole === 'mentee' && f.menteeId === actor.menteeId); },
  isAboutMe(f, actor){ return (actor.role === 'mentor' && f.fromRole === 'mentee' && f.mentorId === actor.mentorId) || (actor.role === 'mentee' && f.fromRole === 'mentor' && f.menteeId === actor.menteeId); },
  canView(f, actor){ return this.isMine(f, actor) || this.isAboutMe(f, actor); },
  visible(actor = currentActor()){ return this.all().filter(f => this.canView(f, actor)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)); },
  given(actor = currentActor()){ return this.visible(actor).filter(f => this.isMine(f, actor)); },
  received(actor = currentActor()){ return this.visible(actor).filter(f => this.isAboutMe(f, actor)); },
  forMeeting(meetingId){ return this.all().filter(f => f.meetingId === meetingId); },
  mineForMeeting(meetingId, actor = currentActor()){ return this.forMeeting(meetingId).find(f => this.isMine(f, actor)) || null; },
  average(list){ return list.length ? Math.round(list.reduce((s, f) => s + f.rating, 0) / list.length * 10) / 10 : 0; },

  /* Completed meetings the actor took part in and has not given feedback on yet (newest first) */
  awaiting(actor = currentActor()){
    if (actor.role !== 'mentor' && actor.role !== 'mentee') return [];
    return Meetings.visible(actor).filter(m => m.status === 'completed' && !this.mineForMeeting(m.id, actor))
      .filter(m => GDate.until(m.date) >= -30)   // recent sessions only; older ones can still get general feedback
      .filter(m => { const ms = Mentorships.activeForMentee(m.menteeId); return !!ms && ms.mentorId === m.mentorId; })
      .sort((a, b) => Meetings.byStart(b, a));
  },
  /* People the actor can give general feedback to */
  recipientsFor(actor = currentActor()){
    if (actor.role === 'mentor') return GoalAccess.menteesFor(actor).map(m => ({ menteeId:m.id, mentorId:actor.mentorId, name:m.name }));
    if (actor.role === 'mentee'){ const ms = Mentorships.activeForMentee(actor.menteeId); const mr = ms && getMentor(ms.mentorId); return mr ? [{ menteeId:actor.menteeId, mentorId:mr.id, name:mr.name }] : []; }
    return [];
  },

  validate(d){
    const rating = Number(d.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return fail('Choose a star rating from 1 to 5.');
    const comment = String(d.comment || '').trim();
    if (comment.length < 5) return { ok:false, error:'Add a short comment (at least 5 characters).', field:'comment' };
    if (comment.length > FEEDBACK_COMMENT_MAX) return { ok:false, error:`Keep the comment under ${FEEDBACK_COMMENT_MAX} characters.`, field:'comment' };
    return null;
  },

  create(d, actor = currentActor()){
    if (actor.role !== 'mentor' && actor.role !== 'mentee') return fail('Only mentors and mentees can give feedback.');
    const bad = this.validate(d); if (bad) return bad;
    let menteeId, mentorId, meetingId = null;
    if (d.meetingId){
      const m = Meetings.get(d.meetingId);
      if (!m || !MeetingAccess.canView(m, actor) || !MeetingAccess.isParticipant(m, actor)) return fail('You can only give feedback on your own meetings.');
      if (m.status !== 'completed') return fail('Session feedback is available once a meeting is completed.');
      if (this.mineForMeeting(m.id, actor)) return fail('You have already given feedback on this meeting. Edit it instead.');
      menteeId = m.menteeId; mentorId = m.mentorId; meetingId = m.id;
    } else {
      const to = this.recipientsFor(actor).find(r => actor.role === 'mentor' ? r.menteeId === d.menteeId : true);
      if (!to) return fail(actor.role === 'mentor' ? 'Choose one of your active mentees.' : 'You need an active mentor to give feedback.');
      menteeId = to.menteeId; mentorId = to.mentorId;
    }
    const t = stamp();
    const f = { id:uid('fb'), type:meetingId ? 'session' : 'general', meetingId, menteeId, mentorId, fromRole:actor.role, rating:Number(d.rating), comment:String(d.comment).trim(), createdAt:t, updatedAt:t };
    FeedbackDB.write(this.all().concat(f));
    return { ok:true, feedback:f };
  },
  update(id, d, actor = currentActor()){
    const list = this.all(), f = list.find(x => x.id === id);
    if (!f) return fail('This feedback no longer exists.');
    if (!this.isMine(f, actor)) return fail('You can only edit feedback that you wrote.');
    const bad = this.validate(d); if (bad) return bad;
    Object.assign(f, { rating:Number(d.rating), comment:String(d.comment).trim(), updatedAt:stamp() });
    FeedbackDB.write(list);
    return { ok:true, feedback:f };
  },
  remove(id, actor = currentActor()){
    const f = this.get(id);
    if (!f) return fail('This feedback no longer exists.');
    if (!this.isMine(f, actor)) return fail('You can only delete feedback that you wrote.');
    FeedbackDB.write(this.all().filter(x => x.id !== id));
    return { ok:true };
  }
};
