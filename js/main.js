// Chroma Chisel — game controller: screens, game flow, economy and ad placements.
// Plain ES modules: open index.html from any static web server, no build step.

import { Capacitor, App, StatusBar, Style, SplashScreen, DEV } from './services/native.js';
import { Sim } from './core/sim.js';
import { buildLevel, pictureFor } from './core/generator.js';
import { findHint } from './core/solver.js';
import { collectionFor, coinsFor, starsFor, LEVELS_PER_COLLECTION } from './core/difficulty.js';
import { collectionLevels, collectionSummary } from './core/progress.js';
import { COLORS } from './core/palette.js';
import { Stage } from './render/stage.js';
import { Ambient } from './render/ambient.js';
import { drawPicture } from './render/thumb.js';
import { Save } from './services/storage.js';
import { Sfx } from './services/audio.js';
import { Haptic } from './services/haptics.js';
import { AdManager } from './services/ads.js';
import { Store } from './services/iap.js';
import { Analytics } from './services/analytics.js';
import { AD_RULES, ECONOMY, IAP, APP, TICK_MS } from './config.js';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const sfx = new Sfx();
const ambient = new Ambient($('#ambient'));
const stage = new Stage($('#stage'), { onLane: handleLane, onLocked: () => openUnlock(), onSlot: handleSlot });

let level = null; // buildLevel() output for the level being played
let sim = null;
let rescues = 0; // extra slots opened this attempt
let ended = null; // null | 'won' | 'stuck'
let screen = 'home';
let busy = false; // an ad or transition is in progress
let returnTo = 'home';
let galIndex = 0; // collection shown in the gallery
let acc = 0; // tick accumulator (ms)
let tutorial = false;
let tutorialDeploys = 0;

const ads = new AdManager({
  save: Save,
  onBannerHeight: (h) => {
    document.documentElement.style.setProperty('--banner-h', `${Math.round(h)}px`);
    requestAnimationFrame(() => stage.resize());
  },
  onAdOpen: () => { busy = true; sfx.ctx?.suspend(); },
  onAdClose: () => { busy = false; if (Save.data.sound) sfx.ctx?.resume(); },
});

const store = new Store({
  onRemoveAds: () => {
    if (Save.data.adsRemoved) return;
    Save.update((d) => { d.adsRemoved = true; });
    ads.onAdsRemoved();
    refreshNoAdsButtons();
    toast('Ads removed — thank you! ✨');
  },
  onCoins: (n) => addCoins(n),
});

// ── Boot ────────────────────────────────────────────────────────────────────

async function boot() {
  await Save.load();
  sfx.enabled = Save.data.sound;
  Haptic.enabled = Save.data.haptics;
  stage.symbols = Save.data.symbols;
  buildMosaic();
  applyTheme(collectionFor(Save.data.level));
  refreshHome();
  refreshCoins(false);
  refreshNoAdsButtons();
  refreshHintCount();
  $('#set-version').textContent = `${APP.name} v${APP.version}`;

  bindUi();
  requestAnimationFrame(loop);

  if (Capacitor.isNativePlatform()) {
    StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
    if (Capacitor.getPlatform() === 'android') StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
    App.addListener('backButton', onBackButton);
    App.addListener('appStateChange', ({ isActive }) => { if (isActive) refreshHome(); });
    SplashScreen.hide().catch(() => {});
  }

  await ads.init();
  await store.init();
  $('#set-privacy').hidden = !ads.privacyOptionsRequired;
  maybeShowBanner();
}

// ── Main loop: the game runs in real time ───────────────────────────────────

let last = performance.now();
let paused = false;

const anyModal = () => $$('.modal').some((m) => !m.hidden);
const running = () => sim && !ended && !busy && screen === 'game' && !anyModal();

function loop(now) {
  const dt = Math.min(50, now - last);
  last = now;
  if (!paused) {
    ambient.frame(now, dt);
    if (screen === 'game') {
      if (running()) {
        acc += dt;
        for (let n = 0; acc >= TICK_MS && n < 3 && running(); n++) {
          acc -= TICK_MS;
          step();
        }
        if (acc > TICK_MS * 3) acc = 0;
      }
      stage.frame(now, dt);
    }
  }
  requestAnimationFrame(loop);
}
document.addEventListener('visibilitychange', () => { paused = document.hidden; last = performance.now(); });
window.addEventListener('resize', () => { ambient.resize(); stage.resize(); });

