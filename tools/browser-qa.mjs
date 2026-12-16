import puppeteer from 'puppeteer-core';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const L = require(path.join(ROOT, 'game/js/logic.js'));
const data = require(path.join(ROOT, 'game/js/levels.js'));
const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173/game/';
const CHROME_PATH = process.env.CHROME_PATH || (
  process.platform === 'win32'
    ? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
    : process.platform === 'darwin'
      ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
      : '/usr/bin/google-chrome'
);

const STORAGE_KEY = 'pinglass.progress.v2';

function dateKeyWithOffset(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function progressFor(levelId, overrides = {}) {
  const cleared = {};
  for (let i = 1; i < levelId; i += 1) cleared[i] = true;
  const boosters = {
    undo: 3,
    drill: 2,
    shuffle: 2,
    extraHole: 1,
    ...(overrides.boosters || {})
  };
  const { boosters: _ignored, ...rest } = overrides;
  return {
    version: 2,
    unlocked: levelId,
    cleared,
    coins: 300,
    dailyStreak: 0,
    lastDailyClaim: '',
    sound: true,
    vibration: true,
    tutorialSeen: true,
    totalWins: 0,
    winStreak: 0,
    removeAds: false,
    adCoinsDate: '',
    adCoinsCount: 0,
    ...rest,
    boosters
  };
}

async function readProgress(page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
}

function findFailPath(levelId, wantReason) {
  const level = data.levels.find((item) => item.id === levelId);
  const ctx = L.buildLevel(level);
  const initial = L.freshState(ctx);
  const queue = [{ state: initial, path: [] }];
  const seen = new Set();
  while (queue.length) {
    const current = queue.shift();
    const status = L.statusFor(ctx, current.state);
    if (status === 'won') continue;
    const key = L.makeStateKey(ctx, current.state);
    if (seen.has(key)) continue;
    seen.add(key);
    for (let i = 0; i < ctx.screws.length; i += 1) {
      if (current.state.removed[i] || !L.isExposed(ctx, i, current.state)) continue;
      const result = L.applyMove(ctx, current.state, i);
      if (!result || result.status === 'won') continue;
      if (result.status === 'failed') {
        const reason = L.failReasonFor(ctx, result.state);
        if (!wantReason || reason === wantReason) return current.path.concat(i);
        continue;
      }
      queue.push({ state: result.state, path: current.path.concat(i) });
    }
  }
  return null;
}

function solveLevel(levelId) {
  const level = data.levels.find((item) => item.id === levelId);
  const ctx = L.buildLevel(level);
  const solved = L.solve(ctx, L.freshState(ctx), { nodeLimit: 400000, timeLimitMs: 6000 });
  if (!solved.found) throw new Error(`Level ${levelId} is not solvable`);
  return solved.solution;
}

function findHingeLevel() {
  for (const level of data.levels) {
    const ctx = L.buildLevel(level);
    const state = L.freshState(ctx);
    for (const plate of ctx.plates) {
      if (plate.screws.length !== 2) continue;
      const screw = plate.screws.find((item) => L.isExposed(ctx, item.index, state));
      if (!screw) continue;
      const other = plate.screws.find((item) => item.index !== screw.index);
      if (other) return { levelId: level.id, plate: plate.index, screw: screw.index, remaining: other.index };
    }
  }
  return null;
}

function findDrillTarget(levelId) {
  const level = data.levels.find((item) => item.id === levelId);
  const ctx = L.buildLevel(level);
  const state = L.freshState(ctx);
  const active = L.activeBoxIndices(ctx, state);
  const activeColors = new Set(active.map((index) => ctx.boxQueue[index]));
  for (let i = 0; i < ctx.screws.length; i += 1) {
    if (!L.isExposed(ctx, i, state)) continue;
    if (!activeColors.has(ctx.screws[i].color)) return i;
  }
  for (let i = 0; i < ctx.screws.length; i += 1) {
    if (L.isExposed(ctx, i, state)) return i;
  }
  return -1;
}

function findObstacleTarget(kind) {
  for (const level of data.levels) {
    const ctx = L.buildLevel(level);
    const state = L.freshState(ctx);
    for (let i = 0; i < ctx.screws.length; i += 1) {
      const screw = ctx.screws[i];
      if (kind === 'ice' && screw.ice > 0 && L.isMoveBlockedReason(ctx, state, i) === 'ice') {
        return { levelId: level.id, index: i };
      }
      if (kind === 'locked' && screw.lockedBy != null && L.isMoveBlockedReason(ctx, state, i) === 'locked') {
        return { levelId: level.id, index: i, keyIndex: screw.lockedBy };
      }
      if (kind === 'mystery' && screw.mystery && !L.isUncovered(ctx, i, state.removed)) {
        return { levelId: level.id, index: i };
      }
      if (kind === 'bomb' && screw.bombLimit != null) {
        return { levelId: level.id, index: i };
      }
    }
  }
  return null;
}

const hingeLevel = findHingeLevel();
const iceTarget = findObstacleTarget('ice');
const lockedTarget = findObstacleTarget('locked');
const mysteryTarget = findObstacleTarget('mystery');
const bombTarget = findObstacleTarget('bomb');

function buildMysteryRevealPlan() {
  if (!mysteryTarget) return null;
  const level = data.levels.find((item) => item.id === mysteryTarget.levelId);
  const ctx = L.buildLevel(level);
  const solved = L.solve(ctx, L.freshState(ctx), { nodeLimit: 400000, timeLimitMs: 6000 });
  if (!solved.found) return null;
  let state = L.freshState(ctx);
  for (let k = 0; k < solved.solution.length; k += 1) {
    const result = L.applyMove(ctx, state, solved.solution[k]);
    if (!result) return null;
    state = result.state;
    if (!state.removed[mysteryTarget.index] && L.isUncovered(ctx, mysteryTarget.index, state.removed)) {
      return {
        levelId: mysteryTarget.levelId,
        index: mysteryTarget.index,
        moves: solved.solution.slice(0, k + 1)
      };
    }
  }
  return null;
}

const mysteryRevealPlan = buildMysteryRevealPlan();

function findBombFailPlan() {
  let tried = 0;
  for (const level of data.levels) {
    if (level.id < 30) continue;
    if (!level.plates.some((plate) => plate.screws.some((screw) => screw.bombLimit != null))) continue;
    tried += 1;
    const path = findFailPath(level.id, 'bomb');
    if (path) return { id: level.id, path };
    if (tried >= 6) break;
  }
  return null;
}

const bombFailPlan = findBombFailPlan();

const browser = await puppeteer.launch({
  executablePath: CHROME_PATH,
  headless: 'new',
  args: ['--disable-gpu', '--no-sandbox']
});

const results = [];

async function withPage(fn, progress) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const errors = [];
  await page.setViewport({ width: 720, height: 1280, deviceScaleFactor: 1 });
  page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`CONSOLE: ${msg.text()}`);
  });
  await page.goto(BASE, { waitUntil: 'networkidle0' });
  if (progress) {
    await page.evaluate((key, p) => localStorage.setItem(key, JSON.stringify(p)), STORAGE_KEY, progress);
    await page.reload({ waitUntil: 'networkidle0' });
  }
  try {
    return await fn(page);
  } finally {
    if (errors.length) results.push(`PAGE ERRORS: ${errors.join(' | ')}`);
  }
}

