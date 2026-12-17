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
    { id: 'ultra', name: 'Ultra Hard', size: 10, tier: 3, needTier: 3 },
    { id: 'ultraUltra', name: 'Ultra Ultra Hard', size: 12, tier: 3, needTier: 3 }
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
     Tiers: 1 single / attack / one patch in one line; 2 small groups / shared reach; 3 bigger groups.
     Every step is direct reasoning about where cats must be. There are no "try a cat and
     hit a contradiction" steps, so no board ever needs one. */
  function findStep(ctx, cd, ct, opts) {
    const { n, N, units, regCells, reg } = ctx;
    const maxTier = (opts && opts.maxTier) || 3;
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
    // On large boards, a group bigger than half has a smaller complementary
    // group on the opposite side (patches vs lines) with the same eliminations.
    const maxGroup = n >= 12 ? Math.floor(openRegs.length / 2) : openRegs.length - 1;
    for (let k = 2; k <= Math.min(maxTier >= 3 ? n - 1 : 2, maxGroup); k++) {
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
          for (let s = start; s <= L.length - (k - chosen.length); s++) if (L[s].size && L[s].size <= k) pick(s + 1, chosen.concat(s));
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
          for (let s = start; s <= G.length - (k - chosen.length); s++) if (G[s].size && G[s].size <= k) pick2(s + 1, chosen.concat(s));
        };
        pick2(0, []);
        if (found) return found;
      }
    }
    // Tier 2: a row, column or patch must put its cat on one of its open squares. Squares that
    // every one of those squares rules out (same row, column or patch, or touching) can't have a cat.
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
    return null;
  }

  function applyStep(ctx, cd, ct, step) {
    if (step.type === 'single') ctx.place(cd, ct, step.cell);
    else for (const i of step.out) cd[i] = false;
  }

  function logic(n, reg, maxTier) {
    const ctx = context(n, reg);
    const cd = new Array(n * n).fill(true), ct = new Array(n * n).fill(false);
    let tier = 1, steps = 0;
    for (let guard = 0; guard < 600; guard++) {
      if (ct.filter(Boolean).length === n) return { solved: true, tier, steps };
      const s = findStep(ctx, cd, ct, { maxTier });
      if (!s) break;
      tier = Math.max(tier, s.tier); steps++;
      applyStep(ctx, cd, ct, s);
    }
    return { solved: false, tier, steps };
  }

  /* Hint for a player's board. cells: 0 empty, 1 paw note, 2 cat (always correct), 3 wrong-guess cross.
     Returns { type, ... } with the squares to highlight and what to change. */
  function hint(p, cells) {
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
    const step = findStep(ctx, cd, ct, { maxTier: 3 });
    if (step && step.type === 'single') return step;
    if (attack) return attack;
    if (step) return step;
    const left = p.solution.map((c, r) => r * n + c).find(i => cells[i] !== 2);
    return left == null ? null : { type: 'reveal', cell: left, focus: [left], out: [] };
  }

  // Full 12×12 rejection sampling can take many seconds on a phone. Start with
  // verified quilts instead. Each string is row-major. 0..9,a,b are patches
  // and A..L mark the cat in the corresponding patch, in the same order.
  const QUILTS = [
    '1A0332222222111B332222221113333222C244733333D222E777733322a2777766F588a27777G88888a277H788aaaaaa7777888Iaaaa777a8J988aab77aaaaaaaKab77aaaaabbbbL',
    '2211110A05552212B1115555C2226111155523D661111555263661E1155526666444F555766G664445557H66666445557776664448I577666J944488777669444baK776666444Lbb',
    'A111111144440213B14444443C3311444445333D33344445333343E4445533434444F5583344444556G844444H755888444444558I884444455J988844b4445598aK4bL444555555',
    '11111114440AB11111444444111C2244444455553D3444445555554E44445555F546644455555555G7745555555557H5555558I885555J555555555599b555555Kaa99L555555555',
    '3000000000A233B00000000233100000002C3D33000002223333330E0222665F33042222G553332222226667H32222226666799bI22266999Jbb8aa269999bbbbKb29999bbLbbbb2',
    '00000A22225100000222255B0000022C555503D602225555E466055555556466655555F56G666555555566666667H5556666I667555566aa86669J5566aK8b666555aaaaabL65555',
    '33A3333333333303333333B1C33333333666223333D366664E33333356668888333F556688888835755G88888885H566888I88899aaa88888J8999aa88888999aKaa8888Lbaaaaaa',
    '444220A1222244422201B22244432222222C44D3322222224444444244E2444F544446664445766G666644477H666666999667768I669J6666668666bb66K6666666Laaaa6666666',
    '2222230A00113222230300B433C32333004433333D334444363333334E44666333F34444666G6354444466666334447H6666a334I444J666a33484449966K3344444bLb666444444',
    '2000A4444413200004444B13C0044444444370774444444D77774545E444777555F544447G6775554444777H559554447777aa9999I8aaaaaaaJ9999aaaaaKaa9999aaLbaa999999',
    '00A228888888002288B18888332C88188888D38888888888a8888E888885a888448688F5aa88888G8888aa88H7868888aa8aaa88IaabaJ8aaa88aabba99aaaaaaKbbaaaaaaaaabbL',
    '12200A002222B22220222222322220C22222333D2222222233335222666E5555F2526444555522556G665555555H7668555555557aI855J555555a88b5955555Ka88bL9955558888',
    '2222A44444463332044B1466333C444114663D3444444466333444E44666F3544444466653544444G66655556666666H55a58I66677755a558666J9955K55666699b5555556666Lb',
    '0000A0022222000000B1222203330052C522337D0455555237744E455552774445555F5577474455555G77H744555566I877744455597777744475J9aK7777777777a777777Lb777',
    'A0664441111166664444111B666665544C1566D66554424566366555E445999965F554559999G56555559H79666555559999a6aa55I8999Ja6aa5555999aaKa55555999aaabL5555',
    '222A663333332220663331B39C999683331399996683343D999966833E449996668F33889966G685788899666687H888996666I88888J9666a88888899966Ka8888899Lb68888888',
    '0A22222222220002222222B12222222C222723D22222477723333777E7772235F5777777222556G77777222266777H7822222687888Ibaa99J888888baaK88888888La8888888888',
    '000000A333330200B003333302C010333333002443333D33062E3333333306343F5333333G33335333733333333337H933333333I8993a333333999JKa33333b9999333333bL9999',
    '222220A0000122222000000B22222C022201722D2222220077332222E8887333F22648887773582G88887H75588888889977788888I8J77778888888777b8888aK8877Lb88888888',
    '2A22226666672022266666B72222C6666617222226663D77524E66667777F5666666777896666G7777889966777H778899669977788I999999J9778899b9999aK8889bL999999988',
    '223333A6666622B333066666C21333366666223D536666664E35556666665535F55666665555577866G655555H88686655555588I88955555588888J555555aKbb99555555555L99',
    '0A00000011114400000011B1444C0000111344420000111D44E480001111F444811118895555888G18895555H8868889555578I88889555888889J895555aK88b9995555aa8bL999',
    '111111110A119919111B11119999C21111189999991113D899E999116688994997F6668899999757G6889b999H777788bb999977778IbJ9999777788bb9K97777788Lb9aaa777788',
    '0000000A0003000000001B330C20000011130200000033D3920E00333333999400F3333399990753333G9999H793996699997999I99699997J998999baK999999999Lb9999999999',
    '33333335A005333B33555555C33133555555223353D555455255555554E55555F555545655555557555G5555588H555555885I8855555Jb888888a5859b888888K8855L888888888',
    '000000A000000B00000000000100C040330061442444D000644E444550006666444F4000G6664444444466664H44444466664744a4I866J64444a48869966444aK4b66666444444L',
    '33222214400A332222B444443333C2444444D3332444444433222E44444433F22444444433577aaaG444777Haaaa66447I877aaaaa44a77777aaaaJ4a77aa7aKab94aaaaaaaaaLb4',
    '0A77122222334777B222223347772227C23347777727723DE777777772337777668882F3777766G8825577H6668888887776688I8888799J6888888866666K8888b866666a888Lb8',
    '22222444A0442222B144444429C22244444329922444445D2992244E44539998446844F8999846G84788999888888H88b99I88888888bJ9988888888bb988K888888Lb998a888888',
    'A333333222220333333B2222533333312C22555555D3222255555534E2225555F777222255555577777G55557H7777a68I9777777aaa889J77777aaa8bbaa77a77Ka8bLbaaaaaaaa',
    '52222A011111555222211B61555C22111666555222D1111655555336E6668F85556646668885666G66668888888877H6aaI888888889aa888888888JKaa88b888888aaaaLb888888',
    '2222222224A0222221B144042222C23444446222223D444466622E4444446F5644444444666G4444444488866644H44488I664447444J98888444b4a888888444b4K888888844L44',
    '133A222222221B3022322222113033322C2233D3388228223333888E488233338888888FG33888888875633b888888H8bbbb98I88888bbb9Jbbb8888bbbbbbbbK888bbbbbLbaa888',
    '5550A44444115550544444B155C55444441155255D455441555553555E41555555F5774699957775777G99977777H777998I97777777J999979a77779999979K77779Lb999977777',
    '3330A22226663B320222266631322C42226633D524426666333544E44666335F4444446633444444446G3333444H6666933344476I86J3344444666633344444Kaa6333444444bL6',
    '55A53333222250055331B2225555533322C25855D333332288555333332E885F53633334885859G93733888899999H99I8aaa99999998aaaaJ9999998Kaaa9999999aaaaa9bL9999',
    '221111111A002111121B1100222C121110002222222200D0E2222220003044222227075F6G27727777756687H777777768I97797777766697J9977776669999aK777669999Lb7777',
    'A00001111111020311B111110C33111111110233D11114413335341E4441333F344444493335444446G933H444444499337744444I8933334494999J33334K99999933334a99Lb99',
    '22A8888118882208881B8888222C488888382224485888D8aaaaE8588833a6aaa8F88888aG6aa8888887aaaa8888888Haaa88I88888baaa888888J9bKa888b8bbbbbaaa88bbbLbbb',
    '22233110A111223331B11111C2333311111122333D111111223E33111111222433311F552222G33311112922663H71182922333371I82J22333377aa22b33333333K22Lb33333333',
    '1400A3333333B4444333333344C2333333334444333D66634E4433333666444F7336366645557666G66644447H66666644444766666I44444a996J8844444aK9998844444aaa9bL8',
    '333A011112223331111B22223333111222C23D333114442233333311142EF3368811144458G68887144488888887H44488888I844944888888a44J44888bb8K444448888L8884444',
    '00000A000003001B000222330010000C2233000000022D33E4000003333500000003333F00G0003333770866707333H77I7777777777777777J77bbb7777Ka9b7bbb7777abbbLbbb',
    '22222A444444B122204444445325C22244445D25522244445555555222E4555F5555224455555559444G57H555998aa699559999I8aa999559J9aaaa99999999aKaa9999999Lbbaa',
    '333333330A0032333330000BC23333400001333D44444400333444E400003333344aF88833G3444a58883363H74a5888339337aaaaI83J933aaaaa8833333aaKaaa833333Lbaaa88',
    '10A444444444B4444444444444444444488C444444D388824444E43888884444443F5888974444999G889H79449996889999999998I8999J999b98b899999K9b9bbb99999abbLbbb',
    '11444444400AB334444444443334344444C43D33344444273335E447744733F544477777339544777G67399557H7777799959777I877999J9777877799999Kab77779999999L7777',
    '0000000A03331B1000000333000002C033330000000033D300000000E333000aa000433F066Ga0055555Haaaaaaa555577aaaIaa55a577Jaa8aaa5aa999aaaaaaKaabbbbLbaaaaaa',
  ];

  function bigQuilt(L, seed, r) {
    const n = L.size, solution = new Array(n), base = new Array(n * n);
    const quilt = QUILTS[(seed >>> 0) % QUILTS.length];
    const flipX = r() < .5, flipY = r() < .5, transpose = r() < .5;
    for (let i = 0; i < quilt.length; i++) {
      let row = Math.floor(i / n), col = i % n;
      if (transpose) [row, col] = [col, row];
      if (flipX) col = n - 1 - col;
      if (flipY) row = n - 1 - row;
      const cat = quilt[i] >= 'A' && quilt[i] <= 'L';
      if (cat) solution[row] = col;
      base[row * n + col] = cat ? quilt.charCodeAt(i) - 65 : parseInt(quilt[i], 12);
    }

    // Reshape the seams without moving a cat or splitting a patch. The known
    // solution stays valid. Accept a variant only if logic alone forces it
    // and the simpler deductions stall. Symmetry preserves the verified base.
    const result = (regions, attempts) => ({ level: L.id, n, seed, regions, solution, tier: L.tier, attempts });
    const edges = base.map((_, i) => i).filter(i =>
      solution[Math.floor(i / n)] !== i % n && nbrs4(i, n).some(j => base[j] !== base[i]));
    for (let attempt = 1; attempt <= 4; attempt++) {
      const reg = base.slice();
      const target = 1 + Math.floor(r() * 4);
      let moves = 0;
      for (const i of shuffle(edges, r)) {
        const options = nbrs4(i, n).filter(j => reg[j] !== reg[i]);
        if (!options.length || reg.filter(g => g === reg[i]).length <= 2 ||
            !connectedWithout(reg, n, reg[i], i)) continue;
        reg[i] = reg[options[Math.floor(r() * options.length)]];
        if (++moves === target) break;
      }
      if (!moves || logic(n, reg, 2).solved) continue;
      const grade = logic(n, reg, L.tier);
      if (grade.solved && grade.steps >= 22) return result(reg, attempt);
    }
    return result(base, 5);
  }

  function generate(levelId, seed) {
    const L = LEVELS.find(l => l.id === levelId) || LEVELS[0];
    const n = L.size;
    seed = seed == null ? Math.floor(Math.random() * 2e9) + 1 : seed;
    const r = rng(seed);
    if (L.id === 'ultraUltra') return bigQuilt(L, seed, r);
    let fallback = null;
    for (let attempt = 0; attempt < 400; attempt++) {
      const cats = placeCats(n, r);
      const reg = growRegions(n, cats, r, L.freeCat ? Math.floor(r() * n) : -1);
      if (!makeUnique(n, reg, cats, r)) continue;
      // Beginner and Easy always have a one-square patch to start from.
      if (L.freeCat && !reg.some(g0 => reg.filter(x => x === g0).length === 1)) continue;
      const g = logic(n, reg, L.tier);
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
