// Generated artwork: endless variety between the hand-made pictures.
// Each maker takes a seeded rnd() and a list of colour keys, and returns a
// draw(s, res) function for raster.js.

import { shuffle } from './rng.js';

const TAU = Math.PI * 2;
const pick = (arr, rnd) => arr[Math.floor(rnd() * arr.length)];

/** Concentric bands of petals, rings and stars: the boss pieces. */
export function mandala(rnd, palette) {
  const cols = shuffle(palette.slice(), rnd);
  const c = (k) => cols[k % cols.length];
  const n = pick([6, 8, 10, 12], rnd);
  const n2 = pick([5, 6, 8], rnd);
  const twist = rnd() < 0.5 ? 0 : 180 / n;
  return (s) => {
    // Outer petals.
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU;
      s.ellipse(c(0), 50 + Math.cos(a) * 38, 50 + Math.sin(a) * 38, 11, 7, (a * 180) / Math.PI);
      s.ellipse(c(1), 50 + Math.cos(a) * 39, 50 + Math.sin(a) * 39, 5, 3, (a * 180) / Math.PI);
    }
    // Dots between petals.
    for (let k = 0; k < n; k++) {
      const a = ((k + 0.5) / n) * TAU;
      s.circle(c(2), 50 + Math.cos(a) * 41, 50 + Math.sin(a) * 41, 4);
    }
    s.circle(c(3), 50, 50, 33);
    s.ring(c(4), 50, 50, 33, 28);
    // Inner petals.
    for (let k = 0; k < n2 * 2; k++) {
      const a = (k / (n2 * 2)) * TAU + (twist * Math.PI) / 180;
      s.ellipse(c(k % 2 ? 5 : 0), 50 + Math.cos(a) * 19, 50 + Math.sin(a) * 19, 9, 5, (a * 180) / Math.PI);
    }
    s.star(c(1), 50, 50, 15, 8, n2, -90 + twist);
    s.circle(c(2), 50, 50, 7);
    s.circle(c(4), 50, 50, 3.5);
  };
}

/** Arcs of colour over two clouds. */
export function rainbow(rnd, palette) {
  const bands = ['R', 'O', 'Y', 'G', 'S', 'B', 'P'];
  const skip = Math.floor(rnd() * 3);
  const use = bands.slice(skip, skip + 4 + Math.floor(rnd() * 3));
  const width = 30 / use.length;
  return (s) => {
    use.forEach((c, k) => s.sector(c, 50, 70, 46 - k * width, 180, 360, 46 - (k + 1) * width));
    for (const [x, d] of [[16, 1], [84, -1]]) {
      s.circle('W', x, 70, 11);
      s.circle('W', x + d * 12, 72, 9);
      s.circle('W', x - d * 9, 74, 8);
      s.rect('W', x - 18, 72, 36, 9, 4);
    }
  };
}

/** A patchwork square, mirrored both ways like a real quilt block. */
export function quilt(rnd, palette, res = 16) {
  const cols = shuffle(palette.slice(), rnd).slice(0, 3 + Math.floor(rnd() * 2));
  const blocks = res < 14 ? 2 : res < 22 ? 4 : 6; // per side (even)
  const half = blocks / 2;
  const motif = [];
  for (let by = 0; by < half; by++) {
    for (let bx = 0; bx < half; bx++) {
      motif.push({
        kind: pick(['tri', 'diamond', 'square', 'circle', 'tri'], rnd),
        bg: pick(cols, rnd),
        fg: pick(cols, rnd),
        flip: rnd() < 0.5,
      });
    }
  }
  for (const m of motif) if (m.fg === m.bg) m.fg = cols[(cols.indexOf(m.bg) + 1) % cols.length];
  const size = 100 / blocks;
  return (s) => {
    // Paint each colour as its own layer.
    for (const c of cols) {
      s.fill(c, (x, y) => {
        let bx = Math.floor(x / size), by = Math.floor(y / size);
        let u = (x - bx * size) / size, v = (y - by * size) / size;
        if (bx >= half) { bx = blocks - 1 - bx; u = 1 - u; }
        if (by >= half) { by = blocks - 1 - by; v = 1 - v; }
        const m = motif[Math.min(motif.length - 1, by * half + bx)];
        let fg;
        switch (m.kind) {
          case 'tri': fg = m.flip ? u + v < 1 : u > v; break;
          case 'diamond': fg = Math.abs(u - 0.5) + Math.abs(v - 0.5) < 0.42; break;
          case 'square': fg = Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) < 0.28; break;
          default: fg = (u - 0.5) ** 2 + (v - 0.5) ** 2 < 0.13;
        }
        return (fg ? m.fg : m.bg) === c;
      }, [0, 0, 99.99, 99.99]);
    }
  };
}

