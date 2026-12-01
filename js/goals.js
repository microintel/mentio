/* Stage 5 – Goals & skill roadmaps: data layer.
   Goals, roadmaps and milestones are stored in IndexedDB through Store (frontend-only demo; not real security).
   Dates are stored as local calendar dates ("YYYY-MM-DD"); timestamps are ISO strings. */

const GOAL_CATEGORIES = {
  'Academic':             { icon:'graduation-cap', tone:'indigo' },
  'Career':               { icon:'briefcase',      tone:'green' },
  'Technical':            { icon:'code-2',         tone:'sky' },
  'Personal development': { icon:'sprout',         tone:'amber' },
  'Other':                { icon:'shapes',         tone:'' }
};
const GOAL_STATUS = {
  'not-started':{ label:'Not started', tone:'' },
  'in-progress':{ label:'In progress', tone:'indigo' },
  'on-hold':    { label:'On hold',     tone:'amber' },
  'completed':  { label:'Completed',   tone:'green' }
};
const GOAL_OVERDUE = { label:'Overdue', tone:'red' };
const GOAL_PRIORITY = { High:{ tone:'red', rank:0 }, Medium:{ tone:'amber', rank:1 }, Low:{ tone:'', rank:2 } };
const SKILL_CATEGORIES = ['Technical skills', 'Design', 'Communication', 'Leadership', 'Business & strategy', 'Career skills', 'Personal effectiveness', 'Other'];

/* ---------- Date helpers (calendar dates, local time) ---------- */
const GDate = {
  pad:n => String(n).padStart(2, '0'),
  iso(d){ return `${d.getFullYear()}-${this.pad(d.getMonth() + 1)}-${this.pad(d.getDate())}`; },
  today(){ return this.iso(new Date()); },
  parse(s){ const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); },
  valid(s){ return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && this.iso(this.parse(s)) === s; },
  offset(days){ const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + days); return this.iso(d); },
  /* Whole days from today until the date (negative = in the past) */
  until(s){ const t = new Date(); t.setHours(0, 0, 0, 0); return Math.round((this.parse(s) - t) / 864e5); },
  fmt(s){ return s ? this.parse(s).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' }) : '–'; },
  short(s){ return s ? this.parse(s).toLocaleDateString('en-US', { month:'short', day:'numeric' }) : '–'; },
  /* "Due in 5 days", "Due today", "3 days overdue" */
  rel(s, prefix = 'Due'){
    const n = this.until(s);
    return n === 0 ? `${prefix} today` : n === 1 ? `${prefix} tomorrow` : n > 1 ? `${prefix} in ${n} days` : `${Math.abs(n)} ${Math.abs(n) === 1 ? 'day' : 'days'} overdue`;
  }
};