function step() {
  const events = sim.tick();
  if (events.length) {
    stage.chips(events);
    const e = events[events.length - 1];
    sfx.chip(sim.chCount[e.id] - e.left, e.slot);
    if (events.some((x) => x.done)) {
      sfx.done();
      Haptic.light();
      if (tutorial) setTimeout(tutorialNudge, 350);
    }
    refreshHud();
  }
  if (sim.solved) {
    ended = 'won';
    onSolved();
  } else if (sim.stuck) {
    ended = 'stuck';
    onStuck();
  }
}

// ── Screens & theming ───────────────────────────────────────────────────────

function applyTheme(col) {
  const root = document.documentElement.style;
  root.setProperty('--accent', col.accent);
  root.setProperty('--accent2', col.accent2);
  document.querySelector('meta[name=theme-color]').setAttribute('content', col.bg[0]);
  ambient.setTheme(col);
}

function showScreen(name) {
  screen = name;
  $$('.screen').forEach((el) => el.classList.toggle('active', el.id === name));
  if (name === 'home') { refreshHome(); applyTheme(collectionFor(Save.data.level)); }
  maybeShowBanner();
}

function maybeShowBanner() {
  if (Save.data.level >= AD_RULES.bannerFirstLevel) ads.showBanner();
}

/** The logo: a little mosaic heart whose tiles chip away and come back. */
function buildMosaic() {
  const rows = ['.RR.KK.', 'RRRKKKK', 'RRYYKKP', 'ORYYSPP', '.OGGSP.', '..GGS..', '...G...'];
  const map = { R: 'R', K: 'K', Y: 'Y', O: 'O', G: 'G', S: 'S', P: 'P' };
  let html = '';
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') { html += '<i class="empty"></i>'; return; }
    const d = ((x + y) * 0.18 + (x % 2) * 0.07).toFixed(2);
    html += `<i style="--c:${COLORS[map[ch]].hex};--d:${d}s"></i>`;
  }));
  $('#logo-mosaic').innerHTML = html;
}

function clearedCount() {
  let n = 0;
  const s = Save.data.stars;
  for (let i = 0; i < s.length; i++) if (s[i] > '0') n++;
  return n;
}

function refreshHome() {
  const d = Save.data;
  const col = collectionFor(d.level);
  let painted = 0;
  for (const L of collectionLevels(col.index)) if (Save.starsFor(L) > 0) painted++;
  $('#home-level').textContent = d.level;
  $('#home-col').textContent = col.title;
  $('#home-col-num').textContent = col.number;
  $('#home-col-done').textContent = painted;
  $('#home-col-bar').style.width = `${(painted / LEVELS_PER_COLLECTION) * 100}%`;
  $('#home-stars').textContent = d.totalStars.toLocaleString();
  $('#home-gallery').textContent = clearedCount().toLocaleString();
  $('#daily-dot').classList.toggle('on', canClaimDaily());
  requestAnimationFrame(() => drawPicture($('#home-next'), pictureFor(d.level), { mode: 'silhouette' }));
}

function refreshCoins(bump = true) {
  $$('[data-coin-pill]').forEach((el) => {
    el.querySelector('.coin-val').textContent = Save.data.coins.toLocaleString();
    if (bump) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  });
}

function addCoins(n) {
  Save.update((d) => { d.coins += n; });
  refreshCoins();
  sfx.coin();
}

function spendCoins(n) {
  if (Save.data.coins < n) return false;
  Save.update((d) => { d.coins -= n; });
  refreshCoins();
  return true;
}

function refreshNoAdsButtons() {
  const removed = Save.data.adsRemoved;
  $('#btn-noads').hidden = removed;
  $('#set-noads').hidden = removed;
  const price = store.priceOf(IAP.removeAdsProductId);
  if (price) $('#noads-price').textContent = price;
}

let toastTimer = 0;
function toast(msg, ms = 2200) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

// ── Modals ──────────────────────────────────────────────────────────────────

function openModal(id) {
  $(`#${id}`).hidden = false;
  stage.inputEnabled = false;
}

function closeModal(id) {
  $(`#${id}`).hidden = true;
  if (!anyModal() && sim && ended !== 'won') stage.inputEnabled = true;
}

function openModalId() {
  return $$('.modal').find((m) => !m.hidden)?.id;
}

// ── Gallery ─────────────────────────────────────────────────────────────────

