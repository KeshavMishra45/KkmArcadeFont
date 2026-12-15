/* KKM Games: secret hacker panel (client side).
   This file is only loaded by mp.js when the SERVER sends a "hack:info" event, and the server only sends that to the
   account whose player ID is HACKER_ID (backend realtime/hacker.js). Nobody else can make this show anything.
   Toggle the panel with the ` key (backtick) or by tapping its header. */
(function () {
  if (window.hkPanel) return;
  const RPS_NAME = { rock: 'Devil Fruit', paper: 'Death Note', scissors: 'Kunai' };
  const LABEL = { win: 'WIN', draw: 'DRAW', lose: 'LOSE' };
  let root, body, open = true, last = null, watch = null;

  const css = `
  #hkp{position:fixed;left:8px;bottom:8px;z-index:130;width:min(330px,calc(100vw - 16px));max-height:62vh;display:flex;flex-direction:column;
    font:12px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#7dff9b;background:rgba(2,10,6,.93);border:1px solid #1fdc5a;border-radius:10px;
    box-shadow:0 0 18px rgba(31,220,90,.35);overflow:hidden}
  #hkp[hidden]{display:none}
  #hkp .hk-h{display:flex;align-items:center;gap:.5rem;padding:.4rem .6rem;background:#04210f;cursor:pointer;user-select:none;font-weight:700;letter-spacing:.08em}
  #hkp .hk-h small{margin-left:auto;opacity:.7;font-weight:400;letter-spacing:0}
  #hkp .hk-b{padding:.55rem .65rem;overflow:auto}
  #hkp.min .hk-b{display:none}
  #hkp b{color:#fff} #hkp .bad{color:#ff6b6b} #hkp .mid{color:#ffd24a} #hkp .go{color:#7dff9b}
  #hkp .hk-big{font-size:15px;margin:.2rem 0 .4rem;color:#fff}
  #hkp .hk-g{display:grid;gap:3px;margin:.35rem 0}
  #hkp .hk-c{min-height:26px;display:grid;place-items:center;border-radius:4px;background:rgba(125,255,155,.08);border:1px solid rgba(125,255,155,.2);font-size:11px;padding:1px}
  #hkp .hk-c.best{outline:2px solid #fff;box-shadow:0 0 8px #fff}
  #hkp .hk-c.dim{opacity:.35}
  #hkp .hk-c.win{background:rgba(31,220,90,.35)} #hkp .hk-c.draw{background:rgba(255,210,74,.3)} #hkp .hk-c.lose{background:rgba(255,80,80,.3)}
  #hkp .hk-row{display:flex;justify-content:space-between;gap:.5rem}
  .hk-best{outline:3px solid #36ff7a!important;outline-offset:-3px;box-shadow:0 0 16px 4px rgba(54,255,122,.9)!important;animation:hkPulse 1s ease-in-out infinite;position:relative;z-index:2}
  @keyframes hkPulse{50%{box-shadow:0 0 6px 1px rgba(54,255,122,.5)}}`;

  function ensure() {
    if (root) return;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    root = document.createElement('div'); root.id = 'hkp'; root.hidden = true;
    root.innerHTML = '<div class="hk-h"><span>☠ HACKER PANEL</span><small>` to hide</small></div><div class="hk-b"></div>';
    document.body.appendChild(root); body = root.querySelector('.hk-b');
    root.querySelector('.hk-h').onclick = toggle;
    addEventListener('keydown', e => { if (e.key === '`' && !(e.target.closest && e.target.closest('input,textarea,select'))) toggle(); });
    watch = setInterval(() => { if (!document.getElementById('mpMatch')) { root.hidden = true; clear(); } }, 800);   // match screen closed: hide
  }
  function toggle() { open = !open; root.classList.toggle('min', !open); if (open && last) render(last); }
  function clear() { document.querySelectorAll('.hk-best').forEach(e => e.classList.remove('hk-best')); }
  const mark = (sel, ok = true) => { document.querySelectorAll(sel).forEach(e => e.classList.toggle('hk-best', ok)); };
  const grid = (cols, cells) => `<div class="hk-g" style="grid-template-columns:repeat(${cols},1fr)">${cells.join('')}</div>`;
  const cell = (txt, cls = '', style = '') => `<div class="hk-c ${cls}" style="${style}">${txt}</div>`;

  const R = {
    'tic-tac-toe'(d) {
      mark('#mmBoard .cell', false); d.best.forEach(i => mark(`#mmBoard .cell[data-i="${i}"]`));
      if (!d.myTurn) return '<div>Not your turn yet. Evaluations show on your turn.</div>';
      return `<div class="hk-big">${d.outcome}</div>` + grid(3, Array.from({ length: 9 }, (_, i) => d.evals[i] ? cell(LABEL[d.evals[i]], d.evals[i] + (d.best.includes(i) ? ' best' : '')) : cell('·', 'dim'))) +
        '<div>Green = forced win, yellow = draw, red = loses. Best squares glow on your board.</div>';
    },
    'rock-paper-scissors'(d) {
      mark('.pick', false); if (d.counter && d.myPick === null) mark(`.pick[data-id="${d.counter}"]`);
      const hist = d.history.length ? d.history.map((r, i) => `R${i + 1}: you ${RPS_NAME[r.me]} / rival ${RPS_NAME[r.opp]}`).join('<br>') : 'No rounds yet.';
      const top = d.oppPick ? `Rival locked <b>${RPS_NAME[d.oppPick]}</b>.<div class="hk-big go">Play ${RPS_NAME[d.counter]}</div>` : `<div class="hk-big mid">${d.note}</div>`;
      return top + `<div class="hk-row"><span>Your pick: <b>${d.myPick ? RPS_NAME[d.myPick] : 'none yet'}</b></span></div><hr style="border-color:#1fdc5a33">${hist}`;
    },
    'memory-match'(d) {
      mark('#mmGrid .mcard', false); d.best.forEach(i => mark(`#mmGrid .mcard:nth-child(${i + 1})`));
      const hue = p => `background:hsl(${p * 40},70%,${22}%);color:#fff`;
      const cells = d.pair.map((p, i) => cell(p + 1, (d.best.includes(i) ? 'best ' : '') + (d.up[i] ? 'dim' : ''), hue(p)));
      const tip = !d.myTurn ? 'Rival is playing. Memorise the numbers.' : d.locked ? 'Wait for the cards to flip back.' :
        d.step === 2 ? `Flip card <b>#${d.best[0] + 1}</b> now: it is the match.` : d.best.length === 2 ? `Flip card <b>#${d.best[0] + 1}</b>, then card <b>#${d.best[1] + 1}</b>. Guaranteed pair.` : '';
      return `<div class="hk-big go">${tip}</div>` + grid(d.cols, cells) + '<div>Same number = same picture. Dim = already face up. Cards are numbered left to right, top to bottom.</div>';
    },
    'sliding-puzzle'(d) {
      mark('.ptile', false); if (d.next) mark(`.ptile[data-p="${d.next.piece}"]`);
      const opp = grid(d.n, d.oppTiles.map((v, i) => v < 0 ? cell('', 'dim') : cell(v + 1, v === i ? 'win' : '')));
      return `<div class="hk-big go">${d.next ? `Slide tile <b>${d.next.piece + 1}</b>` : 'Solved!'}</div>` +
        `<div>${d.stepsLeft != null ? `Steps left (solver): <b>${d.stepsLeft}</b>` : 'Solver is busy…'}${d.upcoming.length ? `<br>Next tiles: ${d.upcoming.join(' → ')}` : ''}</div>` +
        `<div class="hk-row"><span>You home: <b>${d.myPlaced}/15</b></span><span>Rival home: <b>${d.oppPlaced}/15</b> · ${d.oppMoves} moves</span></div>` +
        `<div style="margin-top:.4rem">Rival's board (green = in place):</div>${opp}<div>Tip: turn on "Numbers" under the puzzle to see tile numbers.</div>`;
    },
    'hokage-ascent'(d) {
      const arrows = ['⬆ Up', '➡ Right', '⬇ Down', '⬅ Left'];
      const opp = grid(4, d.opp.g.map(v => cell(v || '', v ? '' : 'dim')));
      return `<div class="hk-big go">${d.best >= 0 ? 'Best move: ' + arrows[d.best] : 'No moves left'}</div>` +
        `<div>Look-ahead scores: ${d.scores.map((s, i) => `${['Up', 'Right', 'Down', 'Left'][i]} ${s == null ? '–' : s}`).join(' · ')}</div>` +
        `<div class="hk-row"><span>You: <b>${d.myScore.toLocaleString()}</b></span><span>Rival: <b>${d.opp.score.toLocaleString()}</b> (top ${d.opp.max}${d.opp.stuck ? ', stuck' : ''})</span></div>` +
        `<div style="margin-top:.4rem">Rival's board:</div>${opp}<div>The server knows the exact next tiles, so this search sees them too.</div>`;
    },
  };

  function render(d) {
    if (d.done) { clear(); body.innerHTML = '<div>Match over.</div>'; return; }
    const f = R[d.game]; if (!f) return;
    try { body.innerHTML = f(d); } catch (e) { console.error('[hk]', e); }
  }
  window.hkPanel = {
    refresh() {                                          // the admin's Cheats ON/OFF switch changed
      if (!root) return;
      if (window.kkmCheatsOn && !window.kkmCheatsOn()) { root.hidden = true; clear(); }
      else if (last && document.getElementById('mpMatch')) { root.hidden = false; render(last); }
    },
    update(d) {
      ensure(); last = d;
      if (window.kkmCheatsOn && !window.kkmCheatsOn()) { root.hidden = true; clear(); return; }   // admin turned the cheats off
      if (!document.getElementById('mpMatch')) return;        // the board must be on screen
      root.hidden = false; render(d);
    },
  };
})();