/* ---------- Persistence ---------- */
const GoalDB = {
  KEYS:{ goals:'mentorly.goals', roadmaps:'mentorly.roadmaps', seed:'mentorly.goalsSeed' },
  VERSION:'stage5-v2',
  _mem:{ goals:[], roadmaps:[] },
  isDataKey(k){ return k === this.KEYS.goals || k === this.KEYS.roadmaps || k === this.KEYS.seed; },
  read(name){
    const v = Store.get(this.KEYS[name]);
    return Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : this._mem[name];
  },
  write(name, list){ this._mem[name] = list; Store.set(this.KEYS[name], list); },
  init(){ if (Store.get(this.KEYS.seed) !== this.VERSION) this.seed(); },
  reset(){ this.seed(); },

  /* Builds the sample goals and roadmaps from the Stage 4 mentee data */
  seed(){
    const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const now = new Date(); now.setHours(0, 0, 0, 0);
    const monthDay = label => { const [mo, dy] = label.split(' '); return [MONTHS.indexOf(mo), Number(dy)]; };
    const nextOccurrence = label => { const [m, d] = monthDay(label); let x = new Date(now.getFullYear(), m, d); if (x < now) x = new Date(now.getFullYear() + 1, m, d); return x; };
    const lastOccurrence = label => { const [m, d] = monthDay(label); let x = new Date(now.getFullYear(), m, d); if (x > now) x = new Date(now.getFullYear() - 1, m, d); return x; };
    const shift = (date, days) => { const x = new Date(date); x.setDate(x.getDate() + days); return GDate.iso(x); };
    const stampAt = isoDate => `${isoDate}T09:00:00.000Z`;
    const CAT = { Career:'Career', Speaking:'Personal development', Skills:'Technical', Leadership:'Career', Communication:'Personal development', Craft:'Other', Sales:'Career' };
    const DESC = {
      'Finish placement preparation plan':'Build and follow a full placement preparation plan with my mentor: pick target companies, finish aptitude practice and complete mock tests and interviews.',
      'Present mini-project at symposium':'Prepare and deliver a clear 10-minute demo of my mini-project at the department symposium, then ask for feedback on structure and delivery.',
      'Master DSA: arrays, trees and graphs':'Work through arrays, linked lists, trees and graphs, and solve regular practice problems to build confidence for coding rounds.',
      'Update résumé and GitHub profile':'Refresh my résumé and GitHub profile so they reflect recent projects and the roles I am aiming for.',
      'Intro to Git and GitHub':'Learn the basics of Git and GitHub: commits, branches, pull requests and collaborating on a shared repository.',
      'Complete the NPTEL Python course':'Complete the online NPTEL Python programming course, one module a week.'
    };
    const goals = [], roadmaps = [];
    const mentorOf = menteeId => { const ms = Mentorships.activeForMentee(menteeId); return ms ? ms.mentorId : null; };

    MENTEES.forEach(mentee => {
      const extra = mentee.id === 'e1' ? [{ title:'Complete the NPTEL Python course', category:'Academic', progress:30, status:'active', due:'__plus60' }] : [];
      (mentee.goals || []).concat(extra).forEach((g, i) => {
        const done = g.status === 'completed';
        let deadline, start, completedAt = null;
        if (done){ const d = lastOccurrence(g.completedOn); deadline = GDate.iso(d); start = shift(d, -45); completedAt = stampAt(GDate.iso(d)); }
        else {
          const d = g.due === '__plus60' ? new Date(now.getTime() + 60 * 864e5) : nextOccurrence(g.due);
          deadline = GDate.iso(d); start = shift(d, -70);
        }
        const mentorId = mentorOf(mentee.id), byMentor = !!mentorId && i % 2 === 0;
        goals.push({
          id:`goal_seed_${mentee.id}_${i}`, menteeId:mentee.id,
          createdBy:byMentor ? 'mentor' : 'mentee', creatorId:byMentor ? mentorId : mentee.id,
          title:g.title, description:DESC[g.title] || `Working toward “${g.title}” with support from my mentor.`,
          category:g.category in GOAL_CATEGORIES ? g.category : (CAT[g.category] || 'Other'),
          startDate:start, deadline, priority:done ? 'Medium' : i === 0 ? 'High' : i === 1 ? 'Medium' : 'Low',
          status:done ? 'completed' : g.progress > 0 ? 'in-progress' : 'not-started', progress:done ? 100 : g.progress,
          createdAt:stampAt(start), updatedAt:completedAt || stampAt(GDate.offset(-(i + 1))), completedAt
        });
      });
    });
    /* Two sample goals that are past their deadline */
    [['goal_seed_e4_0', -3], ['goal_seed_e15_0', -2]].forEach(([id, days]) => { const g = goals.find(x => x.id === id); if (g) g.deadline = GDate.offset(days); });

    const road = (menteeId, goalTitle, title, skillCategory, description, byMentor, milestones) => {
      const goal = goals.find(g => g.menteeId === menteeId && g.title === goalTitle), mentorId = mentorOf(menteeId), mentor = byMentor && !!mentorId;
      const n = roadmaps.length;
      roadmaps.push({
        id:`road_seed_${n}`, menteeId, goalId:goal ? goal.id : null, title, description, skillCategory,
        createdBy:mentor ? 'mentor' : 'mentee', creatorId:mentor ? mentorId : menteeId,
        createdAt:stampAt(GDate.offset(-40)), updatedAt:stampAt(GDate.offset(-3)),
        milestones:milestones.map(([mTitle, mDesc, days, doneFlag], k) => ({
          id:`mile_seed_${n}_${k}`, title:mTitle, description:mDesc, deadline:GDate.offset(days),
          completed:!!doneFlag, completedAt:doneFlag ? stampAt(GDate.offset(days)) : null, addedBy:mentor ? 'mentor' : 'mentee'
        }))
      });
    };
    road('e1', 'Finish placement preparation plan', 'Placement readiness roadmap', 'Career skills', 'From a rough plan to being fully ready for campus placement drives.', true, [
      ['Shortlist target companies', 'Pick the companies and roles that match your strengths.', -30, 1],
      ['Complete aptitude practice sets', 'Finish quantitative and logical reasoning sets.', -10, 1],
      ['Get feedback on the résumé', 'Share drafts with two peers and review notes with Shobha.', 5, 0],
      ['Take three full-length mock tests', 'Simulate the real placement test environment.', 12, 0],
      ['Complete mock HR and technical interviews', 'Practise with your mentor and a peer.', 19, 0]]);
    road('e1', 'Master DSA: arrays, trees and graphs', 'DSA fundamentals', 'Technical skills', 'A step-by-step route from arrays to graphs with regular practice.', false, [
      ['Arrays and strings', 'Solve core problems on arrays and strings.', -21, 1],
      ['Linked lists and stacks', 'Implement and use them in small problems.', -7, 1],
      ['Trees and recursion', 'Understand traversals and recursion patterns.', 10, 0],
      ['Graphs and shortest paths', 'Implement BFS, DFS and Dijkstra.', 25, 0]]);
    road('e2', 'Deliver a 15-minute technical seminar', 'Confident presenter', 'Communication', 'Build a presentation habit: structure, slides and delivery.', true, [
      ['Outline the talk', 'Agree on three key messages.', -14, 1],
      ['Practice run with slides', 'Record a run-through and review pacing.', 4, 0],
      ['Present to the class', 'Deliver the seminar and collect feedback.', 17, 0]]);
    road('e3', 'Prepare GATE study plan', 'GATE preparation roadmap', 'Career skills', 'Syllabus coverage, mock tests and a clear revision schedule.', true, [
      ['List target subjects', 'Collect the syllabus and subject weightage.', -20, 1],
      ['Gather previous-year papers', 'Collect papers for the last ten years.', -5, 1],
      ['Complete the first syllabus pass', 'Finish one full pass of the core subjects.', 5, 0],
      ['Take a full-length mock test', 'Review mistakes and plan revision.', 11, 0]]);
    road('e5', 'Ship v1 of the college event web app', 'Web app build-out', 'Technical skills', 'Take the event web app from requirements to a deployed v1.', true, [
      ['Gather requirements', 'List the features and the users.', -25, 1],
      ['Design the database', 'Define tables and relationships.', -12, 1],
      ['Build the core pages', 'Login, event list and registration.', 8, 0],
      ['Write usage documentation', 'Document the setup and the API.', 16, 0]]);

    this._mem = { goals, roadmaps };
    Store.set(this.KEYS.goals, goals);
    Store.set(this.KEYS.roadmaps, roadmaps);
    Store.set(this.KEYS.seed, this.VERSION);
  }
};

