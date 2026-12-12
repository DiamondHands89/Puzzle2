// Light taps and buzzes: Capacitor Haptics in the apps, navigator.vibrate on the web.

import { Capacitor, Haptics, ImpactStyle, NotificationType } from './native.js';

const native = Capacitor.isNativePlatform();

export const Haptic = {
  enabled: true,

  light() {
    if (!this.enabled) return;
    if (native) Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
    else navigator.vibrate?.(6);
  },

  medium() {
    if (!this.enabled) return;
    if (native) Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
    else navigator.vibrate?.(14);
  },

  success() {
    if (!this.enabled) return;
    if (native) Haptics.notification({ type: NotificationType.Success }).catch(() => {});
    else navigator.vibrate?.([12, 40, 24]);
  },

  warning() {
    if (!this.enabled) return;
    if (native) Haptics.notification({ type: NotificationType.Warning }).catch(() => {});
    else navigator.vibrate?.([30, 30, 30]);
  },
};
