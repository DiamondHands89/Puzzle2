// Level N → a picture, lanes of chisels and a slot count, the same for every
// player. Every level is proven clearable by simulation before it's played.
//
//  1. Rasterise the level's picture (art.js / patterns.js) at its resolution.
//  2. Work out each pixel's depth: how many pixels stand below it in its
//     column (chisels fire straight up from the slots under the picture).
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
/** Fewest pixels a picture may have: narrow art is drawn bigger to reach it. */
export const MIN_PIXELS = 240;

export function pictureFor(level, res = levelConfig(level).res) {
  let pic = paint(level, res);
  for (let r = res + 2; r <= res + 16 && pic.keys.reduce((n, k) => n + (k != null), 0) < MIN_PIXELS; r += 2) pic = paint(level, r);
  return pic;
}

function paint(level, res) {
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

/**
 * Depth of every pixel (0 for empty cells), row-major w×h: how many pixels
 * stand in its column from the bottom edge up to and including itself. The
 * chisels fire straight up, so a pixel can only be reached once every pixel
 * below it is gone.
 */
export function peelDepth(w, h, cells) {
  const out = new Uint16Array(w * h);
  for (let x = 0; x < w; x++) {
    let d = 0;
    for (let y = h - 1; y >= 0; y--) if (cells[y * w + x] >= 0) out[y * w + x] = ++d;
  }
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

  const ATTEMPTS = 10;
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const rnd = mulberry32(hashSeed('level', level, attempt));
    const shrink = Math.pow(0.85, attempt);
    const last = attempt === ATTEMPTS - 1;
    const params = {
      cmin: Math.max(2, Math.round(cfg.cmin * shrink)),
      cmax: Math.max(3, Math.round(cfg.cmax * shrink)),
      split: last,
    };
    const chisels = makeChisels(w, h, cells, depth, keys.length, params, rnd);
    const jitter = last || attempt >= 3 ? 0 : cfg.jitter * shrink;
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
