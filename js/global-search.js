/* Stage 10 – Top-bar quick search.
   Searches only what the signed-in role may open: mentors (admin, mentee), mentees (admin, mentor) and goals (mentor, mentee).
   Choosing a result opens its page. Keyboard: type, ArrowUp/ArrowDown, Enter, Esc. */
const GlobalSearch = (() => {
  const MAX = 5;
  let items = [], active = -1;

  const norm = s => String(s || '').toLowerCase();
  const hit = (q, ...fields) => fields.some(f => norm(Array.isArray(f) ? f.join(' ') : f).includes(q));

  function collect(q){
    const u = state.user; if (!u || !q) return [];
    const role = u.roleKey, actor = currentActor(), out = [];
    if (role === 'admin' || role === 'mentee'){
      const base = role === 'admin' ? 'mentors' : 'find-mentor';
      MENTORS.filter(m => hit(q, m.name, m.department, m.title, m.expertise || [])).slice(0, MAX)
        .forEach(m => out.push({ group:'Mentors', icon:'users-round', label:m.name, meta:`${m.title || 'Mentor'} · ${m.department}`, go:`${base}/${m.id}` }));
    }
    if (role === 'admin' || role === 'mentor'){
      let list = MENTEES;
      if (role === 'mentor'){
        const ids = new Set(Mentorships.forMentor(actor.mentorId).map(ms => ms.menteeId));
        list = MENTEES.filter(m => ids.has(m.id));
      }
      list.filter(m => hit(q, m.name, m.department, m.focus, m.email)).slice(0, MAX)
        .forEach(m => out.push({ group:'Mentees', icon:'user-round', label:m.name, meta:`${m.department}${m.focus ? ' · ' + m.focus : ''}`, go: role === 'admin' ? 'mentees' : 'my-mentees' }));
    }
    if (role === 'mentor' || role === 'mentee'){
      Goals.visible(actor).filter(g => { const m = getMentee(g.menteeId); return hit(q, g.title, m ? m.name : ''); }).slice(0, MAX)
        .forEach(g => { const m = getMentee(g.menteeId); out.push({ group:'Goals', icon:'target', label:g.title, meta: role === 'mentor' && m ? m.name : 'Goal', go:'goals' }); });
    }
    return out;
  }

  function render(q){
    const box = $('#gsResults'), input = $('#gsInput'); if (!box) return;
    items = collect(norm(q.trim())); active = -1;
    if (!q.trim()){ close(); return; }
    let lastGroup = '', html = '';
    items.forEach((it, i) => {
      if (it.group !== lastGroup){ html += `<div class="dropdown-label" role="presentation">${it.group}</div>`; lastGroup = it.group; }
      html += `<button type="button" class="dropdown-item gs-item" role="option" id="gsOpt${i}" data-gs="${i}"><i data-lucide="${it.icon}"></i><span class="gs-text"><strong>${escapeHtml(it.label)}</strong><span class="muted small">${escapeHtml(it.meta)}</span></span></button>`;
    });
    box.innerHTML = html || `<div class="gs-empty muted small">No results for “${escapeHtml(q.trim())}”.</div>`;
    box.hidden = false; input.setAttribute('aria-expanded', 'true');
    refreshIcons();
  }
  function close(){
    const box = $('#gsResults'), input = $('#gsInput'); if (!box) return;
    box.hidden = true; box.innerHTML = ''; items = []; active = -1;
    input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant');
  }
  function choose(i){
    const it = items[i]; if (!it) return;
    const input = $('#gsInput'); input.value = ''; close();
    navigate(it.go);
  }
  function move(d){
    if (!items.length) return;
    active = (active + d + items.length) % items.length;
    $$('.gs-item').forEach((b, i) => b.classList.toggle('is-active', i === active));
    const el = $(`#gsOpt${active}`); if (el){ $('#gsInput').setAttribute('aria-activedescendant', el.id); el.scrollIntoView({ block:'nearest' }); }
  }

  function init(){
    const input = $('#gsInput'), box = $('#gsResults'); if (!input || !box) return;
    input.addEventListener('input', () => render(input.value));
    input.addEventListener('focus', () => { if (input.value.trim()) render(input.value); });
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown'){ e.preventDefault(); move(1); }
      else if (e.key === 'ArrowUp'){ e.preventDefault(); move(-1); }
      else if (e.key === 'Enter'){ e.preventDefault(); choose(active >= 0 ? active : 0); }
      else if (e.key === 'Escape'){ if (input.value || !box.hidden){ input.value = ''; close(); } }
    });
    box.addEventListener('mousedown', e => e.preventDefault());       // keep focus in the input so a click registers
    box.addEventListener('click', e => { const b = e.target.closest('[data-gs]'); if (b) choose(Number(b.dataset.gs)); });
    document.addEventListener('click', e => { if (!e.target.closest('.search')) close(); });
  }
  return { init, clear(){ const i = $('#gsInput'); if (i) i.value = ''; close(); } };
})();