/* ---------- Permissions ---------- */
const GoalAccess = {
  /* Mentor: the mentee must have this mentor as their active mentor */
  mentorOf(menteeId, actor){ if (actor.role !== 'mentor') return false; const ms = Mentorships.activeForMentee(menteeId); return !!ms && ms.mentorId === actor.mentorId; },
  isMentee(menteeId, actor){ return actor.role === 'mentee' && actor.menteeId === menteeId; },
  /* View, update progress, complete and reopen goals; complete milestones; add milestones as the mentor */
  canTrack(item, actor){ return actor.role === 'admin' ? false : this.isMentee(item.menteeId, actor) || this.mentorOf(item.menteeId, actor); },
  canView(item, actor){ return actor.role === 'admin' || this.canTrack(item, actor); },
  /* Edit or delete the goal / roadmap itself: only whoever created it */
  canEdit(item, actor){
    if (item.createdBy === 'mentee') return this.isMentee(item.menteeId, actor);
    return actor.role === 'mentor' && item.creatorId === actor.mentorId && this.mentorOf(item.menteeId, actor);
  },
  /* Add milestones: the mentor of the mentee, or the mentee on a roadmap they created themselves */
  canAddMilestone(r, actor){ return this.mentorOf(r.menteeId, actor) || (this.isMentee(r.menteeId, actor) && r.createdBy === 'mentee'); },
  canEditMilestone(r, m, actor){ return this.canEdit(r, actor) || (this.canTrack(r, actor) && m.addedBy === actor.role && (actor.role !== 'mentee' || r.createdBy === 'mentee')); },
  /* People a mentor may create goals for */
  menteesFor(actor){
    if (actor.role === 'mentee'){ const m = getMentee(actor.menteeId); return m ? [m] : []; }
    if (actor.role === 'mentor') return Mentorships.forMentor(actor.mentorId).map(ms => getMentee(ms.menteeId)).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
    return [];
  },
  creatorOf(item){
    if (item.createdBy === 'mentor'){ const m = getMentor(item.creatorId); return { role:'mentor', name:m ? m.name : 'Mentor' }; }
    const m = getMentee(item.menteeId); return { role:'mentee', name:m ? m.name : 'Mentee' };
  }
};

