/* Stage 6 – Task management: data layer.
   Tasks are stored in IndexedDB through Store (frontend-only demo; not real security). Nothing here uses localStorage.
   Dates are stored as local calendar dates ("YYYY-MM-DD"); timestamps are ISO strings.
   Tasks can be linked to a goal of the same mentee (goalId), which keeps them connected to the Stage 5 goals. */

const TASK_STATUS = {
  'pending':    { label:'Pending',     tone:'amber',  icon:'clock' },
  'in-progress':{ label:'In progress', tone:'indigo', icon:'loader' },
  'completed':  { label:'Completed',   tone:'green',  icon:'check-circle-2' }
};
const TASK_OVERDUE = { label:'Overdue', tone:'red' };
const TASK_PRIORITY = { High:{ tone:'red', rank:0 }, Medium:{ tone:'amber', rank:1 }, Low:{ tone:'', rank:2 } };
const TASK_CATEGORIES = {
  'Learning':   { icon:'book-open',      tone:'indigo' },
  'Project':    { icon:'folder-kanban',  tone:'sky' },
  'Practice':   { icon:'dumbbell',       tone:'green' },
  'Research':   { icon:'search',         tone:'amber' },
  'Review':     { icon:'clipboard-check',tone:'indigo' },
  'Networking': { icon:'users',          tone:'green' },
  'Other':      { icon:'shapes',         tone:'' }
};

/* ---------- Persistence ---------- */
const TaskDB = {
  KEYS:{ tasks:'mentorly.tasks', seed:'mentorly.tasksSeed', view:'mentorly.taskView' },
  VERSION:'stage6-v1',
  _mem:[],   // fallback if stored data is missing or corrupt
  isDataKey(k){ return k === this.KEYS.tasks || k === this.KEYS.seed; },
  read(){
    const v = Store.get(this.KEYS.tasks);
    return Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : this._mem;
  },
  write(list){ this._mem = list; Store.set(this.KEYS.tasks, list); },
  init(){ if (Store.get(this.KEYS.seed) !== this.VERSION) this.seed(); },
  reset(){ this.seed(); },

  /* Builds sample tasks from the earlier mentee data, linked to the matching Stage 5 goals */
  seed(){
    const ago = d => new Date(Date.now() - d * 864e5).toISOString();
    const tasks = [];
    let n = 0;
    const guessCategory = title => {
      const t = title.toLowerCase();
      if (/review|audit|feedback/.test(t)) return 'Review';
      if (/rehears|record|practi|mock|run /.test(t)) return 'Practice';
      if (/learn|read|study|tutorial|react|install|tooling/.test(t)) return 'Learning';
      if (/collect|schedule|research|list|ask|get |pick/.test(t)) return 'Research';
      if (/build|draft|write|outline|add|define|prepare|update|set up/.test(t)) return 'Project';
      return 'Other';
    };
    const add = (menteeId, mentorId, title, goalLabel, dueOffset, priority, status, doneAgo) => {
      const goal = goalLabel ? Goals.forMentee(menteeId).find(g => g.title.toLowerCase().includes(String(goalLabel).toLowerCase())) : null;
      const done = status === 'completed';
      const created = Math.max(4, (dueOffset < 0 ? -dueOffset : 0) + 7);
      n += 1;
      tasks.push({
        id:`task_seed_${n}`, menteeId, mentorId, goalId:goal ? goal.id : null, title,
        description:goal ? `A step toward “${goal.title}”. Update the status as you make progress and ask your mentor if anything is unclear.` : 'Assigned by your mentor. Update the status as you make progress.',
        category:guessCategory(title), priority, status, dueDate:GDate.offset(dueOffset),
        createdAt:ago(created), updatedAt:ago(done ? doneAgo : 1 + (n % 3)), completedAt:done ? ago(doneAgo) : null
      });
    };

    MENTEES.forEach(mentee => {
      const ms = Mentorships.activeForMentee(mentee.id);
      if (!ms) return;
      (mentee.tasks || []).forEach((t, i) =>
        add(mentee.id, ms.mentorId, t.title, t.goal, t.dueOffset, t.priority, i === 0 && t.dueOffset >= 0 ? 'in-progress' : 'pending'));
    });
    /* [menteeId, title, goal label, due offset, priority, status, completed N days ago] */
    [
      ['e1', 'Pick three case studies',       'Portfolio review',    -8, 'High',   'completed', 2],
      ['e1', 'Set up React project tooling',  'React fundamentals',  -5, 'Medium', 'completed', 1],
      ['e1', 'Write talk opening',            'Team talk',           -3, 'Medium', 'completed', 0],
      ['e1', 'Outline talk key messages',     'Team talk',           -6, 'High',   'completed', 4],
      ['e1', 'Update case study images',      'Portfolio review',    -2, 'Medium', 'pending'],
      ['e1', 'Read mentor feedback notes',    'Portfolio review',     3, 'Low',    'in-progress'],
      ['e2', 'Pick campaign metrics',         'Campaign review',     -9, 'High',   'completed', 3],
      ['e3', 'Ask peers for feedback',        'Promotion case',      -7, 'Medium', 'completed', 5],
      ['e4', 'Collect interview questions',   'Promotion interview', -10,'Low',    'completed', 6],
      ['e5', 'Define token scale',            'Design tokens',       -6, 'Medium', 'completed', 2],
      ['e6', 'List key stakeholders',         'Stakeholder updates', -12,'Low',    'completed', 8]
    ].forEach(([menteeId, title, goal, due, priority, status, doneAgo]) => {
      const ms = Mentorships.activeForMentee(menteeId);
      if (ms) add(menteeId, ms.mentorId, title, goal, due, priority, status, doneAgo);
    });

    this._mem = tasks;
    Store.set(this.KEYS.tasks, tasks);
    Store.set(this.KEYS.seed, this.VERSION);
  }
};

