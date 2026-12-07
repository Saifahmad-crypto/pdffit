import { chromium } from 'playwright-core';
import axe from 'axe-core';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const chrome = process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.mjs': 'text/javascript',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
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

await new Promise((resolve) => server.listen(4181, resolve));

const browser = await chromium.launch({ executablePath: chrome, headless: true });
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const targets = [
  { path: '/index.html', label: 'home' },
  { path: '/tools.html', label: 'tools' },
  { path: '/about.html', label: 'about' },
  { path: '/faq.html', label: 'faq' },
  { path: '/privacy.html', label: 'privacy' },
];

let serious = 0;
let warnings = 0;

const run = async (page, target, colorScheme) => {
  const context = `${target.label} (${colorScheme})`;
  await page.emulateMedia({ colorScheme });
  await page.goto(`http://localhost:4181${target.path}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(250);
  await page.addScriptTag({ content: axe.source });

  const result = await page.evaluate(async (values) => {
    return await window.axe.run(document, {
      runOnly: { type: 'tag', values },
      resultTypes: ['violations', 'incomplete'],
    });
  }, tags);

  const violations = result.violations ?? [];
  if (!violations.length) {
    console.log(`ok: ${context} has no WCAG A/AA violations`);
    return;
  }

  for (const violation of violations) {
    const level = violation.impact === 'serious' || violation.impact === 'critical' ? 'error' : 'warn';
    if (level === 'error') serious++;
    else warnings++;
    console.log(`${level}: ${context} — ${violation.id}: ${violation.help}`);
    for (const node of violation.nodes.slice(0, 4)) {
      console.log(`   ${node.target.join(' ')}`);
      const summary = (node.failureSummary ?? '').split('\n').filter(Boolean).slice(0, 2).join(' ');
      if (summary) console.log(`   ${summary}`);
    }
    if (violation.nodes.length > 4) {
      console.log(`   …and ${violation.nodes.length - 4} more node(s)`);
    }
  }
};

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  for (const target of targets) {
    await run(page, target, 'light');
  }

  const darkPage = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await run(darkPage, { path: '/index.html', label: 'home' }, 'dark');
  await run(darkPage, { path: '/tools.html', label: 'tools' }, 'dark');

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await run(mobile, { path: '/index.html', label: 'home mobile' }, 'light');
  await run(mobile, { path: '/tools.html', label: 'tools mobile' }, 'light');
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}

if (serious > 0) {
  console.error(`\nAccessibility check failed: ${serious} serious/critical issue(s), ${warnings} warning(s).`);
  process.exit(1);
}

console.log(`\nAccessibility check passed: 0 serious/critical issues, ${warnings} warning(s).`);
