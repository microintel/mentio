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
  mentor: { roleKey:'mentor', name:'Shobha Murthy', initials:'SM', role:'Mentor',        email:'mentor@mentorly.demo' },
  mentee: { roleKey:'mentee', name:'Kiran Gowda',  initials:'KG', role:'Mentee',        email:'mentee@mentorly.demo' }
};

const MOCK_STATS = [
  { label:'Active mentors', value:'24', icon:'users-round' },
  { label:'Active mentees', value:'68', icon:'user-round' },
  { label:'Open requests', value:'4', icon:'inbox' },
  { label:'Goals completed', value:'112', icon:'target' }
];

const MOCK_ACTIVITY = [
  { initials:'KG', title:'Kiran Gowda completed a task', meta:'Placement preparation · 2h ago', badge:'Task', tone:'green' },
  { initials:'SM', title:'Shobha Murthy scheduled a session', meta:'Weekly check-in · 3:00 PM', badge:'Meeting', tone:'indigo' },
  { initials:'HP', title:'Harish Patil requested a mentor', meta:'Programming basics · Yesterday', badge:'Request', tone:'amber' },
  { initials:'AH', title:'Ananya Hegde set a new goal', meta:'Seminar skills · 2d ago', badge:'Goal', tone:'indigo' }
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
      { initials:'KG', title:'Kiran Gowda completed a task', meta:'Placement preparation · 2h ago', badge:'Task', tone:'green' },
      { initials:'HP', title:'Harish Patil requested you as a mentor', meta:'Programming basics · Yesterday', badge:'Request', tone:'amber' },
      { initials:'AH', title:'Ananya Hegde set a new goal', meta:'Seminar skills · 2d ago', badge:'Goal', tone:'indigo' },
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
      { initials:'SM', title:'Shobha Murthy scheduled a session', meta:'Weekly check-in · 3:00 PM', badge:'Meeting', tone:'indigo' },
      { initials:'SM', title:'Shobha Murthy commented on your goal', meta:'Placement preparation · 3h ago', badge:'Goal', tone:'indigo' },
      { initials:'KG', title:'You completed a task', meta:'Update résumé projects · 2h ago', badge:'Task', tone:'green' },
      { initials:'SM', title:'New message from Shobha', meta:'Yesterday', badge:'Message', tone:'amber' }
    ]
  }
};


/* =====================================================================
   Stage 2 – Dashboard mock data
   Session dates are stored as day offsets from today so the dashboards
   always show realistic upcoming dates.
   ===================================================================== */
const MENTOR_PROFILE = {
  name:'Shobha Murthy', initials:'SM', title:'Professor, Computer Science', department:'CSE',
  bio:'Helps students build problem-solving skills, prepare for placements and deliver strong final-year projects.',
  expertise:['Data structures & algorithms','Placement preparation','Final-year projects'],
  since:'Jul 2026', sessionsCompleted:8
};

/* Shared between the mentor and mentee dashboards so both always agree */
const DASH_SESSIONS = [
  { id:1, mentor:'Shobha Murthy', mentee:'Kiran Gowda',  title:'Weekly check-in',         dayOffset:2, time:'15:00', duration:45, type:'Video' },
  { id:2, mentor:'Shobha Murthy', mentee:'Ananya Hegde',  title:'Seminar presentation practice', dayOffset:3, time:'10:30', duration:60, type:'Video' },
  { id:3, mentor:'Shobha Murthy', mentee:'Manjunath Shetty', title:'GATE roadmap review',    dayOffset:4, time:'14:00', duration:45, type:'In person' },
  { id:4, mentor:'Shobha Murthy', mentee:'Chaitra Bhat', title:'Progress check-in',        dayOffset:5, time:'11:00', duration:30, type:'Video' },
  { id:5, mentor:'Shobha Murthy', mentee:'Kiran Gowda',  title:'Résumé review',            dayOffset:9, time:'15:00', duration:60, type:'Video' }
];