/* ---------- Permissions ----------
   Mentor: creates, edits, reassigns and deletes tasks for their active mentees, and can track them.
   Mentee: sees their own tasks, updates the status and marks them completed.
   Admin: no task pages; the dashboard shows programme-wide totals. */
const TaskAccess = {
  canManage(t, actor){ return actor.role === 'mentor' && t.mentorId === actor.mentorId && GoalAccess.mentorOf(t.menteeId, actor); },
  canTrack(t, actor){ return GoalAccess.isMentee(t.menteeId, actor) || this.canManage(t, actor); },
  canView(t, actor){ return this.canTrack(t, actor); },
  menteesFor(actor){ return actor.role === 'mentor' ? GoalAccess.menteesFor(actor) : []; }
};

/* ---------- Tasks ---------- */
const Tasks = {
  all(){ return TaskDB.read(); },
  get(id){ return this.all().find(t => t.id === id) || null; },
  visible(actor = currentActor()){ return this.all().filter(t => TaskAccess.canView(t, actor)); },
  forMentee(menteeId){ return this.all().filter(t => t.menteeId === menteeId); },
  forGoal(goalId){ return this.all().filter(t => t.goalId === goalId); },
  isOpen(t){ return t.status !== 'completed'; },
  isOverdue(t){ return t.status !== 'completed' && GDate.until(t.dueDate) < 0; },
  byDue(a, b){ return a.dueDate.localeCompare(b.dueDate) || TASK_PRIORITY[a.priority].rank - TASK_PRIORITY[b.priority].rank || a.title.localeCompare(b.title); },

  validate(d, prev){
    const title = String(d.title || '').trim();
    if (!title) return 'Enter a task title.';
    if (title.length > 80) return 'Keep the title under 80 characters.';
    if (String(d.description || '').length > 500) return 'Keep the description under 500 characters.';
    if (!d.menteeId) return 'Choose a mentee.';
    if (!TASK_CATEGORIES[d.category]) return 'Choose a category.';
    if (!TASK_PRIORITY[d.priority]) return 'Choose a priority.';
    if (!TASK_STATUS[d.status]) return 'Choose a status.';
    if (!GDate.valid(d.dueDate)) return 'Choose a due date.';
    if ((!prev || prev.dueDate !== d.dueDate) && d.status !== 'completed' && GDate.until(d.dueDate) < 0) return 'The due date can’t be in the past.';
    return null;
  },
  /* A task may only link to a goal that belongs to the same mentee */
  _goalId(goalId, menteeId){ const g = goalId ? Goals.get(goalId) : null; return g && g.menteeId === menteeId ? g.id : null; },
  /* Keeps status and completion time consistent */
  _normalize(t, prev){
    t.completedAt = t.status === 'completed' ? ((prev && prev.status === 'completed' && prev.completedAt) || stamp()) : null;
    t.updatedAt = stamp();
    return t;
  },

  create(d, actor = currentActor()){
    if (actor.role !== 'mentor') return fail('Only mentors can assign tasks.');
    if (!GoalAccess.mentorOf(d.menteeId, actor)) return fail('Choose one of your active mentees.');
    const err = this.validate(d, null); if (err) return fail(err);
    const t = this._normalize({
      id:uid('task'), menteeId:d.menteeId, mentorId:actor.mentorId, goalId:this._goalId(d.goalId, d.menteeId),
      title:d.title.trim(), description:String(d.description || '').trim(), category:d.category, priority:d.priority,
      status:d.status, dueDate:d.dueDate, createdAt:stamp(), completedAt:null
    });
    TaskDB.write(this.all().concat(t));
    return { ok:true, task:t };
  },
  update(id, d, actor = currentActor()){
    const list = this.all(), t = list.find(x => x.id === id);
    if (!t) return fail('This task no longer exists.');
    if (!TaskAccess.canManage(t, actor)) return fail('Only the mentor who assigned this task can edit it.');
    const next = { ...t, ...d };
    if (!GoalAccess.mentorOf(next.menteeId, actor)) return fail('Choose one of your active mentees.');
    const err = this.validate(next, t); if (err) return fail(err);
    const prev = { ...t };
    Object.assign(t, this._normalize({
      ...next, title:next.title.trim(), description:String(next.description || '').trim(),
      mentorId:actor.mentorId, goalId:this._goalId(next.goalId, next.menteeId)
    }, prev));
    TaskDB.write(list);
    return { ok:true, task:t, reassigned:prev.menteeId !== t.menteeId };
  },
  setStatus(id, status, actor = currentActor()){
    const list = this.all(), t = list.find(x => x.id === id);
    if (!t) return fail('This task no longer exists.');
    if (!TaskAccess.canTrack(t, actor)) return fail('You can’t update this task.');
    if (!TASK_STATUS[status]) return fail('Choose a valid status.');
    if (t.status === status) return { ok:true, task:t, changed:false };
    const prev = { ...t };
    t.status = status;
    this._normalize(t, prev);
    TaskDB.write(list);
    return { ok:true, task:t, changed:true, completed:status === 'completed' };
  },
  complete(id, actor = currentActor()){
    const t = this.get(id);
    if (!t) return fail('This task no longer exists.');
    if (t.status === 'completed') return fail('This task is already completed.');
    return this.setStatus(id, 'completed', actor);
  },
  reopen(id, actor = currentActor()){
    const t = this.get(id);
    if (!t) return fail('This task no longer exists.');
    if (t.status !== 'completed') return fail('This task isn’t completed.');
    return this.setStatus(id, 'in-progress', actor);
  },
  remove(id, actor = currentActor()){
    const t = this.get(id);
    if (!t) return fail('This task no longer exists.');
    if (!TaskAccess.canManage(t, actor)) return fail('Only the mentor who assigned this task can delete it.');
    TaskDB.write(this.all().filter(x => x.id !== id));
    return { ok:true };
  },
  /* Called when a goal is deleted: its tasks stay, just unlinked */
  _unlinkGoal(goalId){
    const list = this.all(); let touched = false;
    list.forEach(t => { if (t.goalId === goalId){ t.goalId = null; touched = true; } });
    if (touched) TaskDB.write(list);
  }
};

