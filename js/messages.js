/* Stage 8 – Messaging: data layer.
   Messages are stored in IndexedDB through Store (frontend-only demo; there is no server and nothing is real-time).
   A conversation exists for every mentor–mentee pair that has a mentorship (active or ended); it is derived from
   the mentorship data, so there is nothing extra to keep in sync. Ended mentorships keep their history but become read-only.
   Replies from the "other person" are simulated locally (see Messages.autoReply). Nothing here uses localStorage. */

const MESSAGE_MAX = 1000;

/* ---------- Persistence ---------- */
const MessageDB = {
  KEYS:{ messages:'mentorly.messages', seed:'mentorly.messagesSeed' },
  VERSION:'stage8-v1',
  _mem:[],   // fallback if stored data is missing or corrupt
  isDataKey(k){ return k === this.KEYS.messages || k === this.KEYS.seed; },
  read(){
    const v = Store.get(this.KEYS.messages);
    return Array.isArray(v) ? v.filter(x => x && typeof x === 'object' && typeof x.text === 'string') : this._mem;
  },
  write(list){ this._mem = list; Store.set(this.KEYS.messages, list); },
  init(){ if (Store.get(this.KEYS.seed) !== this.VERSION) this.seed(); },
  reset(){ this.seed(); },

  /* Sample conversations for every mentorship. A few end with unread messages so badges have something to show. */
  seed(){
    const out = [];
    let n = 0;
    const at = hoursAgo => new Date(Date.now() - hoursAgo * 36e5).toISOString();
    /* [sender, text, hours ago]; {m} = mentor first name, {e} = mentee first name, {f} = mentee focus */
    const scripts = {
      A:[['mentee', 'Hi {m}, thanks for accepting my request! I’m excited to get started.', 480],
         ['mentor', 'Welcome, {e}! Let’s begin with a quick chat about your goals. Does Tuesday work?', 478],
         ['mentee', 'Tuesday works well. I’d like to focus on {f}.', 470],
         ['mentor', 'Great. Bring two or three examples of work you’re proud of and we’ll build from there.', 469],
         ['mentee', 'I’ve gathered some examples, I’ll bring them to our next session.', 120],
         ['mentor', 'Perfect. I added a couple of tasks to your list, take a look when you have a minute.', 20]],
      B:[['mentor', 'Hi {e}, how are you getting on with the plan we agreed?', 96],
         ['mentee', 'Good, I’ve been practising most days. It’s getting easier.', 90],
         ['mentor', 'Glad to hear it. Keep a short note of what works, we’ll review it together.', 89],
         ['mentee', 'Will do. I finished the first draft today.', 6],
         ['mentee', 'Could you take a look before our next session?', 5.5]],
      C:[['mentee', 'Hi {m}, could we move our session to later in the week?', 72],
         ['mentor', 'Sure, send me a couple of times that work for you.', 70],
         ['mentee', 'Thursday afternoon or Friday morning would be ideal.', 4]],
      D:[['mentor', 'Welcome aboard, {e}! Let me know what you’d like to cover first.', 300],
         ['mentee', 'Thanks {m}! I’d like to start with {f}.', 296],
         ['mentor', 'Sounds good. We’ll set a couple of goals in our first session.', 295]]
    };
    const pick = { e1:'A', e2:'B', e3:'C', e4:'C' };
    const unreadRole = { A:'mentor', B:'mentee', C:'mentee' };   // the tail of these scripts is unread by the recipient
    const unreadCount = { A:1, B:2, C:1 };
    const first = name => String(name).split(' ')[0];
    const seen = new Set();
    Mentorships.all().forEach(ms => {
      const mentee = getMentee(ms.menteeId), mentor = getMentor(ms.mentorId); if (!mentee || !mentor) return;
      const convId = Messages.convId(ms.menteeId, ms.mentorId); if (seen.has(convId)) return; seen.add(convId);
      const key = pick[ms.menteeId] || 'D', script = scripts[key];
      script.forEach(([sender, text, hours], i) => {
        const tailUnread = ms.status === 'active' && i >= script.length - unreadCount[key] && unreadRole[key] === sender;
        n += 1;
        out.push({ id:`msg_seed_${n}`, convId, senderRole:sender, senderId:sender === 'mentor' ? ms.mentorId : ms.menteeId,
          text:text.replace('{m}', first(mentor.name)).replace('{e}', first(mentee.name)).replace('{f}', String(mentee.focus || 'my goals').toLowerCase()),
          createdAt:at(hours), readAt:tailUnread ? null : at(Math.max(0, hours - 1)) });
      });
    });
    this._mem = out;
    Store.set(this.KEYS.messages, out);
    Store.set(this.KEYS.seed, this.VERSION);
  }
};

/* ---------- Canned replies for the local simulation ---------- */
const AUTO_REPLIES = {
  mentor:{
    greet:['Hi {name}! Good to hear from you.', 'Hello {name}, hope your week is going well.'],
    thanks:['You’re very welcome!', 'Happy to help. Keep me posted.'],
    question:['Good question. Let’s talk it through in our next session, but my short answer is to start small and iterate.', 'That’s worth digging into. Can you share what you’ve tried so far?'],
    other:['Thanks for the update, that sounds like solid progress.', 'Great, thanks for letting me know. Let’s pick it up in our next session.', 'Nice work. Keep going and tell me if you get stuck.', 'Understood. I’ll take a look and get back to you soon.']
  },
  mentee:{
    greet:['Hi {name}! Thanks for reaching out.', 'Hello {name}, good to hear from you.'],
    thanks:['Thank you, that really helps!', 'Thanks so much, I appreciate it.'],
    question:['Good question. Let me think about it and come back to you tomorrow.', 'I’m not sure yet. Could we go through it together in our next session?'],
    other:['Thanks, that makes sense. I’ll work on it this week.', 'Got it, I’ll make a start today.', 'Sounds good. I’ll update you once it’s done.', 'Thank you for the feedback, I’ll act on it.']
  }
};

