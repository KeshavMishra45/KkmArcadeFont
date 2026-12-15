/* KKM Games: sound engine. Everything is synthesised with the Web Audio API, so there are no audio files to download
   and it works offline. Two parts:
   1) sfx('name')  short game sounds (taps, flips, wins, merges, pacman, ...)
   2) a soft, endless, relaxing background tune (gentle chords + bell notes with reverb) for the landing page and menus.
      There are THREE tunes, one per site mode (Normal / Halloween / Christmas, see js/events.js). They are all generated live,
      so there are still no audio files. Switching mode crossfades to the other tune. It gets quieter while a game is being played.
   Browsers only allow sound after a tap/click, so it starts on your first touch. The speaker button in the header turns it
   on/off (music and effects are remembered separately). */
(function () {
  const KEY = 'kkm_sound';
  let cfg = { music: true, sfx: true };
  try { cfg = Object.assign(cfg, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch {} };

  let ctx = null, master, sfxBus, musicBus, verb, started = false, musicTimer = null, nextChord = 0, chordI = 0, lastPlay = {};
  const AC = window.AudioContext || window.webkitAudioContext;

  function boot() {
    if (ctx || !AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = .9; master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = cfg.sfx ? .55 : 0; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(master);
    // reverb: a short generated tail
    verb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.6, buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8); }
    verb.buffer = buf;
    const vg = ctx.createGain(); vg.gain.value = .55; verb.connect(vg); vg.connect(musicBus);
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

  /* ---------- relaxing background music: one generated tune per mode ---------- */
  // normal:    Cmaj9 -> Am9 -> Fmaj9 -> G6, C major pentatonic music-box notes (warm, open)
  // halloween: Am -> Fmaj7 -> Dm -> E7, A minor pentatonic celesta notes, slow, sparse, with a soft wind and a far-away bell
  // christmas: Gmaj7 -> Em7 -> Cmaj9 -> D6/9, G major pentatonic glockenspiel notes, with a faint sleigh-bell shimmer
  const THEMES = {
    normal: {
      chords: [[130.81, 196, 261.63, 329.63, 493.88], [110, 164.81, 261.63, 329.63, 392], [87.31, 174.61, 261.63, 329.63, 440], [98, 196, 246.94, 293.66, 329.63]],
      notes: [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5], len: 9, lp: 900, padVol: .075, prob: .78, gaps: [1.2, 1.8, 1.8, 2.4, 3.6], steps: [-2, -1, -1, 0, 1, 1, 2, 3], voice: 'box', gain: 1,
    },
    halloween: {
      chords: [[110, 164.81, 220, 261.63, 329.63], [87.31, 130.81, 220, 261.63, 329.63], [73.42, 146.83, 220, 261.63, 349.23], [82.41, 123.47, 207.65, 246.94, 293.66]],
      notes: [440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5], len: 11, lp: 700, padVol: .08, prob: .55, gaps: [2.4, 3, 3.6, 4.8], steps: [-2, -1, -1, 0, 1, 1, 2], voice: 'celesta', gain: .95,
    },
    christmas: {
      chords: [[98, 196, 246.94, 293.66, 369.99], [82.41, 164.81, 246.94, 293.66, 392], [130.81, 196, 246.94, 293.66, 329.63], [73.42, 146.83, 220, 293.66, 369.99]],
      notes: [392, 440, 493.88, 587.33, 659.25, 783.99, 880, 987.77, 1174.66, 1318.5], len: 10, lp: 1100, padVol: .07, prob: .85, gaps: [.9, 1.2, 1.2, 1.8, 2.4], steps: [-2, -1, -1, 0, 1, 1, 2, 3], voice: 'bell', gain: 1,
    },
  };
  let mode = 'normal', tb = null, tbStops = [], nextExtra = 0;
  const T = () => THEMES[mode];

  // every theme plays into its own bus, so a mode change can fade the old tune out while the new one fades in
  function newBus() {
    const b = ctx.createGain(); b.gain.value = 0; b.connect(musicBus); b.connect(verb);
    b.gain.setTargetAtTime(T().gain, ctx.currentTime, .8);
    tbStops = [];
    if (mode === 'halloween') {                                       // soft, slowly breathing wind
      const n = ctx.sampleRate * 4, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 380; f.Q.value = .7;
      const g = ctx.createGain(); g.gain.value = .05;
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = .06; lg.gain.value = .035; lfo.connect(lg); lg.connect(g.gain);
      src.connect(f); f.connect(g); g.connect(b); src.start(); lfo.start(); tbStops.push(src, lfo);
    }
    return b;
  }
  function pad(freqs, t, dur) {
    const th = T(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = th.lp; lp.Q.value = .3;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(th.padVol, t + 3); g.gain.linearRampToValueAtTime(th.padVol, t + dur - 3); g.gain.linearRampToValueAtTime(0.0001, t + dur + 2.5);
    lp.connect(g); g.connect(tb);
    freqs.forEach((f, i) => [-5, 5].forEach(det => {
      const o = ctx.createOscillator(); o.type = i < 2 ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = det;
      const og = ctx.createGain(); og.gain.value = i < 2 ? .5 : .22; o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + 3);
    }));
  }
  function part(f, t, vol, dur, bus) {                                // one sine partial with a quick attack and a long fade
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + .2);
  }
  function musicNote(f, t) {
    const v = T().voice;
    if (v === 'celesta') { part(f, t, .08, 3.4, tb); part(f * 1.004, t, .05, 3.4, tb); part(f * 2.76, t, .014, .7, tb); }       // slightly detuned: a little eerie
    else if (v === 'bell') { part(f, t, .085, 2.4, tb); part(f * 2.76, t, .04, .6, tb); part(f * 5.4, t, .014, .25, tb); }      // glockenspiel
    else { part(f, t, .09, 2.4, tb); part(f * 2.001, t, .011, 2.4, tb); }                                                     // music box
  }
  let nextNote = 0, lastIdx = 3;
  function schedule() {
    if (!ctx || ctx.state !== 'running' || !tb) return;
    const th = T(), now = ctx.currentTime;
    if (nextChord < now + 1) { pad(th.chords[chordI % th.chords.length], Math.max(nextChord, now + .05), th.len); chordI++; nextChord = Math.max(nextChord, now) + th.len; if (!nextNote) nextNote = now + 2; }
    while (nextNote < now + 2.5) {
      if (Math.random() < th.prob) { lastIdx = Math.max(0, Math.min(th.notes.length - 1, lastIdx + th.steps[Math.floor(Math.random() * th.steps.length)])); musicNote(th.notes[lastIdx], nextNote); }
      nextNote += th.gaps[Math.floor(Math.random() * th.gaps.length)];
    }
    if (mode !== 'normal' && now > nextExtra) {                       // rare extras: a far-away bell toll (Halloween) / a faint sleigh-bell shimmer (Christmas)
      if (mode === 'halloween') { part(98, now + .1, .1, 7, tb); part(98 * 2.4, now + .1, .03, 3, tb); nextExtra = now + 20 + Math.random() * 14; }
      else { jingle(now + .1, 5, .028, tb); nextExtra = now + 9 + Math.random() * 8; }
    }
  }
  function swapTheme() {                                              // crossfade to the tune of the new mode
    const now = ctx.currentTime, old = tb, oldStops = tbStops;
    if (old) { old.gain.cancelScheduledValues(now); old.gain.setTargetAtTime(0, now, .6); setTimeout(() => { oldStops.forEach(x => { try { x.stop(); } catch {} }); try { old.disconnect(); } catch {} }, 4500); }
    tb = newBus(); chordI = 0; nextChord = now + .4; nextNote = 0; lastIdx = 3; nextExtra = now + 8; schedule();
  }
  function setMode(m) {
    if (!THEMES[m] || m === mode) return;
    mode = m; lastPlay = {};
    if (ctx && musicTimer) swapTheme();                               // otherwise the right tune simply starts with the music
  }
  const inGame = () => /^#\/game\/[^/]+\/[^/]+/.test(location.hash);      // actually playing a level: music goes quieter
  function level() { return cfg.music ? (inGame() ? .35 : 1) * .5 : 0; }
  function applyMusic(fade = 1.6) {
    if (!ctx) return;
    musicBus.gain.cancelScheduledValues(ctx.currentTime);
    musicBus.gain.setTargetAtTime(level(), ctx.currentTime, fade / 3);
  }
  function startMusic() {
    if (!ctx || musicTimer) return;
    tb = newBus(); nextChord = ctx.currentTime + .1; nextNote = 0; nextExtra = ctx.currentTime + 8; schedule();
    musicTimer = setInterval(schedule, 600);
  }

  /* ---------- first touch starts everything ---------- */
  function unlock() {
    boot(); if (!ctx) return;
    const go = () => {
      if (started) return; started = true;
      startMusic(); applyMusic(2.5);
      if (cfg.sfx && /^#?\/?$|^#\/(games)?$/.test(location.hash)) window.sfx('welcome');   // soft hello chime on the landing page
    };
    ctx.state === 'running' ? go() : ctx.resume().then(go).catch(() => {});
    ['pointerdown', 'keydown', 'touchstart'].forEach(e => removeEventListener(e, unlock, true));
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(e => addEventListener(e, unlock, true));
  addEventListener('hashchange', () => applyMusic(1.2));
  document.addEventListener('visibilitychange', () => {            // no sound (and no battery use) while the tab is hidden
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else if (started) ctx.resume();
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
      if (ctx) { sfxBus.gain.value = cfg.sfx ? .55 : 0; ctx.resume(); if (!started) { started = true; } startMusic(); applyMusic(1); }
      paintBtn(b); if (cfg.sfx) setTimeout(() => window.sfx('pick'), 30);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountBtn); else mountBtn();
  window.kkmSound = { get config() { return { ...cfg }; }, get mode() { return mode; }, get ready() { return !!(ctx && started && ctx.state === 'running'); }, setMode };
})();
