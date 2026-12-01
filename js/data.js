/* Placeholder data (Stage 1 – mock only) */
const NAV_ITEMS = [
  { id:'dashboard', label:'Dashboard', icon:'layout-dashboard' },
  { id:'mentors', label:'Mentors', icon:'users-round' },
  { id:'mentees', label:'Mentees', icon:'user-round' },
  { id:'requests', label:'Mentorship Requests', icon:'inbox' },
  { id:'goals', label:'Goals', icon:'target' },
  { id:'tasks', label:'Tasks', icon:'list-checks' },
  { id:'meetings', label:'Meetings', icon:'calendar-days' },
  { id:'messages', label:'Messages', icon:'message-square' },
  { id:'feedback', label:'Feedback', icon:'star' },
  { id:'reports', label:'Reports', icon:'bar-chart-3' },
  { id:'notifications', label:'Notifications', icon:'bell' },
  { id:'settings', label:'Settings', icon:'settings' },
  { id:'find-mentor', label:'Find Mentor', icon:'search' },
  { id:'my-mentor', label:'My Mentor', icon:'user-check' },
  { id:'my-mentees', label:'My Mentees', icon:'users' },
  { id:'progress', label:'Progress', icon:'trending-up' },
  { id:'mentorships', label:'Mentorships', icon:'handshake' },
  { id:'departments', label:'Departments', icon:'building-2' }
];

const PAGE_META = {
  dashboard:{ sub:'A snapshot of mentorship activity across your program.' },
  mentors:{ sub:'Browse and manage mentors.', empty:'No mentors to show yet', hint:'Mentor profiles, expertise and availability will appear here.', cta:'Add mentor' },
  mentees:{ sub:'Track mentees and their progress.', empty:'No mentees to show yet', hint:'Mentee profiles and assigned mentors will appear here.', cta:'Add mentee' },
  requests:{ sub:'Review incoming mentorship requests.', empty:'No pending requests', hint:'New requests from mentees will appear here for review.', cta:'New request' },
  goals:{ sub:'Set and follow mentorship goals.', empty:'No goals yet', hint:'Goals shared between mentors and mentees will appear here.', cta:'Create goal' },
  tasks:{ sub:'Keep track of action items.', empty:'No tasks yet', hint:'Tasks assigned to mentees will appear here.', cta:'Add task' },
  meetings:{ sub:'Schedule and review sessions.', empty:'No meetings scheduled', hint:'Upcoming and past sessions will appear here.', cta:'Schedule meeting' },
  feedback:{ sub:'Rate sessions and share feedback.', empty:'No feedback yet', hint:'Feedback will appear here.', cta:null },
  messages:{ sub:'Conversations between mentors and mentees.', empty:'No conversations yet', hint:'Direct messages will appear here.', cta:'New message' },
  reports:{ sub:'Insights on engagement and outcomes.', empty:'No reports available', hint:'Program reports and exports will appear here.', cta:null },
  notifications:{ sub:'Updates that need your attention.', empty:'You’re all caught up', hint:'New notifications will appear here.', cta:null },
  settings:{ sub:'Manage your profile, notifications and appearance.', empty:'Settings', hint:'Profile, notification and account options.', cta:null },
  'find-mentor':{ sub:'Discover mentors that match your goals.', empty:'No mentors to browse yet', hint:'Mentor profiles, expertise and availability will appear here.', cta:null },
  'my-mentor':{ sub:'Your assigned mentor and shared activity.', empty:'No mentor assigned yet', hint:'Your mentor’s profile and contact options will appear here.', cta:null },
  'my-mentees':{ sub:'Mentees you’re currently supporting.', empty:'No mentees yet', hint:'Mentees assigned to you will appear here.', cta:null },
  progress:{ sub:'Track your growth over time.', empty:'No progress to show yet', hint:'Milestones and goal progress will appear here.', cta:null },
  mentorships:{ sub:'Oversee mentor–mentee pairings.', empty:'No mentorships yet', hint:'Active and past mentorship pairings will appear here.', cta:'New mentorship' },
  departments:{ sub:'Organise mentors and mentees by department.', empty:'No departments yet', hint:'Departments and their members will appear here.', cta:'Add department' }
};

const DEMO_USERS = {
  admin:  { roleKey:'admin',  name:'Admin',       initials:'AD', role:'Administrator', email:'admin@mentorly.demo' },
  mentor: { roleKey:'mentor', name:'Amara Reyes', initials:'AR', role:'Mentor',        email:'mentor@mentorly.demo' },
  mentee: { roleKey:'mentee', name:'Kiran Gowda',  initials:'KG', role:'Mentee',        email:'mentee@mentorly.demo' }
};

const MOCK_STATS = [
  { label:'Active mentors', value:'24', icon:'users-round' },
  { label:'Active mentees', value:'68', icon:'user-round' },
  { label:'Open requests', value:'4', icon:'inbox' },
  { label:'Goals completed', value:'112', icon:'target' }
];

const MOCK_ACTIVITY = [
  { initials:'KG', title:'Kiran Gowda completed a task', meta:'Portfolio review · 2h ago', badge:'Task', tone:'green' },
  { initials:'AR', title:'Amara Reyes scheduled a session', meta:'Weekly check-in · 3:00 PM', badge:'Meeting', tone:'indigo' },
  { initials:'HP', title:'Harish Patil requested a mentor', meta:'Product design · Yesterday', badge:'Request', tone:'amber' },
  { initials:'AH', title:'Ananya Hegde set a new goal', meta:'Public speaking · 2d ago', badge:'Goal', tone:'indigo' }
];

/* ---------- Roles (Stage 1 – simulated, frontend only) ---------- */
const ROLES = ['admin', 'mentor', 'mentee'];
const DEMO_PASSWORD = 'demo1234';

/* Allowed pages per role, in sidebar order. Anything not listed is blocked. */
const ROLE_NAV = {
  mentee: ['dashboard','find-mentor','my-mentor','goals','tasks','meetings','messages','progress','notifications','settings'],
  mentor: ['dashboard','my-mentees','requests','goals','tasks','meetings','messages','reports','notifications','settings'],
  admin:  ['dashboard','mentors','mentees','mentorships','departments','reports','settings']
};

