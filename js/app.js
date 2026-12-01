/* App shell: auth, navigation, layout, page rendering (Stage 1 – mock UI) */
const state = { user:null, page:'dashboard', sub:null, route:'dashboard' };
const isMobile = () => window.matchMedia('(max-width:1024px)').matches;
const APP_TITLE = document.title;
const delay = ms => new Promise(r => setTimeout(r, ms));

/* ---------- Simulated auth (stored in IndexedDB; frontend only, not real security) ---------- */
const AUTH_KEY = 'mentorly.auth', REMEMBER_KEY = 'mentorly.rememberedEmail', SESSION_FLAG = 'mentorly.sessionActive';
const REMEMBER_MS = 30 * 24 * 60 * 60 * 1000;
let authBusy = false;

const Auth = {
  /* Raw stored session, shape-checked only (no side effects besides removing corrupt data) */
  read(){
    const s = Store.get(AUTH_KEY);
    if (!s) return null;
    if (typeof s !== 'object' || !ROLES.includes(s.roleKey)){ Store.remove(AUTH_KEY); return null; }
    return s;
  },
  /* Session to resume on page load: honours expiry and "Remember me" */
  restore(){
    const s = this.read();
    if (!s) return null;
    if (s.expiresAt && Date.now() > s.expiresAt){ this.clear(); return null; }
    if (!s.remember && !Store.get(SESSION_FLAG, true)) return null; // browser session ended
    return s;
  },
  save({ email, roleKey, remember }){
    Store.set(AUTH_KEY, { email, roleKey, remember:!!remember, issuedAt:Date.now(), expiresAt: remember ? Date.now() + REMEMBER_MS : null });
    Store.set(SESSION_FLAG, true, true);
  },
  update(patch){ const s = this.read(); if (s) Store.set(AUTH_KEY, { ...s, ...patch }); },
  clear(){ Store.remove(AUTH_KEY); Store.remove(SESSION_FLAG, true); },
  /* Simulated server call: resolves after a short delay */
  authenticate(email, password){
    return delay(700).then(() => {
      const key = ROLES.find(r => DEMO_USERS[r].email === email.toLowerCase());
      return (key && password === DEMO_PASSWORD) ? { ok:true, roleKey:key } : { ok:false, message:'Incorrect email or password.' };
    });
  }
};

/* ---------- Role helpers ---------- */
const canAccess = (roleKey, pageId) => !!ROLE_NAV[roleKey] && ROLE_NAV[roleKey].includes(String(pageId).split('/')[0]);
const navItemsFor = roleKey => (ROLE_NAV[roleKey] || []).map(id => {
  const base = NAV_ITEMS.find(n => n.id === id);
  if (!base) return null;
  const label = (ROLE_LABELS[roleKey] || {})[id];
  const count = MentorshipStats.navCount(roleKey, id) || base.count;   // requests badge is computed from live data
  return { ...base, ...(label ? { label } : {}), count };
}).filter(Boolean);
const pageMeta = (roleKey, id) => ({ ...PAGE_META[id], ...((ROLE_PAGE_META[roleKey] || {})[id] || {}) });

function applyUserToShell(){
  const u = state.user;
  $('#userName').textContent = u.name;
  $('#userRole').textContent = u.role;
  $('#userInitials').innerHTML = u.avatar ? `<img src="${escapeHtml(u.avatar)}" alt="">` : escapeHtml(u.initials);
  $('#userInitials').classList.toggle('has-img', !!u.avatar);
  $('#bellDrop').hidden = !canAccess(u.roleKey, 'notifications');
  Chrome.mount();
  Chrome.updateBell();
  $$('[data-switch-role]').forEach(b => {
    const cur = b.dataset.switchRole === u.roleKey;
    b.classList.toggle('is-current', cur);
    cur ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current');
  });
}