const frontierCollection = () => collectionFor(Save.data.level).index;

function openGallery(index = frontierCollection()) {
  galIndex = Math.max(0, Math.min(index, frontierCollection()));
  renderGallery();
  showScreen('gallery');
}

function renderGallery(dir = 0) {
  const frontier = Save.data.level;
  const col = collectionFor(galIndex * LEVELS_PER_COLLECTION + 1);
  applyTheme(col);
  const sum = collectionSummary(Save.data.stars, galIndex, frontier);
  $('#gal-col').textContent = col.title;
  $('#gal-col-num').textContent = col.number;
  $('#gal-col-stars').textContent = `${sum.earned}/${LEVELS_PER_COLLECTION * 3}`;
  $('#gal-total').textContent = clearedCount().toLocaleString();
  $('#gal-stars').textContent = Save.data.totalStars.toLocaleString();
  $('#gal-prev').disabled = galIndex === 0;
  $('#gal-next').disabled = galIndex >= frontierCollection();

  const levels = collectionLevels(galIndex);
  const grid = $('#gal-grid');
  grid.innerHTML = levels.map((L, k) => {
    const boss = k === LEVELS_PER_COLLECTION - 1 ? '<span class="tag">★ BOSS</span>' : '';
    const st = Save.starsFor(L);
    const name = st > 0 ? pictureFor(L).name : L > frontier ? '?' : `Level ${L}`;
    const pos = k === 8 ? ' style="grid-column:2"' : '';
    if (L > frontier) return `<div class="gal-cell locked" role="listitem"${pos} aria-label="Level ${L}, locked"><div class="fr"><canvas data-l="${L}" data-mode="silhouette"></canvas></div><span class="cap">Level ${L}</span><span class="s"></span>${boss}</div>`;
    if (L === frontier) return `<button class="gal-cell current" data-play="${L}" role="listitem"${pos} aria-label="Level ${L}, play"><div class="fr"><canvas data-l="${L}" data-mode="silhouette"></canvas></div><span class="play">PLAY</span><span class="cap">Level ${L}</span><span class="s"></span>${boss}</button>`;
    if (st === 0) return `<button class="gal-cell skipped" data-play="${L}" role="listitem"${pos} aria-label="Level ${L}, skipped, replay"><div class="fr"><canvas data-l="${L}" data-mode="ghost"></canvas></div><span class="play">REPLAY</span><span class="cap">Skipped</span><span class="s"></span>${boss}</button>`;
    const stars = [0, 1, 2].map((i) => `<i class="${i < st ? 'on' : ''}"></i>`).join('');
    return `<button class="gal-cell" data-art="${L}" role="listitem"${pos} aria-label="${name}, ${st} stars"><div class="fr"><canvas data-l="${L}" data-mode="art"></canvas></div><span class="cap">${name}</span><span class="s">${stars}</span>${boss}</button>`;
  }).join('');
  requestAnimationFrame(() => {
    for (const c of grid.querySelectorAll('canvas')) drawPicture(c, pictureFor(Number(c.dataset.l)), { mode: c.dataset.mode });
  });
  grid.classList.remove('from-left');
  if (dir) {
    grid.style.animation = 'none';
    void grid.offsetWidth;
    grid.style.animation = '';
    if (dir < 0) grid.classList.add('from-left');
  }
  const all = levels.every((L) => Save.starsFor(L) > 0);
  $('#gal-hint').textContent = all ? `${col.title} is complete! Every piece is on the wall. ✨` : 'Tap a finished artwork to admire it or replay it.';
  $('#gal-play').textContent = `Continue · Level ${frontier}`;
}

function pageGallery(delta) {
  const next = galIndex + delta;
  if (next < 0 || next > frontierCollection()) return;
  galIndex = next;
  sfx.click();
  Haptic.light();
  renderGallery(delta);
}

function bindGallerySwipe() {
  const wrap = $('.gal-wall');
  let x0 = null, y0 = 0;
  wrap.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; });
  wrap.addEventListener('pointerup', (e) => {
    if (x0 == null) return;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) pageGallery(dx < 0 ? 1 : -1);
  });
}