/* Role-specific sidebar labels and page text (fall back to NAV_ITEMS / PAGE_META) */
const ROLE_LABELS = { mentor:{ requests:'Requests' } };
const ROLE_PAGE_META = {
  mentor:{
    requests:{ sub:'Review mentorship requests from mentees.', empty:'No pending requests', hint:'Requests addressed to you will appear here.', cta:null },
    reports:{ sub:'Insights on your mentees’ progress and sessions.' }
  },
  mentee:{
    goals:{ hint:'Goals you set with your mentor will appear here.' },
    tasks:{ hint:'Tasks from your mentor will appear here.' }
  }
};

/* Dashboard content per role (admin keeps the original mock data) */
const ROLE_DASHBOARD = {
  admin:{
    sub:PAGE_META.dashboard.sub,
    cta:{ label:'New mentorship', icon:'plus', go:'mentorships' },
    viewAll:'reports',
    stats:MOCK_STATS,
    activity:MOCK_ACTIVITY
  },
  mentor:{
    sub:'Your mentees, requests and upcoming sessions at a glance.',
    cta:{ label:'View requests', icon:'inbox', go:'requests' },
    viewAll:'notifications',
    stats:[
      { label:'Active mentees', value:'6', icon:'user-round' },
      { label:'Pending requests', value:'4', icon:'inbox' },
      { label:'Sessions this week', value:'3', icon:'calendar-days' },
      { label:'Goals on track', value:'9', icon:'target' }
    ],
    activity:[
      { initials:'KG', title:'Kiran Gowda completed a task', meta:'Portfolio review · 2h ago', badge:'Task', tone:'green' },
      { initials:'HP', title:'Harish Patil requested you as a mentor', meta:'Product design · Yesterday', badge:'Request', tone:'amber' },
      { initials:'AH', title:'Ananya Hegde set a new goal', meta:'Public speaking · 2d ago', badge:'Goal', tone:'indigo' },
      { initials:'KG', title:'Session with Kiran Gowda', meta:'Weekly check-in · 3:00 PM', badge:'Meeting', tone:'indigo' }
    ]
  },
  mentee:{
    sub:'Your goals, tasks and next session at a glance.',
    cta:{ label:'Find a mentor', icon:'search', go:'find-mentor' },
    viewAll:'notifications',
    stats:[
      { label:'Goals in progress', value:'3', icon:'target' },
      { label:'Tasks due this week', value:'5', icon:'list-checks' },
      { label:'Next session', value:'Thu', icon:'calendar-days' },
      { label:'Overall progress', value:'64%', icon:'trending-up' }
    ],
    activity:[
      { initials:'AR', title:'Amara Reyes scheduled a session', meta:'Weekly check-in · 3:00 PM', badge:'Meeting', tone:'indigo' },
      { initials:'AR', title:'Amara Reyes commented on your goal', meta:'Portfolio review · 3h ago', badge:'Goal', tone:'indigo' },
      { initials:'KG', title:'You completed a task', meta:'Update case study · 2h ago', badge:'Task', tone:'green' },
      { initials:'AR', title:'New message from Amara', meta:'Yesterday', badge:'Message', tone:'amber' }
    ]
  }
};


/* =====================================================================
   Stage 2 – Dashboard mock data
   Session dates are stored as day offsets from today so the dashboards
   always show realistic upcoming dates.
   ===================================================================== */
const MENTOR_PROFILE = {
  name:'Amara Reyes', initials:'AR', title:'Senior Product Designer', department:'Design',
  bio:'Helps early-career designers build portfolios, present with confidence and plan their next role.',
  expertise:['Product design','Portfolio reviews','Public speaking'],
  since:'Jul 2026', sessionsCompleted:8
};

/* Shared between the mentor and mentee dashboards so both always agree */
const DASH_SESSIONS = [
  { id:1, mentor:'Amara Reyes', mentee:'Kiran Gowda',  title:'Weekly check-in',         dayOffset:2, time:'15:00', duration:45, type:'Video' },
  { id:2, mentor:'Amara Reyes', mentee:'Ananya Hegde',  title:'Public speaking practice', dayOffset:3, time:'10:30', duration:60, type:'Video' },
  { id:3, mentor:'Amara Reyes', mentee:'Manjunath Shetty', title:'Career roadmap review',    dayOffset:4, time:'14:00', duration:45, type:'In person' },
  { id:4, mentor:'Amara Reyes', mentee:'Chaitra Bhat', title:'Progress check-in',        dayOffset:5, time:'11:00', duration:30, type:'Video' },
  { id:5, mentor:'Amara Reyes', mentee:'Kiran Gowda',  title:'Portfolio review',         dayOffset:9, time:'15:00', duration:60, type:'Video' }
];