/* ---------- Goals ---------- */
const Goals = {
  all(){ return GoalDB.read('goals'); },
  get(id){ return this.all().find(g => g.id === id) || null; },
  forMentee(menteeId){ return this.all().filter(g => g.menteeId === menteeId); },
  /* Goals the actor may see */
  visible(actor = currentActor()){ return this.all().filter(g => GoalAccess.canView(g, actor)); },
  isOverdue(g){ return g.status !== 'completed' && GDate.until(g.deadline) < 0; },
  /* What to show as the status label: overdue wins over in-progress / not-started / on-hold */
  display(g){ return this.isOverdue(g) ? { key:'overdue', ...GOAL_OVERDUE } : { key:g.status, ...GOAL_STATUS[g.status] }; },

  validate(d){
    const title = String(d.title || '').trim();
    if (!title) return 'Enter a goal title.';
    if (title.length > 80) return 'Keep the title under 80 characters.';
    if (String(d.description || '').length > 500) return 'Keep the description under 500 characters.';
    if (!GOAL_CATEGORIES[d.category]) return 'Choose a category.';
    if (!GOAL_PRIORITY[d.priority]) return 'Choose a priority.';
    if (!GOAL_STATUS[d.status]) return 'Choose a status.';
    if (!GDate.valid(d.startDate)) return 'Choose a start date.';
    if (!GDate.valid(d.deadline)) return 'Choose a deadline.';
    if (d.deadline < d.startDate) return 'The deadline can’t be before the start date.';
    const p = Number(d.progress);
    if (!Number.isFinite(p) || p < 0 || p > 100) return 'Progress must be between 0 and 100.';
    return null;
  },
  /* Keeps status and progress consistent with each other */
  _normalize(g, prev){
    g.progress = Math.round(Math.min(100, Math.max(0, Number(g.progress) || 0)));
    if (g.status === 'completed') g.progress = 100;
    else if (g.progress === 100) g.status = 'completed';
    else if (g.status === 'not-started' && g.progress > 0) g.status = 'in-progress';
    if (g.status === 'completed') g.completedAt = (prev && prev.status === 'completed' && prev.completedAt) || stamp();
    else g.completedAt = null;
    g.updatedAt = stamp();
    return g;
  },

  create(d, actor = currentActor()){
    if (actor.role !== 'mentor' && actor.role !== 'mentee') return fail('Only mentors and mentees can create goals.');
    const menteeId = actor.role === 'mentee' ? actor.menteeId : d.menteeId;
    if (actor.role === 'mentor' && !GoalAccess.mentorOf(menteeId, actor)) return fail('Choose one of your active mentees.');
    const err = this.validate(d); if (err) return fail(err);
    const g = this._normalize({
      id:uid('goal'), menteeId, createdBy:actor.role, creatorId:actor.role === 'mentor' ? actor.mentorId : actor.menteeId,
      title:d.title.trim(), description:String(d.description || '').trim(), category:d.category, priority:d.priority,
      startDate:d.startDate, deadline:d.deadline, status:d.status, progress:d.progress, createdAt:stamp(), completedAt:null
    });
    GoalDB.write('goals', this.all().concat(g));
    return { ok:true, goal:g };
  },
  update(id, d, actor = currentActor()){
    const list = this.all(), g = list.find(x => x.id === id);
    if (!g) return fail('This goal no longer exists.');
    if (!GoalAccess.canEdit(g, actor)) return fail('You can only edit goals that you created.');
    const next = { ...g, ...d, menteeId:g.menteeId };
    const err = this.validate(next); if (err) return fail(err);
    const prev = { ...g };
    Object.assign(g, this._normalize({ ...next, title:next.title.trim(), description:String(next.description || '').trim() }, prev));
    GoalDB.write('goals', list);
    return { ok:true, goal:g };
  },
  updateProgress(id, value, actor = currentActor()){
    const list = this.all(), g = list.find(x => x.id === id);
    if (!g) return fail('This goal no longer exists.');
    if (!GoalAccess.canTrack(g, actor)) return fail('You can’t update progress on this goal.');
    const p = Number(value);
    if (!Number.isFinite(p) || p < 0 || p > 100) return fail('Progress must be between 0 and 100.');
    const prev = { ...g };
    g.progress = p;
    if (g.status === 'completed' && p < 100) g.status = 'in-progress';
    if (p === 0 && g.status === 'in-progress') g.status = 'not-started';
    this._normalize(g, prev);
    GoalDB.write('goals', list);
    return { ok:true, goal:g, completed:g.status === 'completed' && prev.status !== 'completed' };
  },
  complete(id, actor = currentActor()){
    const g = this.get(id);
    if (!g) return fail('This goal no longer exists.');
    if (g.status === 'completed') return fail('This goal is already completed.');
    return this.updateProgress(id, 100, actor);
  },
  reopen(id, actor = currentActor()){
    const list = this.all(), g = list.find(x => x.id === id);
    if (!g) return fail('This goal no longer exists.');
    if (!GoalAccess.canTrack(g, actor)) return fail('You can’t reopen this goal.');
    if (g.status !== 'completed') return fail('This goal isn’t completed.');
    const prev = { ...g };
    g.status = 'in-progress'; g.progress = Math.min(g.progress, 90);
    this._normalize(g, prev);
    GoalDB.write('goals', list);
    return { ok:true, goal:g };
  },
  remove(id, actor = currentActor()){
    const g = this.get(id);
    if (!g) return fail('This goal no longer exists.');
    if (!GoalAccess.canEdit(g, actor)) return fail('You can only delete goals that you created.');
    GoalDB.write('goals', this.all().filter(x => x.id !== id));
    /* Roadmaps linked to the goal keep existing, just unlinked */
    const roads = Roadmaps.all(); let touched = false;
    roads.forEach(r => { if (r.goalId === id){ r.goalId = null; touched = true; } });
    if (touched) GoalDB.write('roadmaps', roads);
    return { ok:true };
  }
};