function openArt(L) {
  const pic = pictureFor(L);
  const col = collectionFor(L);
  $('#art-title').textContent = pic.name;
  $('#art-sub').textContent = `Level ${L} · ${col.title}`;
  const st = Save.starsFor(L);
  $$('#art-stars i').forEach((el, k) => el.classList.toggle('on', k < st));
  $('#art-play').dataset.level = L;
  $('#art-play').textContent = st < 3 ? `Replay for ${st + 1 === 3 ? '3' : 'more'} ★` : 'Replay';
  openModal('m-art');
  requestAnimationFrame(() => drawPicture($('#art-canvas'), pic));
}

// ── Level flow ──────────────────────────────────────────────────────────────

function startLevel(L, from = screen === 'game' ? returnTo : screen) {
  returnTo = from === 'gallery' ? 'gallery' : 'home';
  level = buildLevel(L);
  const col = collectionFor(L);
  applyTheme(col);
  $('#g-level').textContent = L;
  const sub = $('#g-sub');
  sub.textContent = level.kind === 'boss' ? `★ ${level.name} · Boss` : level.name;
  sub.classList.toggle('boss', level.kind === 'boss');
  // Skipping only makes sense at the frontier; replays have nothing to skip to.
  $('#btn-skip').hidden = L < Save.data.level;
  tutorial = L === 1 && !Save.data.seen.tutorial;
  tutorialDeploys = 0;
  showScreen('game');
  resetAttempt();
  showIntro(L);
  Analytics.track('level_start', { level: L, w: level.w, h: level.h, slots: level.slots, lanes: level.lanes.length });
}

function resetAttempt() {
  sim = new Sim(level);
  rescues = 0;
  ended = null;
  acc = 0;
  requestAnimationFrame(() => {
    stage.setLevel(level, sim, collectionFor(level.level));
    stage.inputEnabled = true;
    if (tutorial) tutorialNudge();
  });
  refreshHud();
}

function restartLevel() {
  if (!level) return;
  Analytics.track('level_restart', { level: level.level, progress: progress() });
  resetAttempt();
}

const progress = () => (sim ? (sim.total - sim.remaining) / sim.total : 0);

function refreshHud() {
  if (!sim) return;
  $('#g-progress').textContent = `${Math.floor(progress() * 100)}%`;
  const stars = starsFor(rescues);
  $$('#live-stars i').forEach((el, k) => el.classList.toggle('off', k >= stars));
  const active = sim.activeCount;
  $('#g-slots').textContent = `${active}/${sim.slotCount}`;
  $('#g-slots-pill').classList.toggle('full', active >= sim.slotCount);
}

let introTimer = 0;
function showIntro(L) {
  const intros = {
    1: 'Tap a chisel to send it to a slot.<br>It fires <b>straight up</b> and chips its <b>own colour</b>.',
    2: 'Chisels only hit the <b>lowest pixel</b> in each column. Darker pixels have something below them.',
    4: 'Three lanes now. Pick chisels whose colour is <b>at the bottom</b> of a column.',
    16: 'Fewer open slots from here: <b>plan your picks</b>. Tap a 🔒 slot if you need more room.',
  };
  let html = null;
  if (intros[L] && !Save.data.seen[`intro${L}`]) {
    html = intros[L];
    Save.update((d) => { d.seen[`intro${L}`] = true; });
  } else if (level.kind === 'boss') {
    html = '<b>Masterpiece level!</b> A bigger canvas and bonus coins.';
  }
  const el = $('#intro-toast');
  clearTimeout(introTimer);
  if (!html) { el.hidden = true; return; }
  el.innerHTML = html;
  el.hidden = false;
  introTimer = setTimeout(() => { el.hidden = true; }, L === 1 ? 9000 : 5000);
}

/** Level 1 walk-through: point at a good chisel whenever a slot is free. */
function tutorialNudge() {
  if (!tutorial || ended || !sim || sim.freeSlot() < 0 || stage.hint) return;
  if (tutorialDeploys >= 4) return;
  const h = findHint(sim, level.order);
  if (h?.type === 'lane') stage.showHint({ type: 'lane', lane: h.lane, finger: true });
}

