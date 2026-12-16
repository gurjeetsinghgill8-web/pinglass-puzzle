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

function progressFor(levelId, overrides = {}) {
  const cleared = {};
  for (let i = 1; i < levelId; i += 1) cleared[i] = true;
  return {
    version: 2,
    unlocked: levelId,
    cleared,
    coins: 0,
    dailyStreak: 0,
    lastDailyClaim: '',
    sound: true,
    vibration: true,
    tutorialSeen: true,
    totalWins: 0,
    ...overrides
  };
}

function findFailPath(levelId) {
  const level = data.levels.find((item) => item.id === levelId);
  const ctx = L.buildLevel(level);
  const initial = L.freshState(ctx);
  const queue = [{ state: initial, path: [] }];
  const seen = new Set();
  while (queue.length) {
    const current = queue.shift();
    const status = L.statusFor(ctx, current.state);
    if (status === 'failed') return current.path;
    if (status === 'won') continue;
    const key = L.makeStateKey(ctx, current.state);
    if (seen.has(key)) continue;
    seen.add(key);
    for (let i = 0; i < ctx.screws.length; i += 1) {
      if (current.state.removed[i] || !L.isExposed(ctx, i, current.state.removed)) continue;
      const result = L.applyMove(ctx, current.state, i);
      if (!result || result.status === 'won') continue;
      if (result.status === 'failed') return current.path.concat(i);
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

function findExposedTwoBoltPlate(levelId) {
  const level = data.levels.find((item) => item.id === levelId);
  const ctx = L.buildLevel(level);
  const removed = L.freshRemoved(ctx);
  for (const plate of ctx.plates) {
    if (plate.screws.length !== 2) continue;
    const screw = plate.screws.find((item) => L.isExposed(ctx, item.index, removed));
    if (!screw) continue;
    const other = plate.screws.find((item) => item.index !== screw.index);
    if (other) return { plate: plate.index, screw: screw.index, remaining: other.index };
  }
  return null;
}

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
    await page.evaluate((p) => localStorage.setItem('pinglass.progress.v1', JSON.stringify(p)), progress);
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
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('pinglass.progress.v1')));
  if (saved.coins !== 10 || saved.dailyStreak !== 1) throw new Error('Daily reward was not saved');
});

await test('undo, then rewarded undo refill', async (page) => {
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
  if (badge !== 'AD') throw new Error(`Expected AD badge, got ${badge}`);
  await click(page, '#btnUndo');
  await waitText(page, '#modal', 'Undo is empty');
  await clickText(page, '.modal-actions .btn-modal', 'Watch ad');
  await claimDemo(page);
  await new Promise((r) => setTimeout(r, 200));
  const restored = await page.$$eval('#board .screw', (els) => els.length);
  if (restored !== afterTwo + 2) throw new Error(`Expected all bolts back, got ${restored}`);
}, progressFor(1));

await test('extra hole unlocks a sixth dock slot with an ad', async (page) => {
  await openLevel(page, 1);
  await click(page, '#btnExtraHole');
  await claimDemo(page);
  const count = await page.$eval('#dockCount', (el) => el.textContent);
  if (count !== '0/6') throw new Error(`Expected 0/6, got ${count}`);
  const locked = await page.$$eval('#dock .dock-slot.locked', (els) => els.length);
  if (locked !== 0) throw new Error('Locked sixth slot should disappear');
}, progressFor(1));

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
  const hinge = findExposedTwoBoltPlate(1);
  if (!hinge) throw new Error('Level 1 needs an exposed two-bolt plate for the hinge test');
  await openLevel(page, 1);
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
  if (!before.physics || !after.physics) throw new Error('Physics should be active on Level 1');
  if (after.screwCount !== before.screwCount - 1) throw new Error('Hinge bolt was not removed');
  if (Math.abs(after.angle - before.angle) < 4) {
    throw new Error(`Plate did not swing: ${before.angle.toFixed(1)}° -> ${after.angle.toFixed(1)}°`);
  }
  const moved = Math.hypot(after.screw[0] - before.screw[0], after.screw[1] - before.screw[1]);
  if (moved > 1) throw new Error(`Remaining bolt head moved ${moved.toFixed(1)}px; it must stay in its hole`);
}, progressFor(1));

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
  if (badge !== 'AD') throw new Error(`Expected AD shuffle badge, got ${badge}`);
}, progressFor(1));

await test('win 2x coins via rewarded demo ad', async (page) => {
  await openLevel(page, 1);
  await clickMoves(page, solveLevel(1));
  await waitWin(page);
  await clickText(page, '.modal-actions .btn-modal', '2× Coins');
  await claimDemo(page);
  await waitWin(page);
  const modalText = await page.$eval('#modal', (el) => el.textContent);
  if (!modalText.includes('+50')) throw new Error('Win modal did not show +50 coins');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('pinglass.progress.v1')));
  if (saved.coins !== 50) throw new Error(`Expected 50 saved coins, got ${saved.coins}`);
}, progressFor(1));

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

const failLevel = (() => {
  for (const level of data.levels) {
    if (level.id < 2) continue;
    const path = findFailPath(level.id);
    if (path) return { id: level.id, path };
  }
  return null;
})();
if (!failLevel) throw new Error('No fail path found in the shipped levels');

await test('dock full, revive clears three bolts, then extra hole unlocks slot 6', async (page) => {
  await openLevel(page, failLevel.id);
  await clickMoves(page, failLevel.path);
  await waitText(page, '#modal', 'Dock Full!', 7000);
  const full = await page.$eval('#dockCount', (el) => el.textContent);
  if (full !== '5/5') throw new Error(`Expected 5/5 at fail, got ${full}`);
  await clickText(page, '.modal-actions .btn-modal', 'Revive');
  await claimDemo(page);
  await new Promise((r) => setTimeout(r, 250));
  const revived = await page.$eval('#dockCount', (el) => el.textContent);
  if (revived !== '2/5') throw new Error(`Expected 2/5 after revive, got ${revived}`);
  await click(page, '#dock .dock-slot.locked');
  await claimDemo(page);
  const six = await page.$eval('#dockCount', (el) => el.textContent);
  if (six !== '2/6') throw new Error(`Expected 2/6 after extra hole, got ${six}`);
}, progressFor(failLevel.id));

await test('level select shows the whole set and play advances', async (page) => {
  await click(page, '#btnLevels');
  await page.waitForSelector('.level-tile', { timeout: 6000 });
  const count = await page.$$eval('.level-tile', (els) => els.length);
  if (count !== data.levels.length) throw new Error(`Expected ${data.levels.length} tiles, got ${count}`);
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
console.log(`\nFAIL SEQUENCE: level ${failLevel.id}: ${failLevel.path.join(',')}`);
for (const line of results) console.log(line);
const failed = results.filter((line) => line.startsWith('FAIL') || line.startsWith('PAGE ERRORS'));
if (failed.length) process.exitCode = 1;
