// Analytics hook. Wire this to Firebase Analytics, GameAnalytics, etc.
// Events already emitted: level_start, level_complete, level_fail,
// hint_used, ad_* and iap_*. Funnel + ad-placement data drive tuning of
// AD_RULES and the difficulty curve after launch.

import { DEV } from './native.js';

export const Analytics = {
  sink: null,
  track(event, params = {}) {
    try {
      if (this.sink) this.sink(event, params);
      else if (DEV) console.debug('[analytics]', event, params);
    } catch { /* never let analytics break gameplay */ }
  },
};
