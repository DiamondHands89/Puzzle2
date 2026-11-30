// Level N → a picture, lanes of chisels and a slot count, the same for every
// player. Every level is proven clearable by simulation before it's played.
//
//  1. Rasterise the level's picture (art.js / patterns.js) at its resolution.
//  2. Work out each pixel's depth: how many pixels must go before it touches
//     the outside (0-1 BFS: empty cells are free, pixels cost 1).
//  3. Cut each colour's pixels, shallowest first, into chisels of a few to a
//     few dozen pixels.
//  4. Put the chisels in peel order (with a little level-dependent jitter)
//     and deal them out into lanes, keeping that order within each lane. The
//     peel order is then always playable: its next chisel is at the front of
//     a lane.
//  5. Simulate the planned order to find the fewest slots that clear the
//     level, then open as many slots as a careless player needs to clear it
//     about as often as difficulty.js `target` asks.

import { rasterize } from './raster.js';
import { ART } from './art.js';
import { PATTERNS } from './patterns.js';
import { KEYS } from './palette.js';
import { levelConfig, pieceFor, MAX_LEVEL_SLOTS } from './difficulty.js';
import { mulberry32, hashSeed } from './rng.js';

const CASUAL_RUNS = 16;
import { Sim } from './sim.js';
import { runOrder, runCasual } from './solver.js';

const artCache = new Map();

/** The picture for `level`: { name, w, h, keys } (keys: colour key or null). */
export function pictureFor(level, res = levelConfig(level).res) {
  const key = `${level}:${res}`;
  if (artCache.has(key)) return artCache.get(key);
  const piece = pieceFor(level);
  let draw, name;
  if (piece.kind === 'art') {
    draw = ART[piece.id].draw;
    name = ART[piece.id].name;
  } else {
    draw = PATTERNS[piece.id](mulberry32(hashSeed('art', level)), piece.palette, res);
    name = piece.name;
  }
  const pic = { ...rasterize(draw, res, { flip: piece.flip }), name, kind: piece.kind };
  if (artCache.size > 64) artCache.delete(artCache.keys().next().value);
  artCache.set(key, pic);
  return pic;
}

/** Depth of every pixel (0 for empty cells), row-major w×h. */
export function peelDepth(w, h, cells) {
  const pw = w + 2, n = pw * (h + 2);
  const filled = (p) => {
    const x = (p % pw) - 1, y = ((p / pw) | 0) - 1;
    return x >= 0 && y >= 0 && x < w && y < h && cells[y * w + x] >= 0;
  };
  const dist = new Int32Array(n).fill(1 << 30);
  const deque = new Int32Array(n * 4);
  let head = n * 2, tail = n * 2;
  for (let p = 0; p < n; p++) {
    const x = p % pw, y = (p / pw) | 0;
    if (x === 0 || y === 0 || x === pw - 1 || y === h + 1) { dist[p] = 0; deque[tail++] = p; }
  }
  while (head < tail) {
    const p = deque[head++];
    for (const q of [p - 1, p + 1, p - pw, p + pw]) {
      if (q < 0 || q >= n) continue;
      const cost = filled(q) ? 1 : 0;
      const d = dist[p] + cost;
      if (d < dist[q]) {
        dist[q] = d;
        if (cost) deque[tail++] = q;
        else deque[--head] = q;
      }
    }
  }
  const out = new Uint16Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (cells[y * w + x] >= 0) out[y * w + x] = dist[(y + 1) * pw + x + 1];
  return out;
}

function makeChisels(w, h, cells, depth, colors, { cmin, cmax, split }, rnd) {
  const byColor = Array.from({ length: colors }, () => []);
  for (let i = 0; i < w * h; i++) if (cells[i] >= 0) byColor[cells[i]].push(i);
  const chisels = [];
  byColor.forEach((pix, color) => {
    pix.sort((a, b) => depth[a] - depth[b] || a - b);
    let i = 0;
    while (i < pix.length) {
      const size = cmin + Math.floor(rnd() * (cmax - cmin + 1));
      let j = i + 1;
      while (j < pix.length && j - i < size && (!split || depth[pix[j]] === depth[pix[i]])) j++;
      // Fold a tiny leftover into this chisel rather than leaving a crumb.
      if (!split && pix.length - j < Math.ceil(cmin / 2)) j = pix.length;
      chisels.push({ color, count: j - i, start: depth[pix[i]], end: depth[pix[j - 1]] });
      i = j;
    }
  });
  return chisels;
}

