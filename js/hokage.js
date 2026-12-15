/* KKM Games: Hokage Ascent (a 2048 with ninja ranks). Slide and merge matching tiles: Genin -> Chunin -> ... -> Hokage.
   The rules come from js/engine2048.js (the same file the server uses for the online race).
   This file holds: the tile board (HkBoard), the single-player game, and the fit helper that the online screen in mp-games.js reuses.
   Uses helpers from app.js / games.js (view, store, onWin, LEVELS, lvDef, lvP, lvLine ...). */
// every tile is an anime character (images from assets/img): the higher the number, the stronger the ninja
const HK_CHAR = { 2: ['Tobi', 'tobi'], 4: ['Deidara', 'deidara'], 8: ['Sasori', 'sasori'], 16: ['Hidan', 'hidan'], 32: ['Orochimaru', 'orochimaru'], 64: ['Kisame', 'kisame'],
  128: ['Konan', 'konan'], 256: ['Itachi', 'itachi'], 512: ['Pain', 'pain'], 1024: ['Kurama', 'kurama'], 2048: ['Hokage', 'naruto'], 4096: ['Hokage+', 'naruto'] };
const hkChar = v => HK_CHAR[v] || HK_CHAR[4096];
const hkRank = v => hkChar(v)[0];
const hkImg = v => `assets/img/${hkChar(v)[1]}.png`;
Object.keys(HK_CHAR).forEach(v => { new Image().src = hkImg(+v); });   // warm the cache so tiles never pop in empty
const HK_KEYS = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, w: 0, d: 1, s: 2, a: 3, W: 0, D: 1, S: 2, A: 3 };

/* ---------- the board: tiles slide with CSS transitions, merged tiles pop, new tiles fade in ---------- */
class HkBoard {
  constructor(host) {
    this.host = host;
    host.classList.add('hk-board');
    host.innerHTML = `<div class="hk-cells">${'<i></i>'.repeat(16)}</div><div class="hk-tiles"></div>`;
    this.layer = host.querySelector('.hk-tiles'); this.els = Array(16).fill(null);
  }
  _at(el, i) { el.style.setProperty('--x', i % 4); el.style.setProperty('--y', Math.floor(i / 4)); }
  _paint(el, v) { el.dataset.v = v > 4096 ? 4096 : v; el.firstElementChild.innerHTML = `<img src="${hkImg(v)}" alt="" draggable="false"><b>${v}</b><small>${hkRank(v)}</small>`; }
  _make(v, i, cls = '') {
    const el = document.createElement('div'); el.className = 'hk-t ' + cls; el.innerHTML = '<i></i>';
    this._paint(el, v); this._at(el, i); this.layer.appendChild(el); return el;
  }
  // hard reset from a plain 16-number grid (start of a game, undo, or when the server disagrees)
  setGrid(g) {
    this.layer.replaceChildren(); this.els = Array(16).fill(null);
    g.forEach((v, i) => { if (v) this.els[i] = this._make(v, i); });
  }
  // r = the result of Eng2048.step(): slide every tile, then show the merge and the new tile
  animate(r) {
    const next = Array(16).fill(null), gone = [];
    for (const t of r.tr) {
      const el = this.els[t.from]; if (!el) continue;
      this._at(el, t.to);
      if (t.absorbed) gone.push(el); else next[t.to] = el;
    }
    r.merged.forEach(i => { const el = next[i]; if (!el) return; this._paint(el, r.g[i]); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); });
    setTimeout(() => gone.forEach(e => e.remove()), 140);
    this.els = next;
    if (r.spawned >= 0) this.els[r.spawned] = this._make(r.spawnV, r.spawned, 'new');
  }
  // true when what is on screen already equals the grid
  matches(g) { return g.every((v, i) => (this.els[i] ? +this.els[i].dataset.v === v || (v > 4096 && this.els[i].dataset.v === '4096') : v === 0)); }
}

