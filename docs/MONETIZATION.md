# Monetisation design

Casual puzzle games earn most of their revenue from **rewarded video**. Players choose to watch it, so it pays the highest eCPMs and causes no churn. Interstitials come second, and banners bring in a small, steady amount. Chroma Chisel is built around that order, and around one moment in particular: running **out of room**.

## The core offer: one more slot

Every level has a few open slots and at least one padlocked socket on the shelf, always in view. When every open slot is full and none of those chisels can reach its colour, the level is stuck. The sheet that appears says how far the player got ("62% chiseled") and offers:

| Offer | Cost |
|---|---|
| **+1 slot** | Rewarded video (free) |
| **+1 slot** | Coins: 80, then 140, 220, 320 within the same attempt |
| Restart | Free |

Players can also tap a padlock mid-level to open a slot before they're stuck, with the same two options. Each extra slot costs a star on that level (3★ → 2★ → 1★), so stars stay meaningful and replays have a purpose.

Why this converts: the player is mid-picture, can see the next colour they need, and one slot is visibly locked right next to their full ones. Loss aversion at its strongest, with a single clear ask.

How often it happens is set per level by the generator (`js/core/generator.js`): it simulates a careless player (`runCasual` in `js/core/solver.js`) and opens the fewest slots that let that player clear the level about as often as `target` in `js/core/difficulty.js` asks. No level opens more than 4 slots for free (`MAX_LEVEL_SLOTS`): every slot beyond that is an ad or a purchase. Levels 1–3 are a gentle start. The target is 60% for levels 4–10 and eases from 45% down to about 25% after that, with boss levels 15 points lower. Tapping at random clears only about half of levels 1–60. A planning player does much better than the careless one, so real fail rates sit well below these numbers.

## Other rewarded moments

| Moment | Offer |
|---|---|
| Out of hints | +1 hint |
| Artwork finished | ×2 coins |
| Daily gift | ×2 claim |
| Hopelessly stuck | Skip the level (it stays unpainted in the gallery) |

Each has a coin alternative or a free path, so non-watchers still progress.

## Coin sinks

- **Extra slots:** 80 / 140 / 220 / 320 within one attempt.
- **Hint packs:** 1 for 40, 3 for 100, 10 for 280. A hint lights up the chisel to play next, worked out by the same solver that proves every level clearable.

Coins come from clears (more for 3★ and for boss levels), the 7-day daily gift and the optional coin-pack IAPs.

## Interstitials (capped)

`AD_RULES` in `js/config.js`:

- none before level 6, so new players get hooked first (this protects D1 retention)
- at most one every 3 completed levels **and** every 75 seconds
- none within 45 seconds of a rewarded view
- only *between* levels, never mid-picture

## Banner

An adaptive banner sits at the bottom of the home, gallery and game screens from level 3. The layout reserves its height (`--banner-h`), so it never covers the picture or the lanes.

## Remove Ads IAP

A non-consumable (`chisel_remove_ads`) that removes banners and interstitials. Rewarded ads stay available because they are opt-in, which both stores and players expect. A good starting price is $2.99–$4.99. Optional consumable coin packs are also wired up (`chisel_coins_small`, `chisel_coins_large`).

## After launch: what to tune

Analytics hooks fire for `level_start`, `level_complete`, `level_stuck`, `level_restart`, `level_skip`, `slot_unlocked`, `slot_bought`, `hint_used`, `ad_*` and `iap_*` (`js/services/analytics.js`). Connect them to Firebase or GameAnalytics and watch:

1. **Stuck rate per level** (`level_stuck` / `level_start`). If players quit after getting stuck, raise `target` in `difficulty.js`. If they rarely get stuck, lower it.
2. **Rescue take-up** (`slot_unlocked` / `level_stuck`). Aim for 30%+. If it's lower, make the stuck sheet more tempting (cheaper first coin unlock, a clearer progress line).
3. **Rewarded views per DAU.** Aim for 2–4.
4. **D1 / D7 retention vs. interstitial frequency.** Lower `interstitialEveryNLevels` only while retention holds.
5. **Remove Ads conversion.** It's usually 0.5–2% of payers. Try showing the offer after the first interstitial.

## Increasing eCPM

- Turn on **AdMob mediation** (AppLovin, Unity Ads, ironSource, Meta, Liftoff, and others). It typically adds 20–50% revenue.
- Publish `app-ads.txt`. Without it, many buyers won't bid.
- On iOS, a clear ATT prompt raises opt-in. The pre-prompt text is in `Info.plist`.
- Set up GDPR/US-state consent messages in AdMob so the EU/UK and US states can serve ads.