function handleLane(l) {
  if (busy || !sim || ended) return;
  sfx.unlock();
  const id = sim.front(l);
  if (id < 0) { sfx.blocked(); return; }
  if (sim.freeSlot() < 0) {
    sfx.blocked();
    Haptic.warning();
    stage.shake();
    toast(sim.slotCount < 8 ? 'All slots are busy. Wait for a chisel to finish, or tap 🔒 for one more.' : 'All slots are busy');
    return;
  }
  const r = sim.deploy(l);
  stage.deployed(l, r.slot, id);
  stage.showHint(null);
  sfx.deploy();
  Haptic.light();
  if (!sim.canWork(id)) {
    sfx.stall();
    if (!Save.data.seen.stallTip && level.level > 1) {
      Save.update((d) => { d.seen.stallTip = true; });
      toast(`${COLORS[level.keys[sim.chColor[id]]].name} is blocked for now: something is below it. That chisel waits in its slot until it has a clear shot.`, 3600);
    }
  }
  if (tutorial) {
    tutorialDeploys++;
    setTimeout(tutorialNudge, 400);
  }
  if (level.level === 1 && tutorialDeploys >= 2) $('#intro-toast').hidden = true;
  refreshHud();
}

function handleSlot(s) {
  if (!sim || ended) return;
  const id = sim.slots[s];
  if (id < 0) return;
  const name = COLORS[level.keys[sim.chColor[id]]].name;
  if (!sim.canWork(id)) toast(`Waiting for ${name} pixels to get a clear shot from below`);
  else toast(`${name}: ${sim.chLeft[id]} to go`);
}

async function onSolved() {
  const L = level.level;
  stage.inputEnabled = false;
  $('#intro-toast').hidden = true;
  const stars = starsFor(rescues);
  const replay = L < Save.data.level;
  const prev = Save.starsFor(L);
  // First clears pay in full; replays pay only for the stars they add.
  const coins = replay ? Math.max(0, coinsFor(L, stars) - coinsFor(L, prev)) : coinsFor(L, stars);
  Save.update((d) => {
    d.level = Math.max(d.level, L + 1);
    d.coins += coins;
    Save.recordStars(L, stars);
    if (L === 1) d.seen.tutorial = true;
  });
  tutorial = false;
  Analytics.track(replay ? 'level_replay_complete' : 'level_complete', { level: L, stars, prev, rescues, ticks: sim.ticks });

  await sleep(480);
  const dur = stage.celebrate();
  sfx.win();
  Haptic.success();
  await sleep(dur);
  if (screen !== 'game' || level.level !== L) return;

  $('#win-title').textContent = ['Nice!', 'Lovely!', 'Masterpiece!'][stars - 1];
  $('#win-name').textContent = level.kind === 'boss' ? `★ ${level.name}` : level.name;
  $('#win-coins').textContent = coins;
  $('#win-reward').hidden = coins === 0;
  const best = $('#win-best');
  best.hidden = !replay && stars === 3;
  best.classList.toggle('muted', stars <= prev && replay);
  if (replay) best.textContent = stars > prev ? `New best! ${prev}★ → ${stars}★` : `Your best: ${prev}★`;
  else if (stars < 3) best.textContent = 'Clear it without extra slots for 3★';
  $('#win-retry').hidden = stars === 3;
  const dbl = $('#win-double');
  dbl.hidden = coins === 0;
  dbl.disabled = !ads.canShowRewarded;
  dbl.innerHTML = '<span class="ad-badge">AD</span> Double coins';
  dbl.dataset.coins = coins;
  $$('#win-stars i').forEach((el) => el.classList.remove('on'));
  openModal('m-win');
  requestAnimationFrame(() => drawPicture($('#win-art'), pictureFor(L)));
  refreshCoins();
  $$('#win-stars i').forEach((el, k) => {
    if (k < stars) setTimeout(() => { el.classList.add('on'); sfx.tone(880 + k * 220, 0.25, { vol: 0.06 }); Haptic.light(); }, 350 + k * 220);
  });
  maybeShowBanner();
}

async function onStuck() {
  stage.shake();
  sfx.fail();
  Haptic.warning();
  Analytics.track('level_stuck', { level: level.level, progress: progress(), slots: sim.slotCount, rescues });
  await sleep(700);
  if (ended !== 'stuck' || screen !== 'game') return;
  $('#stuck-pct').textContent = `${Math.floor(progress() * 100)}%`;
  refreshSlotOffers();
  openModal('m-stuck');
}

const slotCost = () => ECONOMY.extraSlotCosts[Math.min(rescues, ECONOMY.extraSlotCosts.length - 1)];

