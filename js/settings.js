/* Stage 10 – Profile, notification preferences and theme: data layer.
   Everything is stored in IndexedDB through Store (frontend-only demo). The theme choice is also mirrored in localStorage.
   Profile edits are kept as small "overrides" per signed-in user and applied on top of the sample data at start-up,
   so the directory, messages, meetings and the rest of the app all show the edited name, email, bio, skills and avatar. */

/* ---------- Themes ---------- */
const THEMES = {
  light: { label:'Light',  icon:'sun',     hint:'Bright and clear' },
  dark:  { label:'Dark',   icon:'moon',    hint:'Easier on the eyes at night' },
  system:{ label:'System', icon:'monitor', hint:'Follow your device setting' }
};

/* Notification categories a person can switch on or off (each covers one or more notification types) */
const NOTIFY_CATEGORIES = [
  { id:'request',  label:'Mentorship requests', hint:'New requests, acceptances, declines and mentorship changes', types:['request', 'accepted', 'rejected', 'mentorship'], roles:['admin', 'mentor', 'mentee'] },
  { id:'task',     label:'Tasks',               hint:'Assigned, updated and completed tasks',                      types:['task'],     roles:['mentor', 'mentee'] },
  { id:'goal',     label:'Goals',               hint:'New goals, progress and completion',                         types:['goal'],     roles:['mentor', 'mentee'] },
  { id:'meeting',  label:'Meetings',            hint:'Scheduled, rescheduled, cancelled and completed meetings',   types:['meeting'],  roles:['mentor', 'mentee'] },
  { id:'message',  label:'Messages',            hint:'New chat messages',                                          types:['message'],  roles:['mentor', 'mentee'] },
  { id:'feedback', label:'Feedback',            hint:'New feedback and session feedback reminders',                types:['feedback'], roles:['mentor', 'mentee'] }
];

const PROFILE_LIMITS = { name:60, bio:500, skills:12, skill:30, avatarBytes:5 * 1024 * 1024 };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/* ---------- Persistence ---------- */
const PrefsDB = {
  KEY:'mentorly.prefs',
  read(){ const v = Store.get(this.KEY); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; },
  write(v){ Store.set(this.KEY, v); },
  isDataKey(k){ return k === this.KEY; }
};
const ProfileDB = {
  KEY:'mentorly.profiles',
  read(){ const v = Store.get(this.KEY); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; },
  write(v){ Store.set(this.KEY, v); },
  isDataKey(k){ return k === this.KEY; }
};

/* ---------- Preferences (theme, notifications) ---------- */
const Prefs = {
  /* The theme choice is also mirrored in localStorage (key mentorly.theme) so the page can pick it up before the database has loaded */
  theme(){
    const t = PrefsDB.read().theme;
    if (THEMES[t]) return t;
    let l = null; try { l = localStorage.getItem('mentorly.theme'); } catch (e) { /* storage blocked */ }
    return THEMES[l] ? l : 'system';
  },
  setTheme(t){
    if (!THEMES[t]) return fail('Choose light, dark or system.');
    PrefsDB.write({ ...PrefsDB.read(), theme:t });
    try { localStorage.setItem('mentorly.theme', t); } catch (e) { /* storage blocked: IndexedDB still keeps it */ }
    Theme.apply();
    return { ok:true, theme:t };
  },
  /* A person's notification switches; everything is on unless switched off */
  notif(recipient){
    const all = PrefsDB.read().notif || {}, mine = (recipient && all[recipient]) || {};
    const out = { toasts:mine.toasts !== false };
    NOTIFY_CATEGORIES.forEach(c => { out[c.id] = mine[c.id] !== false; });
    return out;
  },
  setNotif(recipient, patch){
    if (!recipient) return fail('Sign in to change notification settings.');
    const prefs = PrefsDB.read(), all = { ...(prefs.notif || {}) };
    const valid = new Set(['toasts', ...NOTIFY_CATEGORIES.map(c => c.id)]);
    const next = { ...(all[recipient] || {}) };
    Object.entries(patch).forEach(([k, v]) => { if (valid.has(k)) next[k] = !!v; });
    all[recipient] = next;
    PrefsDB.write({ ...prefs, notif:all });
    return { ok:true, notif:this.notif(recipient) };
  },
  /* Should a notification of this type be created for this recipient? */
  allows(recipient, type){
    const cat = NOTIFY_CATEGORIES.find(c => c.types.includes(type));
    return !cat || this.notif(recipient)[cat.id] !== false;
  },
  toasts(recipient){ return this.notif(recipient).toasts !== false; }
};