async function click(page, selector) {
  await page.waitForSelector(selector, { timeout: 6000 });
  await page.click(selector);
}

async function clickText(page, selector, text) {
  const found = await page.evaluate((sel, wanted) => {
    const nodes = [...document.querySelectorAll(sel)];
    const node = nodes.find((el) => el.textContent.includes(wanted) && !el.disabled);
    if (!node) return false;
    node.click();
    return true;
  }, selector, text);
  if (!found) throw new Error(`No enabled ${selector} containing "${text}"`);
}

async function waitText(page, selector, text, timeout = 6000) {
  await page.waitForFunction(
    (sel, wanted) => {
      const el = document.querySelector(sel);
      return !!el && el.textContent.includes(wanted);
    },
    { timeout },
    selector,
    text
  );
}

async function openLevel(page, levelId) {
  await click(page, '#btnPlay');
  await page.waitForSelector('#screen-game.active', { timeout: 6000 });
  const hud = await page.$eval('#hudLevelLabel', (el) => el.textContent);
  if (!hud.includes(String(levelId).padStart(2, '0'))) throw new Error(`Expected level ${levelId}, got ${hud}`);
}

async function clickMoves(page, moves, pause = 75) {
  for (const index of moves) {
    const result = await page.evaluate((i) => {
      const el = document.querySelector(`#board .screw[data-screw="${i}"]`);
      if (!el) return 'missing';
      if (el.disabled) return 'disabled';
      el.click();
      return 'clicked';
    }, index);
    if (result !== 'clicked') throw new Error(`Move ${index}: ${result}`);
    await new Promise((r) => setTimeout(r, pause));
  }
}

async function claimDemo(page, buttonText = 'Claim reward (demo)') {
  await page.waitForSelector('.modal-overlay.show', { timeout: 6000 });
  await clickText(page, '.modal-actions .btn-modal', buttonText);
  await new Promise((r) => setTimeout(r, 150));
}

async function waitWin(page) {
  await waitText(page, '#modal', 'Level cleared', 7000);
}

async function test(name, fn, progress) {
  try {
    await withPage(fn, progress);
    results.push(`PASS: ${name}`);
  } catch (error) {
    results.push(`FAIL: ${name} :: ${error.message}`);
  }
}

await test('daily reward claims once and saves coins', async (page) => {
  const before = await page.$eval('#menuCoins', (el) => el.textContent);
  if (before !== '0') throw new Error(`Expected 0 coins, got ${before}`);
  await click(page, '#btnDaily');
  await new Promise((r) => setTimeout(r, 120));
  const after = await page.$eval('#menuCoins', (el) => el.textContent);
  if (after !== '10') throw new Error(`Expected 10 coins, got ${after}`);
  const disabled = await page.$eval('#btnDaily', (el) => el.disabled);
  if (!disabled) throw new Error('Daily button should be disabled after claiming');
  const saved = await readProgress(page);
  if (saved.coins !== 10 || saved.dailyStreak !== 1 || saved.version !== 2) {
    throw new Error('Daily reward was not saved in progress v2');
  }
}, progressFor(1, { coins: 0 }));

