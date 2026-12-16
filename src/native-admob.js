/*
 * Native AdMob & Share bridge for PinGlass.
 *
 * This file is bundled by esbuild into game/js/native-admob.bundle.js.
 * It only activates inside a native Capacitor shell. In the browser it does
 * nothing and the demo ad placeholders stay in use.
 *
 * IMPORTANT: only Google's official test ad units are used here. This file
 * must not contain production ad unit IDs. Switch later only after the owner
 * has an AdMob account, real IDs, and a tested privacy/consent flow.
 */
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import {
  AdMob,
  AdmobConsentStatus,
  BannerAdPluginEvents,
  BannerAdPosition,
  BannerAdSize
} from '@capacitor-community/admob';

const AdsBridge = window.BoltJamAds;
const isNative = typeof Capacitor.isNativePlatform === 'function'
  ? Capacitor.isNativePlatform()
  : false;

const TEST_AD_IDS = {
  banner: 'ca-app-pub-3940256099942544/6300978111',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917'
};

if (isNative && AdsBridge) {
  // In a native build the visible DOM banners are placeholders only. Hide them
  // and let the native banner (or empty reserved space if ads cannot load) use
  // that area. The web/demo build keeps its clearly-labelled placeholders.
  document.documentElement.classList.add('boltjam-native-ads');

  let sdkReady = false;
  let initPromise = null;
  let bannerShown = false;
  let bannerListenerAttached = false;
  let adsRemoved = false;

  function updateBannerHeight(height) {
    const value = Math.max(0, Number(height) || 0);
    document.documentElement.style.setProperty('--native-banner-height', `${value}px`);
    window.dispatchEvent(new Event('resize'));
  }

  async function ensureReady() {
    if (sdkReady) return true;
    if (initPromise) return initPromise;

    initPromise = (async () => {
      try {
        let consent = await AdMob.requestConsentInfo();
        if (
          consent.isConsentFormAvailable &&
          consent.status === AdmobConsentStatus.REQUIRED
        ) {
          consent = await AdMob.showConsentForm();
        }
        if (!consent.canRequestAds) {
          console.info('[BoltJamAds] Consent does not allow ad requests yet.');
          return false;
        }
        await AdMob.initialize();
        sdkReady = true;

        if (!bannerListenerAttached) {
          bannerListenerAttached = true;
          try {
            await AdMob.addListener(BannerAdPluginEvents.SizeChanged, (size) => {
              updateBannerHeight(size && size.height);
            });
          } catch (error) {
            console.warn('[BoltJamAds] Could not attach banner size listener.', error);
          }
        }
        return true;
      } catch (error) {
        console.warn('[BoltJamAds] AdMob could not initialize.', error);
        sdkReady = false;
        return false;
      } finally {
        // A transient failure (offline cold start, consent not ready yet) must
        // not poison the whole session: let the next ad request retry.
        if (!sdkReady) initPromise = null;
      }
    })();

    return initPromise;
  }

  async function showBannerInternal() {
    if (adsRemoved || !sdkReady || bannerShown) return bannerShown;
    try {
      await AdMob.showBanner({
        adId: TEST_AD_IDS.banner,
        adSize: BannerAdSize.ADAPTIVE_BANNER,
        position: BannerAdPosition.BOTTOM_CENTER,
        margin: 0,
        isTesting: true
      });
      bannerShown = true;
      return true;
    } catch (error) {
      console.warn('[BoltJamAds] Banner could not be shown.', error);
      return false;
    }
  }

  async function hideBannerInternal() {
    bannerShown = false;
    updateBannerHeight(0);
    try {
      await AdMob.hideBanner();
    } catch (error) {
      console.warn('[BoltJamAds] Banner could not be hidden.', error);
    }
  }

  async function setAdsRemoved(removed) {
    adsRemoved = !!removed;
    if (adsRemoved) {
      await hideBannerInternal();
    } else if (sdkReady) {
      await showBannerInternal();
    }
    return adsRemoved;
  }

  async function initialize() {
    const ready = await ensureReady();
    if (ready && !adsRemoved) await showBannerInternal();
    return ready;
  }

  async function showRewarded(reason) {
    const ready = await ensureReady();
    if (!ready) return false;
    try {
      await AdMob.prepareRewardVideoAd({
        adId: TEST_AD_IDS.rewarded,
        isTesting: true
      });
      // In plugin 9, this resolves only when the reward was earned and rejects
      // if the user closes the ad before earning it.
      const reward = await AdMob.showRewardVideoAd();
      return !!reward;
    } catch (error) {
      console.warn(`[BoltJamAds] Rewarded ad (${reason}) was not earned.`, error);
      return false;
    }
  }

  async function showInterstitial(reason) {
    if (adsRemoved) return false;
    const ready = await ensureReady();
    if (!ready) return false;
    try {
      const info = await AdMob.prepareInterstitial({
        adId: TEST_AD_IDS.interstitial,
        isTesting: true
      });
      await AdMob.showInterstitial({ adId: info && info.adUnitId });
      return true;
    } catch (error) {
      console.warn(`[BoltJamAds] Interstitial ad (${reason}) could not be shown.`, error);
      return false;
    }
  }

  async function showPrivacyOptions() {
    try {
      await AdMob.showPrivacyOptionsForm();
      // Consent may have changed. Re-run the consent/initialize flow next time
      // an ad is requested.
      sdkReady = false;
      initPromise = null;
      bannerShown = false;
      initialize().catch(() => {});
      return true;
    } catch (error) {
      console.warn('[BoltJamAds] Privacy options form is not available.', error);
      return false;
    }
  }

  AdsBridge.setNativeHandlers({
    initialize,
    showRewarded,
    showInterstitial,
    showPrivacyOptions,
    setAdsRemoved
  });
  AdsBridge.setMode('native');
  console.info('[BoltJamAds] Native AdMob bridge ready with Google TEST ad units.');
}

window.PinGlassShare = {
  async share({ title, text, url }) {
    if (isNative) {
      await Share.share({
        title,
        text,
        url,
        dialogTitle: title || 'Share PinGlass'
      });
      return 'native';
    }
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share({ title, text, url });
      return 'web';
    }
    return false;
  }
};