function login(roleKey, { email, announce = false } = {}){
  if (!ROLES.includes(roleKey)) return;
  state.user = { ...DEMO_USERS[roleKey], roleKey, email: email || DEMO_USERS[roleKey].email };
  $('#loginView').hidden = true;
  $('#appView').hidden = false;
  applyUserToShell();
  renderNav();
  navigate(location.hash.slice(1) || 'dashboard', false);
  if (announce) Toast.show(`Signed in as ${state.user.role}`, 'This is a demo session with placeholder data.', 'success');
}
function logout({ silent = false, message = 'You have been logged out.' } = {}){
  Auth.clear();
  GlobalSearch.clear();
  state.user = null;
  state.page = 'dashboard';
  document.body.classList.remove('nav-open');
  $$('.dropdown.open').forEach(d => d.classList.remove('open'));
  Modal.close();
  Dash.destroyCharts();
  $('#nav').innerHTML = '';
  $('#content').innerHTML = '';
  $('#appView').hidden = true;
  $('#loginView').hidden = false;
  document.title = APP_TITLE;
  history.replaceState(null, '', location.pathname + location.search);
  resetLoginForm();
  if (!silent) Toast.show('Signed out', message, 'info');
  $('#email').focus({ preventScroll:true });
}

/* Demo role switch: changes the active role without re-authenticating */
function setRole(roleKey, email){
  GlobalSearch.clear();
  state.user = { ...DEMO_USERS[roleKey], roleKey, email };
  Modal.close();
  document.body.classList.remove('nav-open');
  applyUserToShell();
  renderNav();
  navigate(canAccess(roleKey, state.page) ? state.route : 'dashboard', false);
}
function switchRole(roleKey){
  if (!state.user || !ROLES.includes(roleKey) || roleKey === state.user.roleKey) return;
  const email = DEMO_USERS[roleKey].email;
  Auth.update({ roleKey, email });
  setRole(roleKey, email);
  Toast.show(`Switched to ${DEMO_USERS[roleKey].role}`, 'Demo role switch: sidebar and dashboard now match this role.', 'info');
}

/* ---------- Login form ---------- */
function showFormError(msg){ $('#formErrorText').textContent = msg; $('#formError').hidden = false; refreshIcons(); }
function hideFormError(){ $('#formError').hidden = true; }
function setBusy(busy){
  authBusy = busy;
  const btn = $('#loginSubmit');
  btn.disabled = busy;
  btn.textContent = busy ? 'Signing in…' : 'Log in';
  $$('[data-demo]').forEach(b => b.disabled = busy);
}
function resetLoginForm(){
  $('#loginForm').reset();
  $$('#loginForm .input').forEach(i => i.classList.remove('invalid'));
  $('#emailError').hidden = true; $('#passwordError').hidden = true; hideFormError();
  const pw = $('#password');
  pw.type = 'password';
  const t = $('#togglePassword');
  t.setAttribute('aria-label', 'Show password');
  t.innerHTML = '<i data-lucide="eye"></i>';
  const saved = Store.get(REMEMBER_KEY);
  if (saved){ $('#email').value = saved; $('#remember').checked = true; }
  setBusy(false);
  refreshIcons();
}
function completeLogin(roleKey, email){
  const remember = $('#remember').checked;
  Auth.save({ email, roleKey, remember });
  remember ? Store.set(REMEMBER_KEY, email) : Store.remove(REMEMBER_KEY);
  resetLoginForm();
  login(roleKey, { email, announce:true });
}
function initLogin(){
  const email = $('#email'), pw = $('#password');
  $('#togglePassword').addEventListener('click', e => {
    const show = pw.type === 'password';
    pw.type = show ? 'text' : 'password';
    e.currentTarget.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    e.currentTarget.innerHTML = `<i data-lucide="${show ? 'eye-off' : 'eye'}"></i>`;
    refreshIcons();
  });
  email.addEventListener('input', () => { email.classList.remove('invalid'); $('#emailError').hidden = true; hideFormError(); });
  pw.addEventListener('input', () => { pw.classList.remove('invalid'); $('#passwordError').hidden = true; hideFormError(); });
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (authBusy) return;
    const value = email.value.trim();
    const okEmail = /^\S+@\S+\.\S+$/.test(value), okPw = pw.value.length >= 6;
    email.classList.toggle('invalid', !okEmail); pw.classList.toggle('invalid', !okPw);
    $('#passwordError').textContent = pw.value.length ? 'Password must be at least 6 characters.' : 'Enter your password.';
    $('#emailError').hidden = okEmail; $('#passwordError').hidden = okPw;
    hideFormError();
    if (!okEmail || !okPw) return;
    setBusy(true);
    const res = await Auth.authenticate(value, pw.value);
    setBusy(false);
    if (!res.ok){ showFormError(res.message); pw.focus(); return; }
    completeLogin(res.roleKey, DEMO_USERS[res.roleKey].email);
  });
  $$('[data-demo]').forEach(b => b.addEventListener('click', async () => {
    if (authBusy) return;
    hideFormError();
    setBusy(true);
    await delay(400);
    completeLogin(b.dataset.demo, DEMO_USERS[b.dataset.demo].email);
  }));
  $('#logoutBtn').addEventListener('click', () => logout());
}