await test('day 7 daily reward also grants +1 Drill and +1 Undo', async (page) => {
  const before = await readProgress(page);
  await click(page, '#btnDaily');
  await new Promise((r) => setTimeout(r, 150));
  const saved = await readProgress(page);
  if (saved.coins !== 50) throw new Error(`Expected 50 coins on day 7, got ${saved.coins}`);
  if (saved.boosters.drill !== before.boosters.drill + 1) throw new Error('Day 7 should grant +1 Drill');
  if (saved.boosters.undo !== before.boosters.undo + 1) throw new Error('Day 7 should grant +1 Undo');
}, progressFor(1, { coins: 0, dailyStreak: 6, lastDailyClaim: dateKeyWithOffset(-1) }));

await test('undo consumes its persistent token, then ad refill undoes one more move', async (page) => {
  const solution = solveLevel(1);
  await openLevel(page, 1);
  await clickMoves(page, solution.slice(0, 2));
  await new Promise((r) => setTimeout(r, 420));
  const afterTwo = await page.$$eval('#board .screw', (els) => els.length);
  await click(page, '#btnUndo');
  await new Promise((r) => setTimeout(r, 420));
  const afterUndo = await page.$$eval('#board .screw', (els) => els.length);
  if (afterUndo !== afterTwo + 1) throw new Error('Undo did not restore one bolt');
  const badge = await page.$eval('#undoBadge', (el) => el.textContent);
  if (badge !== '0') throw new Error(`Expected undo badge 0, got ${badge}`);
  await click(page, '#btnUndo');
  await waitText(page, '#modal', 'Undo is empty');
  const choiceText = await page.$eval('#modal', (el) => el.textContent);
  if (!choiceText.includes('Use 60 Coins') || !choiceText.includes('Watch Ad') || !choiceText.includes('Coin Shop')) {
    throw new Error('Undo refill should offer coins, an ad, and the Coin Shop');
  }
  await clickText(page, '.modal-actions .btn-modal', 'Watch Ad');
  await claimDemo(page);
  await new Promise((r) => setTimeout(r, 250));
  const restored = await page.$$eval('#board .screw', (els) => els.length);
  if (restored !== afterTwo + 2) throw new Error(`Expected all bolts back, got ${restored}`);
  const saved = await readProgress(page);
  if (saved.boosters.undo !== 0) throw new Error('Ad refill should not leave an unused undo token behind');
}, progressFor(1, { boosters: { undo: 1, drill: 0, shuffle: 0, extraHole: 0 } }));

await test('Extra Hole consumes its token and unlocks the 5th slot from 4+1', async (page) => {
  await openLevel(page, 1);
  const lockedBefore = await page.$$eval('#dock .dock-slot.locked', (els) => els.length);
  if (lockedBefore !== 1) throw new Error(`Expected one locked slot at start, got ${lockedBefore}`);
  await click(page, '#btnExtraHole');
  await new Promise((r) => setTimeout(r, 150));
  const count = await page.$eval('#dockCount', (el) => el.textContent);
  if (count !== '0/5') throw new Error(`Expected 0/5, got ${count}`);
  const locked = await page.$$eval('#dock .dock-slot.locked', (els) => els.length);
  if (locked !== 0) throw new Error('Locked fifth slot should disappear');
  const badge = await page.$eval('#extraHoleBadge', (el) => el.textContent);
  if (badge !== '0') throw new Error(`Expected Extra Hole badge 0, got ${badge}`);
}, progressFor(1, { boosters: { undo: 0, drill: 0, shuffle: 0, extraHole: 1 } }));

await test('Coin Shop spends coins and adds persistent boosters', async (page) => {
  await click(page, '#btnShopMenu');
  await waitText(page, '#modal', 'Coin Shop', 5000);
  const note = await page.$eval('#modal', (el) => el.textContent);
  if (!note.includes('DEMO STORE (Play Billing not connected yet)')) {
    throw new Error('Shop should clearly label the demo store');
  }
  await page.evaluate(() => document.querySelector('[data-shop-buy="undo3"]').click());
  await new Promise((r) => setTimeout(r, 180));
  const saved = await readProgress(page);
  if (saved.coins !== 450) throw new Error(`Expected 450 coins after buying Undo, got ${saved.coins}`);
  if (saved.boosters.undo !== 6) throw new Error(`Expected 6 Undo, got ${saved.boosters.undo}`);
  const stillOpen = await page.$eval('#modal', (el) => el.textContent.includes('Coin Shop'));
  if (!stillOpen) throw new Error('The Shop should stay open after a purchase');
}, progressFor(1, { coins: 600 }));

await test('demo IAP pack grants only after the confirmation, not after Cancel', async (page) => {
  await click(page, '#btnShopMenu');
  await waitText(page, '#modal', 'Coin Shop', 5000);
  await page.evaluate(() => document.querySelector('[data-shop-sku="pinglass_coins_500"]').click());
  await waitText(page, '#modal', 'DEMO STORE (Play Billing not connected yet)', 5000);
  await clickText(page, '.modal-actions .btn-modal', 'Cancel');
  await page.waitForFunction(
    () => document.querySelector('#modalTitle')?.textContent === 'Coin Shop',
    { timeout: 4000 }
  );
  let saved = await readProgress(page);
  if (saved.coins !== 100) throw new Error(`Cancel must not grant coins, got ${saved.coins}`);
  await page.evaluate(() => document.querySelector('[data-shop-sku="pinglass_coins_500"]').click());
  await waitText(page, '#modal', 'DEMO STORE (Play Billing not connected yet)', 5000);
  await clickText(page, '.modal-actions .btn-modal', 'Simulate purchase (demo)');
  await page.waitForFunction(
    () => document.querySelector('#modalTitle')?.textContent === 'Coin Shop',
    { timeout: 4000 }
  );
  saved = await readProgress(page);
  if (saved.coins !== 600) throw new Error(`Expected 600 coins after the demo pack, got ${saved.coins}`);
}, progressFor(1, { coins: 100 }));