function refreshSlotOffers() {
  $$('.slot-cost').forEach((el) => { el.textContent = slotCost(); });
  $('#stuck-ad').disabled = !ads.canShowRewarded;
  $('#unlock-ad').disabled = !ads.canShowRewarded;
  $('#stuck-coins').disabled = Save.data.coins < slotCost();
  $('#unlock-coins').disabled = Save.data.coins < slotCost();
}

function openUnlock() {
  if (!sim || ended || busy) return;
  if (sim.slotCount >= 8) return toast('Every slot is already open');
  refreshSlotOffers();
  openModal('m-unlock');
}

/** The rescue: one more slot for this attempt (costs a star). */
async function unlockSlot(method, modalId) {
  if (!sim || sim.slotCount >= 8) return;
  if (method === 'ad') {
    if (!(await rewarded('extra_slot'))) return;
  } else {
    const cost = slotCost();
    if (!spendCoins(cost)) return toast('Not enough coins');
    Analytics.track('slot_bought', { level: level.level, cost });
  }
  sim.addSlot();
  rescues++;
  closeModal(modalId);
  if (ended === 'stuck') ended = null;
  stage.slotsChanged();
  sfx.unlockSlot();
  Haptic.success();
  refreshHud();
  Analytics.track('slot_unlocked', { level: level.level, method, rescues });
  toast('Slot unlocked! Pick your next chisel.');
}

async function nextLevel() {
  if (busy) return;
  closeModal('m-win');
  const done = level.level;
  await ads.onLevelComplete(done);
  startLevel(Save.data.level > done ? done + 1 : done);
}

// ── Hints & shop ────────────────────────────────────────────────────────────

function refreshHintCount() {
  const n = Save.data.hints;
  const badge = $('#hint-count');
  badge.textContent = n > 0 ? n : '+';
  badge.classList.toggle('empty', n <= 0);
}

function addHints(n) {
  Save.update((d) => { d.hints += n; });
  refreshHintCount();
  refreshShop();
}

/** Spend one hint: highlight the chisel to play next. */
function useHint() {
  if (!sim || ended || screen !== 'game') return false;
  const h = findHint(sim, level.order);
  if (!h) return false;
  if (h.type === 'wait') {
    toast('Let your chisels work. A slot will free up soon.');
    return false;
  }
  if (h.type === 'none') {
    toast('No way through with these slots. Open one more!');
    openUnlock();
    return false;
  }
  if (Save.data.hints <= 0) { openShop('hint'); return false; }
  stage.showHint({ type: 'lane', lane: h.lane });
  Save.update((d) => { d.hints -= 1; });
  refreshHintCount();
  sfx.hint();
  Haptic.medium();
  Analytics.track('hint_used', { level: level.level });
  return true;
}

let shopContext = 'coins';
function openShop(context) {
  shopContext = context;
  const outOfHints = context === 'hint';
  $('#shop-title').textContent = outOfHints ? 'Out of hints' : 'Shop';
  $('#shop-sub').textContent = outOfHints
    ? 'Grab more hints. Each one lights up the chisel to play next.'
    : 'Stock up on hints. Each one lights up the chisel to play next.';
  refreshShop();
  openModal('m-shop');
}

function refreshShop() {
  $('#shop-hints').textContent = Save.data.hints;
  $('#shop-coins').textContent = Save.data.coins.toLocaleString();
  const base = ECONOMY.hintPacks[0].cost / ECONOMY.hintPacks[0].hints;
  $('#shop-packs').innerHTML = ECONOMY.hintPacks
    .map((p, k) => {
      const save = Math.round((1 - p.cost / (p.hints * base)) * 100);
      const tag = save > 0 ? `<span class="tag">SAVE ${save}%</span>` : '';
      return `<button class="pack" data-pack="${k}" ${Save.data.coins < p.cost ? 'disabled' : ''}>${tag}<span class="n">💡×${p.hints}</span><span class="c"><span class="coin-ico"></span>${p.cost}</span></button>`;
    })
    .join('');
  $('#shop-ad').disabled = !ads.canShowRewarded;
}

function afterShopGain() {
  if (shopContext === 'hint' && screen === 'game' && sim && !ended) {
    closeModal('m-shop');
    useHint();
  }
}

// ── Daily gift ──────────────────────────────────────────────────────────────

const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
function canClaimDaily() {
  return Save.data.daily.last !== dayKey();
}
function nextStreak() {
  const { last, streak } = Save.data.daily;
  const y = new Date();
  y.setDate(y.getDate() - 1);
  return last === dayKey(y) ? streak + 1 : 1;
}
function dailyAmount(streak) {
  const list = ECONOMY.dailyRewards;
  return list[(streak - 1) % list.length];
}