/* ---------- Theme ---------- */
const Theme = {
  _mq:null,
  systemDark(){ return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); },
  resolved(){ const p = Prefs.theme(); return p === 'system' ? (this.systemDark() ? 'dark' : 'light') : p; },
  apply(){
    const r = this.resolved(), root = document.documentElement;
    root.dataset.theme = r;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', r === 'dark' ? '#0f1117' : '#ffffff');
    this.syncButton();
  },
  /* The header button always flips between light and dark */
  toggle(){ return Prefs.setTheme(this.resolved() === 'dark' ? 'light' : 'dark'); },
  syncButton(){
    const b = document.getElementById('themeBtn'); if (!b) return;
    const dark = this.resolved() === 'dark';
    b.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    b.setAttribute('title', dark ? 'Switch to light mode' : 'Switch to dark mode');
    b.setAttribute('aria-pressed', String(dark));
    b.innerHTML = `<i data-lucide="${dark ? 'sun' : 'moon'}"></i>`;
    if (typeof refreshIcons === 'function') refreshIcons();
  },
  /* Keep "System" in step with the device, and re-draw the charts when the theme flips */
  init(){
    if (this._mq || !window.matchMedia) return;
    this._mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => { if (Prefs.theme() === 'system') this.apply(); };
    this._mq.addEventListener ? this._mq.addEventListener('change', onChange) : this._mq.addListener(onChange);
  },
  /* Chart.js needs real colour values: read them from the current theme */
  chartColors(){
    const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim();
    return { text:v('--gray-500') || '#6b7280', grid:v('--gray-100') || '#eef0f3', gray:v('--gray-200') || '#e5e7eb', surface:v('--white') || '#fff' };
  }
};