await test('demo Remove Forced Ads pack hides banners after confirmation', async (page) => {
  await click(page, '#btnShopMenu');
  await waitText(page, '#modal', 'Coin Shop', 5000);
  await page.evaluate(() => document.querySelector('[data-shop-sku="pinglass_remove_ads"]').click());
  await waitText(page, '#modal', 'DEMO STORE (Play Billing not connected yet)', 5000);
  await clickText(page, '.modal-actions .btn-modal', 'Simulate purchase (demo)');
  await page.waitForFunction(
    () => document.querySelector('#modalTitle')?.textContent === 'Coin Shop',
    { timeout: 4000 }
  );
  const saved = await readProgress(page);
  if (saved.removeAds !== true) throw new Error('Remove Forced Ads entitlement was not saved');
  const bannerDisplay = await page.$eval('#screen-menu .ad-banner', (el) => getComputedStyle(el).display);
  if (bannerDisplay !== 'none') throw new Error('Banners should be hidden after Remove Forced Ads');
}, progressFor(1));

await test('Drill extracts an exposed bolt straight into its matching toolbox', async (page) => {
  const target = findDrillTarget(1);
  if (target < 0) throw new Error('Level 1 needs an exposed bolt for the Drill test');
  await openLevel(page, 1);
  const before = await page.$eval('#dockCount', (el) => el.textContent);
  await click(page, '#btnDrill');
  const mode = await page.evaluate(() => document.querySelector('#board').classList.contains('drill-mode'));
  if (!mode) throw new Error('Drill button should enter target mode');
  await page.evaluate((index) => document.querySelector(`#board .screw[data-screw="${index}"]`).click(), target);
  // The removed bolt exits with a 290ms animation before its node is detached;
  // wait for the DOM to settle instead of relying on a fixed sleep under load.
  await page.waitForFunction(
    (index) => !document.querySelector(`#board .screw[data-screw="${index}"]`) &&
      !document.querySelector('#board').classList.contains('drill-mode'),
    { timeout: 3000 },
    target
  );
  await new Promise((r) => setTimeout(r, 120));
  const after = await page.evaluate((index) => ({
    mode: document.querySelector('#board').classList.contains('drill-mode'),
    exists: !!document.querySelector(`#board .screw[data-screw="${index}"]`),
    dock: document.querySelector('#dockCount').textContent,
    badge: document.querySelector('#drillBadge').textContent,
    toast: document.querySelector('#toast').textContent
  }), target);
  if (after.mode) throw new Error('Drill mode should close after using the booster');
  if (after.exists) throw new Error('The drilled bolt was not removed');
  if (after.dock !== before) throw new Error(`Drill must skip the dock (${before} -> ${after.dock})`);
  if (after.badge !== '1') throw new Error(`Expected Drill badge 1, got ${after.badge}`);
}, progressFor(1, { boosters: { undo: 0, drill: 2, shuffle: 0, extraHole: 0 } }));

await test('ice bolt is frozen, shows a countdown, and refuses the tap', async (page) => {
  if (!iceTarget) throw new Error('No level has an initially exposed ice bolt');
  await openLevel(page, iceTarget.levelId);
  const before = await page.evaluate((index) => {
    const el = document.querySelector(`#board .screw[data-screw="${index}"]`);
    return {
      exists: !!el,
      ice: !!el && el.classList.contains('ice'),
      badge: el ? el.querySelector('.obstacle-badge').textContent : '',
      count: document.querySelectorAll('#board .screw').length
    };
  }, iceTarget.index);
  if (!before.exists || !before.ice) throw new Error('Ice bolt should render its frozen ring');
  if (!before.badge.includes('❄')) throw new Error(`Ice badge missing, got "${before.badge}"`);
  await page.evaluate((index) => document.querySelector(`#board .screw[data-screw="${index}"]`).click(), iceTarget.index);
  await new Promise((r) => setTimeout(r, 120));
  const after = await page.evaluate((index) => ({
    exists: !!document.querySelector(`#board .screw[data-screw="${index}"]`),
    count: document.querySelectorAll('#board .screw').length,
    toast: document.querySelector('#toast').textContent
  }), iceTarget.index);
  if (!after.exists || after.count !== before.count) throw new Error('A frozen bolt must not be removed');
  if (!after.toast.includes('Frozen')) throw new Error(`Expected frozen toast, got "${after.toast}"`);
}, progressFor(iceTarget ? iceTarget.levelId : 1));

