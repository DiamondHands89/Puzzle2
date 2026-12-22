# Chroma Chisel: Pixel Art Puzzle

A relaxing pixel-art colouring puzzle for the **web, iOS and Android**. It's plain HTML, CSS and JavaScript with **no build step**: open `index.html` from any web server (GitHub Pages included) and it runs. The phone apps wrap the same files with [Capacitor](https://capacitorjs.com). The second puzzle game from Diamond Hands Development, after [Lumina](https://github.com/DiamondHands89/Puzzle1). Monetised with **AdMob** (banner, interstitial, rewarded) and a **Remove Ads** in-app purchase, and listed on the **Diamond Hub**.

<p align="center">
  <img src="store/screenshots/iphone-6.7/1-home.png" width="180" />
  <img src="store/screenshots/iphone-6.7/2-play.png" width="180" />
  <img src="store/screenshots/iphone-6.7/4-boss.png" width="180" />
  <img src="store/screenshots/iphone-6.7/5-gallery.png" width="180" />
</p>

## The game

Every level is a framed picture made of coloured pixels. Below it sits a shelf of **slots**, and below that, **lanes** of chisels. Each chisel has a colour and a number.

- **Tap the front chisel of a lane** to send it into a free slot.
- A chisel in a slot **chips away pixels of its own colour**, one at a time, counting down. Chisels fire **straight up** from the slots under the picture, so a pixel can only be hit when **nothing is left below it in its column**. Being open at the side or the top doesn't help. Blocked pixels are drawn darker.
- Several chisels **run at the same time**, one per slot. When a chisel's count reaches zero it pops out and frees its slot.
- **Clear every pixel** to finish the artwork. It repaints itself in a sweep and goes up in your gallery.
- **Out of room:** if every open slot is full and none of those chisels can reach a pixel of its colour, you're stuck. A rewarded ad (or coins) unlocks **one more slot** so you can keep going. Each extra slot costs a star on that level.

The shelf always shows at least one padlocked socket, so the extra-slot offer is in view the whole time. It can also be tapped mid-level.

### Levels

- **Endless and fair.** Levels come in collections of 10: six hand-drawn pictures, three generated patterns and a mandala "masterpiece" boss. Six themed collections (Sweet Treats, Garden, Ocean, Critters, Cosmos, Treasure) then come round again as mirror images at higher resolution ("Sweet Treats II", …). Level *N* is the same for every player.
- **Every level is proven clearable.** The generator (`js/core/generator.js`) rasterises the picture, works out how deep every pixel sits, cuts each colour into chisels and deals them into lanes, then simulates a full playthrough before the level is ever shown. Tests check levels 1–300 plus a sample out to 6,000.
- **Difficulty** (`js/core/difficulty.js`) rises slowly. Every picture is hundreds of blocks: from about 250 on level 1 up to 500–1,300 later, as pictures grow from 24×24 to about 40×40; lanes go from 2 to 4, and the lanes stray further from the order the picture peels in. The number of **open slots** is chosen by simulating a careless player: the fewest slots that still let that player clear the level about as often as the level's target. **No level ever opens more than 4 slots for free**; anything more costs a rewarded ad or coins. The first three levels are a gentle start. After that, tapping at random clears only about half the levels. From level 11 some levels open only 2, and every 10th is a tougher masterpiece.
- **Art** is drawn from shapes on a 100×100 canvas (`js/core/art.js`, `js/core/patterns.js`) and rasterised at whatever resolution the level needs, so the same strawberry works at 24×24 and 40×40.

### Look and feel

Glossy bevelled pixels on a paper canvas in a gilded frame. Chips fly along a beam into their chisel, which bounces and counts down inside a progress ring. Faint stains are left where pixels were. There are sparkles, a diagonal repaint when you win, an animated backdrop tinted per collection, procedural WebAudio sound (chips play a pentatonic tune, no audio files) and haptics. Optional **colour symbols** make it colour-blind friendly.

### Retention

