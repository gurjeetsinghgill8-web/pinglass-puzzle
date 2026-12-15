import puppeteer from 'puppeteer-core';
import { createRequire } from 'node:module';
import path from 'node:path';
import { copyFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const L = require(path.join(ROOT, 'game/js/logic.js'));
const data = require(path.join(ROOT, 'game/js/levels.js'));
const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173/game/';
const CHROME_PATH = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

function solveLevel(levelId) {
  const level = data.levels.find((l) => l.id === levelId);
  const ctx = L.buildLevel(level);
  const solved = L.solve(ctx, L.freshState(ctx), { nodeLimit: 400000, timeLimitMs: 6000 });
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
    if (st === 'failed') return cur.path;
    if (st === 'won') continue;
    const key = L.makeStateKey(ctx, cur.state);
    if (seen.has(key)) continue;
    seen.add(key);
    for (let i = 0; i < ctx.screws.length; i += 1) {
      if (cur.state.removed[i] || !L.isExposed(ctx, i, cur.state.removed)) continue;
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
    localStorage.setItem('pinglass.progress.v1', JSON.stringify(p));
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
  totalWins: 27
};

{
  const { context, page } = await openFreshPage(baseProgress);
  await new Promise((r) => setTimeout(r, 350));
  await saveShot(page, '01-home-1080x1920.png');
  await context.close();
}

{
  const { context, page } = await openFreshPage(baseProgress);
  await page.click('#btnLevels');
  await page.waitForSelector('.level-tile', { timeout: 6000 });
  await new Promise((r) => setTimeout(r, 300));
  await saveShot(page, '06-levels-1080x1920.png');
  await context.close();
}

{
  const { context, page } = await openFreshPage(baseProgress);
  await page.click('#btnLevels');
  await page.waitForSelector('.level-tile[data-level="5"]');
  await page.click('.level-tile[data-level="5"]');
  await page.waitForSelector('#screen-game.active');
  await new Promise((r) => setTimeout(r, 700));
  await saveShot(page, '02-gameplay-1080x1920.png');
  await context.close();
}

{
  const { context, page } = await openFreshPage(baseProgress);
  await page.click('#btnPlay');
  await page.waitForSelector('#screen-game.active');
  const sol = solveLevel(28);
  for (const idx of sol.slice(0, 7)) {
    await page.click(`#board .screw[data-screw="${idx}"]`);
    await new Promise((r) => setTimeout(r, 85));
  }
  await new Promise((r) => setTimeout(r, 400));
  await saveShot(page, '03-midgame-1080x1920.png');
  await context.close();
}

{
  const { context, page } = await openFreshPage(baseProgress);
  await page.click('#btnLevels');
  await page.waitForSelector('.level-tile[data-level="1"]');
  await page.click('.level-tile[data-level="1"]');
  await page.waitForSelector('#screen-game.active');
  for (const idx of solveLevel(1)) {
    await page.click(`#board .screw[data-screw="${idx}"]`);
    await new Promise((r) => setTimeout(r, 65));
  }
  await page.waitForSelector('.modal-overlay.show', { timeout: 6000 });
  await new Promise((r) => setTimeout(r, 500));
  await saveShot(page, '04-win-1080x1920.png');
  await context.close();
}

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
  await page.click('#btnLevels');
  await page.waitForSelector(`.level-tile[data-level="${failTarget.id}"]`);
  await page.click(`.level-tile[data-level="${failTarget.id}"]`);
  await page.waitForSelector('#screen-game.active');
  for (const idx of failTarget.path) {
    await page.click(`#board .screw[data-screw="${idx}"]`);
    await new Promise((r) => setTimeout(r, 65));
  }
  await page.waitForSelector('.modal-overlay.show', { timeout: 6000 });
  await new Promise((r) => setTimeout(r, 500));
  await saveShot(page, '05-dock-full-1080x1920.png');
  await context.close();
}

await browser.close();
console.log('All 6 screenshots captured.');