/* ---------- Profiles ---------- */
const Profiles = {
  /* Which stored profile belongs to the signed-in user: "admin", "mentor:<id>" or "mentee:<id>" */
  keyFor(actor = currentActor()){
    return actor.role === 'admin' ? 'admin' : actor.role === 'mentor' ? `mentor:${actor.mentorId}` : actor.role === 'mentee' ? `mentee:${actor.menteeId}` : null;
  },
  /* The live objects a profile edit changes */
  targets(key){
    if (key === 'admin') return { account:DEMO_USERS.admin, person:null };
    const [role, id] = String(key).split(':');
    if (role === 'mentor') return { account:DEMO_USERS.mentor, person:getMentor(id) };
    if (role === 'mentee') return { account:DEMO_USERS.mentee, person:getMentee(id) };
    return { account:null, person:null };
  },
  initials(name){
    const parts = String(name).trim().split(/\s+/).filter(Boolean);
    return ((parts[0] || '?')[0] + (parts.length > 1 ? parts[parts.length - 1][0] : (parts[0] || '')[1] || '')).toUpperCase();
  },
  /* The current values, read from the live data */
  get(key = this.keyFor()){
    const { account, person } = this.targets(key); if (!account) return null;
    const src = person || account;
    return {
      name:src.name, email:account.email, department:src.department || '', bio:src.bio || '',
      skills:Array.isArray(src.skills) ? src.skills.slice() : [], avatar:src.avatar || account.avatar || ''
    };
  },
  departments(key){ return key === 'admin' ? MENTOR_DEPARTMENTS : (key.startsWith('mentor') ? MENTOR_DEPARTMENTS : MENTOR_DEPARTMENTS); },

  validate(d, key){
    const errs = {};
    const name = String(d.name || '').trim();
    if (name.length < 2) errs.name = 'Enter your full name (at least 2 characters).';
    else if (name.length > PROFILE_LIMITS.name) errs.name = `Keep your name under ${PROFILE_LIMITS.name} characters.`;
    const email = String(d.email || '').trim().toLowerCase();
    if (!email) errs.email = 'Enter your email address.';
    else if (!EMAIL_RE.test(email)) errs.email = 'Enter a valid email address, like name@company.com.';
    else {
      const { account, person } = this.targets(key);
      const taken = Object.values(DEMO_USERS).some(u => u !== account && u.email.toLowerCase() === email) || MENTEES.some(m => m !== person && String(m.email).toLowerCase() === email);
      if (taken) errs.email = 'That email address is already used by another account.';
    }
    if (key !== 'admin' && !this.departments(key).includes(d.department)) errs.department = 'Choose your department.';
    if (key === 'admin' && d.department && !MENTOR_DEPARTMENTS.includes(d.department)) errs.department = 'Choose a department from the list.';
    if (String(d.bio || '').length > PROFILE_LIMITS.bio) errs.bio = `Keep your bio under ${PROFILE_LIMITS.bio} characters.`;
    const skills = Array.isArray(d.skills) ? d.skills : [];
    if (skills.length > PROFILE_LIMITS.skills) errs.skills = `Add up to ${PROFILE_LIMITS.skills} skills.`;
    else if (skills.some(s => !String(s).trim() || String(s).length > PROFILE_LIMITS.skill)) errs.skills = `Each skill must be 1–${PROFILE_LIMITS.skill} characters.`;
    if (d.avatar && !/^data:image\/(png|jpeg|webp|gif);base64,/.test(d.avatar)) errs.avatar = 'Choose a PNG, JPG, WebP or GIF image.';
    return Object.keys(errs).length ? errs : null;
  },
  /* Clean the input into the shape we store */
  clean(d){
    const seen = new Set();
    const skills = (Array.isArray(d.skills) ? d.skills : []).map(s => String(s).trim()).filter(s => { const k = s.toLowerCase(); if (!s || seen.has(k)) return false; seen.add(k); return true; });
    return { name:String(d.name || '').trim().replace(/\s+/g, ' '), email:String(d.email || '').trim().toLowerCase(), department:d.department || '', bio:String(d.bio || '').trim(), skills, avatar:d.avatar || '' };
  },
  /* Write a profile onto the live data */
  _apply(key, p){
    const { account, person } = this.targets(key); if (!account) return;
    const initials = this.initials(p.name);
    Object.assign(account, { name:p.name, initials, email:p.email, avatar:p.avatar || undefined });
    if (key === 'admin'){ account.department = p.department || undefined; account.bio = p.bio; account.skills = p.skills.slice(); return; }
    if (person){
      Object.assign(person, { name:p.name, initials, department:p.department, bio:p.bio, skills:p.skills.slice(), avatar:p.avatar || undefined });
      if (key.startsWith('mentee')) person.email = p.email;
      else if (person.contact) person.contact.email = p.email;
    }
  },
  /* Save the edited profile for the signed-in user */
  save(d, actor = currentActor()){
    const key = this.keyFor(actor); if (!key) return { ok:false, errors:{ form:'Sign in to edit your profile.' } };
    const errs = this.validate(d, key); if (errs) return { ok:false, errors:errs };
    const p = this.clean(d), before = this.get(key);
    this._apply(key, p);
    ProfileDB.write({ ...ProfileDB.read(), [key]:p });
    /* Requests keep a copy of the names and email: bring them in line with the new profile */
    const [role, id] = key.split(':');
    if (role !== 'admin' && (before.name !== p.name || before.email !== p.email)){
      const list = MentorshipDB.read('requests'); let touched = false;
      list.forEach(r => {
        if (role === 'mentee' && r.menteeId === id){ r.menteeName = p.name; r.menteeEmail = p.email; touched = true; }
        if (role === 'mentor' && r.mentorId === id){ r.mentorName = p.name; touched = true; }
      });
      if (touched) MentorshipDB.write('requests', list);
    }
    return { ok:true, profile:p, key };
  },
  /* Re-apply every stored profile (start-up, or another tab saved) */
  applyAll(){
    /* Sample mentees start with a couple of skills so the profile and report are not empty */
    MENTEES.forEach(m => { if (!Array.isArray(m.skills)) m.skills = [m.focus, m.department].filter(Boolean); });
    Object.entries(ProfileDB.read()).forEach(([key, p]) => {
      if (!p || typeof p !== 'object') return;
      const safe = { name:String(p.name || ''), email:String(p.email || ''), department:p.department || '', bio:String(p.bio || ''), skills:Array.isArray(p.skills) ? p.skills.map(String) : [], avatar:/^data:image\//.test(p.avatar || '') ? p.avatar : '' };
      if (safe.name.length >= 2 && EMAIL_RE.test(safe.email)) this._apply(key, safe);
    });
  }
};

/* Notification preferences are respected when notifications are created */
(() => {
  const add = Notifications.add.bind(Notifications);
  Notifications.add = n => (n && Prefs.allows(n.recipient, n.type)) ? add(n) : null;
})();