Stars per level, a **gallery** of every finished artwork (with silhouettes of what's coming next), coins, a 7-day daily-gift streak, hints, and a first-level walkthrough.

## Monetisation

| Placement | Type | When |
|---|---|---|
| Out of room (stuck) | **Rewarded** +1 slot, or 80/140/220/320 coins | Whenever every slot is full and blocked |
| Padlocked slot | **Rewarded** or coins: unlock a slot early | Any time, mid-level |
| Hint (lights up the chisel to play next) | **Rewarded** +1 hint, or coin packs (1/40, 3/100, 10/280) | When out of hints, or from the shop |
| Artwork finished | **Rewarded** ×2 coins | Every win |
| Skip level | **Rewarded** | Any time |
| Daily gift | **Rewarded** ×2 | Daily |
| Home, gallery and game screens | Adaptive **banner** | From level 3 |
| Between levels | **Interstitial** | Level 6+, at most every 3 levels and every 75s, with a 45s grace period after a rewarded ad |
| Remove Ads | **IAP** (non-consumable) | Home and settings |

Everything is tuned in **`js/config.js`**. See [`docs/MONETIZATION.md`](docs/MONETIZATION.md) for the reasoning and post-launch tuning tips. GDPR/US-state consent (Google UMP) and iOS App Tracking Transparency are handled in `js/services/ads.js`.

## Project layout

```
index.html        the game page (open it from any static web server)
css/styles.css    all styling
assets/icon.svg   app icon / favicon
js/               plain ES modules, loaded straight by the browser
  main.js           screens and game flow
  config.js       ★ ad unit IDs, ad frequency, economy, IAP ids, game speed
  core/           pure game logic (unit-tested, no DOM)
    sim.js          the game: line of fire from below, slots, lanes, ticks, stuck
    generator.js    picture → chisels → lanes, proven clearable by simulation
    solver.js       automatic players: the plan, a no-plan player, a careless one, hints
    difficulty.js   collections, endless difficulty curve, stars, coins
    art.js          36 hand-drawn pictures in 6 collections
    patterns.js     generated rainbows, patchworks, rose windows, landscapes, mandalas
    raster.js       vector shapes → pixel art at any resolution
    palette.js      the 14 game colours (+ colour-blind symbols)
    progress.js     compact per-level star storage
    rng.js          seeded RNG
  render/         canvas renderer, gallery thumbnails, animated background
  services/       ads, IAP, save game, sound, haptics, analytics
    native.js       bridge to the phone: Capacitor plugins in the apps, no-ops on the web
android/          native Android project (Capacitor)
scripts/          copy-web (fills www/ for Capacitor), icon renderer, store screenshots
resources/        source art for `capacitor-assets`
store/            store screenshots
docs/             monetisation, store listing, privacy policy template
```

There is no bundler and no npm import in the game code. Inside the apps, Capacitor injects `window.Capacitor` with every installed plugin under `Capacitor.Plugins`. `js/services/native.js` picks them up from there, and in a normal browser hands back no-ops instead. Keep imports relative (`./x.js`).

## Develop

```bash
npm start          # http://localhost:5173 (any static server works; simulated, clearly labelled ads)
npm test           # engine, generator, solver and hint tests over 300+ levels (needs Node 20+)
```

**Before committing a change to the game, run `npm run stamp`.** It writes a new version onto every file `index.html` loads, so players get the update as soon as GitHub Pages publishes it, instead of old files from their browser's cache. It only edits `index.html`; nothing is built.

Opening `index.html` by double-clicking won't work: browsers block JavaScript modules on `file://` pages. Use a web server, like every other web game.

## Play on the web (GitHub Pages)

**Settings → Pages → Build and deployment → Source: Deploy from a branch → `main` / `(root)`.**

That's all: GitHub serves the files as they are. The site lives at `https://diamondhands89.github.io/Puzzle2/`, which is the address the Diamond Hub links to. On the web, ads and purchases are simulated and clearly labelled. `.github/workflows/ci.yml` runs the tests on every push.

## Ship to the stores

### 1. Native projects

**Android is already set up** in `./android`. It's configured with:

- AdMob app ID wiring: debug builds use Google's test ID, and release builds take yours from a Gradle property (see step 2)
- portrait lock and a dark launch theme, so there's no white flash
- Android 12+ system splash and adaptive icons for every density
- release signing read from `android/keystore.properties`

The current app id is the placeholder **`com.yourstudio.chromachisel`**. It can't be changed after you publish, so set your own before the first upload. Change it in `capacitor.config.json` (`appId`), and in `android/app/build.gradle` (`namespace` and `applicationId`). Then move `android/app/src/main/java/com/yourstudio/chromachisel/MainActivity.java` to the matching package path and update its `package` line.

Every time you change the game, sync it into the native project:

```bash
npm install                # once: the Capacitor CLI and the native plugins
npm run sync               # copy the game into www/, then into android/ (and ios/)
```

Nothing is compiled: `scripts/copy-web.mjs` just copies `index.html`, `css/`, `js/` and `assets/` into `www/`, the folder Capacitor packs into the apps.

To build from the command line, you need JDK 21 and the Android SDK (`ANDROID_HOME`, or `sdk.dir` in `android/local.properties`):

```bash
cd android
./gradlew assembleDebug                      # → app/build/outputs/apk/debug/app-debug.apk
adb install -r app/build/outputs/apk/debug/app-debug.apk
./gradlew bundleRelease -PADMOB_APP_ID=ca-app-pub-XXXXXXXXXXXXXXXX~NNNNNNNNNN
                                             # → app/build/outputs/bundle/release/app-release.aab
```

For signed release builds, copy `android/keystore.properties.example` to `android/keystore.properties`. The comments in that file explain how to create the key. The properties file and `*.jks` keys are git-ignored. Use **Play App Signing** so that losing your upload key isn't fatal.

**iOS** (needs a Mac with Xcode): run `npm run cap:add && npm run assets`, then follow step 2.

To regenerate icons and splash screens after changing the art, run `npm run assets`.

### 2. AdMob

1. Create the app twice (iOS and Android) at [apps.admob.com](https://apps.admob.com), with one Banner, one Interstitial and one Rewarded unit each.
2. Paste the unit IDs into `PRODUCTION_UNITS` in `js/config.js` and set `USE_TEST_ADS = false` for release builds. Never click your own live ads; use test devices.
3. **Android:** the manifest is already wired up. Give release builds your AdMob **app** ID (the one with `~`) in one of these ways:
   - `./gradlew bundleRelease -PADMOB_APP_ID=ca-app-pub-…~…`
   - add `ADMOB_APP_ID=ca-app-pub-…~…` to `android/gradle.properties` or `~/.gradle/gradle.properties`

   If you don't, release builds fall back to Google's test app ID, which serves no paid ads.
4. **iOS:** in `ios/App/App/Info.plist`:
   ```xml
   <key>GADApplicationIdentifier</key>
   <string>ca-app-pub-XXXXXXXXXXXXXXXX~NNNNNNNNNN</string>
   <key>NSUserTrackingUsageDescription</key>
   <string>This lets us show ads that are more relevant to you and keeps Chroma Chisel free.</string>
   ```
   Also add Google's `SKAdNetworkItems` list ([current list](https://developers.google.com/admob/ios/privacy/strategies)).
5. In AdMob → *Privacy & messaging*, create a **GDPR** message and a **US states** message. The app shows them automatically through UMP.
6. Upload `app-ads.txt` (with your publisher id) to the root of the developer website listed in your store pages.

### 3. Remove Ads IAP

```bash
npm i cordova-plugin-purchase && npx cap sync
```

Create a **non-consumable** product `chisel_remove_ads` in App Store Connect and Play Console (and, optionally, consumables `chisel_coins_small` / `chisel_coins_large`). If you use different ids, change them in `js/config.js`. Without the plugin installed, the buttons say the store is unavailable instead of crashing.

### 4. Build and submit

```bash
npm run android    # opens Android Studio (or use ./gradlew bundleRelease, above)
npm run ios        # opens Xcode → Product → Archive → Distribute
```

Store copy, keywords, age-rating answers and data-safety answers are in [`docs/STORE_LISTING.md`](docs/STORE_LISTING.md). A privacy policy template, which both stores require for apps with ads, is in [`docs/PRIVACY_POLICY.md`](docs/PRIVACY_POLICY.md). Screenshots are in `store/screenshots/`. Regenerate them with `npm start` and then `npm run screenshots`.

## Diamond Hub

Chroma Chisel is listed in the Gaming section of the [Diamond Hub](https://github.com/DiamondHands89/Diamond-Hub) as a playable Puzzle game. The card opens the GitHub Pages build above. Its entry lives in the hub's `js/data.js` (id `chroma-chisel`), with cover art in `js/art.js`.

## Regenerating art

`npm run assets` renders `assets/icon.svg` into `resources/*.png` and runs `capacitor-assets`. It needs Playwright (`npm i -D playwright && npx playwright install chromium`).
