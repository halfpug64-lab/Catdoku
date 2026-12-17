// Run with node --test tests/ultra-ultra.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../engine.js');

test('Ultra Ultra Hard has one solution and needs advanced group logic', () => {
  // Sweep the 48 starting quilts with varied orientations and seam changes.
  for (let k = 0; k < 48; k++) {
    const seed = 1 + k * 1000001;
    const p = engine.generate('ultraUltra', seed);
    const { n, regions, solution } = p;
    assert.equal(n, 12);
    assert.equal(regions.length, 144);
    assert.deepEqual(engine.solve(n, regions, 2), [solution], 'seed ' + seed);
    assert.equal(engine.logic(n, regions, 2).solved, false);
    assert.equal(engine.logic(n, regions, 3).solved, true);
    for (let g = 0; g < n; g++) {
      const patch = regions.map((v, i) => v === g ? i : -1).filter(i => i >= 0);
      assert.ok(patch.length >= 2);
      const seen = new Set([patch[0]]);
      for (const i of seen) {
        for (const j of patch) {
          const distance = Math.abs(i % n - j % n) + Math.abs(Math.floor(i / n) - Math.floor(j / n));
          if (distance === 1) seen.add(j);
        }
      }
      assert.equal(seen.size, patch.length, 'disconnected patch on seed ' + seed);
    }
  }
});

test('hints finish a 12×12 board without reveals or incorrect paws', () => {
  const p = engine.generate('ultraUltra', 4521);
  const cells = new Array(p.n * p.n).fill(0);
  const cats = p.solution.map((col, row) => row * p.n + col);
  for (let k = 0; k < cells.length && !cats.every(i => cells[i] === 2); k++) {
    const hint = engine.hint(p, cells);
    if (hint.type === 'single') {
      assert.ok(cats.includes(hint.cell));
      cells[hint.cell] = 2;
    } else {
      assert.ok(hint.out.length > 0, hint.type);
      for (const i of hint.out) {
        assert.ok(!cats.includes(i));
        cells[i] = 1;
      }
    }
  }
  assert.ok(cats.every(i => cells[i] === 2));
});
