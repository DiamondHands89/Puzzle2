// Endless level sequence: which picture each level shows and how hard it is.
//
// Levels come in collections of 10, themed like the pages of a colouring
// book. Each collection has six hand-made pictures, three generated patterns
// and a mandala "masterpiece" as its boss level. After the six themed
// collections, they come round again ("Sweet Treats II", …) as mirror images
// at a higher resolution with tougher chisel lanes.
//
// Difficulty knobs, all rising slowly and levelling off:
//   res     picture resolution (24×24 at level 1, ~40×40 far in; never under 240 pixels)
//   lanes   queues of chisels to choose from (2 → 3 → 4)
//   chunk   how many pixels one chisel clears (bigger spans more depth)
//   jitter  how far the lanes stray from the order the picture peels in
//   target  how often a careless player should clear it with the open slots
// The generator turns these into an exact slot count by simulating play.
// The slot shelf always shows a few more sockets than are open; locked ones
// can be opened with a rewarded ad or coins (the "extra slot" rescue).

import { COLLECTIONS } from './art.js';

export const LEVELS_PER_COLLECTION = 10;
export const MIN_SLOTS = 3;
// The most slots a level ever opens for free. Anything beyond comes from a
// rewarded ad or coins (the extra-slot rescue).
export const MAX_LEVEL_SLOTS = 4;
/** Sockets drawn on the shelf: open slots plus padlocked ones. */
export const shelfSize = (open) => Math.min(8, Math.max(open + 1, 4));

const LAYOUT = ['art', 'art', 'pattern', 'art', 'art', 'pattern', 'art', 'art', 'pattern', 'boss'];
const PATTERN_ROTATION = [
  ['rainbow', 'quilt', 'landscape'],
  ['quilt', 'stainedGlass', 'landscape'],
  ['landscape', 'quilt', 'stainedGlass'],
  ['stainedGlass', 'landscape', 'quilt'],
];
export const PATTERN_NAMES = {
  rainbow: 'Rainbow',
  quilt: 'Patchwork',
  stainedGlass: 'Rose Window',
  landscape: 'Valley View',
  mandala: 'Mandala',
};

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const roman = (n) => (n < ROMAN.length ? ROMAN[n] : String(n));

export function collectionFor(level) {
  const index = Math.floor((level - 1) / LEVELS_PER_COLLECTION);
  const theme = COLLECTIONS[index % COLLECTIONS.length];
  const cycle = Math.floor(index / COLLECTIONS.length);
  return {
    ...theme,
    index,
    number: index + 1,
    cycle,
    title: cycle ? `${theme.name} ${roman(cycle + 1)}` : theme.name,
    first: index * LEVELS_PER_COLLECTION + 1,
  };
}

/** What gets drawn on `level`: { kind: 'art'|'pattern'|'boss', id, name, flip, palette }. */
export function pieceFor(level) {
  const col = collectionFor(level);
  const slot = (level - 1) % LEVELS_PER_COLLECTION;
  const kind = LAYOUT[slot];
  if (kind === 'art') {
    const id = col.art[[0, 1, -1, 2, 3, -1, 4, 5][slot]];
    return { kind, id, flip: col.cycle % 2 === 1, palette: col.palette, collection: col };
  }
  if (kind === 'boss') return { kind, id: 'mandala', name: PATTERN_NAMES.mandala, flip: false, palette: col.palette, collection: col };
  const rot = PATTERN_ROTATION[col.index % PATTERN_ROTATION.length];
  // Rainbows are an easy early treat; later they become patchwork.
  let id = rot[[2, 5, 8].indexOf(slot)];
  if (id === 'rainbow' && level > 30) id = 'quilt';
  return { kind, id, name: PATTERN_NAMES[id], flip: false, palette: col.palette, collection: col };
}

/** Resolution ladder: [first level, res]. */
// Every picture is hundreds of pixels: ~250 on level 1, 500–900 later on.
const RES = [
  [1, 24], [4, 26], [11, 28], [31, 30], [61, 32], [121, 34], [251, 36], [501, 38],
];

const smooth = (level, from, to, span) => from + (to - from) * (1 - Math.exp(-Math.max(0, level - 1) / span));

export function levelConfig(level) {
  const piece = pieceFor(level);
  const boss = piece.kind === 'boss';
  let res = 10;
  for (const [L, r] of RES) if (level >= L) res = r;
  if (level > 500) res = Math.min(42, 38 + Math.floor((level - 500) / 500));
  if (boss) res = Math.min(44, res + 4);

  const lanes = level <= 3 ? 2 : level <= 30 ? 3 : 4;
  const cmin = Math.round(1.4 * (4 + Math.floor(res / 4)));
  const cmax = cmin + Math.round(1.4 * (4 + Math.floor(res * smooth(level, 0.4, 0.8, 300))));
  const jitter = level <= 5 ? 0 : smooth(level, 0, 12, 150);
  // Open slots are the fewest that let a careless player (solver.js
  // runCasual) clear the level this often. Everyone can do better by
  // planning; the rest is what the extra-slot rescue is for.
  let target = level <= 3 ? 1 : level <= 10 ? 0.6 : smooth(level, 0.45, 0.25, 250);
  if (boss) target -= 0.15;
  else if (piece.kind === 'pattern') target -= 0.05;
  const minSlots = level <= 10 ? MIN_SLOTS : 2;
  return { level, piece, boss, res, lanes, cmin, cmax, jitter, target, minSlots };
}

/** Coins for a clear with `stars` (0 = none, e.g. skipped). */
export function coinsFor(level, stars, boss = level % LEVELS_PER_COLLECTION === 0) {
  if (stars <= 0) return 0;
  const base = 10 + Math.min(30, Math.floor(level / 10));
  return Math.round(base * [0, 0.5, 0.75, 1][stars] * (boss ? 2 : 1));
}

/** Stars from the number of rescues (extra slots) used to clear. */
export function starsFor(rescues) {
  return rescues <= 0 ? 3 : rescues === 1 ? 2 : 1;
}
