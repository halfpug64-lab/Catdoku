/* Catdoku tutorial. Each lesson first plays a short walkthrough on a hand-made board,
   then gives the player a small board built for that one trick, with feedback.
   Everything here is fixed: the same boards and the same steps every time.
   Needs engine.js (for the final board's "Show me") and window.CatdokuUI from index.html. */
(function (root) {
  'use strict';

  /* Boards. reg: patch of each square, row by row. sol: the cat's column in each row.
     fab: fabric colour of each patch (index into the game's fabric list). */
  const BOARDS = {
    a:    { reg: '1110011100111021330244000', sol: '31420', fab: [3, 5, 1, 2, 9] },
    one:  { reg: '0002200142304423334433444', sol: '02413', fab: [2, 7, 0, 1, 6] },
    s5:   { reg: '3011132211332413334133341', sol: '14203', fab: [1, 9, 2, 3, 5] },
    s1:   { reg: '2011122311223333333333344', sol: '13024', fab: [8, 5, 4, 3, 2] },
    p9:   { reg: '0001132211332443334433344', sol: '14203', fab: [3, 2, 5, 8, 9] },
    p10:  { reg: '0011122221322113222132244', sol: '14203', fab: [8, 3, 4, 5, 1] },
    l19:  { reg: '1100031204332243344444444', sol: '41302', fab: [2, 0, 9, 8, 7] },
    l46:  { reg: '1002211422144221342233442', sol: '20413', fab: [6, 8, 1, 9, 7] },
    b23:  { reg: '1100021100220004233344333', sol: '42031', fab: [5, 6, 8, 3, 9] },
    b12:  { reg: '1120011200442234443344443', sol: '30241', fab: [9, 6, 8, 3, 5] },
    g244: { reg: '1100011030222302423344223', sol: '30241', fab: [6, 1, 0, 2, 9] },
    fin:  { reg: '1100041322433224332243222', sol: '31420', fab: [6, 2, 7, 1, 3] }
  };
  const N = 5;
  const around = i => { const r = Math.floor(i / N), c = i % N, out = []; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = c + dc; if (rr >= 0 && cc >= 0 && rr < N && cc < N) out.push(rr * N + cc); } return out; };

  /* Lessons. Text uses [k] for the name of patch k, shown in its own colour.
     A demo beat can outline rows (row), columns (col), patches (patch) or squares (cells),
     spotlight squares (lit), show see-through cats (ghost), and then tap squares:
     paw [...] leaves paw prints, cat places a cat. */
  const LESSONS = [
    {
      title: 'The rules',
      demo: {
        board: 'a', start: {},
        beats: [
          { text: 'This quilt has 5 rows, 5 columns and 5 colored patches. The goal is to give it 5 napping cats, following four rules.' },
          { text: 'Here are the 5 cats for this quilt. <b>Rule 1:</b> every row has exactly one cat. Row 2 has this one.', cat: [3, 6, 14, 17, 20], ol: [{ row: 1 }] },
          { text: '<b>Rule 2:</b> every column has exactly one cat. Here’s column 4.', ol: [{ col: 3 }] },
          { text: '<b>Rule 3:</b> every patch has exactly one cat. The [0] patch has this one.', ol: [{ patch: 0 }] },
          { text: '<b>Rule 4:</b> cats can’t touch, not even corner to corner. None of the outlined squares around this cat can have a cat.', ol: [{ cells: around(17) }] }
        ]
      },
      practice: {
        board: 'one', start: {}, task: 'cat', target: 7,
        text: 'The [1] patch is only one square, and every patch needs a cat, so its cat has to go there.<em>Double-tap that square fast to place a cat.</em>',
        ol: [{ patch: 1 }],
        wrongCat: 'No cat there. Look for the patch that’s only one square.',
        done: 'You placed your first cat! Remember: one tap leaves a paw print (your note that no cat goes there), and a fast double-tap places a cat.'
      }
    },
    {
      title: 'Paw its row, column and patch',
      demo: {
        board: 'a', start: { cats: [17] },
        beats: [
          { text: 'Every cat you place rules out lots of squares. Here’s a cat in the [3] patch.', ol: [{ cells: [17] }] },
          { text: 'Row 4 already has its cat, so the rest of row 4 gets paw prints.', ol: [{ row: 3 }], paw: [15, 16, 18, 19] },
          { text: 'Column 3 already has its cat too, so the rest of column 3 gets paws.', ol: [{ col: 2 }], paw: [2, 7, 12, 22] },
          { text: 'And the [3] patch has its cat, so no other [3] square can have one. Its other square is already pawed.', ol: [{ patch: 3 }] }
        ]
      },
      practice: {
        board: 's5', start: { cats: [12] }, task: 'paw',
        target: [2, 6, 7, 10, 11, 13, 14, 17, 22], extra: [8, 16, 18],
        extraMsg: 'True, that square touches the cat, so it’s out too. That’s the next lesson!',
        text: 'This cat is in row 3, column 3 and the [2] patch.<em>Tap every other square in its row, its column and its patch to paw them.</em>',
        ol: [{ row: 2 }, { col: 2 }, { patch: 2 }],
        wrong: 'That square isn’t in the cat’s row, column or patch.',
        done: 'Nice! Any square that shares a row, column or patch with a cat gets a paw.'
      }
    },
    {
      title: 'No touching',
      demo: {
        board: 'a', start: { cats: [17], paws: [15, 16, 18, 19, 2, 7, 12, 22] },
        beats: [
          { text: 'Cats can’t touch, not even corner to corner, so all 8 squares around a cat are out.', ol: [{ cells: around(17) }] },
          { text: 'Most of them are pawed already. The four corners still need paws.', ol: [{ cells: around(17) }], paw: [11, 13, 21, 23] },
          { text: 'Now every square this cat rules out has a paw. In the game, the Auto paws switch can do this part for you.' }
        ]
      },
      practice: {
        board: 's5', start: { cats: [12], paws: [2, 6, 7, 10, 11, 13, 14, 17, 22] }, task: 'paw',
        target: [8, 16, 18],
        text: 'This cat’s row, column and patch are already pawed.<em>Paw the squares that touch the cat and don’t have a paw yet.</em>',
        ol: [{ cells: around(12) }],
        wrong: 'That square doesn’t touch the cat, not even at a corner.',
        done: 'That’s it. A cat rules out its row, its column, its patch and the 8 squares around it.'
      }
    },
    {
      title: 'Last open square',
      demo: {
        board: 's1', start: { cats: [1], paws: [0, 2, 3, 4, 5, 6, 7, 11, 16, 21] },
        beats: [
          { text: 'Look at the [2] patch. The cat at the top rules out almost all of it.', ol: [{ patch: 2 }] },
          { text: 'Only one [2] square is still open. The [2] patch needs a cat, so it has to go right there.', ol: [{ patch: 2 }], cat: [10] },
          { text: 'This works for rows and columns too. Whenever one has just one open square left, its cat goes there.' }
        ]
      },
      practice: {
        board: 'one', start: { cats: [7], paws: 'hit' }, task: 'cat', target: 0,
        text: 'One patch has only one open square left.<em>Find it and double-tap it to place its cat.</em>',
        ol: [{ patch: 0 }],
        wrongCat: 'No cat there. Look for a patch with just one square that isn’t pawed.',
        done: 'Right! The [0] patch had one open square, so its cat had to go there.'
      }
    },
    {
      title: 'A patch stuck in one row',
      demo: {
        board: 'p9', start: {},
        beats: [
          { text: 'Every [0] square is in row 1.', ol: [{ row: 0 }, { patch: 0, inner: true }] },
          { text: 'So the [0] cat has to be somewhere in row 1. Row 1 only gets one cat, so the other squares in row 1 can’t have one.', ol: [{ row: 0 }, { patch: 0, inner: true }], paw: [3, 4] },
          { text: 'The same goes for columns. If a patch fits inside one column, the rest of that column gets paws.' }
        ]
      },
      practice: {
        board: 'p10', start: {}, task: 'paw', target: [0, 5],
        text: 'Every [3] square is in column 1.<em>Paw the squares that can’t have a cat because of that.</em>',
        ol: [{ col: 0 }, { patch: 3, inner: true }],
        wrong: 'That square isn’t in column 1. Look at where the [3] squares are.',
        done: 'Yes! The [3] cat takes column 1, so the other colors in column 1 are out.'
      }
    },
    {
      title: 'A row that’s all one color',
      demo: {
        board: 'l19', start: {},
        beats: [
          { text: 'Every square in row 5 is [4].', ol: [{ row: 4 }] },
          { text: 'Row 5 needs a cat, and whichever square it picks is [4]. So the [4] cat is in row 5, and no other [4] square can have one.', ol: [{ row: 4 }, { patch: 4, inner: true }], paw: [9, 14, 17, 18, 19] },
          { text: 'This is the first trick turned around: a row stuck in one patch instead of a patch stuck in one row.' }
        ]
      },
      practice: {
        board: 'l46', start: {}, task: 'paw', target: [3, 8, 13, 18],
        text: 'Every square in column 5 is [2].<em>Paw the [2] squares that can’t have a cat.</em>',
        ol: [{ col: 4 }, { patch: 2, inner: true }],
        wrong: 'That square isn’t [2]. Only [2] squares outside column 5 are ruled out here.',
        done: 'Nice. Column 5 uses up the [2] cat, so the rest of the [2] patch is out.'
      }
    },
    {
      title: 'Squares every option rules out',
      demo: {
        board: 'b23', start: {},
        beats: [
          { text: 'The [1] patch needs its cat somewhere in these four squares.', ol: [{ patch: 1 }] },
          { text: 'Look at the highlighted square. Two [1] squares share its row and the other two touch it.', ol: [{ patch: 1 }], lit: [2] },
          { text: 'So wherever the [1] cat ends up, it rules out that square. The square below the patch is the same: every [1] square reaches it.', ol: [{ patch: 1 }], paw: [2, 5] }
        ]
      },
      practice: {
        board: 'b12', start: {}, task: 'paw', target: [8, 17],
        text: 'The [2] patch needs its cat in one of its four squares.<em>Paw the squares that every [2] square touches or shares a row or column with.</em>',
        ol: [{ patch: 2 }],
        wrong: 'Not every [2] square reaches that one, so it could still have a cat.',
        done: 'Exactly. Wherever the [2] cat goes, it rules out both of those squares.'
      }
    },
    {
      title: 'Two patches, two rows',
      demo: {
        board: 'b12', start: { paws: [8, 17] },
        beats: [
          { text: 'Here’s the last board again. The [1] and [0] patches only have open squares in rows 1 and 2.', ol: [{ rows: [0, 1] }, { patch: 1, inner: true }, { patch: 0, inner: true }] },
          { text: 'Two patches need two cats, and rows 1 and 2 hold exactly two cats. Those cats use up both rows, so the [2] squares in rows 1 and 2 can’t have one.', ol: [{ rows: [0, 1] }], paw: [2, 7] },
          { text: 'It works with columns too, and with three patches in three rows on bigger boards.' }
        ]
      },
      practice: {
        board: 'g244', start: {}, task: 'paw', target: [10, 11, 15],
        text: 'The [1] and [4] patches only have squares in columns 1 and 2.<em>Paw the other squares in those two columns.</em>',
        ol: [{ cols: [0, 1] }],
        wrong: 'That square isn’t in column 1 or 2.',
        done: 'Got it! Those two patches fill columns 1 and 2, so nothing else there can have a cat.'
      }
    },
    {
      title: 'Solve a whole quilt',
      demo: null,
      practice: {
        board: 'fin', start: {}, task: 'solve',
        text: 'Last one: solve this whole quilt with everything you learned. Tap for a paw, double-tap fast for a cat.<em>Stuck? Press Show me.</em>',
        wrongCat: 'No cat there. In a real game that would cost a heart.',
        done: 'You solved it! You know every trick you need for Beginner and Easy. Harder levels use the same ideas, just more of them.'
      }
    }
  ];

  let ui = null, built = false, opts = {}, isOpen = false;
  let L = 0, phase = 'demo', beat = 0, runTok = 0, busy = false;
  let st = null, board = null, pad = null, lastTap = null, help = false, finished = false;
  const $ = id => document.getElementById(id);
  const sleep = ms => new Promise(r => setTimeout(r, ui && ui.reduceMotion ? Math.min(ms, 30) : ms));

  function boardOf(key) {
    const b = BOARDS[key];
    return { key, n: N, regions: [...b.reg].map(Number), solution: [...b.sol].map(Number), fab: b.fab };
  }
  const isSol = (p, i) => p.solution[Math.floor(i / N)] === i % N;
  function hitOf(p, i) {
    const r = Math.floor(i / N), c = i % N, out = [];
    for (let j = 0; j < N * N; j++) {
      if (j === i) continue;
      const rj = Math.floor(j / N), cj = j % N;
      if (rj === r || cj === c || p.regions[j] === p.regions[i] || (Math.abs(rj - r) < 2 && Math.abs(cj - c) < 2)) out.push(j);
    }
    return out;
  }
  function fill(text, p) {
    return text.replace(/\[(\d)\]/g, (_, k) => { const f = p.fab[+k]; return `<b class="tint f${f}">${ui.FABRIC_NAMES[f]}</b>`; });
  }

  function build() {
    if (built) return;
    built = true;
    const el = document.createElement('div');
    el.className = 'tut'; el.id = 'tut'; el.hidden = true;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'tutTitle');
    el.innerHTML = `<div class="app tutapp">
  <div class="top">
    <div class="tuthead">
      <div class="tutname"><span id="tutStep"></span><h2 id="tutTitle"></h2></div>
      <button class="btn tutskip" id="tutSkip" type="button">Skip</button>
    </div>
    <div class="tutdots" id="tutDots" role="group" aria-label="Lessons"></div>
    <div class="hintbar tutbar" id="tutBar" role="status" aria-live="polite"><span class="tuttag" id="tutTag"></span><p id="tutText"></p></div>
  </div>
  <div class="stage" id="tutStage">
    <div class="board" id="tutBoard" role="grid" aria-label="Tutorial board"></div>
    <svg class="hlayer" id="tutLayer" aria-hidden="true"></svg>
    <div class="tapdot" id="tutTap" aria-hidden="true"><i></i></div>
  </div>
  <div class="bot">
    <div class="status"><span class="msg" id="tutMsg"></span></div>
    <div class="tutacts">
      <button class="btn" id="tutAlt" type="button"></button>
      <button class="btn" id="tutHelp" type="button">Show me</button>
      <button class="apply" id="tutGo" type="button"></button>
    </div>
  </div>
</div>`;
    document.body.appendChild(el);
    board = $('tutBoard');
    $('tutDots').innerHTML = LESSONS.map((l, k) => `<button type="button" data-k="${k}" aria-label="Lesson ${k + 1}: ${l.title}"><i></i></button>`).join('');
    $('tutDots').addEventListener('click', e => { const b = e.target.closest('button'); if (b) loadLesson(+b.dataset.k); });
    $('tutSkip').onclick = close;
    $('tutGo').onclick = onGo;
    $('tutAlt').onclick = onAlt;
    $('tutHelp').onclick = showMe;
    // Pointer handlers sit on the stage so taps on the haptic pad (iPhone) still count.
    pad = ui.hapticPad(board, () => isOpen && phase === 'practice' && !finished);
    $('tutStage').addEventListener('pointerdown', onDown);
    $('tutStage').addEventListener('pointerup', onUp);
    $('tutStage').addEventListener('dblclick', e => e.preventDefault());
    board.addEventListener('click', e => { const c = e.target.closest('.cell'); if (c && e.detail === 0) tap(+c.dataset.i, false); });
    board.addEventListener('keydown', e => {
      const c = e.target.closest('.cell'); if (!c) return;
      const i = +c.dataset.i, r = Math.floor(i / N), k = i % N;
      const mv = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
      if (mv) { e.preventDefault(); board.children[Math.min(N - 1, Math.max(0, r + mv[0])) * N + Math.min(N - 1, Math.max(0, k + mv[1]))].focus(); }
      else if (e.key === 'c') { e.preventDefault(); tap(i, true); }
    });
    el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    new ResizeObserver(size).observe($('tutStage'));
  }

  /* ---------- drawing ---------- */
  function buildBoard(p) {
    board.style.gridTemplateColumns = board.style.gridTemplateRows = `repeat(${N},minmax(0,1fr))`;
    let html = '';
    for (let i = 0; i < N * N; i++) {
      const r = Math.floor(i / N), c = i % N, reg = p.regions[i], diff = j => p.regions[j] !== reg, sh = [];
      sh.push(c < N - 1 && diff(i + 1) ? 'inset -2px 0 0 var(--seam)' : (c < N - 1 ? 'inset -1px 0 0 var(--thin)' : ''));
      sh.push(r < N - 1 && diff(i + N) ? 'inset 0 -2px 0 var(--seam)' : (r < N - 1 ? 'inset 0 -1px 0 var(--thin)' : ''));
      if (c > 0 && diff(i - 1)) sh.push('inset 2px 0 0 var(--seam)');
      if (r > 0 && diff(i - N)) sh.push('inset 0 2px 0 var(--seam)');
      const corner = i === 0 ? ' ctl' : i === N - 1 ? ' ctr' : i === N * (N - 1) ? ' cbl' : i === N * N - 1 ? ' cbr' : '';
      html += `<button type="button" class="cell f${p.fab[reg]}${corner} enter" data-i="${i}" data-s="" role="gridcell" style="--d:${(r + c) * 28}ms;box-shadow:${sh.filter(Boolean).join(',') || 'none'}" aria-label="row ${r + 1}, column ${c + 1}, ${ui.FABRIC_NAMES[p.fab[reg]]} patch"></button>`;
    }
    board.innerHTML = html;
    setTimeout(() => [...board.children].forEach(el => el.classList.remove('enter')), 2 * N * 28 + 600);
    size();
  }
  function size() {
    if (!isOpen) return;
    const stg = $('tutStage'), s = Math.max(120, Math.floor(Math.min(stg.clientWidth, stg.clientHeight, 560) - 12));
    board.style.width = board.style.height = (Math.floor(s / N) * N + 12) + 'px';
    drawOutlines();
  }
  function render(anim) {
    const p = st.p;
    [...board.children].forEach((el, i) => {
      const want = st.cats.has(i) ? 'cat' : st.cross.has(i) ? 'x' : st.paws.has(i) ? 'paw' : '';
      const was = el.dataset.s;
      if (was === want) return;
      el.dataset.s = want;
      const ghosts = [...el.querySelectorAll('.ghost')];
      let html = want === 'cat' ? ui.catSvg(p.fab[p.regions[i]], anim ? 'pop' : '') : want === 'x' ? ui.crossSvg() : want === 'paw' ? ui.pawSvg(anim ? 'stamp' : '') : '';
      if (anim && was === 'paw' && !want) html += ui.pawSvg('leave');
      el.innerHTML = html;
      ghosts.forEach(g => el.appendChild(g));
      const lv = el.querySelector('.leave'); if (lv) setTimeout(() => lv.remove(), 260);
      el.setAttribute('aria-label', el.getAttribute('aria-label').replace(/(, (cat|paw print|wrong guess))?$/, want === 'cat' ? ', cat' : want === 'paw' ? ', paw print' : want === 'x' ? ', wrong guess' : ''));
    });
  }

  // Outlines and spotlight. ol items: {row}|{rows}|{col}|{cols}|{patch, inner}|{cells}
  let curOl = [];
  function olCells(o) {
    const p = st.p, line = (axis, l) => [...Array(N)].map((_, k) => axis === 0 ? l * N + k : k * N + l);
    if (o.row != null) return { cells: line(0, o.row), color: '#fff', labels: [{ axis: 0, l: o.row }] };
    if (o.rows) return { cells: o.rows.flatMap(l => line(0, l)), color: '#fff', labels: o.rows.map(l => ({ axis: 0, l })) };
    if (o.col != null) return { cells: line(1, o.col), color: '#fff', labels: [{ axis: 1, l: o.col }] };
    if (o.cols) return { cells: o.cols.flatMap(l => line(1, l)), color: '#fff', labels: o.cols.map(l => ({ axis: 1, l })) };
    if (o.patch != null) return { cells: p.regions.map((g, i) => g === o.patch ? i : -1).filter(i => i >= 0), color: ui.FAB[p.fab[o.patch]], inset: o.inner ? 8 : 3.5 };
    return { cells: o.cells, color: '#fff' };
  }
  function spotlight(ol, extraLit) {
    curOl = (ol || []).map(olCells);
    const lit = new Set(extraLit || []);
    curOl.forEach(o => o.cells.forEach(i => lit.add(i)));
    [...board.children].forEach((el, i) => el.classList.toggle('lit', lit.has(i)));
    board.classList.toggle('dim', lit.size > 0);
    drawOutlines(true);
  }
  function drawOutlines(fresh) {
    const svg = $('tutLayer');
    if (!curOl.length) { svg.innerHTML = ''; return; }
    const W = board.clientWidth, s = W / N;
    svg.style.left = (board.offsetLeft + board.clientLeft) + 'px';
    svg.style.top = (board.offsetTop + board.clientTop) + 'px';
    svg.setAttribute('width', W); svg.setAttribute('height', W); svg.setAttribute('viewBox', `0 0 ${W} ${W}`);
    let html = '';
    curOl.forEach((o, k) => {
      const d = ui.outlinePath(o.cells, N, s, o.inset);
      html += `<g class="${fresh ? 'ol' : ''}" style="animation-delay:${k * 120}ms"><path class="under" d="${d}"/><path class="ants" d="${d}" style="stroke:${o.color}"/>`;
      for (const lb of o.labels || []) {
        const x = lb.axis === 1 ? (lb.l + .5) * s : -3, y = lb.axis === 1 ? W + 3 : (lb.l + .5) * s;
        html += `<g class="lab"><rect x="${x - 11}" y="${y - 10}" width="22" height="20" rx="10"/><text x="${x}" y="${y + 1}">${lb.l + 1}</text></g>`;
      }
      html += '</g>';
    });
    svg.innerHTML = html;
  }
  function clearMarks() {
    [...board.children].forEach(el => { el.classList.remove('t-out', 't-cat', 'lit'); el.style.removeProperty('--ld'); el.querySelectorAll('.ghost').forEach(g => g.remove()); });
    board.classList.remove('dim');
    curOl = []; drawOutlines();
  }
  function ghostCat(i, dream) { board.children[i].insertAdjacentHTML('beforeend', ui.catSvg(st.p.fab[st.p.regions[i]], 'ghost' + (dream ? ' dream' : ''))); }
  function ghostPaw(i, k) { const el = board.children[i]; el.style.setProperty('--ld', 150 + k * 70 + 'ms'); el.classList.add('t-out'); el.insertAdjacentHTML('beforeend', ui.pawSvg('ghost')); }

  function setBanner(tag, html) {
    $('tutTag').textContent = tag; $('tutText').innerHTML = html;
    const b = $('tutBar'); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  }
  function say(text, warn) {
    const m = $('tutMsg');
    m.textContent = text; m.className = 'msg' + (warn ? ' warn' : '');
    m.style.animation = 'none'; void m.offsetWidth; m.style.animation = '';
  }
  function buttons(alt, go, helpOn) {
    $('tutAlt').hidden = !alt; if (alt) $('tutAlt').textContent = alt;
    $('tutGo').hidden = !go; if (go) $('tutGo').textContent = go;
    $('tutHelp').hidden = !helpOn;
  }

  /* ---------- the moving tap marker ---------- */
  function tapAt(i) {
    const t = $('tutTap'), el = board.children[i];
    const x = board.offsetLeft + el.offsetLeft + el.offsetWidth / 2 + board.clientLeft;
    const y = board.offsetTop + el.offsetTop + el.offsetHeight / 2 + board.clientTop;
    if (!t.classList.contains('on')) { t.style.transition = 'none'; t.style.transform = `translate(${x}px,${y + 30}px)`; void t.offsetWidth; t.style.transition = ''; }
    t.style.transform = `translate(${x}px,${y}px)`;
    t.classList.add('on');
  }
  async function press(tok, times) {
    const t = $('tutTap');
    for (let k = 0; k < times; k++) {
      if (tok !== runTok) return;
      t.classList.remove('press'); void t.offsetWidth; t.classList.add('press');
      await sleep(times > 1 ? 150 : 200);
    }
  }
  const hideTap = () => $('tutTap').classList.remove('on');

  /* ---------- lesson flow ---------- */
  function startState(p, start) {
    const s = { p, cats: new Set(start.cats || []), paws: new Set(), cross: new Set(), locked: new Set() };
    let paws = start.paws || [];
    if (paws === 'hit') paws = [...s.cats].flatMap(c => hitOf(p, c));
    paws.forEach(i => { s.paws.add(i); s.locked.add(i); });
    return s;
  }
  function loadLesson(k) {
    runTok++; hideTap();
    L = Math.max(0, Math.min(LESSONS.length - 1, k)); finished = false;
    const les = LESSONS[L];
    $('tutStep').textContent = `Lesson ${L + 1} of ${LESSONS.length}`;
    $('tutTitle').textContent = les.title;
    [...$('tutDots').children].forEach((b, j) => { b.classList.toggle('cur', j === L); b.classList.toggle('done', j < L); b.setAttribute('aria-current', j === L ? 'step' : 'false'); });
    if (les.demo) startDemo(); else startPractice();
  }
  function startDemo() {
    const d = LESSONS[L].demo;
    phase = 'demo'; beat = 0; if (pad) pad.sync();
    st = startState(boardOf(d.board), d.start);
    buildBoard(st.p); render(false); say('');
    playBeat();
  }
  function afterBeat(b) {
    (b.cat || []).forEach(i => { st.cats.add(i); st.paws.delete(i); });
    (b.paw || []).forEach(i => st.paws.add(i));
  }
  async function playBeat() {
    const d = LESSONS[L].demo, b = d.beats[beat], tok = ++runTok, last = beat === d.beats.length - 1;
    busy = true;
    clearMarks();
    setBanner(`Watch · ${beat + 1}/${d.beats.length}`, fill(b.text, st.p));
    buttons('Skip to my turn', last ? 'My turn' : 'Next', false);
    spotlight(b.ol, [...(b.lit || []), ...(b.paw || []), ...(b.cat || [])]);
    (b.ghost || []).forEach(i => ghostCat(i, false));
    await sleep(650);
    for (const i of b.cat || []) {
      if (tok !== runTok) return;
      tapAt(i); await sleep(480); await press(tok, 2); if (tok !== runTok) return;
      st.cats.add(i); st.paws.delete(i); render(true); ui.buzz('cat');
      await sleep(260);
    }
    for (const i of b.paw || []) {
      if (tok !== runTok) return;
      tapAt(i); await sleep(420); await press(tok, 1); if (tok !== runTok) return;
      st.paws.add(i); render(true); ui.buzz('paw');
      await sleep(120);
    }
    if (tok !== runTok) return;
    await sleep(250); hideTap(); busy = false;
  }
  function nextBeat() {
    const d = LESSONS[L].demo;
    const b = d.beats[beat];
    runTok++; hideTap(); afterBeat(b); render(false);
    if (beat < d.beats.length - 1) { beat++; playBeat(); } else startPractice();
  }
  function startPractice() {
    runTok++; hideTap();
    const pr = LESSONS[L].practice;
    phase = 'practice'; help = false; lastTap = null; if (pad) pad.sync();
    st = startState(boardOf(pr.board), pr.start);
    clearMarks(); buildBoard(st.p); render(false);
    setBanner('Your turn', fill(pr.text, st.p));
    buttons(LESSONS[L].demo ? 'Watch again' : '', '', true);
    say(pr.task === 'paw' ? `${pr.target.length} squares to paw.` : pr.task === 'cat' ? 'Double-tap fast to place a cat.' : '0 of 5 cats.');
  }
  function win() {
    const pr = LESSONS[L].practice, lastLesson = L === LESSONS.length - 1;
    finished = true; help = false; clearMarks(); if (pad) pad.sync();
    setBanner(lastLesson ? 'You’re ready' : 'Well done', fill(pr.done, st.p));
    buttons(LESSONS[L].demo ? 'Watch again' : 'Try again', lastLesson ? 'Start playing' : 'Next lesson', false);
    say('');
    ui.buzz('win');
    if (!ui.reduceMotion) [...board.children].forEach((el, i) => { if (st.cats.has(i)) { el.style.setProperty('--wd', (i % N) * 70 + 'ms'); } });
    board.classList.add('won');
    setTimeout(() => board.classList.remove('won'), 1300);
    if (lastLesson) ui.confetti();
    $('tutGo').focus({ preventScroll: true });
  }
  function onGo() {
    if (phase === 'demo') { nextBeat(); return; }
    if (finished) { if (L === LESSONS.length - 1) close(); else loadLesson(L + 1); }
  }
  function onAlt() {
    if (phase === 'demo') { runTok++; hideTap(); startPractice(); return; }
    if (LESSONS[L].demo) startDemo(); else startPractice();
  }

  /* ---------- the player's turn ---------- */
  let down = null;
  function onDown(e) {
    const onPad = e.target === pad.pad;
    if (!onPad && !board.contains(e.target)) return;
    const c = ui.cellAt(board, e.clientX, e.clientY);
    if (!c || phase !== 'practice' || finished || e.button > 0) return;
    if (!onPad) e.preventDefault(); // on the pad the tap must stay a normal tap so iOS buzzes
    down = { i: +c.dataset.i, id: e.pointerId };
  }
  function onUp(e) {
    if (!down || e.pointerId !== down.id) return;
    const c = ui.cellAt(board, e.clientX, e.clientY);
    const i = down.i; down = null;
    if (!c || +c.dataset.i !== i) return;
    const now = performance.now();
    if (lastTap && lastTap.i === i && now - lastTap.t < 320) { const lt = lastTap; lastTap = null; if (lt.undo) lt.undo(); tap(i, true); }
    else { const undo = tap(i, false); lastTap = { i, t: now, undo }; }
  }
  function shake(i) {
    const el = board.children[i];
    el.classList.remove('wrong'); void el.offsetWidth; el.classList.add('wrong');
  }
  function flashCross(i) {
    st.cross.add(i); render(true); shake(i); ui.buzz('wrong');
    setTimeout(() => { if (st.cross.delete(i)) render(true); }, 1100);
  }
  // Returns a function that takes the tap back, used when it turns out to be half of a double-tap.
  function tap(i, dbl) {
    if (phase !== 'practice' || finished) return null;
    const pr = LESSONS[L].practice, p = st.p;
    if (help) { help = false; clearMarks(); }
    if (st.cats.has(i)) { say('That square already has a cat.'); return null; }
    if (dbl) {
      if (pr.task === 'paw') { say('This one is about paws. Tap a square once to paw it.', true); return null; }
      if (pr.task === 'cat' ? i === pr.target : isSol(p, i)) {
        st.paws.delete(i); st.cats.add(i); st.locked.delete(i); render(true); ui.buzz('cat');
        if (pr.task === 'cat') { win(); return null; }
        const k = st.cats.size;
        if (k === N) { win(); return null; }
        say(`Nice! ${k} of ${N} cats.`);
        return null;
      }
      flashCross(i);
      say(pr.wrongCat, true);
      return null;
    }
    if (st.locked.has(i)) { say('That square was pawed already.'); return null; }
    if (pr.task === 'paw') {
      if (st.paws.has(i)) { st.paws.delete(i); render(true); say(left()); return () => { st.paws.add(i); render(false); }; }
      const ok = pr.target.includes(i), extra = (pr.extra || []).includes(i);
      if (!ok && !extra) {
        shake(i); ui.buzz('wrong');
        say(isSol(p, i) ? 'Careful, that square is where a cat ends up later, so it can’t be pawed.' : fill(pr.wrong, p).replace(/<[^>]+>/g, ''), true);
        return null;
      }
      st.paws.add(i); render(true); ui.buzz('paw');
      const done = pr.target.every(j => st.paws.has(j));
      if (done) { win(); return null; }
      say(extra ? pr.extraMsg : left());
      return () => { st.paws.delete(i); render(false); };
    }
    // Cat lessons and the final board: paws are free notes, like in the game.
    if (st.paws.has(i)) { st.paws.delete(i); render(true); ui.buzz('paw'); return () => { st.paws.add(i); render(false); }; }
    st.paws.add(i); render(true); ui.buzz('paw');
    if (pr.task === 'cat' && i === pr.target) say('Right square! One tap only leaves a paw. Double-tap fast to place a cat.');
    else if (pr.task === 'cat') say('That leaves a paw print. Double-tap fast to place a cat.');
    return () => { st.paws.delete(i); render(false); };
  }
  function left() {
    const pr = LESSONS[L].practice, k = pr.target.filter(j => !st.paws.has(j)).length;
    return k === 1 ? '1 more square to paw.' : `${k} more squares to paw.`;
  }

  const TRICKS = {
    single: 'The outlined row, column or patch has one open square left, so its cat goes there (lesson 4).',
    reveal: 'Here’s where the next cat goes.',
    attack: 'This cat rules out more squares. Paw its row, column, patch and the squares touching it (lessons 2 and 3).',
    patchInLine: 'A patch stuck in one row or column (lesson 5). Paw the highlighted squares.',
    lineInPatch: 'A row or column that’s all one color (lesson 6). Paw the highlighted squares.',
    block: 'The outlined squares must hold a cat, and every one of them rules out the highlighted squares (lesson 7). Paw them.',
    patchGroup: 'Two patches stuck in two rows or columns (lesson 8). Paw the highlighted squares.',
    lineGroup: 'Two rows or columns that only hold two patches. Paw the highlighted squares.',
    badPaw: 'There’s a paw on a square that needs a cat. Tap it to take the paw off.'
  };
  function showMe() {
    if (phase !== 'practice' || finished) return;
    const pr = LESSONS[L].practice;
    clearMarks(); help = true;
    if (pr.task === 'paw') {
      spotlight(pr.ol, pr.target);
      pr.target.filter(j => !st.paws.has(j)).forEach((j, k) => ghostPaw(j, k));
      say('Paw the squares with the white paws.');
    } else if (pr.task === 'cat') {
      spotlight(pr.ol, [pr.target]);
      ghostCat(pr.target, false); board.children[pr.target].classList.add('t-cat');
      say('The cat goes on the highlighted square. Double-tap it fast.');
    } else {
      const cells = [...Array(N * N)].map((_, i) => st.cats.has(i) ? 2 : st.paws.has(i) ? 1 : 0);
      const h = root.CatdokuEngine.hint(st.p, cells);
      if (!h) return;
      const ol = h.unit ? [h.unit.kind === 'region' ? { patch: h.unit.idx } : h.unit.kind === 'row' ? { row: h.unit.idx } : { col: h.unit.idx }]
        : h.lines ? [h.axis === 0 ? { rows: h.lines } : { cols: h.lines }]
        : h.line != null ? [h.axis === 0 ? { row: h.line } : { col: h.line }] : [];
      const out = (h.out || []).filter(j => !st.paws.has(j));
      spotlight(ol, [...(h.focus || []), ...out, ...(h.cell != null ? [h.cell] : [])]);
      out.forEach((j, k) => ghostPaw(j, k));
      if (h.type === 'single' || h.type === 'reveal') { ghostCat(h.cell, false); board.children[h.cell].classList.add('t-cat'); }
      if (h.type === 'badPaw') board.children[h.cell].classList.add('t-cat');
      say(TRICKS[h.type] || 'Look at the highlighted squares.');
    }
  }

  /* ---------- open / close ---------- */
  function open(o) {
    ui = root.CatdokuUI; opts = o || {};
    build();
    isOpen = true; if (pad) pad.sync();
    $('tut').hidden = false;
    $('tutSkip').textContent = opts.first ? 'Skip' : 'Close';
    $('tutSkip').setAttribute('aria-label', opts.first ? 'Skip the tutorial' : 'Close the tutorial');
    document.documentElement.classList.add('tutopen');
    loadLesson(opts.lesson || 0);
    requestAnimationFrame(size);
  }
  function close() {
    if (!isOpen) return;
    runTok++; isOpen = false; hideTap(); if (pad) pad.sync();
    $('tut').hidden = true;
    document.documentElement.classList.remove('tutopen');
    if (opts.onClose) opts.onClose();
  }

  const api = { open, close, isOpen: () => isOpen, LESSONS, BOARDS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CatdokuTutorial = api;
})(typeof self !== 'undefined' ? self : this);
