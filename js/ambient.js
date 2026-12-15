/* KKM Games: ambient layer.
   1) Small sky lanterns that drift up behind the whole site (not inside the dojo, which is an indoor room).
   2) --hdr: the real height of the header, so titles and signs never rely on hard-coded pixel offsets. */
(function () {
  const root = document.documentElement;

  /* ---------- header height ---------- */
  const hdr = document.querySelector('.top');
  if (hdr) {
    const setH = () => root.style.setProperty('--hdr', hdr.offsetHeight + 'px');
    setH();
    if ('ResizeObserver' in window) new ResizeObserver(setH).observe(hdr);
    addEventListener('resize', setH);
  }

  /* ---------- lanterns ---------- */
  const layer = document.getElementById('lanterns');
  if (!layer) return;
  const SPRITES = [1, 2, 3, 4, 5].map(n => `assets/lanterns/l${n}.webp`);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  // how many lanterns the screen gets: phones fewer and a bit smaller, big monitors more
  const plan = () => {
    const w = innerWidth, small = w < 700;
    return { n: small ? 8 : w < 1200 ? 12 : 16, k: small ? .72 : w > 1700 ? 1.2 : 1, key: small ? 's' : w < 1200 ? 'm' : 'l' };
  };

  let current = '';
  function build() {
    const p = plan();
    if (p.key === current) return;
    current = p.key;
    layer.replaceChildren();
    // three depth bands: far (tiny, slow, dim), middle, near (still small, a little faster and brighter)
    const bands = [
      { share: .5, w: [20, 34], dur: [78, 110], op: [.45, .62], sway: [10, 22] },
      { share: .35, w: [36, 54], dur: [56, 80], op: [.65, .85], sway: [16, 32] },
      { share: .15, w: [58, 84], dur: [40, 58], op: [.85, 1], sway: [22, 44] },
    ];
    for (let i = 0; i < p.n; i++) {
      const r = i / p.n, b = r < bands[0].share ? bands[0] : r < bands[0].share + bands[1].share ? bands[1] : bands[2];
      const w = rnd(...b.w) * p.k, dur = rnd(...b.dur), sw = rnd(...b.sway);
      const el = document.createElement('div');
      el.className = 'ln';
      const flip = Math.random() < .5 ? -1 : 1;
      el.style.cssText = `left:${rnd(-2, 96).toFixed(1)}%;--w:${w.toFixed(0)}px;--op:${rnd(...b.op).toFixed(2)};--rest:${rnd(4, 88).toFixed(0)}vh;` +
        `--dur:${dur.toFixed(1)}s;--delay:-${(Math.random() * dur).toFixed(1)}s;--sway:${sw.toFixed(0)}px;--sd:${rnd(5, 9).toFixed(1)}s;--tilt:${(flip * rnd(3, 8)).toFixed(1)}deg;--fl:${rnd(2.4, 4.2).toFixed(1)}s`;
      el.innerHTML = `<i><b></b><img src="${pick(SPRITES)}" alt="" draggable="false" decoding="async" style="transform:scaleX(${flip})"></i>`;
      layer.appendChild(el);
    }
  }
  build();
  let t = 0;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(build, 250); });
  // save battery: stop moving while the tab is hidden
  document.addEventListener('visibilitychange', () => layer.classList.toggle('paused', document.hidden));
  if (still.addEventListener) still.addEventListener('change', () => layer.classList.toggle('calm', still.matches));
  layer.classList.toggle('calm', still.matches);
})();
