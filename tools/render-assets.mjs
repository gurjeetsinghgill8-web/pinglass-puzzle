import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { copyFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME_PATH = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const browser = await puppeteer.launch({
  executablePath: CHROME_PATH,
  headless: 'new',
  args: ['--disable-gpu', '--no-sandbox']
});

async function shot(htmlRel, outRel, width, height, scale = 1, omitBackground = false) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: scale });
  await page.goto(pathToFileURL(path.join(ROOT, htmlRel)).href, { waitUntil: 'networkidle0' });
  await page.screenshot({
    path: path.join(ROOT, outRel),
    omitBackground
  });
  await page.close();
}

mkdirSync(path.join(ROOT, 'assets'), { recursive: true });
mkdirSync(path.join(ROOT, 'store', 'site'), { recursive: true });

await shot('tools/assets/icon.html', 'assets/icon-512.png', 512, 512, 1, false);
await shot('tools/assets/icon.html', 'assets/icon-only.png', 512, 512, 2, false);
await shot('tools/assets/icon-foreground.html', 'assets/icon-foreground.png', 1024, 1024, 1, true);
await shot('tools/assets/icon-background.html', 'assets/icon-background.png', 1024, 1024, 1, false);
await shot('tools/assets/splash.html', 'assets/splash.png', 1366, 1366, 2, false);
await shot('tools/assets/feature.html', 'assets/feature-graphic-1024x500.png', 1024, 500, 1, false);

copyFileSync(path.join(ROOT, 'assets/icon-512.png'), path.join(ROOT, 'store/site/icon-512.png'));
copyFileSync(path.join(ROOT, 'assets/feature-graphic-1024x500.png'), path.join(ROOT, 'store/site/feature-graphic.png'));

await browser.close();
console.log('Rendered icon, adaptive icon, splash, feature graphic, and updated store/site/.');
