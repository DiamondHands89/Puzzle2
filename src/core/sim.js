// The game itself, with no DOM: a pixel picture, lanes of chisels waiting to
// be used, and a few slots where chisels run at the same time.
//
//  • A pixel is EXPOSED when it touches the outside: the area beyond the
//    picture's edge plus every empty cell connected to it. Empty pockets
//    sealed inside the picture don't count until a chisel breaks into them.
//  • Tapping the front chisel of a lane moves it into a free slot.
//  • Every tick, each chisel in a slot chips one exposed pixel of its own
//    colour, if there is one, and counts down. At zero it's done and its slot
//    frees up.
//  • The level is cleared when every pixel is gone. You are STUCK when every
//    slot is full and none of those chisels can reach a pixel of its colour.
//
// Which pixel a chisel takes: the shallowest one (fewest pixels between it
// and the outside at the start of the level), then the one nearest the pixel
// it took last, so it carves from the outside in, in one continuous stroke.
// The rule is deterministic, which is what lets the generator prove every
// level can be cleared.

export const MAX_SLOTS = 8;

export class Sim {
  /**
   * @param {object} data { w, h, cells: ArrayLike<int> (-1 empty), depth, lanes: [[{color,count}]], slots }
   */
  constructor(data) {
    if (!data) return; // clone() fills the fields itself
    const { w, h } = data;
    this.w = w;
    this.h = h;
    this.pw = w + 2;
    const n = this.pw * (h + 2);
    this.n = n;
    this.cell = new Int8Array(n).fill(-1);
    this.depth = new Uint16Array(n);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = (y + 1) * this.pw + x + 1;
        this.cell[p] = data.cells[y * w + x];
        this.depth[p] = data.depth ? data.depth[y * w + x] : 0;
      }
    }
    this.colors = 1 + Math.max(-1, ...data.cells);
    this.total = 0;
    for (let p = 0; p < n; p++) if (this.cell[p] >= 0) this.total++;
    this.remaining = this.total;

    // Chisels live in flat arrays so a whole game state clones cheaply.
    const all = data.lanes.flat();
    this.chColor = new Int8Array(all.length);
    this.chCount = new Uint16Array(all.length);
    this.chLeft = new Uint16Array(all.length);
    this.chLast = new Int32Array(all.length).fill(-1);
    this.lanes = [];
    let id = 0;
    for (const lane of data.lanes) {
      const ids = [];
      for (const c of lane) {
        this.chColor[id] = c.color;
        this.chCount[id] = c.count;
        this.chLeft[id] = c.count;
        ids.push(id++);
      }
      this.lanes.push(ids);
    }
    this.laneHead = new Int16Array(this.lanes.length);
    this.slotCount = data.slots;
    this.slots = new Int16Array(MAX_SLOTS).fill(-1);
    this.ticks = 0;
    this.deployed = 0;

    this.outside = new Uint8Array(n);
    this.exposed = new Uint8Array(n);
    this.exp = Array.from({ length: this.colors }, () => []);
    this.expPos = new Int32Array(n).fill(-1);
    // Flood the frame of empty cells around the picture.
    const frame = [];
    for (let p = 0; p < n; p++) {
      const x = p % this.pw, y = (p / this.pw) | 0;
      if (x === 0 || y === 0 || x === this.pw - 1 || y === h + 1) frame.push(p);
    }
    this.flood(frame);
  }

  clone() {
    const s = new Sim();
    for (const k of ['w', 'h', 'pw', 'n', 'colors', 'total', 'remaining', 'slotCount', 'ticks', 'deployed', 'depth', 'chColor', 'chCount', 'lanes']) s[k] = this[k];
    for (const k of ['cell', 'chLeft', 'chLast', 'laneHead', 'slots', 'outside', 'exposed', 'expPos']) s[k] = this[k].slice();
    s.exp = this.exp.map((a) => a.slice());
    return s;
  }

  // ── Geometry ──────────────────────────────────────────────────────────────

  /** Padded index → { x, y } in picture cells. */
  xy(p) {
    return { x: (p % this.pw) - 1, y: ((p / this.pw) | 0) - 1 };
  }

  index(x, y) {
    return (y + 1) * this.pw + x + 1;
  }

  /** Mark `seeds` (empty cells) as outside and spread through empty cells. */
  flood(seeds) {
    const { pw, n, cell, outside } = this;
    const stack = [];
    for (const p of seeds) {
      if (!outside[p]) { outside[p] = 1; stack.push(p); }
    }
    while (stack.length) {
      const p = stack.pop();
      for (const q of [p - 1, p + 1, p - pw, p + pw]) {
        if (q < 0 || q >= n || outside[q]) continue;
        if (cell[q] < 0) {
          outside[q] = 1;
          stack.push(q);
        } else if (!this.exposed[q]) {
          this.exposed[q] = 1;
          const list = this.exp[cell[q]];
          this.expPos[q] = list.length;
          list.push(q);
        }
      }
    }
  }

  removePixel(p) {
    const c = this.cell[p];
    const list = this.exp[c];
    const at = this.expPos[p];
    const lastP = list[list.length - 1];
    list[at] = lastP;
    this.expPos[lastP] = at;
    list.pop();
    this.expPos[p] = -1;
    this.cell[p] = -1;
    this.remaining--;
    this.flood([p]);
  }

  // ── Slots and lanes ───────────────────────────────────────────────────────

  front(lane) {
    const ids = this.lanes[lane];
    const h = this.laneHead[lane];
    return h < ids.length ? ids[h] : -1;
  }

  laneLeft(lane) {
    return this.lanes[lane].length - this.laneHead[lane];
  }

  freeSlot() {
    for (let s = 0; s < this.slotCount; s++) if (this.slots[s] < 0) return s;
    return -1;
  }

  get slotsFull() {
    return this.freeSlot() < 0;
  }

  get activeCount() {
    let k = 0;
    for (let s = 0; s < this.slotCount; s++) if (this.slots[s] >= 0) k++;
    return k;
  }

  /** Move a lane's front chisel into the first free slot. */
  deploy(lane) {
    const id = this.front(lane);
    const slot = this.freeSlot();
    if (id < 0 || slot < 0) return null;
    this.laneHead[lane]++;
    this.slots[slot] = id;
    this.deployed++;
    return { slot, id };
  }

  addSlot() {
    if (this.slotCount >= MAX_SLOTS) return false;
    this.slotCount++;
    return true;
  }

  /** True if this chisel's colour has an exposed pixel right now. */
  canWork(id) {
    return this.exp[this.chColor[id]].length > 0;
  }

  /** Something in a slot can make progress. */
  get working() {
    for (let s = 0; s < this.slotCount; s++) {
      const id = this.slots[s];
      if (id >= 0 && this.canWork(id)) return true;
    }
    return false;
  }

  get solved() {
    return this.remaining === 0;
  }

  get stuck() {
    return this.remaining > 0 && this.slotsFull && !this.working;
  }

  // ── Time ──────────────────────────────────────────────────────────────────

  pickTarget(id, slot) {
    const list = this.exp[this.chColor[id]];
    if (!list.length) return -1;
    let rx, ry;
    const last = this.chLast[id];
    if (last >= 0) {
      rx = last % this.pw;
      ry = (last / this.pw) | 0;
    } else {
      // Fresh chisels start from the bottom edge, below their own slot.
      rx = 1 + ((slot + 0.5) / this.slotCount) * this.w;
      ry = this.h + 1;
    }
    let best = -1, bd = Infinity, bdist = Infinity;
    for (const p of list) {
      const d = this.depth[p];
      if (d > bd) continue;
      const dx = (p % this.pw) - rx, dy = ((p / this.pw) | 0) - ry;
      const dist = dx * dx + dy * dy;
      if (d < bd || dist < bdist || (dist === bdist && p < best)) {
        bd = d;
        bdist = dist;
        best = p;
      }
    }
    return best;
  }

  /**
   * Advance one step: every chisel in a slot chips one pixel if it can.
   * Returns the chips made, in slot order: { slot, id, p, color, left, done }.
   */
  tick() {
    const events = [];
    for (let s = 0; s < this.slotCount; s++) {
      const id = this.slots[s];
      if (id < 0) continue;
      const p = this.pickTarget(id, s);
      if (p < 0) continue;
      const color = this.cell[p];
      this.removePixel(p);
      this.chLast[id] = p;
      const left = --this.chLeft[id];
      const done = left === 0;
      if (done) this.slots[s] = -1;
      events.push({ slot: s, id, p, color, left, done });
    }
    this.ticks++;
    return events;
  }
}
