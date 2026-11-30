// Turns vector artwork into pixel art at any resolution.
//
// Artwork is drawn on a 100×100 canvas with a few shape primitives, painted in
// order (later shapes cover earlier ones; `null` as the colour erases). The
// same picture can then be sampled at 10×10 for an early level or 30×30 for a
// late one, so difficulty can grow without redrawing anything.

const RAD = Math.PI / 180;

function pointInPoly(pts, x, y) {
  let inside = false;
  for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
    const xi = pts[i], yi = pts[i + 1], xj = pts[j], yj = pts[j + 1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function bboxOf(pts) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < pts.length; i += 2) {
    x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]);
    y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]);
  }
  return [x0, y0, x1, y1];
}

export function starPoints(cx, cy, ro, ri, n = 5, rot = -90) {
  const pts = [];
  for (let k = 0; k < n * 2; k++) {
    const r = k % 2 ? ri : ro;
    const a = (rot + (k * 180) / n) * RAD;
    pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  return pts;
}

/** The drawing API handed to each artwork's draw(s) function. */
export function makePainter() {
  const shapes = [];
  let mirrorDepth = 0;
  const add = (color, bbox, test) => {
    shapes.push({ color, bbox, test });
    if (mirrorDepth) {
      shapes.push({ color, bbox: [100 - bbox[2], bbox[1], 100 - bbox[0], bbox[3]], test: (x, y) => test(100 - x, y) });
    }
  };
  const s = {
    shapes,
    circle(c, cx, cy, r) {
      add(c, [cx - r, cy - r, cx + r, cy + r], (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r);
      return s;
    },
    ellipse(c, cx, cy, rx, ry, rot = 0) {
      const co = Math.cos(-rot * RAD), si = Math.sin(-rot * RAD);
      const m = Math.max(rx, ry);
      add(c, [cx - m, cy - m, cx + m, cy + m], (x, y) => {
        const dx = x - cx, dy = y - cy;
        const u = dx * co - dy * si, v = dx * si + dy * co;
        return (u / rx) ** 2 + (v / ry) ** 2 <= 1;
      });
      return s;
    },
    rect(c, x0, y0, w, h, r = 0) {
      const cx = x0 + w / 2, cy = y0 + h / 2, hx = w / 2 - r, hy = h / 2 - r;
      add(c, [x0, y0, x0 + w, y0 + h], (x, y) => {
        const qx = Math.abs(x - cx) - hx, qy = Math.abs(y - cy) - hy;
        return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r <= 0;
      });
      return s;
    },
    poly(c, pts) {
      add(c, bboxOf(pts), (x, y) => pointInPoly(pts, x, y));
      return s;
    },
    line(c, x1, y1, x2, y2, width) {
      const r = width / 2, dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy || 1;
      add(c, [Math.min(x1, x2) - r, Math.min(y1, y2) - r, Math.max(x1, x2) + r, Math.max(y1, y2) + r], (x, y) => {
        const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / L2));
        return (x - x1 - t * dx) ** 2 + (y - y1 - t * dy) ** 2 <= r * r;
      });
      return s;
    },
    /** Polyline through [x,y,…] points with round joins. */
    path(c, pts, width) {
      for (let i = 0; i + 3 < pts.length; i += 2) s.line(c, pts[i], pts[i + 1], pts[i + 2], pts[i + 3], width);
      return s;
    },
    ring(c, cx, cy, ro, ri) {
      add(c, [cx - ro, cy - ro, cx + ro, cy + ro], (x, y) => {
        const d = (x - cx) ** 2 + (y - cy) ** 2;
        return d <= ro * ro && d >= ri * ri;
      });
      return s;
    },
    star(c, cx, cy, ro, ri, n = 5, rot = -90) {
      return s.poly(c, starPoints(cx, cy, ro, ri, n, rot));
    },
    /** Heart centred on (cx, cy); `size` is half its width. */
    heart(c, cx, cy, size) {
      add(c, [cx - size, cy - size, cx + size, cy + size * 1.05], (x, y) => {
        const u = ((x - cx) / size) * 1.14;
        const v = (-(y - cy) / size) * 1.14 + 0.1;
        const a = u * u + v * v - 1;
        return a * a * a - u * u * v * v * v <= 0;
      });
      return s;
    },
    /** Pie slice from angle a0 to a1 (degrees, clockwise from +x, y down). */
    sector(c, cx, cy, r, a0, a1, ri = 0) {
      add(c, [cx - r, cy - r, cx + r, cy + r], (x, y) => {
        const d2 = (x - cx) ** 2 + (y - cy) ** 2;
        if (d2 > r * r || d2 < ri * ri) return false;
        let a = Math.atan2(y - cy, x - cx) / RAD;
        a = (((a - a0) % 360) + 360) % 360;
        return a <= (((a1 - a0) % 360) + 360) % 360 || a1 - a0 >= 360;
      });
      return s;
    },
    /** Shapes drawn inside fn are also drawn mirrored left↔right. */
    mirror(fn) {
      mirrorDepth++;
      fn(s);
      mirrorDepth--;
      return s;
    },
    /** Arbitrary test function, for patterns. */
    fill(c, test, bbox = [0, 0, 100, 100]) {
      add(c, bbox, test);
      return s;
    },
  };
  return s;
}

/**
 * Rasterise `draw` at res×res, trimming empty rows/columns from the edges.
 * Returns { w, h, keys } where keys[y*w+x] is a colour key or null.
 */
export function rasterize(draw, res, { flip = false } = {}) {
  const painter = makePainter();
  draw(painter, res);
  const grid = new Array(res * res).fill(null);
  const k = 100 / res;
  for (const sh of painter.shapes) {
    let [x0, y0, x1, y1] = sh.bbox;
    if (flip) [x0, x1] = [100 - x1, 100 - x0];
    const cx0 = Math.max(0, Math.floor(x0 / k - 0.5)), cx1 = Math.min(res - 1, Math.ceil(x1 / k));
    const cy0 = Math.max(0, Math.floor(y0 / k - 0.5)), cy1 = Math.min(res - 1, Math.ceil(y1 / k));
    for (let cy = cy0; cy <= cy1; cy++) {
      const y = (cy + 0.5) * k;
      for (let cx = cx0; cx <= cx1; cx++) {
        let x = (cx + 0.5) * k;
        if (flip) x = 100 - x;
        if (sh.test(x, y)) grid[cy * res + cx] = sh.color;
      }
    }
  }
  return crop(grid, res, res);
}

export function crop(grid, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[y * w + x] == null) continue;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  }
  if (x1 < 0) return { w: 0, h: 0, keys: [] };
  const W = x1 - x0 + 1, H = y1 - y0 + 1;
  const keys = new Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) keys[y * W + x] = grid[(y + y0) * w + x + x0];
  return { w: W, h: H, keys };
}

/** Text preview for tests and authoring: one character per pixel. */
export function ascii({ w, keys }) {
  let out = '';
  for (let i = 0; i < keys.length; i++) {
    out += keys[i] ?? '.';
    if ((i + 1) % w === 0) out += '\n';
  }
  return out;
}
