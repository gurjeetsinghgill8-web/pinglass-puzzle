/*
 * PinGlass IAP bridge.
 *
 * The browser build is a clearly-labelled DEMO store: no money is charged and
 * a confirmation modal is shown before the demo items are granted. The native
 * Android build must register real, verified Play Billing handlers through
 * `setNativeHandlers()` (for example a @capgo/native-purchases adapter). With
 * native mode and no registered handler, purchase() reports "not connected" and
 * never grants anything.
 *
 * Integration shape:
 *   initialize()                  -> Promise
 *   purchase(sku)                 -> Promise<{ ok, verified, sku, reason? }>
 *   restore()                     -> Promise<{ ok, verified, entitlements? }>
 *
 * A native purchase may only be treated as successful when the billing layer
 * confirms a completed, verified transaction. Consumable SKUs must be consumed
 * through the billing plugin after the grant; non-consumables are restored on
 * app boot via restore().
 */
(function (root) {
  'use strict';

  const CATALOG = [
    {
      id: 'pinglass_remove_ads',
      type: 'nonconsumable',
      title: 'Remove Forced Ads',
      price: '$2.99',
      priceInr: '₹249',
      blurb: 'Hides banners and interstitials. Optional rewarded videos stay available.',
      grant: { removeAds: true }
    },
    {
      id: 'pinglass_starter_pack',
      type: 'consumable',
      title: 'Starter Rescue Pack',
      price: '$0.99',
      priceInr: '₹89',
      blurb: '500 Coins + 3 Undo + 3 Drill + 3 Shuffle.',
      grant: { coins: 500, boosters: { undo: 3, drill: 3, shuffle: 3 } }
    },
    {
      id: 'pinglass_coins_500',
      type: 'consumable',
      title: '500 Coins',
      price: '$0.99',
      priceInr: '₹89',
      blurb: '500 coins for the Coin Shop and booster refills.',
      grant: { coins: 500 }
    },
    {
      id: 'pinglass_coins_1500',
      type: 'consumable',
      title: '1,500 Coins',
      price: '$2.49',
      priceInr: '₹199',
      blurb: '1,500 coins — the best coin value pack.',
      grant: { coins: 1500 }
    }
  ];

  let mode = 'demo';
  let demoHandlers = { purchase: null, restore: null };
  let nativeHandlers = { initialize: null, purchase: null, restore: null };

  function findItem(sku) {
    return CATALOG.find((item) => item.id === sku) || null;
  }

  function copy(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function isNativePlatform() {
    return !!(
      root.Capacitor &&
      typeof root.Capacitor.isNativePlatform === 'function' &&
      root.Capacitor.isNativePlatform()
    );
  }

  const PinGlassIAP = {
    get mode() {
      return mode;
    },

    isDemo() {
      return mode === 'demo';
    },

    isNativePlatform,

    setMode(nextMode) {
      mode = nextMode === 'native' ? 'native' : 'demo';
      return mode;
    },

    setDemoHandlers(handlers) {
      demoHandlers = { ...demoHandlers, ...(handlers || {}) };
    },

    setNativeHandlers(handlers) {
      nativeHandlers = { ...nativeHandlers, ...(handlers || {}) };
    },

    getCatalog() {
      return CATALOG.map(copy);
    },

    getItem(sku) {
      const item = findItem(sku);
      return item ? copy(item) : null;
    },

    async initialize() {
      if (mode === 'native' && typeof nativeHandlers.initialize === 'function') {
        return nativeHandlers.initialize();
      }
      return { ok: true, mode };
    },

    async purchase(sku) {
      const item = findItem(sku);
      if (!item) return { ok: false, verified: false, reason: 'unknown-product' };

      if (mode === 'native') {
        if (typeof nativeHandlers.purchase !== 'function') {
          return { ok: false, verified: false, reason: 'billing-not-connected' };
        }
        try {
          const result = await nativeHandlers.purchase(sku, copy(item));
          // Fail closed: only an explicit verified:true from the billing layer
          // may grant items. A missing/null verified flag is not trusted.
          if (!result || result.ok !== true || result.verified !== true) {
            return { ok: false, verified: false, reason: (result && result.reason) || 'not-verified' };
          }
          return { ...result, ok: true, verified: true, sku, mode: 'native' };
        } catch (error) {
          return { ok: false, verified: false, reason: 'purchase-error' };
        }
      }

      if (typeof demoHandlers.purchase !== 'function') {
        return { ok: false, verified: false, reason: 'demo-unavailable' };
      }
      try {
        const result = await demoHandlers.purchase(sku, copy(item));
        if (result !== true) return { ok: false, verified: false, reason: 'cancelled' };
        return { ok: true, verified: true, sku, mode: 'demo' };
      } catch (error) {
        return { ok: false, verified: false, reason: 'demo-error' };
      }
    },

    async restore() {
      if (mode !== 'native') {
        return { ok: false, verified: false, reason: 'demo-only' };
      }
      if (typeof nativeHandlers.restore !== 'function') {
        return { ok: false, verified: false, reason: 'billing-not-connected' };
      }
      try {
        const result = await nativeHandlers.restore();
        // Fail closed: entitlements are only restored on explicit verification.
        if (!result || result.ok !== true || result.verified !== true) {
          return { ok: false, verified: false, reason: (result && result.reason) || 'not-verified' };
        }
        return { ...result, ok: true, verified: true, mode: 'native' };
      } catch (error) {
        return { ok: false, verified: false, reason: 'restore-error' };
      }
    }
  };

  root.PinGlassIAP = PinGlassIAP;
})(typeof globalThis !== 'undefined' ? globalThis : this);
