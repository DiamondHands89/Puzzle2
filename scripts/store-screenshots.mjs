// Captures App Store / Play Store screenshots from the running dev server.
//   npm start            (in one terminal: a static server on :5173)
//   npm run screenshots  (in another)
// Output: store/screenshots/<device>/*.png
//   iphone-6.7  → 1290×2796 (required size for current App Store listings)
//   android     → 1080×2340

import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const url = process.argv[2] || 'http://localhost:5173/';

const DEVICES = {
  'iphone-6.7': { viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  android: { viewport: { width: 360, height: 780 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
};

// [file, level (null = a screen), fraction of the picture already chiseled]
const SHOTS = [
  ['1-home', 'home', 0],
  ['2-play', 8, 0.3],
  ['3-critters', 35, 0.45],
  ['4-boss', 30, 0.4],
  ['5-gallery', 'gallery', 0],
  ['6-win', 24, 1],
];

const browser = await chromium.launch();
for (const [name, opts] of Object.entries(DEVICES)) {
  const dir = join(root, 'store/screenshots', name);
  mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  await page.goto(url);
  await page.waitForFunction(() => window.__chisel);
  // Store screenshots must not show ads: pretend "Remove Ads" was bought.
  await page.evaluate(async () => {
    const C = window.__chisel;
    const seen = { tutorial: 1, stallTip: 1 };
    for (const k of [1, 2, 4, 16]) seen[`intro${k}`] = 1;
    Object.assign(C.Save.data, { level: 61, coins: 1840, hints: 9, adsRemoved: true, seen, stars: '3'.repeat(60), totalStars: 180, daily: { last: null, streak: 3 } });
    await C.ads.hideBanner();
    C.refreshHome();
    C.refreshCoins(false);
    C.refreshHintCount();
  });
  for (const [file, what, frac] of SHOTS) {
    await page.evaluate(() => document.querySelectorAll('.modal').forEach((m) => { m.hidden = true; }));
    if (what === 'home') {
      await page.evaluate(() => window.__chisel.showScreen('home'));
    } else if (what === 'gallery') {
      await page.evaluate(() => window.__chisel.openGallery(1));
    } else {
      await page.evaluate(async ([L, f]) => {
        const C = window.__chisel;
        const { isDeployed } = await import('./js/core/solver.js');
        if (f === 1) C.Save.data.level = L; // a first clear, so the win sheet shows its coins
        C.startLevel(L, 'home');
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const { sim, level } = C;
        C.setEnded('shot'); // hold the clock while we fast-forward
        const goal = Math.floor(sim.total * f);
        for (let guard = 0; guard < 5000 && sim.total - sim.remaining < goal; guard++) {
          for (const id of level.order) {
            if (sim.freeSlot() < 0) break;
            if (isDeployed(sim, id)) continue;
            if (sim.lanes.findIndex((ids, l) => sim.front(l) === id) < 0) break;
            if (!sim.canWork(id) && sim.working) break;
            sim.deploy(sim.lanes.findIndex((ids, l) => sim.front(l) === id));
          }
          sim.tick();
        }
        // Keep a couple of chisels busy in their slots for the picture.
        for (const id of level.order) {
          if (sim.freeSlot() < 0 || sim.activeCount >= Math.min(3, sim.slotCount)) break;
          const l = sim.lanes.findIndex((ids, k) => sim.front(k) === id);
          if (l >= 0 && sim.canWork(id)) sim.deploy(l);
        }
        C.stage.dirty = true;
        C.refreshHud();
        document.querySelector('#intro-toast').hidden = true;
        if (f === 1) { C.setEnded(null); return; }
        // Freeze the clock mid-chip: a few chips in flight, chisels in slots.
        await new Promise((r) => setTimeout(r, 300));
        for (let k = 0; k < 3; k++) { C.step(); await new Promise((r) => setTimeout(r, 70)); }
      }, [what, frac]);
    }
    await page.waitForTimeout(frac === 1 ? 3400 : what === 'home' || what === 'gallery' ? 900 : 120);
    await page.screenshot({ path: join(dir, `${file}.png`) });
    console.log(`store/screenshots/${name}/${file}.png`);
  }
  await ctx.close();
}
await browser.close();