const MENTEE_DASH = {
  name:'Kiran Gowda',
  goals:[
    { id:1, title:'Complete portfolio review',  category:'Career',   progress:75,  tasksDone:6, tasksTotal:8, due:'Dec 18', status:'active' },
    { id:2, title:'Give a 10-minute team talk', category:'Speaking', progress:60,  tasksDone:3, tasksTotal:5, due:'Jan 10', status:'active' },
    { id:3, title:'Learn React fundamentals',   category:'Skills',   progress:57,  tasksDone:4, tasksTotal:7, due:'Jan 31', status:'active' },
    { id:4, title:'Update résumé and LinkedIn', category:'Career',   progress:100, tasksDone:4, tasksTotal:4, completedOn:'Oct 14', status:'completed' },
    { id:5, title:'Intro to Figma',             category:'Skills',   progress:100, tasksDone:6, tasksTotal:6, completedOn:'Sep 30', status:'completed' }
  ],
  tasks:[
    { id:1, title:'Draft case study introduction', goal:'Portfolio review', dueOffset:1, priority:'High' },
    { id:2, title:'Rehearse talk outline',         goal:'Team talk',        dueOffset:2, priority:'Medium' },
    { id:3, title:'Build a React counter app',     goal:'React fundamentals', dueOffset:4, priority:'Medium' },
    { id:4, title:'Collect portfolio feedback',    goal:'Portfolio review', dueOffset:6, priority:'Low' },
    { id:5, title:'Record a practice talk',        goal:'Team talk',        dueOffset:10, priority:'Low' }
  ],
  weekly:{ labels:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'], completed:[2,3,1,3,2,0,0], target:15 },
  trend:{ labels:['Jul','Aug','Sep','Oct','Nov'], values:[12,28,41,53,64] }
};

const MENTOR_DASH = {
  mentees:[
    { name:'Kiran Gowda',  initials:'KG', focus:'Portfolio review',   progress:64, status:'On track',        tone:'green' },
    { name:'Ananya Hegde',  initials:'AH', focus:'Public speaking',    progress:48, status:'On track',        tone:'green' },
    { name:'Manjunath Shetty', initials:'MS', focus:'Career roadmap',     progress:82, status:'Ahead',           tone:'indigo' },
    { name:'Chaitra Bhat', initials:'CB', focus:'Interview skills',   progress:35, status:'Needs attention', tone:'amber' },
    { name:'Darshan Naik', initials:'DN', focus:'Design systems',     progress:71, status:'On track',        tone:'green' },
    { name:'Meghana Rao',  initials:'MR', focus:'Stakeholder comms',  progress:57, status:'On track',        tone:'green' }
  ],
  requests:[
    { name:'Harish Patil',       initials:'HP', topic:'Product design',    when:'Yesterday' },
    { name:'Deepa Kulkarni',initials:'DK', topic:'Career transition', when:'2d ago' },
    { name:'Basavaraj Hiremath',   initials:'BH', topic:'Leadership basics', when:'3d ago' },
    { name:'Lavanya Gowda',     initials:'LG', topic:'UX research',       when:'4d ago' }
  ],
  tasks:{ assigned:18, completed:11, inProgress:4, overdue:3 },
  trend:{ labels:['Jul','Aug','Sep','Oct','Nov'], values:[22,35,44,52,60] }
};

const ADMIN_DASH = {
  departments:[
    { name:'Engineering',   mentors:7, mentees:22, active:18 },
    { name:'Design',        mentors:4, mentees:12, active:10 },
    { name:'Product',       mentors:4, mentees:11, active:8 },
    { name:'Marketing',     mentors:3, mentees:9,  active:7 },
    { name:'Sales',         mentors:3, mentees:8,  active:5 },
    { name:'People & Ops',  mentors:3, mentees:6,  active:4 }
  ],
  pendingRequests:4,
  mentorshipTrend:{ labels:['Jun','Jul','Aug','Sep','Oct','Nov'], values:[28,34,41,45,49,52] },
  goalsCompleted:{ labels:['Jun','Jul','Aug','Sep','Oct','Nov'], values:[12,15,19,21,24,21] },
  shortcuts:[
    { label:'Manage mentors',     hint:'Profiles and availability', icon:'users-round', go:'mentors' },
    { label:'Manage mentees',     hint:'Progress and assignments',  icon:'user-round',  go:'mentees' },
    { label:'Mentorships',        hint:'Pairings and requests',     icon:'handshake',   go:'mentorships' },
    { label:'Departments',        hint:'Members by team',           icon:'building-2',  go:'departments' },
    { label:'Reports',            hint:'Engagement and outcomes',   icon:'bar-chart-3', go:'reports' },
    { label:'Settings',           hint:'Program preferences',       icon:'settings',    go:'settings' }
  ]
};

/* Which page an activity badge links to (only used when the role may open it) */
const ACTIVITY_ROUTE = { Task:'tasks', Meeting:'meetings', Request:'requests', Goal:'goals', Message:'messages' };


/* =====================================================================
   Stage 3 – Mentor directory mock data
   Contact details are fictional (reserved .demo domain, 555 phone numbers).
   availability: 'available' | 'limited' | 'unavailable'
   ===================================================================== */
const MENTOR_DEPARTMENTS = ['Design','Engineering','Product','Marketing','Sales','People & Ops'];

const AVAILABILITY = {
  available:  { label:'Available',            tone:'green', rank:0, hint:'Accepting new mentees' },
  limited:    { label:'Limited availability', tone:'amber', rank:1, hint:'One or two open spots' },
  unavailable:{ label:'Unavailable',          tone:'gray',  rank:2, hint:'Not accepting new mentees' }
};

const MENTORS = [
  { id:'m1', name:'Amara Reyes', initials:'AR', title:'Senior Product Designer', department:'Design', experience:11, availability:'available',
    availabilityNote:'Tuesdays & Thursdays, 2–5 PM', menteesGuided:18,
    expertise:['Product design','Portfolio reviews','Public speaking'],
    skills:['Figma','UX research','Design systems','Prototyping','Storytelling','Presentation skills'],
    bio:'Helps early-career designers build strong portfolios, present their thinking with confidence and plan their next role.',
    approach:'I start with where you want to be in 12 months and work backwards. Sessions mix portfolio critique, practice presentations and honest feedback, and I set small design challenges between meetings so progress stays visible.',
    contact:{ email:'amara.reyes@mentorly.demo', phone:'+1 (555) 010-0141', location:'Austin, TX', timezone:'CST (UTC−6)', profile:'linkedin.com/in/amara-reyes-demo', format:'Video or in person', response:'Within 1 day' } },
  { id:'m2', name:'Daniel Okafor', initials:'DO', title:'Staff Software Engineer', department:'Engineering', experience:14, availability:'limited',
    availabilityNote:'Alternate Wednesdays, 6–8 PM', menteesGuided:22,
    expertise:['System design','Code review','Engineering career growth'],
    skills:['JavaScript','TypeScript','Node.js','System design','Testing','Code review'],
    bio:'Backend-leaning engineer who has shipped large-scale services and enjoys helping developers move from mid-level to senior.',
    approach:'We pick one technical and one career goal per quarter. I review real code and design docs you are working on, ask questions rather than hand over answers, and share the mistakes I made at each stage so you can skip a few.',
    contact:{ email:'daniel.okafor@mentorly.demo', phone:'+1 (555) 010-0142', location:'Chicago, IL', timezone:'CST (UTC−6)', profile:'linkedin.com/in/daniel-okafor-demo', format:'Video', response:'Within 2 days' } },
  { id:'m3', name:'Meera Iyer', initials:'MI', title:'Engineering Manager', department:'Engineering', experience:12, availability:'available',
    availabilityNote:'Mondays & Fridays, 10 AM–1 PM', menteesGuided:15,
    expertise:['Engineering leadership','Team building','Hiring'],
    skills:['Leadership','Coaching','Hiring','Agile','Roadmapping','Conflict resolution'],
    bio:'Moved from tech lead to manager and now leads a team of ten. Supports engineers considering management and new managers finding their footing.',
    approach:'I focus on self-awareness first: what energises you, where you get stuck and how others experience you. From there we practise real conversations, such as feedback, delegation and difficult one-on-ones, before you have them.',
    contact:{ email:'meera.iyer@mentorly.demo', phone:'+1 (555) 010-0143', location:'Seattle, WA', timezone:'PST (UTC−8)', profile:'linkedin.com/in/meera-iyer-demo', format:'Video or in person', response:'Within 1 day' } },
  { id:'m4', name:'Lucas Fernandes', initials:'LF', title:'Senior Frontend Engineer', department:'Engineering', experience:8, availability:'available',
    availabilityNote:'Weekday evenings, 5–7 PM', menteesGuided:11,
    expertise:['Frontend architecture','Accessibility','Learning to code'],
    skills:['React','JavaScript','TypeScript','CSS','Accessibility','Testing'],
    bio:'Frontend specialist who cares about fast, accessible interfaces. Enjoys pairing with newer developers on real projects.',
    approach:'Hands-on and project-based. We build something together, review it line by line and talk through the trade-offs. I encourage mentees to teach back what they learn, which is the quickest way to find the gaps.',
    contact:{ email:'lucas.fernandes@mentorly.demo', phone:'+1 (555) 010-0144', location:'Lisbon, Portugal', timezone:'WET (UTC+0)', profile:'linkedin.com/in/lucas-fernandes-demo', format:'Video or chat', response:'Within 1 day' } },
  { id:'m5', name:'Hannah Brooks', initials:'HB', title:'Director of Product', department:'Product', experience:16, availability:'unavailable',
    availabilityNote:'Not taking new mentees until Q2', menteesGuided:27,
    expertise:['Product strategy','Executive communication','Leading product teams'],
    skills:['Product strategy','Roadmapping','Stakeholder management','Analytics','Leadership','Public speaking'],
    bio:'Has led product organisations through two scale-ups. Coaches senior PMs on strategy, influence and moving into leadership.',
    approach:'I act as a thinking partner. Bring a real decision you are facing and we will pressure-test it together, covering the strategy, the stakeholders and how you will communicate it. Expect direct feedback and plenty of questions.',
    contact:{ email:'hannah.brooks@mentorly.demo', phone:'+1 (555) 010-0145', location:'New York, NY', timezone:'EST (UTC−5)', profile:'linkedin.com/in/hannah-brooks-demo', format:'Video', response:'Within 3 days' } },
  { id:'m6', name:'Kenji Watanabe', initials:'KW', title:'Senior Product Manager', department:'Product', experience:9, availability:'limited',
    availabilityNote:'Thursdays, 12–2 PM', menteesGuided:13,
    expertise:['Product discovery','Data-informed decisions','Breaking into product'],
    skills:['Product discovery','UX research','Analytics','SQL','Prioritization','Agile'],
    bio:'Former analyst turned product manager. Helps people from other disciplines make the move into product and ship their first features.',
    approach:'We work from your current projects. I help you frame problems, run lightweight discovery and back decisions with data. Each session ends with one experiment to try before we meet again.',
    contact:{ email:'kenji.watanabe@mentorly.demo', phone:'+1 (555) 010-0146', location:'San Francisco, CA', timezone:'PST (UTC−8)', profile:'linkedin.com/in/kenji-watanabe-demo', format:'Video or chat', response:'Within 2 days' } },
  { id:'m7', name:'Sofia Marino', initials:'SM', title:'Marketing Lead', department:'Marketing', experience:10, availability:'available',
    availabilityNote:'Tuesdays, 9 AM–12 PM', menteesGuided:16,
    expertise:['Brand strategy','Content marketing','Personal branding'],
    skills:['Brand strategy','Content marketing','SEO','Analytics','Storytelling','Public speaking'],
    bio:'Builds brands and content programmes for B2B teams. Loves helping marketers find their voice and show the impact of their work.',
    approach:'Practical and creative. We review your campaigns and writing, sharpen your message and build a simple measurement habit. I also help mentees speak up in meetings and present results with confidence.',
    contact:{ email:'sofia.marino@mentorly.demo', phone:'+1 (555) 010-0147', location:'Milan, Italy', timezone:'CET (UTC+1)', profile:'linkedin.com/in/sofia-marino-demo', format:'Video or in person', response:'Within 1 day' } },
  { id:'m8', name:'Ibrahim Yusuf', initials:'IY', title:'Growth Marketing Manager', department:'Marketing', experience:7, availability:'limited',
    availabilityNote:'Fridays, 3–5 PM', menteesGuided:9,
    expertise:['Growth experiments','Funnel analytics','Marketing careers'],
    skills:['Growth marketing','SEO','A/B testing','Analytics','SQL','Email marketing'],
    bio:'Runs experiments across acquisition and retention. Helps marketers become more analytical without losing their creative edge.',
    approach:'Experiment-driven. Each month we choose a hypothesis, design a test and review the results together. I share my own templates for experiment briefs and reporting so you can reuse them.',
    contact:{ email:'ibrahim.yusuf@mentorly.demo', phone:'+1 (555) 010-0148', location:'Toronto, Canada', timezone:'EST (UTC−5)', profile:'linkedin.com/in/ibrahim-yusuf-demo', format:'Video or chat', response:'Within 2 days' } },
  { id:'m9', name:'Rachel Goldberg', initials:'RG', title:'Sales Director', department:'Sales', experience:13, availability:'available',
    availabilityNote:'Mondays & Wednesdays, 8–10 AM', menteesGuided:24,
    expertise:['Consultative selling','Negotiation','Sales leadership'],
    skills:['Negotiation','Consultative selling','Pipeline management','Presentation skills','Coaching','Leadership'],
    bio:'Built and led enterprise sales teams. Coaches reps on discovery, negotiation and handling pressure, and prepares top performers for leadership.',
    approach:'We role-play real deals. You bring a live opportunity, we plan the next call, and afterwards we debrief what worked. I focus on building habits, such as better questions and cleaner pipeline reviews, rather than scripts.',
    contact:{ email:'rachel.goldberg@mentorly.demo', phone:'+1 (555) 010-0149', location:'Boston, MA', timezone:'EST (UTC−5)', profile:'linkedin.com/in/rachel-goldberg-demo', format:'Video or in person', response:'Within 1 day' } },
  { id:'m10', name:'Chen Wei', initials:'CW', title:'Sales Enablement Manager', department:'Sales', experience:6, availability:'unavailable',
    availabilityNote:'Fully booked this quarter', menteesGuided:7,
    expertise:['Sales onboarding','Product storytelling','Training design'],
    skills:['Sales enablement','Presentation skills','Storytelling','Coaching','Analytics'],
    bio:'Designs onboarding and training programmes for sales teams. Helps new reps ramp quickly and communicate product value clearly.',
    approach:'I turn big goals into a 30-60-90 day plan, then review progress weekly in short check-ins. Mentees practise their pitch with me before it counts.',
    contact:{ email:'chen.wei@mentorly.demo', phone:'+1 (555) 010-0150', location:'Singapore', timezone:'SGT (UTC+8)', profile:'linkedin.com/in/chen-wei-demo', format:'Video or chat', response:'Within 3 days' } },
  { id:'m11', name:'Naomi Adeyemi', initials:'NA', title:'People Partner', department:'People & Ops', experience:11, availability:'available',
    availabilityNote:'Wednesdays, 1–4 PM', menteesGuided:19,
    expertise:['Career planning','Workplace communication','Inclusive leadership'],
    skills:['Coaching','Conflict resolution','Interviewing','Leadership','Employee engagement','Public speaking'],
    bio:'HR professional who has coached people through promotions, role changes and tough conversations. Supports mentees in shaping a career they want.',
    approach:'A warm but structured process: reflect, set goals, act, review. I help you prepare for promotion cases, interviews and sensitive conversations, and we regularly check in on how you are managing workload and wellbeing.',
    contact:{ email:'naomi.adeyemi@mentorly.demo', phone:'+1 (555) 010-0151', location:'London, UK', timezone:'GMT (UTC+0)', profile:'linkedin.com/in/naomi-adeyemi-demo', format:'Video or in person', response:'Within 1 day' } },
  { id:'m12', name:'Victor Alvarez', initials:'VA', title:'Operations Manager', department:'People & Ops', experience:15, availability:'limited',
    availabilityNote:'Tuesdays, 4–6 PM', menteesGuided:20,
    expertise:['Operational excellence','Managing projects','Moving into management'],
    skills:['Project management','Process improvement','Change management','Budgeting','Leadership'],
    bio:'Spent fifteen years making teams run smoother. Helps mentees manage projects, budgets and change without burning out.',
    approach:'Down to earth and practical. We map out your current workload, find what can be simplified and build repeatable routines. I share checklists and templates I use myself.',
    contact:{ email:'victor.alvarez@mentorly.demo', phone:'+1 (555) 010-0152', location:'Denver, CO', timezone:'MST (UTC−7)', profile:'linkedin.com/in/victor-alvarez-demo', format:'Video or in person', response:'Within 2 days' } },
  { id:'m13', name:'Noor Haddad', initials:'NH', title:'Lead UX Researcher', department:'Design', experience:7, availability:'limited',
    availabilityNote:'Mondays, 11 AM–1 PM', menteesGuided:10,
    expertise:['User research','Research storytelling','Starting a research career'],
    skills:['UX research','Storytelling','Analytics','Presentation skills','Prototyping'],
    bio:'Researcher who loves turning interviews into insights teams act on. Mentors aspiring researchers and designers who want to ground their work in evidence.',
    approach:'We plan a small study together and you run it with my feedback along the way, from the interview guide to the readout. I also coach on sharing findings in a way that gets stakeholders to act.',
    contact:{ email:'noor.haddad@mentorly.demo', phone:'+1 (555) 010-0153', location:'Dubai, UAE', timezone:'GST (UTC+4)', profile:'linkedin.com/in/noor-haddad-demo', format:'Video or chat', response:'Within 2 days' } }
];


/* =====================================================================
   Stage 4 – Mentorship system seed data
   The demo mentor (Amara Reyes) is MENTORS 'm1'; the demo mentee (Kiran Gowda) is MENTEES 'e1'.
   Seeds are copied into IndexedDB on first run (see mentorship.js).
   ===================================================================== */
const MENTEE_USER_ID = 'e1', MENTOR_USER_ID = 'm1';

const seedGoal = (title, category, progress, tasksDone, tasksTotal, when, status = 'active') =>
  ({ title, category, progress, tasksDone, tasksTotal, status, ...(status === 'completed' ? { completedOn:when } : { due:when }) });
const seedTask = (title, goal, dueOffset, priority) => ({ title, goal, dueOffset, priority });
const mdash = name => MENTOR_DASH.mentees.find(x => x.name === name) || { progress:0, status:'New', tone:'indigo' };

const MENTEES = [
  { id:'e1',  name:'Kiran Gowda',     initials:'KG', email:'mentee@mentorly.demo',         department:'Design',       jobTitle:'Junior Product Designer',    focus:'Portfolio review',
    bio:'Two years into a design career and building a portfolio to move into a product design role.',
    ...mdash('Kiran Gowda'), goals:MENTEE_DASH.goals.map(g => ({ ...g })), tasks:MENTEE_DASH.tasks.map(t => ({ ...t })) },
  { id:'e2',  name:'Ananya Hegde',     initials:'AH', email:'ananya.hegde@mentorly.demo',     department:'Marketing',    jobTitle:'Marketing Associate',        focus:'Public speaking',
    bio:'Marketing associate who wants to present campaign results with more confidence.', ...mdash('Ananya Hegde'),
    goals:[seedGoal('Deliver a 15-minute campaign review','Speaking',55,3,6,'Dec 20'), seedGoal('Join a speaking club','Speaking',40,2,5,'Jan 15')],
    tasks:[seedTask('Outline campaign review talk','Campaign review',2,'High'), seedTask('Record a practice run','Campaign review',6,'Medium')] },
  { id:'e3',  name:'Manjunath Shetty',    initials:'MS', email:'manjunath.shetty@mentorly.demo',    department:'Engineering',  jobTitle:'Software Engineer II',       focus:'Career roadmap',
    bio:'Mid-level engineer planning the path to senior and weighing a move into leadership.', ...mdash('Manjunath Shetty'),
    goals:[seedGoal('Write a promotion case','Career',85,5,6,'Dec 12'), seedGoal('Lead a cross-team project','Leadership',70,3,5,'Jan 31'), seedGoal('Mentor an intern','Leadership',100,4,4,'Oct 30','completed')],
    tasks:[seedTask('Collect impact examples','Promotion case',3,'High'), seedTask('Draft project proposal','Cross-team project',8,'Medium')] },
  { id:'e4',  name:'Chaitra Bhat',    initials:'CB', email:'chaitra.bhat@mentorly.demo',    department:'Product',      jobTitle:'Associate Product Manager',  focus:'Interview skills',
    bio:'Associate PM preparing for an internal promotion interview.', ...mdash('Chaitra Bhat'),
    goals:[seedGoal('Prepare for promotion interview','Career',35,2,6,'Dec 10'), seedGoal('Practise product sense questions','Skills',30,1,4,'Dec 28')],
    tasks:[seedTask('Complete mock interview 3','Promotion interview',-1,'High'), seedTask('Write STAR stories','Promotion interview',4,'Medium')] },
  { id:'e5',  name:'Darshan Naik',    initials:'DN', email:'darshan.naik@mentorly.demo',    department:'Design',       jobTitle:'Product Designer',           focus:'Design systems',
    bio:'Product designer building a component library for a growing product team.', ...mdash('Darshan Naik'),
    goals:[seedGoal('Ship v1 of the component library','Skills',75,6,8,'Dec 22'), seedGoal('Document design tokens','Skills',65,3,5,'Jan 12')],
    tasks:[seedTask('Audit existing components','Component library',2,'Medium'), seedTask('Write token naming guide','Design tokens',7,'Low')] },
  { id:'e6',  name:'Meghana Rao',     initials:'MR', email:'meghana.rao@mentorly.demo',     department:'Product',      jobTitle:'Business Analyst',           focus:'Stakeholder comms',
    bio:'Business analyst learning to influence senior stakeholders and run better update meetings.', ...mdash('Meghana Rao'),
    goals:[seedGoal('Run monthly stakeholder updates','Communication',60,3,5,'Dec 31'), seedGoal('Practise executive summaries','Communication',50,2,4,'Jan 20')],
    tasks:[seedTask('Draft Q1 update outline','Stakeholder updates',3,'Medium'), seedTask('Get feedback on summary','Executive summaries',9,'Low')] },
  { id:'e7',  name:'Harish Patil',        initials:'HP', email:'harish.patil@mentorly.demo',        department:'Design',       jobTitle:'Graphic Designer',           focus:'Product design',
    bio:'Graphic designer moving toward product design.', progress:0, status:'New', tone:'indigo', goals:[], tasks:[] },
  { id:'e8',  name:'Deepa Kulkarni', initials:'DK', email:'deepa.kulkarni@mentorly.demo', department:'Marketing',    jobTitle:'Operations Analyst',         focus:'Career transition',
    bio:'Operations analyst exploring a switch into marketing.', progress:0, status:'New', tone:'indigo', goals:[], tasks:[] },
  { id:'e9',  name:'Basavaraj Hiremath',    initials:'BH', email:'basavaraj.hiremath@mentorly.demo',    department:'Sales',        jobTitle:'Sales Development Rep',      focus:'Leadership basics',
    bio:'SDR preparing for a first team-lead role.', progress:0, status:'New', tone:'indigo', goals:[], tasks:[] },
  { id:'e10', name:'Lavanya Gowda',      initials:'LG', email:'lavanya.gowda@mentorly.demo',      department:'Design',       jobTitle:'Research Assistant',         focus:'UX research',
    bio:'Research assistant who wants to grow into a UX researcher.', progress:0, status:'New', tone:'indigo', goals:[], tasks:[] },
  { id:'e11', name:'Raghavendra Acharya',     initials:'RA', email:'raghavendra.acharya@mentorly.demo',     department:'Engineering',  jobTitle:'Backend Developer',          focus:'System design',
    bio:'Backend developer learning to design scalable services.', progress:58, status:'On track', tone:'green',
    goals:[seedGoal('Design a rate-limited API','Skills',60,3,5,'Dec 15')], tasks:[seedTask('Review caching options','Rate-limited API',3,'Medium')] },
  { id:'e12', name:'Charitha Shenoy',   initials:'CS', email:'charitha.shenoy@mentorly.demo',   department:'Engineering',  jobTitle:'Frontend Developer',         focus:'React & accessibility',
    bio:'Frontend developer making her team’s UI accessible.', progress:66, status:'On track', tone:'green',
    goals:[seedGoal('Fix top 10 accessibility issues','Skills',70,7,10,'Dec 18')], tasks:[seedTask('Add keyboard navigation to menu','Accessibility issues',2,'High')] },
  { id:'e13', name:'Bharath Kamath',     initials:'BK', email:'bharath.kamath@mentorly.demo',     department:'Product',      jobTitle:'Product Analyst',            focus:'Product discovery',
    bio:'Analyst shifting toward product management.', progress:41, status:'On track', tone:'green',
    goals:[seedGoal('Run five customer interviews','Skills',40,2,5,'Jan 10')], tasks:[seedTask('Schedule interviews','Customer interviews',1,'High')] },
  { id:'e14', name:'Shruthi Joshi', initials:'SJ', email:'shruthi.joshi@mentorly.demo', department:'Marketing',    jobTitle:'Content Specialist',         focus:'Brand strategy',
    bio:'Content specialist developing a stronger brand voice.', progress:52, status:'On track', tone:'green',
    goals:[seedGoal('Define brand voice guidelines','Craft',55,3,6,'Jan 5')], tasks:[seedTask('Audit last quarter’s content','Brand voice',5,'Low')] },
  { id:'e15', name:'Nagaraj Bhandari',   initials:'NB', email:'nagaraj.bhandari@mentorly.demo',   department:'Sales',        jobTitle:'Account Executive',          focus:'Negotiation',
    bio:'Account executive sharpening negotiation skills.', progress:30, status:'Needs attention', tone:'amber',
    goals:[seedGoal('Close two enterprise deals','Sales',30,1,5,'Dec 31')], tasks:[seedTask('Prepare negotiation plan','Enterprise deals',-2,'High')] },
  { id:'e16', name:'Pooja Shetty',     initials:'PS', email:'pooja.shetty@mentorly.demo',     department:'People & Ops', jobTitle:'HR Coordinator',             focus:'Career planning',
    bio:'HR coordinator planning her next career step.', progress:0, status:'New', tone:'indigo', goals:[], tasks:[] },
  { id:'e17', name:'Vinay Hegde',   initials:'VH', email:'vinay.hegde@mentorly.demo',   department:'Engineering',  jobTitle:'QA Engineer',                focus:'Moving into development',
    bio:'QA engineer who wants to move into software development.', progress:0, status:'New', tone:'indigo', goals:[], tasks:[] },
  { id:'e18', name:'Sowmya Gowda',     initials:'SG', email:'sowmya.gowda@mentorly.demo',     department:'Design',       jobTitle:'Design Associate',           focus:'User research',
    bio:'Design associate who completed a research mentorship.', progress:100, status:'Completed', tone:'green',
    goals:[seedGoal('Run first usability study','Skills',100,5,5,'Aug 30','completed')], tasks:[] }
];

/* [menteeId, mentorId, startedDaysAgo, topic, request message] – accepted requests that became active mentorships */
const SEED_MENTORSHIPS = [
  ['e1','m1', 33,'Portfolio reviews','I’m a junior designer and want help shaping my portfolio and presenting my work with confidence.'],
  ['e2','m1', 55,'Public speaking','I’d like to feel more confident presenting campaign results to leadership.'],
  ['e3','m1',150,'Career growth','I’m planning the path from mid-level to senior and would value an outside perspective.'],
  ['e4','m1',120,'Interview skills','I have a promotion interview coming up and want to practise structured answers.'],
  ['e5','m1', 95,'Design systems','I’m building a component library and want feedback on structure and naming.'],
  ['e6','m1', 70,'Stakeholder communication','I want to get better at influencing senior stakeholders in meetings.'],
  ['e11','m2',140,'System design','I’d like guidance on designing scalable services and reviewing my designs.'],
  ['e12','m4',100,'Accessibility','I’m leading accessibility fixes on our UI and want to learn best practices.'],
  ['e13','m6', 85,'Product discovery','I’m an analyst hoping to move into product and learn discovery techniques.'],
  ['e14','m7', 45,'Brand strategy','I want to develop a clearer brand voice for our content.'],
  ['e15','m9', 25,'Negotiation','I’d like coaching on negotiating larger enterprise deals.']
];
/* Ended relationship kept for history: [menteeId, mentorId, startedDaysAgo, endedDaysAgo, topic, message, endReason] */
const SEED_ENDED = [
  ['e18','m13',160,60,'User research','I’d like to run my first usability study with some guidance.','Mentorship completed after the first usability study.']
];
/* Requests that did not become mentorships */
const SEED_REQUESTS = [
  { menteeId:'e7',  mentorId:'m1', status:'pending',   daysAgo:1,  topic:'Product design',    format:'Video call', message:'I’m a graphic designer moving into product design and would love feedback on my first case study.' },
  { menteeId:'e8',  mentorId:'m1', status:'pending',   daysAgo:2,  topic:'Career transition', format:'Video call', message:'I work in operations and want to move into a design-adjacent role. I’d value your advice on where to start.' },
  { menteeId:'e9',  mentorId:'m1', status:'pending',   daysAgo:3,  topic:'Leadership basics', format:'In person',  message:'I’m about to become a team lead and want guidance on giving feedback and running one-on-ones.' },
  { menteeId:'e10', mentorId:'m1', status:'pending',   daysAgo:4,  topic:'UX research',       format:'Chat',       message:'I’m a research assistant hoping to become a UX researcher. Could you help me plan my first study?' },
  { menteeId:'e16', mentorId:'m1', status:'rejected',  daysAgo:22, decidedDaysAgo:20, decidedBy:'mentor', topic:'Career planning', format:'Video call',
    message:'I’m an HR coordinator thinking about my next step and would appreciate your guidance.',
    note:'Thank you for reaching out. I’m at capacity this quarter. Naomi Adeyemi would be a great fit for career planning.' },
  { menteeId:'e17', mentorId:'m2', status:'cancelled', daysAgo:12, decidedDaysAgo:10, decidedBy:'mentee', topic:'System design', format:'Video call',
    message:'I’m a QA engineer who wants to move into development and learn how systems fit together.', note:'' },
  { menteeId:'e1',  mentorId:'m2', status:'cancelled', daysAgo:42, decidedDaysAgo:41, decidedBy:'mentee', topic:'Engineering career growth', format:'Video call',
    message:'I’m exploring a move toward frontend engineering and wanted your view on the path.', note:'' }
];

/* Meeting history: menteeId → [dayOffset, title, time, duration, type, notes]. Upcoming sessions come from DASH_SESSIONS. */
const SEED_MEETINGS = {
  e1:[[-33,'Kickoff conversation','15:00',45,'Video','Agreed on a 12-week plan and three goals.'],
      [-26,'Goal setting','15:00',45,'Video','Defined portfolio, speaking and React goals.'],
      [-19,'Portfolio walkthrough','15:00',60,'Video','Reviewed three case studies and picked the strongest two.'],
      [-12,'Case study feedback','15:00',45,'Video','Tightened the intro; next step is a rewrite.'],
      [-5,'Presentation practice','15:00',45,'Video','Rehearsed the team talk and agreed on pacing tips.']],
  e2:[[-50,'Kickoff conversation','10:30',45,'Video','Set speaking goals.'],[-36,'Storytelling basics','10:30',60,'Video','Practised a three-part structure.'],
      [-22,'Slide review','10:30',45,'Video','Simplified the campaign deck.'],[-8,'Mock presentation','10:30',60,'Video','Recorded a run-through and reviewed pacing.']],
  e3:[[-120,'Career roadmap','14:00',45,'In person','Mapped skills needed for senior.'],[-80,'Promotion planning','14:00',45,'In person','Listed impact examples.'],
      [-40,'Leadership scenarios','14:00',45,'Video','Discussed delegation.'],[-12,'Promotion case review','14:00',45,'In person','Reviewed the draft case.']],
  e4:[[-100,'Interview skills intro','11:00',30,'Video','Reviewed interview format.'],[-60,'Mock interview 1','11:00',45,'Video','Worked on structuring answers.'],
      [-28,'Mock interview 2','11:00',45,'Video','Improved examples and delivery.']],
  e5:[[-85,'Design systems overview','16:00',45,'Video','Agreed on library scope.'],[-55,'Token naming','16:00',45,'Video','Settled on a naming scheme.'],
      [-20,'Component review','16:00',45,'Video','Reviewed buttons and inputs.']],
  e6:[[-60,'Kickoff conversation','13:00',30,'Video','Identified key stakeholders.'],[-35,'Update structure','13:00',45,'Video','Drafted an update template.'],
      [-10,'Feedback on update','13:00',30,'Video','Reviewed meeting recording.']],
  e11:[[-110,'System design basics','18:00',60,'Video','Covered scaling basics.'],[-45,'Design review','18:00',60,'Video','Reviewed the rate limiter design.']],
  e12:[[-70,'Accessibility audit','17:00',45,'Video','Prioritised top issues.'],[-20,'Keyboard navigation','17:00',45,'Video','Paired on menu fixes.']],
  e13:[[-60,'Discovery interviews','12:00',45,'Video','Drafted interview guide.'],[-15,'Prioritisation workshop','12:00',60,'Video','Practised scoring frameworks.']],
  e14:[[-30,'Brand voice workshop','09:30',60,'Video','Defined voice attributes.'],[-7,'Content calendar review','09:30',45,'Video','Planned next quarter.']],
  e15:[[-14,'Discovery call practice','08:30',45,'Video','Role-played a discovery call.'],[-3,'Deal review','08:30',45,'Video','Reviewed pricing approach.']],
  e18:[[-140,'Research planning','11:00',45,'Video','Scoped the study.'],[-100,'Interview guide review','11:00',45,'Video','Refined questions.']]
};

/* ---- Page text for the Stage 4 pages ---- */
ROLE_LABELS.mentee = { requests:'My Requests' };
ROLE_PAGE_META.mentee.requests = { sub:'Track the mentor requests you have sent.', empty:'No requests yet', hint:'Requests you send to mentors will appear here.', cta:null };
ROLE_PAGE_META.mentee['my-mentor'] = { sub:'Your mentor, mentorship status and progress.' };
ROLE_PAGE_META.mentor['my-mentees'] = { sub:'Mentees you are currently supporting.' };
if (ROLE_NAV.mentee.indexOf('requests') < 0) ROLE_NAV.mentee.splice(ROLE_NAV.mentee.indexOf('my-mentor') + 1, 0, 'requests');
delete NAV_ITEMS.find(n => n.id === 'requests').count;   // counts are now computed from live data
ACTIVITY_ROUTE.Mentorship = 'mentorships';

/* ---- Page text for the Stage 5 pages (goals, skill roadmaps, progress) ---- */
ROLE_PAGE_META.mentor.goals = { sub:'Set goals and skill roadmaps for your mentees and track their progress.' };
ROLE_PAGE_META.mentee.goals = { sub:'Your goals, deadlines and skill roadmaps.' };
ROLE_PAGE_META.mentee.progress = { sub:'Goal progress and roadmap milestones in one place.' };

/* ---- Page text for the Stage 6 pages (task management) ---- */
ROLE_PAGE_META.mentor.tasks = { sub:'Assign tasks to your mentees, track their progress and keep deadlines visible.', empty:'No tasks yet', hint:'Tasks you assign to your mentees will appear here.', cta:null };
ROLE_PAGE_META.mentee.tasks = { sub:'Your assigned tasks, deadlines and priorities. Update the status as you go.', empty:'No tasks yet', hint:'Tasks your mentor assigns to you will appear here.', cta:null };

/* ---- Page text and navigation for the Stage 7 pages (meeting management) ---- */
ROLE_NAV.admin.splice(ROLE_NAV.admin.indexOf('mentorships') + 1, 0, 'meetings');
ROLE_PAGE_META.admin = ROLE_PAGE_META.admin || {};
ROLE_PAGE_META.admin.meetings = { sub:'Every meeting across the programme, with filters and attendance.', empty:'No meetings yet', hint:'Meetings scheduled by mentors and mentees will appear here.', cta:null };
ROLE_PAGE_META.mentor.meetings = { sub:'Schedule sessions with your mentees, track attendance and review your history.', empty:'No meetings yet', hint:'Sessions you schedule will appear here.', cta:null };
ROLE_PAGE_META.mentee.meetings = { sub:'Your sessions with your mentor: schedule, reschedule and review past meetings.', empty:'No meetings yet', hint:'Sessions with your mentor will appear here.', cta:null };

/* ---- Navigation and page text for the Stage 8 pages (messaging, notifications, feedback) ---- */
ROLE_NAV.mentee.splice(ROLE_NAV.mentee.indexOf('messages') + 1, 0, 'feedback');
ROLE_NAV.mentor.splice(ROLE_NAV.mentor.indexOf('messages') + 1, 0, 'feedback');
ROLE_NAV.admin.splice(ROLE_NAV.admin.indexOf('reports'), 0, 'notifications');
ROLE_PAGE_META.mentor.messages = { sub:'Chat with your mentees. Everything stays in this browser.' };
ROLE_PAGE_META.mentee.messages = { sub:'Chat with your mentor. Everything stays in this browser.' };
ROLE_PAGE_META.mentor.notifications = { sub:'Requests, tasks, goals, meetings, messages and feedback in one place.' };
ROLE_PAGE_META.mentee.notifications = { sub:'Updates about your mentorship, tasks, goals, meetings, messages and feedback.' };
ROLE_PAGE_META.admin.notifications = { sub:'Mentorship requests and changes across the programme.' };
ROLE_PAGE_META.mentor.feedback = { sub:'Rate sessions and give your mentees feedback, and see what they say about you.' };
ROLE_PAGE_META.mentee.feedback = { sub:'Rate sessions and give your mentor feedback, and see the feedback you receive.' };

/* ---- Navigation and page text for the Stage 10 pages (reports, settings) ---- */
ROLE_NAV.mentee.splice(ROLE_NAV.mentee.indexOf('progress') + 1, 0, 'reports');
ROLE_PAGE_META.mentee.reports = { sub:'Your goals, tasks, skills, attendance and feedback over time.' };
ROLE_PAGE_META.mentor.reports = { sub:'How your mentees are progressing: goals, tasks, sessions, attendance and feedback.' };
ROLE_PAGE_META.admin.reports = { sub:'Programme totals, departments and mentorship analytics.' };

/* ---- Admin pages that were placeholders: real pages now, so the old "Add ..." buttons are gone ---- */
ROLE_PAGE_META.admin.mentors = { cta:null };
ROLE_PAGE_META.admin.mentees = { sub:'Every mentee, their mentor and how they are progressing.', cta:null };
ROLE_PAGE_META.admin.departments = { sub:'Mentors, mentees and outcomes in each department.', cta:null };