function openDaily() {
  const claimable = canClaimDaily();
  const streak = claimable ? nextStreak() : Save.data.daily.streak;
  const todayIdx = (streak - 1) % 7;
  $('#daily-grid').innerHTML = ECONOMY.dailyRewards
    .map((amt, k) => {
      const cls = k < todayIdx || (!claimable && k === todayIdx) ? 'done' : k === todayIdx ? 'today' : '';
      return `<div class="daily-day ${cls}">Day ${k + 1}<b><span class="coin-ico"></span> ${amt}</b></div>`;
    })
    .join('');
  $('#daily-claim').disabled = !claimable;
  $('#daily-double').disabled = !claimable || !ads.canShowRewarded;
  $('#daily-claim').textContent = claimable ? `Claim ${dailyAmount(streak)}` : 'Come back tomorrow';
  openModal('m-daily');
}

function claimDaily(multiplier) {
  const streak = nextStreak();
  const amount = dailyAmount(streak) * multiplier;
  Save.update((d) => { d.daily = { last: dayKey(), streak }; });
  addCoins(amount);
  toast(`+${amount} coins · Day ${streak} streak`);
  closeModal('m-daily');
  refreshHome();
}

// ── Android back button ─────────────────────────────────────────────────────

function leaveGame() {
  if (returnTo === 'gallery') openGallery(collectionFor(level.level).index);
  else showScreen('home');
}

function onBackButton() {
  const open = openModalId();
  if (open && open !== 'm-win' && open !== 'm-stuck') return closeModal(open);
  if (screen === 'game' && !open) return leaveGame();
  if (screen === 'gallery' && !open) return showScreen('home');
  if (screen === 'home' && !open) App.minimizeApp();
}

// ── UI bindings ─────────────────────────────────────────────────────────────

async function rewarded(placement) {
  if (busy) return false;
  const ok = await ads.showRewarded(placement);
  if (!ok) toast('No reward — the video didn’t finish');
  return ok;
}

