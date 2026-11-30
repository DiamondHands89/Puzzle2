// Hand-made artwork, drawn with the shape API in raster.js on a 100×100
// canvas (y points down). Colour keys come from palette.js.
//
// Six collections of six pictures each. Levels fill the rest of every
// 10-level collection with generated patterns (patterns.js).

export const ART = {
  // ── Sweet Treats ──────────────────────────────────────────────────────────
  heart: {
    name: 'Heart',
    draw: (s) => {
      s.heart('R', 50, 50, 44);
      s.ellipse('K', 30, 34, 9, 6, -35);
      s.circle('W', 25, 30, 3.2);
    },
  },
  strawberry: {
    name: 'Strawberry',
    draw: (s) => {
      s.poly('R', [14, 42, 22, 27, 40, 21, 60, 21, 78, 27, 86, 42, 80, 62, 66, 80, 50, 94, 34, 80, 20, 62]);
      s.ellipse('K', 28, 42, 5, 10, 20);
      for (const [x, y] of [[40, 38], [60, 38], [30, 56], [50, 52], [70, 56], [40, 68], [60, 68], [50, 82]]) s.ellipse('Y', x, y, 3.4, 4.4);
      s.poly('G', [26, 28, 36, 14, 46, 22, 50, 10, 54, 22, 64, 14, 74, 28, 60, 30, 50, 26, 40, 30]);
      s.line('G', 50, 16, 55, 3, 6.5);
    },
  },
  cherries: {
    name: 'Cherries',
    draw: (s) => {
      s.path('N', [33, 58, 40, 34, 56, 12], 6);
      s.path('N', [69, 54, 64, 32, 56, 12], 6);
      s.ellipse('G', 70, 16, 16, 7, -18);
      s.line('L', 58, 18, 82, 12, 2.6);
      s.circle('R', 33, 70, 19);
      s.circle('R', 69, 66, 19);
      s.circle('K', 26, 63, 5);
      s.circle('K', 62, 59, 5);
    },
  },
  icecream: {
    name: 'Ice Cream',
    draw: (s) => {
      s.poly('O', [27, 54, 73, 54, 50, 98]);
      for (const k of [0, 1, 2]) {
        s.line('N', 34 + k * 12, 56, 50 + k * 7, 92 - k * 12, 3.2);
        s.line('N', 66 - k * 12, 56, 50 - k * 7, 92 - k * 12, 3.2);
      }
      s.circle('K', 50, 46, 23);
      s.circle('K', 33, 56, 7);
      s.circle('K', 50, 60, 7);
      s.circle('K', 67, 55, 7);
      s.circle('W', 50, 26, 17);
      s.ellipse('S', 38, 40, 3, 5, 30);
      s.circle('R', 50, 10, 8);
      s.line('G', 52, 4, 58, -2, 3);
    },
  },
  cupcake: {
    name: 'Cupcake',
    draw: (s) => {
      s.poly('T', [22, 58, 78, 58, 68, 96, 32, 96]);
      for (const x of [34, 50, 66]) s.line('W', x, 60, x + (x - 50) * -0.15, 94, 4.5);
      s.ellipse('K', 50, 58, 32, 10);
      s.ellipse('K', 50, 46, 26, 11);
      s.ellipse('K', 50, 33, 18, 10);
      s.ellipse('W', 40, 44, 6, 3, -10);
      s.circle('R', 50, 18, 8);
      s.circle('W', 47, 15, 2.5);
      for (const [x, y, c, a] of [[30, 54, 'Y', 30], [62, 42, 'S', -40], [44, 56, 'L', -20], [70, 55, 'Y', 60], [52, 30, 'S', 20], [36, 34, 'L', 50]]) {
        const dx = Math.cos((a * Math.PI) / 180) * 3.5, dy = Math.sin((a * Math.PI) / 180) * 3.5;
        s.line(c, x - dx, y - dy, x + dx, y + dy, 3.2);
      }
    },
  },
  donut: {
    name: 'Donut',
    draw: (s) => {
      s.circle('O', 50, 50, 42);
      s.fill('K', (x, y) => {
        const r = Math.hypot(x - 50, y - 50), a = Math.atan2(y - 50, x - 50);
        return r <= 32 + 4 * Math.sin(a * 7) && r >= 15;
      });
      s.circle(null, 50, 50, 12);
      for (const [a, r, c] of [[10, 25, 'Y'], [60, 22, 'S'], [115, 26, 'W'], [165, 22, 'L'], [215, 26, 'Y'], [262, 22, 'S'], [310, 25, 'W']]) {
        const x = 50 + Math.cos((a * Math.PI) / 180) * r, y = 50 + Math.sin((a * Math.PI) / 180) * r;
        const t = ((a + 70) * Math.PI) / 180;
        s.line(c, x - Math.cos(t) * 3.5, y - Math.sin(t) * 3.5, x + Math.cos(t) * 3.5, y + Math.sin(t) * 3.5, 3.4);
      }
    },
  },

  // ── Garden ────────────────────────────────────────────────────────────────
  daisy: {
    name: 'Daisy',
    draw: (s) => {
      s.line('G', 50, 60, 50, 99, 6);
      s.ellipse('G', 36, 84, 13, 5.5, -30);
      s.ellipse('G', 64, 78, 13, 5.5, 30);
      for (let k = 0; k < 10; k++) {
        const a = (k * 36 * Math.PI) / 180;
        s.ellipse('W', 50 + Math.cos(a) * 21, 38 + Math.sin(a) * 21, 12, 6.5, k * 36);
      }
      s.circle('O', 50, 38, 13);
      s.circle('Y', 50, 38, 9);
    },
  },
  tulip: {
    name: 'Tulip',
    draw: (s) => {
      s.line('G', 50, 50, 50, 99, 6);
      s.ellipse('G', 35, 78, 8, 21, -28);
      s.ellipse('G', 65, 80, 8, 19, 28);
      s.poly('R', [24, 16, 37, 30, 50, 12, 63, 30, 76, 16, 76, 42, 66, 58, 34, 58, 24, 42]);
      s.ellipse('K', 50, 40, 9, 17);
      s.ellipse('W', 32, 32, 2.5, 7, 10);
    },
  },
  mushroom: {
    name: 'Mushroom',
    draw: (s) => {
      s.rect('G', 10, 88, 80, 10, 5);
      s.rect('W', 37, 50, 26, 42, 9);
      s.ellipse('E', 50, 54, 30, 5);
      s.ellipse('R', 50, 50, 44, 36);
      s.rect(null, 0, 52, 100, 4);
      s.rect('W', 37, 54, 26, 38, 9);
      for (const [x, y, r] of [[30, 34, 7], [54, 24, 7.5], [72, 40, 6], [46, 44, 5], [18, 46, 4]]) s.circle('W', x, y, r);
      s.circle('D', 44, 68, 2.6);
      s.circle('D', 56, 68, 2.6);
      s.circle('K', 39, 75, 3);
      s.circle('K', 61, 75, 3);
    },
  },
  cactus: {
    name: 'Cactus',
    draw: (s) => {
      s.rect('G', 39, 16, 22, 58, 11);
      s.rect('G', 18, 32, 11, 24, 5.5);
      s.rect('G', 18, 47, 24, 10, 5);
      s.rect('G', 71, 24, 11, 24, 5.5);
      s.rect('G', 58, 40, 24, 10, 5);
      s.line('L', 46, 24, 46, 66, 2.8);
      s.line('L', 54, 24, 54, 66, 2.8);
      s.poly('O', [28, 74, 72, 74, 65, 99, 35, 99]);
      s.rect('N', 24, 68, 52, 11, 3);
      s.circle('K', 50, 14, 7);
      s.circle('Y', 50, 14, 3);
    },
  },
  ladybug: {
    name: 'Ladybug',
    draw: (s) => {
      s.mirror(() => {
        s.line('D', 44, 14, 36, 3, 3);
        s.circle('D', 35, 3, 3.5);
        s.line('D', 22, 50, 10, 44, 3.5);
        s.line('D', 20, 66, 8, 70, 3.5);
      });
      s.circle('D', 50, 24, 16);
      s.circle('R', 50, 60, 35);
      s.line('D', 50, 28, 50, 95, 4);
      s.mirror(() => {
        s.circle('D', 35, 46, 7.5);
        s.circle('D', 30, 70, 6.5);
        s.circle('D', 42, 84, 5);
        s.circle('W', 44, 19, 3.6);
        s.ellipse('K', 26, 52, 2.5, 4, 30);
      });
    },
  },
  butterfly: {
    name: 'Butterfly',
    draw: (s) => {
      s.mirror(() => {
        s.ellipse('P', 29, 36, 22, 19, -25);
        s.ellipse('K', 33, 68, 15, 14, 25);
        s.circle('Y', 25, 33, 8);
        s.circle('W', 34, 70, 5);
        s.circle('S', 16, 46, 4);
        s.line('D', 47, 22, 38, 8, 2.8);
        s.circle('D', 37, 7, 3.2);
      });
      s.ellipse('D', 50, 52, 5, 30);
    },
  },

  // ── Ocean ─────────────────────────────────────────────────────────────────
  fish: {
    name: 'Fish',
    draw: (s) => {
      s.circle('S', 10, 18, 4.5);
      s.circle('S', 16, 8, 3);
      s.poly('Y', [70, 50, 96, 26, 92, 50, 96, 74]);
      s.poly('Y', [34, 32, 52, 18, 62, 34]);
      s.poly('Y', [40, 68, 56, 80, 58, 66]);
      s.ellipse('O', 44, 50, 33, 23);
      s.ellipse('W', 42, 50, 5.5, 22);
      s.ellipse('W', 60, 50, 4.5, 18);
      s.circle('W', 24, 45, 6.5);
      s.circle('D', 23, 45, 3.3);
      s.line('R', 12, 56, 18, 56, 3);
    },
  },
  whale: {
    name: 'Whale',
    draw: (s) => {
      s.path('S', [40, 34, 40, 22], 4);
      s.circle('S', 31, 17, 5.5);
      s.circle('S', 40, 12, 5.5);
      s.circle('S', 49, 17, 5.5);
      s.poly('B', [74, 56, 92, 32, 98, 44, 90, 56, 99, 68, 86, 66]);
      s.ellipse('B', 46, 60, 38, 24);
      s.ellipse('W', 42, 72, 30, 11);
      s.ellipse('B', 58, 70, 10, 5, -30);
      s.circle('D', 26, 56, 3.6);
      s.circle('K', 28, 66, 3.5);
    },
  },
  octopus: {
    name: 'Octopus',
    draw: (s) => {
      for (const [x, d] of [[22, -1], [36, 1], [50, -1], [64, 1], [78, -1]]) {
        const pts = [];
        for (let y = 50; y <= 94; y += 4) pts.push(x + d * 5 * Math.sin((y - 50) / 7) + (x - 50) * (y - 50) / 70, y);
        s.path('P', pts, 9);
      }
      s.ellipse('P', 50, 38, 31, 29);
      s.mirror(() => {
        s.circle('W', 40, 42, 7.5);
        s.circle('D', 41, 43, 3.8);
        s.circle('K', 30, 52, 4);
      });
      s.circle('K', 40, 20, 4);
      s.circle('K', 62, 18, 5);
      s.circle('K', 70, 32, 3.4);
    },
  },
  turtle: {
    name: 'Turtle',
    draw: (s) => {
      s.ellipse('L', 28, 70, 8, 10, 15);
      s.ellipse('L', 70, 70, 8, 10, -15);
      s.poly('L', [12, 64, 4, 70, 14, 70]);
      s.circle('L', 86, 54, 10);
      s.sector('G', 48, 64, 38, 180, 360);
      s.circle('L', 36, 46, 7.5);
      s.circle('L', 56, 38, 7.5);
      s.circle('L', 68, 54, 6.5);
      s.circle('L', 46, 58, 5);
      s.rect('N', 8, 60, 80, 7, 3.5);
      s.circle('D', 89, 51, 2.8);
      s.circle('K', 85, 58, 2.4);
    },
  },
  jellyfish: {
    name: 'Jellyfish',
    draw: (s) => {
      for (const [x, c, d] of [[28, 'P', 1], [39, 'S', -1], [50, 'P', 1], [61, 'S', -1], [72, 'P', 1]]) {
        const pts = [];
        for (let y = 50; y <= 98; y += 4) pts.push(x + d * 4 * Math.sin((y - 50) / 6), y);
        s.path(c, pts, 6);
      }
      s.sector('K', 50, 50, 36, 180, 360);
      for (const x of [20, 32, 44, 56, 68, 80]) s.circle('K', x, 50, 6.5);
      s.ellipse('W', 36, 30, 8, 4.5, -25);
      s.circle('D', 42, 40, 2.8);
      s.circle('D', 58, 40, 2.8);
    },
  },
  sailboat: {
    name: 'Sailboat',
    draw: (s) => {
      s.fill('S', (x, y) => y > 76 + 3 * Math.sin(x * 0.22) && y < 99, [0, 70, 100, 100]);
      s.line('N', 50, 8, 50, 68, 4);
      s.poly('W', [53, 12, 53, 62, 86, 62]);
      s.poly('Y', [47, 22, 47, 62, 20, 62]);
      s.poly('R', [50, 5, 64, 9, 50, 14]);
      s.poly('N', [12, 66, 88, 66, 76, 84, 24, 84]);
      s.rect('W', 30, 70, 40, 4, 2);
      s.fill('B', (x, y) => y > 86 + 2.5 * Math.sin(x * 0.3 + 1) && y < 99, [0, 80, 100, 100]);
    },
  },

  // ── Critters ──────────────────────────────────────────────────────────────
  cat: {
    name: 'Cat',
    draw: (s) => {
      s.mirror(() => {
        s.poly('O', [14, 46, 20, 6, 48, 28]);
        s.poly('K', [21, 38, 24, 17, 38, 28]);
      });
      s.ellipse('O', 50, 56, 38, 33);
      s.line('N', 50, 25, 50, 36, 4.5);
      s.mirror(() => {
        s.line('N', 41, 27, 43, 36, 4);
        s.ellipse('G', 35, 52, 6.5, 7.5);
        s.ellipse('D', 35, 53, 2.6, 5.5);
        s.line('D', 6, 64, 30, 68, 2.4);
        s.line('D', 8, 74, 30, 72, 2.4);
      });
      s.ellipse('W', 50, 70, 15, 11);
      s.poly('K', [44, 62, 56, 62, 50, 69]);
    },
  },
  chick: {
    name: 'Chick',
    draw: (s) => {
      s.ellipse('Y', 45, 18, 4, 9, -25);
      s.ellipse('Y', 55, 18, 4, 9, 25);
      s.circle('Y', 50, 50, 32);
      s.ellipse('O', 76, 58, 8, 12, 20);
      s.mirror(() => {
        s.circle('D', 38, 44, 4.5);
        s.circle('W', 37, 42.5, 1.8);
        s.circle('K', 30, 56, 5);
      });
      s.poly('O', [43, 52, 57, 52, 50, 61]);
      s.poly('W', [12, 66, 23, 58, 33, 68, 44, 58, 55, 68, 66, 58, 77, 68, 88, 60, 84, 98, 16, 98]);
      s.circle('E', 30, 84, 3);
      s.circle('E', 66, 78, 3);
    },
  },
  penguin: {
    name: 'Penguin',
    draw: (s) => {
      s.mirror(() => s.ellipse('D', 22, 60, 7, 21, 18));
      s.ellipse('D', 50, 54, 30, 42);
      s.ellipse('W', 50, 64, 20, 30);
      s.mirror(() => {
        s.circle('W', 41, 34, 10);
        s.circle('D', 42, 34, 3.6);
        s.circle('K', 35, 44, 4);
        s.ellipse('O', 40, 96, 10, 4);
      });
      s.poly('O', [43, 41, 57, 41, 50, 50]);
      s.rect('R', 25, 52, 50, 8, 4);
      s.rect('R', 58, 54, 9, 20, 3);
      s.rect('W', 58, 70, 9, 3);
    },
  },
  owl: {
    name: 'Owl',
    draw: (s) => {
      s.rect('O', 8, 90, 84, 8, 4);
      s.mirror(() => s.poly('N', [16, 34, 20, 6, 40, 24]));
      s.ellipse('N', 50, 56, 36, 38);
      s.ellipse('W', 50, 70, 21, 22);
      for (const [x, y] of [[42, 64], [58, 64], [50, 74], [42, 84], [58, 84]]) s.poly('E', [x - 4, y, x + 4, y, x, y + 4]);
      s.mirror(() => {
        s.circle('Y', 35, 40, 13);
        s.circle('D', 35, 40, 6.5);
        s.circle('W', 37, 38, 2.4);
        s.ellipse('O', 40, 92, 5, 6);
      });
      s.poly('O', [45, 48, 55, 48, 50, 58]);
    },
  },
  frog: {
    name: 'Frog',
    draw: (s) => {
      s.ellipse('L', 50, 88, 48, 10);
      s.mirror(() => s.circle('G', 31, 32, 14));
      s.ellipse('G', 50, 60, 42, 28);
      s.mirror(() => {
        s.circle('W', 31, 32, 9.5);
        s.circle('D', 32, 33, 4.8);
        s.circle('K', 22, 64, 6);
      });
      s.path('D', [30, 66, 40, 72, 50, 73, 60, 72, 70, 66], 3);
      s.ellipse('L', 50, 82, 18, 5);
    },
  },
  bunny: {
    name: 'Bunny',
    draw: (s) => {
      s.mirror(() => {
        s.ellipse('W', 37, 26, 9, 24, -8);
        s.ellipse('K', 37, 28, 4.5, 16, -8);
      });
      s.circle('W', 50, 64, 31);
      s.mirror(() => {
        s.circle('D', 39, 60, 4);
        s.circle('K', 31, 71, 5);
      });
      s.poly('K', [45, 67, 55, 67, 50, 73]);
      s.path('D', [50, 73, 50, 78], 2.5);
      s.poly('O', [62, 82, 74, 76, 92, 99]);
      s.ellipse('G', 71, 74, 3, 7, -40);
      s.ellipse('G', 77, 71, 3, 7, 10);
    },
  },

  // ── Cosmos ────────────────────────────────────────────────────────────────
  rocket: {
    name: 'Rocket',
    draw: (s) => {
      s.ellipse('O', 50, 86, 10, 13);
      s.ellipse('Y', 50, 84, 5.5, 9);
      s.mirror(() => s.poly('R', [36, 56, 20, 82, 38, 76]));
      s.ellipse('W', 50, 46, 16, 38);
      s.fill('R', (x, y) => y < 22 && ((x - 50) / 16) ** 2 + ((y - 46) / 38) ** 2 <= 1, [30, 0, 70, 30]);
      s.fill('B', (x, y) => y > 58 && y < 64 && ((x - 50) / 16) ** 2 + ((y - 46) / 38) ** 2 <= 1, [30, 50, 70, 70]);
      s.circle('E', 50, 39, 10);
      s.circle('S', 50, 39, 7);
      s.star('Y', 14, 22, 7, 3, 4);
      s.star('W', 86, 44, 6, 2.4, 4);
    },
  },
  planet: {
    name: 'Ringed Planet',
    draw: (s) => {
      const ring = (front) => (x, y) => {
        const a = (-18 * Math.PI) / 180, dx = x - 50, dy = y - 52;
        const u = dx * Math.cos(a) + dy * Math.sin(a), v = -dx * Math.sin(a) + dy * Math.cos(a);
        const e1 = (u / 47) ** 2 + (v / 13) ** 2, e2 = (u / 35) ** 2 + (v / 7.5) ** 2;
        return e1 <= 1 && e2 > 1 && (front ? v > 0 : v <= 0);
      };
      s.fill('Y', ring(false));
      s.circle('P', 50, 52, 28);
      s.fill('K', (x, y) => Math.hypot(x - 50, y - 52) <= 28 && Math.sin((y - 52) * 0.32 + (x - 50) * 0.06) > 0.55);
      s.fill('Y', ring(true));
      s.star('W', 12, 14, 7, 2.8, 4);
      s.star('S', 86, 86, 6, 2.4, 4);
      s.circle('W', 84, 18, 2.6);
    },
  },
  moon: {
    name: 'Sleepy Moon',
    draw: (s) => {
      s.circle('Y', 46, 52, 40);
      s.circle(null, 66, 40, 33);
      s.path('D', [18, 50, 23, 54, 28, 52], 2.6);
      s.circle('K', 24, 62, 4.5);
      s.star('W', 76, 76, 9, 3.8);
      s.star('S', 82, 30, 6, 2.6);
      s.circle('W', 60, 18, 2.6);
    },
  },
  sun: {
    name: 'Sunny',
    draw: (s) => {
      s.star('O', 50, 50, 48, 31, 12, -90);
      s.circle('Y', 50, 50, 29);
      s.mirror(() => {
        s.circle('D', 40, 45, 3.6);
        s.circle('K', 34, 56, 5);
      });
      s.path('D', [40, 60, 45, 64, 50, 65, 55, 64, 60, 60], 3);
    },
  },
  ufo: {
    name: 'Saucer',
    draw: (s) => {
      s.poly('L', [38, 62, 62, 62, 80, 99, 20, 99]);
      s.ellipse('S', 50, 40, 19, 18);
      s.circle('G', 50, 40, 8);
      s.circle('D', 47, 38, 2);
      s.circle('D', 53, 38, 2);
      s.ellipse('E', 50, 54, 42, 12);
      s.ellipse('P', 50, 58, 30, 6);
      for (const x of [26, 50, 74]) s.circle('Y', x, x === 50 ? 56 : 53, 4.5);
      s.star('W', 12, 12, 6, 2.4, 4);
    },
  },
  earth: {
    name: 'Home Planet',
    draw: (s) => {
      s.circle('S', 50, 50, 45);
      s.circle('B', 50, 50, 39);
      s.poly('G', [28, 24, 44, 16, 54, 26, 46, 38, 36, 44, 24, 36]);
      s.poly('G', [56, 46, 72, 38, 84, 50, 76, 70, 62, 74, 58, 60]);
      s.poly('G', [20, 56, 34, 58, 40, 72, 30, 82, 20, 70]);
      s.ellipse('W', 64, 24, 11, 4);
      s.ellipse('W', 40, 62, 9, 3.5);
      s.ellipse('W', 70, 84, 8, 3);
    },
  },

  // ── Treasure ──────────────────────────────────────────────────────────────
  diamond: {
    name: 'Diamond',
    draw: (s) => {
      s.poly('S', [26, 28, 38, 44, 6, 44]);
      s.poly('W', [26, 28, 50, 28, 38, 44]);
      s.poly('S', [50, 28, 62, 44, 38, 44]);
      s.poly('W', [50, 28, 74, 28, 62, 44]);
      s.poly('S', [74, 28, 94, 44, 62, 44]);
      s.poly('B', [6, 44, 38, 44, 50, 94]);
      s.poly('S', [38, 44, 62, 44, 50, 94]);
      s.poly('P', [62, 44, 94, 44, 50, 94]);
      s.star('W', 86, 14, 9, 2.6, 4);
      s.star('Y', 12, 74, 6, 2, 4);
    },
  },
  crown: {
    name: 'Crown',
    draw: (s) => {
      s.rect('P', 8, 80, 84, 15, 7);
      s.mirror(() => s.circle('Y', 12, 94, 4.5));
      s.poly('Y', [14, 34, 32, 56, 50, 28, 68, 56, 86, 34, 80, 80, 20, 80]);
      s.rect('O', 20, 70, 60, 7, 2);
      s.circle('R', 50, 60, 7);
      s.mirror(() => {
        s.circle('B', 31, 63, 5);
        s.circle('W', 14, 30, 5.5);
      });
      s.circle('W', 50, 24, 5.5);
    },
  },
  potion: {
    name: 'Potion',
    draw: (s) => {
      s.rect('S', 41, 22, 18, 22, 3);
      s.circle('S', 50, 64, 31);
      s.fill('K', (x, y) => Math.hypot(x - 50, y - 64) <= 26 && y > 56 + 3 * Math.sin(x * 0.3), [20, 40, 80, 95]);
      s.rect('N', 38, 10, 24, 14, 4);
      s.ellipse('W', 33, 56, 4, 11, 22);
      s.circle('W', 46, 72, 3.6);
      s.circle('W', 58, 82, 3);
      s.circle('P', 56, 68, 4);
      s.star('Y', 82, 22, 7, 2.6, 4);
    },
  },
  key: {
    name: 'Golden Key',
    draw: (s) => {
      s.ring('Y', 28, 50, 24, 12);
      s.circle('R', 28, 50, 7);
      s.rect('Y', 48, 45, 48, 10, 4);
      s.rect('Y', 78, 52, 7, 16, 2);
      s.rect('Y', 89, 52, 6, 11, 2);
      s.star('W', 66, 30, 6, 2.2, 4);
    },
  },
  chest: {
    name: 'Treasure Chest',
    draw: (s) => {
      for (const [x, y] of [[30, 22], [44, 16], [58, 19], [70, 24]]) s.circle('Y', x, y, 7);
      s.circle('R', 38, 26, 5);
      s.poly('S', [52, 22, 58, 28, 52, 34, 46, 28]);
      s.rect('N', 12, 28, 76, 26, 10);
      s.rect('N', 12, 48, 76, 44, 4);
      s.rect('Y', 12, 46, 76, 7);
      s.rect('Y', 20, 28, 8, 64);
      s.rect('Y', 72, 28, 8, 64);
      s.rect('E', 42, 46, 16, 20, 3);
      s.circle('D', 50, 54, 3);
      s.rect('D', 48.5, 54, 3, 7);
      s.star('W', 88, 12, 7, 2.5, 4);
    },
  },
  trophy: {
    name: 'Trophy',
    draw: (s) => {
      s.mirror(() => s.ring('Y', 22, 32, 14, 8));
      s.rect('Y', 24, 12, 52, 22, 4);
      s.ellipse('Y', 50, 32, 26, 24);
      s.rect('Y', 44, 52, 12, 16);
      s.star('W', 50, 32, 12, 5);
      s.rect('N', 30, 70, 40, 10, 3);
      s.rect('N', 22, 79, 56, 13, 4);
      s.rect('Y', 40, 83, 20, 5, 2);
    },
  },
};