/* ---------- Navigation ---------- */
function renderNav(){
  $('#nav').innerHTML = navItemsFor(state.user.roleKey).map(n => `
    <a class="nav-item" href="#${n.id}" data-page="${n.id}" title="${n.label}">
      <i data-lucide="${n.icon}"></i><span>${n.label}</span>${n.count ? `<span class="count">${n.count}</span>` : ''}
    </a>`).join('');
  markActiveNav();
  refreshIcons();
}
function markActiveNav(){
  $$('.nav-item[data-page]').forEach(a => {
    const on = a.dataset.page === state.page;
    a.classList.toggle('active', on);
    on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  });
}
const viewFor = id => Directory.handles(id) ? { ...Directory, subs:() => true } : PageViews.get(id);
function navigate(route, push = true){
  if (!state.user) return;
  const role = state.user.roleKey;
  let [id, sub] = String(route).split('/');
  if (!PAGE_META[id]){ id = 'dashboard'; push = false; }
  else if (!canAccess(role, id)){
    const label = (NAV_ITEMS.find(n => n.id === id) || {}).label || 'That';
    Toast.show('Access restricted', `${label} isn’t available for the ${state.user.role} role.`, 'warning');
    id = 'dashboard'; push = false;
  }
  const view = viewFor(id);
  if (!view || !view.subs(id)) sub = null;   // only some pages have sub-routes (profiles, tabs)
  Dash.destroyCharts();
  state.page = id;
  state.sub = sub || null;
  state.route = state.sub ? `${id}/${state.sub}` : id;
  const hash = `#${state.route}`;
  if (location.hash !== hash) history[push ? 'pushState' : 'replaceState'](null, '', hash);
  markActiveNav();
  const item = navItemsFor(role).find(n => n.id === id);
  document.title = `${item.label} · Mentio`;
  $('#content').innerHTML = id === 'dashboard' ? Dash.render()
    : view ? view.render(id, state.sub)
    : placeholderView(id, item);
  const subTitle = view && state.sub ? view.titleFor(state.sub, id) : '';
  if (subTitle) document.title = `${subTitle} · Mentio`;
  $('#content').focus({ preventScroll:true });
  window.scrollTo(0, 0);
  document.body.classList.remove('nav-open');
  refreshIcons();
  bindPageActions();
  if (id === 'dashboard') Dash.mountCharts();
  if (view) view.mount(id, state.sub);
}

