import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/core/sim.js';
import { buildLevel, peelDepth, pictureFor } from '../src/core/generator.js';
import { runOrder, findHint, runCasual } from '../src/core/solver.js';
import { levelConfig, pieceFor, collectionFor, shelfSize, starsFor, coinsFor } from '../src/core/difficulty.js';
import { ART, COLLECTIONS } from '../src/core/art.js';
import { COLORS } from '../src/core/palette.js';
import { mulberry32 } from '../src/core/rng.js';

// A 5×5 ring of colour 0 around a centre pixel of colour 1, with an empty
// pocket between them: the centre is sealed in until the ring is broken.
//   0 0 0 0 0
//   0 . . . 0
//   0 . 1 . 0
//   0 . . . 0
//   0 0 0 0 0
function ringLevel(lanes, slots = 2) {
  const w = 5, h = 5, cells = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const edge = x === 0 || y === 0 || x === 4 || y === 4;
    cells.push(edge ? 0 : x === 2 && y === 2 ? 1 : -1);
  }
  return new Sim({ w, h, cells, depth: peelDepth(w, h, cells), lanes, slots });
}

test('only pixels touching the outside are exposed', () => {
  const sim = ringLevel([[{ color: 0, count: 16 }], [{ color: 1, count: 1 }]]);
  assert.equal(sim.exp[0].length, 16);
  assert.equal(sim.exp[1].length, 0, 'centre sits in a sealed pocket');
});

test('breaking the ring opens the pocket', () => {
  const sim = ringLevel([[{ color: 0, count: 16 }], [{ color: 1, count: 1 }]]);
  sim.deploy(1); // the centre's chisel: nothing to reach yet
  assert.equal(sim.working, false);
  sim.deploy(0);
  let ticks = 0;
  while (!sim.exp[1].length) {
    const ev = sim.tick();
    assert.equal(ev.length, 1);
    assert.equal(ev[0].color, 0);
    assert.ok(++ticks <= 3, 'a corner or two, then an edge pixel opens the pocket');
  }
  const ev2 = sim.tick();
  assert.equal(ev2.length, 2, 'both chisels work now');
  assert.ok(ev2.some((e) => e.color === 1 && e.done));
});

test('stuck when every slot is full and nothing can reach its colour', () => {
  const sim = ringLevel([[{ color: 1, count: 1 }], [{ color: 0, count: 16 }]], 1);
  sim.deploy(0);
  assert.equal(sim.stuck, true);
  assert.equal(sim.addSlot(), true);
  assert.equal(sim.stuck, false);
  sim.deploy(1);
  while (!sim.solved) assert.ok(sim.tick().length > 0);
  assert.equal(sim.remaining, 0);
});

test('a chisel frees its slot when its count runs out', () => {
  const sim = ringLevel([[{ color: 0, count: 3 }, { color: 0, count: 13 }], [{ color: 1, count: 1 }]], 1);
  sim.deploy(0);
  sim.tick(); sim.tick();
  assert.equal(sim.freeSlot(), -1);
  const ev = sim.tick();
  assert.equal(ev[0].done, true);
  assert.equal(sim.freeSlot(), 0);
});

test('peel depth counts pixels between a pixel and the outside', () => {
  const cells = [0, 0, 0, 0, 1, 0, 0, 0, 0];
  const d = peelDepth(3, 3, cells);
  assert.deepEqual([...d], [1, 1, 1, 1, 2, 1, 1, 1, 1]);
});

test('every artwork uses only palette colours and fits on screen', () => {
  for (const [id, art] of Object.entries(ART)) {
    for (const res of [12, 20, 30]) {
      const pic = pictureFor(1, res); // warm the cache path too
      assert.ok(pic.w > 0);
    }
    const painter = [];
    art.draw(new Proxy({}, { get: (_, k) => (c) => { painter.push(c); return null; } }));
    for (const c of painter) if (c != null && typeof c === 'string') assert.ok(COLORS[c], `${id} uses unknown colour ${c}`);
  }
  for (const col of COLLECTIONS) for (const id of col.art) assert.ok(ART[id], `missing art ${id}`);
});

test('levels are deterministic', () => {
  for (const L of [1, 7, 10, 55, 333]) {
    const a = buildLevel(L), b = buildLevel(L);
    assert.deepEqual([...a.cells], [...b.cells]);
    assert.deepEqual(a.lanes, b.lanes);
    assert.equal(a.slots, b.slots);
  }
});

test('every level can be cleared with its open slots (1–300 and a late sample)', () => {
  const levels = [];
  for (let L = 1; L <= 300; L++) levels.push(L);
  for (let L = 301; L <= 6000; L += 97) levels.push(L);
  for (const L of levels) {
    const lv = buildLevel(L);
    const total = lv.cells.reduce((n, c) => n + (c >= 0), 0);
    const chiseled = lv.lanes.flat().reduce((n, c) => n + c.count, 0);
    assert.equal(chiseled, total, `level ${L}: chisels cover every pixel exactly`);
    assert.ok(lv.slots >= 2 && lv.slots <= 7, `level ${L}: ${lv.slots} slots`);
    assert.ok(shelfSize(lv.slots) > lv.slots, 'shelf always shows a locked socket');
    assert.ok(runOrder(new Sim(lv), lv.order), `level ${L} is clearable`);
  }
});

test('the hint always keeps a clear possible', () => {
  for (const L of [1, 10, 24, 40, 77, 150]) {
    const lv = buildLevel(L);
    // Play a few careless moves first, then follow hints to the end.
    const sim = new Sim(lv);
    const rnd = mulberry32(L);
    for (let k = 0; k < 2 && sim.freeSlot() >= 0; k++) {
      const lanes = sim.lanes.map((_, l) => l).filter((l) => sim.front(l) >= 0);
      sim.deploy(lanes[Math.floor(rnd() * lanes.length)]);
    }
    let guard = 0;
    while (!sim.solved && guard++ < 5000) {
      const h = findHint(sim, lv.order);
      if (h.type === 'none') { sim.addSlot(); continue; }
      if (h.type === 'lane') sim.deploy(h.lane);
      if (sim.stuck) { sim.addSlot(); continue; }
      sim.tick();
    }
    assert.ok(sim.solved, `level ${L} solved by following hints`);
  }
});

test('collections, pieces and rewards', () => {
  assert.equal(pieceFor(1).id, 'heart');
  assert.equal(pieceFor(10).kind, 'boss');
  assert.equal(collectionFor(61).title, 'Sweet Treats II');
  assert.equal(pieceFor(61).flip, true);
  assert.ok(levelConfig(500).res > levelConfig(5).res);
  assert.equal(starsFor(0), 3);
  assert.equal(starsFor(1), 2);
  assert.equal(starsFor(4), 1);
  assert.ok(coinsFor(10, 3) > coinsFor(9, 3));
  assert.equal(coinsFor(5, 0), 0);
});

test('casual player sometimes needs the rescue on later levels', () => {
  let fails = 0, runs = 0;
  for (let L = 16; L <= 120; L += 4) {
    const lv = buildLevel(L);
    for (let k = 0; k < 6; k++, runs++) if (!runCasual(new Sim(lv), mulberry32(L * 31 + k), { focus: 0.5, patience: 0.1 })) fails++;
  }
  assert.ok(fails > 0 && fails < runs * 0.6, `${fails}/${runs} careless runs failed`);
});
