import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const dist = path.resolve('dist');
const chrome =
  process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const sample = path.resolve('test-fixtures/sample.pdf');
const outDir = path.resolve('test-fixtures/screens');

const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mjs': 'text/javascript' };
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0]);
  let file = path.join(dist, urlPath === '/' ? 'index.html' : urlPath);
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(dist, 'index.html');
  res.setHeader('Content-Type', mime[path.extname(file)] ?? 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(4175, resolve));

const browser = await chromium.launch({ executablePath: chrome, headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
await page.goto('http://localhost:4175/', { waitUntil: 'networkidle' });
await page.screenshot({ path: path.join(outDir, 'v-hero.png') });
await page.locator('.features').screenshot({ path: path.join(outDir, 'v-features.png') });

await page.setInputFiles('#file-input', sample);
await page.locator('#workspace').waitFor({ state: 'visible' });
await page.waitForTimeout(600);
await page.locator('.controls').screenshot({ path: path.join(outDir, 'v-controls.png') });
await page.locator('.preview').screenshot({ path: path.join(outDir, 'v-preview.png') });

// Force the loading state to inspect the skeleton styling.
await page.evaluate(() => document.getElementById('preview-stage')?.classList.add('is-loading'));
await page.waitForTimeout(250);
await page.locator('.preview').screenshot({ path: path.join(outDir, 'v-skeleton.png') });
await page.evaluate(() => document.getElementById('preview-stage')?.classList.remove('is-loading'));

await page.locator('.chip[data-target="204800"]').click();
await page.locator('#compress-btn').click();
await page.locator('#result').waitFor({ state: 'visible', timeout: 300000 });
await page.waitForTimeout(800);
await page.locator('.controls').screenshot({ path: path.join(outDir, 'v-controls-result.png') });
await page.locator('.preview').screenshot({ path: path.join(outDir, 'v-preview-result.png') });

// Dark mode
await page.locator('#theme-toggle').click();
await page.waitForTimeout(400);
await page.locator('.controls').screenshot({ path: path.join(outDir, 'd-controls-result.png') });
await page.locator('.preview').screenshot({ path: path.join(outDir, 'd-preview-result.png') });

await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(400);
await page.screenshot({ path: path.join(outDir, 'd-hero.png') });
const storedTheme = await page.evaluate(() => localStorage.getItem('pdffit-theme'));
console.log('stored theme after reload:', storedTheme);

await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(500);
await page.screenshot({ path: path.join(outDir, 'v-mobile.png') });

// Full-page visual regression snapshots for every page.
const pagesPage = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
for (const [url, name] of [
  ['/', 'home'],
  ['/tools.html', 'tools'],
  ['/about.html', 'about'],
  ['/faq.html', 'faq'],
  ['/privacy.html', 'privacy'],
]) {
  await pagesPage.goto(`http://localhost:4175${url}`, { waitUntil: 'networkidle' });
  await pagesPage.evaluate(() => {
    document.documentElement.dataset.theme = 'light';
    try {
      localStorage.setItem('pdffit-theme', 'light');
      localStorage.setItem('pdffit-lang', 'en');
    } catch {
      // Storage is optional for screenshots.
    }
  });
  await pagesPage.waitForTimeout(300);
  await pagesPage.screenshot({ path: path.join(outDir, `page-${name}.png`) });
}

// Mobile navigation open state.
await pagesPage.setViewportSize({ width: 390, height: 844 });
await pagesPage.goto('http://localhost:4175/', { waitUntil: 'networkidle' });
await pagesPage.locator('#nav-toggle').click();
await pagesPage.waitForTimeout(250);
await pagesPage.screenshot({ path: path.join(outDir, 'page-home-menu.png') });
await pagesPage.close();

await browser.close();
server.close();
console.log('done');
