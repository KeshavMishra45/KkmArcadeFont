/* Hokage Ascent: the 2048 rules, shared by the browser (single player + online race) and the server (realtime/games/hokage.js).
   The same file lives in both projects. It is deterministic: new tiles come from (seed, spawn counter), so the browser can
   predict a move exactly while the server stays the referee. Directions: 0 up, 1 right, 2 down, 3 left. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.Eng2048 = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const N = 4, SIZE = 16;
  // one fresh random stream per spawn: the same (seed, k) always gives the same two numbers
  const rngAt = (seed, k) => { let a = (seed + Math.imul(k + 1, 0x9E3779B9)) | 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  // each line lists the 4 cell indexes starting at the edge the tiles slide towards
  function lines(dir) {
    const out = [];
    for (let a = 0; a < N; a++) { const l = [];
      for (let b = 0; b < N; b++) l.push(dir === 3 ? a * N + b : dir === 1 ? a * N + (N - 1 - b) : dir === 0 ? b * N + a : (N - 1 - b) * N + a);
      out.push(l); }
    return out;
  }
  // Pure slide of a grid. tr = how every tile travels (for animation), merged = cells that now hold a doubled tile.
  function slide(g, dir) {
    const out = Array(SIZE).fill(0), tr = [], merged = []; let gained = 0, moved = false;
    for (const l of lines(dir)) {
      const stack = [];
      for (let i = 0; i < N; i++) {
        const from = l[i], v = g[from]; if (!v) continue;
        const top = stack[stack.length - 1];
        if (top && top.v === v && !top.m) { top.v *= 2; top.m = true; gained += top.v; tr.push({ from, to: l[stack.length - 1], v, absorbed: true }); }
        else { stack.push({ v, m: false }); tr.push({ from, to: l[stack.length - 1], v, absorbed: false }); }
      }
      stack.forEach((t, i) => { out[l[i]] = t.v; if (t.m) merged.push(l[i]); });
    }
    for (let i = 0; i < SIZE; i++) if (out[i] !== g[i]) { moved = true; break; }
    return { g: out, gained, moved, tr, merged };
  }
  function spawn(s) {
    const e = []; for (let i = 0; i < SIZE; i++) if (!s.g[i]) e.push(i);
    if (!e.length) return -1;
    const r = rngAt(s.seed, s.k++), at = e[Math.floor(r() * e.length)];
    s.g[at] = r() < 0.9 ? 2 : 4; return at;
  }
  function init(seed) { const s = { g: Array(SIZE).fill(0), score: 0, k: 0, seed: seed | 0, moves: 0 }; spawn(s); spawn(s); return s; }
  // Play one move on state s. Returns null when the move changes nothing, otherwise the slide info + where the new tile appeared.
  function step(s, dir) {
    const r = slide(s.g, dir); if (!r.moved) return null;
    s.g = r.g; s.score += r.gained; s.moves++;
    r.spawned = spawn(s); r.spawnV = r.spawned >= 0 ? s.g[r.spawned] : 0; return r;
  }
  function canMove(g) {
    if (g.includes(0)) return true;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const v = g[r * N + c]; if ((c < N - 1 && g[r * N + c + 1] === v) || (r < N - 1 && g[(r + 1) * N + c] === v)) return true; }
    return false;
  }
  const maxTile = g => Math.max(...g);
  return { N, SIZE, init, step, slide, spawn, canMove, maxTile };
});
