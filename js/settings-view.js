/* Stage 10 – Profile & Settings (UI).
   Routes: settings (profile) · settings/notifications · settings/appearance */

const SettingsView = (() => {
  const esc = escapeHtml, icon = n => `<i data-lucide="${n}"></i>`;
  const role = () => state.user.roleKey;
  const TABS = [['settings', 'Profile', 'user'], ['settings/notifications', 'Notifications', 'bell'], ['settings/appearance', 'Appearance', 'palette']];
  let draft = { skills:[], avatar:'' };   // unsaved avatar and skills while the profile form is open

  const tabsNav = active => `<nav class="tabs" aria-label="Settings sections">${TABS.map(([go, label]) =>
    `<button type="button" class="tab" data-go="${go}" ${go === active ? 'aria-current="page"' : ''}>${label}</button>`).join('')}</nav>`;
  const head = (sub) => `<div class="page-head"><div><h1>Settings</h1><p>${esc(sub)}</p></div></div>`;

  /* Avatar: a photo if there is one, otherwise the initials */
  const avatarBox = (p, name) => p.avatar ? `<img src="${esc(p.avatar)}" alt="">` : `<span aria-hidden="true">${esc(Profiles.initials(name || p.name))}</span>`;

  /* ================= Profile ================= */
  function profilePage(){
    const key = Profiles.keyFor(), p = Profiles.get(key), depts = Profiles.departments(key);
    draft = { skills:p.skills.slice(), avatar:p.avatar };
    const field = (id, label, control, extra = '', hint = '') => `<div class="field ${extra}"><label for="${id}">${label}</label>${control}${hint ? `<p class="muted small" id="${id}Hint">${hint}</p>` : ''}<p class="field-error" id="${id}Err" role="alert" hidden></p></div>`;
    return `<div data-st-root="profile">
      ${head(pageMeta(role(), 'settings').sub)}${tabsNav('settings')}
      <form id="spForm" class="card sp-card" novalidate>
        <div class="sp-avatar-row">
          <div class="sp-avatar" id="spAvatar">${avatarBox(p)}</div>
          <div class="sp-avatar-body">
            <h2>Profile photo</h2><p class="muted small">PNG, JPG, WebP or GIF. It is resized in your browser and stored only on this device.</p>
            <div class="row"><button type="button" class="btn btn-secondary btn-sm" id="spUpload">${icon('upload')}Upload photo</button>
              <button type="button" class="btn btn-ghost btn-sm" id="spRemove" ${p.avatar ? '' : 'hidden'}>${icon('trash-2')}Remove</button></div>
            <input id="spFile" class="tv-sr" type="file" accept="image/png,image/jpeg,image/webp,image/gif" tabindex="-1" aria-label="Choose a profile photo">
            <p class="field-error" id="spAvatarErr" role="alert" hidden></p>
          </div>
        </div>
        <div class="form-grid">
          ${field('spName', 'Full name', `<input id="spName" class="input" maxlength="${PROFILE_LIMITS.name}" autocomplete="name" value="${esc(p.name)}" aria-required="true">`)}
          ${field('spEmail', 'Email address', `<input id="spEmail" class="input" type="email" autocomplete="email" value="${esc(p.email)}" aria-required="true">`, '', 'You also use this address to sign in.')}
          ${field('spDept', 'Department', `<select id="spDept" class="input">${key === 'admin' ? '<option value="">Not set</option>' : ''}${depts.map(d => `<option value="${esc(d)}"${d === p.department ? ' selected' : ''}>${esc(d)}</option>`).join('')}</select>`)}
          ${field('spRole', 'Role', `<div class="static-val" id="spRole">${esc(state.user.role)}</div>`)}
          ${field('spBio', 'Bio', `<textarea id="spBio" class="input textarea" maxlength="${PROFILE_LIMITS.bio}" placeholder="A few lines about you and what you’re working on">${esc(p.bio)}</textarea><p class="muted small sp-count" id="spBioCount" aria-hidden="true"></p>`, 'full')}
          <div class="field full"><label for="spSkillInput">Skills</label>
            <div class="sp-skills" id="spSkills"></div>
            <div class="sp-skill-add"><input id="spSkillInput" class="input" maxlength="${PROFILE_LIMITS.skill}" autocomplete="off" placeholder="Add a skill and press Enter" aria-describedby="spSkillsHint"><button type="button" class="btn btn-secondary" id="spSkillAdd">${icon('plus')}Add</button></div>
            <p class="muted small" id="spSkillsHint">Up to ${PROFILE_LIMITS.skills} skills. ${role() === 'mentor' ? 'They appear on your mentor profile in the directory.' : 'They appear in your report.'}</p>
            <p class="field-error" id="spSkillsErr" role="alert" hidden></p></div>
        </div>
        <div class="sp-actions"><button type="button" class="btn btn-secondary" id="spReset">Discard changes</button><button type="submit" class="btn btn-primary" id="spSave">Save changes</button></div>
      </form></div>`;
  }

  function renderSkills(){
    const box = $('#spSkills'); if (!box) return;
    box.innerHTML = draft.skills.length ? draft.skills.map((s, i) => `<span class="sp-chip">${esc(s)}<button type="button" data-sp="rm-skill" data-i="${i}" aria-label="Remove skill ${esc(s)}">${icon('x')}</button></span>`).join('') : '<span class="muted small">No skills added yet.</span>';
    refreshIcons();
  }
  function addSkill(){
    const input = $('#spSkillInput'), err = $('#spSkillsErr'); err.hidden = true;
    const parts = input.value.split(',').map(s => s.trim()).filter(Boolean);
    if (!parts.length) return;
    for (const s of parts){
      if (s.length > PROFILE_LIMITS.skill){ err.textContent = `Each skill must be under ${PROFILE_LIMITS.skill} characters.`; err.hidden = false; return; }
      if (draft.skills.some(x => x.toLowerCase() === s.toLowerCase())) continue;
      if (draft.skills.length >= PROFILE_LIMITS.skills){ err.textContent = `You can add up to ${PROFILE_LIMITS.skills} skills.`; err.hidden = false; return; }
      draft.skills.push(s);
    }
    input.value = ''; renderSkills(); input.focus();
  }

  /* Read an image file, crop it to a square and shrink it, so the stored avatar stays small */
  function readAvatar(file){
    return new Promise((resolve, reject) => {
      if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) return reject(new Error('Choose a PNG, JPG, WebP or GIF image.'));
      if (file.size > PROFILE_LIMITS.avatarBytes) return reject(new Error('That image is too large. Choose one under 5 MB.'));
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('That file couldn’t be read. Try another image.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('That file isn’t a valid image.'));
        img.onload = () => {
          const size = 192, c = document.createElement('canvas'); c.width = c.height = size;
          const ctx = c.getContext('2d'), s = Math.min(img.width, img.height);
          ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, size, size);
          ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
          resolve(c.toDataURL('image/jpeg', 0.85));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function showErrors(errs){
    $$('#spForm .field-error').forEach(p => { p.hidden = true; });
    $$('#spForm .input').forEach(i => { i.classList.remove('invalid'); i.removeAttribute('aria-invalid'); });
    const map = { name:'spName', email:'spEmail', department:'spDept', bio:'spBio', skills:'spSkills', avatar:'spAvatar' };
    let first = null;
    Object.entries(errs).forEach(([k, msg]) => {
      const id = map[k] || 'spName', p = $(`#${id}Err`) || $(`#${id === 'spSkills' ? 'spSkills' : id}Err`), input = $(`#${id}`);
      if (p){ p.textContent = msg; p.hidden = false; }
      if (input && input.classList.contains('input')){ input.classList.add('invalid'); input.setAttribute('aria-invalid', 'true'); first = first || input; }
      else if (k === 'skills') first = first || $('#spSkillInput');
    });
    if (first) first.focus();
  }

  function mountProfile(){
    const form = $('#spForm'); if (!form) return;
    const bio = $('#spBio'), count = $('#spBioCount');
    const updateCount = () => { count.textContent = `${bio.value.length} / ${PROFILE_LIMITS.bio}`; };
    bio.addEventListener('input', updateCount); updateCount(); renderSkills();
    $('#spSkillAdd').addEventListener('click', addSkill);
    $('#spSkillInput').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ','){ e.preventDefault(); addSkill(); } });
    form.addEventListener('click', e => { const b = e.target.closest('[data-sp="rm-skill"]'); if (b){ draft.skills.splice(Number(b.dataset.i), 1); renderSkills(); $('#spSkillInput').focus(); } });
    const setAvatar = url => {
      draft.avatar = url;
      $('#spAvatar').innerHTML = avatarBox({ avatar:url }, $('#spName').value || state.user.name);
      $('#spRemove').hidden = !url;
    };
    $('#spUpload').addEventListener('click', () => $('#spFile').click());
    $('#spFile').addEventListener('change', async e => {
      const file = e.target.files[0], err = $('#spAvatarErr'); err.hidden = true; if (!file) return;
      try { setAvatar(await readAvatar(file)); } catch (ex) { err.textContent = ex.message; err.hidden = false; }
      e.target.value = '';
    });
    $('#spRemove').addEventListener('click', () => { setAvatar(''); $('#spUpload').focus(); });
    $('#spName').addEventListener('input', () => { if (!draft.avatar) $('#spAvatar').innerHTML = avatarBox({ avatar:'' }, $('#spName').value || state.user.name); });
    $('#spReset').addEventListener('click', () => { api.refresh(); Toast.show('Changes discarded', 'Your profile was reset to the saved version.', 'info'); });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const res = Profiles.save({ name:$('#spName').value, email:$('#spEmail').value, department:$('#spDept').value, bio:bio.value, skills:draft.skills, avatar:draft.avatar });
      if (!res.ok){ showErrors(res.errors); Toast.show('Check your details', 'Some fields need your attention.', 'error'); return; }
      /* Bring the signed-in user and the shell up to date */
      const acct = DEMO_USERS[role()];
      Object.assign(state.user, { name:acct.name, initials:acct.initials, email:acct.email, avatar:acct.avatar });
      Auth.update({ email:acct.email });
      applyUserToShell(); Chrome.refresh();
      Toast.show('Profile saved', 'Your changes are now visible across the app.', 'success');
      api.refresh();
    });
  }

  /* ================= Notifications ================= */
  function notificationsPage(){
    const rcp = Notifications.recipient(), n = Prefs.notif(rcp), cats = NOTIFY_CATEGORIES.filter(c => c.roles.includes(role()));
    const sw = (id, label, hint, on) => `<label class="sp-switch" for="${id}"><span class="sp-switch-text"><strong>${esc(label)}</strong><span class="muted small">${esc(hint)}</span></span>
      <input id="${id}" class="sp-switch-input" type="checkbox" role="switch" ${on ? 'checked' : ''}><span class="sp-switch-ui" aria-hidden="true"></span></label>`;
    return `<div data-st-root="notifications">
      ${head(pageMeta(role(), 'settings').sub)}${tabsNav('settings/notifications')}
      <section class="card sp-card" aria-labelledby="spNtfTitle">
        <div class="card-header"><div><h2 id="spNtfTitle">Notify me about</h2><p class="muted small">Turned-off categories stop creating new notifications. Existing notifications stay in your history.</p></div><span class="muted small" id="spSaved" role="status" aria-live="polite"></span></div>
        <div class="sp-switches">${cats.map(c => sw(`ntf-${c.id}`, c.label, c.hint, n[c.id])).join('')}</div>
      </section>
      ${role() === 'admin' ? '' : `<section class="card sp-card" aria-labelledby="spAlertTitle">
        <div class="card-header"><div><h2 id="spAlertTitle">Pop-up alerts</h2><p class="muted small">Short messages that appear on screen while you use the app.</p></div></div>
        <div class="sp-switches">${sw('ntf-toasts', 'New message alerts', 'Show a pop-up when a message arrives while you are on another page', n.toasts)}</div></section>`}
    </div>`;
  }
  function mountNotifications(){
    const rcp = Notifications.recipient();
    $$('.sp-switch-input').forEach(input => input.addEventListener('change', () => {
      const id = input.id.replace('ntf-', ''), res = Prefs.setNotif(rcp, { [id]:input.checked });
      const out = $('#spSaved'); if (out && res.ok) out.textContent = 'Saved';
      if (!res.ok) Toast.show('Couldn’t save', res.error, 'error');
    }));
  }

  /* ================= Appearance ================= */
  function appearancePage(){
    const cur = Prefs.theme();
    return `<div data-st-root="appearance">
      ${head(pageMeta(role(), 'settings').sub)}${tabsNav('settings/appearance')}
      <section class="card sp-card" aria-labelledby="spThemeTitle">
        <div class="card-header"><div><h2 id="spThemeTitle">Theme</h2><p class="muted small">Your choice is saved on this device. You can also switch quickly with the button in the header.</p></div></div>
        <div class="sp-themes" role="radiogroup" aria-labelledby="spThemeTitle">${Object.entries(THEMES).map(([k, t]) => `
          <label class="sp-theme" for="theme-${k}"><input id="theme-${k}" class="sp-theme-input" type="radio" name="theme" value="${k}" ${cur === k ? 'checked' : ''}>
            <span class="sp-theme-card"><span class="sp-preview sp-preview-${k}" aria-hidden="true"><i></i><i></i><i></i></span>
              <span class="sp-theme-text">${icon(t.icon)}<strong>${t.label}</strong><span class="muted small">${t.hint}</span></span></span></label>`).join('')}</div>
        <p class="muted small" id="spThemeNow" role="status" aria-live="polite"></p>
      </section></div>`;
  }
  const themeNow = () => { const el = $('#spThemeNow'); if (el) el.textContent = `Currently showing the ${Theme.resolved()} theme${Prefs.theme() === 'system' ? ' (from your device setting)' : ''}.`; };
  function mountAppearance(){
    $$('.sp-theme-input').forEach(r => r.addEventListener('change', () => {
      if (!r.checked) return;
      Prefs.setTheme(r.value); themeNow();
      Toast.show('Theme updated', `${THEMES[r.value].label} theme applied.`, 'success');
    }));
    themeNow();
  }

  /* ================= API ================= */
  function render(pageId, sub){
    if (sub === 'notifications') return notificationsPage();
    if (sub === 'appearance') return appearancePage();
    return profilePage();
  }
  function mount(pageId, sub){
    if (sub === 'notifications') mountNotifications();
    else if (sub === 'appearance') mountAppearance();
    else mountProfile();
  }
  const api = {
    handles:id => id === 'settings', subs:id => id === 'settings',
    render, mount,
    titleFor(sub){ return sub === 'notifications' ? 'Notification settings' : sub === 'appearance' ? 'Appearance' : 'Profile'; },
    /* Redraw the current settings tab (after saving or discarding) */
    refresh(){
      if (state.page !== 'settings') return;
      const y = window.scrollY;
      $('#content').innerHTML = render('settings', state.sub);
      refreshIcons(); mount('settings', state.sub);
      window.scrollTo(0, y);
    },
    /* The theme was changed elsewhere (header button): keep the radios in step */
    liveRefresh(){ if (state.page === 'settings' && state.sub === 'appearance'){ const r = $(`#theme-${Prefs.theme()}`); if (r) r.checked = true; themeNow(); } }
  };
  PageViews.register(['settings'], api);
  return api;
})();
