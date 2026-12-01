/* Shared helpers: DOM, icons, toast, modal, dropdown */
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const refreshIcons = () => { if (window.lucide) lucide.createIcons(); };

/* ---------- Toasts ---------- */
const Toast = {
  icons:{ success:'check-circle-2', error:'alert-circle', info:'info', warning:'alert-triangle' },
  show(title, message = '', type = 'success', ms = 4000){
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.setAttribute('role', 'status');
    el.innerHTML = `<i data-lucide="${this.icons[type]}"></i>
      <div class="toast-body"><strong>${escapeHtml(title)}</strong>${message ? `<span>${escapeHtml(message)}</span>` : ''}</div>
      <button class="icon-btn" style="width:28px;height:28px" aria-label="Dismiss"><i data-lucide="x"></i></button>`;
    const root = $('#toastRoot');
    while (root.children.length >= 3) root.firstElementChild.remove();   // keep the stack short, especially on phones
    root.appendChild(el);
    refreshIcons();
    const close = () => { el.classList.add('leaving'); setTimeout(() => el.remove(), 200); };
    $('button', el).addEventListener('click', close);
    setTimeout(close, ms);
  }
};

/* ---------- Modal ---------- */
const Modal = {
  _last:null,
  open({ title, body = '', size = '', actions = [{ label:'Close', variant:'secondary' }] }){
    this.close();
    this._last = document.activeElement;
    const root = $('#modalRoot');
    root.innerHTML = `<div class="modal-backdrop"><div class="modal ${size ? `modal-${size}` : ''}" role="dialog" aria-modal="true" aria-labelledby="modalTitle" aria-describedby="modalBody">
      <div class="modal-head"><h3 id="modalTitle">${escapeHtml(title)}</h3>
        <button class="icon-btn" data-close aria-label="Close"><i data-lucide="x"></i></button></div>
      <div class="modal-body" id="modalBody">${body}</div>
      <div class="modal-foot"></div></div></div>`;
    const foot = $('.modal-foot', root);
    actions.forEach(a => {
      const b = document.createElement('button');
      b.className = `btn btn-${a.variant || 'secondary'}`;
      b.textContent = a.label;
      b.addEventListener('click', () => { if (a.onClick) a.onClick(); if (a.close !== false) this.close(); });
      foot.appendChild(b);
    });
    root.firstElementChild.addEventListener('click', e => {
      if (e.target.classList.contains('modal-backdrop') || e.target.closest('[data-close]')) this.close();
    });
    refreshIcons();
    /* The page behind the dialog can't be reached while it is open */
    ['appView', 'loginView'].forEach(id => { const el = document.getElementById(id); if (el) el.inert = true; });
    document.body.classList.add('modal-open');
    root.firstElementChild.addEventListener('keydown', e => this._trap(e, root));
    /* Destructive confirmations start on the safe choice (Cancel), everything else on the first field or the main button */
    const danger = actions.some(a => a.variant === 'danger');
    const first = $('.modal-body .input', root) || (danger ? foot.firstElementChild : foot.lastElementChild);
    if (first) first.focus();
  },
  /* Keep Tab and Shift+Tab inside the dialog */
  _trap(e, root){
    if (e.key !== 'Tab') return;
    const items = $$('button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', root)
      .filter(el => !el.closest('[hidden]') && el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || !root.contains(document.activeElement))){ e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
  },
  close(){
    const root = $('#modalRoot');
    if (!root.innerHTML) return;
    root.innerHTML = '';
    ['appView', 'loginView'].forEach(id => { const el = document.getElementById(id); if (el) el.inert = false; });
    document.body.classList.remove('modal-open');
    const back = this._last && document.contains(this._last) ? this._last : $('#content');
    if (back && back.focus) back.focus({ preventScroll:true });
  }
};