function dealLanes(ordered, laneCount, rnd) {
  const lanes = Array.from({ length: laneCount }, () => []);
  for (const ch of ordered) {
    const shortest = Math.min(...lanes.map((l) => l.length));
    const open = lanes.map((l, k) => k).filter((k) => lanes[k].length <= shortest + 1);
    lanes[open[Math.floor(rnd() * open.length)]].push(ch);
  }
  return lanes;
}

function fewestSlots(data, play, from = 1) {
  for (let s = from; s <= MAX_LEVEL_SLOTS; s++) if (play(new Sim({ ...data, slots: s }))) return s;
  return null;
}

/**
 * Everything needed to play `level`:
 * { level, name, kind, w, h, cells, depth, keys (palette per colour index),
 *   lanes: [[{color,count}]], slots, order (chisel ids in plan order),
 *   minSlots, casualRate, config }
 */
export function buildLevel(level) {
  const cfg = levelConfig(level);
  const pic = pictureFor(level, cfg.res);
  const { w, h } = pic;
  const keys = KEYS.filter((k) => pic.keys.includes(k));
  const cells = new Int8Array(w * h);
  for (let i = 0; i < w * h; i++) cells[i] = pic.keys[i] == null ? -1 : keys.indexOf(pic.keys[i]);
  const depth = peelDepth(w, h, cells);

  for (let attempt = 0; attempt < 6; attempt++) {
    const rnd = mulberry32(hashSeed('level', level, attempt));
    const shrink = Math.pow(0.8, attempt);
    const last = attempt === 5;
    const params = {
      cmin: Math.max(2, Math.round(cfg.cmin * shrink)),
      cmax: Math.max(3, Math.round(cfg.cmax * shrink)),
      split: last,
    };
    const chisels = makeChisels(w, h, cells, depth, keys.length, params, rnd);
    const jitter = last ? 0 : cfg.jitter * shrink;
    for (const ch of chisels) ch.key = ch.start + jitter * rnd() + ch.end * 0.001;
    const ordered = chisels.slice().sort((a, b) => a.key - b.key);
    const lanes = dealLanes(ordered, cfg.lanes, rnd);
    // Chisel ids are assigned lane by lane (see Sim); map the plan onto them.
    let id = 0;
    for (const lane of lanes) for (const ch of lane) ch.id = id++;
    const order = ordered.map((ch) => ch.id);
    const data = { w, h, cells, depth, lanes: lanes.map((l) => l.map(({ color, count }) => ({ color, count }))) };

    const minSlots = fewestSlots(data, (sim) => runOrder(sim, order));
    if (minSlots == null) continue;
    // More slots isn't automatically safer for the plan (chisels start in a
    // different order), so every candidate is re-proven.
    let slots = minSlots, rate = 0;
    for (let s = Math.max(cfg.minSlots, minSlots); s <= MAX_LEVEL_SLOTS; s++) {
      if (s !== minSlots && !runOrder(new Sim({ ...data, slots: s }), order)) continue;
      let wins = 0;
      for (let k = 0; k < CASUAL_RUNS; k++) {
        if (runCasual(new Sim({ ...data, slots: s }), mulberry32(hashSeed('casual', level, k)), { focus: 0.5, patience: 0.1 })) wins++;
      }
      slots = s;
      rate = wins / CASUAL_RUNS;
      if (rate >= cfg.target) break;
    }
    return {
      level, name: pic.name, kind: pic.kind, w, h, cells, depth, keys,
      lanes: data.lanes, slots, order, minSlots, casualRate: rate, config: cfg, attempt,
    };
  }
  throw new Error(`level ${level}: no clearable layout`);
}