/* ---------- Views ---------- */
function dashboardView(){
  const d = ROLE_DASHBOARD[state.user.roleKey];
  const stats = d.stats.map(s => `
    <div class="card stat"><div class="stat-top"><span>${s.label}</span><span class="stat-icon"><i data-lucide="${s.icon}"></i></span></div>
    <div class="stat-value">${s.value}</div></div>`).join('');
  const activity = d.activity.map(a => `
    <div class="list-item"><span class="avatar avatar-sm">${a.initials}</span>
      <div class="grow"><strong>${escapeHtml(a.title)}</strong><span class="muted small">${escapeHtml(a.meta)}</span></div>
      <span class="badge badge-${a.tone}">${a.badge}</span></div>`).join('');
  const cta = `<button class="btn btn-primary" ${d.cta.go ? `data-go="${d.cta.go}"` : `data-action="${d.cta.action}"`}><i data-lucide="${d.cta.icon}"></i>${d.cta.label}</button>`;
  return `
    <div class="page-head"><div><h1>Dashboard</h1><p>${d.sub}</p></div>
      ${cta}</div>
    <div class="grid grid-4">${stats}</div>
    <div class="grid grid-2 section">
      <div class="card"><div class="card-header"><h3>Recent activity</h3><button class="btn btn-ghost btn-sm" data-go="${d.viewAll}">View all</button></div><div class="list">${activity}</div></div>
      <div class="card"><div class="card-header"><h3>Component preview</h3><span class="badge">Stage 1</span></div>
        <p class="muted small" style="margin-bottom:var(--sp-4)">Try the shared UI building blocks.</p>
        <div class="row">
          <button class="btn btn-primary" data-action="modal">Open modal</button>
          <button class="btn btn-secondary" data-action="toast-success">Success toast</button>
          <button class="btn btn-secondary" data-action="toast-error">Error toast</button>
          <div class="dropdown">
            <button class="btn btn-secondary" data-dropdown-toggle>Dropdown<i data-lucide="chevron-down"></i></button>
            <div class="dropdown-menu">
              <button class="dropdown-item" data-action="toast-info"><i data-lucide="pencil"></i>Edit</button>
              <button class="dropdown-item" data-action="toast-info"><i data-lucide="copy"></i>Duplicate</button>
              <div class="dropdown-sep"></div>
              <button class="dropdown-item danger" data-action="toast-error"><i data-lucide="trash-2"></i>Delete</button>
            </div>
          </div>
        </div>
        <div class="row" style="margin-top:var(--sp-5)">
          <span class="badge badge-indigo">Mentor</span><span class="badge badge-green">Active</span>
          <span class="badge badge-amber">Pending</span><span class="badge badge-red">Overdue</span>
        </div>
        <div class="progress" style="margin-top:var(--sp-5)"><span style="width:64%"></span></div>
      </div>
    </div>`;
}
function placeholderView(id, item){
  const m = pageMeta(state.user.roleKey, id);
  return `
    <div class="page-head"><div><h1>${item.label}</h1><p>${m.sub}</p></div>
      ${m.cta ? `<button class="btn btn-primary" data-action="modal"><i data-lucide="plus"></i>${m.cta}</button>` : ''}</div>
    <div class="empty"><span class="stat-icon"><i data-lucide="${item.icon}"></i></span>
      <h3>${m.empty}</h3><p>${m.hint}</p></div>`;
}

/* ---------- Page actions ---------- */
function bindPageActions(){
  $$('#content [data-action]').forEach(el => el.addEventListener('click', () => {
    const a = el.dataset.action;
    if (a === 'toast-success') Toast.show('Changes saved', 'Your update was applied.', 'success');
    if (a === 'toast-error')   Toast.show('Something went wrong', 'Check your connection and try again.', 'error');
    if (a === 'toast-info')    Toast.show('Coming soon', 'This action arrives in a later stage.', 'info');
    if (a === 'modal') Modal.open({
      title:'Placeholder dialog',
      body:`<div class="stack"><p>This dialog shows the modal system. Real forms arrive in a later stage.</p>
        <div class="field"><label for="demoName">Name</label><input id="demoName" class="input" placeholder="Enter a name"></div></div>`,
      actions:[{ label:'Cancel', variant:'secondary' },
               { label:'Save', variant:'primary', onClick:() => Toast.show('Saved', 'Placeholder item created.', 'success') }]
    });
  }));
}

/* The theme changed: charts are drawn with real colours, so redraw the dashboard; keep the settings radios in step */
function themeChanged(){
  if (!state.user) return;
  Dash.destroyCharts();
  if (state.page === 'dashboard') navigate(state.route, false);
  else { const v = viewFor(state.page); if (v && v.liveRefresh) v.liveRefresh(); }
}