/* ---------- Dropdowns ---------- */
function initDropdowns(){
  document.addEventListener('click', e => {
    const toggle = e.target.closest('[data-dropdown-toggle]');
    $$('.dropdown.open').forEach(d => { if (!toggle || d !== toggle.closest('.dropdown')) d.classList.remove('open'); });
    if (toggle){
      const dd = toggle.closest('.dropdown');
      dd.classList.toggle('open');
      toggle.setAttribute('aria-expanded', dd.classList.contains('open'));
    } else if (e.target.closest('.dropdown-item')) {
      $$('.dropdown.open').forEach(d => d.classList.remove('open'));
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape'){ $$('.dropdown.open').forEach(d => d.classList.remove('open')); Modal.close(); }
  });
}

/* ---------- Storage (IndexedDB) ----------
   All app data lives in IndexedDB. Data is loaded into memory once at startup (Store.init), so reads stay
   synchronous; every write is saved to IndexedDB straight away. Other open tabs are kept in sync through a
   BroadcastChannel. Values are copied on read and write, so callers can never change stored data by accident.
   The only exception is the tiny per-tab "session active" flag (session = true), which uses sessionStorage. */
const Store = {
  DB_NAME:'mentorly', STORE:'kv',
  _db:null, _cache:new Map(), _chan:null, _listeners:[], _ready:null, persistent:false,
  _clone(v){ try { return typeof structuredClone === 'function' ? structuredClone(v) : JSON.parse(JSON.stringify(v)); } catch (e) { return v; } },

  /* Opens the database and loads every saved value. Always resolves, even if IndexedDB is unavailable. */
  init(){
    if (this._ready) return this._ready;
    this._ready = new Promise(resolve => {
      const done = () => resolve(this.persistent);
      if (!('indexedDB' in window)) return done();
      let req;
      try { req = indexedDB.open(this.DB_NAME, 1); } catch (e) { return done(); }
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(this.STORE)) req.result.createObjectStore(this.STORE); };
      req.onerror = req.onblocked = () => done();
      req.onsuccess = () => {
        this._db = req.result;
        this._db.onversionchange = () => { this._db.close(); this._db = null; this.persistent = false; };
        try {
          const os = this._db.transaction(this.STORE, 'readonly').objectStore(this.STORE), keys = [], vals = [];
          const kr = os.getAllKeys(), vr = os.getAll();
          vr.onsuccess = () => {
            keys.push(...kr.result); vals.push(...vr.result);
            keys.forEach((k, i) => this._cache.set(k, vals[i]));
            this.persistent = true;
            this._listen();
            done();
          };
          vr.onerror = () => done();
        } catch (e) { done(); }
      };
    });
    return this._ready;
  },
  _listen(){
    if (!('BroadcastChannel' in window)) return;
    try {
      this._chan = new BroadcastChannel('mentorly-store');
      this._chan.onmessage = e => {
        const m = e.data || {};
        if (typeof m.key !== 'string') return;
        m.removed ? this._cache.delete(m.key) : this._cache.set(m.key, m.value);
        this._listeners.forEach(fn => { try { fn(m.key); } catch (err) { /* ignore */ } });
      };
    } catch (e) { this._chan = null; }
  },
  /* Called when another tab changes a stored value */
  onChange(fn){ this._listeners.push(fn); },

  _session(){ try { return window.sessionStorage; } catch (e) { return null; } },
  _persist(key, value, removed){
    if (this._db){
      try {
        const os = this._db.transaction(this.STORE, 'readwrite').objectStore(this.STORE);
        removed ? os.delete(key) : os.put(value, key);
      } catch (e) { /* kept in memory for this session */ }
    }
    if (this._chan){ try { this._chan.postMessage({ key, value, removed:!!removed }); } catch (e) { /* ignore */ } }
  },

  get(key, session = false){
    if (session){
      const a = this._session(); if (!a) return null;
      try { const v = a.getItem(key); return v === null ? null : JSON.parse(v); } catch (e) { return null; }
    }
    return this._cache.has(key) ? this._clone(this._cache.get(key)) : null;
  },
  set(key, value, session = false){
    if (session){
      const a = this._session(); if (!a) return false;
      try { a.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
    }
    const v = this._clone(value);
    this._cache.set(key, v);
    this._persist(key, v, false);
    return true;
  },
  remove(key, session = false){
    if (session){ const a = this._session(); if (a){ try { a.removeItem(key); } catch (e) { /* ignore */ } } return; }
    this._cache.delete(key);
    this._persist(key, null, true);
  }
};
