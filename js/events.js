/* KKM Games: site-wide EVENT MODE (Normal / Halloween / Christmas).
   - The server keeps ONE current mode for everybody (GET /api/event). Only the admin account can change it (PUT /api/admin/event).
   - This file applies the mode: body class (ev-halloween / ev-christmas -> css/style.css re-skins the site), floating effects,
     the music + sound effects (js/sfx.js), and a small pill in the header. Event quests live in app.js (EVENT_QUESTS).
   - It also draws the Admin page (#/admin).
   Loaded after ambient.js and before app.js. Uses api, user, esc at call time (declared in api.js / app.js). */
(function () {
  const KEY = 'kkm_event';
  const MODES = {
    normal:    { label: 'Normal',    icon: '🏯', color: '#070a24', blurb: 'The classic KKM Games look: floating lanterns and calm temple music.',
                 feats: ['Lantern sky background', 'Calm pentatonic music-box music', 'Daily challenges only'], img: 'assets/ui/game-bg.jpg' },
    halloween: { label: 'Halloween', icon: '🎃', color: '#12062a', blurb: 'A haunted mountain temple: purple fog, ghosts, bats and glowing pumpkins.',
                 feats: ['Haunted temple background + ghosts and bats', 'Slow, eerie-but-relaxing minor music with wind', 'Halloween event quests with bonus points'], img: 'assets/ui/halloween-bg.jpg' },
    christmas: { label: 'Christmas', icon: '🎄', color: '#0b1236', blurb: 'A snowy mountain temple at night: falling snow, sky lanterns and warm bells.',
                 feats: ['Snowy temple background + falling snow', 'Warm glockenspiel and sleigh-bell music', 'Christmas event quests with bonus points'], img: 'assets/ui/christmas-bg.jpg' },
  };
  let state = { mode: 'normal', startedAt: 0, season: 1 };
  try { const c = JSON.parse(localStorage.getItem(KEY)); if (c && MODES[c.mode]) state = Object.assign(state, c); } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };
  let ready = false, fxMode = null;
  const html = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const EVENT_NOTICE = {
    halloween: { title: '🎃 Halloween Event has started!', body: 'Spooky theme, eerie music and special Halloween quests are live. Tap to see the quests and bonus points!' },
    christmas: { title: '🎄 Christmas Event has started!', body: 'Snowy theme, festive music and special Christmas quests are live. Tap to see the quests and bonus points!' },
  };
  function notifyEventLocal(mode) {
    const meta = EVENT_NOTICE[mode]; if (!meta || !('Notification' in window)) return;
    const tag = `event-${mode}-${state.season || 1}`;
    const opts = { body: meta.body, icon: 'icons/icon-192.png', badge: 'icons/favicon-48.png', tag, data: { url: './index.html#/challenge' } };
    const show = () => {
      if (Notification.permission !== 'granted') return;
      const sw = navigator.serviceWorker;
      if (sw && sw.ready) sw.ready.then(r => r.showNotification(meta.title, opts)).catch(() => { try { new Notification(meta.title, opts); } catch {} });
      else { try { new Notification(meta.title, opts); } catch {} }
      if (window.kkmEnablePush) window.kkmEnablePush().catch(() => {});
    };
    if (Notification.permission === 'granted') show();
    else if (Notification.permission === 'default') Notification.requestPermission().then(p => { if (p === 'granted') show(); }).catch(() => {});
  }

  /* ---------- floating effects ---------- */
  const svgURI = s => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
  const GHOST = svgURI('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 80"><path d="M32 3C16 3 7 17 7 34v39l9-8 8 9 8-9 8 9 8-9 9 8V34C57 17 48 3 32 3z" fill="#f1e9ff"/><ellipse cx="23" cy="32" rx="5" ry="7" fill="#2a1646"/><ellipse cx="41" cy="32" rx="5" ry="7" fill="#2a1646"/><ellipse cx="32" cy="48" rx="5" ry="6.5" fill="#2a1646"/></svg>');
  const BAT = svgURI('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 32"><path d="M32 11C29 4 21 2 7 6c7 2 7 8 3 14 8-4 12-2 16 6 2-4 4-6 6-6s4 2 6 6c4-8 8-10 16-6-4-6-4-12 3-14C43 2 35 4 32 11z" fill="#0b0613"/></svg>');
  const rnd = (a, b) => a + Math.random() * (b - a);

  function buildFx(mode) {
    let layer = document.getElementById('evfx');
    if (!layer) { layer = document.createElement('div'); layer.id = 'evfx'; layer.setAttribute('aria-hidden', 'true'); document.body.insertBefore(layer, document.querySelector('.top')); }
    layer.replaceChildren(); layer.className = mode === 'normal' ? '' : 'on ' + mode;
    if (mode === 'normal') return;
    const w = innerWidth, small = w < 700, k = small ? .55 : w < 1200 ? .8 : 1;
    const add = (cls, css, inner) => { const e = document.createElement('div'); e.className = cls; e.style.cssText = css; if (inner) e.innerHTML = inner; layer.appendChild(e); return e; };
    if (mode === 'christmas') {
      for (let i = 0; i < Math.round(70 * k); i++) {
        const s = rnd(2, 6.5), d = rnd(9, 22);
        add('sf', `left:${rnd(-2, 100).toFixed(1)}%;--s:${s.toFixed(1)}px;--d:${d.toFixed(1)}s;--dl:-${rnd(0, d).toFixed(1)}s;--dx:${rnd(-90, 90).toFixed(0)}px;--o:${rnd(.45, .95).toFixed(2)};--b:${s > 5 ? 1.2 : 0}px`);
      }
    } else {
      for (let i = 0; i < Math.round(26 * k); i++) {          // glowing embers drifting up
        const s = rnd(2, 5), d = rnd(14, 30);
        add('em', `left:${rnd(0, 100).toFixed(1)}%;--s:${s.toFixed(1)}px;--d:${d.toFixed(1)}s;--dl:-${rnd(0, d).toFixed(1)}s;--dx:${rnd(-60, 60).toFixed(0)}px;--o:${rnd(.5, 1).toFixed(2)}`);
      }
      for (let i = 0; i < Math.round(6 * k) + 1; i++) {       // ghosts drifting across
        const d = rnd(50, 95), h = rnd(38, 74);
        add('gh' + (Math.random() < .5 ? ' r' : ''), `top:${rnd(6, 70).toFixed(0)}vh;--h:${h.toFixed(0)}px;--d:${d.toFixed(0)}s;--dl:-${rnd(0, d).toFixed(0)}s;--o:${rnd(.3, .6).toFixed(2)};--bob:${rnd(3, 6).toFixed(1)}s`, `<i style="background-image:${GHOST}"></i>`);
      }
      for (let i = 0; i < Math.round(5 * k) + 1; i++) {       // bats flapping across
        const d = rnd(16, 34), w2 = rnd(34, 64);
        add('bt' + (Math.random() < .5 ? ' r' : ''), `top:${rnd(2, 48).toFixed(0)}vh;--w:${w2.toFixed(0)}px;--d:${d.toFixed(0)}s;--dl:-${rnd(0, d).toFixed(0)}s;--fl:${rnd(.28, .45).toFixed(2)}s`, `<i style="background-image:${BAT}"></i>`);
      }
    }
  }

  /* ---------- header pill + splash ---------- */
  function pill() {
    let p = document.getElementById('evPill');
    if (!p) {
      const logo = document.querySelector('.top .logo'); if (!logo) return null;
      p = document.createElement('a'); p.id = 'evPill'; p.className = 'ev-pill'; p.href = '#/challenge'; logo.insertAdjacentElement('afterend', p);
    }
    return p;
  }
  function splash(mode) {
    const m = MODES[mode];
    const el = document.createElement('div'); el.className = 'ev-splash ' + mode;
    el.innerHTML = mode === 'normal'
      ? `<b>${m.icon}</b><span>Back to normal mode</span>`
      : `<b>${m.icon}</b><span>${m.label} event has started!</span><small>New look, new music, new quests</small>`;
    document.body.appendChild(el); setTimeout(() => el.remove(), 4200);
  }

  /* ---------- apply ---------- */
  function apply(announce) {
    const mode = state.mode, m = MODES[mode], b = document.body;
    b.classList.remove('ev-halloween', 'ev-christmas'); if (mode !== 'normal') b.classList.add('ev-' + mode);
    const tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.setAttribute('content', m.color);
    if (fxMode !== mode) { fxMode = mode; buildFx(mode); }
    const p = pill(); if (p) { p.hidden = mode === 'normal'; p.textContent = `${m.icon} ${m.label}`; p.title = `${m.label} event is on. Tap to see the event quests.`; }
    if (window.kkmSound && kkmSound.setMode) kkmSound.setMode(mode);
    if (announce) {
      splash(mode);
      if (window.kkmSound && kkmSound.ready) window.sfx('eventStart');
      if (mode !== 'normal') notifyEventLocal(mode);
    }
    document.dispatchEvent(new CustomEvent('kkm:event', { detail: Object.assign({ announce: !!announce }, state) }));
  }

  /* ---------- server sync ---------- */
  function set(d, live) {
    if (!d || !MODES[d.mode]) return;
    const prev = state.mode, prevSeason = state.season;
    state = { mode: d.mode, startedAt: +d.startedAt || 0, season: +d.season || 1 }; save();
    const changed = prev !== state.mode;
    if (changed || !fxMode) apply(changed && live && ready);
    else if (live && prevSeason !== state.season) document.dispatchEvent(new CustomEvent('kkm:event', { detail: Object.assign({ announce: false }, state) }));   // quests were reset
  }
  async function pull() {
    try { set(await api.get('/api/event'), true); } catch { /* offline or server asleep: keep what we have */ }
    ready = true;
  }
  let busy = false;
  async function change(mode, restart) {                                  // admin only (the server checks the role again)
    if (busy) return; busy = true;
    try {
      const prev = state.mode, d = await api.put('/api/admin/event', { mode, restart: restart === true });
      ready = true; set(d, false);
      if (prev !== state.mode) {
        splash(state.mode);
        if (window.kkmSound && kkmSound.ready) window.sfx('eventStart');
        if (state.mode !== 'normal') notifyEventLocal(state.mode);
      }
      return d;
    }
    finally { busy = false; }
  }

  window.kkmEvent = {
    MODES,
    get mode() { return state.mode; }, get startedAt() { return state.startedAt; }, get season() { return state.season; },
    set, pull, change,
  };

  apply(false);                       // show the last known mode straight away (no flash of the wrong theme)
  setTimeout(pull, 0);
  setInterval(() => { if (!document.hidden) pull(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pull(); });
  addEventListener('resize', (() => { let t; return () => { clearTimeout(t); t = setTimeout(() => { buildFx(state.mode); }, 300); }; })());

  /* ---------- ADMIN PAGE (#/admin) ---------- */
  const cheatsOn = () => { try { return localStorage.getItem('kkm_cheats') !== 'off'; } catch { return true; } };
  window.kkmCheatsOn = cheatsOn;

  window.adminPage = function adminPage() {
    const v = document.getElementById('view');
    if (typeof user === 'undefined' || !user || user.role !== 'admin') {
      v.innerHTML = `<section class="page"><h2>Admin</h2><div class="panel"><h3>Admins only</h3><p class="muted">Log in with the admin account to open the control room.</p>
        ${user ? '' : '<button class="btn" id="admLogin">Log in</button>'}</div></section>`;
      const b = document.getElementById('admLogin'); if (b) b.onclick = () => { setAuthMode('login'); document.getElementById('loginDlg').showModal(); };
      return;
    }
    const cur = MODES[state.mode], since = state.startedAt ? new Date(state.startedAt).toLocaleString() : 'the beginning';
    const card = key => {
      const m = MODES[key], on = state.mode === key;
      const btn = on ? '<button class="btn ghost" disabled>Active now</button>'
        : key === 'normal' ? '<button class="btn" data-mode="normal">Stop event · back to normal</button>' : `<button class="btn go" data-mode="${key}">Start ${m.label} event</button>`;
      return `<article class="adm-card ${on ? 'on' : ''} ${key}">
        <div class="adm-img" style="background-image:url('${m.img}')"><span>${m.icon}</span>${on ? '<em>LIVE</em>' : ''}</div>
        <div class="adm-body"><h3>${m.label}</h3><p class="muted">${m.blurb}</p>
          <ul>${m.feats.map(f => `<li>${html(f)}</li>`).join('')}</ul>
          <div class="adm-act">${btn}<button class="btn ghost" data-prev="${key}" title="Hear this mode's music on this device only">🔊 Preview music</button></div></div></article>`;
    };
    v.innerHTML = `<section class="page adm">
      <h2>Admin Control Room</h2>
      <p class="muted">Signed in as <b>@${html(user.playerId)}</b>. Anything you change here goes live for every player straight away.</p>
      <div class="adm-now"><span class="adm-dot"></span><div><b>${cur.icon} ${cur.label} mode</b><small>since ${html(since)}</small></div></div>
      <div class="adm-grid">${['normal', 'halloween', 'christmas'].map(card).join('')}</div>
      <div class="adm-row">
        <div class="panel adm-box"><h3>Event quests</h3>
          <p class="muted">Players' event quest progress is kept while you switch modes. Reset it to start a fresh event for everybody (rewards can be earned again).</p>
          <button class="btn ghost" id="admReset" ${state.mode === 'normal' ? 'disabled' : ''}>Reset event quests for everyone</button></div>
        <div class="panel adm-box"><h3>Cheat panel</h3>
          <p class="muted">Active for your account in every <b>online match</b>: best-move hints, the rival's hidden picks and boards. Press the <kbd>\`</kbd> key (backtick) to hide or show it during a match.</p>
          <label class="adm-sw"><input type="checkbox" id="admCheat" ${cheatsOn() ? 'checked' : ''}><i></i><span id="admCheatTxt">${cheatsOn() ? 'Cheats ON' : 'Cheats OFF'}</span></label></div>
      </div>
      <p class="muted small" id="admMsg" role="status" style="min-height:1.4em;margin-top:1rem"></p>
    </section>`;

    const msg = t => { const e = document.getElementById('admMsg'); if (e) e.textContent = t || ''; };
    v.querySelectorAll('[data-mode]').forEach(b => b.onclick = async () => {
      b.disabled = true; msg('Switching…');
      try { await change(b.dataset.mode); } catch (e) { msg(e.message); if (e.status === 401) { api.setToken(null); } b.disabled = false; return; }
      adminPage(); msg(`Done. ${MODES[state.mode].label} mode is live for everyone.`);
    });
    const reset = document.getElementById('admReset');
    if (reset) reset.onclick = async () => {
      if (!confirm('Reset event quest progress for ALL players?')) return;
      msg('Resetting…');
      try { const d = await api.put('/api/admin/event', { mode: state.mode, restart: true }); set(d, true); msg('Event quests were reset for everyone.'); } catch (e) { msg(e.message); }
    };
    document.getElementById('admCheat').onchange = e => {
      try { localStorage.setItem('kkm_cheats', e.target.checked ? 'on' : 'off'); } catch {}
      document.getElementById('admCheatTxt').textContent = e.target.checked ? 'Cheats ON' : 'Cheats OFF';
      if (window.hkPanel && window.hkPanel.refresh) window.hkPanel.refresh();
    };
    let previewing = null;
    const stopPreview = () => { if (previewing && window.kkmSound) { kkmSound.setMode(state.mode); } previewing = null; v.querySelectorAll('[data-prev]').forEach(b => b.textContent = '🔊 Preview music'); };
    v.querySelectorAll('[data-prev]').forEach(b => b.onclick = () => {
      if (previewing === b.dataset.prev) return stopPreview();
      stopPreview(); previewing = b.dataset.prev; b.textContent = '⏹ Stop preview';
      if (window.kkmSound) kkmSound.setMode(previewing);
      msg(`Previewing ${MODES[previewing].label} music on this device only.`);
    });
    addEventListener('hashchange', stopPreview, { once: true });
  };
})();