await test('locked bolt points to its key bolt and refuses the tap', async (page) => {
  if (!lockedTarget) throw new Error('No level has an initially exposed locked bolt');
  await openLevel(page, lockedTarget.levelId);
  await new Promise((r) => setTimeout(r, 150));
  const before = await page.evaluate((index) => {
    const el = document.querySelector(`#board .screw[data-screw="${index}"]`);
    return {
      exists: !!el,
      locked: !!el && el.classList.contains('locked'),
      badge: el ? el.querySelector('.obstacle-badge').textContent : ''
    };
  }, lockedTarget.index);
  if (!before.exists || !before.locked) throw new Error('Locked bolt should render its padlock state');
  if (!before.badge.includes('🔒')) throw new Error(`Locked badge missing, got "${before.badge}"`);
  await page.evaluate((index) => document.querySelector(`#board .screw[data-screw="${index}"]`).click(), lockedTarget.index);
  await new Promise((r) => setTimeout(r, 100));
  const after = await page.evaluate(({ index, keyIndex }) => ({
    exists: !!document.querySelector(`#board .screw[data-screw="${index}"]`),
    toast: document.querySelector('#toast').textContent,
    keyHighlight: !!document.querySelector(`#board .screw[data-screw="${keyIndex}"]`)?.classList.contains('key-highlight')
  }), lockedTarget);
  if (!after.exists) throw new Error('A locked bolt must not be removed');
  if (!after.toast.includes('Locked')) throw new Error(`Expected locked toast, got "${after.toast}"`);
  if (!after.keyHighlight) throw new Error('The key bolt should be highlighted when the lock is tapped');
}, progressFor(lockedTarget ? lockedTarget.levelId : 1));

await test('covered mystery bolt shows a grey ? cap until it is uncovered', async (page) => {
  if (!mysteryTarget) throw new Error('No level has a covered mystery bolt');
  await openLevel(page, mysteryTarget.levelId);
  await new Promise((r) => setTimeout(r, 150));
  const mystery = await page.evaluate((index) => {
    const el = document.querySelector(`#board .screw[data-screw="${index}"]`);
    return {
      exists: !!el,
      hidden: !!el && el.classList.contains('mystery'),
      glyph: el ? el.querySelector('.screw-glyph').textContent : ''
    };
  }, mysteryTarget.index);
  if (!mystery.exists || !mystery.hidden) throw new Error('Covered mystery bolt should show a grey mystery cap');
  if (mystery.glyph !== '?') throw new Error(`Mystery glyph should be ?, got "${mystery.glyph}"`);
}, progressFor(mysteryTarget ? mysteryTarget.levelId : 1));

await test('mystery bolt flips to its real colour when its covering plate clears', async (page) => {
  if (!mysteryRevealPlan) throw new Error('No mystery reveal path could be built');
  await openLevel(page, mysteryRevealPlan.levelId);
  await new Promise((r) => setTimeout(r, 150));
  await clickMoves(page, mysteryRevealPlan.moves, 55);
  await new Promise((r) => setTimeout(r, 220));
  const after = await page.evaluate((index) => {
    const el = document.querySelector(`#board .screw[data-screw="${index}"]`);
    return {
      exists: !!el,
      mystery: !!el && el.classList.contains('mystery'),
      reveal: !!el && el.classList.contains('reveal'),
      glyph: el ? el.querySelector('.screw-glyph').textContent : ''
    };
  }, mysteryRevealPlan.index);
  if (!after.exists) throw new Error('Mystery bolt disappeared instead of being revealed');
  if (after.mystery) throw new Error('Mystery cap did not clear after the covering plates fell');
  if (after.glyph === '?') throw new Error('Mystery glyph stayed as ? after reveal');
  if (!after.reveal) throw new Error('Mystery reveal pop animation was not applied');
}, progressFor(mysteryRevealPlan ? mysteryRevealPlan.levelId : 1));

await test('bomb bolt renders its pulsing countdown badge', async (page) => {
  if (!bombTarget) throw new Error('No level has a bomb bolt');
  await openLevel(page, bombTarget.levelId);
  await new Promise((r) => setTimeout(r, 150));
  const bomb = await page.evaluate((index) => {
    const el = document.querySelector(`#board .screw[data-screw="${index}"]`);
    return {
      exists: !!el,
      bomb: !!el && el.classList.contains('bomb'),
      badge: el ? el.querySelector('.obstacle-badge').textContent : ''
    };
  }, bombTarget.index);
  if (!bomb.exists || !bomb.bomb) throw new Error('Bomb bolt should render its bomb ring');
  if (!/^💣\d+$/.test(bomb.badge.trim())) throw new Error(`Bomb badge should show a number, got "${bomb.badge}"`);
}, progressFor(bombTarget ? bombTarget.levelId : 1));

