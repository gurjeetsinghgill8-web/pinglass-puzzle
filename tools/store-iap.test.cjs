'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

// The bridge is an IIFE that attaches PinGlassIAP to globalThis.
require('../game/js/store-iap.js');
const IAP = globalThis.PinGlassIAP;

function useNative(handlers) {
  IAP.setMode('native');
  IAP.setNativeHandlers({ initialize: null, purchase: null, restore: null, ...(handlers || {}) });
}

test('native purchase fails closed unless the billing layer explicitly verifies it', async () => {
  const unverified = [
    null,
    {},
    { ok: true },
    { ok: true, verified: false },
    { ok: true, verified: null },
    { ok: false, verified: true }
  ];
  for (const reply of unverified) {
    useNative({ purchase: async () => reply });
    const result = await IAP.purchase('pinglass_coins_500');
    assert.equal(result.ok, false, `Expected rejection for ${JSON.stringify(reply)}`);
    assert.equal(result.verified, false);
  }

  useNative({ purchase: async () => ({ ok: true, verified: true }) });
  const accepted = await IAP.purchase('pinglass_coins_500');
  assert.equal(accepted.ok, true);
  assert.equal(accepted.verified, true);
  assert.equal(accepted.mode, 'native');
  assert.equal(accepted.sku, 'pinglass_coins_500');
});

test('native restore fails closed unless the billing layer explicitly verifies it', async () => {
  for (const reply of [null, { ok: true }, { ok: true, verified: false }]) {
    useNative({ restore: async () => reply });
    const result = await IAP.restore();
    assert.equal(result.ok, false);
    assert.equal(result.verified, false);
  }
  useNative({ restore: async () => ({ ok: true, verified: true, entitlements: { removeAds: true } }) });
  const restored = await IAP.restore();
  assert.equal(restored.ok, true);
  assert.equal(restored.verified, true);
  assert.equal(restored.entitlements.removeAds, true);
});

test('native mode without handlers never grants, and demo mode still needs confirmation', async () => {
  useNative();
  const unconnected = await IAP.purchase('pinglass_remove_ads');
  assert.equal(unconnected.ok, false);
  assert.equal(unconnected.reason, 'billing-not-connected');

  IAP.setMode('demo');
  IAP.setDemoHandlers({ purchase: async () => true });
  const demo = await IAP.purchase('pinglass_remove_ads');
  assert.equal(demo.ok, true);
  assert.equal(demo.verified, true);
  assert.equal(demo.mode, 'demo');

  IAP.setDemoHandlers({ purchase: async () => false });
  const cancelled = await IAP.purchase('pinglass_remove_ads');
  assert.equal(cancelled.ok, false);
  assert.equal(cancelled.verified, false);
});