/* ---------- Skill roadmaps and milestones ---------- */
const Roadmaps = {
  all(){ return GoalDB.read('roadmaps'); },
  get(id){ return this.all().find(r => r.id === id) || null; },
  forMentee(menteeId){ return this.all().filter(r => r.menteeId === menteeId); },
  forGoal(goalId){ return this.all().filter(r => r.goalId === goalId); },
  visible(actor = currentActor()){ return this.all().filter(r => GoalAccess.canView(r, actor)); },
  milestones(r){ return (r.milestones || []).slice().sort((a, b) => a.deadline.localeCompare(b.deadline) || a.title.localeCompare(b.title)); },
  isLate(m){ return !m.completed && GDate.until(m.deadline) < 0; },
  /* Roadmap progress = share of milestones completed */
  progress(r){
    const ms = r.milestones || [], done = ms.filter(m => m.completed).length, overdue = ms.filter(m => this.isLate(m)).length;
    const open = this.milestones(r).filter(m => !m.completed);
    return { total:ms.length, done, open:ms.length - done, overdue, pct:ms.length ? Math.round(done / ms.length * 100) : 0, next:open[0] || null };
  },

  validate(d){
    const title = String(d.title || '').trim();
    if (!title) return 'Enter a roadmap title.';
    if (title.length > 80) return 'Keep the title under 80 characters.';
    if (String(d.description || '').length > 500) return 'Keep the description under 500 characters.';
    if (!SKILL_CATEGORIES.includes(d.skillCategory)) return 'Choose a skill category.';
    return null;
  },
  /* A roadmap may only link to a goal that belongs to the same mentee */
  _goalId(goalId, menteeId){ const g = goalId ? Goals.get(goalId) : null; return g && g.menteeId === menteeId ? g.id : null; },

  create(d, actor = currentActor()){
    if (actor.role !== 'mentor' && actor.role !== 'mentee') return fail('Only mentors and mentees can create roadmaps.');
    const menteeId = actor.role === 'mentee' ? actor.menteeId : d.menteeId;
    if (actor.role === 'mentor' && !GoalAccess.mentorOf(menteeId, actor)) return fail('Choose one of your active mentees.');
    const err = this.validate(d); if (err) return fail(err);
    const t = stamp();
    const r = { id:uid('road'), menteeId, goalId:this._goalId(d.goalId, menteeId), title:d.title.trim(), description:String(d.description || '').trim(),
      skillCategory:d.skillCategory, createdBy:actor.role, creatorId:actor.role === 'mentor' ? actor.mentorId : actor.menteeId, createdAt:t, updatedAt:t, milestones:[] };
    GoalDB.write('roadmaps', this.all().concat(r));
    return { ok:true, roadmap:r };
  },
  update(id, d, actor = currentActor()){
    const list = this.all(), r = list.find(x => x.id === id);
    if (!r) return fail('This roadmap no longer exists.');
    if (!GoalAccess.canEdit(r, actor)) return fail('You can only edit roadmaps that you created.');
    const next = { ...r, ...d };
    const err = this.validate(next); if (err) return fail(err);
    Object.assign(r, { title:next.title.trim(), description:String(next.description || '').trim(), skillCategory:next.skillCategory, goalId:this._goalId(next.goalId, r.menteeId), updatedAt:stamp() });
    GoalDB.write('roadmaps', list);
    return { ok:true, roadmap:r };
  },
  remove(id, actor = currentActor()){
    const r = this.get(id);
    if (!r) return fail('This roadmap no longer exists.');
    if (!GoalAccess.canEdit(r, actor)) return fail('You can only delete roadmaps that you created.');
    GoalDB.write('roadmaps', this.all().filter(x => x.id !== id));
    return { ok:true };
  },

  validateMilestone(d){
    const title = String(d.title || '').trim();
    if (!title) return 'Enter a milestone title.';
    if (title.length > 80) return 'Keep the title under 80 characters.';
    if (String(d.description || '').length > 300) return 'Keep the description under 300 characters.';
    if (!GDate.valid(d.deadline)) return 'Choose a deadline.';
    return null;
  },
  addMilestone(roadmapId, d, actor = currentActor()){
    const list = this.all(), r = list.find(x => x.id === roadmapId);
    if (!r) return fail('This roadmap no longer exists.');
    if (!GoalAccess.canAddMilestone(r, actor)) return fail('You can’t add milestones to this roadmap.');
    const err = this.validateMilestone(d); if (err) return fail(err);
    const done = !!d.completed;
    const m = { id:uid('mile'), title:d.title.trim(), description:String(d.description || '').trim(), deadline:d.deadline, completed:done, completedAt:done ? stamp() : null, addedBy:actor.role };
    r.milestones.push(m); r.updatedAt = stamp();
    GoalDB.write('roadmaps', list);
    return { ok:true, milestone:m };
  },
  updateMilestone(roadmapId, milestoneId, d, actor = currentActor()){
    const list = this.all(), r = list.find(x => x.id === roadmapId), m = r && r.milestones.find(x => x.id === milestoneId);
    if (!m) return fail('This milestone no longer exists.');
    if (!GoalAccess.canEditMilestone(r, m, actor)) return fail('You can’t edit this milestone.');
    const next = { ...m, ...d };
    const err = this.validateMilestone(next); if (err) return fail(err);
    const done = !!next.completed;
    Object.assign(m, { title:next.title.trim(), description:String(next.description || '').trim(), deadline:next.deadline, completed:done, completedAt:done ? (m.completedAt || stamp()) : null });
    r.updatedAt = stamp();
    GoalDB.write('roadmaps', list);
    return { ok:true, milestone:m };
  },
  toggleMilestone(roadmapId, milestoneId, actor = currentActor()){
    const list = this.all(), r = list.find(x => x.id === roadmapId), m = r && r.milestones.find(x => x.id === milestoneId);
    if (!m) return fail('This milestone no longer exists.');
    if (!GoalAccess.canTrack(r, actor)) return fail('You can’t update this milestone.');
    m.completed = !m.completed; m.completedAt = m.completed ? stamp() : null; r.updatedAt = stamp();
    GoalDB.write('roadmaps', list);
    return { ok:true, milestone:m, roadmap:r };
  },
  removeMilestone(roadmapId, milestoneId, actor = currentActor()){
    const list = this.all(), r = list.find(x => x.id === roadmapId), m = r && r.milestones.find(x => x.id === milestoneId);
    if (!m) return fail('This milestone no longer exists.');
    if (!GoalAccess.canEditMilestone(r, m, actor)) return fail('You can’t delete this milestone.');
    r.milestones = r.milestones.filter(x => x.id !== milestoneId); r.updatedAt = stamp();
    GoalDB.write('roadmaps', list);
    return { ok:true };
  }
};