await test('bomb expiry opens Boom! and ad revive adds five moves', async (page) => {
  if (!bombFailPlan) throw new Error('No bomb-fail path found for the browser test');
  await openLevel(page, bombFailPlan.id);
  await clickMoves(page, bombFailPlan.path, 60);
  await waitText(page, '#modal', 'Boom! Bomb Expired!', 7000);
  const before = await page.$$eval('#board .screw.bomb .obstacle-badge', (els) => els.map((el) => el.textContent));
  if (!before.some((text) => text.includes('0'))) throw new Error('Bomb countdown should reach 0 at expiry');
  await clickText(page, '.modal-actions .btn-modal', 'Revive');
  await waitText(page, '#modal', 'Revive this attempt?', 4000);
  await clickText(page, '.modal-actions .btn-modal', 'Watch Ad');
  await claimDemo(page);
  await new Promise((r) => setTimeout(r, 300));
  const after = await page.evaluate(() => ({
    modalOpen: document.querySelector('.modal-overlay').classList.contains('show'),
    pauseDisabled: document.querySelector('#btnPause').disabled,
    badges: [...document.querySelectorAll('#board .screw.bomb .obstacle-badge')].map((el) => el.textContent)
  }));
  if (after.modalOpen) throw new Error('Bomb revive did not resume play');
  if (after.pauseDisabled) throw new Error('Game controls stayed disabled after bomb revive');
  if (!after.badges.some((text) => text.includes('5'))) {
    throw new Error(`Bombs should gain +5 moves, badges: ${after.badges.join(',')}`);
  }
}, progressFor(bombFailPlan ? bombFailPlan.id : 1, { coins: 0 }));

await test('a covered bolt refuses the tap and explains why', async (page) => {
  await openLevel(page, 4);
  const before = await page.$$eval('#board .screw', (els) => els.length);
  const coveredIndex = await page.evaluate(() => {
    const el = document.querySelector('#board .screw.covered');
    if (!el) return null;
    el.click();
    return Number(el.dataset.screw);
  });
  if (coveredIndex === null) throw new Error('Level 4 should start with a covered bolt');
  await new Promise((r) => setTimeout(r, 100));
  const state = await page.evaluate((index) => {
    const el = document.querySelector(`#board .screw[data-screw="${index}"]`);
    return {
      count: document.querySelectorAll('#board .screw').length,
      exists: !!el,
      covered: !!el && el.classList.contains('covered'),
      shaking: !!el && el.classList.contains('blocked-shake'),
      flash: document.querySelectorAll('#board .plate.blocking-flash').length,
      toast: document.querySelector('#toast').textContent,
      physics: document.querySelector('#board').classList.contains('physics-active')
    };
  }, coveredIndex);
  if (state.count !== before || !state.exists) throw new Error('Covered bolt was removed');
  if (!state.covered) throw new Error('Covered bolt lost its covered state');
  if (!state.shaking) throw new Error('Covered bolt did not shake');
  if (state.flash < 1) throw new Error('The blocking upper plate did not flash');
  if (!state.toast.includes('Blocked')) throw new Error(`Expected blocked toast, got "${state.toast}"`);
  if (!state.physics) throw new Error('Physics should be active on the board');
}, progressFor(4));

