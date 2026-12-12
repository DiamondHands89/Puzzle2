// The bridge to the phone. No npm imports and no bundler: inside the iOS and
// Android apps, Capacitor injects `window.Capacitor` before the page runs,
// with every installed native plugin under `Capacitor.Plugins`. In a normal
// browser that object doesn't exist, so everything below turns into a
// harmless no-op and the game runs as a plain web page (ads and purchases
// are simulated, saves use localStorage).

const cap = typeof window !== 'undefined' ? window.Capacitor : undefined;
const plugins = (cap && cap.Plugins) || {};

const noop = async () => {};
const handle = { remove: noop };

/** A native plugin, or a stand-in whose every method resolves to nothing. */
function plugin(name) {
  const real = plugins[name];
  if (real) return real;
  return new Proxy({}, { get: (_, k) => (k === 'addListener' ? async () => handle : noop) });
}

export const Capacitor = {
  isNativePlatform: () => !!(cap && cap.isNativePlatform && cap.isNativePlatform()),
  getPlatform: () => (cap && cap.getPlatform ? cap.getPlatform() : 'web'),
};

export const App = plugin('App');
export const Preferences = plugin('Preferences');
export const Haptics = plugin('Haptics');
export const StatusBar = plugin('StatusBar');
export const SplashScreen = plugin('SplashScreen');
export const AdMob = plugin('AdMob');

// Enum values, copied from the plugins' own definitions.
export const ImpactStyle = { Heavy: 'HEAVY', Medium: 'MEDIUM', Light: 'LIGHT' };
export const NotificationType = { Success: 'SUCCESS', Warning: 'WARNING', Error: 'ERROR' };
export const Style = { Dark: 'DARK', Light: 'LIGHT', Default: 'DEFAULT' };
export const BannerAdPosition = { BOTTOM_CENTER: 'BOTTOM_CENTER', TOP_CENTER: 'TOP_CENTER' };
export const BannerAdSize = { ADAPTIVE_BANNER: 'ADAPTIVE_BANNER', BANNER: 'BANNER' };
export const BannerAdPluginEvents = { SizeChanged: 'bannerAdSizeChanged', FailedToLoad: 'bannerAdFailedToLoad' };
export const RewardAdPluginEvents = {
  Rewarded: 'onRewardedVideoAdReward',
  Dismissed: 'onRewardedVideoAdDismissed',
  FailedToShow: 'onRewardedVideoAdFailedToShow',
  FailedToLoad: 'onRewardedVideoAdFailedToLoad',
};
export const InterstitialAdPluginEvents = {
  Dismissed: 'interstitialAdDismissed',
  FailedToShow: 'interstitialAdFailedToShow',
  FailedToLoad: 'interstitialAdFailedToLoad',
};
export const AdmobConsentStatus = { REQUIRED: 'REQUIRED', NOT_REQUIRED: 'NOT_REQUIRED', OBTAINED: 'OBTAINED', UNKNOWN: 'UNKNOWN' };

/** True on a developer's machine, or with ?dev in the URL (test hooks). */
export const DEV = typeof location !== 'undefined' && (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) || /[?&]dev\b/.test(location.search));