/* ---------- Statistics (feed dashboards, activity feed and progress page) ---------- */
const GoalStats = {
  summary(goals){
    const active = goals.filter(g => g.status !== 'completed'), overdue = active.filter(g => GDate.until(g.deadline) < 0);
    return {
      total:goals.length, active:active.length, completed:goals.length - active.length, overdue:overdue.length,
      notStarted:goals.filter(g => g.status === 'not-started').length, inProgress:goals.filter(g => g.status === 'in-progress').length, onHold:goals.filter(g => g.status === 'on-hold').length,
      avg:active.length ? Math.round(active.reduce((s, g) => s + g.progress, 0) / active.length) : 0,
      dueSoon:active.filter(g => { const n = GDate.until(g.deadline); return n >= 0 && n <= 7; }).length
    };
  },
  roadmapSummary(roadmaps){
    let total = 0, done = 0, overdue = 0;
    roadmaps.forEach(r => { const p = Roadmaps.progress(r); total += p.total; done += p.done; overdue += p.overdue; });
    return { roadmaps:roadmaps.length, milestones:total, done, open:total - done, overdue, pct:total ? Math.round(done / total * 100) : 0 };
  },
  /* Open milestones across roadmaps, soonest (or most overdue) first */
  upcoming(roadmaps, limit = 5){
    return roadmaps.flatMap(r => Roadmaps.milestones(r).filter(m => !m.completed).map(m => ({ roadmap:r, milestone:m })))
      .sort((a, b) => a.milestone.deadline.localeCompare(b.milestone.deadline)).slice(0, limit);
  },
  /* Goals completed in each of the last N calendar months */
  completedByMonth(goals, months = 6){
    const out = { labels:[], values:[] }, now = new Date();
    for (let i = months - 1; i >= 0; i--){
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1), end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      out.labels.push(start.toLocaleDateString('en-US', { month:'short' }));
      out.values.push(goals.filter(g => g.completedAt && new Date(g.completedAt) >= start && new Date(g.completedAt) < end).length);
    }
    return out;
  },
  /* Goal and milestone events involving the actor, shaped like the dashboard activity items */
  events(actor){
    const ev = [], role = actor.role, q = t => `“${t}”`;
    const mine = item => role === 'admin' || GoalAccess.canTrack(item, actor);
    Goals.all().filter(mine).forEach(g => {
      const mentee = getMentee(g.menteeId); if (!mentee) return;
      const who = role === 'mentee' ? 'You' : mentee.name, meta = at => `${g.category} · ${MentorshipStats.ago(at)}`;
      if (g.createdBy === 'mentor'){
        const mentor = GoalAccess.creatorOf(g).name;
        ev.push({ at:g.createdAt, initials:mentee.initials, badge:'Goal', tone:'indigo', meta:meta(g.createdAt),
          title:role === 'mentor' ? `You set a goal for ${mentee.name}: ${q(g.title)}` : role === 'mentee' ? `${mentor} set a goal for you: ${q(g.title)}` : `${mentor} set a goal for ${mentee.name}: ${q(g.title)}` });
      } else ev.push({ at:g.createdAt, initials:mentee.initials, badge:'Goal', tone:'indigo', meta:meta(g.createdAt), title:`${who} set a new goal: ${q(g.title)}` });
      if (g.completedAt) ev.push({ at:g.completedAt, initials:mentee.initials, badge:'Goal', tone:'green', meta:meta(g.completedAt), title:`${who} completed ${q(g.title)}` });
    });
    Roadmaps.all().filter(mine).forEach(r => {
      const mentee = getMentee(r.menteeId); if (!mentee) return;
      const who = role === 'mentee' ? 'You' : mentee.name;
      (r.milestones || []).filter(m => m.completedAt).forEach(m =>
        ev.push({ at:m.completedAt, initials:mentee.initials, badge:'Goal', tone:'green', meta:`${r.title} · ${MentorshipStats.ago(m.completedAt)}`, title:`${who} completed milestone ${q(m.title)}` }));
    });
    return ev;
  }
};

