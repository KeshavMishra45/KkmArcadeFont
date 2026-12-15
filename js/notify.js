/* KKM Games: friends + push notifications panel (bell icon in the header).
   Talks to /api/friends/* and /api/notify/*. Push itself is delivered by sw.js. */
(() => {
  const E = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tz = () => -new Date().getTimezoneOffset();                     // minutes ahead of UTC (India = 330)
  const bell = document.getElementById('bellBtn');
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  let state = { friends: [], incoming: [], outgoing: [] }, settings = { friendOnline: true, challenge: true, event: true }, pushOn = false, msg = '';

  const urlB64 = b => { const p = '='.repeat((4 - b.length % 4) % 4), s = (b + p).replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
  const isIOSBrowser = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !(window.navigator.standalone === true);

  async function currentSub() {
    if (!supported) return null;
    try { const reg = await navigator.serviceWorker.ready; return await reg.pushManager.getSubscription(); } catch { return null; }
  }

  async function enablePush() {
    if (!supported) throw new Error(isIOSBrowser() ? 'On iPhone, add KKM Games to your Home Screen first, then open it from there.' : 'This browser does not support notifications.');
    const key = await api.get('/api/notify/key');
    if (!key.enabled) throw new Error('Notifications are not set up on the server yet.');
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error('Notifications are blocked. Allow them in your browser/site settings, then try again.');
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64(key.publicKey) });
    await api.post('/api/notify/subscribe', { subscription: sub.toJSON(), tz: tz() });
    window.kkmReportChallenge && kkmReportChallenge();
  }
  async function disablePush() {
    const sub = await currentSub();
    if (sub) { await api.post('/api/notify/unsubscribe', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe().catch(() => {}); }
  }
  window.kkmEnablePush = () => enablePush();

  // called by app.js right before logout: stop this device getting the old player's notifications
  window.kkmPushLogout = async () => {
    const tok = api.token; if (!tok || !supported) return;
    const sub = await currentSub(); if (!sub) return;
    fetch(API_BASE + '/api/notify/unsubscribe', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
    sub.unsubscribe().catch(() => {});
  };

  // called by app.js whenever daily challenge progress or claims change (debounced)
  let rt;
  window.kkmReportChallenge = () => {
    clearTimeout(rt);
    rt = setTimeout(async () => {
      if (typeof user === 'undefined' || !user || !api.token) return;
      const d = day(), claimed = CHALLENGES.filter(c => d.claimed[c.id]).length;
      try { await api.post('/api/notify/challenge', { date: d.date, claimed, total: CHALLENGES.length, tz: tz() }); } catch {}
    }, 1500);
  };

  /* ---------- panel ---------- */
  let dlg;
  function ensureDlg() {
    if (dlg) return dlg;
    dlg = document.createElement('dialog'); dlg.id = 'friendsDlg'; dlg.className = 'fr-dlg';
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
    document.body.appendChild(dlg); return dlg;
  }
  const av = id => { try { return avatarImg(getAv(id)); } catch { return ''; } };
  const person = (p, extra) => `<li class="fr-row"><span class="fr-av">${av(p.avatar)}</span><span class="fr-nm"><b>${E(p.name)}</b><small>@${E(p.playerId)}</small></span>${p.online !== undefined ? `<i class="fr-dot ${p.online ? 'on' : ''}" title="${p.online ? 'Online' : 'Offline'}"></i>` : ''}${extra || ''}</li>`;

  function render() {
    const perm = supported ? Notification.permission : 'unsupported';
    const status = !supported ? (isIOSBrowser() ? 'On iPhone/iPad: tap Share, then "Add to Home Screen", and open KKM Games from there to use notifications.' : 'This browser does not support notifications.')
      : perm === 'denied' ? 'Notifications are blocked for this site. Allow them in your browser settings.'
      : pushOn ? 'Notifications are ON for this device.' : 'Get alerts when friends come online, when new events start and before your daily challenges run out.';
    dlg.innerHTML = `
      <div class="fr-head"><h2>Friends &amp; alerts</h2><button class="btn ghost fr-x" data-x aria-label="Close">✕</button></div>
      <section class="fr-sec"><h3>Notifications</h3>
        <p class="muted small">${E(status)}</p>
        ${supported && perm !== 'denied' ? `<button class="btn" data-push>${pushOn ? 'Turn off on this device' : 'Turn on notifications'}</button>` : ''}
        <label class="fr-chk"><input type="checkbox" data-set="friendOnline" ${settings.friendOnline ? 'checked' : ''}> A friend comes online</label>
        <label class="fr-chk"><input type="checkbox" data-set="challenge" ${settings.challenge ? 'checked' : ''}> Daily challenge reminder (10 PM, if unfinished)</label>
        <label class="fr-chk"><input type="checkbox" data-set="event" ${settings.event !== false ? 'checked' : ''}> New events start</label>
        ${pushOn ? '<p class="small"><a href="#" data-test>Send a test notification</a></p>' : ''}
      </section>
      <section class="fr-sec"><h3>Friends</h3>
        <div class="fr-add"><input id="frId" maxlength="21" placeholder="Friend's player ID" autocapitalize="off" spellcheck="false" aria-label="Friend's player ID"><button class="btn" data-add>Add</button></div>
        <p class="small fr-msg" role="status">${E(msg)}</p>
        ${state.incoming.length ? `<h4>Requests</h4><ul class="fr-list">${state.incoming.map(p => person(p, `<button class="btn go fr-b" data-acc="${E(p.playerId)}">Accept</button><button class="btn ghost fr-b" data-dec="${E(p.playerId)}">✕</button>`)).join('')}</ul>` : ''}
        <ul class="fr-list">${state.friends.length ? state.friends.map(p => person(p, `<button class="btn ghost fr-b" data-rm="${E(p.playerId)}" title="Remove friend">Remove</button>`)).join('') : '<li class="muted small">No friends yet. Add someone by their player ID. They must accept your request.</li>'}</ul>
        ${state.outgoing.length ? `<h4>Waiting for reply</h4><ul class="fr-list">${state.outgoing.map(p => person(p, `<button class="btn ghost fr-b" data-dec="${E(p.playerId)}">Cancel</button>`)).join('')}</ul>` : ''}
      </section>`;
    wire();
  }

  async function load() {
    try {
      const [f, k] = await Promise.all([api.get('/api/friends'), api.get('/api/auth/me')]);
      state = f; settings = k.user.notif || settings; setBadge();
    } catch (e) { msg = e.message; }
    pushOn = !!(await currentSub()) && supported && Notification.permission === 'granted';
  }
  const setBadge = () => { if (!bell) return; const n = state.incoming.length; bell.dataset.n = n || ''; bell.classList.toggle('has', n > 0); };

  async function act(path, body, okMsg) {
    try { await api.post(path, body); msg = okMsg || ''; } catch (e) { msg = e.message; }
    await load(); render();
  }
  function wire() {
    const q = s => dlg.querySelector(s), qa = s => dlg.querySelectorAll(s);
    q('[data-x]').onclick = () => dlg.close();
    const pb = q('[data-push]');
    if (pb) pb.onclick = async () => { pb.disabled = true; try { pushOn ? await disablePush() : await enablePush(); msg = ''; } catch (e) { msg = e.message; } await load(); render(); };
    qa('[data-set]').forEach(c => c.onchange = async () => {
      try { const r = await api.put('/api/notify/settings', { [c.dataset.set]: c.checked, tz: tz() }); settings = r.notif; } catch (e) { msg = e.message; render(); }
    });
    const t = q('[data-test]'); if (t) t.onclick = async e => { e.preventDefault(); try { await api.post('/api/notify/test'); msg = 'Test sent. It should appear in a moment.'; } catch (x) { msg = x.message; } render(); };
    const add = () => { const v = q('#frId').value.trim(); if (v) act('/api/friends/request', { playerId: v }, 'Friend request sent.'); };
    q('[data-add]').onclick = add; q('#frId').onkeydown = e => { if (e.key === 'Enter') add(); };
    qa('[data-acc]').forEach(b => b.onclick = () => act('/api/friends/accept', { playerId: b.dataset.acc }, 'You are now friends.'));
    qa('[data-dec]').forEach(b => b.onclick = () => act('/api/friends/decline', { playerId: b.dataset.dec }));
    qa('[data-rm]').forEach(b => b.onclick = () => { if (confirm('Remove this friend?')) act('/api/friends/remove', { playerId: b.dataset.rm }); });
  }

  async function open(e) {
    if (e) e.preventDefault();
    if (typeof user === 'undefined' || !user) { msg = ''; return document.getElementById('loginBtn').click(); }
    ensureDlg(); msg = ''; dlg.innerHTML = '<p class="muted" style="padding:1rem">Loading…</p>'; dlg.showModal();
    await load(); render();
  }
  if (bell) bell.addEventListener('click', open);

  // show the bell only when logged in; refresh the request badge
  let lastUser = null;
  async function sync() {
    const u = typeof user !== 'undefined' ? user : null;
    if (bell) bell.hidden = !u;
    if (u && (!lastUser || lastUser.id !== u.id)) {
      try { state = await api.get('/api/friends'); setBadge(); } catch {}
      window.kkmReportChallenge && kkmReportChallenge();
    }
    lastUser = u;
  }
  document.addEventListener('kkm:user', sync);
  sync();
  setInterval(() => { if (!document.hidden && lastUser) api.get('/api/friends').then(f => { state = f; setBadge(); }).catch(() => {}); }, 120000);
})();