/* ---------- Conversations and messages ---------- */
const Messages = {
  convId(menteeId, mentorId){ return `cv_${menteeId}_${mentorId}`; },
  all(){ return MessageDB.read(); },
  forConv(convId){ return this.all().filter(m => m.convId === convId).sort((a, b) => a.createdAt.localeCompare(b.createdAt)); },

  /* Pairs the actor takes part in: one conversation per mentor–mentee pair, active ones first */
  _pairs(actor){
    let list = [];
    if (actor.role === 'mentor') list = Mentorships.forMentor(actor.mentorId, false);
    else if (actor.role === 'mentee') list = Mentorships.forMentee(actor.menteeId);
    const byId = new Map();
    list.forEach(ms => {
      const id = this.convId(ms.menteeId, ms.mentorId), prev = byId.get(id);
      if (!prev || (ms.status === 'active' && prev.status !== 'active')) byId.set(id, ms);
    });
    return [...byId.values()];
  },
  conversation(convId, actor = currentActor()){
    const ms = this._pairs(actor).find(x => this.convId(x.menteeId, x.mentorId) === convId);
    return ms ? { id:convId, menteeId:ms.menteeId, mentorId:ms.mentorId, active:ms.status === 'active', startedAt:ms.startedAt } : null;
  },
  /* The actor's conversations with last message and unread count, most recent first */
  conversationsFor(actor = currentActor()){
    const all = this.all();
    return this._pairs(actor).map(ms => {
      const id = this.convId(ms.menteeId, ms.mentorId), msgs = all.filter(m => m.convId === id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      return { id, menteeId:ms.menteeId, mentorId:ms.mentorId, active:ms.status === 'active', startedAt:ms.startedAt, last:msgs[msgs.length - 1] || null, total:msgs.length,
        unread:msgs.filter(m => this._isUnread(m, actor)).length };
    }).sort((a, b) => (b.last ? b.last.createdAt : b.startedAt).localeCompare(a.last ? a.last.createdAt : a.startedAt));
  },
  _isUnread(m, actor){ return !m.readAt && m.senderRole !== actor.role && (actor.role === 'mentor' || actor.role === 'mentee'); },
  unreadCount(actor = currentActor()){ return this.conversationsFor(actor).reduce((s, c) => s + c.unread, 0); },
  /* Newest messages across all conversations (dashboard) */
  recent(actor = currentActor(), limit = 4){ return this.conversationsFor(actor).filter(c => c.last).slice(0, limit); },

  validate(text){
    const t = String(text || '').trim();
    if (!t) return 'Type a message first.';
    if (t.length > MESSAGE_MAX) return `Keep messages under ${MESSAGE_MAX} characters.`;
    return null;
  },

  /* Internal: the only place a message is created, so notifications can hook in once */
  _add(conv, senderRole, text){
    const msg = { id:uid('msg'), convId:conv.id, senderRole, senderId:senderRole === 'mentor' ? conv.mentorId : conv.menteeId, text:String(text).trim(), createdAt:stamp(), readAt:null };
    MessageDB.write(this.all().concat(msg));
    return { ok:true, message:msg, conversation:conv };
  },
  send(convId, text, actor = currentActor()){
    if (actor.role !== 'mentor' && actor.role !== 'mentee') return fail('Only mentors and mentees can send messages.');
    const conv = this.conversation(convId, actor);
    if (!conv) return fail('This conversation isn’t available.');
    if (!conv.active) return fail('This mentorship has ended, so you can no longer send messages here.');
    const err = this.validate(text); if (err) return fail(err);
    return this._add(conv, actor.role, text);
  },
  /* Mark everything the other person sent as read; returns how many messages changed */
  markRead(convId, actor = currentActor()){
    if (!this.conversation(convId, actor)) return 0;
    const list = this.all(); let n = 0;
    list.forEach(m => { if (m.convId === convId && this._isUnread(m, actor)){ m.readAt = stamp(); n += 1; } });
    if (n) MessageDB.write(list);
    return n;
  },

  /* Simulation: the other person answers the last message. No server involved; the text comes from a small canned set. */
  autoReply(convId, lastText, actor = currentActor()){
    const conv = this.conversation(convId, actor);
    if (!conv || !conv.active) return fail('No reply.');
    const from = actor.role === 'mentor' ? 'mentee' : 'mentor', pool = AUTO_REPLIES[from], t = String(lastText || '');
    const kind = /\bthank/i.test(t) ? 'thanks' : /\?/.test(t) ? 'question' : /^\s*(hi|hello|hey)\b/i.test(t) ? 'greet' : 'other';
    const list = pool[kind], text = list[(t.length + Date.now()) % list.length]
      .replace('{name}', String((actor.role === 'mentor' ? getMentor(conv.mentorId) : getMentee(conv.menteeId)).name).split(' ')[0]);
    return this._add(conv, from, text);
  }
};