/* Swipes and keys -> a direction. Returns a function that removes everything again. */
function hkInput(host, onDir) {
  let sx = 0, sy = 0, id = null;
  const down = e => { if (e.pointerType === 'mouse' && e.button !== 0) return; id = e.pointerId; sx = e.clientX; sy = e.clientY; };
  const up = e => {
    if (id !== e.pointerId) return; id = null;
    const dx = e.clientX - sx, dy = e.clientY - sy, ax = Math.abs(dx), ay = Math.abs(dy);
    if (Math.max(ax, ay) < 22) return;
    onDir(ax > ay ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
  };
  const key = e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest && e.target.closest('input,textarea,select,dialog')) return;
    const d = HK_KEYS[e.key]; if (d === undefined) return;
    e.preventDefault(); onDir(d);
  };
  host.addEventListener('pointerdown', down); host.addEventListener('pointerup', up); host.addEventListener('pointercancel', () => { id = null; });
  addEventListener('keydown', key);
  return () => { host.removeEventListener('pointerdown', down); host.removeEventListener('pointerup', up); removeEventListener('keydown', key); };
}

/* Make the (square) board as big as the free space allows: phones, landscape phones, laptops, big monitors. */
function hkFit(stage, host, reserve) {
  if (!stage || !stage.isConnected) return;
  const vv = window.visualViewport, vh = vv ? vv.height : innerHeight, pg = stage.parentElement, cs = getComputedStyle(pg);
  const side = cs.display === 'grid';
  let maxW = (pg.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) || 300, below = 0;
  if (side) maxW -= 240;                                         // landscape phone: the controls sit in a column on the right
  else for (let el = stage.nextElementSibling; el; el = el.nextElementSibling) {
    const st = getComputedStyle(el); if (st.display === 'none' || st.position === 'fixed') continue;
    below += el.offsetHeight + parseFloat(st.marginTop) + parseFloat(st.marginBottom);
  }
  const tb = stage.querySelector('.hk-tbar'), top = stage.getBoundingClientRect().top + scrollY + (tb ? tb.offsetHeight + 8 : 0);
  const free = vh - top - below - (reserve != null ? reserve : side ? 14 : matchMedia('(max-width:999px)').matches ? 66 : 14);
  host.style.width = Math.round(Math.max(200, Math.min(maxW, free, 600))) + 'px';
}

const hkBest = l => (store.get('hkbest', {}))[l];
const hkFmt = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
/* A thin countdown bar above the board. set(msLeft, msTotal) fills it and turns it red for the last 20 seconds. */
function hkTimerBar(stage, host) {
  const bar = document.createElement('div'); bar.className = 'hk-tbar'; bar.innerHTML = '<i></i>'; stage.insertBefore(bar, host);
  return { set(left, total) { const f = Math.max(0, Math.min(1, left / total)); bar.firstChild.style.transform = `scaleX(${f})`; bar.classList.toggle('low', left <= 20000); }, el: bar };
}