/* Goal and milestone events join the Stage 4 activity feed */
(() => {
  const requestEvents = MentorshipStats.recent.bind(MentorshipStats);
  MentorshipStats.recent = (actor, limit = 4) =>
    requestEvents(actor, 500).concat(GoalStats.events(actor)).sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, limit);
})();

/* Goal progress feeds the mentee summaries used by My Mentees, My Mentor and the mentor dashboard */
MenteeProgress.of = function(mentee){
  const goals = mentee ? Goals.forMentee(mentee.id) : [], tasks = (mentee && mentee.tasks) || [];
  const active = goals.filter(g => g.status !== 'completed'), done = goals.filter(g => g.status === 'completed');
  let status = mentee ? mentee.status : 'New', tone = mentee ? mentee.tone : 'indigo';
  if (goals.length){
    if (active.some(g => GDate.until(g.deadline) < 0)){ status = 'Needs attention'; tone = 'amber'; }
    else if (status === 'New' || status === 'Needs attention'){ status = 'On track'; tone = 'green'; }
  }
  return {
    overall:active.length ? Math.round(active.reduce((s, g) => s + g.progress, 0) / active.length) : done.length ? 100 : (mentee ? mentee.progress : 0),
    status, tone, goals, tasks, activeGoals:active, doneGoals:done,
    openTasks:tasks.slice().sort((a, b) => a.dueOffset - b.dueOffset)
  };
};