/* ---------- Statistics (feed the dashboards, task page and activity feed) ---------- */
const TaskStats = {
  summary(tasks){
    const open = tasks.filter(t => Tasks.isOpen(t)), overdue = open.filter(t => GDate.until(t.dueDate) < 0);
    const completed = tasks.length - open.length;
    return {
      total:tasks.length, open:open.length, completed, overdue:overdue.length,
      pending:tasks.filter(t => t.status === 'pending').length, inProgress:tasks.filter(t => t.status === 'in-progress').length,
      dueSoon:open.filter(t => { const n = GDate.until(t.dueDate); return n >= 0 && n <= 7; }).length,
      dueWeek:open.filter(t => GDate.until(t.dueDate) <= 7).length,   // includes anything already overdue
      pct:tasks.length ? Math.round(completed / tasks.length * 100) : 0
    };
  },
  /* Mutually exclusive buckets for charts: overdue tasks are not also counted as pending / in progress */
  buckets(tasks){
    const late = t => Tasks.isOverdue(t);
    return {
      completed:tasks.filter(t => t.status === 'completed').length,
      inProgress:tasks.filter(t => t.status === 'in-progress' && !late(t)).length,
      pending:tasks.filter(t => t.status === 'pending' && !late(t)).length,
      overdue:tasks.filter(late).length
    };
  },
  /* Tasks completed on each day of the current week (Monday first) */
  weekly(tasks){
    const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], completed = [0, 0, 0, 0, 0, 0, 0];
    const todayIdx = (new Date().getDay() + 6) % 7;
    const monday = new Date(); monday.setHours(0, 0, 0, 0); monday.setDate(monday.getDate() - todayIdx);
    tasks.forEach(t => {
      if (!t.completedAt) return;
      const idx = Math.floor((new Date(t.completedAt) - monday) / 864e5);
      if (idx >= 0 && idx < 7) completed[idx] += 1;
    });
    const done = completed.reduce((s, x) => s + x, 0);
    const left = tasks.filter(t => Tasks.isOpen(t) && GDate.until(t.dueDate) <= 6 - todayIdx).length;
    const target = done + left;
    return { labels, completed, done, target, todayIdx, pct:target ? Math.min(100, Math.round(done / target * 100)) : 0 };
  },
  /* Task events involving the actor, shaped like the dashboard activity items */
  events(actor){
    const ev = [], role = actor.role, q = t => `“${t}”`;
    Tasks.all().filter(t => role === 'admin' || TaskAccess.canView(t, actor)).forEach(t => {
      const mentee = getMentee(t.menteeId), mentor = getMentor(t.mentorId); if (!mentee) return;
      const mentorName = mentor ? mentor.name : 'Your mentor', meta = at => `${t.category} · ${MentorshipStats.ago(at)}`;
      ev.push({ at:t.createdAt, initials:mentee.initials, badge:'Task', tone:'indigo', meta:meta(t.createdAt),
        title:role === 'mentor' ? `You assigned ${q(t.title)} to ${mentee.name}` : role === 'mentee' ? `${mentorName} assigned you ${q(t.title)}` : `${mentorName} assigned ${q(t.title)} to ${mentee.name}` });
      if (t.completedAt) ev.push({ at:t.completedAt, initials:mentee.initials, badge:'Task', tone:'green', meta:meta(t.completedAt),
        title:`${role === 'mentee' ? 'You' : mentee.name} completed ${q(t.title)}` });
    });
    return ev;
  }
};