/* ======================= single player ======================= */
function hokageAscent(lvId = 'easy') {
  if (gameCleanup) gameCleanup();
  const id = 'hok', L = lvDef(id, lvId), target = L.target, E = Eng2048;
  const idx = LEVELS.hok.findIndex(x => x.id === lvId), next = LEVELS.hok[idx + 1];
  const timed = L.timed ? L.timed * 1000 : 0;          // Time Attack: a countdown, score as high as you can
  let s, hist = [], undos = L.undo, won = false, over = false, alive = true, started = 0, tickId = null, tbar = null;
  view.innerHTML = `<section class="page game-page play pac-page hk-page">
    <div class="ptop"><a class="back" href="#/games">← All games</a><h2>Hokage Ascent</h2></div>
    <p class="muted">${timed ? `Time Attack: you have <b>${hkFmt(timed)}</b> from your first move. Merge the anime ninja and score as high as you can. Reach <b>${L.goal.toLocaleString()}</b> points to clear the level.` : `Slide the tiles and merge matching characters. Forge the <b>${hkRank(target)} (${target})</b> tile to clear the level.`}</p>
    ${lvLine('hokage-ascent', id, lvId, timed ? ` · ${hkFmt(timed)} timer` : ` · target ${target}`)}
    ${loginHint()}
    <div class="pac-hud hk-hud">
      <div id="hLv" style="display:contents"></div>
      <div class="chip"><span>Score</span><b id="hScore">0</b></div>
      ${timed ? `<div class="chip" id="hTimeChip"><span>Time left</span><b id="hTime">${hkFmt(timed)}</b></div>` : '<div class="chip"><span>Top tile</span><b id="hMax">2</b></div>'}
      <div class="chip"><span>Best score</span><b id="hBest">–</b></div>
    </div>
    <div class="hk-stage" id="hkStage"><div id="hkHost"></div><div id="hkOver" class="mover"></div></div>
    <p class="status" id="status" aria-live="polite">Swipe the board or use the arrow keys</p>
    <div class="ptools"><button class="btn ghost" id="hkUndo">↶ Undo${undos ? ` (${undos})` : ''}</button><button class="btn ghost" id="hkNew">⟳ ${timed ? 'Restart' : 'New game'}</button></div></section>`;
  const stage = $('#hkStage'), host = $('#hkHost'), st = $('#status'), board = new HkBoard(host);
  if (timed) tbar = hkTimerBar(stage, host);
  const clock = () => { if (!timed) return; const left = started ? timed - (performance.now() - started) : timed; $('#hTime').textContent = hkFmt(left); $('#hTimeChip').classList.toggle('low', started && left <= 20000); tbar.set(left, timed); return left; };
  const stopClock = () => { clearInterval(tickId); tickId = null; };
  const bestNow = () => { const b = hkBest(lvId); return b ? b.score : 0; };
  const hud = () => {
    $('#hLv').innerHTML = lvChip(id, lvId);
    $('#hScore').textContent = s.score.toLocaleString(); if (!timed) $('#hMax').textContent = E.maxTile(s.g);
    $('#hBest').textContent = Math.max(bestNow(), s.score) ? Math.max(bestNow(), s.score).toLocaleString() : '–';
    const u = $('#hkUndo'); u.textContent = `↶ Undo${undos ? ` (${undos})` : ''}`; u.disabled = !undos || !hist.length || over; u.style.display = L.undo ? '' : 'none';
  };
  const saveBest = () => { const b = store.get('hkbest', {}), c = b[lvId]; if (!c || s.score > c.score) { b[lvId] = { score: s.score, max: E.maxTile(s.g) }; store.set('hkbest', b); } };
  function fresh() {
    s = E.init(Math.floor(Math.random() * 2147483646) + 1); hist = []; undos = L.undo; won = false; over = false; started = 0; stopClock();
    $('#hkOver').innerHTML = ''; board.setGrid(s.g); st.textContent = timed ? 'The timer starts on your first move' : 'Swipe the board or use the arrow keys'; hud(); clock(); fit();
  }
  function overlay(html) { $('#hkOver').innerHTML = `<div class="mresult">${html}</div>`; }
  function win() {
    won = true; saveBest();
    const got = onWin(id, lvId), cleared = lvP(id, lvId).n === lvDef(id, lvId).goal;
    if (got) toast('+' + WIN_POINTS);
    st.textContent = `You forged the ${target} ${hkRank(target)} tile!${got ? ' +' + WIN_POINTS + ' points' : ' Log in to earn points.'}${cleared ? ' Level cleared! 🎉' : ''}`;
    overlay(`<div class="hk-big">${target}</div><div class="hk-cap">${hkRank(target)} tile forged</div><p class="muted">Score ${s.score.toLocaleString()}</p>
      <div class="row"><button class="btn" id="hkKeep">Keep climbing</button><button class="btn ghost" id="hkAgain">New game</button>${next ? `<a class="btn ghost" href="#/game/hokage-ascent/${next.id}">Next: ${next.name} →</a>` : ''}</div>`);
    $('#hkKeep').onclick = () => { $('#hkOver').innerHTML = ''; st.textContent = 'Keep going: more score is a better personal best.'; };
    $('#hkAgain').onclick = fresh; hud();
  }
  function lose() {
    over = true; saveBest(); hud(); sfx('lose');
    st.textContent = 'No moves left.';
    overlay(`<div class="hk-big sad">${E.maxTile(s.g)}</div><div class="hk-cap">No moves left</div><p class="muted">Score ${s.score.toLocaleString()} · top tile ${E.maxTile(s.g)} (${hkRank(E.maxTile(s.g))})</p>
      <div class="row"><button class="btn" id="hkAgain">Try again</button><a class="btn ghost" href="#/game/hokage-ascent">Change level</a></div>`);
    $('#hkAgain').onclick = fresh;
  }
  function timeUp() {
    stopClock(); over = true; clock(); saveBest(); hud();
    const clearedNow = lvBest(id, lvId, s.score), reached = s.score >= L.goal, earn = Math.floor(s.score / 100);
    let paid = false; if (reached) { bump(id, 'w'); recordWin(id); } else sfx('draw');
    if (earn > 0 && addPoints(earn)) { toast('+' + earn); paid = true; }
    const pb = bestNow() === s.score && s.score > 0;
    st.textContent = reached ? 'Level goal reached! 🎉' : `Reach ${L.goal.toLocaleString()} points to clear this level.`;
    overlay(`<div class="hk-cap">Time's up!</div><div class="hk-big">${s.score.toLocaleString()}</div><div class="hk-cap">points${pb ? ' · new best! 🏆' : ''}</div>
      <p class="muted">Top tile ${E.maxTile(s.g)} (${hkRank(E.maxTile(s.g))})${paid ? ` · +${earn} points` : user ? '' : ' · log in to earn points'}${clearedNow ? ' · Level cleared! 🎉' : ''}</p>
      <div class="row"><button class="btn" id="hkAgain">Play again</button><a class="btn ghost" href="#/game/hokage-ascent">Change level</a></div>`);
    $('#hkAgain').onclick = fresh;
  }
  function go(dir) {
    if (over || !alive) return;
    if (timed && started && performance.now() - started >= timed) return timeUp();
    const snap = { g: s.g.slice(), score: s.score, k: s.k, moves: s.moves };
    const r = E.step(s, dir); if (!r) return;
    hist.push(snap); if (hist.length > 30) hist.shift();
    if (timed && !started) { started = performance.now(); st.textContent = 'Go! Highest score wins.'; tickId = setInterval(() => { if (clock() <= 0) timeUp(); }, 200); }
    board.animate(r); hud(); sfx(r.merged && r.merged.length ? 'merge' : 'move');
    if (timed) { if (!E.canMove(s.g)) timeUp(); }
    else if (!won && E.maxTile(s.g) >= target) win();
    else if (!E.canMove(s.g)) lose();
  }
  $('#hkUndo').onclick = () => {
    if (!undos || !hist.length || over) return;
    const p = hist.pop(); undos--; Object.assign(s, p); won = won && E.maxTile(s.g) >= target; board.setGrid(s.g); $('#hkOver').innerHTML = ''; hud();
  };
  $('#hkNew').onclick = fresh;
  const stopInput = hkInput(host, go);
  const fit = () => hkFit(stage, host);
  addEventListener('resize', fit); addEventListener('orientationchange', fit);
  if (window.visualViewport) visualViewport.addEventListener('resize', fit);
  gameCleanup = () => { alive = false; stopClock(); stopInput(); removeEventListener('resize', fit); removeEventListener('orientationchange', fit); if (window.visualViewport) visualViewport.removeEventListener('resize', fit); gameCleanup = null; };
  fresh(); setTimeout(fit, 120); setTimeout(fit, 600);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
}