/* ---------- Init ---------- */
async function init(){
  /* Load saved data from IndexedDB before anything reads it */
  await Store.init();
  MentorshipDB.init();
  GoalDB.init();
  TaskDB.init();
  MeetingDB.init();
  MessageDB.init();
  FeedbackDB.init();
  NotificationDB.init();
  /* Saved profile edits and the theme are applied before anything is drawn */
  Profiles.applyAll();
  Theme.init();
  Theme.apply();
  initDropdowns();
  initLogin();
  GlobalSearch.init();
  const body = document.body;
  $('#themeBtn').addEventListener('click', () => { Theme.toggle(); themeChanged(); });
  $('#skipLink').addEventListener('click', e => { e.preventDefault(); $('#content').focus(); });
  $('#collapseBtn').addEventListener('click', () => {
    const c = body.classList.toggle('collapsed');
    $('#collapseBtn').title = c ? 'Expand sidebar' : 'Collapse sidebar';
  });
  $('#menuBtn').addEventListener('click', () => body.classList.add('nav-open'));
  $('#sidebarClose').addEventListener('click', () => body.classList.remove('nav-open'));
  $('#scrim').addEventListener('click', () => body.classList.remove('nav-open'));
  document.addEventListener('click', e => {
    const link = e.target.closest('.nav-item[data-page]');
    if (link){ e.preventDefault(); navigate(link.dataset.page); return; }
    const sw = e.target.closest('[data-switch-role]');
    if (sw){ switchRole(sw.dataset.switchRole); return; }
    const go = e.target.closest('[data-go]');
    if (go) navigate(go.dataset.go);
  });
  const route = () => { if (state.user) navigate(location.hash.slice(1) || 'dashboard', false); };
  window.addEventListener('popstate', route);
  window.addEventListener('hashchange', () => { if (state.user && location.hash.slice(1) !== state.route) route(); });
  /* Keep multiple tabs in sync (logout / role change / data changes elsewhere) */
  Store.onChange(key => {
    if (!state.user) return;
    if (key === AUTH_KEY){
      const s = Auth.read();
      if (!s) logout({ message:'You were signed out in another tab.' });
      else if (s.roleKey !== state.user.roleKey) setRole(s.roleKey, s.email);
      return;
    }
    if (PrefsDB.isDataKey(key)){ Theme.apply(); themeChanged(); return; }
    if (ProfileDB.isDataKey(key)){
      /* Another tab saved a profile: apply it here too */
      Profiles.applyAll();
      const acct = DEMO_USERS[state.user.roleKey];
      Object.assign(state.user, { name:acct.name, initials:acct.initials, email:acct.email, avatar:acct.avatar });
      applyUserToShell();
      if (!$('#modalRoot').innerHTML && !(state.page === 'settings' && !state.sub)) navigate(state.route, false);
      return;
    }
    if (MessageDB.isDataKey(key) || FeedbackDB.isDataKey(key) || NotificationDB.isDataKey(key)){
      /* Messages, feedback and notifications changed in another tab: update counts, then redraw without losing a typed draft */
      Chrome.refresh();
      if ($('#modalRoot').innerHTML) return;
      const v = viewFor(state.page);
      if (v && v.liveRefresh) v.liveRefresh();
      else if (state.page === 'dashboard') navigate(state.route, false);
      return;
    }
    if ((MentorshipDB.isDataKey(key) || GoalDB.isDataKey(key) || TaskDB.isDataKey(key) || MeetingDB.isDataKey(key)) && !$('#modalRoot').innerHTML){
      Chrome.refresh();
      navigate(state.route, false);
    }
  });
  window.addEventListener('resize', () => { if (!isMobile()) body.classList.remove('nav-open'); });
  window.addEventListener('load', refreshIcons);
  refreshIcons();
  /* Resume a saved session, otherwise show the login screen */
  const session = Auth.restore();
  if (session) login(session.roleKey, { email:session.email });
  else resetLoginForm();
  if (!Store.persistent) Toast.show('Changes won’t be saved', 'This browser blocked IndexedDB, so data will reset when you close the page.', 'warning', 8000);
}
document.addEventListener('DOMContentLoaded', init);