/** Six themed collections; each is 10 levels (see difficulty.js). */
export const COLLECTIONS = [
  {
    name: 'Sweet Treats',
    art: ['heart', 'strawberry', 'cherries', 'icecream', 'cupcake', 'donut'],
    palette: ['K', 'R', 'W', 'Y', 'O', 'N'],
    accent: '#ff7ec3', accent2: '#ffd23c',
    bg: ['#2a0f24', '#4a1838', '#3a1a12'],
  },
  {
    name: 'Garden',
    art: ['daisy', 'tulip', 'mushroom', 'cactus', 'ladybug', 'butterfly'],
    palette: ['G', 'L', 'Y', 'W', 'K', 'R', 'P'],
    accent: '#a6dc3a', accent2: '#ff7ec3',
    bg: ['#0b1d12', '#143522', '#1e2a10'],
  },
  {
    name: 'Ocean',
    art: ['fish', 'whale', 'octopus', 'turtle', 'jellyfish', 'sailboat'],
    palette: ['B', 'S', 'T', 'W', 'O', 'P'],
    accent: '#58c1ff', accent2: '#19c4b4',
    bg: ['#061a2e', '#0b3050', '#06303a'],
  },
  {
    name: 'Critters',
    art: ['cat', 'chick', 'penguin', 'owl', 'frog', 'bunny'],
    palette: ['O', 'N', 'Y', 'W', 'D', 'K', 'G'],
    accent: '#ff9634', accent2: '#ffd23c',
    bg: ['#22140a', '#3d2412', '#2e1a18'],
  },
  {
    name: 'Cosmos',
    art: ['rocket', 'planet', 'moon', 'sun', 'ufo', 'earth'],
    palette: ['P', 'B', 'S', 'Y', 'W', 'K'],
    accent: '#9d7bff', accent2: '#58c1ff',
    bg: ['#0c0a26', '#1c1450', '#0a1a3a'],
  },
  {
    name: 'Treasure',
    art: ['diamond', 'crown', 'potion', 'key', 'chest', 'trophy'],
    palette: ['Y', 'R', 'B', 'P', 'S', 'W', 'G'],
    accent: '#ffd23c', accent2: '#ff9634',
    bg: ['#1f1606', '#3a2a0c', '#2a1020'],
  },
];
