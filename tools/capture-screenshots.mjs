import puppeteer from 'puppeteer-core';
import { createRequire } from 'node:module';
import path from 'node:path';
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const L = require(path.join(ROOT, 'game/js/logic.js'));
const data = require(path.join(ROOT, 'game/js/levels.js'));
const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173/game/';
const CHROME_PATH = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

// v2 store set (8 images). These supersede the six physics-preview captures.
const SHOT_NAMES = [
  '01-home-1080x1920.png',
  '02-gameplay-1080x1920.png',
  '03-obstacles-1080x1920.png',
  '04-midgame-1080x1920.png',
  '05-win-1080x1920.png',
  '06-dock-full-1080x1920.png',
  '07-shop-1080x1920.png',
  '08-levels-1080x1920.png'
];

function solveLevel(levelId) {
  const level = data.levels.find((l) => l.id === levelId);
  const ctx = L.buildLevel(level);
  const solved = L.solve(ctx, L.freshState(ctx), { nodeLimit: 400000, timeLimitMs: 12000 });
  if (!solved.found) throw new Error(`Level ${levelId} has no solver solution`);
  return solved.solution;
}

function findFailPath(levelId) {
  const level = data.levels.find((l) => l.id === levelId);
  const ctx = L.buildLevel(level);
  const initial = L.freshState(ctx);
  const queue = [{ state: initial, path: [] }];
  const seen = new Set();
  while (queue.length) {
    const cur = queue.shift();
    const st = L.statusFor(ctx, cur.state);
    if (st === 'failed') {
      if (L.failReasonFor(ctx, cur.state) === 'dock') return cur.path;
      continue;
    }
    if (st === 'won') continue;
    const key = L.makeStateKey(ctx, cur.state);
    if (seen.has(key)) continue;
    seen.add(key);
    for (let i = 0; i < ctx.screws.length; i += 1) {
      if (cur.state.removed[i] || !L.isExposed(ctx, i, cur.state)) continue;
      const res = L.applyMove(ctx, cur.state, i);
      if (!res || res.status === 'won') continue;
      if (res.status === 'failed') return cur.path.concat(i);
      queue.push({ state: res.state, path: cur.path.concat(i) });
    }
  }
  return [];
}

const outDir = path.join(ROOT, 'assets', 'screenshots');
const siteOutDir = path.join(ROOT, 'store', 'site', 'screenshots');
mkdirSync(outDir, { recursive: true });
mkdirSync(siteOutDir, { recursive: true });

// Remove the retired physics-preview names so both folders contain only the v2 set.
const retired = ['03-midgame-1080x1920.png', '04-win-1080x1920.png', '05-dock-full-1080x1920.png', '06-levels-1080x1920.png'];
for (const dir of [outDir, siteOutDir]) {
  for (const name of retired) {
    if (SHOT_NAMES.includes(name)) continue;
    rmSync(path.join(dir, name), { force: true });
  }
}

const browser = await puppeteer.launch({
  executablePath: CHROME_PATH,
  headless: 'new',
  args: ['--disable-gpu', '--no-sandbox']
});

async function openFreshPage(progress) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport({ width: 540, height: 960, deviceScaleFactor: 2 });
  await page.goto(BASE, { waitUntil: 'networkidle0' });
  await page.evaluate((p) => {
    localStorage.setItem('pinglass.progress.v2', JSON.stringify(p));
  }, progress);
  await page.reload({ waitUntil: 'networkidle0' });
  await page.addStyleTag({ content: '.ad-banner{display:none!important;}' });
  return { context, page };
}

async function saveShot(page, name) {
  const p1 = path.join(outDir, name);
  const p2 = path.join(siteOutDir, name);
  await page.screenshot({ path: p1 });
  copyFileSync(p1, p2);
  console.log('Saved', name);
}

async function openLevel(page, levelId) {
  await page.click('#btnLevels');
  await page.waitForSelector('.level-tile', { timeout: 6000 });
  await page.evaluate((id) => {
    const tile = document.querySelector(`.level-tile[data-level="${id}"]`);
    if (!tile) throw new Error(`Level tile ${id} missing`);
    tile.scrollIntoView({ block: 'center' });
    tile.click();
  }, levelId);
  await page.waitForSelector('#screen-game.active', { timeout: 6000 });
  await new Promise((r) => setTimeout(r, 750));
}

