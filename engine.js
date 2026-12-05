/* Catdoku puzzle engine: generator, solver and difficulty grader.
   Rules: an N x N board split into N coloured regions. Place N cats so that
   every row, every column and every region holds exactly one cat, and no two
   cats touch, diagonals included. Every generated board has one solution. */
(function (root) {
  'use strict';

  const LEVELS = [
    { id: 'beginner', name: 'Beginner', size: 5, tier: 1 },
    { id: 'easy', name: 'Easy', size: 6, tier: 1 },
    { id: 'medium', name: 'Medium', size: 7, tier: 2 },
    { id: 'hard', name: 'Hard', size: 8, tier: 2, needTier: 2 },
    { id: 'ultra', name: 'Ultra Hard', size: 10, tier: 3, needTier: 3 }
  ];

  function rng(seed) {
    let s = (seed >>> 0) % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  }

  function shuffle(a, r) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Cat columns per row, no two in touching rows sharing or neighbouring a column.
  function placeCats(n, r) {
    const cols = new Array(n), used = new Array(n).fill(false);
    const go = row => {
      if (row === n) return true;
      for (const c of shuffle([...Array(n).keys()], r)) {
        if (used[c] || (row > 0 && Math.abs(cols[row - 1] - c) < 2)) continue;
        used[c] = true; cols[row] = c;
        if (go(row + 1)) return true;
        used[c] = false;
      }
      return false;
    };
    return go(0) ? cols : null;
  }

  function nbrs4(i, n) {
    const r = Math.floor(i / n), c = i % n, out = [];
    if (r > 0) out.push(i - n);
    if (r < n - 1) out.push(i + n);
    if (c > 0) out.push(i - 1);
    if (c < n - 1) out.push(i + 1);
    return out;
  }

  function growRegions(n, cats, r) {
    const reg = new Array(n * n).fill(-1);
    const size = new Array(n).fill(1);
    cats.forEach((c, row) => { reg[row * n + c] = row; });
    // Uneven growth weights give a mix of big and thin regions.
    const w = [...Array(n)].map(() => 0.25 + r() * r() * 3);
    let left = n * n - n;
    while (left > 0) {
      const frontier = [];
      for (let i = 0; i < n * n; i++) {
        if (reg[i] !== -1) continue;
        for (const j of nbrs4(i, n)) if (reg[j] !== -1) frontier.push([i, reg[j]]);
      }
      let total = 0;
      for (const f of frontier) total += w[f[1]] / Math.sqrt(size[f[1]]);
      let pick = r() * total, chosen = frontier[0];
      for (const f of frontier) {
        pick -= w[f[1]] / Math.sqrt(size[f[1]]);
        if (pick <= 0) { chosen = f; break; }
      }
      reg[chosen[0]] = chosen[1]; size[chosen[1]]++; left--;
    }
    return reg;
  }

  // Exhaustive solver. Returns up to `limit` solutions (arrays of column per row).
  function solve(n, reg, limit) {
    const sols = [], cols = new Array(n), colUsed = new Array(n).fill(false);
    const regUsed = new Array(n).fill(false);
    const go = row => {
      if (sols.length >= limit) return;
      if (row === n) { sols.push(cols.slice()); return; }
      for (let c = 0; c < n; c++) {
        const g = reg[row * n + c];
        if (colUsed[c] || regUsed[g] || (row > 0 && Math.abs(cols[row - 1] - c) < 2)) continue;
        colUsed[c] = regUsed[g] = true; cols[row] = c;
        go(row + 1);
        colUsed[c] = regUsed[g] = false;
        if (sols.length >= limit) return;
      }
    };
    go(0);
    return sols;
  }

  function connectedWithout(reg, n, g, skip) {
    const cells = [];
    for (let i = 0; i < n * n; i++) if (reg[i] === g && i !== skip) cells.push(i);
    if (!cells.length) return false;
    const seen = new Set([cells[0]]), stack = [cells[0]];
    while (stack.length) {
      const i = stack.pop();
      for (const j of nbrs4(i, n)) if (j !== skip && reg[j] === g && !seen.has(j)) { seen.add(j); stack.push(j); }
    }
    return seen.size === cells.length;
  }

  // Nudge region borders until only the planted solution remains.
  function makeUnique(n, reg, cats, r) {
    const seed = new Set(cats.map((c, row) => row * n + c));
    for (let tries = 0; tries < n * n * 3; tries++) {
      const sols = solve(n, reg, 2);
      if (sols.length === 1) return true;
      const alt = sols.find(s => s.some((c, i) => c !== cats[i]));
      const cand = shuffle(alt.map((c, row) => row * n + c).filter(i => !seed.has(i)), r);
      let moved = false;
      for (const i of cand) {
        const opts = shuffle(nbrs4(i, n).map(j => reg[j]).filter(g => g !== reg[i]), r);
        if (!opts.length || !connectedWithout(reg, n, reg[i], i)) continue;
        reg[i] = opts[0]; moved = true; break;
      }
      if (!moved) return false;
    }
    return false;
  }

  /* Human-style solver used to grade boards.
     Tier 1: single spot left in a row, column or region; a region held in one
       row or column clears the rest of that line (and the reverse).
     Tier 2: a spot whose cat would wipe out a whole row, column or region;
       two or three regions squeezed into the same rows or columns.
     Tier 3: any number of regions sharing lines, and trying a cat to see it
       break the board after tier 1 steps. */
  function logic(n, reg, maxTier) {
    const N = n * n;
    const cand = new Array(N).fill(true), cat = new Array(N).fill(false);
    const units = [];
    for (let k = 0; k < n; k++) {
      units.push([...Array(n)].map((_, c) => k * n + c));
      units.push([...Array(n)].map((_, r) => r * n + k));
    }
    const regCells = [...Array(n)].map(() => []);
    for (let i = 0; i < N; i++) regCells[reg[i]].push(i);
    units.push(...regCells);
    const around = i => {
      const r = Math.floor(i / n), c = i % n, out = [];
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const rr = r + dr, cc = c + dc;
        if ((dr || dc) && rr >= 0 && rr < n && cc >= 0 && cc < n) out.push(rr * n + cc);
      }
      return out;
    };
    const hits = i => {
      const r = Math.floor(i / n), c = i % n, out = new Set(around(i));
      for (let k = 0; k < n; k++) { out.add(r * n + k); out.add(k * n + c); }
      for (const j of regCells[reg[i]]) out.add(j);
      out.delete(i);
      return out;
    };
    const HIT = [...Array(N)].map((_, i) => hits(i));

    function place(cd, ct, i) { ct[i] = true; for (const j of HIT[i]) cd[j] = false; }
    function broken(cd, ct) {
      return units.some(u => !u.some(i => cd[i] || ct[i]));
    }
    // Tier-1 propagation on copies; returns false on contradiction.
    function basic(cd, ct) {
      let changed = true;
      while (changed) {
        changed = false;
        for (const u of units) {
          if (u.some(i => ct[i])) continue;
          const open = u.filter(i => cd[i]);
          if (open.length === 0) return false;
          if (open.length === 1) { cd[open[0]] = false; place(cd, ct, open[0]); changed = true; }
        }
        if (lineLock(cd, ct, 1)) changed = true;
      }
      return !broken(cd, ct);
    }
    // k regions whose open cells fit inside k rows (or columns) own those lines.
    function lineLock(cd, ct, kmax) {
      let changed = false;
      const openRegs = [];
      for (let g = 0; g < n; g++) if (!regCells[g].some(i => ct[i])) openRegs.push(g);
      for (const axis of [0, 1]) {
        const lineOf = i => axis === 0 ? Math.floor(i / n) : i % n;
        const lines = g => new Set(regCells[g].filter(i => cd[i]).map(lineOf));
        const L = openRegs.map(lines);
        const combos = (start, k, pick) => {
          if (pick.length === k) {
            const u = new Set();
            for (const p of pick) for (const l of L[p]) u.add(l);
            if (u.size === k) {
              const owners = new Set(pick.map(p => openRegs[p]));
              for (let i = 0; i < N; i++) if (cd[i] && u.has(lineOf(i)) && !owners.has(reg[i])) { cd[i] = false; changed = true; }
            }
            return;
          }
          for (let s = start; s < L.length; s++) if (L[s].size <= k) combos(s + 1, k, pick.concat(s));
        };
        for (let k = 1; k <= Math.min(kmax, openRegs.length - 1); k++) combos(0, k, []);
        // A line whose open cells all sit in one region: that region lives in this line.
        if (kmax >= 1) for (let l = 0; l < n; l++) {
          const cells = [...Array(n)].map((_, k) => axis === 0 ? l * n + k : k * n + l);
          if (cells.some(i => ct[i])) continue;
          const gs = new Set(cells.filter(i => cd[i]).map(i => reg[i]));
          if (gs.size === 1) {
            const g = [...gs][0];
            for (const i of regCells[g]) if (cd[i] && lineOf(i) !== l) { cd[i] = false; changed = true; }
          }
        }
      }
      return changed;
    }

    let tierUsed = 1, steps = 0;
    for (let guard = 0; guard < 500; guard++) {
      if (cat.filter(Boolean).length === n) return { solved: true, tier: tierUsed, steps };
      steps++;
      let progressed = false;
      // Tier 1
      for (const u of units) {
        if (u.some(i => cat[i])) continue;
        const open = u.filter(i => cand[i]);
        if (open.length === 1) { cand[open[0]] = false; place(cand, cat, open[0]); progressed = true; break; }
      }
      if (progressed) continue;
      if (lineLock(cand, cat, 1)) continue;
      if (maxTier < 2) break;
      // Tier 2
      for (let i = 0; i < N && !progressed; i++) {
        if (!cand[i]) continue;
        const cd = cand.slice(), ct = cat.slice();
        cd[i] = false; place(cd, ct, i);
        if (broken(cd, ct)) { cand[i] = false; progressed = true; }
      }
      if (!progressed && lineLock(cand, cat, 3)) progressed = true;
      if (progressed) { tierUsed = Math.max(tierUsed, 2); continue; }
      if (maxTier < 3) break;
      // Tier 3
      if (lineLock(cand, cat, n - 1)) progressed = true;
      for (let i = 0; i < N && !progressed; i++) {
        if (!cand[i]) continue;
        const cd = cand.slice(), ct = cat.slice();
        cd[i] = false; place(cd, ct, i);
        if (!basic(cd, ct)) { cand[i] = false; progressed = true; }
      }
      if (progressed) { tierUsed = 3; continue; }
      break;
    }
    return { solved: false, tier: tierUsed, steps };
  }

  function generate(levelId, seed) {
    const L = LEVELS.find(l => l.id === levelId) || LEVELS[0];
    const n = L.size;
    seed = seed == null ? Math.floor(Math.random() * 2e9) + 1 : seed;
    const r = rng(seed);
    let fallback = null;
    for (let attempt = 0; attempt < 400; attempt++) {
      const cats = placeCats(n, r);
      const reg = growRegions(n, cats, r);
      if (!makeUnique(n, reg, cats, r)) continue;
      const g = logic(n, reg, L.tier);
      if (!g.solved) continue;
      // Renumber regions in reading order so colours spread nicely.
      const map = new Map();
      for (const g0 of reg) if (!map.has(g0)) map.set(g0, map.size);
      const out = { level: L.id, n, seed, regions: reg.map(g0 => map.get(g0)), solution: cats, tier: g.tier, attempts: attempt + 1 };
      if (L.needTier && g.tier < L.needTier) {
        if (!fallback || g.tier > fallback.tier) fallback = out;
        continue;
      }
      return out;
    }
    return fallback;
  }

  const api = { LEVELS, generate, solve, logic };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CatdokuEngine = api;
})(typeof self !== 'undefined' ? self : this);