/** A round stained-glass window: mirrored Voronoi panes with ink leading. */
export function stainedGlass(rnd, palette, res = 16) {
  const cols = palette.filter((c) => c !== 'D');
  const seeds = [];
  const count = 4 + Math.floor(rnd() * 3);
  for (let k = 0; k < count; k++) {
    const x = 50 + rnd() * 46, y = 6 + rnd() * 88;
    seeds.push({ x, y, c: pick(cols, rnd) });
    seeds.push({ x: 100 - x, y, c: seeds[seeds.length - 1].c });
  }
  seeds.push({ x: 50, y: 50, c: pick(cols, rnd) });
  const lead = Math.max(2.4, 100 / res) * 0.55;
  const nearest = (x, y) => {
    let a = Infinity, b = Infinity, ia = 0;
    for (let i = 0; i < seeds.length; i++) {
      const d = Math.hypot(x - seeds[i].x, y - seeds[i].y);
      if (d < a) { b = a; a = d; ia = i; } else if (d < b) b = d;
    }
    return { ia, edge: b - a < lead };
  };
  return (s) => {
    s.circle('D', 50, 50, 48);
    for (const c of new Set(seeds.map((q) => q.c))) {
      s.fill(c, (x, y) => {
        if (Math.hypot(x - 50, y - 50) > 48 - lead * 1.4) return false;
        const { ia, edge } = nearest(x, y);
        return !edge && seeds[ia].c === c;
      });
    }
  };
}

/** Rolling hills, mountains and a sun, framed as a little painting. */
export function landscape(rnd, palette) {
  const sky = pick(['S', 'S', 'P', 'O'], rnd);
  const sun = sky === 'O' ? 'Y' : pick(['Y', 'W'], rnd);
  const hill1 = pick(['G', 'L'], rnd);
  const hill2 = hill1 === 'G' ? 'L' : 'G';
  const peaks = 2 + Math.floor(rnd() * 2);
  const ph = Array.from({ length: peaks }, () => 30 + rnd() * 16);
  const phase = rnd() * TAU;
  const sunX = 22 + rnd() * 56, cloudX = 70 - rnd() * 40, cloudY = 12 + rnd() * 6;
  return (s) => {
    s.rect(sky, 0, 0, 100, 100);
    s.circle(sun, sunX, 22, 11);
    for (let k = 0; k < peaks; k++) {
      const cx = ((k + 0.5) / peaks) * 100, top = ph[k];
      s.poly('E', [cx - 40, 72, cx, top, cx + 40, 72]);
      s.poly('W', [cx - 9, top + 9, cx, top, cx + 9, top + 9, cx + 4, top + 12, cx, top + 9, cx - 4, top + 12]);
    }
    s.fill(hill2, (x, y) => y > 62 + 6 * Math.sin(x * 0.07 + phase));
    s.fill(hill1, (x, y) => y > 76 + 5 * Math.sin(x * 0.09 + phase + 2));
    s.fill('B', (x, y) => y > 90 && x > 30 && x < 80);
    s.ellipse('W', cloudX, cloudY, 10, 3.5);
  };
}

export const PATTERNS = { rainbow, quilt, stainedGlass, landscape, mandala };
