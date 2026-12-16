/*
 * BoltJam ad bridge.
 *
 * The prototype runs in DEMO mode: a clearly-labelled placeholder panel opens
 * instead of a real ad and nothing is requested from any ad network.
 *
 * When real AdMob is added later, keep the same two promises:
 *
 *   showRewarded(reason)  -> Promise<boolean>   // true only if the reward was earned
 *   showInterstitial(reason) -> Promise<boolean> // true if the ad was shown
 *
 * A future native-ads.js can call BoltJamAds.setNativeHandlers({...}),
 * then call BoltJamAds.setMode('native').  The game code does not need to
 * change.  Never grant a reward from an ad-dismissed event; only from the
 * plugin's rewarded/earned result.  See docs/PRD.md and MEMORY.md.
 */
(function (root) {
  'use strict';

  let mode = 'demo';
  let demoHandlers = { showRewarded: null, showInterstitial: null };
  let nativeHandlers = {
    showRewarded: null,
    showInterstitial: null,
    initialize: null,
    showPrivacyOptions: null,
    setAdsRemoved: null
  };

  const BoltJamAds = {
    get mode() {
      return mode;
    },

    isDemo() {
      return mode === 'demo';
    },

    setMode(nextMode) {
      mode = nextMode === 'native' ? 'native' : 'demo';
      return mode;
    },

    setDemoHandlers(handlers) {
      demoHandlers = { ...demoHandlers, ...handlers };
    },

    setNativeHandlers(handlers) {
      nativeHandlers = { ...nativeHandlers, ...handlers };
    },

    async initialize() {
      if (mode === 'native' && typeof nativeHandlers.initialize === 'function') {
        return nativeHandlers.initialize();
      }
      return mode;
    },

    async showRewarded(reason) {
      if (mode === 'native') {
        if (typeof nativeHandlers.showRewarded !== 'function') {
          console.warn('[BoltJamAds] Native rewarded handler is not configured.');
          return false;
        }
        return nativeHandlers.showRewarded(reason);
      }
      if (typeof demoHandlers.showRewarded !== 'function') return false;
      return demoHandlers.showRewarded(reason);
    },

    async showInterstitial(reason) {
      if (mode === 'native') {
        if (typeof nativeHandlers.showInterstitial !== 'function') {
          console.warn('[BoltJamAds] Native interstitial handler is not configured.');
          return false;
        }
        return nativeHandlers.showInterstitial(reason);
      }
      if (typeof demoHandlers.showInterstitial !== 'function') return false;
      return demoHandlers.showInterstitial(reason);
    },

    /**
     * Opens the native UMP privacy options form when one is available.
     * Returns true only when a native handler accepted the request.
     */
    async showPrivacyOptions() {
      if (mode !== 'native' || typeof nativeHandlers.showPrivacyOptions !== 'function') {
        return false;
      }
      return nativeHandlers.showPrivacyOptions();
    },

    /**
     * Tells the native bridge that the player owns the ad-free entitlement.
     * Rewarded videos stay available; banners/interstitials must stop.
     */
    setAdsRemoved(removed) {
      if (mode !== 'native' || typeof nativeHandlers.setAdsRemoved !== 'function') {
        return false;
      }
      return nativeHandlers.setAdsRemoved(!!removed);
    }
  };

  root.BoltJamAds = BoltJamAds;
})(typeof globalThis !== 'undefined' ? globalThis : this);