/* ---------- Integration with earlier stages ---------- */
/* Task events join the activity feed */
(() => {
  const before = MentorshipStats.recent.bind(MentorshipStats);
  MentorshipStats.recent = (actor, limit = 4) =>
    before(actor, 500).concat(TaskStats.events(actor)).sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, limit);
})();

/* Deleting a goal keeps its tasks but unlinks them */
(() => {
  const removeGoal = Goals.remove.bind(Goals);
  Goals.remove = (id, actor) => { const res = removeGoal(id, actor); if (res.ok) Tasks._unlinkGoal(id); return res; };
})();

/* My Mentees / My Mentor now show live tasks instead of the Stage 4 sample list */
(() => {
  const before = MenteeProgress.of.bind(MenteeProgress);
  MenteeProgress.of = mentee => {
    const p = before(mentee);
    if (!mentee) return p;
    const a = currentActor(), mine = Tasks.forMentee(mentee.id).filter(t => a.role === 'admin' || TaskAccess.canView(t, a));
    p.tasks = mine;
    p.openTasks = mine.filter(t => Tasks.isOpen(t)).sort(Tasks.byDue).map(t => {
      const g = t.goalId ? Goals.get(t.goalId) : null;
      return { id:t.id, title:t.title, goal:g ? g.title : 'No linked goal', dueOffset:GDate.until(t.dueDate), priority:t.priority, status:t.status };
    });
    return p;
  };
})();
