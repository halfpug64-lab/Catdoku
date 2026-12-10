/* Catdoku puzzle engine: generator, solver, difficulty grader and hint finder.
   Rules: an N x N board split into N coloured patches. Place N cats so that
   every row, every column and every patch holds exactly one cat, and no two
   cats touch, diagonals included. Every generated board has one solution. */
(function (root) {
  'use strict';

  const LEVELS = [
    { id: 'beginner', name: 'Beginner', size: 5, tier: 1, freeCat: true },
    { id: 'easy', name: 'Easy', size: 6, tier: 1, freeCat: true },
    { id: 'medium', name: 'Medium', size: 7, tier: 2 },
    { id: 'hard', name: 'Hard', size: 8, tier: 2, needTier: 2 },
    { id: 'ultra', name: 'Ultra Hard', size: 10, tier: 3, needTier: 3, whatIf: true }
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

  // keep: a patch that stays one square, so its cat is given away for free.
  function growRegions(n, cats, r, keep) {
    const reg = new Array(n * n).fill(-1);
    const size = new Array(n).fill(1);
    cats.forEach((c, row) => { reg[row * n + c] = row; });
    const w = [...Array(n)].map((_, g) => g === keep ? 0 : 0.25 + r() * r() * 3);
    let left = n * n - n;
    while (left > 0) {
      const frontier = [];
      for (let i = 0; i < n * n; i++) {
        if (reg[i] !== -1) continue;
        for (const j of nbrs4(i, n)) if (reg[j] !== -1) frontier.push([i, reg[j]]);
      }
      let total = 0;
      for (const f of frontier) total += w[f[1]] / Math.sqrt(size[f[1]]);
      let pick = r() * total, chosen = frontier.find(f => w[f[1]] > 0) || frontier[0];
      for (const f of frontier) {
        pick -= w[f[1]] / Math.sqrt(size[f[1]]);
        if (pick <= 0) { chosen = f; break; }
      }
      reg[chosen[0]] = chosen[1]; size[chosen[1]]++; left--;
    }
    return reg;
  }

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

  /* Shared board knowledge: units (rows, columns, patches), what each cell rules out. */
  function context(n, reg) {
    const N = n * n, units = [];
    for (let k = 0; k < n; k++) units.push({ kind: 'row', idx: k, cells: [...Array(n)].map((_, c) => k * n + c) });
    for (let k = 0; k < n; k++) units.push({ kind: 'col', idx: k, cells: [...Array(n)].map((_, r) => r * n + k) });
    const regCells = [...Array(n)].map(() => []);
    for (let i = 0; i < N; i++) regCells[reg[i]].push(i);
    regCells.forEach((cells, g) => units.push({ kind: 'region', idx: g, cells }));
    const HIT = [...Array(N)].map((_, i) => {
      const r = Math.floor(i / n), c = i % n, out = new Set();
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const rr = r + dr, cc = c + dc;
        if (rr >= 0 && rr < n && cc >= 0 && cc < n) out.add(rr * n + cc);
      }
      for (let k = 0; k < n; k++) { out.add(r * n + k); out.add(k * n + c); }
      for (const j of regCells[reg[i]]) out.add(j);
      out.delete(i);
      return [...out];
    });
    const HS = HIT.map(a => new Set(a));
    const ctx = { n, N, reg, units, regCells, HIT, HS };
    ctx.place = (cd, ct, i) => { ct[i] = true; cd[i] = false; for (const j of HIT[i]) cd[j] = false; };
    ctx.deadUnit = (cd, ct) => units.find(u => !u.cells.some(i => cd[i] || ct[i])) || null;
    ctx.lineOf = (axis, i) => axis === 0 ? Math.floor(i / n) : i % n;
    ctx.lineCells = (axis, l) => [...Array(n)].map((_, k) => axis === 0 ? l * n + k : k * n + l);
    return ctx;
  }

  // Forced singles and one-patch-one-line locks until nothing changes. Records forced cats.
  function propagate(ctx, cd, ct, forced) {
    const { n, units, regCells, reg } = ctx;
    let changed = true;
    while (changed) {
      changed = false;
      for (const u of units) {
        if (u.cells.some(i => ct[i])) continue;
        const open = u.cells.filter(i => cd[i]);
        if (open.length === 0) return u;
        if (open.length === 1) { ctx.place(cd, ct, open[0]); if (forced) forced.push(open[0]); changed = true; }
      }
      for (const axis of [0, 1]) {
        for (let g = 0; g < n; g++) {
          if (regCells[g].some(i => ct[i])) continue;
          const ls = new Set(regCells[g].filter(i => cd[i]).map(i => ctx.lineOf(axis, i)));
          if (ls.size !== 1) continue;
          const l = [...ls][0];
          for (const i of ctx.lineCells(axis, l)) if (cd[i] && reg[i] !== g) { cd[i] = false; changed = true; }
        }
        for (let l = 0; l < n; l++) {
          const cells = ctx.lineCells(axis, l);
          if (cells.some(i => ct[i])) continue;
          const gs = new Set(cells.filter(i => cd[i]).map(i => reg[i]));
          if (gs.size !== 1) continue;
          const g = [...gs][0];
          for (const i of regCells[g]) if (cd[i] && ctx.lineOf(axis, i) !== l) { cd[i] = false; changed = true; }
        }
      }
    }
    return ctx.deadUnit(cd, ct);
  }

  /* Find the simplest next deduction from a knowledge state.
     cd[i]: a cat could still go here.  ct[i]: a cat is placed here.
     Returns a step object, or null when nothing applies.
     Tiers: 1 single / attack / one patch in one line; 2 small groups / blockers; 3 bigger groups / chains.
     Blockers and chains are "what if a cat went here" steps. They are only used when
     opts.whatIf is not false (Ultra Hard); every other level is solved by direct steps. */
  function findStep(ctx, cd, ct, opts) {
    const { n, N, units, regCells, reg } = ctx;
    const maxTier = (opts && opts.maxTier) || 3;
    const whatIf = !opts || opts.whatIf !== false;
    const open = u => u.cells.filter(i => cd[i]);
    const catless = u => !u.cells.some(i => ct[i]);

    // Tier 1: a row, column or patch with one open square.
    for (const u of units) {
      if (!catless(u)) continue;
      const o = open(u);
      if (o.length === 1) return { type: 'single', tier: 1, cell: o[0], unit: u, focus: u.cells };
    }
    // Tier 1: a patch whose open squares sit in one line, or a line whose open squares sit in one patch.
    for (const axis of [0, 1]) {
      for (let g = 0; g < n; g++) {
        const u = units[2 * n + g];
        if (!catless(u)) continue;
        const o = open(u), ls = new Set(o.map(i => ctx.lineOf(axis, i)));
        if (ls.size !== 1) continue;
        const l = [...ls][0];
        const out = ctx.lineCells(axis, l).filter(i => cd[i] && reg[i] !== g);
        if (out.length) return { type: 'patchInLine', tier: 1, region: g, axis, line: l, focus: o, out };
      }
      for (let l = 0; l < n; l++) {
        const cells = ctx.lineCells(axis, l);
        if (cells.some(i => ct[i])) continue;
        const o = cells.filter(i => cd[i]), gs = new Set(o.map(i => reg[i]));
        if (gs.size !== 1) continue;
        const g = [...gs][0];
        const out = regCells[g].filter(i => cd[i] && ctx.lineOf(axis, i) !== l);
        if (out.length) return { type: 'lineInPatch', tier: 1, region: g, axis, line: l, focus: o, out };
      }
    }
    if (maxTier < 2) return null;
    // Tier 2/3: k patches packed into k lines (or k lines covered by k patches).
    const openRegs = [];
    for (let g = 0; g < n; g++) if (!regCells[g].some(i => ct[i])) openRegs.push(g);
    for (let k = 2; k <= Math.min(maxTier >= 3 ? n - 1 : 2, openRegs.length - 1); k++) {
      for (const axis of [0, 1]) {
        const L = openRegs.map(g => new Set(regCells[g].filter(i => cd[i]).map(i => ctx.lineOf(axis, i))));
        let found = null;
        const pick = (start, chosen) => {
          if (found) return;
          if (chosen.length === k) {
            const lines = new Set();
            for (const p of chosen) for (const l of L[p]) lines.add(l);
            if (lines.size !== k) return;
            const gs = chosen.map(p => openRegs[p]);
            const out = [];
            for (let i = 0; i < N; i++) if (cd[i] && lines.has(ctx.lineOf(axis, i)) && !gs.includes(reg[i])) out.push(i);
            if (out.length) found = { type: 'patchGroup', tier: k <= 2 ? 2 : 3, regions: gs, axis, lines: [...lines].sort((a, b) => a - b), focus: gs.flatMap(g => regCells[g].filter(i => cd[i])), out };
            return;
          }
          for (let s = start; s < L.length; s++) if (L[s].size && L[s].size <= k) pick(s + 1, chosen.concat(s));
        };
        pick(0, []);
        if (found) return found;
        // Lines whose open squares all fall inside k patches.
        const openLines = [];
        for (let l = 0; l < n; l++) if (!ctx.lineCells(axis, l).some(i => ct[i])) openLines.push(l);
        const G = openLines.map(l => new Set(ctx.lineCells(axis, l).filter(i => cd[i]).map(i => reg[i])));
        const pick2 = (start, chosen) => {
          if (found) return;
          if (chosen.length === k) {
            const gs = new Set();
            for (const p of chosen) for (const g of G[p]) gs.add(g);
            if (gs.size !== k) return;
            const lines = chosen.map(p => openLines[p]);
            const out = [];
            for (const g of gs) for (const i of regCells[g]) if (cd[i] && !lines.includes(ctx.lineOf(axis, i))) out.push(i);
            if (out.length) found = { type: 'lineGroup', tier: k <= 2 ? 2 : 3, regions: [...gs].sort((a, b) => a - b), axis, lines: lines.sort((a, b) => a - b), focus: lines.flatMap(l => ctx.lineCells(axis, l).filter(i => cd[i])), out };
            return;
          }
          for (let s = start; s < G.length; s++) if (G[s].size && G[s].size <= k) pick2(s + 1, chosen.concat(s));
        };
        pick2(0, []);
        if (found) return found;
      }
    }
    if (!whatIf) return null;
    // Tier 2: squares whose cat would leave some row, column or patch with nowhere to go.
    let best = null;
    for (const u of units) {
      if (!catless(u)) continue;
      const o = open(u);
      if (!o.length) continue;
      const killers = [];
      for (let i = 0; i < N; i++) {
        if (!cd[i] || u.cells.includes(i)) continue;
        const hit = ctx.HS[i];
        if (o.every(j => hit.has(j))) killers.push(i);
      }
      if (killers.length && (!best || killers.length > best.out.length)) best = { type: 'block', tier: 2, unit: u, focus: o, out: killers };
    }
    if (best) return best;
    if (maxTier < 3) return null;
    // Tier 3: try a cat, follow the forced moves, hit a dead end.
    for (let i = 0; i < N; i++) {
      if (!cd[i]) continue;
      const c2 = cd.slice(), t2 = ct.slice(), forced = [];
      ctx.place(c2, t2, i);
      const dead = propagate(ctx, c2, t2, forced);
      if (dead) return { type: 'chain', tier: 3, cell: i, unit: dead, chain: forced, focus: dead.cells, out: [i] };
    }
    return null;
  }

  function applyStep(ctx, cd, ct, step) {
    if (step.type === 'single') ctx.place(cd, ct, step.cell);
    else for (const i of step.out) cd[i] = false;
  }

  function logic(n, reg, maxTier, whatIf) {
    const ctx = context(n, reg);
    const cd = new Array(n * n).fill(true), ct = new Array(n * n).fill(false);
    let tier = 1, steps = 0;
    for (let guard = 0; guard < 600; guard++) {
      if (ct.filter(Boolean).length === n) return { solved: true, tier, steps };
      const s = findStep(ctx, cd, ct, { maxTier, whatIf });
      if (!s) break;
      tier = Math.max(tier, s.tier); steps++;
      applyStep(ctx, cd, ct, s);
    }
    return { solved: false, tier, steps };
  }

  /* Hint for a player's board. cells: 0 empty, 1 paw note, 2 cat (always correct), 3 wrong-guess cross.
     Returns { type, ... } with the squares to highlight and what to change. */
  function hint(p, cells, opts) {
    const whatIf = !opts || opts.whatIf !== false;
    const n = p.n, ctx = context(n, p.regions);
    const sol = new Set(p.solution.map((c, r) => r * n + c));
    const badPaw = cells.findIndex((v, i) => v === 1 && sol.has(i));
    if (badPaw >= 0) {
      // Why a cat must be here: remove it as an option and watch the board break.
      const cd = cells.map(v => v === 0 || v === 1), ct = cells.map(v => v === 2);
      cells.forEach((v, i) => { if (v === 2) ctx.place(cd, ct, i); });
      cd[badPaw] = false;
      const dead = propagate(ctx, cd, ct, []);
      return { type: 'badPaw', cell: badPaw, unit: dead, focus: dead ? dead.cells : [], out: [] };
    }
    const cd = cells.map(v => v === 0), ct = cells.map(v => v === 2);
    cells.forEach((v, i) => { if (v === 2) ctx.place(cd, ct, i); });
    // Squares a placed cat already rules out but that are still blank.
    let attack = null;
    cells.forEach((v, i) => {
      if (v !== 2) return;
      const out = ctx.HIT[i].filter(j => cells[j] === 0);
      if (out.length && (!attack || out.length > attack.out.length)) attack = { type: 'attack', cell: i, focus: [i], out };
    });
    const step = findStep(ctx, cd, ct, { maxTier: 3, whatIf });
    if (step && step.type === 'single') return step;
    if (attack) return attack;
    if (step) return step;
    const left = p.solution.map((c, r) => r * n + c).find(i => cells[i] !== 2);
    return left == null ? null : { type: 'reveal', cell: left, focus: [left], out: [] };
  }

  function generate(levelId, seed) {
    const L = LEVELS.find(l => l.id === levelId) || LEVELS[0];
    const n = L.size;
    seed = seed == null ? Math.floor(Math.random() * 2e9) + 1 : seed;
    const r = rng(seed);
    let fallback = null;
    for (let attempt = 0; attempt < 400; attempt++) {
      const cats = placeCats(n, r);
      const reg = growRegions(n, cats, r, L.freeCat ? Math.floor(r() * n) : -1);
      if (!makeUnique(n, reg, cats, r)) continue;
      // Beginner and Easy always have a one-square patch to start from.
      if (L.freeCat && !reg.some(g0 => reg.filter(x => x === g0).length === 1)) continue;
      const g = logic(n, reg, L.tier, !!L.whatIf);
      if (!g.solved) continue;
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

  const api = { LEVELS, generate, solve, logic, hint, context };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CatdokuEngine = api;
  // Run as a Web Worker: build boards off the main thread.
  if (typeof importScripts === 'function' && typeof window === 'undefined') {
    root.onmessage = e => root.postMessage({ id: e.data.id, level: e.data.level, puzzle: generate(e.data.level) });
  }
})(typeof self !== 'undefined' ? self : this);