await test('a two-bolt plate swings on its last bolt without moving the bolt head', async (page) => {
  if (!hingeLevel) throw new Error('No level has an exposed two-bolt plate for the hinge test');
  const hinge = hingeLevel;
  await openLevel(page, hinge.levelId);
  await new Promise((r) => setTimeout(r, 1000));
  const read = () => page.evaluate(({ plate, remaining }) => {
    const plateEl = document.querySelector(`#board .plate[data-plate="${plate}"]`);
    const screwEl = document.querySelector(`#board .screw[data-screw="${remaining}"]`);
    const matrix = new DOMMatrixReadOnly(getComputedStyle(plateEl).transform);
    const rect = screwEl.getBoundingClientRect();
    return {
      physics: document.querySelector('#board').classList.contains('physics-active'),
      angle: (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI,
      screw: [rect.left, rect.top],
      screwCount: document.querySelectorAll('#board .screw').length
    };
  }, hinge);
  const before = await read();
  await page.evaluate((index) => document.querySelector(`#board .screw[data-screw="${index}"]`).click(), hinge.screw);
  try {
    await page.waitForFunction(({ plate, beforeAngle }) => {
      const el = document.querySelector(`#board .plate[data-plate="${plate}"]`);
      if (!el) return false;
      const matrix = new DOMMatrixReadOnly(getComputedStyle(el).transform);
      const angle = (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI;
      return Math.abs(angle - beforeAngle) >= 4;
    }, { timeout: 5000, polling: 50 }, { plate: hinge.plate, beforeAngle: before.angle });
  } catch (error) {
    // Fall through and report the measured angle below for a useful failure.
  }
  const after = await read();
  if (!before.physics || !after.physics) throw new Error('Physics should be active on the hinge level');
  if (after.screwCount !== before.screwCount - 1) throw new Error('Hinge bolt was not removed');
  if (Math.abs(after.angle - before.angle) < 4) {
    throw new Error(`Plate did not swing: ${before.angle.toFixed(1)}° -> ${after.angle.toFixed(1)}°`);
  }
  const moved = Math.hypot(after.screw[0] - before.screw[0], after.screw[1] - before.screw[1]);
  if (moved > 1) throw new Error(`Remaining bolt head moved ${moved.toFixed(1)}px; it must stay in its hole`);
}, progressFor(hingeLevel ? hingeLevel.levelId : 1));

await test('shuffle changes the remaining board and consumes its booster', async (page) => {
  const solution = solveLevel(1);
  await openLevel(page, 1);
  await clickMoves(page, solution.slice(0, 1));
  const before = await page.$$eval('#board .screw', (els) => els.map((el) => el.getAttribute('aria-label')).join('|'));
  await click(page, '#btnShuffle');
  await new Promise((r) => setTimeout(r, 2500));
  const after = await page.$$eval('#board .screw', (els) => els.map((el) => el.getAttribute('aria-label')).join('|'));
  if (before === after) throw new Error('Screw colours did not change');
  const badge = await page.$eval('#shuffleBadge', (el) => el.textContent);
  if (badge !== '0') throw new Error(`Expected shuffle badge 0, got ${badge}`);
}, progressFor(1, { boosters: { undo: 0, drill: 0, shuffle: 1, extraHole: 0 } }));

await test('win 2x coins via rewarded demo ad', async (page) => {
  await openLevel(page, 1);
  await clickMoves(page, solveLevel(1));
  await waitWin(page);
  await clickText(page, '.modal-actions .btn-modal', '2× Coins');
  await claimDemo(page);
  await waitWin(page);
  const modalText = await page.$eval('#modal', (el) => el.textContent);
  if (!modalText.includes('+50')) throw new Error('Win modal did not show +50 coins');
  const saved = await readProgress(page);
  if (saved.coins !== 50) throw new Error(`Expected 50 saved coins, got ${saved.coins}`);
}, progressFor(1, { coins: 0 }));

await test('interstitial appears after the third win, not before', async (page) => {
  await openLevel(page, 1);
  for (let levelId = 1; levelId <= 3; levelId += 1) {
    await clickMoves(page, solveLevel(levelId));
    await waitWin(page);
    await clickText(page, '.modal-actions .btn-modal', 'Next Level');
    if (levelId < 3) {
      await page.waitForFunction(
        (id) => document.querySelector('#hudLevelLabel').textContent.includes(String(id).padStart(2, '0')),
        { timeout: 6000 },
        levelId + 1
      );
    } else {
      await waitText(page, '#modal', 'Interstitial ad (demo)');
    }
  }
  await claimDemo(page, 'Continue (demo)');
  await page.waitForFunction(
    () => document.querySelector('#hudLevelLabel').textContent.includes('04'),
    { timeout: 6000 }
  );
}, progressFor(1));

await test('first-run tutorial and Level 1 hand cue', async (page) => {
  await click(page, '#btnPlay');
  await page.waitForSelector('#screen-game.active', { timeout: 6000 });
  await waitText(page, '#modal', 'How PinGlass works', 6000);
  await clickText(page, '.modal-actions .btn-modal', 'play');
  await new Promise((r) => setTimeout(r, 900));
  const shown = await page.$eval('#tutorialHand', (el) => el.classList.contains('show'));
  if (!shown) throw new Error('Tutorial hand should be visible after the first-run modal');
});

await test('new players get progress v2, 100 coins and the starter booster kit', async (page) => {
  const saved = await readProgress(page);
  if (!saved) throw new Error('A new save was not written to pinglass.progress.v2');
  if (saved.version !== 2) throw new Error(`Expected progress version 2, got ${saved.version}`);
  if (saved.coins !== 100) throw new Error(`Expected 100 starter coins, got ${saved.coins}`);
  const expected = { undo: 3, drill: 2, shuffle: 2, extraHole: 1 };
  for (const [key, count] of Object.entries(expected)) {
    if (saved.boosters[key] !== count) throw new Error(`Starter ${key} should be ${count}, got ${saved.boosters[key]}`);
  }
  if (saved.winStreak !== 0 || saved.removeAds !== false) throw new Error('Starter streak/removeAds defaults are wrong');
});

await test('v1 save migrates to v2 and receives the starter booster kit', async (page) => {
  await page.evaluate(() => {
    localStorage.removeItem('pinglass.progress.v2');
    localStorage.setItem('pinglass.progress.v1', JSON.stringify({
      version: 1,
      unlocked: 3,
      cleared: { 1: true, 2: true },
      coins: 675,
      dailyStreak: 2,
      lastDailyClaim: '2026-12-14',
      sound: true,
      vibration: true,
      tutorialSeen: true,
      totalWins: 2
    }));
  });
  await page.reload({ waitUntil: 'networkidle0' });
  const saved = await readProgress(page);
  if (!saved || saved.version !== 2) throw new Error('Migration did not create a v2 save');
  if (saved.coins !== 675) throw new Error(`Migration should preserve 675 coins, got ${saved.coins}`);
  if (saved.unlocked < 3) throw new Error('Migration should preserve unlocked levels');
  if (saved.boosters.undo !== 3 || saved.boosters.drill !== 2 || saved.boosters.shuffle !== 2 || saved.boosters.extraHole !== 1) {
    throw new Error('Migration should grant the starter booster kit');
  }
});

const failLevel = (() => {
  for (const level of data.levels) {
    if (level.id < 2 || level.id > 30) continue;
    const path = findFailPath(level.id, 'dock');
    if (path) return { id: level.id, path };
  }
  return null;
})();
if (!failLevel) throw new Error('No dock-fail path found in the early shipped levels');

await test('dock fail at 4/4, ad revive clears three, Extra Hole reaches 1/5', async (page) => {
  await openLevel(page, failLevel.id);
  await clickMoves(page, failLevel.path);
  await waitText(page, '#modal', 'Dock Full!', 7000);
  const full = await page.$eval('#dockCount', (el) => el.textContent);
  if (full !== '4/4') throw new Error(`Expected 4/4 at fail, got ${full}`);
  const lockedBefore = await page.$$eval('#dock .dock-slot.locked', (els) => els.length);
  if (lockedBefore !== 1) throw new Error('The fifth dock slot should be locked at 4+1');
  await clickText(page, '.modal-actions .btn-modal', 'Revive');
  await waitText(page, '#modal', 'Revive this attempt?', 4000);
  await clickText(page, '.modal-actions .btn-modal', 'Watch Ad');
  await claimDemo(page);
  await new Promise((r) => setTimeout(r, 250));
  const revived = await page.$eval('#dockCount', (el) => el.textContent);
  if (revived !== '1/4') throw new Error(`Expected 1/4 after revive, got ${revived}`);
  await click(page, '#btnExtraHole');
  await new Promise((r) => setTimeout(r, 150));
  const five = await page.$eval('#dockCount', (el) => el.textContent);
  if (five !== '1/5') throw new Error(`Expected 1/5 after extra hole, got ${five}`);
  const locked = await page.$$eval('#dock .dock-slot.locked', (els) => els.length);
  if (locked !== 0) throw new Error('The fifth slot should be unlocked');
}, progressFor(failLevel.id, { coins: 0, boosters: { undo: 0, drill: 0, shuffle: 0, extraHole: 1 } }));

await test('coin-paid revive costs 150 coins and restores the win streak', async (page) => {
  await openLevel(page, failLevel.id);
  await clickMoves(page, failLevel.path);
  await waitText(page, '#modal', 'Dock Full!', 7000);
  let saved = await readProgress(page);
  if (saved.winStreak !== 0) throw new Error('Failing should reset the win streak');
  await clickText(page, '.modal-actions .btn-modal', 'Revive');
  await waitText(page, '#modal', 'Revive this attempt?', 4000);
  const choice = await page.$eval('#modal', (el) => el.textContent);
  if (!choice.includes('Use 150 Coins')) throw new Error('Affordable revive should offer the coin option');
  await clickText(page, '.modal-actions .btn-modal', 'Use 150 Coins');
  await new Promise((r) => setTimeout(r, 250));
  const dock = await page.$eval('#dockCount', (el) => el.textContent);
  if (dock !== '1/4') throw new Error(`Expected 1/4 after coin revive, got ${dock}`);
  saved = await readProgress(page);
  if (saved.coins !== 350) throw new Error(`Expected 350 coins after revive, got ${saved.coins}`);
  if (saved.winStreak !== 2) throw new Error(`Revive should restore the 2-win streak, got ${saved.winStreak}`);
}, progressFor(failLevel.id, { coins: 500, winStreak: 2, boosters: { undo: 0, drill: 0, shuffle: 0, extraHole: 1 } }));

await test('level select shows the whole set plus HARD and SUPER HARD ribbons', async (page) => {
  await click(page, '#btnLevels');
  await page.waitForSelector('.level-tile', { timeout: 6000 });
  const count = await page.$$eval('.level-tile', (els) => els.length);
  if (count !== data.levels.length) throw new Error(`Expected ${data.levels.length} tiles, got ${count}`);
  const labels = await page.evaluate(() => ({
    hard: document.querySelector('.level-tile[data-level="5"] .tile-difficulty')?.textContent || '',
    boss: document.querySelector('.level-tile[data-level="10"] .tile-difficulty')?.textContent || '',
    hardCount: document.querySelectorAll('.level-tile .tile-difficulty.hard').length,
    bossCount: document.querySelectorAll('.level-tile .tile-difficulty.boss').length
  }));
  if (!labels.hard.includes('HARD')) throw new Error(`Level 5 should show HARD, got "${labels.hard}"`);
  if (!labels.boss.includes('SUPER HARD')) throw new Error(`Level 10 should show SUPER HARD, got "${labels.boss}"`);
  if (labels.hardCount < 1 || labels.bossCount < 1) throw new Error('Difficulty ribbons are missing');
});

await test('share button on menu and win modal triggers challenge share', async (page) => {
  await page.evaluate(() => {
    window.__sharedPayloads = [];
    window.PinGlassShare = {
      async share(payload) {
        window.__sharedPayloads.push(payload);
        return 'test';
      }
    };
  });
  await click(page, '#btnShareMenu');
  await new Promise((r) => setTimeout(r, 150));
  const menuCount = await page.evaluate(() => window.__sharedPayloads.length);
  if (menuCount !== 1) throw new Error(`Expected 1 menu share, got ${menuCount}`);
  await openLevel(page, 1);
  await clickMoves(page, solveLevel(1));
  await waitWin(page);
  await clickText(page, '.modal-actions .btn-modal', 'Challenge a Friend');
  await new Promise((r) => setTimeout(r, 150));
  const payloads = await page.evaluate(() => window.__sharedPayloads);
  if (payloads.length !== 2) throw new Error(`Expected 2 share payloads, got ${payloads.length}`);
  if (!payloads[1].url.includes('com.gurjeetgill.pinglass')) throw new Error('Share URL missing final package ID');
}, progressFor(1));

await browser.close().catch(() => {});
console.log(`\nINFO dock-fail test sequence: level ${failLevel.id}: ${failLevel.path.join(',')}`);
for (const line of results) console.log(line);
const failed = results.filter((line) => line.startsWith('FAIL') || line.startsWith('PAGE ERRORS'));
if (failed.length) process.exitCode = 1;
