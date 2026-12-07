import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const dist = path.resolve('dist');
const chrome =
  process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.mjs': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0]);
  let file = path.join(dist, urlPath === '/' ? 'index.html' : urlPath);
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(dist, 'index.html');
  }
  res.setHeader('Content-Type', mime[path.extname(file)] ?? 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(4180, resolve));

const browser = await chromium.launch({ executablePath: chrome, headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

let failed = false;
const check = (condition, label) => {
  if (!condition) {
    console.error(`FAILED: ${label}`);
    failed = true;
  } else {
    console.log(`ok: ${label}`);
  }
};

try {
  await page.goto('http://localhost:4180/', { waitUntil: 'networkidle' });

  const resources = await page.evaluate(() =>
    performance.getEntriesByType('resource').map((entry) => ({
      name: entry.name,
      transferSize: entry.transferSize,
      seconds: entry.duration / 1000,
    })),
  );

  const initialWorkers = resources.filter((entry) => /compress\.worker|pdf\.worker|compressor-/.test(entry.name));
  check(initialWorkers.length === 0, 'heavy PDF workers are not loaded on first paint');

  const javascript = resources.filter((entry) => entry.name.endsWith('.js'));
  const stylesheets = resources.filter((entry) => entry.name.endsWith('.css'));
  const sum = (list) => list.reduce((total, entry) => total + entry.transferSize, 0);
  const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

  console.log(`initial JS: ${kb(sum(javascript))} across ${javascript.length} files`);
  console.log(`initial CSS: ${kb(sum(stylesheets))} across ${stylesheets.length} files`);
  const slowest = [...resources].sort((a, b) => b.seconds - a.seconds).slice(0, 5);
  for (const entry of slowest) {
    console.log(`  ${entry.seconds.toFixed(2)}s  ${entry.name.replace('http://localhost:4180', '')}`);
  }

  check(sum(javascript) < 600 * 1024, 'initial JavaScript stays under 600 KB');
  check(sum(stylesheets) < 150 * 1024, 'initial CSS stays under 150 KB');

  const paint = await page.evaluate(() => {
    const fcp = performance.getEntriesByName('first-contentful-paint')[0];
    const nav = performance.getEntriesByType('navigation')[0];
    return {
      fcp: fcp ? Math.round(fcp.startTime) : null,
      domContentLoaded: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
      load: nav ? Math.round(nav.loadEventEnd) : null,
    };
  });
  console.log(`first contentful paint: ${paint.fcp ?? 'n/a'} ms`);
  console.log(`DOMContentLoaded: ${paint.domContentLoaded ?? 'n/a'} ms`);
  console.log(`load: ${paint.load ?? 'n/a'} ms`);

  // Selecting a file should load the PDF worker, but not the compression worker yet.
  await page.setInputFiles('#file-input', path.resolve('test-fixtures/sample.pdf'));
  await page.waitForSelector('#workspace:not(.hidden)', { timeout: 30000 });
  await page.waitForTimeout(1200);
  const afterFile = await page.evaluate(() =>
    performance.getEntriesByType('resource').map((entry) => entry.name),
  );
  check(
    afterFile.some((name) => /pdf\.worker/.test(name)),
    'PDF worker loads only after a file is selected',
  );
  check(
    !afterFile.some((name) => /compress\.worker/.test(name)),
    'compression worker stays unloaded until compression starts',
  );

  if (failed) process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
