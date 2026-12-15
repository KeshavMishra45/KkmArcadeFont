/* KKM Games: Guess the Character. A famous character card is hidden in the dark. Work out who it is from the shadow.
   Right guess = the card lights up in full colour. Uses the memory-match card pictures (assets/img/mem/<id>.jpg).
   Uses helpers from app.js / games.js (view, store, onWin, bump, LEVELS, lvDef, lvP, lvLine, statsInner, toast, esc ...). */

// Only famous characters. To add one: drop a card picture in assets/img/mem/ and add a line here. alias = other names that are accepted when typing.
const GUESS_CHARS = [
  // Naruto
  { id: 'naru01', name: 'Obito Uchiha', series: 'Naruto', alias: ['tobi'] },
  { id: 'naru02', name: 'Sasuke Uchiha', series: 'Naruto' },
  { id: 'naru03', name: 'Kakashi Hatake', series: 'Naruto' },
  { id: 'naru04', name: 'Itachi Uchiha', series: 'Naruto' },
  { id: 'naru05', name: 'Orochimaru', series: 'Naruto' },
  { id: 'naru06', name: 'Naruto Uzumaki', series: 'Naruto' },
  { id: 'naru07', name: 'Madara Uchiha', series: 'Naruto' },
  { id: 'naru08', name: 'Tsunade', series: 'Naruto' },
  { id: 'naru09', name: 'Gaara', series: 'Naruto' },
  { id: 'naru10', name: 'Killer Bee', series: 'Naruto' },
  { id: 'naru11', name: 'Might Guy', series: 'Naruto', alias: ['gai', 'guy sensei', 'maito gai'] },
  { id: 'naru12', name: 'Pain', series: 'Naruto', alias: ['pein', 'nagato', 'yahiko'] },
  { id: 'naru13', name: 'Rock Lee', series: 'Naruto' },
  { id: 'naru14', name: 'Konan', series: 'Naruto' },
  { id: 'naru15', name: 'Deidara', series: 'Naruto' },
  { id: 'naru16', name: 'Hashirama Senju', series: 'Naruto' },
  // One Piece
  { id: 'onep01', name: 'Nico Robin', series: 'One Piece' },
  { id: 'onep02', name: 'Jinbe', series: 'One Piece', alias: ['jimbei'] },
  { id: 'onep03', name: 'Monkey D. Luffy', series: 'One Piece' },
  { id: 'onep04', name: 'Tony Tony Chopper', series: 'One Piece' },
  { id: 'onep05', name: 'Trafalgar Law', series: 'One Piece' },
  { id: 'onep06', name: 'Usopp', series: 'One Piece' },
  { id: 'onep07', name: 'Portgas D. Ace', series: 'One Piece', alias: ['fire fist ace'] },
  { id: 'onep08', name: 'Nami', series: 'One Piece' },
  { id: 'onep09', name: 'Franky', series: 'One Piece' },
  { id: 'onep10', name: 'Sabo', series: 'One Piece' },
  { id: 'onep11', name: 'Sanji', series: 'One Piece' },
  { id: 'onep12', name: 'Roronoa Zoro', series: 'One Piece' },
  { id: 'onep13', name: 'Brook', series: 'One Piece' },
  { id: 'onep14', name: 'Shanks', series: 'One Piece', alias: ['red haired shanks'] },
  { id: 'onep15', name: 'Boa Hancock', series: 'One Piece' },
  { id: 'onep16', name: 'Buggy', series: 'One Piece', alias: ['buggy the clown'] },
  // Konosuba
  { id: 'kono01', name: 'Kazuma Satou', series: 'Konosuba' },
  { id: 'kono02', name: 'Aqua', series: 'Konosuba' },
  { id: 'kono03', name: 'Megumin', series: 'Konosuba' },
  { id: 'kono05', name: 'Yunyun', series: 'Konosuba' },
  { id: 'kono06', name: 'Wiz', series: 'Konosuba' },
  { id: 'kono08', name: 'Vanir', series: 'Konosuba' },
  { id: 'kono09', name: 'Chomusuke', series: 'Konosuba' },
  // Date A Live and High School DxD
  { id: 'dxd01', name: 'Kurumi Tokisaki', series: 'Date A Live' },
  { id: 'dxd02', name: 'Yoshino', series: 'Date A Live' },
  { id: 'dxd03', name: 'Tohka Yatogami', series: 'Date A Live' },
  { id: 'dxd04', name: 'Origami Tobiichi', series: 'Date A Live' },
  { id: 'dxd05', name: 'Kotori Itsuka', series: 'Date A Live' },
  { id: 'dxd06', name: 'Rias Gremory', series: 'High School DxD' },
  { id: 'dxd07', name: 'Akeno Himejima', series: 'High School DxD' },
  { id: 'dxd09', name: 'Xenovia Quarta', series: 'High School DxD' },
  { id: 'dxd12', name: 'Koneko Toujou', series: 'High School DxD' },
];

