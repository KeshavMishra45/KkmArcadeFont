/* KKM Games: sound engine. Short game sounds are synthesised with the Web Audio API, so there are always no effect files
   to download. Two parts:
   1) sfx('name')  short game sounds (taps, flips, wins, merges, pacman, ...)
   2) a soft, endless, relaxing background tune for the landing page and menus.
      There are THREE tunes, one per site mode (Normal / Halloween / Christmas, see js/events.js), loaded from
      assets/audio/ (suzume.m4a / halloween.mp3 / christmas.mp3). Switching mode crossfades to the other tune. It gets
      quieter while a game is being played. Browsers only allow sound after a tap/click, so it starts on your first touch.
      The speaker button in the header turns it on/off (music and effects are remembered separately). */
(function () {
  const KEY = 'kkm_sound';
  let cfg = { music: true, sfx: true };
  try { cfg = Object.assign(cfg, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch {} };

  let ctx = null, master, sfxBus, started = false, lastPlay = {};
  const AC = window.AudioContext || window.webkitAudioContext;

  function boot() {
    if (ctx || !AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = .9; master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = cfg.sfx ? .55 : 0; sfxBus.connect(master);
  }

  /* ---------- little synth helpers ---------- */
  function tone(f, t0, dur, { type = 'sine', vol = .3, attack = .004, to = null, bus = null } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(bus || sfxBus); o.start(t0); o.stop(t0 + dur + .05);
  }
  function noise(t0, dur, { vol = .15, freq = 1800, q = .8, type = 'bandpass', sweep = null, bus = null } = {}) {
    const n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(); s.buffer = b;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t0); f.Q.value = q;
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t0 + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(bus || sfxBus); s.start(t0);
  }
  const N = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5 };
  const bell = (f, t, vol = .22, d = .9) => { tone(f, t, d, { vol, attack: .003 }); tone(f * 2, t, d * .5, { vol: vol * .25, attack: .003 }); };

  let dotFlip = 0;
  const SFX = {
    tap(t)    { tone(720, t, .06, { type: 'sine', vol: .16, to: 520 }); },
    pick(t)   { tone(520, t, .09, { type: 'triangle', vol: .2, to: 780 }); },
    place(t)  { tone(330, t, .09, { type: 'triangle', vol: .28, to: 200 }); noise(t, .04, { vol: .08, freq: 2400 }); },
    flip(t)   { noise(t, .09, { vol: .1, freq: 1400, sweep: 3200, q: 1.2 }); tone(900, t + .02, .05, { vol: .08 }); },
    match(t)  { bell(N.E5, t, .2, .5); bell(N.B4 * 2, t + .1, .2, .7); },
    nope(t)   { tone(220, t, .22, { type: 'triangle', vol: .2, to: 150 }); },
    slide(t)  { noise(t, .1, { vol: .09, freq: 700, sweep: 1500, q: .9 }); tone(260, t, .07, { type: 'triangle', vol: .1 }); },
    move(t)   { tone(300, t, .05, { type: 'triangle', vol: .1, to: 260 }); },
    merge(t)  { tone(520, t, .14, { type: 'sine', vol: .25, to: 880 }); tone(1040, t + .03, .1, { vol: .08 }); },
    coin(t)   { tone(988, t, .08, { type: 'square', vol: .07 }); tone(1319, t + .07, .22, { type: 'square', vol: .07 }); },
    win(t)    { [N.C5, N.E5, N.G5, N.C6].forEach((f, i) => bell(f, t + i * .11, .24, .9)); bell(N.E6, t + .5, .18, 1.2); },
    lose(t)   { [N.G4, N.E4, N.C4].forEach((f, i) => tone(f, t + i * .2, .5, { type: 'triangle', vol: .2 })); },
    draw(t)   { bell(N.G4, t, .2, .5); bell(N.G4, t + .17, .2, .6); },
    correct(t){ bell(N.G5, t, .22, .5); bell(N.C6, t + .1, .22, .8); },
    levelup(t){ [N.C5, N.E5, N.G5, N.C6, N.G5, N.C6, N.E6].forEach((f, i) => bell(f, t + i * .09, .2, .7)); },
    start(t)  { noise(t, .35, { vol: .08, freq: 300, sweep: 2400, q: .7 }); bell(N.G4, t + .2, .16, .6); bell(N.D5, t + .3, .16, .8); },
    turn(t)   { bell(N.A5, t, .14, .45); },
    notify(t) { bell(N.E5, t, .2, .6); bell(N.A5, t + .15, .2, .9); },
    welcome(t){ [N.C5, N.G4, N.E5, N.G5].forEach((f, i) => bell(f, t + i * .16, .16, 1.6)); },
    // Ninja Ramen Rush
    dot(t)    { dotFlip ^= 1; tone(dotFlip ? 420 : 520, t, .05, { type: 'square', vol: .045 }); },
    power(t)  { tone(200, t, .5, { type: 'sawtooth', vol: .1, to: 900 }); tone(400, t, .5, { type: 'sine', vol: .12, to: 1200 }); },
    ghost(t)  { tone(500, t, .25, { type: 'square', vol: .08, to: 1400 }); },
    die(t)    { tone(700, t, .9, { type: 'sawtooth', vol: .12, to: 80 }); },
  };

  /* ---------- event-mode sound effects: same names, different voice ---------- */
  const jingle = (t, n = 4, vol = .05, bus = null) => { for (let i = 0; i < n; i++) noise(t + i * .075, .07, { vol: vol * (1 - i * .12), freq: 6800 + i * 300, q: 3, bus }); };
  const T_SFX = {
    normal: {
      eventStart(t) { [N.C5, N.G5, N.E6].forEach((f, i) => bell(f, t + i * .18, .18, 1.2)); },
    },
    halloween: {
      tap(t)     { tone(260, t, .08, { type: 'triangle', vol: .16, to: 190 }); },
      pick(t)    { tone(330, t, .1, { type: 'triangle', vol: .18, to: 247 }); },
      match(t)   { bell(N.E5, t, .2, .6); bell(N.A5, t + .12, .18, .9); },
      nope(t)    { tone(196, t, .3, { type: 'triangle', vol: .2, to: 130 }); },
      win(t)     { [N.A4, N.C5, N.E5, N.A5].forEach((f, i) => bell(f, t + i * .13, .22, 1.1)); bell(110, t, .2, 2.2); },
      lose(t)    { tone(392, t, 1, { type: 'sawtooth', vol: .06, to: 196 }); tone(370, t + .06, 1, { type: 'sine', vol: .12, to: 185 }); },
      draw(t)    { bell(N.E5, t, .18, .6); bell(N.E5 * .94, t + .2, .16, .8); },
      correct(t) { bell(N.E5, t, .2, .5); bell(N.A5, t + .1, .2, .9); },
      levelup(t) { [N.A4, N.C5, N.E5, N.A5, N.E5, N.A5, N.C6].forEach((f, i) => bell(f, t + i * .09, .18, .8)); bell(110, t, .16, 2); },
      start(t)   { noise(t, .5, { vol: .07, freq: 200, sweep: 900, q: .7 }); bell(110, t + .25, .16, 1.4); },
      turn(t)    { bell(N.E5, t, .12, .5); },
      notify(t)  { bell(N.E5, t, .18, .7); bell(N.C5, t + .18, .18, 1); },
      welcome(t) { bell(110, t, .22, 2.6); bell(N.E5, t + .5, .12, 1.8); bell(N.C5, t + .95, .12, 2); },
      eventStart(t) { bell(110, t, .3, 3); bell(110, t + .9, .26, 3); tone(500, t + .4, 1.6, { type: 'sine', vol: .06, to: 900 }); [N.A4, N.C5, N.E5, N.A5].forEach((f, i) => bell(f, t + 1.6 + i * .15, .16, 1.2)); },
    },
    christmas: {
      tap(t)     { tone(2093, t, .1, { vol: .07 }); tone(3136, t + .01, .08, { vol: .035 }); jingle(t, 1, .05); },
      pick(t)    { tone(1568, t, .12, { vol: .1 }); tone(2349, t + .05, .1, { vol: .06 }); },
      match(t)   { bell(N.G5, t, .2, .5); bell(N.C6, t + .1, .2, .8); jingle(t + .05, 3); },
      nope(t)    { bell(N.E4, t, .16, .5); bell(N.C4, t + .14, .14, .6); },
      win(t)     { [0, .17, .34].forEach(d => bell(N.E5, t + d, .2, d === .34 ? .7 : .4)); [N.E5, N.E5, N.E5].forEach((f, i) => bell(f, t + .62 + i * .17, .18, i === 2 ? .7 : .4)); [N.E5, N.G5, N.C5, N.D5, N.E5].forEach((f, i) => bell(f, t + 1.3 + i * .13, .2, i === 4 ? 1.3 : .5)); jingle(t, 6, .05); },
      lose(t)    { [N.G4, N.E4, N.C4].forEach((f, i) => bell(f, t + i * .22, .16, .8)); },
      draw(t)    { bell(N.G4, t, .16, .5); bell(N.G4, t + .17, .16, .6); jingle(t, 2); },
      correct(t) { bell(N.G5, t, .2, .5); bell(N.C6, t + .1, .2, .8); jingle(t + .1, 2); },
      levelup(t) { [N.C5, N.E5, N.G5, N.C6, N.E6].forEach((f, i) => bell(f, t + i * .09, .18, .9)); jingle(t, 6, .05); },
      start(t)   { jingle(t, 5, .06); bell(N.G4, t + .2, .16, .6); bell(N.D5, t + .3, .16, .8); },
      turn(t)    { bell(N.A5, t, .12, .4); jingle(t, 1, .04); },
      notify(t)  { bell(N.G5, t, .2, .6); bell(N.C6, t + .15, .2, .9); jingle(t, 4); },
      welcome(t) { [N.G4, N.D5, N.B4, N.G5].forEach((f, i) => bell(f, t + i * .2, .16, 1.8)); jingle(t + .6, 4, .04); },
      eventStart(t) { [N.C5, N.E5, N.G5, N.C6, N.E6, N.G5 * 2].forEach((f, i) => bell(f, t + i * .13, .18, 1.4)); jingle(t, 8, .06); jingle(t + 1.1, 8, .05); },
    },
  };

  window.sfx = function (name) {
    try {
      const fn = (T_SFX[mode] && T_SFX[mode][name]) || SFX[name];
      if (!cfg.sfx || !fn) return;
      boot(); if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume();
      const now = ctx.currentTime, gap = name === 'dot' ? .02 : .04;
      if (lastPlay[name] && now - lastPlay[name] < gap) return;
      lastPlay[name] = now; fn(now + .005);
    } catch (e) { /* sound must never break a game */ }
  };

  /* ---------- relaxing background music: one audio file per mode ---------- */
  const TRACKS = {
    normal: 'assets/audio/suzume.m4a',
    halloween: 'assets/audio/halloween.mp3',
    christmas: 'assets/audio/christmas.mp3',
  };
  let mode = 'normal';
  const players = {};
  let active = null;
  const inGame = () => /^#\/game\/[^/]+\/[^/]+/.test(location.hash);      // actually playing a level: music goes quieter
  const targetVol = () => !cfg.music || !started || document.hidden ? 0 : (inGame() ? .2 : .5);

  function playerFor(m) {
    if (!TRACKS[m]) return null;
    let a = players[m];
    if (!a) {
      a = new Audio();
      a.preload = 'auto';
      a.loop = true;
      a.src = TRACKS[m];
      a.volume = 0;
      players[m] = a;
    }
    return a;
  }
  function fadeTo(a, to, ms, done) {
    if (!a) return;
    clearInterval(a._ft);
    const from = a.volume, t0 = performance.now(), dur = Math.max(1, ms);
    a._ft = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / dur);
      try { a.volume = Math.max(0, Math.min(1, from + (to - from) * k)); } catch {}
      if (k >= 1) { clearInterval(a._ft); a._ft = null; if (done) done(); }
    }, 30);
  }
  function stopTrack(a, ms = 900) {
    if (!a) return;
    fadeTo(a, 0, ms, () => { try { a.pause(); } catch {} });
  }
  function playTheme(m = mode) {
    const next = playerFor(m);
    if (!next) return;
    if (active && active !== next) stopTrack(active, 900);
    active = next;
    if (!cfg.music || !started || document.hidden) {
      fadeTo(next, 0, 250, () => { try { next.pause(); } catch {} });
      return;
    }
    if (next.paused) {
      next.volume = 0;
      const p = next.play();
      if (p && p.catch) p.catch(() => {});
    }
    fadeTo(next, targetVol(), 1200);
  }
  function startMusic() {
    if (!active) active = playerFor(mode);
    playTheme(mode);
  }
  function applyMusic(fade = 1.6) {
    if (!active) return;
    if (!cfg.music || !started || document.hidden) { stopTrack(active, Math.max(250, fade * 600)); return; }
    if (active.paused) {
      const p = active.play();
      if (p && p.catch) p.catch(() => {});
    }
    fadeTo(active, targetVol(), Math.max(120, fade * 700));
  }
  function setMode(m) {
    if (!TRACKS[m] || m === mode) return;
    mode = m; lastPlay = {};
    if (started) playTheme(mode);                                      // otherwise the right tune simply starts with the music
  }

  /* ---------- first touch starts everything ---------- */
  function unlock() {
    boot();
    const go = () => {
      if (started) return; started = true;
      startMusic(); applyMusic(2.5);
      if (cfg.sfx && /^#?\/?$|^#\/(games)?$/.test(location.hash)) window.sfx('welcome');   // soft hello chime on the landing page
    };
    if (ctx && ctx.state !== 'running') { try { ctx.resume().catch(() => {}); } catch {} }
    go();
    ['pointerdown', 'keydown', 'touchstart'].forEach(e => removeEventListener(e, unlock, true));
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(e => addEventListener(e, unlock, true));
  addEventListener('hashchange', () => applyMusic(1.2));
  document.addEventListener('visibilitychange', () => {            // no sound (and no battery use) while the tab is hidden
    if (document.hidden) {
      if (ctx) ctx.suspend();
      if (active) { clearInterval(active._ft); active._ft = null; try { active.pause(); } catch {} }
    } else if (started) {
      if (ctx) ctx.resume();
      if (cfg.music && active) { const p = active.play(); if (p && p.catch) p.catch(() => {}); applyMusic(.6); }
    }
  });

  /* ---------- click sounds for everything (cards, cells, tiles, buttons) ---------- */
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('button,a,.cell,.mcard,.pick,.ptile,[role=button]');
    if (!t || t.disabled || t.id === 'sfxBtn') return;
    if (t.classList.contains('cell')) return window.sfx('place');
    if (t.classList.contains('mcard')) return t.classList.contains('up') ? 0 : window.sfx('flip');
    if (t.classList.contains('pick')) return window.sfx('pick');
    if (t.classList.contains('ptile')) return window.sfx('slide');
    window.sfx('tap');
  }, true);

  /* ---------- speaker button in the header: tap = everything on/off, long-press or right-click = effects only ---------- */
  function paintBtn(b) {
    const on = cfg.music || cfg.sfx;
    b.innerHTML = on
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
    b.title = on ? 'Sound on (tap to mute)' : 'Sound off (tap to turn on)';
    b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  function mountBtn() {
    const acct = document.querySelector('.acct'); if (!acct || document.getElementById('sfxBtn')) return;
    const b = document.createElement('a'); b.id = 'sfxBtn'; b.className = 'ico'; b.href = '#'; b.setAttribute('role', 'button');
    paintBtn(b); acct.insertBefore(b, acct.firstChild);
    b.addEventListener('click', ev => {
      ev.preventDefault(); ev.stopPropagation(); boot();
      const on = cfg.music || cfg.sfx; cfg.music = cfg.sfx = !on; save();
      if (!started) started = true;
      if (ctx) { sfxBus.gain.value = cfg.sfx ? .55 : 0; ctx.resume(); }
      if (cfg.music) startMusic(); else if (active) stopTrack(active, 400);
      applyMusic(1);
      paintBtn(b); if (cfg.sfx) setTimeout(() => window.sfx('pick'), 30);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountBtn); else mountBtn();
  window.kkmSound = { get config() { return { ...cfg }; }, get mode() { return mode; }, get ready() { return !!(started && (!ctx || ctx.state === 'running')); }, setMode };
})();
