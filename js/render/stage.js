// Canvas renderer for the game screen: the framed picture, the slot shelf
// and the chisel lanes, plus every animation that ties them together (chips
// flying from the picture into their chisel, chisels sliding into slots,
// sparkles, the stuck shake and the final repaint).
//
// It reads game state straight from the Sim each frame and only keeps what
// the Sim doesn't know: positions, timers and particles.

import { COLORS } from '../core/palette.js';
import { shelfSize } from '../core/difficulty.js';

const TAU = Math.PI * 2;
const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const FONT = 'ui-rounded, "SF Pro Rounded", "Nunito", "Segoe UI", system-ui, -apple-system, Roboto, sans-serif';

export function hexToRgba(hex, a) {
  const v = parseInt(hex.slice(1), 16);
  return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a})`;
}

function shade(hex, amt) {
  const v = parseInt(hex.slice(1), 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)));
  return `rgb(${f((v >> 16) & 255)},${f((v >> 8) & 255)},${f(v & 255)})`;
}

function roundRect(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Small glyphs for the colour-blind "symbols" setting, drawn in a unit box. */
function drawSymbol(ctx, kind, cx, cy, r) {
  ctx.beginPath();
  switch (kind) {
    case 'circle': ctx.arc(cx, cy, r * 0.62, 0, TAU); ctx.fill(); return;
    case 'triangle': ctx.moveTo(cx, cy - r * 0.7); ctx.lineTo(cx + r * 0.7, cy + r * 0.55); ctx.lineTo(cx - r * 0.7, cy + r * 0.55); ctx.fill(); return;
    case 'star':
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.36 : r * 0.8;
        ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      ctx.fill(); return;
    case 'plus': ctx.rect(cx - r * 0.2, cy - r * 0.7, r * 0.4, r * 1.4); ctx.rect(cx - r * 0.7, cy - r * 0.2, r * 1.4, r * 0.4); ctx.fill(); return;
    case 'diamond': ctx.moveTo(cx, cy - r * 0.75); ctx.lineTo(cx + r * 0.6, cy); ctx.lineTo(cx, cy + r * 0.75); ctx.lineTo(cx - r * 0.6, cy); ctx.fill(); return;
    case 'ring': ctx.lineWidth = r * 0.28; ctx.arc(cx, cy, r * 0.5, 0, TAU); ctx.stroke(); return;
    case 'drop': ctx.moveTo(cx, cy - r * 0.75); ctx.quadraticCurveTo(cx + r * 0.65, cy + r * 0.05, cx, cy + r * 0.62); ctx.quadraticCurveTo(cx - r * 0.65, cy + r * 0.05, cx, cy - r * 0.75); ctx.fill(); return;
    case 'square': ctx.rect(cx - r * 0.5, cy - r * 0.5, r, r); ctx.fill(); return;
    case 'cross': ctx.lineWidth = r * 0.3; ctx.moveTo(cx - r * 0.5, cy - r * 0.5); ctx.lineTo(cx + r * 0.5, cy + r * 0.5); ctx.moveTo(cx + r * 0.5, cy - r * 0.5); ctx.lineTo(cx - r * 0.5, cy + r * 0.5); ctx.stroke(); return;
    case 'heart':
      ctx.moveTo(cx, cy + r * 0.6);
      ctx.bezierCurveTo(cx - r * 0.9, cy, cx - r * 0.45, cy - r * 0.75, cx, cy - r * 0.25);
      ctx.bezierCurveTo(cx + r * 0.45, cy - r * 0.75, cx + r * 0.9, cy, cx, cy + r * 0.6);
      ctx.fill(); return;
    case 'bars': ctx.rect(cx - r * 0.6, cy - r * 0.5, r * 1.2, r * 0.3); ctx.rect(cx - r * 0.6, cy + r * 0.2, r * 1.2, r * 0.3); ctx.fill(); return;
    case 'dots': ctx.arc(cx - r * 0.35, cy, r * 0.24, 0, TAU); ctx.arc(cx + r * 0.35, cy, r * 0.24, 0, TAU); ctx.fill(); return;
    case 'hex':
      for (let k = 0; k < 6; k++) ctx.lineTo(cx + Math.cos((k * TAU) / 6) * r * 0.62, cy + Math.sin((k * TAU) / 6) * r * 0.62);
      ctx.fill(); return;
    default: // chevron
      ctx.lineWidth = r * 0.3; ctx.moveTo(cx - r * 0.55, cy + r * 0.3); ctx.lineTo(cx, cy - r * 0.3); ctx.lineTo(cx + r * 0.55, cy + r * 0.3); ctx.stroke();
  }
}

export class Stage {
  constructor(canvas, { onLane, onLocked, onSlot } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onLane = onLane || (() => {});
    this.onLocked = onLocked || (() => {});
    this.onSlot = onSlot || (() => {});
    this.inputEnabled = false;
    this.symbols = false;
    this.sim = null;
    this.sprites = new Map();
    this.particles = [];
    this.sparks = [];
    this.beams = [];
    this.flying = []; // chisels sliding from a lane into a slot
    this.leaving = []; // finished chisels popping out of their slot
    this.slotBump = new Float32Array(8);
    this.laneShift = [];
    this.focus = null; // { color, until }
    this.hint = null;
    this.shakeUntil = 0;
    this.celebration = null;
    this.pressed = -1;
    this.dirty = true;
    this.boardCache = document.createElement('canvas');
    this.bindInput();
  }

  // ── Setup ─────────────────────────────────────────────────────────────────

  setLevel(level, sim, collection) {
    this.level = level;
    this.sim = sim;
    this.collection = collection;
    this.colors = level.keys.map((k) => COLORS[k]);
    this.particles = [];
    this.sparks = [];
    this.beams = [];
    this.flying = [];
    this.leaving = [];
    this.slotBump.fill(0);
    this.laneShift = sim.lanes.map(() => 0);
    this.focus = null;
    this.hint = null;
    this.celebration = null;
    this.shakeUntil = 0;
    this.resize();
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.dpr = dpr;
    this.W = Math.max(1, r.width);
    this.H = Math.max(1, r.height);
    this.canvas.width = Math.round(this.W * dpr);
    this.canvas.height = Math.round(this.H * dpr);
    if (this.sim) this.layout();
    this.dirty = true;
  }

  layout() {
    const { W, H, sim, level } = this;
    const pad = 6;
    const lanes = sim.lanes.length;
    const shelfN = shelfSize(sim.slotCount);
    this.shelfN = shelfN;

    // Lanes at the bottom: a front chisel and a short queue under it.
    const colW = (W - pad * 2) / lanes;
    const chip = Math.min(58, colW * 0.62, H * 0.08);
    const laneH = chip * 2.4 + 8;
    // Shelf of slots above the lanes.
    const gap = Math.min(10, W * 0.022);
    const sock = Math.min(60, (W - pad * 2 - 16 - gap * (shelfN - 1)) / shelfN, H * 0.09);
    const shelfH = sock + 20;
    const boardTop = 4;
    const boardH = H - laneH - shelfH - boardTop - 14;

    // Board: fit the picture inside a frame.
    const frameMax = Math.max(10, Math.min(18, W * 0.04));
    const tile = Math.max(4, Math.floor(Math.min((W - pad * 2 - frameMax * 2) / level.w, (boardH - frameMax * 2) / level.h)));
    const frame = Math.max(8, Math.min(frameMax, tile * 0.9));
    const bw = tile * level.w, bh = tile * level.h;
    const bx = Math.round((W - bw) / 2);
    const by = Math.round(boardTop + frame + Math.max(0, (boardH - frame * 2 - bh) / 2));
    this.board = { x: bx, y: by, w: bw, h: bh, tile, frame };

    const shelfY = by + bh + frame + 10;
    const shelfW = shelfN * sock + (shelfN - 1) * gap + 16;
    this.shelf = { x: (W - shelfW) / 2, y: shelfY, w: shelfW, h: shelfH, sock, gap };
    this.sockets = [];
    for (let s = 0; s < shelfN; s++) {
      this.sockets.push({ x: this.shelf.x + 8 + s * (sock + gap) + sock / 2, y: shelfY + shelfH / 2, r: sock / 2 });
    }

    const laneY = shelfY + shelfH + 8;
    this.lanesBox = { y: laneY, h: H - laneY - 2, colW, chip, pad };
    this.laneX = (l) => pad + colW * (l + 0.5);
    this.sprites.clear();
    this.boardCache.width = Math.round(W * this.dpr);
    this.boardCache.height = Math.round((by + bh + frame + 2) * this.dpr);
    this.dirty = true;
  }

  // ── Sprites ───────────────────────────────────────────────────────────────

  tileSprite(hex, buried) {
    const t = this.board.tile;
    const key = `${hex}|${t}|${buried ? 1 : 0}`;
    let c = this.sprites.get(key);
    if (c) return c;
    const dpr = this.dpr;
    c = document.createElement('canvas');
    c.width = c.height = Math.ceil(t * dpr);
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    const inset = t >= 9 ? Math.max(0.5, t * 0.05) : 0;
    const s = t - inset * 2, r = Math.max(1, t * 0.2);
    roundRect(g, inset, inset, s, s, r);
    const grad = g.createLinearGradient(0, inset, 0, inset + s);
    grad.addColorStop(0, shade(hex, buried ? 0.02 : 0.22));
    grad.addColorStop(0.55, buried ? shade(hex, -0.1) : hex);
    grad.addColorStop(1, shade(hex, buried ? -0.28 : -0.2));
    g.fillStyle = grad;
    g.fill();
    if (t >= 7) {
      // Bevel: light top-left edge, dark bottom-right edge.
      g.save();
      g.clip();
      g.lineWidth = Math.max(1, t * 0.09);
      g.strokeStyle = buried ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.45)';
      g.beginPath();
      g.moveTo(inset, inset + s);
      g.lineTo(inset, inset);
      g.lineTo(inset + s, inset);
      g.stroke();
      g.strokeStyle = 'rgba(30,10,40,0.22)';
      g.beginPath();
      g.moveTo(inset + s, inset);
      g.lineTo(inset + s, inset + s);
      g.lineTo(inset, inset + s);
      g.stroke();
      if (!buried) {
        g.fillStyle = 'rgba(255,255,255,0.28)';
        g.beginPath();
        g.ellipse(inset + s * 0.34, inset + s * 0.28, s * 0.2, s * 0.1, -0.5, 0, TAU);
        g.fill();
      }
      g.restore();
    }
    this.sprites.set(key, c);
    return c;
  }

  paperPattern() {
    if (this.paper) return this.paper;
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    const g = c.getContext('2d');
    g.fillStyle = '#f6efe1';
    g.fillRect(0, 0, 96, 96);
    for (let k = 0; k < 900; k++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(120,90,50,0.05)' : 'rgba(255,255,255,0.5)';
      g.fillRect(Math.random() * 96, Math.random() * 96, 1, 1);
    }
    this.paper = this.ctx.createPattern(c, 'repeat');
    return this.paper;
  }

  // ── Board cache ───────────────────────────────────────────────────────────

  drawBoard() {
    const { sim, level, board, dpr } = this;
    const g = this.boardCache.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, this.boardCache.width, this.boardCache.height);
    const { x: bx, y: by, w: bw, h: bh, tile: t, frame: f } = board;

    // Frame: gilded moulding with a soft drop shadow.
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.45)';
    g.shadowBlur = 18;
    g.shadowOffsetY = 6;
    roundRect(g, bx - f, by - f, bw + f * 2, bh + f * 2, f * 0.6);
    const fr = g.createLinearGradient(bx - f, by - f, bx + bw + f, by + bh + f);
    fr.addColorStop(0, '#f7dc8f');
    fr.addColorStop(0.35, '#c9933a');
    fr.addColorStop(0.65, '#f3d27d');
    fr.addColorStop(1, '#a8701f');
    g.fillStyle = fr;
    g.fill();
    g.restore();
    roundRect(g, bx - f * 0.55, by - f * 0.55, bw + f * 1.1, bh + f * 1.1, f * 0.35);
    g.strokeStyle = 'rgba(90,50,10,0.45)';
    g.lineWidth = 1.2;
    g.stroke();
    // Paper.
    g.save();
    roundRect(g, bx - 2, by - 2, bw + 4, bh + 4, 3);
    g.fillStyle = this.paperPattern();
    g.fill();
    g.clip();
    // Faint graph-paper grid.
    if (t >= 8) {
      g.strokeStyle = 'rgba(150,110,70,0.09)';
      g.lineWidth = 1;
      g.beginPath();
      for (let x = 0; x <= level.w; x++) { g.moveTo(bx + x * t + 0.5, by); g.lineTo(bx + x * t + 0.5, by + bh); }
      for (let y = 0; y <= level.h; y++) { g.moveTo(bx, by + y * t + 0.5); g.lineTo(bx + bw, by + y * t + 0.5); }
      g.stroke();
    }
    // Inner shadow from the frame.
    const sh = g.createLinearGradient(0, by - 2, 0, by + Math.min(18, bh * 0.1));
    sh.addColorStop(0, 'rgba(60,30,10,0.28)');
    sh.addColorStop(1, 'rgba(60,30,10,0)');
    g.fillStyle = sh;
    g.fillRect(bx - 2, by - 2, bw + 4, Math.min(20, bh * 0.1) + 2);
    g.restore();

    // Stains where pixels were, then the pixels still standing.
    const pw = sim.pw;
    for (let y = 0; y < level.h; y++) {
      for (let x = 0; x < level.w; x++) {
        const orig = level.cells[y * level.w + x];
        if (orig < 0) continue;
        const p = (y + 1) * pw + x + 1;
        const c = sim.cell[p];
        if (c < 0) {
          g.fillStyle = hexToRgba(this.colors[orig].hex, 0.17);
          g.fillRect(bx + x * t + t * 0.12, by + y * t + t * 0.12, t * 0.76, t * 0.76);
        }
      }
    }
    for (let y = 0; y < level.h; y++) {
      for (let x = 0; x < level.w; x++) {
        const p = (y + 1) * pw + x + 1;
        const c = sim.cell[p];
        if (c < 0) continue;
        g.drawImage(this.tileSprite(this.colors[c].hex, !sim.exposed[p]), bx + x * t, by + y * t, t, t);
      }
    }
    if (this.symbols && t >= 11) {
      g.fillStyle = 'rgba(255,255,255,0.8)';
      g.strokeStyle = 'rgba(255,255,255,0.8)';
      for (const list of sim.exp) {
        for (const p of list) {
          const { x, y } = sim.xy(p);
          const col = this.colors[sim.cell[p]];
          g.fillStyle = g.strokeStyle = col === COLORS.W || col === COLORS.Y ? 'rgba(40,30,60,0.55)' : 'rgba(255,255,255,0.8)';
          drawSymbol(g, col.symbol, bx + (x + 0.5) * t, by + (y + 0.5) * t, t * 0.3);
        }
      }
    }
    this.dirty = false;
  }

  // ── Events from the game ──────────────────────────────────────────────────

  /** Chips made this tick (see Sim.tick). */
  chips(events, now = performance.now()) {
    const { board, sim } = this;
    for (const e of events) {
      const { x, y } = sim.xy(e.p);
      const sx = board.x + (x + 0.5) * board.tile, sy = board.y + (y + 0.5) * board.tile;
      const sock = this.sockets[e.slot];
      const hex = this.colors[e.color].hex;
      this.particles.push({ x0: sx, y0: sy, x1: sock.x, y1: sock.y, t0: now, dur: 330 + Math.random() * 90, size: board.tile, hex, slot: e.slot, spin: (Math.random() - 0.5) * 6, bend: (Math.random() - 0.5) * 60 });
      // The shot: from the chisel to the foot of the pixel's column, then straight up.
      this.beams.push({ x0: sock.x, y0: sock.y - sock.r * 0.6, xm: sx, ym: board.y + board.h + board.frame * 0.5, x1: sx, y1: sy, t0: now, hex });
      this.sparks.push(...this.burst(sx, sy, hex, 3, board.tile * 0.25));
      if (e.done) {
        this.leaving.push({ id: e.id, slot: e.slot, t0: now + 300, hex });
      }
    }
    if (events.length) this.dirty = true;
  }

  /** A chisel moved from lane `lane` into `slot`. */
  deployed(lane, slot, id, now = performance.now()) {
    const lb = this.lanesBox;
    this.flying.push({ id, slot, t0: now, dur: 240, x0: this.laneX(lane), y0: lb.y + lb.chip * 0.55, s0: lb.chip });
    this.laneShift[lane] = 1;
    this.setFocus(this.sim.chColor[id], 700);
    this.dirty = true;
  }

  slotsChanged() {
    this.layout();
    const s = this.sim.slotCount - 1;
    if (this.sockets[s]) this.sparks.push(...this.burst(this.sockets[s].x, this.sockets[s].y, '#ffd23c', 26, this.sockets[s].r));
  }

  setFocus(color, ms = 0) {
    this.focus = color == null ? null : { color, until: ms ? performance.now() + ms : Infinity };
  }

  showHint(h) {
    this.hint = h ? { ...h, t0: performance.now() } : null;
  }

  shake() {
    this.shakeUntil = performance.now() + 520;
  }

  burst(x, y, hex, n, spread = 10) {
    const out = [];
    for (let k = 0; k < n; k++) {
      const a = Math.random() * TAU, v = 0.04 + Math.random() * 0.12;
      out.push({ x: x + Math.cos(a) * spread * 0.3, y: y + Math.sin(a) * spread * 0.3, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.03, life: 400 + Math.random() * 500, age: 0, hex, r: 1 + Math.random() * 2.2 });
    }
    return out;
  }

  /** Repaint the whole picture in a diagonal sweep. Returns its duration. */
  celebrate() {
    this.celebration = { t0: performance.now(), dur: 1500 };
    this.hint = null;
    this.focus = null;
    return 1700;
  }

  // ── Input ─────────────────────────────────────────────────────────────────

  bindInput() {
    const pos = (e) => {
      const r = this.canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.inputEnabled || !this.sim) return;
      const { x, y } = pos(e);
      const lane = this.laneAt(x, y);
      if (lane >= 0) {
        this.pressed = lane;
        const id = this.sim.front(lane);
        if (id >= 0) this.setFocus(this.sim.chColor[id]);
        return;
      }
      const s = this.socketAt(x, y);
      if (s >= 0) (s >= this.sim.slotCount ? this.onLocked : this.onSlot)(s);
    });
    const release = (e, cancel) => {
      if (this.pressed < 0) return;
      const lane = this.pressed;
      this.pressed = -1;
      if (this.focus && this.focus.until === Infinity) this.focus = null;
      if (cancel || !this.inputEnabled) return;
      const { x, y } = pos(e);
      // Forgiving: releasing anywhere in the same column (or above it) counts.
      const l2 = this.laneAt(x, Math.max(y, this.lanesBox.y + 1));
      if (l2 === lane) this.onLane(lane);
    };
    this.canvas.addEventListener('pointerup', (e) => release(e, false));
    this.canvas.addEventListener('pointercancel', (e) => release(e, true));
    this.canvas.addEventListener('pointerleave', (e) => release(e, true));
  }

  laneAt(x, y) {
    const lb = this.lanesBox;
    if (!lb || y < lb.y - 6) return -1;
    const l = Math.floor((x - lb.pad) / lb.colW);
    return l >= 0 && l < this.sim.lanes.length ? l : -1;
  }

  socketAt(x, y) {
    for (let s = 0; s < this.sockets.length; s++) {
      const k = this.sockets[s];
      if (Math.hypot(x - k.x, y - k.y) <= k.r + 6) return s;
    }
    return -1;
  }

  // ── Drawing ───────────────────────────────────────────────────────────────

  drawChisel(g, id, cx, cy, size, { alpha = 1, scale = 1, dim = false, ring = null } = {}) {
    const sim = this.sim;
    const col = this.colors[sim.chColor[id]];
    const hex = col.hex;
    const s = size * scale;
    const x = cx - s / 2, y = cy - s / 2;
    g.save();
    g.globalAlpha = alpha;
    // Shadow + body.
    g.shadowColor = 'rgba(0,0,0,0.35)';
    g.shadowBlur = s * 0.18;
    g.shadowOffsetY = s * 0.08;
    roundRect(g, x, y, s, s, s * 0.3);
    const grad = g.createLinearGradient(0, y, 0, y + s);
    grad.addColorStop(0, shade(hex, dim ? -0.05 : 0.3));
    grad.addColorStop(0.5, dim ? shade(hex, -0.2) : hex);
    grad.addColorStop(1, shade(hex, dim ? -0.45 : -0.3));
    g.fillStyle = grad;
    g.fill();
    g.shadowColor = 'transparent';
    // Glass highlight.
    g.save();
    g.clip();
    g.fillStyle = 'rgba(255,255,255,0.32)';
    g.beginPath();
    g.ellipse(cx - s * 0.12, y + s * 0.2, s * 0.42, s * 0.2, -0.15, 0, TAU);
    g.fill();
    g.restore();
    roundRect(g, x + 0.5, y + 0.5, s - 1, s - 1, s * 0.3);
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 1;
    g.stroke();
    // Count.
    const n = sim.chLeft[id];
    const light = col === COLORS.W || col === COLORS.Y || col === COLORS.L;
    g.font = `900 ${Math.round(s * (n >= 100 ? 0.36 : 0.44))}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = Math.max(2, s * 0.08);
    g.strokeStyle = light ? 'rgba(80,50,20,0.55)' : 'rgba(20,10,30,0.45)';
    g.strokeText(String(n), cx, cy + s * 0.04);
    g.fillStyle = light ? '#4a2d12' : '#fff';
    if (light) g.lineWidth = 0;
    g.fillText(String(n), cx, cy + s * 0.04);
    if (this.symbols) {
      g.fillStyle = g.strokeStyle = light ? 'rgba(60,40,20,0.7)' : 'rgba(255,255,255,0.85)';
      drawSymbol(g, col.symbol, x + s * 0.2, y + s * 0.2, s * 0.13);
    }
    if (ring != null) {
      g.beginPath();
      g.arc(cx, cy, s * 0.66, -Math.PI / 2, -Math.PI / 2 + TAU * ring);
      g.strokeStyle = hexToRgba(hex, 0.95);
      g.lineWidth = Math.max(2.5, s * 0.07);
      g.lineCap = 'round';
      g.stroke();
    }
    g.restore();
  }

  drawPadlock(g, cx, cy, r, alpha) {
    g.save();
    g.globalAlpha = alpha;
    g.strokeStyle = 'rgba(255,230,170,0.85)';
    g.fillStyle = 'rgba(255,230,170,0.85)';
    g.lineWidth = r * 0.13;
    g.beginPath();
    g.arc(cx, cy - r * 0.12, r * 0.26, Math.PI, 0);
    g.stroke();
    roundRect(g, cx - r * 0.38, cy - r * 0.12, r * 0.76, r * 0.56, r * 0.1);
    g.fill();
    g.fillStyle = 'rgba(40,20,60,0.8)';
    g.beginPath();
    g.arc(cx, cy + r * 0.12, r * 0.08, 0, TAU);
    g.fill();
    g.restore();
  }

  frame(now, dt) {
    const { ctx: g, sim } = this;
    if (!sim || !this.board) return;
    if (this.dirty) this.drawBoard();
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.W, this.H);

    // Board (with the final repaint sweep when celebrating).
    const cel = this.celebration;
    g.drawImage(this.boardCache, 0, 0, this.boardCache.width / this.dpr, this.boardCache.height / this.dpr);
    if (cel) this.drawRepaint(g, now);

    // Focused colour: pulse its reachable pixels.
    if (this.focus && now > this.focus.until) this.focus = null;
    if (this.focus && !cel) {
      const { tile: t, x: bx, y: by } = this.board;
      const pulse = 0.55 + 0.45 * Math.sin(now * 0.012);
      g.save();
      g.strokeStyle = `rgba(255,255,255,${0.55 + 0.4 * pulse})`;
      g.lineWidth = Math.max(1.5, t * 0.12);
      g.shadowColor = this.colors[this.focus.color].hex;
      g.shadowBlur = 10;
      for (const p of sim.exp[this.focus.color]) {
        const { x, y } = sim.xy(p);
        roundRect(g, bx + x * t + 1, by + y * t + 1, t - 2, t - 2, t * 0.22);
        g.stroke();
      }
      g.restore();
    }

    // Beams.
    this.beams = this.beams.filter((b) => now - b.t0 < 160);
    for (const b of this.beams) {
      const a = 1 - (now - b.t0) / 160;
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.strokeStyle = hexToRgba(b.hex, 0.5 * a);
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(b.x0, b.y0);
      g.lineTo(b.xm, b.ym);
      g.lineTo(b.x1, b.y1);
      g.lineJoin = 'round';
      g.stroke();
      g.strokeStyle = `rgba(255,255,255,${0.6 * a})`;
      g.lineWidth = 1;
      g.stroke();
      g.restore();
    }

    this.drawShelf(g, now);
    this.drawLanes(g, now, dt);

    // Chips in flight.
    const alive = [];
    for (const p of this.particles) {
      const t = (now - p.t0) / p.dur;
      if (t >= 1) { this.slotBump[p.slot] = 1; continue; }
      alive.push(p);
      const e = easeInOut(t);
      const mx = (p.x0 + p.x1) / 2 + p.bend, my = Math.min(p.y0, p.y1) - 30;
      const x = (1 - e) * (1 - e) * p.x0 + 2 * (1 - e) * e * mx + e * e * p.x1;
      const y = (1 - e) * (1 - e) * p.y0 + 2 * (1 - e) * e * my + e * e * p.y1;
      const s = p.size * (1 - 0.55 * e);
      g.save();
      g.translate(x, y);
      g.rotate(p.spin * e);
      g.drawImage(this.tileSprite(p.hex, false), -s / 2, -s / 2, s, s);
      g.restore();
    }
    this.particles = alive;

    // Sparkles.
    g.save();
    g.globalCompositeOperation = 'lighter';
    this.sparks = this.sparks.filter((s) => (s.age += dt) < s.life);
    for (const s of this.sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 0.00012 * dt;
      const a = 1 - s.age / s.life;
      g.fillStyle = hexToRgba(s.hex, a);
      g.beginPath();
      g.arc(s.x, s.y, s.r * (0.6 + a * 0.6), 0, TAU);
      g.fill();
    }
    g.restore();

    for (let k = 0; k < this.slotBump.length; k++) this.slotBump[k] = Math.max(0, this.slotBump[k] - dt / 160);
  }

  drawRepaint(g, now) {
    const { celebration: c, level, board } = this;
    const t = Math.min(1, (now - c.t0) / c.dur);
    const front = t * (level.w + level.h + 6) - 3;
    const { x: bx, y: by, tile: ts } = board;
    for (let y = 0; y < level.h; y++) {
      for (let x = 0; x < level.w; x++) {
        const orig = level.cells[y * level.w + x];
        if (orig < 0) continue;
        const d = front - (x + y);
        if (d < 0) continue;
        const k = Math.min(1, d / 3);
        const s = ts * (0.4 + 0.6 * ease(k)) * (1 + 0.12 * Math.sin(Math.min(1, d / 5) * Math.PI));
        g.drawImage(this.tileSprite(this.colors[orig].hex, false), bx + (x + 0.5) * ts - s / 2, by + (y + 0.5) * ts - s / 2, s, s);
        if (d > 0 && d < 0.35 && Math.random() < 0.25) this.sparks.push(...this.burst(bx + (x + 0.5) * ts, by + (y + 0.5) * ts, this.colors[orig].hex, 2, ts));
      }
    }
    // Gold shimmer across the frame at the end.
    if (t >= 1) {
      const st = ((now - c.t0 - c.dur) % 2600) / 2600;
      const f = board.frame;
      g.save();
      roundRect(g, bx - f, by - f, board.w + f * 2, board.h + f * 2, f * 0.6);
      g.clip();
      const sx = bx - f + (board.w + f * 4) * st * 1.6 - f * 2;
      const sg = g.createLinearGradient(sx - 40, 0, sx + 40, 0);
      sg.addColorStop(0, 'rgba(255,255,255,0)');
      sg.addColorStop(0.5, 'rgba(255,255,255,0.28)');
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = sg;
      g.fillRect(bx - f, by - f, board.w + f * 2, board.h + f * 2);
      g.restore();
    }
  }

  drawShelf(g, now) {
    const { shelf, sockets, sim } = this;
    let shakeX = 0;
    if (now < this.shakeUntil) shakeX = Math.sin(now * 0.08) * 6 * ((this.shakeUntil - now) / 520);
    g.save();
    g.translate(shakeX, 0);
    // Tray.
    roundRect(g, shelf.x, shelf.y, shelf.w, shelf.h, shelf.h * 0.38);
    const tg = g.createLinearGradient(0, shelf.y, 0, shelf.y + shelf.h);
    tg.addColorStop(0, 'rgba(255,255,255,0.10)');
    tg.addColorStop(1, 'rgba(255,255,255,0.03)');
    g.fillStyle = tg;
    g.fill();
    g.strokeStyle = now < this.shakeUntil ? 'rgba(255,110,120,0.7)' : 'rgba(255,255,255,0.14)';
    g.lineWidth = 1;
    g.stroke();

    const flyingIds = new Set(this.flying.map((f) => f.id));
    for (let s = 0; s < sockets.length; s++) {
      const k = sockets[s];
      const open = s < sim.slotCount;
      // Well.
      g.save();
      g.beginPath();
      g.arc(k.x, k.y, k.r, 0, TAU);
      const wg = g.createRadialGradient(k.x, k.y - k.r * 0.3, k.r * 0.1, k.x, k.y, k.r);
      wg.addColorStop(0, open ? 'rgba(0,0,0,0.18)' : 'rgba(0,0,0,0.35)');
      wg.addColorStop(1, open ? 'rgba(0,0,0,0.38)' : 'rgba(0,0,0,0.5)');
      g.fillStyle = wg;
      g.fill();
      g.lineWidth = 1.5;
      g.strokeStyle = open ? 'rgba(255,255,255,0.18)' : 'rgba(255,215,120,0.28)';
      if (!open) g.setLineDash([3, 4]);
      g.stroke();
      g.restore();
      if (!open) {
        this.drawPadlock(g, k.x, k.y, k.r, 0.75 + 0.15 * Math.sin(now * 0.004 + s));
        continue;
      }
      const id = sim.slots[s];
      if (id >= 0 && !flyingIds.has(id)) {
        const working = sim.canWork(id);
        const bump = 1 + 0.1 * this.slotBump[s];
        const wob = working ? 0 : Math.sin(now * 0.006 + s) * 0.04;
        g.save();
        g.translate(k.x, k.y);
        g.rotate(wob);
        this.drawChisel(g, id, 0, 0, k.r * 1.45, { scale: bump, dim: !working, ring: sim.chLeft[id] / sim.chCount[id] });
        g.restore();
        if (!working) {
          // Waiting: three soft dots under the chisel.
          g.fillStyle = 'rgba(255,255,255,0.6)';
          for (let d = 0; d < 3; d++) {
            const a = 0.3 + 0.7 * Math.max(0, Math.sin(now * 0.006 - d * 0.7));
            g.globalAlpha = a;
            g.beginPath();
            g.arc(k.x - 6 + d * 6, k.y + k.r + 6, 1.8, 0, TAU);
            g.fill();
          }
          g.globalAlpha = 1;
        }
      } else if (id < 0 && this.hint?.type === 'lane' && s === sim.freeSlot()) {
        // Show where the hinted chisel will land.
        g.save();
        g.globalAlpha = 0.25 + 0.2 * Math.sin(now * 0.008);
        g.strokeStyle = '#ffd23c';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(k.x, k.y, k.r * 0.8, 0, TAU);
        g.stroke();
        g.restore();
      }
    }

    // Chisels finishing: pop and fade.
    this.leaving = this.leaving.filter((l) => now - l.t0 < 320);
    for (const l of this.leaving) {
      const t = (now - l.t0) / 320;
      if (t < 0) continue;
      const k = sockets[l.slot];
      if (!k) continue;
      if (!l.burst) {
        l.burst = true;
        this.sparks.push(...this.burst(k.x, k.y, l.hex, 18, k.r));
      }
      g.save();
      g.globalAlpha = 1 - t;
      g.strokeStyle = l.hex;
      g.lineWidth = 3 * (1 - t);
      g.beginPath();
      g.arc(k.x, k.y, k.r * (0.8 + t * 0.9), 0, TAU);
      g.stroke();
      g.restore();
    }

    // Chisels sliding from a lane into their slot.
    this.flying = this.flying.filter((f) => now - f.t0 < f.dur);
    for (const f of this.flying) {
      const t = ease((now - f.t0) / f.dur);
      const k = sockets[f.slot];
      if (!k) continue;
      const x = f.x0 + (k.x - f.x0) * t, y = f.y0 + (k.y - f.y0) * t - Math.sin(t * Math.PI) * 24;
      const s = f.s0 + (k.r * 1.45 - f.s0) * t;
      this.drawChisel(g, f.id, x, y, s);
    }
    g.restore();
  }

  drawLanes(g, now, dt) {
    const { sim, lanesBox: lb } = this;
    const hintLane = this.hint?.type === 'lane' ? this.hint.lane : -1;
    for (let l = 0; l < sim.lanes.length; l++) {
      this.laneShift[l] = Math.max(0, this.laneShift[l] - dt / 200);
      const cx = this.laneX(l);
      // Track.
      roundRect(g, cx - lb.colW / 2 + 4, lb.y - 4, lb.colW - 8, lb.h, 16);
      g.fillStyle = l === this.pressed ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.04)';
      g.fill();
      const ids = sim.lanes[l];
      const head = sim.laneHead[l];
      const left = ids.length - head;
      if (!left) {
        g.fillStyle = 'rgba(255,255,255,0.25)';
        g.font = `800 12px ${FONT}`;
        g.textAlign = 'center';
        g.fillText('empty', cx, lb.y + lb.chip * 0.6);
        continue;
      }
      const shift = ease(this.laneShift[l]);
      const c = lb.chip;
      // Queue positions: 0 is the front, 1+ wait underneath, smaller,
      // spread over whatever height the lane has.
      const room = Math.max(c * 1.75, Math.min(c * 2.6, lb.h - c * 0.55 - c * 0.4));
      const first = Math.min(c * 0.95, room * 0.48), next = Math.min(c * 0.78, (room - first) * 0.85);
      const yAt = (pos) => lb.y + c * 0.55 + (pos <= 1 ? first * pos : first + next * (pos - 1));
      const sizeAt = (pos) => (pos <= 1 ? c * (1 - 0.32 * pos) : c * 0.68);
      const show = Math.min(left, 3);
      // Draw back to front so the front chisel sits on top.
      for (let k = show - 1; k >= 0; k--) {
        const id = ids[head + k];
        const pos = k + shift;
        const size = sizeAt(pos), y = yAt(pos);
        const front = k === 0;
        const pressed = front && this.pressed === l;
        if (front && hintLane === l) {
          const pulse = 0.5 + 0.5 * Math.sin(now * 0.01);
          g.save();
          g.shadowColor = '#ffd23c';
          g.shadowBlur = 18 + 12 * pulse;
          g.strokeStyle = `rgba(255,210,60,${0.6 + 0.4 * pulse})`;
          g.lineWidth = 3;
          roundRect(g, cx - size * 0.62, y - size * 0.62, size * 1.24, size * 1.24, size * 0.36);
          g.stroke();
          g.restore();
        }
        this.drawChisel(g, id, cx, y, size, { alpha: front ? 1 : 0.6, scale: pressed ? 0.92 : 1, dim: !front });
      }
      if (left > 3) {
        g.fillStyle = 'rgba(255,255,255,0.55)';
        g.font = `800 11px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(`+${left - 3} more`, cx, Math.min(lb.y + lb.h - 8, yAt(2) + c * 0.52));
      }
      // Tutorial finger on the hinted lane.
      if (hintLane === l && this.hint.finger) {
        const bob = Math.sin(now * 0.008) * 5;
        g.save();
        g.translate(cx + lb.chip * 0.62 + bob * 0.4, lb.y + lb.chip * 0.95 + bob);
        g.rotate(-0.5);
        g.font = `${Math.round(lb.chip * 0.62)}px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.shadowColor = 'rgba(0,0,0,0.5)';
        g.shadowBlur = 8;
        g.fillText('👆', 0, 0);
        g.restore();
      }
    }
  }
}
