/* Stage 3 – Mentor directory and mentor profile (request rules live in mentorship.js since Stage 4).
   Used by the "Mentors" (admin) and "Find Mentor" (mentee) pages. */

const Directory = (() => {
  const esc = escapeHtml;
  const PAGES = ['mentors', 'find-mentor'];
  const PREF_KEY = 'mentorly.directory.filters';
  const SORTS = {
    'name-asc':'Name: A–Z',
    'name-desc':'Name: Z–A',
    'exp-desc':'Experience: most first',
    'exp-asc':'Experience: least first',
    'avail':'Availability: most available first'
  };
  const SKILLS_COLLAPSED = 12;
  const REQUEST_MIN = 20, REQUEST_MAX = 500;

  /* Skills ordered by how many mentors have them, then alphabetically */
  const skillCount = {};
  MENTORS.forEach(m => m.skills.forEach(s => { skillCount[s] = (skillCount[s] || 0) + 1; }));
  const ALL_SKILLS = Object.keys(skillCount).sort((a, b) => skillCount[b] - skillCount[a] || a.localeCompare(b));

  const byId = id => MENTORS.find(m => m.id === id) || null;
  const role = () => state.user.roleKey;
  const canRequest = () => role() === 'mentee';
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const avatarTone = m => Number(String(m.id).replace(/\D/g, '')) % 6;

  /* ---------- Filter state (persisted) ---------- */
  const defaults = () => ({ q:'', depts:[], skills:[], avail:[], sort:'name-asc' });
  function loadPrefs(){
    const saved = Store.get(PREF_KEY), p = defaults();
    if (!saved || typeof saved !== 'object') return p;
    const keep = (v, allowed) => Array.isArray(v) ? v.filter(x => allowed.includes(x)) : [];
    p.q = typeof saved.q === 'string' ? saved.q.slice(0, 80) : '';
    p.depts = keep(saved.depts, MENTOR_DEPARTMENTS);
    p.skills = keep(saved.skills, ALL_SKILLS);
    p.avail = keep(saved.avail, Object.keys(AVAILABILITY));
    if (SORTS[saved.sort]) p.sort = saved.sort;
    return p;
  }
  let prefs = loadPrefs();
  let expandedSkills = false;
  let filtersOpen = false;
  const filterCount = () => prefs.depts.length + prefs.skills.length + prefs.avail.length;
  const hasActive = () => !!prefs.q.trim() || filterCount() > 0;

  function matches(m){
    const tokens = prefs.q.toLowerCase().split(/\s+/).filter(Boolean);
    if (tokens.length){
      const hay = [m.name, m.department, m.title, ...m.skills, ...m.expertise].join(' | ').toLowerCase();
      if (!tokens.every(t => hay.includes(t))) return false;
    }
    if (prefs.depts.length && !prefs.depts.includes(m.department)) return false;
    if (prefs.avail.length && !prefs.avail.includes(m.availability)) return false;
    if (prefs.skills.length && !prefs.skills.every(s => m.skills.includes(s))) return false;
    return true;
  }
  function sortMentors(list){
    const byName = (a, b) => a.name.localeCompare(b.name);
    const cmp = {
      'name-asc':byName,
      'name-desc':(a, b) => byName(b, a),
      'exp-desc':(a, b) => b.experience - a.experience || byName(a, b),
      'exp-asc':(a, b) => a.experience - b.experience || byName(a, b),
      'avail':(a, b) => AVAILABILITY[a.availability].rank - AVAILABILITY[b.availability].rank || b.experience - a.experience || byName(a, b)
    }[prefs.sort];
    return list.slice().sort(cmp);
  }

  /* ---------- Shared markup ---------- */
  const avatar = (m, cls = '') => m.avatar ? `<span class="avatar ${cls} avatar-t${avatarTone(m)} has-img" aria-hidden="true"><img src="${esc(m.avatar)}" alt=""></span>`
    : `<span class="avatar ${cls} avatar-t${avatarTone(m)}" aria-hidden="true">${esc(m.initials)}</span>`;
  const availBadge = m => {
    const a = AVAILABILITY[m.availability];
    return `<span class="badge badge-dot ${a.tone === 'gray' ? '' : `badge-${a.tone}`}">${a.label}</span>`;
  };
  function requestButton(m, size = ''){
    if (!canRequest()) return '';
    const sz = size ? ` btn-${size}` : '';
    const chk = MentorRequests.check(currentActor().menteeId, m.id);
    if (chk.ok) return `<button type="button" class="btn btn-primary${sz}" data-dir-request="${m.id}"><i data-lucide="send"></i>Request mentor</button>`;
    if (chk.code === 'pending') return `<button type="button" class="btn btn-secondary${sz}" disabled><i data-lucide="check"></i>Request sent</button>`;
    if (chk.code === 'current') return `<button type="button" class="btn btn-secondary${sz}" disabled><i data-lucide="user-check"></i>Your mentor</button>`;
    return `<button type="button" class="btn btn-secondary${sz}" disabled title="${esc(chk.reason)}"><i data-lucide="send"></i>Request mentor</button>`;
  }

  function cardHTML(m){
    const picked = m.skills.filter(s => prefs.skills.includes(s));
    const ordered = [...picked, ...m.skills.filter(s => !picked.includes(s))];
    const shown = ordered.slice(0, 4), extra = ordered.length - shown.length;
    return `
    <article class="card mentor-card" aria-labelledby="mc-${m.id}">
      <div class="mentor-card-top">
        ${avatar(m, 'avatar-lg')}
        <div class="mentor-card-id">
          <h3 id="mc-${m.id}"><button type="button" class="link-btn" data-dir-profile="${m.id}">${esc(m.name)}</button></h3>
          <p class="muted small">${esc(m.title)}</p>
        </div>
      </div>
      <div class="chips"><span class="badge badge-indigo">${esc(m.department)}</span>${availBadge(m)}</div>
      <dl class="mentor-meta">
        <div><dt>Expertise</dt><dd>${m.expertise.map(esc).join(' · ')}</dd></div>
        <div><dt>Experience</dt><dd>${plural(m.experience, 'year')}</dd></div>
      </dl>
      <div class="chips" aria-label="Skills">
        ${shown.map(s => `<span class="badge ${picked.includes(s) ? 'badge-indigo' : ''}">${esc(s)}</span>`).join('')}
        ${extra > 0 ? `<span class="badge" title="${esc(ordered.slice(4).join(', '))}">+${extra}</span>` : ''}
      </div>
      <p class="mentor-bio">${esc(m.bio)}</p>
      <div class="mentor-actions">
        <button type="button" class="btn btn-secondary btn-sm" data-dir-profile="${m.id}"><i data-lucide="user-round"></i>View profile</button>
        ${requestButton(m, 'sm')}
      </div>
    </article>`;
  }

  /* ---------- Directory (list) view ---------- */
  function listHTML(pageId){
    const item = navItemsFor(role()).find(n => n.id === pageId);
    const m = pageMeta(role(), pageId);
    const dept = MENTOR_DEPARTMENTS.map(d => `
      <label class="check"><input type="checkbox" data-dir-filter="depts" value="${esc(d)}"><span>${esc(d)}</span>
        <span class="muted small filter-count">${MENTORS.filter(x => x.department === d).length}</span></label>`).join('');
    const avail = Object.keys(AVAILABILITY).map(k => `
      <label class="check"><input type="checkbox" data-dir-filter="avail" value="${k}"><span class="avail-dot tone-${AVAILABILITY[k].tone}" aria-hidden="true"></span><span>${AVAILABILITY[k].label}</span>
        <span class="muted small filter-count">${MENTORS.filter(x => x.availability === k).length}</span></label>`).join('');
    const skills = ALL_SKILLS.map((s, i) => `
      <button type="button" class="skill-chip" data-dir-skill="${esc(s)}" data-extra="${i >= SKILLS_COLLAPSED}" aria-pressed="false">${esc(s)}</button>`).join('');
    return `
    <div data-dir-root="list">
      <div class="page-head"><div><h1>${item.label}</h1><p>${m.sub}</p></div>
        ${m.cta ? `<button class="btn btn-primary" data-action="modal"><i data-lucide="plus"></i>${m.cta}</button>` : ''}</div>

      <div class="dir-toolbar">
        <div class="input-wrap dir-search"><i data-lucide="search"></i>
          <input id="dirSearch" class="input" type="search" placeholder="Search by name, skill or department" aria-label="Search mentors by name, skill or department" autocomplete="off"></div>
        <div class="dir-sort">
          <label for="dirSort" class="sr-only">Sort mentors</label>
          <select id="dirSort" class="input">${Object.entries(SORTS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
        </div>
        <button type="button" class="btn btn-secondary dir-filter-toggle" id="dirFilterToggle" data-dir-toggle aria-expanded="false" aria-controls="dirFilters">
          <i data-lucide="sliders-horizontal"></i>Filters<span class="count" id="dirFilterCount" hidden></span></button>
      </div>

      <div class="dir-layout">
        <aside class="card dir-filters" id="dirFilters" aria-label="Filters">
          <div class="card-header" style="margin:0"><h3>Filters</h3>
            <button type="button" class="btn btn-ghost btn-sm" data-dir-clear>Clear all</button></div>
          <fieldset class="filter-group"><legend>Department</legend><div class="filter-list">${dept}</div></fieldset>
          <fieldset class="filter-group"><legend>Availability</legend><div class="filter-list">${avail}</div></fieldset>
          <fieldset class="filter-group"><legend>Skills</legend>
            <div class="chips" id="dirSkills">${skills}</div>
            <button type="button" class="btn btn-ghost btn-sm text-btn" id="dirSkillsMore" data-dir-more></button>
            <p class="muted small" style="margin-top:var(--sp-2)">Mentors must have every selected skill.</p>
          </fieldset>
        </aside>

        <div class="dir-main">
          <div class="dir-summary">
            <p class="muted" id="dirCount" aria-live="polite"></p>
            <div class="chips" id="dirActive"></div>
            <button type="button" class="btn btn-ghost btn-sm" id="dirClearTop" data-dir-clear hidden><i data-lucide="x"></i>Clear filters</button>
          </div>
          <div class="mentor-grid" id="dirResults"></div>
        </div>
      </div>
    </div>`;
  }

  function emptyHTML(){
    return `<div class="empty dir-empty"><span class="stat-icon"><i data-lucide="search-x"></i></span>
      <h3>No mentors match your search</h3>
      <p>Try a different name, skill or department, or remove some filters to see more mentors.</p>
      <button type="button" class="btn btn-secondary" data-dir-clear><i data-lucide="x"></i>Clear filters</button></div>`;
  }

  function activeTags(){
    const tag = (type, value, label) =>
      `<button type="button" class="filter-tag" data-dir-remove="${type}|${esc(value)}" aria-label="Remove filter: ${esc(label)}">${esc(label)}<i data-lucide="x"></i></button>`;
    return [
      prefs.q.trim() ? tag('q', '', `Search: “${prefs.q.trim()}”`) : '',
      ...prefs.depts.map(d => tag('depts', d, d)),
      ...prefs.avail.map(a => tag('avail', a, AVAILABILITY[a].label)),
      ...prefs.skills.map(s => tag('skills', s, s))
    ].join('');
  }

  function syncControls(){
    const root = $('[data-dir-root="list"]'); if (!root) return;
    $$('[data-dir-filter]', root).forEach(cb => { cb.checked = prefs[cb.dataset.dirFilter].includes(cb.value); });
    $$('[data-dir-skill]', root).forEach(b => {
      const on = prefs.skills.includes(b.dataset.dirSkill);
      b.setAttribute('aria-pressed', on);
      b.hidden = b.dataset.extra === 'true' && !expandedSkills && !on;
    });
    const more = $('#dirSkillsMore', root);
    more.textContent = expandedSkills ? 'Show fewer skills' : `Show all ${ALL_SKILLS.length} skills`;
    more.setAttribute('aria-expanded', expandedSkills);
    const search = $('#dirSearch', root); if (search.value !== prefs.q) search.value = prefs.q;
    $('#dirSort', root).value = prefs.sort;
    const n = filterCount(), pill = $('#dirFilterCount', root);
    pill.hidden = !n; pill.textContent = n;
    $('#dirFilters', root).classList.toggle('open', filtersOpen);
    $('#dirFilterToggle', root).setAttribute('aria-expanded', filtersOpen);
  }

  function renderResults(){
    const root = $('[data-dir-root="list"]'); if (!root) return;
    const list = sortMentors(MENTORS.filter(matches));
    $('#dirCount', root).textContent = `Showing ${list.length} of ${MENTORS.length} mentors`;
    $('#dirActive', root).innerHTML = activeTags();
    $('#dirClearTop', root).hidden = !hasActive();
    $('#dirResults', root).innerHTML = list.length ? list.map(cardHTML).join('') : emptyHTML();
    refreshIcons();
  }

  function apply(){
    Store.set(PREF_KEY, prefs);
    syncControls();
    renderResults();
  }

  function mountList(){
    const root = $('[data-dir-root="list"]');
    let timer;
    $('#dirSearch', root).addEventListener('input', e => {
      clearTimeout(timer);
      timer = setTimeout(() => { prefs.q = e.target.value.slice(0, 80); apply(); }, 150);
    });
    $('#dirSort', root).addEventListener('change', e => { prefs.sort = e.target.value; apply(); });
    root.addEventListener('change', e => {
      const cb = e.target.closest('[data-dir-filter]'); if (!cb) return;
      const key = cb.dataset.dirFilter, set = new Set(prefs[key]);
      cb.checked ? set.add(cb.value) : set.delete(cb.value);
      prefs[key] = [...set];
      apply();
    });
    root.addEventListener('click', e => {
      const t = e.target.closest('[data-dir-profile],[data-dir-request],[data-dir-clear],[data-dir-remove],[data-dir-skill],[data-dir-more],[data-dir-toggle]');
      if (!t || !root.contains(t)) return;
      if (t.hasAttribute('data-dir-profile')) return navigate(`${state.page}/${t.dataset.dirProfile}`);
      if (t.hasAttribute('data-dir-request')) return openRequest(t.dataset.dirRequest);
      if (t.hasAttribute('data-dir-clear')){ prefs = { ...defaults(), sort:prefs.sort }; return apply(); }
      if (t.hasAttribute('data-dir-remove')){
        const [type, ...rest] = t.dataset.dirRemove.split('|'), value = rest.join('|');
        if (type === 'q') prefs.q = ''; else prefs[type] = prefs[type].filter(x => x !== value);
        return apply();
      }
      if (t.hasAttribute('data-dir-skill')){
        const s = t.dataset.dirSkill;
        prefs.skills = prefs.skills.includes(s) ? prefs.skills.filter(x => x !== s) : [...prefs.skills, s];
        return apply();
      }
      if (t.hasAttribute('data-dir-more')){ expandedSkills = !expandedSkills; return syncControls(); }
      if (t.hasAttribute('data-dir-toggle')){ filtersOpen = !filtersOpen; return syncControls(); }
    });
    syncControls();
    renderResults();
  }

  /* ---------- Profile view ---------- */
  function profileActions(m){
    return `${requestButton(m)}`;
  }
  function profileHTML(m){
    const c = m.contact, a = AVAILABILITY[m.availability];
    const label = (navItemsFor(role()).find(n => n.id === state.page) || {}).label || 'mentors';
    const fact = (k, v) => `<div class="fact"><dt>${k}</dt><dd>${v}</dd></div>`;
    const contact = (icon, v, href) => `<li><i data-lucide="${icon}"></i>${href ? `<a href="${href}">${esc(v)}</a>` : `<span>${esc(v)}</span>`}</li>`;
    return `
    <div data-dir-root="profile" data-mentor="${m.id}">
      <div class="profile-back"><button type="button" class="btn btn-ghost btn-sm" data-go="${state.page}"><i data-lucide="arrow-left"></i>Back to ${esc(label)}</button></div>

      <section class="card mentor-hero">
        ${avatar(m, 'avatar-xl')}
        <div class="mentor-hero-main">
          <h1>${esc(m.name)}</h1>
          <p class="muted">${esc(m.title)}</p>
          <div class="chips" style="margin-top:var(--sp-3)"><span class="badge badge-indigo">${esc(m.department)}</span>${availBadge(m)}
            <span class="badge">${plural(m.experience, 'year')} experience</span></div>
        </div>
        <div class="mentor-hero-actions" id="profileActions">${profileActions(m)}</div>
      </section>

      <div class="profile-layout">
        <div class="stack">
          <section class="card"><h3>About</h3><p class="profile-text">${esc(m.bio)}</p></section>
          <section class="card"><h3>Mentoring approach</h3><p class="profile-text">${esc(m.approach)}</p></section>
          <section class="card"><h3>Expertise</h3><div class="chips">${m.expertise.map(x => `<span class="badge badge-indigo">${esc(x)}</span>`).join('')}</div></section>
          <section class="card"><h3>Skills</h3><div class="chips">${m.skills.map(x => `<span class="badge">${esc(x)}</span>`).join('')}</div></section>
        </div>
        <div class="stack">
          <section class="card"><h3>At a glance</h3>
            <dl class="fact-list">
              ${fact('Experience', plural(m.experience, 'year'))}
              ${fact('Mentees guided', m.menteesGuided)}
              ${fact('Availability', availBadge(m))}
              ${fact('Schedule', esc(m.availabilityNote))}
              ${fact('Session format', esc(c.format))}
              ${fact('Typical response', esc(c.response))}
            </dl>
            <p class="muted small" style="margin-top:var(--sp-3)">${a.hint}.</p>
          </section>
          <section class="card"><h3>Contact</h3>
            <ul class="contact-list">
              ${contact('mail', c.email, `mailto:${esc(c.email)}`)}
              ${contact('phone', c.phone)}
              ${contact('map-pin', c.location)}
              ${contact('clock', c.timezone)}
              ${contact('link', c.profile)}
            </ul>
            <p class="muted small" style="margin-top:var(--sp-3)">Demo contact details (mock data).</p>
          </section>
        </div>
      </div>
    </div>`;
  }
  function notFoundHTML(pageId){
    const label = (navItemsFor(role()).find(n => n.id === pageId) || {}).label || 'mentors';
    return `
    <div data-dir-root="missing">
      <div class="empty"><span class="stat-icon"><i data-lucide="user-round-x"></i></span>
        <h3>Mentor not found</h3><p>This profile doesn’t exist or may have been removed.</p>
        <button type="button" class="btn btn-secondary" data-go="${pageId}"><i data-lucide="arrow-left"></i>Back to ${esc(label)}</button></div>
    </div>`;
  }
  function mountProfile(){
    const root = $('[data-dir-root="profile"]');
    root.addEventListener('click', e => {
      const t = e.target.closest('[data-dir-request]');
      if (t) openRequest(t.dataset.dirRequest);
    });
  }

  /* ---------- Request mentor (creates a mock record only) ---------- */
  function openRequest(id){
    const m = byId(id);
    if (!m || !canRequest()) return;
    const chk = MentorRequests.check(currentActor().menteeId, m.id);
    if (!chk.ok){ Toast.show('Can’t send request', chk.reason, 'warning'); refreshAfterRequest(m); return; }
    const first = m.name.split(' ')[0];
    Modal.open({
      title:`Request ${m.name} as your mentor`,
      body:`<form class="stack" id="reqForm" novalidate>
        <div class="req-mentor">${avatar(m, 'avatar-sm')}
          <div class="grow"><strong class="block">${esc(m.name)}</strong><span class="muted small">${esc(m.title)} · ${esc(m.department)}</span></div>
          ${availBadge(m)}</div>
        <div class="field"><label for="reqTopic">What would you like mentoring on?</label>
          <select id="reqTopic" class="input">${[...m.expertise, 'Something else'].map(t => `<option>${esc(t)}</option>`).join('')}</select></div>
        <div class="field"><label for="reqMessage">Message to ${esc(first)}</label>
          <textarea id="reqMessage" class="input textarea" rows="4" maxlength="${REQUEST_MAX}" aria-describedby="reqMessageError reqCount"
            placeholder="Introduce yourself and share what you hope to achieve."></textarea>
          <div class="field-foot"><p class="field-error" id="reqMessageError" hidden>Please write at least ${REQUEST_MIN} characters so ${esc(first)} understands your goals.</p>
            <span class="muted small" id="reqCount">0 / ${REQUEST_MAX}</span></div></div>
        <div class="field"><label for="reqFormat">Preferred session format</label>
          <select id="reqFormat" class="input"><option>Video call</option><option>In person</option><option>Chat</option></select></div>
      </form>`,
      actions:[
        { label:'Cancel', variant:'secondary' },
        { label:'Send request', variant:'primary', close:false, onClick:() => submitRequest(m) }
      ]
    });
    const msg = $('#reqMessage');
    msg.addEventListener('input', () => {
      msg.classList.remove('invalid'); $('#reqMessageError').hidden = true;
      $('#reqCount').textContent = `${msg.value.length} / ${REQUEST_MAX}`;
    });
    $('#reqForm').addEventListener('submit', e => { e.preventDefault(); submitRequest(m); });
  }
  function submitRequest(m){
    const msg = $('#reqMessage');
    if (!msg) return;
    const message = msg.value.trim();
    if (message.length < REQUEST_MIN){
      msg.classList.add('invalid'); $('#reqMessageError').hidden = false; msg.focus(); return;
    }
    const res = MentorRequests.create({ mentorId:m.id, menteeId:currentActor().menteeId, topic:$('#reqTopic').value, message, format:$('#reqFormat').value });
    Modal.close();
    if (!res.ok) Toast.show('Couldn’t send request', res.error, 'error');
    else Toast.show('Request sent', `${m.name} can now accept or decline your request. Track it under My Requests.`, 'success');
    renderNav();
    refreshAfterRequest(m);
  }
  function refreshAfterRequest(m){
    const list = $('[data-dir-root="list"]');
    if (list) renderResults();
    const actions = $('#profileActions');
    if (actions){ actions.innerHTML = profileActions(m); refreshIcons(); }
  }

  /* ---------- Public API ---------- */
  return {
    handles:id => PAGES.includes(id),
    render(pageId, sub){
      if (!sub) return listHTML(pageId);
      const m = byId(sub);
      return m ? profileHTML(m) : notFoundHTML(pageId);
    },
    mount(){
      if ($('[data-dir-root="list"]')) mountList();
      else if ($('[data-dir-root="profile"]')) mountProfile();
    },
    titleFor(sub){ const m = byId(sub); return m ? m.name : 'Mentor not found'; }
  };
})();