const gNorm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const gDist = (a, b) => {                                     // small edit distance, so one typo is forgiven
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
};
const gTokenCount = {};                                        // a word like "Uchiha" belongs to many characters, so it is not accepted alone
GUESS_CHARS.forEach(c => new Set(gNorm(c.name).split(' ')).forEach(t => gTokenCount[t] = (gTokenCount[t] || 0) + 1));
const gAccepted = c => [gNorm(c.name), ...gNorm(c.name).split(' ').filter(t => t.length >= 3 && gTokenCount[t] === 1 && t !== 'tony'), ...(c.alias || []).map(gNorm)];
const gMatches = (c, text) => {
  const t = gNorm(text); if (t.length < 2) return false;
  return gAccepted(c).some(a => a === t || (a.length >= 5 && t.length >= 5 && gDist(a, t) <= 1));
};
const gShuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
GUESS_CHARS.forEach(c => { c.url = `assets/img/mem/${c.id}.jpg`; });

function guessCharacter(lvId = 'easy') {
  if (gameCleanup) gameCleanup();
  const id = 'gue', L = lvDef(id, lvId), idx = LEVELS.gue.findIndex(x => x.id === lvId), next = LEVELS.gue[idx + 1];
  const deck = gShuffle(GUESS_CHARS).slice(0, L.rounds);
  deck.slice(0, 3).forEach(c => { new Image().src = c.url; });
  let round = 0, lives = L.lives, got = 0, tries = 0, locked = false, hinted = false, alive = true, tm = null, t0 = 0, over = false;

  view.innerHTML = `<section class="page game-page play gue-page lv-${lvId}"><a class="back" href="#/games">← All games</a>
    <h2>Guess the Character</h2>
    <p class="muted">A famous character is hiding in the dark. Who is it? Get it right and the card lights up in full colour.</p>
    ${lvLine('guess-character', id, lvId)}
    ${loginHint()}
    <div class="gstats" id="gstats"></div>
    <div class="gue-hud"><span id="gRound"></span><span class="gue-lives" id="gLives" aria-live="polite"></span></div>
    <div class="gue-bar" id="gBar" ${L.time ? '' : 'hidden'}><i></i></div>
    <div class="gue-card" id="gCard"><img id="gImg" alt="A hidden character" draggable="false"><span class="gue-q" aria-hidden="true">?</span><div class="gue-name" id="gName" aria-live="polite"></div></div>
    <p class="status" id="status" aria-live="polite"></p>
    <div id="gAns"></div>
    <div class="gue-tools"><button class="btn ghost" id="gHint" ${L.hint === false ? 'hidden' : ''}>💡 Hint</button><button class="btn ghost" id="gSkip">Skip (−1 life)</button></div>
    <div id="gEnd" class="gue-end" hidden></div></section>`;
  const card = $('#gCard'), img = $('#gImg'), st = $('#status'), ans = $('#gAns'), bar = $('#gBar');
  const refresh = () => { $('#gstats').innerHTML = statsInner(id, lvId); };
  const paintHud = () => {
    $('#gRound').textContent = `Card ${Math.min(round + 1, L.rounds)} of ${L.rounds} · ${got} found`;
    $('#gLives').innerHTML = Array.from({ length: L.lives }, (_, i) => `<span class="${i < lives ? 'on' : ''}" aria-hidden="true">♥</span>`).join('') + `<span class="sr">${lives} lives left</span>`;
  };
  const stopClock = () => { clearInterval(tm); tm = null; };
  function startClock() {
    stopClock(); if (!L.time) return; t0 = performance.now();
    const f = bar.firstElementChild; f.style.transform = 'scaleX(1)'; bar.classList.remove('low');
    tm = setInterval(() => {
      if (!alive || !bar.isConnected) return stopClock();
      const left = Math.max(0, L.time * 1000 - (performance.now() - t0));
      f.style.transform = `scaleX(${left / (L.time * 1000)})`; bar.classList.toggle('low', left < 5000);
      if (left <= 0) { stopClock(); lose("Time's up!"); }
    }, 100);
  }
  const cur = () => deck[round];
  function options(c) {                                        // multiple choice: the right name + look-alikes (same series first)
    const same = gShuffle(GUESS_CHARS.filter(x => x !== c && x.series === c.series)), other = gShuffle(GUESS_CHARS.filter(x => x !== c && x.series !== c.series));
    const pool = L.choices >= 6 ? [...same, ...other] : [...other.slice(0, 2), ...same, ...other.slice(2)];
    return gShuffle([c, ...pool.slice(0, L.choices - 1)]);
  }
  function showQuestion() {
    const c = cur(); locked = false; hinted = false; tries = L.tries || 1;
    card.className = 'gue-card'; img.src = c.url; img.alt = 'A hidden character'; $('#gName').textContent = '';
    st.textContent = 'Who is hiding in the dark?'; st.className = 'status';
    $('#gHint').disabled = false; $('#gSkip').disabled = false; paintHud();
    if (L.choices) {
      ans.innerHTML = `<div class="gue-opts">${options(c).map(o => `<button class="btn ghost gue-opt" data-id="${o.id}">${esc(o.name)}</button>`).join('')}</div>`;
      ans.querySelectorAll('.gue-opt').forEach(b => b.onclick = () => pick(b));
    } else {
      ans.innerHTML = `<form class="gue-type" autocomplete="off"><input id="gIn" maxlength="40" placeholder="Type the character's name…" aria-label="Character name" autocapitalize="off" spellcheck="false"><button class="btn" type="submit">Guess</button></form><div class="gue-sug" id="gSug"></div>`;
      const inp = $('#gIn'), sug = $('#gSug');
      inp.oninput = () => {
        const t = gNorm(inp.value); sug.innerHTML = '';
        if (t.length < 2) return;
        GUESS_CHARS.filter(x => gNorm(x.name).includes(t) || (x.alias || []).some(a => gNorm(a).startsWith(t))).slice(0, 5)
          .forEach(x => { const b = document.createElement('button'); b.type = 'button'; b.className = 'gue-s'; b.textContent = x.name; b.onclick = () => { inp.value = x.name; sug.innerHTML = ''; submit(); }; sug.appendChild(b); });
      };
      ans.querySelector('form').onsubmit = e => { e.preventDefault(); submit(); };
      if (matchMedia('(hover:hover)').matches) inp.focus();
    }
    startClock();
  }
  function reveal(ok, msg) {                                   // the card lights up (right) or just shows who it was (wrong)
    stopClock(); locked = true; const c = cur(); sfx(ok ? 'correct' : 'nope');
    card.classList.remove('hint'); card.classList.add('rev', ok ? 'right' : 'wrong'); img.alt = c.name;
    $('#gName').innerHTML = `<b>${esc(c.name)}</b><small>${esc(c.series)}</small>`;
    st.textContent = msg; st.className = 'status' + (ok ? ' good' : ''); $('#gHint').disabled = true; $('#gSkip').disabled = true;
    ans.querySelectorAll('button,input').forEach(b => b.disabled = true);
    if (L.choices) ans.querySelectorAll('.gue-opt').forEach(b => { if (b.dataset.id === c.id) b.classList.add('ok'); });
  }
  const advance = () => setTimeout(() => {
    if (!alive || over) return;
    if (lives <= 0) return finish(false);
    round++; if (round >= L.rounds) return finish(true);
    showQuestion();
  }, 1700);
  function correct() {
    got++; reveal(true, ['That is the one!', 'Right! The colours come back.', 'Spot on!', 'You know your anime!'][got % 4]); paintHud(); advance();
  }
  function lose(msg) {
    if (locked) return; lives--; reveal(false, `${msg} It was ${cur().name}.`); paintHud(); advance();
  }
  function pick(btn) {
    if (locked) return;
    if (btn.dataset.id === cur().id) { btn.classList.add('ok'); correct(); } else { btn.classList.add('bad'); lose('Not quite.'); }
  }
  function submit() {
    if (locked) return; const inp = $('#gIn'); if (!inp || !gNorm(inp.value)) return;
    if (gMatches(cur(), inp.value)) return correct();
    tries--;
    if (tries > 0) { st.textContent = `Not quite. ${tries} ${tries > 1 ? 'tries' : 'try'} left on this card.`; st.className = 'status'; inp.classList.remove('shake'); void inp.offsetWidth; inp.classList.add('shake'); inp.select(); }
    else lose('Not quite.');
  }
  $('#gHint').onclick = () => {
    if (locked || hinted) return; hinted = true; card.classList.add('hint'); $('#gHint').disabled = true;
    const c = cur();
    st.textContent = `Hint: ${c.series} · ${c.name.split(' ').map(w => w.length).join(' + ')} letters`;
  };
  $('#gSkip').onclick = () => lose('Skipped.');
  function finish(win) {
    over = true; stopClock(); const end = $('#gEnd');
    ans.innerHTML = ''; $('#gHint').hidden = true; $('#gSkip').hidden = true; bar.hidden = true; paintHud();
    let line;
    if (win) {
      const pts = onWin(id, lvId), cleared = lvP(id, lvId).n === lvDef(id, lvId).goal;
      line = `<h3>You found them all! 🎉</h3><p class="muted">${got} of ${L.rounds} characters guessed${pts ? ` · +${WIN_POINTS} points` : '. Log in to earn points.'}${cleared ? ' · Level cleared!' : ''}</p>`; if (pts) toast('+' + WIN_POINTS);
    } else { bump(id, 'l'); line = `<h3>Out of lives</h3><p class="muted">You found ${got} of ${L.rounds}. The shadows win this time.</p>`; }
    card.classList.add('rev', win ? 'right' : 'wrong');
    end.innerHTML = line + `<div class="row"><button class="btn" id="gAgain">Play again</button>${win && next ? `<a class="btn ghost" href="#/game/guess-character/${next.id}">Next: ${next.name} →</a>` : ''}</div>`; end.hidden = false;
    $('#gAgain').onclick = () => guessCharacter(lvId); refresh();
  }
  gameCleanup = () => { alive = false; stopClock(); gameCleanup = null; };
  refresh(); showQuestion();
}