async function clickMoves(page, indices, pause = 80) {
  for (const index of indices) {
    await page.evaluate((i) => {
      const el = document.querySelector(`#board .screw[data-screw="${i}"]`);
      if (el) el.click();
    }, index);
    await new Promise((r) => setTimeout(r, pause));
  }
  await new Promise((r) => setTimeout(r, 500));
}

const baseProgress = {
  version: 2,
  unlocked: 28,
  cleared: Object.fromEntries(Array.from({ length: 27 }, (_, i) => [i + 1, true])),
  coins: 675,
  dailyStreak: 4,
  lastDailyClaim: '',
  sound: true,
  vibration: true,
  tutorialSeen: true,
  totalWins: 27,
  winStreak: 4,
  removeAds: false,
  boosters: { undo: 3, drill: 2, shuffle: 2, extraHole: 1 },
  adCoinsDate: '',
  adCoinsCount: 0
};

// A boss-unlocked save for the L30 obstacle showcase and the level-select ribbons.
const bossProgress = {
  ...baseProgress,
  unlocked: 30,
  cleared: Object.fromEntries(Array.from({ length: 29 }, (_, i) => [i + 1, true])),
  totalWins: 29
};

// 01 — Home
{
  const { context, page } = await openFreshPage(baseProgress);
  await new Promise((r) => setTimeout(r, 350));
  await saveShot(page, '01-home-1080x1920.png');
  await context.close();
}

// 02 — HARD gameplay (Level 5): 4+1 dock, four persistent boosters, HARD ribbon.
{
  const { context, page } = await openFreshPage(baseProgress);
  await openLevel(page, 5);
  await saveShot(page, '02-gameplay-1080x1920.png');
  await context.close();
}

// 03 — Obstacles (Level 30, SUPER HARD): ice, mystery, padlock and bomb bolts together.
{
  const { context, page } = await openFreshPage(bossProgress);
  await openLevel(page, 30);
  await new Promise((r) => setTimeout(r, 300));
  await saveShot(page, '03-obstacles-1080x1920.png');
  await context.close();
}

// 04 — Mid-game (Level 28): plates swinging away after the first moves.
{
  const { context, page } = await openFreshPage(baseProgress);
  await page.click('#btnPlay');
  await page.waitForSelector('#screen-game.active');
  await new Promise((r) => setTimeout(r, 700));
  await clickMoves(page, solveLevel(28).slice(0, 7), 85);
  await saveShot(page, '04-midgame-1080x1920.png');
  await context.close();
}

// 05 — Win modal
{
  const { context, page } = await openFreshPage(baseProgress);
  await openLevel(page, 1);
  await clickMoves(page, solveLevel(1), 65);
  await page.waitForSelector('.modal-overlay.show', { timeout: 6000 });
  await new Promise((r) => setTimeout(r, 700));
  await saveShot(page, '05-win-1080x1920.png');
  await context.close();
}

// 06 — Dock Full / revive modal
{
  const failTarget = (() => {
    for (const level of data.levels) {
      if (level.id < 2) continue;
      const p = findFailPath(level.id);
      if (p.length) return { id: level.id, path: p };
    }
    throw new Error('No fail path found');
  })();
  const { context, page } = await openFreshPage(baseProgress);
  await openLevel(page, failTarget.id);
  await clickMoves(page, failTarget.path, 70);
  await page.waitForSelector('.modal-overlay.show', { timeout: 6000 });
  await new Promise((r) => setTimeout(r, 600));
  await saveShot(page, '06-dock-full-1080x1920.png');
  await context.close();
}

// 07 — Coin Shop
{
  const { context, page } = await openFreshPage(baseProgress);
  await page.click('#btnShopMenu');
  await page.waitForSelector('.modal-overlay.show', { timeout: 6000 });
  await new Promise((r) => setTimeout(r, 500));
  await saveShot(page, '07-shop-1080x1920.png');
  await context.close();
}

// 08 — Level select with HARD / SUPER HARD ribbons
{
  const { context, page } = await openFreshPage(bossProgress);
  await page.click('#btnLevels');
  await page.waitForSelector('.level-tile', { timeout: 6000 });
  await new Promise((r) => setTimeout(r, 400));
  await saveShot(page, '08-levels-1080x1920.png');
  await context.close();
}

await browser.close();
console.log(`All ${SHOT_NAMES.length} v2 screenshots captured.`);