const MENTEE_DASH = {
  name:'Kiran Gowda',
  goals:[
    { id:1, title:'Finish placement preparation plan',  category:'Career',   progress:75,  tasksDone:6, tasksTotal:8, due:'Dec 18', status:'active' },
    { id:2, title:'Present mini-project at symposium', category:'Speaking', progress:60,  tasksDone:3, tasksTotal:5, due:'Jan 10', status:'active' },
    { id:3, title:'Master DSA: arrays, trees and graphs',   category:'Skills',   progress:57,  tasksDone:4, tasksTotal:7, due:'Jan 31', status:'active' },
    { id:4, title:'Update résumé and GitHub profile', category:'Career',   progress:100, tasksDone:4, tasksTotal:4, completedOn:'Oct 14', status:'completed' },
    { id:5, title:'Intro to Git and GitHub',             category:'Skills',   progress:100, tasksDone:6, tasksTotal:6, completedOn:'Sep 30', status:'completed' }
  ],
  tasks:[
    { id:1, title:'Solve 20 array and string problems', goal:'Placement preparation', dueOffset:1, priority:'High' },
    { id:2, title:'Rehearse mini-project demo',      goal:'Mini-project',        dueOffset:2, priority:'Medium' },
    { id:3, title:'Implement binary tree traversals', goal:'Master DSA', dueOffset:4, priority:'Medium' },
    { id:4, title:'Collect mock test scores',    goal:'Placement preparation', dueOffset:6, priority:'Low' },
    { id:5, title:'Record a practice demo video',        goal:'Mini-project',        dueOffset:10, priority:'Low' }
  ],
  weekly:{ labels:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'], completed:[2,3,1,3,2,0,0], target:15 },
  trend:{ labels:['Jul','Aug','Sep','Oct','Nov'], values:[12,28,41,53,64] }
};

const MENTOR_DASH = {
  mentees:[
    { name:'Kiran Gowda',  initials:'KG', focus:'Placement preparation',   progress:64, status:'On track',        tone:'green' },
    { name:'Ananya Hegde',  initials:'AH', focus:'Technical presentations',    progress:48, status:'On track',        tone:'green' },
    { name:'Manjunath Shetty', initials:'MS', focus:'Higher studies planning',     progress:82, status:'Ahead',           tone:'indigo' },
    { name:'Chaitra Bhat', initials:'CB', focus:'Technical interviews',   progress:35, status:'Needs attention', tone:'amber' },
    { name:'Darshan Naik', initials:'DN', focus:'Web app project',     progress:71, status:'On track',        tone:'green' },
    { name:'Meghana Rao',  initials:'MR', focus:'Technical writing',  progress:57, status:'On track',        tone:'green' }
  ],
  requests:[
    { name:'Harish Patil',       initials:'HP', topic:'Programming basics',    when:'Yesterday' },
    { name:'Deepa Kulkarni',initials:'DK', topic:'Choosing a specialisation', when:'2d ago' },
    { name:'Basavaraj Hiremath',   initials:'BH', topic:'Project leadership', when:'3d ago' },
    { name:'Lavanya Gowda',     initials:'LG', topic:'Research paper writing',       when:'4d ago' }
  ],
  tasks:{ assigned:18, completed:11, inProgress:4, overdue:3 },
  trend:{ labels:['Jul','Aug','Sep','Oct','Nov'], values:[22,35,44,52,60] }
};

const ADMIN_DASH = {
  departments:[
    { name:'CSE',         mentors:7, mentees:22, active:18 },
    { name:'ISE',         mentors:4, mentees:12, active:10 },
    { name:'ECE',         mentors:4, mentees:11, active:8 },
    { name:'EEE',         mentors:3, mentees:9,  active:7 },
    { name:'Mechanical',  mentors:3, mentees:8,  active:5 },
    { name:'Civil',       mentors:3, mentees:6,  active:4 }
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
const MENTOR_DEPARTMENTS = ['CSE','ISE','ECE','EEE','Mechanical','Civil'];

const AVAILABILITY = {
  available:  { label:'Available',            tone:'green', rank:0, hint:'Accepting new mentees' },
  limited:    { label:'Limited availability', tone:'amber', rank:1, hint:'One or two open spots' },
  unavailable:{ label:'Unavailable',          tone:'gray',  rank:2, hint:'Not accepting new mentees' }
};

const MENTORS = [
  { id:'m1', name:'Shobha Murthy', initials:'SM', title:'Professor, Computer Science', department:'CSE', experience:11, availability:'available',
    availabilityNote:'Tuesdays & Thursdays, 2–5 PM', menteesGuided:18,
    expertise:['Data structures & algorithms','Placement preparation','Final-year projects'],
    skills:['Python','Java','Data structures','Algorithms','SQL','Technical interviews'],
    bio:'Teaches algorithms and databases, and helps students prepare for campus placements, internships and final-year projects.',
    approach:'I start with where you want to be after graduation and work backwards. Sessions mix problem-solving practice, mock interviews and project reviews, and I set small coding challenges between meetings so progress stays visible.',
    contact:{ email:'shobha.murthy@mentorly.demo', phone:'+91 98450 10141', location:'Bengaluru, Karnataka', timezone:'IST (UTC+5:30)', profile:'linkedin.com/in/shobha-murthy-demo', format:'Video or in person', response:'Within 1 day' } },
  { id:'m2', name:'Venkatesh Prasad', initials:'VP', title:'Senior Software Engineer · Alumnus', department:'CSE', experience:14, availability:'limited',
    availabilityNote:'Alternate Wednesdays, 6–8 PM', menteesGuided:22,
    expertise:['System design','Backend development','Open-source contributions'],
    skills:['Java','Spring Boot','System design','Databases','Testing','Code review'],
    bio:'Alumnus who builds large-scale backend services and enjoys helping students move from classroom projects to real-world engineering.',
    approach:'We pick one technical and one career goal per semester. I review real code and design documents you are working on, ask questions rather than hand over answers, and share the mistakes I made so you can skip a few.',
    contact:{ email:'venkatesh.prasad@mentorly.demo', phone:'+91 98450 10142', location:'Bengaluru, Karnataka', timezone:'IST (UTC+5:30)', profile:'linkedin.com/in/venkatesh-prasad-demo', format:'Video', response:'Within 2 days' } },
  { id:'m3', name:'Roopa Kamath', initials:'RK', title:'Associate Professor & HoD, Information Science', department:'ISE', experience:12, availability:'available',
    availabilityNote:'Mondays & Fridays, 10 AM–1 PM', menteesGuided:15,
    expertise:['Higher studies guidance','Research & paper writing','Academic planning'],
    skills:['Machine learning','Research methods','Technical writing','Python','Leadership','Time management'],
    bio:'Leads the department and guides students towards M.Tech, MS and research careers, including GATE and GRE planning.',
    approach:'I focus on self-awareness first: what interests you, where you get stuck and how you manage your time. From there we plan semesters, choose projects and prepare applications step by step.',
    contact:{ email:'roopa.kamath@mentorly.demo', phone:'+91 98450 10143', location:'Mysuru, Karnataka', timezone:'IST (UTC+5:30)', profile:'linkedin.com/in/roopa-kamath-demo', format:'Video or in person', response:'Within 1 day' } },
  { id:'m4', name:'Naveen Gowda', initials:'NG', title:'Full-Stack Developer · Alumnus', department:'ISE', experience:8, availability:'available',
    availabilityNote:'Weekday evenings, 5–7 PM', menteesGuided:11,
    expertise:['Web development','Open-source projects','Learning to code'],
    skills:['React','JavaScript','HTML & CSS','Git','Node.js','Testing'],
    bio:'Alumnus and web developer who enjoys pairing with students on real projects, from a first website to a hackathon entry.',
    approach:'Hands-on and project-based. We build something together, review it line by line and talk through the trade-offs. I encourage mentees to teach back what they learn, which is the quickest way to find the gaps.',
    contact:{ email:'naveen.gowda@mentorly.demo', phone:'+91 98450 10144', location:'Hubballi, Karnataka', timezone:'IST (UTC+5:30)', profile:'linkedin.com/in/naveen-gowda-demo', format:'Video or chat', response:'Within 1 day' } },
  { id:'m5', name:'Gururaj Acharya', initials:'GA', title:'Professor, Mechanical Engineering', department:'Mechanical', experience:16, availability:'unavailable',
    availabilityNote:'Not taking new mentees until next semester', menteesGuided:27,
    expertise:['Machine design','Manufacturing','Final-year projects'],
    skills:['CAD','Machine design','Manufacturing processes','Project management','Technical writing'],
    bio:'Senior professor with sixteen years of teaching and industry consulting in machine design and manufacturing.',
    approach:'I ask you to bring a real design problem. We break it down, check the calculations together and discuss how it would be made, tested and costed.',
    contact:{ email:'gururaj.acharya@mentorly.demo', phone:'+91 98450 10145', location:'Mangaluru, Karnataka', timezone:'IST (UTC+5:30)', profile:'linkedin.com/in/gururaj-acharya-demo', format:'Video or in person', response:'Within 3 days' } },
  { id:'m6', name:'Mahesh Kulkarni', initials:'MK', title:'Associate Professor, Thermal Engineering', department:'Mechanical', experience:9, availability:'limited',
    availabilityNote:'Thursdays, 12–2 PM', menteesGuided:13,
    expertise:['CAD and design','Thermal engineering','Research projects'],
    skills:['SolidWorks','Thermodynamics','Heat transfer','CFD basics','Research methods','Project planning'],
    bio:'Guides students through CAD-based design projects, simulations and technical paper writing.',
    approach:'We plan the project in small milestones, review CAD models and simulation results regularly and prepare for the project viva together.',
    contact:{ email:'mahesh.kulkarni@mentorly.demo', phone:'+91 98450 10146', location:'Belagavi, Karnataka', timezone:'IST (UTC+5:30)', profile:'linkedin.com/in/mahesh-kulkarni-demo', format:'Video or in person', response:'Within 2 days' } },
  { id:'m7', name:'Sunitha Rao', initials:'SR', title:'Professor, Electronics & Communication', department:'ECE', experience:10, availability:'available',
    availabilityNote:'Tuesdays, 9 AM–12 PM', menteesGuided:16,
    expertise:['Embedded systems','Circuit design','Mini-projects'],
    skills:['Embedded C','Arduino','Circuit design','Microcontrollers','PCB basics','Presentation skills'],
    bio:'Helps students turn circuit ideas into working embedded projects and present them confidently at exhibitions and symposiums.',
    approach:'We start with a simple working prototype, then improve it step by step. I review schematics and code with you and help you prepare a clear project demo.',
    contact:{ email:'sunitha.rao@mentorly.demo', phone:'+91 98450 10147', location:'Bengaluru, Karnataka', timezone:'IST (UTC+5:30)', profile:'linkedin.com/in/sunitha-rao-demo', format:'Video or in person', response:'Within 1 day' } },
  { id:'m8', name:'Jagadish Patil', initials:'JP', title:'Assistant Professor, VLSI Design', department:'ECE', experience:7, availability:'limited',
    availabilityNote:'Fridays, 3–5 PM', menteesGuided:9,
    expertise:['VLSI design','Internships','Higher studies abroad'],
    skills:['Verilog','Digital design','VLSI','MATLAB','Research methods','Technical writing'],
    bio:'Works on VLSI and digital design and supports students applying for internships and master’s programmes.',
    approach:'Practical and structured. We map your interests to internships and courses, then work on one small design project and a strong statement of purpose.',
    contact:{ email:'jagadish.patil@mentorly.demo', phone:'+91 98450 10148', location:'Davanagere, Karnataka', timezone:'IST (UTC+5:30)', profile:'linkedin.com/in/jagadish-patil-demo', format:'Video', response:'Within 2 days' } },
  { id:'m9', name:'Lakshmi Narayana', initials:'LN', title:'Professor, Electrical & Electronics', department:'EEE', experience:13, availability:'available',
    availabilityNote:'Mondays & Wednesdays, 8–10 AM', menteesGuided:24,
    expertise:['Core company placements','Power systems','Aptitude preparation'],
    skills:['Power systems','Electrical machines','Aptitude','Technical interviews','Control systems','Communication skills'],
    bio:'Prepares students for core-sector placements and public-sector exams with a focus on fundamentals and aptitude.',
    approach:'I turn big goals into a 30-60-90 day plan, then review progress weekly in short check-ins. Mentees practise timed tests and mock interviews with me before the real drives.',
    contact:{ email:'lakshmi.narayana@mentorly.demo', phone:'+91 98450 10149', location:'Tumakuru, Karnataka', timezone:'IST (UTC+5:30)', profile:'linkedin.com/in/lakshmi-narayana-demo', format:'Video or in person', response:'Within 1 day' } },
  { id:'m10', name:'Chandrashekar Hegde', initials:'CH', title:'Assistant Professor, Power Systems', department:'EEE', experience:6, availability:'unavailable',
    availabilityNote:'Fully booked this semester', menteesGuided:7,
    expertise:['Power electronics','Renewable energy','Lab skills'],
    skills:['MATLAB','Power electronics','Renewable energy','Simulation','Technical writing'],
    bio:'Supports students working on renewable-energy and power-electronics projects in the lab.',
    approach:'We set a lab plan, review simulations before building hardware, and keep a short weekly log so nothing gets lost.',
    contact:{ email:'chandrashekar.hegde@mentorly.demo', phone:'+91 98450 10150', location:'Shivamogga, Karnataka', timezone:'IST (UTC+5:30)', profile:'linkedin.com/in/chandrashekar-hegde-demo', format:'Video or chat', response:'Within 3 days' } },
  { id:'m11', name:'Anitha Shetty', initials:'AS', title:'Training & Placement Officer · Civil Engineering', department:'Civil', experience:11, availability:'available',
    availabilityNote:'Wednesdays, 1–4 PM', menteesGuided:19,
    expertise:['Career planning','Interview preparation','Soft skills'],
    skills:['Career coaching','Interviewing','Résumé writing','Group discussion','Communication skills','Public speaking'],
    bio:'Coordinates campus placements and has coached hundreds of students through résumés, group discussions and interviews.',
    approach:'A warm but structured process: reflect, set goals, act, review. I help you prepare your résumé, interviews and group discussions, and we regularly check in on how you are managing your workload and wellbeing.',
    contact:{ email:'anitha.shetty@mentorly.demo', phone:'+91 98450 10151', location:'Mangaluru, Karnataka', timezone:'IST (UTC+5:30)', profile:'linkedin.com/in/anitha-shetty-demo', format:'Video or in person', response:'Within 1 day' } },
  { id:'m12', name:'Vinayak Joshi', initials:'VJ', title:'Associate Professor, Structural Engineering', department:'Civil', experience:15, availability:'limited',
    availabilityNote:'Tuesdays, 4–6 PM', menteesGuided:20,
    expertise:['Structural analysis','Site visits and projects','Competitive exams'],
    skills:['STAAD.Pro','AutoCAD','Structural analysis','Estimation','Project management','Site planning'],
    bio:'Fifteen years in structural design and teaching. Helps students with design projects, software skills and civil services preparation.',
    approach:'Down to earth and practical. We map your semester workload, find what can be simplified and build repeatable study routines. I share checklists and templates I use myself.',
    contact:{ email:'vinayak.joshi@mentorly.demo', phone:'+91 98450 10152', location:'Hubballi, Karnataka', timezone:'IST (UTC+5:30)', profile:'linkedin.com/in/vinayak-joshi-demo', format:'Video or in person', response:'Within 2 days' } },
  { id:'m13', name:'Nandini Hegde', initials:'NH', title:'Assistant Professor, Embedded Systems & IoT', department:'ECE', experience:7, availability:'limited',
    availabilityNote:'Mondays, 11 AM–1 PM', menteesGuided:10,
    expertise:['IoT projects','Sensor interfacing','Starting a research career'],
    skills:['IoT','Embedded C','Sensors','Python','Technical writing','Presentation skills'],
    bio:'Loves turning sensor data into useful products and mentors students building their first IoT projects.',
    approach:'We plan a small IoT project together and you build it with my feedback along the way, from circuit to dashboard demo. I also coach on documenting and presenting the work.',
    contact:{ email:'nandini.hegde@mentorly.demo', phone:'+91 98450 10153', location:'Mysuru, Karnataka', timezone:'IST (UTC+5:30)', profile:'linkedin.com/in/nandini-hegde-demo', format:'Video or chat', response:'Within 2 days' } }
];


/* =====================================================================
   Stage 4 – Mentorship system seed data
   The demo mentor (Shobha Murthy) is MENTORS 'm1'; the demo mentee (Kiran Gowda) is MENTEES 'e1'.
   Seeds are copied into IndexedDB on first run (see mentorship.js).
   ===================================================================== */
const MENTEE_USER_ID = 'e1', MENTOR_USER_ID = 'm1';

const seedGoal = (title, category, progress, tasksDone, tasksTotal, when, status = 'active') =>
  ({ title, category, progress, tasksDone, tasksTotal, status, ...(status === 'completed' ? { completedOn:when } : { due:when }) });
const seedTask = (title, goal, dueOffset, priority) => ({ title, goal, dueOffset, priority });
const mdash = name => MENTOR_DASH.mentees.find(x => x.name === name) || { progress:0, status:'New', tone:'indigo' };

const MENTEES = [
  { id:'e1',  name:'Kiran Gowda',     initials:'KG', email:'mentee@mentorly.demo',         department:'CSE',        jobTitle:'3rd Year B.E.',    focus:'Placement preparation',
    bio:'Third-year CSE student preparing for campus placements and building a strong project portfolio.',
    ...mdash('Kiran Gowda'), goals:MENTEE_DASH.goals.map(g => ({ ...g })), tasks:MENTEE_DASH.tasks.map(t => ({ ...t })) },
  { id:'e2',  name:'Ananya Hegde',     initials:'AH', email:'ananya.hegde@mentorly.demo',     department:'CSE',    jobTitle:'3rd Year B.E.',        focus:'Technical presentations',
    bio:'Third-year CSE student who wants to present project work and seminars with more confidence.', ...mdash('Ananya Hegde'),
    goals:[seedGoal('Deliver a 15-minute technical seminar','Speaking',55,3,6,'Dec 20'), seedGoal('Join the department technical club','Speaking',40,2,5,'Jan 15')],
    tasks:[seedTask('Outline seminar talk','technical seminar',2,'High'), seedTask('Record a practice run','technical seminar',6,'Medium')] },
  { id:'e3',  name:'Manjunath Shetty',    initials:'MS', email:'manjunath.shetty@mentorly.demo',    department:'CSE',  jobTitle:'4th Year B.E.',       focus:'Higher studies planning',
    bio:'Final-year CSE student planning GATE preparation and applications for M.Tech.', ...mdash('Manjunath Shetty'),
    goals:[seedGoal('Prepare GATE study plan','Career',85,5,6,'Dec 12'), seedGoal('Lead the final-year project team','Leadership',70,3,5,'Jan 31'), seedGoal('Mentor a junior in the coding club','Leadership',100,4,4,'Oct 30','completed')],
    tasks:[seedTask('Collect previous-year GATE papers','GATE study plan',3,'High'), seedTask('Draft project synopsis','final-year project',8,'Medium')] },
  { id:'e4',  name:'Chaitra Bhat',    initials:'CB', email:'chaitra.bhat@mentorly.demo',    department:'ISE',      jobTitle:'3rd Year B.E.',  focus:'Technical interviews',
    bio:'Third-year ISE student preparing for internship technical interviews.', ...mdash('Chaitra Bhat'),
    goals:[seedGoal('Prepare for internship interviews','Career',35,2,6,'Dec 10'), seedGoal('Practise coding interview questions','Skills',30,1,4,'Dec 28')],
    tasks:[seedTask('Complete mock interview 3','internship interviews',-1,'High'), seedTask('Write HR interview answers','internship interviews',4,'Medium')] },
  { id:'e5',  name:'Darshan Naik',    initials:'DN', email:'darshan.naik@mentorly.demo',    department:'CSE',       jobTitle:'3rd Year B.E.',           focus:'Web app project',
    bio:'Third-year CSE student building a college event web app with a small team.', ...mdash('Darshan Naik'),
    goals:[seedGoal('Ship v1 of the college event web app','Skills',75,6,8,'Dec 22'), seedGoal('Write the project documentation','Skills',65,3,5,'Jan 12')],
    tasks:[seedTask('Review existing app screens','event web app',2,'Medium'), seedTask('Write API documentation','project documentation',7,'Low')] },
  { id:'e6',  name:'Meghana Rao',     initials:'MR', email:'meghana.rao@mentorly.demo',     department:'ISE',      jobTitle:'3rd Year B.E.',           focus:'Technical writing',
    bio:'Third-year ISE student improving technical report writing and project documentation.', ...mdash('Meghana Rao'),
    goals:[seedGoal('Write the mini-project report','Communication',60,3,5,'Dec 31'), seedGoal('Practise writing abstracts','Communication',50,2,4,'Jan 20')],
    tasks:[seedTask('Draft report outline','mini-project report',3,'Medium'), seedTask('Get feedback on abstract','writing abstracts',9,'Low')] },
  { id:'e7',  name:'Harish Patil',        initials:'HP', email:'harish.patil@mentorly.demo',        department:'CSE',       jobTitle:'1st Year B.E.',           focus:'Learning to code',
    bio:'First-year student new to programming who wants a structured learning path.', progress:0, status:'New', tone:'indigo', goals:[], tasks:[] },
  { id:'e8',  name:'Deepa Kulkarni', initials:'DK', email:'deepa.kulkarni@mentorly.demo', department:'ECE',    jobTitle:'2nd Year B.E.',         focus:'Choosing a specialisation',
    bio:'Second-year ECE student exploring software careers alongside electronics.', progress:0, status:'New', tone:'indigo', goals:[], tasks:[] },
  { id:'e9',  name:'Basavaraj Hiremath',    initials:'BH', email:'basavaraj.hiremath@mentorly.demo',    department:'Mechanical',        jobTitle:'4th Year B.E.',      focus:'Project leadership',
    bio:'Final-year Mechanical student about to lead the capstone project team.', progress:0, status:'New', tone:'indigo', goals:[], tasks:[] },
  { id:'e10', name:'Lavanya Gowda',      initials:'LG', email:'lavanya.gowda@mentorly.demo',      department:'ISE',       jobTitle:'3rd Year B.E.',         focus:'Research paper writing',
    bio:'Third-year ISE student who wants to write a first research paper.', progress:0, status:'New', tone:'indigo', goals:[], tasks:[] },
  { id:'e11', name:'Raghavendra Acharya',     initials:'RA', email:'raghavendra.acharya@mentorly.demo',     department:'CSE',  jobTitle:'4th Year B.E.',          focus:'System design',
    bio:'Final-year CSE student learning to design scalable backend services.', progress:58, status:'On track', tone:'green',
    goals:[seedGoal('Design a rate-limited API','Skills',60,3,5,'Dec 15')], tasks:[seedTask('Review caching options','Rate-limited API',3,'Medium')] },
  { id:'e12', name:'Charitha Shenoy',   initials:'CS', email:'charitha.shenoy@mentorly.demo',   department:'ISE',  jobTitle:'3rd Year B.E.',         focus:'Web development & accessibility',
    bio:'Third-year ISE student making her club website accessible.', progress:66, status:'On track', tone:'green',
    goals:[seedGoal('Fix top 10 accessibility issues','Skills',70,7,10,'Dec 18')], tasks:[seedTask('Add keyboard navigation to menu','Accessibility issues',2,'High')] },
  { id:'e13', name:'Bharath Kamath',     initials:'BK', email:'bharath.kamath@mentorly.demo',     department:'Mechanical',        jobTitle:'3rd Year B.E.',            focus:'CAD and product design',
    bio:'Third-year Mechanical student building a CAD-based project and learning design for manufacturing.', progress:41, status:'On track', tone:'green',
    goals:[seedGoal('Complete the CAD design project','Skills',40,2,5,'Jan 10')], tasks:[seedTask('Finalise component dimensions','CAD design project',1,'High')] },
  { id:'e14', name:'Shruthi Joshi', initials:'SJ', email:'shruthi.joshi@mentorly.demo', department:'ECE',    jobTitle:'3rd Year B.E.',         focus:'Embedded systems',
    bio:'Third-year ECE student building an Arduino-based sensor project.', progress:52, status:'On track', tone:'green',
    goals:[seedGoal('Build the Arduino sensor project','Skills',55,3,6,'Jan 5')], tasks:[seedTask('Test sensor readings','Arduino sensor project',5,'Low')] },
  { id:'e15', name:'Nagaraj Bhandari',   initials:'NB', email:'nagaraj.bhandari@mentorly.demo',   department:'EEE',        jobTitle:'4th Year B.E.',          focus:'Core company placements',
    bio:'Final-year EEE student preparing for core-sector campus drives.', progress:30, status:'Needs attention', tone:'amber',
    goals:[seedGoal('Clear two core company aptitude rounds','Career',30,1,5,'Dec 31')], tasks:[seedTask('Prepare aptitude practice plan','aptitude rounds',-2,'High')] },
  { id:'e16', name:'Pooja Shetty',     initials:'PS', email:'pooja.shetty@mentorly.demo',     department:'Civil', jobTitle:'2nd Year B.E.',             focus:'Career planning',
    bio:'Second-year Civil student thinking about career options after graduation.', progress:0, status:'New', tone:'indigo', goals:[], tasks:[] },
  { id:'e17', name:'Vinay Hegde',   initials:'VH', email:'vinay.hegde@mentorly.demo',   department:'ECE',  jobTitle:'3rd Year B.E.',                focus:'Moving into software',
    bio:'Third-year ECE student who wants to move into software development.', progress:0, status:'New', tone:'indigo', goals:[], tasks:[] },
  { id:'e18', name:'Sowmya Gowda',     initials:'SG', email:'sowmya.gowda@mentorly.demo',     department:'ECE',       jobTitle:'4th Year B.E.',           focus:'IoT projects',
    bio:'Final-year ECE student who completed an IoT project mentorship.', progress:100, status:'Completed', tone:'green',
    goals:[seedGoal('Complete the IoT mini-project','Skills',100,5,5,'Aug 30','completed')], tasks:[] }
];

/* [menteeId, mentorId, startedDaysAgo, topic, request message] – accepted requests that became active mentorships */
const SEED_MENTORSHIPS = [
  ['e1','m1', 33,'Placement preparation','I’m a third-year student and want help preparing a plan for campus placements and building strong projects.'],
  ['e2','m1', 55,'Technical presentations','I’d like to feel more confident presenting my project work and seminars.'],
  ['e3','m1',150,'Higher studies','I’m planning GATE preparation and M.Tech applications and would value your guidance.'],
  ['e4','m1',120,'Technical interviews','I have internship interviews coming up and want to practise structured answers.'],
  ['e5','m1', 95,'Web app project','I’m building a college event web app and want feedback on structure and code quality.'],
  ['e6','m1', 70,'Technical writing','I want to get better at writing project reports and abstracts.'],
  ['e11','m2',140,'System design','I’d like guidance on designing scalable services and reviewing my designs.'],
  ['e12','m4',100,'Accessibility','I’m leading accessibility fixes on our club website and want to learn best practices.'],
  ['e13','m6', 85,'CAD and design','I’m building a CAD-based project and want guidance on design for manufacturing.'],
  ['e14','m7', 45,'Embedded systems','I want to build a reliable sensor project and understand circuit design better.'],
  ['e15','m9', 25,'Core placements','I’d like coaching on preparing for core-sector company placements.']
];
/* Ended relationship kept for history: [menteeId, mentorId, startedDaysAgo, endedDaysAgo, topic, message, endReason] */
const SEED_ENDED = [
  ['e18','m13',160,60,'IoT projects','I’d like to build my first IoT project with some guidance.','Mentorship completed after the IoT project demo.']
];
/* Requests that did not become mentorships */
const SEED_REQUESTS = [
  { menteeId:'e7',  mentorId:'m1', status:'pending',   daysAgo:1,  topic:'Programming basics',    format:'Video call', message:'I’m a first-year student new to programming and would love guidance on how to start learning C and Python.' },
  { menteeId:'e8',  mentorId:'m1', status:'pending',   daysAgo:2,  topic:'Choosing a specialisation', format:'Video call', message:'I’m an ECE student interested in software roles and want advice on which skills to build first.' },
  { menteeId:'e9',  mentorId:'m1', status:'pending',   daysAgo:3,  topic:'Project leadership', format:'In person',  message:'I’m about to lead our final-year project team and want guidance on planning and giving feedback to teammates.' },
  { menteeId:'e10', mentorId:'m1', status:'pending',   daysAgo:4,  topic:'Research paper writing',       format:'Chat',       message:'I’m a student hoping to write my first research paper. Could you help me plan the study?' },
  { menteeId:'e16', mentorId:'m1', status:'rejected',  daysAgo:22, decidedDaysAgo:20, decidedBy:'mentor', topic:'Career planning', format:'Video call',
    message:'I’m a civil engineering student thinking about my next step and would appreciate your guidance.',
    note:'Thank you for reaching out. I’m at capacity this quarter. Anitha Shetty would be a great fit for career planning.' },
  { menteeId:'e17', mentorId:'m2', status:'cancelled', daysAgo:12, decidedDaysAgo:10, decidedBy:'mentee', topic:'System design', format:'Video call',
    message:'I’m an ECE student who wants to move into software development and learn how systems fit together.', note:'' },
  { menteeId:'e1',  mentorId:'m2', status:'cancelled', daysAgo:42, decidedDaysAgo:41, decidedBy:'mentee', topic:'Engineering career growth', format:'Video call',
    message:'I’m exploring backend development as a career path and wanted your view.', note:'' }
];

/* Meeting history: menteeId → [dayOffset, title, time, duration, type, notes]. Upcoming sessions come from DASH_SESSIONS. */
const SEED_MEETINGS = {
  e1:[[-33,'Kickoff conversation','15:00',45,'Video','Agreed on a 12-week plan and three goals.'],
      [-26,'Goal setting','15:00',45,'Video','Defined placement, symposium and DSA goals.'],
      [-19,'Résumé walkthrough','15:00',60,'Video','Reviewed the résumé and picked the two strongest projects.'],
      [-12,'Project report feedback','15:00',45,'Video','Tightened the abstract; next step is a rewrite.'],
      [-5,'Presentation practice','15:00',45,'Video','Rehearsed the symposium demo and agreed on pacing tips.']],
  e2:[[-50,'Kickoff conversation','10:30',45,'Video','Set speaking goals.'],[-36,'Presentation structure','10:30',60,'Video','Practised a three-part structure.'],
      [-22,'Slide review','10:30',45,'Video','Simplified the seminar slides.'],[-8,'Mock presentation','10:30',60,'Video','Recorded a run-through and reviewed pacing.']],
  e3:[[-120,'Career roadmap','14:00',45,'In person','Mapped skills needed for senior.'],[-80,'GATE planning','14:00',45,'In person','Listed target subjects and weightage.'],
      [-40,'Team leadership','14:00',45,'Video','Discussed team roles and delegation.'],[-12,'Study plan review','14:00',45,'In person','Reviewed the draft study plan.']],
  e4:[[-100,'Interview skills intro','11:00',30,'Video','Reviewed interview format.'],[-60,'Mock interview 1','11:00',45,'Video','Worked on structuring answers.'],
      [-28,'Mock interview 2','11:00',45,'Video','Improved examples and delivery.']],
  e5:[[-85,'Project scope overview','16:00',45,'Video','Agreed on the app scope.'],[-55,'Database design','16:00',45,'Video','Settled on the table structure.'],
      [-20,'Code review','16:00',45,'Video','Reviewed the login and event pages.']],
  e6:[[-60,'Kickoff conversation','13:00',30,'Video','Identified report requirements.'],[-35,'Report structure','13:00',45,'Video','Drafted a report template.'],
      [-10,'Feedback on draft','13:00',30,'Video','Reviewed the first draft.']],
  e11:[[-110,'System design basics','18:00',60,'Video','Covered scaling basics.'],[-45,'Design review','18:00',60,'Video','Reviewed the rate limiter design.']],
  e12:[[-70,'Accessibility audit','17:00',45,'Video','Prioritised top issues.'],[-20,'Keyboard navigation','17:00',45,'Video','Paired on menu fixes.']],
  e13:[[-60,'Design requirements','12:00',45,'Video','Listed project requirements.'],[-15,'Design review','12:00',60,'Video','Practised tolerance selection.']],
  e14:[[-30,'Circuit design workshop','09:30',60,'Video','Reviewed the circuit schematic.'],[-7,'Project timeline review','09:30',45,'Video','Planned the next milestones.']],
  e15:[[-14,'Aptitude practice','08:30',45,'Video','Worked through timed aptitude sets.'],[-3,'Mock test review','08:30',45,'Video','Reviewed mock test results.']],
  e18:[[-140,'Project planning','11:00',45,'Video','Scoped the project.'],[-100,'Circuit review','11:00',45,'Video','Refined the design.']]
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