function bindUi() {
  const on = (sel, fn) => $(sel).addEventListener('click', (e) => { sfx.unlock(); fn(e); });
  document.addEventListener('pointerdown', () => sfx.unlock(), { once: true });
  $$('.btn, .icon-btn, .tool').forEach((b) => b.addEventListener('click', () => sfx.click()));
  $$('[data-close]').forEach((b) => b.addEventListener('click', () => closeModal(b.closest('.modal').id)));

  on('#btn-play', () => startLevel(Save.data.level, 'home'));
  on('#btn-back', leaveGame);
  on('#btn-gallery', () => openGallery());
  on('#btn-gallery-back', () => showScreen('home'));
  on('#g-title', () => { if (!busy) openGallery(collectionFor(level.level).index); });
  on('#gal-prev', () => pageGallery(-1));
  on('#gal-next', () => pageGallery(1));
  on('#gal-play', () => startLevel(Save.data.level, 'gallery'));
  $('#gal-grid').addEventListener('click', (e) => {
    const cell = e.target.closest('[data-play], [data-art]');
    if (!cell) return;
    sfx.unlock();
    sfx.click();
    if (cell.dataset.play) startLevel(Number(cell.dataset.play), 'gallery');
    else openArt(Number(cell.dataset.art));
  });
  bindGallerySwipe();
  on('#art-play', (e) => { closeModal('m-art'); startLevel(Number(e.currentTarget.dataset.level), 'gallery'); });

  on('#win-retry', () => { closeModal('m-win'); startLevel(level.level); });
  on('#win-gallery', () => { closeModal('m-win'); openGallery(collectionFor(level.level).index); });
  on('#btn-settings', () => {
    $('#set-sound').checked = Save.data.sound;
    $('#set-haptics').checked = Save.data.haptics;
    $('#set-symbols').checked = Save.data.symbols;
    $('#set-reset').textContent = 'Reset progress';
    openModal('m-settings');
  });
  on('#btn-daily', openDaily);
  on('#btn-noads', () => openModal('m-noads'));
  on('#set-noads', () => { closeModal('m-settings'); openModal('m-noads'); });

  on('#btn-restart', () => { if (ended !== 'won') restartLevel(); });
  on('#btn-hint', () => {
    if (!sim || ended || busy) return;
    if (Save.data.hints > 0) useHint();
    else {
      const h = findHint(sim, level.order);
      if (h?.type === 'wait') return toast('Let your chisels work. A slot will free up soon.');
      openShop('hint');
    }
  });
  $$('[data-coin-pill]').forEach((el) => el.addEventListener('click', () => { sfx.unlock(); sfx.click(); openShop('coins'); }));
  $('#shop-packs').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-pack]');
    if (!btn) return;
    const pack = ECONOMY.hintPacks[Number(btn.dataset.pack)];
    if (!spendCoins(pack.cost)) return toast('Not enough coins');
    addHints(pack.hints);
    sfx.coin();
    Analytics.track('hints_bought', { hints: pack.hints, cost: pack.cost });
    toast(`+${pack.hints} hint${pack.hints > 1 ? 's' : ''}`);
    afterShopGain();
  });
  on('#shop-ad', async () => {
    if (!(await rewarded('hint'))) return;
    addHints(1);
    toast('+1 hint');
    afterShopGain();
  });
  on('#btn-skip', () => { if (sim && ended !== 'won') { $('#skip-ad').disabled = !ads.canShowRewarded; openModal('m-skip'); } });
  on('#skip-ad', async () => {
    if (!(await rewarded('skip'))) return;
    closeModal('m-skip');
    Analytics.track('level_skip', { level: level.level });
    Save.update((d) => { d.level = Math.max(d.level, level.level + 1); });
    startLevel(Save.data.level);
  });

  on('#win-next', nextLevel);
  on('#win-double', async (e) => {
    const btn = e.currentTarget;
    const coins = Number(btn.dataset.coins || 0);
    if (await rewarded('double_coins')) {
      addCoins(coins);
      $('#win-coins').textContent = coins * 2;
      btn.disabled = true;
      btn.textContent = 'Doubled! ✓';
    }
  });

  on('#stuck-ad', () => unlockSlot('ad', 'm-stuck'));
  on('#stuck-coins', () => unlockSlot('coins', 'm-stuck'));
  on('#stuck-retry', () => { closeModal('m-stuck'); restartLevel(); });
  on('#unlock-ad', () => unlockSlot('ad', 'm-unlock'));
  on('#unlock-coins', () => unlockSlot('coins', 'm-unlock'));

  on('#daily-claim', () => claimDaily(1));
  on('#daily-double', async () => { if (await rewarded('daily_double')) claimDaily(2); });

  on('#noads-buy', async () => {
    const ok = await store.buy(IAP.removeAdsProductId);
    if (ok) closeModal('m-noads');
    else if (!store.available) toast('Store unavailable right now');
  });
  on('#set-restore', async () => {
    toast((await store.restore()) ? 'Purchases restored' : 'Store unavailable right now');
  });
  on('#set-privacy', () => ads.showPrivacyOptions());
  on('#set-reset', (e) => {
    const btn = e.currentTarget;
    if (btn.dataset.armed !== '1') {
      btn.dataset.armed = '1';
      btn.textContent = 'Tap again to confirm';
      setTimeout(() => { btn.dataset.armed = ''; btn.textContent = 'Reset progress'; }, 3000);
      return;
    }
    btn.dataset.armed = '';
    Save.reset();
    refreshHome();
    refreshCoins();
    refreshHintCount();
    applyTheme(collectionFor(1));
    closeModal('m-settings');
    toast('Progress reset');
  });

  $('#set-sound').addEventListener('change', (e) => {
    Save.update((d) => { d.sound = e.target.checked; });
    sfx.enabled = Save.data.sound;
  });
  $('#set-haptics').addEventListener('change', (e) => {
    Save.update((d) => { d.haptics = e.target.checked; });
    Haptic.enabled = Save.data.haptics;
    Haptic.light();
  });
  $('#set-symbols').addEventListener('change', (e) => {
    Save.update((d) => { d.symbols = e.target.checked; });
    stage.symbols = Save.data.symbols;
    stage.dirty = true;
  });
}

boot();

// Dev-only hook for automated play-testing (stripped from production builds).
if (DEV) {
  window.__chisel = {
    get level() { return level; }, get sim() { return sim; }, stage, Save, ads,
    startLevel, handleLane, refreshHud, refreshHome, refreshCoins, refreshHintCount, openGallery, showScreen,
    step, setEnded: (v) => { ended = v; },
  };
}
