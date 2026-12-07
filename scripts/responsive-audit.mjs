import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const dist = path.resolve('dist');
const chrome =
  process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const sample = path.resolve('test-fixtures/sample.pdf');
const outDir = path.resolve('test-fixtures/screens');
fs.mkdirSync(outDir, { recursive: true });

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
await new Promise((resolve) => server.listen(4177, resolve));

const browser = await chromium.launch({ executablePath: chrome, headless: true });
const base = 'http://localhost:4177';

const viewports = [
  { width: 320, height: 568 },
  { width: 360, height: 740 },
  { width: 390, height: 844 },
  { width: 414, height: 896 },
  { width: 480, height: 800 },
  { width: 640, height: 800 },
  { width: 768, height: 1024 },
  { width: 820, height: 1180 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
];

async function inspect(page, label) {
  const report = await page.evaluate(() => {
    const vw = window.innerWidth;
    const offenders = [];
    for (const el of document.querySelectorAll('body *')) {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || !el.getClientRects().length)
        continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > vw + 1 || r.left < -1) {
        // Ignore elements that are clipped or scrollable inside an ancestor
        // that itself fits the viewport (decorative glows, scroll containers).
        let clipped = false;
        for (let parent = el.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
          const pcs = getComputedStyle(parent);
          if (/(hidden|clip|auto|scroll)/.test(`${pcs.overflowX} ${pcs.overflowY}`)) {
            const pr = parent.getBoundingClientRect();
            if (pr.left >= -1 && pr.right <= vw + 1) {
              clipped = true;
              break;
            }
          }
        }
        if (clipped) continue;
        offenders.push({
          tag: el.tagName.toLowerCase(),
          id: el.id,
          cls: (el.className?.baseVal ?? el.className ?? '').toString().slice(0, 50),
          left: Math.round(r.left),
          right: Math.round(r.right),
        });
      }
    }
    return {
      vw,
      docOverflow: document.documentElement.scrollWidth - vw,
      offenders: offenders.slice(0, 10),
    };
  });
  const bad = report.docOverflow > 1 || report.offenders.length > 0;
  if (bad) {
    console.log(`PROBLEM ${label}`, JSON.stringify(report, null, 2));
  } else {
    console.log(`ok ${label}`);
  }
  return bad;
}

let problems = 0;
try {
  for (const pages of [['/', 'home'], ['/tools.html', 'tools'], ['/about.html', 'about'], ['/faq.html', 'faq'], ['/privacy.html', 'privacy']]) {
    const [url, name] = pages;
    const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      await page.goto(`${base}${url}`, { waitUntil: 'networkidle' });
      if (await inspect(page, `${name} @ ${viewport.width}`)) problems++;
    }
    await page.close();
  }

  // Workspace with a loaded PDF, plus Arabic RTL, at the tightest sizes.
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  for (const viewport of [
    { width: 320, height: 568 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1024, height: 768 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto(`${base}/`, { waitUntil: 'networkidle' });
    await page.setInputFiles('#file-input', sample);
    await page.waitForFunction(
      () => document.getElementById('file-sub')?.textContent?.includes('3 pages'),
      { timeout: 30000 },
    );
    if (await inspect(page, `workspace @ ${viewport.width}`)) problems++;

    await page.locator('#lang-select').selectOption('ar');
    await page.waitForTimeout(300);
    if (await inspect(page, `workspace-ar @ ${viewport.width}`)) problems++;
    await page.locator('#lang-select').selectOption('en');
  }
  await page.close();

  // RTL layouts for the home page and tools page at mobile and desktop widths.
  for (const [url, name] of [
    ['/', 'home'],
    ['/tools.html', 'tools'],
  ]) {
    const rtlPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await rtlPage.goto(`${base}${url}`, { waitUntil: 'networkidle' });
    await rtlPage.locator('#lang-select').selectOption('ar');
    await rtlPage.waitForTimeout(300);
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1440, height: 900 },
    ]) {
      await rtlPage.setViewportSize(viewport);
      if (await inspect(rtlPage, `${name}-ar @ ${viewport.width}`)) problems++;
    }
    await rtlPage.close();
  }

  // Mobile hamburger navigation: opens, shows links, closes.
  const navPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await navPage.goto(`${base}/`, { waitUntil: 'networkidle' });
  const navToggle = navPage.locator('#nav-toggle');
  if (await navToggle.isVisible()) {
    console.log('ok mobile nav toggle visible');
  } else {
    console.log('PROBLEM mobile nav toggle hidden');
    problems++;
  }
  await navToggle.click();
  if (await navPage.locator('#site-nav.open').isVisible()) {
    console.log('ok mobile nav opens');
  } else {
    console.log('PROBLEM mobile nav did not open');
    problems++;
  }
  if (await navPage.locator('#site-nav .nav-link[href="./about.html"]').isVisible()) {
    console.log('ok mobile nav links visible');
  } else {
    console.log('PROBLEM mobile nav links hidden');
    problems++;
  }
  await navToggle.click();
  if (!(await navPage.locator('#site-nav.open').isVisible())) {
    console.log('ok mobile nav closes');
  } else {
    console.log('PROBLEM mobile nav did not close');
    problems++;
  }
  await navPage.close();

  console.log(problems === 0 ? '\nNo responsive problems found.' : `\n${problems} problem(s) found.`);
} finally {
  await browser.close();
  server.close();
}
